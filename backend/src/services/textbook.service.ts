import { createHash } from "crypto";
import { existsSync } from "fs";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { OPENAI_API_KEY, PUBLIC_BASE_URL } from "../config/env";
import { CHECKLIST_COLUMNS, ChecklistColumn } from "../config/textbook";
import { TEXTBOOK_LESSONS } from "../data/textbook";
import { TEXTBOOK_BOOKS } from "../data/textbook/books";
import { TextbookBook } from "../models/TextbookBook";
import { TextbookLesson, TextbookLessonDoc } from "../models/TextbookLesson";
import type { UserLessonProgressDoc } from "../models/UserLessonProgress";
import { Word } from "../models/Word";
import { IrregularVerb } from "../models/IrregularVerb";
import { verbSpeakableTexts } from "./irregularVerbs.service";
import { generateWordAudio, synthesizeSpeechBuffer } from "./tts.service";

// ─── Content sync ──────────────────────────────────────────────────────────

// Seeds the lessons and books authored in code (src/data/textbook) on server
// start — insert-only: once a lesson/book exists in the database it is owned
// by the admin (Textbooks page) and never overwritten from code again.
export async function syncTextbookLessons(): Promise<void> {
  // One-time migrations from earlier versions: lessons saved before books
  // existed have no `level` (they're Lv.0), the old unique index on
  // lessonNumber alone would block a Lv.1 "lesson 1", and lessons saved
  // before drafts existed are published seed lessons. All no-ops once applied.
  await TextbookLesson.updateMany({ level: { $exists: false } }, { $set: { level: 0 } });
  await TextbookLesson.collection.dropIndex("lessonNumber_1").catch(() => undefined);
  await TextbookLesson.updateMany({ status: { $exists: false } }, { $set: { status: "published", source: "seed" } });

  let inserted = 0;
  for (const seed of TEXTBOOK_LESSONS) {
    const res = await TextbookLesson.updateOne(
      { level: seed.level, lessonNumber: seed.lessonNumber },
      { $setOnInsert: { ...seed, status: "published", source: "seed", updatedAt: new Date() } },
      { upsert: true, runValidators: true },
    );
    inserted += res.upsertedCount;
  }
  // Sections added to a pattern seed lesson after it was first inserted
  // (e.g. ACTIVITY 02) are filled in once — only where still missing.
  for (const seed of TEXTBOOK_LESSONS) {
    if (!("pattern" in seed) || !seed.pattern.paragraph) continue;
    await TextbookLesson.updateOne(
      { level: seed.level, lessonNumber: seed.lessonNumber, format: "pattern", "pattern.paragraph": null },
      { $set: { "pattern.paragraph": seed.pattern.paragraph } },
    );
  }
  await TextbookLesson.syncIndexes();

  // Books seeded as placeholders ("Level 1", no cover) get their real details
  // once they're known in code — only while still untouched by the admin.
  for (const book of TEXTBOOK_BOOKS) {
    if (book.coverUrl) {
      await TextbookBook.updateOne(
        { level: book.level, title: `Level ${book.level}`, coverUrl: null, coverImage: null },
        { $set: { title: book.title, subtitle: book.subtitle, coverUrl: book.coverUrl, updatedAt: new Date() } },
      );
    }
    await TextbookBook.updateOne(
      { level: book.level, lessonFormat: { $exists: false } },
      { $set: { lessonFormat: book.lessonFormat } },
    );
  }
  await TextbookLesson.updateMany({ format: { $exists: false } }, { $set: { format: "classic" } });

  for (const book of TEXTBOOK_BOOKS) {
    await TextbookBook.updateOne(
      { level: book.level },
      { $setOnInsert: { ...book, updatedAt: new Date() } },
      { upsert: true },
    );
  }
  console.log(`Textbook: ${TEXTBOOK_LESSONS.length} seed lesson(s) checked, ${inserted} inserted`);
  await ensureKeywordWords();
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Every textbook keyword should also exist in the app's vocabulary (Word),
// so it shows up in All Words, can be placed in the Memory Palace, etc.
// Keywords already in the vocabulary (matched case-insensitively) are left
// alone; missing ones are created from the lesson's own translations with
// category "textbook" and lesson 0 (kept out of the old word-lesson listing,
// see lessons.controller.ts), and get pronunciation clips in the background.
export async function ensureKeywordWords(): Promise<void> {
  const keywords = new Map<string, { word: string; korean: string; uzbek: string; partOfSpeech: string }>();
  const lessons = await TextbookLesson.find({ status: "published" }).select("keywords").lean();
  for (const l of lessons) {
    for (const k of l.keywords) if (k.word?.trim()) keywords.set(k.word.trim().toLowerCase(), k);
  }
  if (keywords.size === 0) return;

  const existing = await Word.find({
    $or: Array.from(keywords.keys()).map((w) => ({ english: { $regex: `^${escapeRegex(w)}$`, $options: "i" } })),
  })
    .select("english")
    .lean();
  const have = new Set(existing.map((w) => w.english.trim().toLowerCase()));

  const created: { id: string; english: string; korean: string }[] = [];
  for (const [key, k] of keywords) {
    if (have.has(key)) continue;
    try {
      const doc = await Word.create({
        english: key,
        korean: k.korean,
        uzbek: k.uzbek,
        partOfSpeech: k.partOfSpeech,
        category: "textbook",
        lessonNumber: 0,
        lessonNumberEnd: 0,
      });
      created.push({ id: String(doc._id), english: doc.english, korean: doc.korean });
    } catch (err) {
      console.error(`Textbook keyword "${k.word}" could not be saved as a Word:`, (err as Error).message);
    }
  }
  if (created.length === 0) return;
  console.log(`Textbook: added ${created.length} keyword(s) to the vocabulary`);

  if (!OPENAI_API_KEY) return;
  // Same clips admin-created words get; best-effort, in the background.
  void (async () => {
    for (const w of created) {
      try {
        const urls = await generateWordAudio(w.id, w.english, w.korean);
        await Word.updateOne({ _id: w.id }, urls);
      } catch (err) {
        console.error(`Audio for keyword "${w.english}" failed:`, (err as Error).message);
      }
    }
  })();
}

// ─── Puzzle checking ───────────────────────────────────────────────────────

// Lenient comparison for typed blanks: case, curly apostrophes, extra spaces
// and trailing punctuation don't matter ("Don’t" == "don't").
export function normalizeBlank(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‘’ʼ`]/g, "'")
    .replace(/[.!?,]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function isBlankCorrect(answer: string, accepted: string[]): boolean {
  const a = normalizeBlank(answer);
  return a.length > 0 && accepted.some((x) => normalizeBlank(x) === a);
}

// "I'm good at {{1}}." + blanks → the completed paragraph (one line, for audio).
export function fillParagraph(text: string, blanks: { answer: string }[]): string {
  return text
    .replace(/\{\{(\d+)\}\}/g, (_, n: string) => blanks[Number(n) - 1]?.answer ?? "")
    .replace(/\s*\n\s*/g, " ")
    .trim();
}

// Whole-sentence comparison for "say it in English" drills: also ignores
// punctuation anywhere and treats contractions and full forms alike
// ("You're good at drawing" == "you are good at drawing.").
export function normalizeSentence(text: string): string {
  return ` ${text.toLowerCase().replace(/[‘’ʼ`]/g, "'")} `
    .replace(/\bcan't\b/g, "cannot")
    .replace(/\bwon't\b/g, "will not")
    .replace(/n't\b/g, " not")
    .replace(/'re\b/g, " are")
    .replace(/'m\b/g, " am")
    .replace(/'ve\b/g, " have")
    .replace(/'ll\b/g, " will")
    .replace(/'d\b/g, " would")
    .replace(/\b(it|that|he|she|what|there|here|who|where)'s\b/g, "$1 is")
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isSentenceCorrect(answer: string, accepted: string[]): boolean {
  const a = normalizeSentence(answer);
  return a.length > 0 && accepted.some((x) => normalizeSentence(x) === a);
}

// "I am ___ happy." + "not" → "I am not happy."
export function fillPrompt(prompt: string, answer: string): string {
  return prompt.replace("___", answer);
}

// ─── Auto-filled 문장 변형 체크 table ──────────────────────────────────────

export type Checklist = Record<1 | 2 | 3, Record<ChecklistColumn, boolean>>;

// One row per round, one column per CHECKLIST_COLUMNS entry. A cell is ticked
// only by a correct (AI-graded) Our Story answer in that round that actually
// uses the feature; "subject_change" is ticked by any correct answer in the
// She / He rounds. Learners cannot tick cells by hand.
export function computeChecklist(progress: Pick<UserLessonProgressDoc, "storyAnswers"> | null): Checklist {
  const empty = () =>
    Object.fromEntries(CHECKLIST_COLUMNS.map((c) => [c, false])) as Record<ChecklistColumn, boolean>;
  const checklist: Checklist = { 1: empty(), 2: empty(), 3: empty() };
  for (const a of progress?.storyAnswers ?? []) {
    if (!a.isCorrect) continue;
    const row = checklist[a.round as 1 | 2 | 3];
    if (!row) continue;
    for (const f of a.features) {
      if ((CHECKLIST_COLUMNS as readonly string[]).includes(f)) row[f as ChecklistColumn] = true;
    }
    if (a.round >= 2) row.subject_change = true;
  }
  return checklist;
}

// ─── Pronunciation audio ───────────────────────────────────────────────────

// Lesson text is voiced with the same OpenAI TTS the word clips use (see
// tts.service.ts) — the browser's speechSynthesis doesn't work in the
// Android app's WebView. Clips are content-addressed by text, generated in
// the background after sync, and served from the persisted /audio mount.
const AUDIO_DIR = path.resolve(process.cwd(), "public/audio/textbook");

function audioFileName(text: string): string {
  return `${createHash("sha1").update(text.trim()).digest("hex").slice(0, 20)}.mp3`;
}

// Every English string a learner can press 🔊 on.
export function lessonSpeakableTexts(
  lesson: Pick<
    TextbookLessonDoc,
    | "keywords"
    | "shapeTransforms"
    | "subjectTenseTransforms"
    | "imperative"
    | "puzzles"
    | "storyQuestions"
    | "verbTypes"
    | "selfTransform"
    | "sentencePractice"
    | "freeTalk"
  > & { pattern?: TextbookLessonDoc["pattern"] },
): string[] {
  const texts = new Set<string>();
  for (const k of lesson.keywords) texts.add(k.word);
  for (const v of lesson.verbTypes) texts.add(v.baseSentence);
  for (const card of [...lesson.shapeTransforms, ...lesson.subjectTenseTransforms]) {
    for (const s of card.sentences) texts.add(s);
  }
  if (lesson.imperative) {
    for (const s of lesson.imperative.examples ?? []) texts.add(s);
    if (lesson.imperative.dontExample) texts.add(lesson.imperative.dontExample);
  }
  for (const p of lesson.puzzles) {
    texts.add(p.baseSentence);
    for (const r of p.rows) texts.add(fillPrompt(r.prompt, r.answers[0]));
  }
  for (const q of lesson.storyQuestions) {
    texts.add(q.question);
    for (const round of [1, 2, 3] as const) {
      const ex = (q.examples as Record<string, string | undefined>)[round];
      if (ex) texts.add(ex);
    }
  }
  for (const b of lesson.selfTransform ?? []) for (const r of b.rows) if (r.answers[0]) texts.add(r.answers[0]);
  for (const p of lesson.sentencePractice ?? []) texts.add(p.english);
  for (const q of lesson.freeTalk ?? []) texts.add(q.question);
  const pl = lesson.pattern;
  if (pl) {
    for (const q of pl.iceBreaking ?? []) texts.add(q.question);
    for (const p of pl.patterns ?? []) for (const e of p.examples ?? []) texts.add(e.english);
    for (const d of pl.dialogue ?? []) texts.add(d.english);
    for (const g of pl.advanced ?? []) for (const i of g.items ?? []) texts.add(i.english);
    for (const w of pl.activity?.wordBank ?? []) {
      texts.add(w.sentence);
      texts.add(w.term);
    }
    for (const x of pl.activity?.expressions ?? []) if (x.example) texts.add(x.example);
    const para = pl.paragraph;
    if (para) {
      for (const sk of para.skills ?? []) texts.add(sk.english);
      for (const q of para.questions ?? []) texts.add(q.question);
      const full = fillParagraph(para.text ?? "", para.blanks ?? []);
      if (full) texts.add(full);
    }
  }
  return Array.from(texts).filter((t) => t.trim().length > 0);
}

// text → URL, for clips that already exist on disk (the rest fall back to
// speechSynthesis on the client until the background job catches up).
export function lessonAudioMap(texts: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (const t of texts) {
    const file = audioFileName(t);
    if (existsSync(path.join(AUDIO_DIR, file))) map[t] = `${PUBLIC_BASE_URL}/audio/textbook/${file}`;
  }
  return map;
}

// Generates any missing clips, a few at a time. Fire-and-forget from server
// start; failures are logged and retried on the next start.
export async function generateMissingLessonAudio(): Promise<void> {
  if (!OPENAI_API_KEY) {
    console.log("Textbook audio: OPENAI_API_KEY not set, skipping (clients fall back to speechSynthesis)");
    return;
  }
  await mkdir(AUDIO_DIR, { recursive: true });
  const lessons = await TextbookLesson.find().lean();
  // Also every form on the Irregular Verbs page (same clip store).
  const verbs = await IrregularVerb.find().select("base past participle ing").lean();
  const missing = Array.from(
    new Set([...lessons.flatMap((l) => lessonSpeakableTexts(l)), ...verbSpeakableTexts(verbs)]),
  ).filter(
    (t) => !existsSync(path.join(AUDIO_DIR, audioFileName(t))),
  );
  if (missing.length === 0) return;
  console.log(`Textbook audio: generating ${missing.length} clip(s)`);
  let failed = 0;
  const CONCURRENCY = 3;
  for (let i = 0; i < missing.length; i += CONCURRENCY) {
    await Promise.all(
      missing.slice(i, i + CONCURRENCY).map(async (text) => {
        try {
          const buffer = await synthesizeSpeechBuffer(text);
          await writeFile(path.join(AUDIO_DIR, audioFileName(text)), buffer);
        } catch (err) {
          failed++;
          console.error(`Textbook audio failed for "${text}":`, (err as Error).message);
        }
      }),
    );
  }
  console.log(`Textbook audio: done (${missing.length - failed} ok, ${failed} failed)`);
}

// ─── Stable exercise keys ──────────────────────────────────────────────────

type Keyed = { key?: string | null };

// Gives every exercise row a stable key (learner progress points at keys).
// Existing keys are kept; new rows (AI import or added in the admin editor)
// get `${prefix}-<section><n>` keys that don't collide with existing ones.
export function ensureLessonKeys(
  lesson: {
    puzzles?: { rows?: Keyed[] }[];
    storyQuestions?: Keyed[];
    verbClassificationQuiz?: Keyed[];
    selfTransform?: (Keyed & { rows?: Keyed[] })[];
    sentencePractice?: Keyed[];
    freeTalk?: Keyed[];
    pattern?: {
      iceBreaking?: Keyed[];
      patterns?: (Keyed & { examples?: Keyed[] })[];
      dialogue?: Keyed[];
      advanced?: (Keyed & { items?: Keyed[] })[];
      activity?: { wordBank?: Keyed[] } | null;
      paragraph?: { questions?: Keyed[]; blanks?: Keyed[] } | null;
    } | null;
  },
  prefix: string,
): void {
  const used = new Set<string>();
  const all: Keyed[] = [
    ...(lesson.puzzles ?? []).flatMap((p) => p.rows ?? []),
    ...(lesson.storyQuestions ?? []),
    ...(lesson.verbClassificationQuiz ?? []),
    ...(lesson.selfTransform ?? []),
    ...(lesson.selfTransform ?? []).flatMap((b) => b.rows ?? []),
    ...(lesson.sentencePractice ?? []),
    ...(lesson.freeTalk ?? []),
    ...(lesson.pattern?.iceBreaking ?? []),
    ...(lesson.pattern?.patterns ?? []),
    ...(lesson.pattern?.patterns ?? []).flatMap((p) => p.examples ?? []),
    ...(lesson.pattern?.dialogue ?? []),
    ...(lesson.pattern?.advanced ?? []),
    ...(lesson.pattern?.advanced ?? []).flatMap((g) => g.items ?? []),
    ...(lesson.pattern?.activity?.wordBank ?? []),
    ...(lesson.pattern?.paragraph?.questions ?? []),
    ...(lesson.pattern?.paragraph?.blanks ?? []),
  ];
  for (const item of all) if (item.key) used.add(item.key);
  let n = 0;
  const next = (section: string) => {
    let k: string;
    do k = `${prefix}-${section}${++n}`;
    while (used.has(k));
    used.add(k);
    return k;
  };
  (lesson.puzzles ?? []).forEach((p) => (p.rows ?? []).forEach((r) => (r.key ||= next("P"))));
  (lesson.storyQuestions ?? []).forEach((q) => (q.key ||= next("Q")));
  (lesson.verbClassificationQuiz ?? []).forEach((v) => (v.key ||= next("V")));
  (lesson.selfTransform ?? []).forEach((b) => {
    b.key ||= next("S");
    (b.rows ?? []).forEach((r) => (r.key ||= next("SR")));
  });
  (lesson.sentencePractice ?? []).forEach((s) => (s.key ||= next("SP")));
  (lesson.freeTalk ?? []).forEach((f) => (f.key ||= next("FT")));
  const pl = lesson.pattern;
  if (pl) {
    (pl.iceBreaking ?? []).forEach((q) => (q.key ||= next("IB")));
    (pl.patterns ?? []).forEach((p) => {
      p.key ||= next("PT");
      (p.examples ?? []).forEach((e) => (e.key ||= next("PE")));
    });
    (pl.dialogue ?? []).forEach((d) => (d.key ||= next("D")));
    (pl.advanced ?? []).forEach((g) => {
      g.key ||= next("AG");
      (g.items ?? []).forEach((i) => (i.key ||= next("A")));
    });
    (pl.activity?.wordBank ?? []).forEach((w) => (w.key ||= next("WB")));
    (pl.paragraph?.questions ?? []).forEach((q) => (q.key ||= next("PQ")));
    (pl.paragraph?.blanks ?? []).forEach((b) => (b.key ||= next("PB")));
  }
}

// Fire-and-forget after a lesson is published or a published lesson is
// edited: add new keywords to the vocabulary and voice any new text.
export function refreshLessonSideEffects(): void {
  ensureKeywordWords()
    .then(() => generateMissingLessonAudio())
    .catch((err) => console.error("Textbook side effects failed:", (err as Error).message));
}
