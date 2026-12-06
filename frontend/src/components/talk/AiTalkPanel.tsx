"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Capacitor } from "@capacitor/core";
import { VoiceRecorder } from "capacitor-voice-recorder";
import { apiFetch } from "@/lib/api";
import { useLocale, useT } from "@/hooks/useT";
import type { TalkLessonContext } from "@/lib/talk";
import { TalkingAvatar } from "./TalkingAvatar";

interface TalkMessage {
  role: "user" | "assistant";
  content: string;
  audioBase64?: string;
  isError?: boolean;
}

interface TalkResponse {
  reply: string;
  audioBase64: string;
  transcript?: string;
}

type Phase = "idle" | "recording" | "thinking" | "speaking";

// Speaking practice with the "Lily" avatar: the learner taps the mic and
// talks, their words appear as text (Whisper transcript), Lily answers in
// text + voice, and the avatar's mouth moves with her voice. Used on the
// /ai-talk page (no lesson) and at the end of every textbook lesson (with
// that lesson's words/patterns/questions as context).
export function AiTalkPanel({ lesson = null, className = "" }: { lesson?: TalkLessonContext | null; className?: string }) {
  const t = useT("talk");
  const { locale } = useLocale();
  const [messages, setMessages] = useState<TalkMessage[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const bufRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const speakingRef = useRef(false);
  // Source of truth for the transcript, so async handlers never read a stale
  // render's `messages`.
  const messagesRef = useRef<TalkMessage[]>([]);
  function commit(next: TalkMessage[]) {
    messagesRef.current = next;
    setMessages(next);
  }

  // How the mic is recorded:
  // - "native": inside the Android/iOS app. The app's WebView loads the site
  //   over plain http, where browsers hide getUserMedia entirely, so the
  //   native recorder plugin (capacitor-voice-recorder) is used instead.
  // - "web": a normal browser on a secure origin (https / localhost).
  // - "none": an http browser tab, or an old APK built without the plugin.
  const micMode = useMemo<"native" | "web" | "none">(() => {
    if (typeof window === "undefined") return "none";
    if (Capacitor.isNativePlatform()) return Capacitor.isPluginAvailable("VoiceRecorder") ? "native" : "none";
    if (typeof navigator.mediaDevices?.getUserMedia === "function" && typeof window.MediaRecorder !== "undefined") return "web";
    return "none";
  }, []);
  const voiceSupported = micMode !== "none";

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, phase]);

  useEffect(
    () => () => {
      audioRef.current?.pause();
      recorderRef.current?.stream.getTracks().forEach((tr) => tr.stop());
      ctxRef.current?.close().catch(() => {});
    },
    [],
  );

  // Must run inside a user gesture (iOS/Safari only unlock audio there).
  function ensureAudio() {
    if (!audioRef.current) audioRef.current = new Audio();
    if (!ctxRef.current) {
      try {
        const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new Ctx();
        const source = ctx.createMediaElementSource(audioRef.current);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);
        analyser.connect(ctx.destination);
        ctxRef.current = ctx;
        analyserRef.current = analyser;
        bufRef.current = new Uint8Array(new ArrayBuffer(analyser.fftSize));
      } catch {
        // No Web Audio — the avatar falls back to a synthetic mouth rhythm.
      }
    }
    ctxRef.current?.resume().catch(() => {});
  }

  const getLevel = useCallback(() => {
    if (!speakingRef.current) return 0;
    const analyser = analyserRef.current;
    const buf = bufRef.current;
    if (!analyser || !buf) {
      const now = performance.now() / 1000;
      return 0.35 + 0.3 * Math.sin(now * 13) * Math.sin(now * 3.1);
    }
    analyser.getByteTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = (buf[i] - 128) / 128;
      sum += v * v;
    }
    return Math.min(1, Math.sqrt(sum / buf.length) * 4);
  }, []);

  function stopSpeaking() {
    audioRef.current?.pause();
    speakingRef.current = false;
    setSpeakingIndex(null);
    setPhase((p) => (p === "speaking" ? "idle" : p));
  }

  function speak(audioBase64: string, index: number) {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.src = `data:audio/mpeg;base64,${audioBase64}`;
    audio.onended = () => {
      speakingRef.current = false;
      setSpeakingIndex(null);
      setPhase("idle");
    };
    speakingRef.current = true;
    setSpeakingIndex(index);
    setPhase("speaking");
    audio.play().catch(() => {
      speakingRef.current = false;
      setSpeakingIndex(null);
      setPhase("idle");
    });
  }

  function history() {
    return messagesRef.current.filter((m) => !m.isError).map((m) => ({ role: m.role, content: m.content }));
  }

  function pushReply(res: TalkResponse, userText?: string) {
    const next: TalkMessage[] = [...messagesRef.current, ...(userText ? [{ role: "user" as const, content: userText }] : [])];
    const index = next.length;
    next.push({ role: "assistant", content: res.reply, audioBase64: res.audioBase64 });
    commit(next);
    speak(res.audioBase64, index);
  }

  function pushError(text: string) {
    commit([...messagesRef.current, { role: "assistant", content: text, isError: true }]);
    setPhase("idle");
  }

  async function startConversation() {
    ensureAudio();
    setPhase("thinking");
    try {
      const res = await apiFetch<TalkResponse>("/chat/talk", {
        method: "POST",
        body: JSON.stringify({ lesson, locale, history: [] }),
      });
      pushReply(res);
    } catch {
      pushError(t.error);
    }
  }

  async function sendText(e: FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || phase === "thinking" || phase === "recording") return;
    ensureAudio();
    stopSpeaking();
    setInput("");
    const prior = history();
    commit([...messagesRef.current, { role: "user", content: text }]);
    setPhase("thinking");
    try {
      const res = await apiFetch<TalkResponse>("/chat/talk", {
        method: "POST",
        body: JSON.stringify({ message: text, lesson, locale, history: prior }),
      });
      pushReply(res);
    } catch {
      pushError(t.error);
    }
  }

  async function startRecording() {
    ensureAudio();
    stopSpeaking();
    if (micMode === "none") {
      pushError(Capacitor.isNativePlatform() ? t.micUpdateApp : t.micUnsupported);
      return;
    }
    if (micMode === "native") {
      try {
        const perm = await VoiceRecorder.hasAudioRecordingPermission();
        if (!perm.value && !(await VoiceRecorder.requestAudioRecordingPermission()).value) {
          pushError(t.micError);
          return;
        }
        await VoiceRecorder.startRecording();
        setPhase("recording");
      } catch {
        pushError(t.micError);
      }
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        void sendVoice(blob);
      };
      recorder.start();
      recorderRef.current = recorder;
      setPhase("recording");
    } catch {
      pushError(t.micError);
    }
  }

  async function stopRecording() {
    if (micMode === "native") {
      setPhase("thinking");
      try {
        const { value } = await VoiceRecorder.stopRecording();
        if (!value.recordDataBase64) throw new Error("empty recording");
        const bytes = Uint8Array.from(atob(value.recordDataBase64), (c) => c.charCodeAt(0));
        void sendVoice(new Blob([bytes], { type: value.mimeType || "audio/aac" }));
      } catch {
        pushError(t.error);
      }
      return;
    }
    recorderRef.current?.stop();
    recorderRef.current = null;
  }

  async function sendVoice(blob: Blob) {
    setPhase("thinking");
    const form = new FormData();
    const ext = blob.type.includes("aac") ? "aac" : blob.type.includes("mp4") ? "mp4" : blob.type.includes("ogg") ? "ogg" : "webm";
    form.append("audio", blob, `voice.${ext}`);
    form.append("locale", locale);
    form.append("history", JSON.stringify(history()));
    if (lesson) form.append("lesson", JSON.stringify(lesson));
    try {
      const res = await apiFetch<TalkResponse>("/chat/talk/voice", { method: "POST", body: form });
      pushReply(res, res.transcript);
    } catch {
      pushError(t.error);
    }
  }

  function restart() {
    stopSpeaking();
    commit([]);
    setPhase("idle");
  }

  const started = messages.length > 0;
  const busy = phase === "thinking" || phase === "recording";
  const status =
    phase === "recording" ? t.listening : phase === "thinking" ? t.thinking : phase === "speaking" ? t.speaking : started ? (voiceSupported ? t.tapToSpeak : t.micUnsupported) : "";

  return (
    <div className={`overflow-hidden rounded-[2rem] border border-border bg-surface card-shadow ${className}`}>
      <div className="grid md:grid-cols-[minmax(220px,300px)_1fr]">
        {/* Avatar */}
        <div className="relative flex justify-center bg-[#c9c9c9] md:block">
          <TalkingAvatar speaking={phase === "speaking"} getLevel={getLevel} className="w-[210px] sm:w-[240px] md:w-full" />
          <AnimatePresence>
            {phase === "speaking" && (
              <motion.span
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-end gap-0.5 rounded-full bg-black/45 px-3 py-1.5"
              >
                {[0, 1, 2, 3].map((i) => (
                  <motion.span
                    key={i}
                    className="w-1 rounded-full bg-white"
                    animate={{ height: [4, 12, 6, 10, 4] }}
                    transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.12 }}
                  />
                ))}
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        {/* Conversation */}
        <div className="flex min-h-[420px] flex-col md:h-[min(640px,75vh)]">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3">
            <div>
              <p className="font-bold leading-tight">Lily</p>
              <p className="text-xs text-foreground/55">{lesson ? t.lessonHeader : t.generalHeader}</p>
            </div>
            {started && (
              <button onClick={restart} className="rounded-full px-3 py-1.5 text-xs font-semibold text-foreground/60 hover:bg-surface-muted hover:text-foreground">
                {t.restart}
              </button>
            )}
          </div>

          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-surface-muted/40 px-4 py-4">
            {!started && phase !== "thinking" && (
              <div className="flex h-full flex-col items-center justify-center gap-4 py-8 text-center">
                <p className="max-w-sm text-sm text-foreground/60">{lesson ? t.introLesson : t.introGeneral}</p>
                <button
                  onClick={startConversation}
                  className="rounded-full gradient-primary px-6 py-3 font-bold text-white shadow-lg shadow-primary/30 hover:brightness-105"
                >
                  {t.start}
                </button>
              </div>
            )}
            {messages.map((m, i) => (
              <Bubble
                key={i}
                message={m}
                active={speakingIndex === i}
                youLabel={t.you}
                replayLabel={t.replay}
                onReplay={m.audioBase64 ? () => (ensureAudio(), speak(m.audioBase64!, i)) : undefined}
              />
            ))}
            {phase === "thinking" && <p className="pl-1 text-xs text-foreground/45">{t.thinking}</p>}
          </div>

          {started && (
            <div className="space-y-2 border-t border-border p-3">
              <div className="flex items-center justify-center gap-3">
                {(
                  <motion.button
                    whileTap={{ scale: 0.92 }}
                    onClick={phase === "recording" ? stopRecording : startRecording}
                    disabled={phase === "thinking"}
                    aria-label={phase === "recording" ? t.tapToStop : t.tapToSpeak}
                    className={`relative flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg transition disabled:opacity-40 ${
                      phase === "recording" ? "bg-danger shadow-danger/40" : "gradient-primary shadow-primary/40"
                    } ${voiceSupported ? "" : "opacity-60"}`}
                  >
                    {phase === "recording" && (
                      <motion.span
                        className="absolute inset-0 rounded-full bg-danger"
                        animate={{ scale: [1, 1.4], opacity: [0.5, 0] }}
                        transition={{ duration: 1.2, repeat: Infinity }}
                      />
                    )}
                    <span className="relative">{phase === "recording" ? <StopIcon /> : <MicIcon />}</span>
                  </motion.button>
                )}
              </div>
              <p className="text-center text-xs font-semibold text-foreground/55">{phase === "recording" ? t.tapToStop : status}</p>
              <form onSubmit={sendText} className="flex items-center gap-2">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t.placeholder}
                  disabled={busy}
                  className="flex-1 rounded-full border border-border bg-surface-muted px-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  className="rounded-full gradient-primary px-4 py-2 text-sm font-bold text-white disabled:pointer-events-none disabled:opacity-40"
                >
                  {t.send}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Bubble({
  message,
  active,
  youLabel,
  replayLabel,
  onReplay,
}: {
  message: TalkMessage;
  active: boolean;
  youLabel: string;
  replayLabel: string;
  onReplay?: () => void;
}) {
  const isUser = message.role === "user";
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className="max-w-[85%]">
        <p className={`mb-0.5 px-1 text-[11px] font-bold text-foreground/40 ${isUser ? "text-right" : ""}`}>{isUser ? youLabel : "Lily"}</p>
        <div
          className={`rounded-2xl px-3.5 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap transition-shadow ${
            isUser
              ? "gradient-primary rounded-br-md text-white"
              : message.isError
                ? "rounded-bl-md bg-danger-soft text-danger"
                : `rounded-bl-md border bg-surface text-foreground ${active ? "border-primary ring-2 ring-primary/25" : "border-border"}`
          }`}
        >
          {message.content}
          {onReplay && (
            <button onClick={onReplay} aria-label={replayLabel} title={replayLabel} className="ml-2 inline-flex align-middle text-foreground/40 hover:text-primary">
              <SpeakerIcon />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

function MicIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19 11a7 7 0 0 1-14 0M12 18v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" />
    </svg>
  );
}

function SpeakerIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
