"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { apiFetch } from "@/lib/api";
import { useLocale, useT } from "@/hooks/useT";
import { pick, type ParagraphActivity, type PatternExample, type PatternLesson, type TextbookLessonResponse, type WordBankItem } from "@/lib/textbook";
import { isUzbekContentLocale } from "@/lib/contentLocale";
import { Asterisk, DotGrid, Ring } from "@/components/ui/Shapes";
import { PlayAllButton, PronunciationButton } from "./PronunciationButton";
import { AiTalkPanel } from "@/components/talk/AiTalkPanel";
import { buildTalkContext } from "@/lib/talk";
import { useIsNativeApp } from "@/hooks/useIsNativeApp";

// Lesson layout for "pattern" books (Lv.1+): ice breaking → 오늘의 패턴
// (explanation, examples, "say it in English" drill) → dialogue → Advanced →
// Get Ready to Talk! (situation, word-bank quiz, useful expressions).

function Section({
  id,
  number,
  title,
  subtitle,
  action,
  children,
}: {
  id: string;
  number?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24">
      <div className="mb-4 flex items-start gap-3">
        {number !== undefined && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink font-serif text-lg font-bold text-gold">
            {number}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-bold">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-foreground/60">{subtitle}</p>}
          {action && <div className="mt-2.5">{action}</div>}
        </div>
      </div>
      {children}
    </section>
  );
}

// Bold the given phrases inside a sentence (dialogue patterns, word-bank term).
function Highlight({ text, phrases, className = "font-bold text-primary" }: { text: string; phrases: string[]; className?: string }) {
  const parts = useMemo(() => {
    const ps = phrases.filter((p) => p.trim()).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (!ps.length) return [{ t: text, hit: false }];
    const re = new RegExp(`(${ps.join("|")})`, "gi");
    return text.split(re).map((t, i) => ({ t, hit: i % 2 === 1 }));
  }, [text, phrases]);
  return (
    <>
      {parts.map((p, i) =>
        p.hit ? (
          <span key={i} className={className}>
            {p.t}
          </span>
        ) : (
          <span key={i}>{p.t}</span>
        ),
      )}
    </>
  );
}

// "You're good at + 명사·동사-ing": the English part bold, the slot words coloured.
function Formula({ text }: { text: string }) {
  const [head, ...rest] = text.split("+");
  return (
    <span>
      <span className="font-bold">{head.trim()}</span>
      {rest.length > 0 && <span className="mx-1.5 text-foreground/40">+</span>}
      <span className="font-semibold text-accent">{rest.join("+").trim()}</span>
    </span>
  );
}

// ─── pattern drill row: meaning → type the English sentence ──────────────

function DrillRow({
  lessonPath,
  example,
  initiallyDone,
  onDone,
}: {
  lessonPath: string;
  example: PatternExample;
  initiallyDone: boolean;
  onDone: () => void;
}) {
  const t = useT("textbook");
  const { locale } = useLocale();
  const [value, setValue] = useState("");
  const [state, setState] = useState<"idle" | "wrong" | "done" | "revealed">(initiallyDone ? "done" : "idle");
  const [busy, setBusy] = useState(false);

  async function submit(reveal = false) {
    if (busy || (!reveal && !value.trim())) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ isCorrect: boolean; correctAnswer: string | null }>(`${lessonPath}/pattern-check`, {
        method: "POST",
        body: JSON.stringify({ itemKey: example.key, answer: value, reveal }),
      });
      if (reveal) setState("revealed");
      else if (res.isCorrect) {
        setState("done");
        onDone();
      } else setState("wrong");
    } finally {
      setBusy(false);
    }
  }

  const solved = state === "done" || state === "revealed";
  return (
    <li className={`rounded-2xl border p-3.5 ${state === "done" ? "border-success/30 bg-success-soft/40" : "border-border bg-surface"}`}>
      <p className="text-sm font-semibold text-foreground/75">{pick(locale, example.korean, example.uzbek)}</p>
      {solved ? (
        <div className="mt-2 flex items-center gap-2">
          <span className={`font-semibold ${state === "done" ? "text-success" : "text-foreground"}`}>
            {state === "done" ? "✅ " : "💡 "}
            {example.english}
          </span>
          <PronunciationButton text={example.english} size="sm" />
        </div>
      ) : (
        <form
          className="mt-2 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <input
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (state === "wrong") setState("idle");
            }}
            placeholder={t.typeEnglish}
            autoCapitalize="sentences"
            className={`min-w-0 flex-1 rounded-xl border bg-surface-muted px-3.5 py-2 outline-none focus:ring-2 focus:ring-primary/40 ${
              state === "wrong" ? "border-danger" : "border-border"
            }`}
          />
          <div className="flex gap-2">
            <button disabled={busy || !value.trim()} className="rounded-xl bg-ink px-4 py-2 text-sm font-bold text-on-ink disabled:opacity-40">
              {t.checkAnswer}
            </button>
            <button
              type="button"
              onClick={() => void submit(true)}
              className="rounded-xl px-3 py-2 text-sm font-semibold text-foreground/55 hover:text-foreground"
            >
              {t.showAnswer}
            </button>
          </div>
        </form>
      )}
      {state === "wrong" && <p className="mt-1.5 text-xs font-semibold text-danger">{t.tryAgainShort}</p>}
    </li>
  );
}

// ─── word bank: pick the meaning of the highlighted word ──────────────────

function seededShuffle<T>(items: T[], seed: string): T[] {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) >>> 0;
    const j = h % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function WordBankCard({
  lessonPath,
  item,
  all,
  index,
  initiallyDone,
  onDone,
}: {
  lessonPath: string;
  item: WordBankItem;
  all: WordBankItem[];
  index: number;
  initiallyDone: boolean;
  onDone: () => void;
}) {
  const { locale } = useLocale();
  const uz = isUzbekContentLocale(locale);
  const meaning = (w: WordBankItem) => (uz ? w.meaningUz || w.meaningKo : w.meaningKo);
  const options = useMemo(() => {
    const others = seededShuffle(
      all.filter((w) => w.key !== item.key && meaning(w)),
      item.key,
    ).slice(0, 3);
    return seededShuffle([item, ...others], `${item.key}-o`).map(meaning);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, item, uz]);
  const [picked, setPicked] = useState<string | null>(null);
  const [done, setDone] = useState(initiallyDone);
  const [busy, setBusy] = useState(false);

  async function choose(option: string) {
    if (done || busy) return;
    setPicked(option);
    setBusy(true);
    try {
      const res = await apiFetch<{ isCorrect: boolean }>(`${lessonPath}/pattern-check`, {
        method: "POST",
        body: JSON.stringify({ itemKey: item.key, answer: option }),
      });
      if (res.isCorrect) {
        setDone(true);
        onDone();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={`rounded-2xl border p-4 card-shadow ${done ? "border-success/30 bg-success-soft/30" : "border-border bg-surface"}`}>
      <div className="flex items-start gap-2">
        <span className="mt-0.5 font-serif text-sm font-bold text-gold">{String(index + 1).padStart(2, "0")}</span>
        <p className="flex-1 font-semibold leading-snug">
          <Highlight text={item.sentence} phrases={[item.term]} className="rounded bg-gold/25 px-1 font-bold" />
        </p>
        <PronunciationButton text={item.sentence} size="sm" />
      </div>
      {done ? (
        <div className="mt-2.5 rounded-xl bg-surface-muted px-3 py-2 text-sm">
          <p>
            <span className="font-bold">{item.term}</span> = <span className="font-bold text-success">{meaning(item)}</span>
          </p>
          <p className="mt-0.5 text-foreground/65">{pick(locale, item.sentenceKo, item.sentenceUz)}</p>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {options.map((o) => (
            <button
              key={o}
              onClick={() => void choose(o)}
              disabled={busy}
              className={`rounded-xl border px-3 py-2 text-left text-sm font-semibold transition ${
                picked === o && !done
                  ? "border-danger bg-danger-soft text-danger"
                  : "border-border bg-surface-muted hover:border-primary/40"
              }`}
            >
              {o}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}


// ─── ACTIVITY 02: questions + "Complete Your Paragraph" ───────────────────
// Each blank is a button; tapping it shows its four options under the
// paragraph. The right one drops into the blank, a wrong one is marked red.

function ParagraphActivityView({ para }: { para: ParagraphActivity }) {
  const t = useT("textbook");
  const { locale } = useLocale();
  const [filled, setFilled] = useState<Record<number, boolean>>({});
  const [active, setActive] = useState<number>(1);
  const [wrong, setWrong] = useState<string[]>([]);

  const total = para.blanks.length;
  const doneCount = Object.values(filled).filter(Boolean).length;
  const allDone = total > 0 && doneCount === total;
  const blank = para.blanks[active - 1];
  const options = useMemo(() => (blank ? seededShuffle(blank.options, blank.key) : []), [blank]);
  const fullText = useMemo(
    () =>
      para.text
        .replace(/\{\{(\d+)\}\}/g, (_, n: string) => para.blanks[Number(n) - 1]?.answer ?? "")
        .replace(/\s*\n\s*/g, " ")
        .trim(),
    [para],
  );

  function pickOption(o: string) {
    if (!blank) return;
    if (o === blank.answer) {
      const next = { ...filled, [active]: true };
      setFilled(next);
      setWrong([]);
      // jump to the next empty blank (wrapping around)
      for (let k = 1; k <= total; k++) {
        const n = ((active - 1 + k) % total) + 1;
        if (!next[n]) {
          setActive(n);
          return;
        }
      }
    } else {
      setWrong((w) => [...w, o]);
    }
  }

  // "I'm good at {{1}}. …" → text pieces and blank buttons, line by line.
  const lines = para.text.split("\n").map((line) => line.split(/(\{\{\d+\}\})/g));

  return (
    <div className="space-y-6">
      {(para.instructionEn || para.instructionUz) && (
        <div className="rounded-2xl border border-border bg-surface p-5">
          <p className="font-semibold">{para.instructionEn}</p>
          <p className="mt-1 text-sm text-foreground/65">{pick(locale, para.instructionKo, para.instructionUz)}</p>
        </div>
      )}

      {para.skills.length > 0 && (
        <div>
          <h3 className="mb-2 text-lg font-bold">{t.skillsTitle}</h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {para.skills.map((sk, i) => (
              <div key={sk.english} className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3">
                <span className="font-serif text-sm font-bold text-gold">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug">{sk.english}</p>
                  <p className="text-sm text-foreground/60">{pick(locale, sk.korean, sk.uzbek)}</p>
                </div>
                <PronunciationButton text={sk.english} size="sm" />
              </div>
            ))}
          </div>
        </div>
      )}

      {para.questions.length > 0 && (
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold">{t.questionsTitle}</h3>
            <PlayAllButton texts={para.questions.map((q) => q.question)} />
          </div>
          <ol className="overflow-hidden rounded-2xl border border-border bg-surface">
            {para.questions.map((q, i) => (
              <li key={q.key} className="flex items-start gap-3 border-b border-border px-4 py-3 last:border-b-0">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug">{q.question}</p>
                  <p className="text-sm text-foreground/60">{pick(locale, q.korean, q.uzbek)}</p>
                </div>
                <PronunciationButton text={q.question} size="sm" />
              </li>
            ))}
          </ol>
        </div>
      )}

      {total > 0 && (
        <div className="overflow-hidden rounded-3xl border border-border bg-surface card-shadow">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#eef6df] px-5 py-3 dark:bg-surface-muted">
            <div>
              <h3 className="text-lg font-bold">{t.completeParagraph}</h3>
              <p className="text-xs text-foreground/60">{t.paragraphHint}</p>
            </div>
            <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
              {doneCount}/{total}
            </span>
          </div>

          {/* the paragraph */}
          <div className="space-y-3 px-5 py-5 text-[17px] leading-[2.4]">
            {lines.map((parts, li) => (
              <p key={li}>
                {parts.map((part, pi) => {
                  const m = part.match(/^\{\{(\d+)\}\}$/);
                  if (!m) return <span key={pi}>{part}</span>;
                  const n = Number(m[1]);
                  const b = para.blanks[n - 1];
                  if (!b) return null;
                  if (filled[n]) {
                    return (
                      <span key={pi} className="rounded-md bg-success-soft px-1.5 py-0.5 font-bold text-success">
                        {b.answer}
                      </span>
                    );
                  }
                  return (
                    <button
                      key={pi}
                      type="button"
                      onClick={() => {
                        setActive(n);
                        setWrong([]);
                      }}
                      className={`mx-0.5 inline-flex min-w-[96px] items-center justify-center rounded-lg border-2 border-dashed px-2 align-middle text-sm font-bold leading-7 transition ${
                        active === n
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-foreground/25 text-foreground/40 hover:border-primary/50"
                      }`}
                    >
                      {n}
                    </button>
                  );
                })}
              </p>
            ))}
          </div>

          {/* options for the active blank */}
          {!allDone && blank && !filled[active] && (
            <div className="border-t border-border bg-surface-muted/60 px-5 py-4">
              <p className="mb-2 text-sm font-bold text-foreground/70">
                {t.blankLabel} {active}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {options.map((o) => {
                  const isWrong = wrong.includes(o);
                  return (
                    <button
                      key={o}
                      type="button"
                      disabled={isWrong}
                      onClick={() => pickOption(o)}
                      className={`rounded-xl border px-4 py-2.5 text-left font-semibold transition ${
                        isWrong
                          ? "border-danger/40 bg-danger-soft text-danger line-through"
                          : "border-border bg-surface hover:border-primary/50 hover:text-primary"
                      }`}
                    >
                      {o}
                    </button>
                  );
                })}
              </div>
              {wrong.length > 0 && <p className="mt-2 text-xs font-semibold text-danger">{t.tryAgainShort}</p>}
            </div>
          )}

          {/* why the last filled answer is right */}
          {doneCount > 0 && !allDone && (() => {
            const last = Object.keys(filled).map(Number).filter((n) => filled[n]).pop();
            const lb = last ? para.blanks[last - 1] : null;
            const hint = lb ? pick(locale, lb.hintKo, lb.hintUz) : "";
            return hint ? (
              <p className="border-t border-border px-5 py-3 text-sm text-success">
                ✅ <span className="font-bold">{lb!.answer}</span> — {hint}
              </p>
            ) : null;
          })()}

          {allDone && (
            <div className="border-t border-border px-5 py-4">
              <p className="font-bold text-success">🎉 {t.paragraphDone}</p>
              <div className="mt-2 flex items-start gap-2 rounded-xl bg-surface-muted px-3 py-2.5">
                <p className="flex-1 text-sm text-foreground/70">{pick(locale, para.textKo, para.textUz)}</p>
                <PronunciationButton text={fullText} size="sm" />
              </div>
              <ul className="mt-3 space-y-1 text-xs text-foreground/60">
                {para.blanks.map((b, i) => (
                  <li key={b.key}>
                    <span className="font-bold">
                      {i + 1}. {b.answer}
                    </span>{" "}
                    — {pick(locale, b.hintKo, b.hintUz)}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => {
                  setFilled({});
                  setActive(1);
                  setWrong([]);
                }}
                className="mt-3 rounded-full border border-border px-4 py-1.5 text-sm font-bold text-foreground/70 hover:border-primary/40"
              >
                {t.resetParagraph}
              </button>
            </div>
          )}
          <p className="px-5 pb-4 text-xs text-foreground/45">{t.paragraphNote}</p>
        </div>
      )}
    </div>
  );
}

// ─── page ─────────────────────────────────────────────────────────────────

export function PatternLessonView({
  data,
  lessonPath,
  onDrillDone,
}: {
  data: TextbookLessonResponse;
  lessonPath: string;
  onDrillDone: (key: string) => void;
}) {
  const t = useT("textbook");
  const tt = useT("talk");
  const isNativeApp = useIsNativeApp();
  const { locale } = useLocale();
  const { lesson, progress } = data;
  const p = lesson.pattern as PatternLesson;
  const done = new Set(progress.completedExercises);
  const [openDrill, setOpenDrill] = useState<string | null>(null);
  const [showTr, setShowTr] = useState(true);
  const [ownLine, setOwnLine] = useState("");
  const label = `${t.topicPrefix}${lesson.lessonNumber}${t.topicSuffix}`;

  const speakerSide = (s: string) => Math.max(0, p.dialogueSpeakers.indexOf(s)) % 2;
  const patternTitle = (key: string) => {
    const i = p.patterns.findIndex((x) => x.key === key);
    return i >= 0 ? { n: i + 1, formula: p.patterns[i].formula } : null;
  };

  const nav = [
    ...(p.iceBreaking.length ? [{ id: "ice", label: t.iceBreakingTitle }] : []),
    { id: "patterns", label: `1 · ${t.patternsTitle}` },
    ...(p.dialogue.length ? [{ id: "dialogue", label: `2 · ${t.dialogueTitle}` }] : []),
    ...(p.advanced.length ? [{ id: "advanced", label: `3 · ${t.advancedTitle}` }] : []),
    ...(p.activity && (p.activity.wordBank.length || p.activity.expressions.length)
      ? [{ id: "activity", label: `4 · ${p.activity.title || "Activity"}` }]
      : []),
    ...(p.paragraph ? [{ id: "paragraph", label: `5 · ${p.paragraph.title || "Activity 02"}` }] : []),
    ...(isNativeApp ? [{ id: "ai-talk", label: tt.lessonTitle }] : []),
  ];

  return (
    <div className="flex-1 px-3 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-5xl space-y-12">
        <div>
          <Link href={`/lessons/${lesson.level}`} className="text-sm font-semibold text-foreground/55 hover:text-foreground">
            {t.backToLessons}
          </Link>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative mt-3 overflow-hidden rounded-[2rem] ink-panel px-6 py-8 sm:px-10 sm:py-10"
          >
            <Asterisk size={140} outline color="rgba(255,255,255,0.08)" className="absolute -right-6 -top-8" />
            <Ring size={70} stroke={6} color="rgba(233,168,35,0.45)" className="absolute bottom-6 right-24 hidden sm:block" />
            <DotGrid cols={5} rows={3} gap={12} color="rgba(255,255,255,0.18)" className="absolute bottom-5 left-6 hidden sm:block" />
            <div className="relative flex items-center gap-2">
              <span className="inline-flex rounded-xl bg-gold px-3 py-1 font-serif text-lg font-bold text-[#1b1035]">{label}</span>
              <span className="rounded-full border border-white/25 px-2.5 py-0.5 text-xs font-bold text-on-ink/80">Lv.{lesson.level}</span>
            </div>
            <h1 className="relative mt-3 text-4xl font-bold text-on-ink sm:text-5xl">{lesson.title}</h1>
            <p className="relative mt-1 text-on-ink/80">{pick(locale, lesson.titleKo, lesson.titleUz)}</p>
            {p.subtitle && (
              <p className="relative mt-3 max-w-2xl text-sm text-on-ink/70">
                {p.subtitle}
                <span className="block text-on-ink/55">{pick(locale, p.subtitleKo, p.subtitleUz)}</span>
              </p>
            )}
            <div className="relative mt-5 flex flex-wrap gap-2 text-xs font-bold">
              <span className="rounded-full bg-white/10 px-3 py-1 text-on-ink">
                {p.patterns.length} {t.patternsCount}
              </span>
              {progress.drillTotal > 0 && (
                <span className="rounded-full bg-white/10 px-3 py-1 text-on-ink">
                  {t.exercisesProgress} {progress.drillDone}/{progress.drillTotal}
                </span>
              )}
            </div>
          </motion.div>

          <nav className="-mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1">
            {nav.map((n) => (
              <a
                key={n.id}
                href={`#${n.id}`}
                className="shrink-0 rounded-full border border-border bg-surface px-3.5 py-1.5 text-sm font-semibold text-foreground/70 hover:border-primary/40 hover:text-primary"
              >
                {n.label}
              </a>
            ))}
          </nav>
        </div>

        {lesson.videoUrl && (
          <Section id="video" title={t.videoTitle} subtitle={t.videoSubtitle}>
            <video
              src={lesson.videoUrl}
              controls
              playsInline
              preload="metadata"
              className="aspect-video w-full max-w-3xl rounded-2xl bg-black card-shadow"
            />
          </Section>
        )}

        {/* Ice breaking */}
        {p.iceBreaking.length > 0 && (
          <Section
            id="ice"
            title={t.iceBreakingTitle}
            subtitle={t.iceBreakingSubtitle}
            action={<PlayAllButton texts={p.iceBreaking.map((q) => q.question)} />}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {p.iceBreaking.map((q, i) => (
                <div key={q.key} className="rounded-2xl border border-border bg-[#eef6df] p-5 dark:bg-surface">
                  <span className="font-serif text-sm font-bold text-emerald-700 dark:text-emerald-300">Q{i + 1}</span>
                  <div className="mt-1 flex items-start justify-between gap-2">
                    <p className="text-lg font-bold leading-snug">{q.question}</p>
                    <PronunciationButton text={q.question} size="sm" />
                  </div>
                  <p className="mt-1 text-sm text-foreground/65">{pick(locale, q.meaningKo, q.meaningUz)}</p>
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* 1. Patterns */}
        <Section
          id="patterns"
          number="1"
          title={t.patternsTitle}
          subtitle={t.patternsSubtitle}
          action={<PlayAllButton texts={p.patterns.flatMap((x) => x.examples.map((e) => e.english))} />}
        >
          <div className="space-y-6">
            {p.patterns.map((pt, i) => {
              const drillDone = pt.examples.filter((e) => done.has(e.key)).length;
              return (
                <motion.article
                  key={pt.key}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  className="overflow-hidden rounded-3xl border border-border bg-surface card-shadow"
                >
                  {/* formula header */}
                  <div className="flex flex-wrap items-center gap-3 bg-[#eef6df] px-5 py-4 dark:bg-surface-muted sm:px-6">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-600 font-serif text-lg font-bold text-white">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xl leading-snug sm:text-2xl">
                        <Formula text={isUzbekContentLocale(locale) ? pt.formulaUz || pt.formula : pt.formula} />
                      </p>
                      <p className="text-sm font-semibold text-foreground/60">{pick(locale, pt.meaningKo, pt.meaningUz)}</p>
                    </div>
                  </div>

                  <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr_1.1fr]">
                    {/* explanation */}
                    <div className="space-y-3">
                      <div className="rounded-2xl bg-surface-muted p-4">
                        <p className="text-xs font-bold uppercase tracking-wider text-primary">{t.howToUse}</p>
                        <p className="mt-1.5 text-[15px] leading-relaxed text-foreground/80">
                          {pick(locale, pt.explanationKo, pt.explanationUz)}
                        </p>
                      </div>
                      {(pt.tipKo || pt.tipUz) && (
                        <div className="rounded-2xl border border-amber-300/60 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
                          <p className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                            ⚠ {t.commonMistake}
                          </p>
                          <p className="mt-1.5 text-sm font-semibold text-amber-900 dark:text-amber-100">{pick(locale, pt.tipKo, pt.tipUz)}</p>
                        </div>
                      )}
                    </div>

                    {/* examples */}
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-foreground/70">{t.examplesTitle}</p>
                        <PlayAllButton variant="icon" className="bg-primary/10 text-primary hover:bg-primary/20" texts={pt.examples.map((e) => e.english)} />
                      </div>
                      <ol className="space-y-2">
                        {pt.examples.map((e, j) => (
                          <li key={e.key} className="flex items-start gap-3 rounded-2xl border border-border px-3.5 py-2.5">
                            <span className="mt-0.5 font-serif text-sm font-bold text-gold">{String(j + 1).padStart(2, "0")}</span>
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold leading-snug">{e.english}</p>
                              <p className="text-sm text-foreground/60">{pick(locale, e.korean, e.uzbek)}</p>
                            </div>
                            <PronunciationButton text={e.english} size="sm" />
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>

                  {/* drill */}
                  {pt.examples.length > 0 && (
                    <div className="border-t border-border px-5 py-4 sm:px-6">
                      <button
                        onClick={() => setOpenDrill(openDrill === pt.key ? null : pt.key)}
                        className="flex w-full items-center justify-between gap-3 text-left"
                      >
                        <span>
                          <span className="font-bold">✍️ {t.drillTitle}</span>
                          <span className="block text-xs text-foreground/55">{t.drillHint}</span>
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
                            {drillDone}/{pt.examples.length}
                          </span>
                          <span className={`transition-transform ${openDrill === pt.key ? "rotate-180" : ""}`}>⌄</span>
                        </span>
                      </button>
                      {openDrill === pt.key && (
                        <ol className="mt-3 space-y-2">
                          {pt.examples.map((e) => (
                            <DrillRow
                              key={e.key}
                              lessonPath={lessonPath}
                              example={e}
                              initiallyDone={done.has(e.key)}
                              onDone={() => onDrillDone(e.key)}
                            />
                          ))}
                        </ol>
                      )}
                    </div>
                  )}
                </motion.article>
              );
            })}
          </div>
        </Section>

        {/* 2. Dialogue */}
        {p.dialogue.length > 0 && (
          <Section
            id="dialogue"
            number="2"
            title={t.dialogueTitle}
            subtitle={t.dialogueSubtitle}
            action={
              <div className="flex flex-wrap gap-2">
                <PlayAllButton texts={p.dialogue.map((d) => d.english)} />
                <button
                  onClick={() => setShowTr((v) => !v)}
                  className="rounded-full border border-border px-4 py-2 text-sm font-bold text-foreground/70 hover:border-primary/40"
                >
                  {showTr ? t.hideTranslation : t.showTranslation}
                </button>
              </div>
            }
          >
            <div className="space-y-3 rounded-3xl border border-border bg-[#fdf3e7] p-4 dark:bg-surface sm:p-6">
              {p.dialogue.map((d) => {
                const right = speakerSide(d.speaker) === 1;
                return (
                  <div key={d.key} className={`flex ${right ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[88%] sm:max-w-[75%] ${right ? "items-end text-right" : ""}`}>
                      <p className={`mb-1 text-xs font-bold ${right ? "text-primary" : "text-orange-600"}`}>{d.speaker}</p>
                      <div
                        className={`flex items-start gap-2 rounded-2xl px-4 py-3 text-left shadow-sm ${
                          right ? "rounded-tr-sm bg-surface" : "rounded-tl-sm bg-surface"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-medium leading-snug">
                            <Highlight text={d.english} phrases={d.highlights} />
                          </p>
                          {showTr && <p className="mt-1 text-sm text-foreground/60">{pick(locale, d.korean, d.uzbek)}</p>}
                        </div>
                        <PronunciationButton text={d.english} size="sm" />
                      </div>
                    </div>
                  </div>
                );
              })}
              {p.dialogueOpenLine && (
                <div className={`flex ${speakerSide(p.dialogueOpenLine) === 1 ? "justify-end" : "justify-start"}`}>
                  <div className="w-full max-w-[88%] sm:max-w-[75%]">
                    <p className="mb-1 text-xs font-bold text-orange-600">
                      {p.dialogueOpenLine} · {t.yourTurn}
                    </p>
                    <div className="rounded-2xl border-2 border-dashed border-primary/40 bg-surface p-3">
                      <textarea
                        value={ownLine}
                        onChange={(e) => setOwnLine(e.target.value)}
                        rows={2}
                        placeholder={t.yourLine}
                        className="w-full resize-none bg-transparent outline-none"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs text-foreground/55">{t.yourTurnHint}</p>
                        {ownLine.trim() && <PronunciationButton text={ownLine.trim()} size="sm" />}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Section>
        )}

        {/* 3. Advanced */}
        {p.advanced.length > 0 && (
          <Section
            id="advanced"
            number="3"
            title={t.advancedTitle}
            subtitle={t.advancedSubtitle}
            action={<PlayAllButton texts={p.advanced.flatMap((g) => g.items.map((x) => x.english))} />}
          >
            <div className="grid gap-4 lg:grid-cols-3">
              {p.advanced.map((g) => {
                const pt = patternTitle(g.patternKey);
                return (
                  <div key={g.key} className="overflow-hidden rounded-2xl border border-border bg-surface card-shadow">
                    <div className="flex items-center justify-between gap-2 bg-surface-muted px-4 py-2.5">
                      <p className="min-w-0 truncate text-sm font-bold">
                        {pt ? (
                          <>
                            <span className="text-emerald-600">{pt.n}.</span> <Formula text={pt.formula.split("+")[0]} />
                          </>
                        ) : (
                          t.advancedTitle
                        )}
                      </p>
                      <PlayAllButton variant="icon" className="bg-primary/10 text-primary hover:bg-primary/20" texts={g.items.map((x) => x.english)} />
                    </div>
                    <ol className="divide-y divide-border">
                      {g.items.map((x) => (
                        <li key={x.key} className="flex items-start gap-2 px-4 py-3">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold leading-snug">{x.english}</p>
                            <p className="text-sm text-foreground/60">{pick(locale, x.korean, x.uzbek)}</p>
                          </div>
                          <PronunciationButton text={x.english} size="sm" />
                        </li>
                      ))}
                    </ol>
                  </div>
                );
              })}
            </div>
          </Section>
        )}

        {/* 4. Get Ready to Talk! */}
        {p.activity && (p.activity.wordBank.length > 0 || p.activity.expressions.length > 0) && (
          <Section id="activity" number="4" title={p.activity.title || "Get Ready to Talk!"} subtitle={t.activitySubtitle}>
            {(p.activity.situationEn || p.activity.situationUz) && (
              <div className="mb-5 rounded-2xl ink-panel p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-gold">{t.situation}</p>
                <p className="mt-1.5 font-semibold text-on-ink">{p.activity.situationEn}</p>
                <p className="mt-1 text-sm text-on-ink/70">{pick(locale, p.activity.situationKo, p.activity.situationUz)}</p>
              </div>
            )}

            {p.activity.wordBank.length > 0 && (
              <>
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold">{t.wordBankTitle}</h3>
                    <p className="text-sm text-foreground/60">{t.wordBankHint}</p>
                  </div>
                  <PlayAllButton texts={p.activity.wordBank.map((w) => w.sentence)} />
                </div>
                <ol className="grid gap-3 md:grid-cols-2">
                  {p.activity.wordBank.map((w, i) => (
                    <WordBankCard
                      key={w.key}
                      lessonPath={lessonPath}
                      item={w}
                      all={p.activity!.wordBank}
                      index={i}
                      initiallyDone={done.has(w.key)}
                      onDone={() => onDrillDone(w.key)}
                    />
                  ))}
                </ol>
              </>
            )}

            {p.activity.expressions.length > 0 && (
              <div className="mt-8">
                <h3 className="mb-3 text-lg font-bold">{t.expressionsTitle}</h3>
                <div className="grid gap-3 md:grid-cols-3">
                  {p.activity.expressions.map((x) => (
                    <div key={x.label + x.formula} className="rounded-2xl border border-border bg-surface p-4 card-shadow">
                      {x.label && (
                        <span className="inline-block rounded-md bg-orange-100 px-2 py-0.5 text-xs font-bold text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
                          {x.label}
                        </span>
                      )}
                      <p className="mt-2 font-bold">
                        <Formula text={x.formula} />
                      </p>
                      <p className="text-sm text-foreground/60">{pick(locale, x.meaningKo, x.meaningUz)}</p>
                      {x.example && (
                        <div className="mt-3 flex items-start gap-2 rounded-xl bg-surface-muted px-3 py-2">
                          <div className="min-w-0 flex-1 text-sm">
                            <p className="font-semibold">{x.example}</p>
                            <p className="text-foreground/60">{pick(locale, x.exampleKo, x.exampleUz)}</p>
                          </div>
                          <PronunciationButton text={x.example} size="sm" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Section>
        )}

        {/* 5. ACTIVITY 02 */}
        {p.paragraph && (
          <Section id="paragraph" number="5" title={p.paragraph.title || "Activity 02"} subtitle={t.paragraphSubtitle}>
            <ParagraphActivityView para={p.paragraph} />
          </Section>
        )}

        {/* AI speaking practice about this lesson */}
        {isNativeApp && (
          <Section id="ai-talk" title={tt.lessonTitle} subtitle={tt.lessonSubtitle}>
            <AiTalkPanel lesson={buildTalkContext(lesson)} />
          </Section>
        )}
      </div>
    </div>
  );
}
