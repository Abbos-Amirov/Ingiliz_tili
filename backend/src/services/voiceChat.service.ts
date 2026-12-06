import { execFile } from "child_process";
import { promisify } from "util";
import { mkdtemp, readFile, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import { OPENAI_API_KEY } from "../config/env";

const execFileAsync = promisify(execFile);

// Containers OpenAI's transcription endpoint accepts directly. Anything else
// — notably raw AAC (ADTS) from the native app's recorder plugin
// (capacitor-voice-recorder) — is converted to mp3 with ffmpeg first
// (installed in the backend Docker image).
const SUPPORTED_EXT = /\.(flac|mp3|mp4|mpeg|mpga|m4a|ogg|wav|webm)$/i;

async function toMp3(buffer: Buffer, filename: string): Promise<Buffer> {
  const dir = await mkdtemp(path.join(tmpdir(), "voice-"));
  try {
    const input = path.join(dir, path.basename(filename) || "input.bin");
    const output = path.join(dir, "out.mp3");
    await writeFile(input, buffer);
    await execFileAsync("ffmpeg", ["-i", input, "-vn", "-ac", "1", "-b:a", "64k", "-y", output]);
    return await readFile(output);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// Speech-to-text side of voice chat (see chat.controller.ts's voiceChat).
// No language is pinned — the learner may be practicing speaking in
// English, Korean, or Uzbek, and Whisper's auto-detection handles all
// three well enough to not need a locale-based hint.
const TRANSCRIBE_MODEL = "gpt-4o-mini-transcribe";

export async function transcribeSpeech(buffer: Buffer, filename: string, mimetype: string): Promise<string> {
  if (!OPENAI_API_KEY) {
    throw Object.assign(new Error("OPENAI_API_KEY is not configured"), { status: 503 });
  }

  let name = filename || "audio.webm";
  let type = mimetype || "audio/webm";
  let audio = buffer;
  if (!SUPPORTED_EXT.test(name) || /aac/i.test(type)) {
    audio = await toMp3(buffer, name);
    name = "audio.mp3";
    type = "audio/mpeg";
  }

  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(audio)], { type }), name);
  form.append("model", TRANSCRIBE_MODEL);

  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${OPENAI_API_KEY}` },
    body: form,
  });

  if (!response.ok) {
    throw Object.assign(new Error(`OpenAI transcription failed (${response.status})`), { status: 502 });
  }

  const data = (await response.json()) as { text?: string };
  return (data.text ?? "").trim();
}
