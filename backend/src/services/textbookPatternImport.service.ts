import Anthropic from "@anthropic-ai/sdk";
import { AI_API_KEY } from "../config/env";
import { lv1lesson18 } from "../data/textbook/lv1lesson18";
import type { PatternLessonContent } from "../data/textbook/types";
import type { ImportImage, ImportWarning } from "./textbookImport.service";

// AI import for "pattern" books (Lv.1+): photos of one lesson (오늘의 패턴,
// 대화문, 예문 연습, Advanced, Get Ready to Talk!) → a pattern-lesson draft.
// Same model and flow as textbookImport.service.ts (the Lv.0 layout); the
// admin reviews the draft before publishing.

const MODEL = "claude-opus-5-5";
const PRICE_IN = 4;
const PRICE_OUT = 20;

export interface PatternImportResult {
  lesson: { title: string; titleKo: string; titleUz: string; format: "pattern"; pattern: PatternLessonContent };
  warnings: ImportWarning[];
  usage: { model: string; inputTokens: number; outputTokens: number; usd: number };
}

// Lesson 18 without keys — the reference output.
function exampleOutput() {
  const strip = <T extends { key?: string }>(x: T) => {
    const { key: _k, ...rest } = x;
    return rest;
  };
  const p = lv1lesson18.pattern;
  return {
    title: lv1lesson18.title,
    titleKo: lv1lesson18.titleKo,
    titleUz: lv1lesson18.titleUz,
    subtitle: p.subtitle,
    subtitleKo: p.subtitleKo,
    subtitleUz: p.subtitleUz,
    iceBreaking: p.iceBreaking.map(strip),
    patterns: p.patterns.map((x) => ({ ...strip(x), examples: x.examples.map(({ key: _k, answers: _a, ...e }) => e) })),
    dialogueSpeakers: p.dialogueSpeakers,
    dialogue: p.dialogue.map(strip),
    dialogueOpenLine: p.dialogueOpenLine,
    advanced: p.advanced.map((g, i) => ({ patternNumber: i + 1, items: g.items.map(strip) })),
    activity: { ...p.activity, wordBank: p.activity.wordBank.map(strip) },
    paragraph: p.paragraph
      ? { ...p.paragraph, questions: p.paragraph.questions.map(strip), blanks: p.paragraph.blanks.map(strip) }
      : null,
    warnings: [],
  };
}

const SYSTEM_PROMPT = `You convert photographed pages of a Pallo! English textbook lesson (Lv.1 and up, for Korean-speaking learners) into structured data for a learning app. The app shows the book's Korean and its own Uzbek translation to learners, so every Korean text needs a natural Uzbek counterpart.

A lesson (N과) usually has:
- Header "N과 <English title>" + an English subtitle line → title, subtitle. titleKo / titleUz: short natural Korean and Uzbek titles; subtitleKo / subtitleUz: translations of the subtitle.
- "아이스 브레이킹" questions (Q1, Q2) → iceBreaking (question + Korean and Uzbek meaning).
- "오늘의 패턴" — numbered sentence patterns, e.g. "You're good at + 명사·동사-ing  ~을/를 잘하세요" → patterns[]: formula exactly as printed, formulaUz (same formula with Uzbek grammar words instead of Korean: 명사→ot, 동사→fe'l, 형용사→sifat, 문장→gap), meaningKo as printed, meaningUz.
  For every pattern ALSO WRITE a clear beginner explanation in Korean (explanationKo) and Uzbek (explanationUz): when to use it, what comes after it (noun / verb-ing / base verb…), the contraction, how to make it negative and a question, other subjects — 4–7 sentences, like the reference. tipKo / tipUz: one typical mistake shown as "wrong ✗ → right ✓".
  examples = that pattern's sentences from "예문 연습" (English + printed Korean + your Uzbek translation).
- "대화문" dialogue → dialogue[] (speaker, English, printed Korean, Uzbek). highlights = the phrases printed in bold. dialogueSpeakers = the speakers in order of appearance. If the last line has only a speaker name and an empty line for the learner, set dialogueOpenLine to that speaker (otherwise "").
- "Advanced" — groups of sentences, one group per pattern → advanced[] with patternNumber (1-based index of the pattern the group uses) and items (English, printed Korean, Uzbek).
- "ACTIVITY … Get Ready to Talk!" → activity: title, Situation in English / Korean (printed) / Uzbek. "Word bank": each line has an English sentence with one bold word or phrase and a Korean translation with a blank → wordBank[]: sentence, term (the bold part, exactly), meaningKo (the Korean words that fill the blank), meaningUz (Uzbek meaning of the term), sentenceKo (the Korean sentence with the blank filled in), sentenceUz (full Uzbek translation).
  "Learn useful expressions from this lesson" box → expressions[] (label like "5과 Expression 1", formula, meanings, example with Korean and Uzbek).

- "ACTIVITY 02 …" page with a skill list, a Questions table (My Story / Partner's Story) and "Complete Your Paragraph" → paragraph: title, instructions (English and Korean as printed + Uzbek), skills (English, printed Korean, Uzbek), questions (English, printed Korean, Uzbek).
  The printed paragraph has empty lines the learner fills with personal answers to the questions. Turn it into ONE model story: pick one skill and write text with the blanks as {{1}}, {{2}}… in reading order (if a line offers alternatives such as "Yes, I was. / No, I wasn't.", make that a blank too). For each blank: answer = the words that fit the model story, options = exactly 4 choices including the answer, where the 3 wrong ones are the typical grammar mistakes of the same words (wrong verb form, wrong preposition, will after when, ago instead of a duration…), hintKo / hintUz = one short sentence on why the answer is right. Every option string must be different from every option of every other blank. textKo / textUz = translation of the completed paragraph. If there is no such page, paragraph = null.

Rules:
1. Copy English and Korean exactly as printed. Ignore handwriting, page numbers and pages from other lessons.
2. Uzbek: natural, correct Uzbek in Latin script (use ' in o' g'), friendly, for a beginner — like the reference.
3. Do not invent book content. If a part is not in the photos, return an empty array / empty string for it.
4. warnings: anything unsure (blurry, cut off, missing page) as {path, note} with path like "patterns.1.examples.3.korean" or "activity.wordBank.4.term" and a short note in Uzbek. Empty if all is clear.

Output: a single JSON object (no code fences, no commentary) with exactly the keys of the reference below.

Reference — lesson 18 of the Lv.1 book in that format:
${JSON.stringify(exampleOutput())}`;

type Json = Record<string, unknown>;
const S = (v: unknown) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());
const A = (v: unknown): Json[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []) as Json[];
const SA = (v: unknown) => (Array.isArray(v) ? v.map(S).filter(Boolean) : []);

function normalize(raw: Json): { title: string; titleKo: string; titleUz: string; pattern: PatternLessonContent; warnings: ImportWarning[] } {
  const patterns = A(raw.patterns).map((p) => ({
    key: "",
    formula: S(p.formula),
    formulaUz: S(p.formulaUz),
    meaningKo: S(p.meaningKo),
    meaningUz: S(p.meaningUz),
    explanationKo: S(p.explanationKo),
    explanationUz: S(p.explanationUz),
    tipKo: S(p.tipKo),
    tipUz: S(p.tipUz),
    examples: A(p.examples)
      .map((e) => ({ key: "", english: S(e.english), answers: [] as string[], korean: S(e.korean), uzbek: S(e.uzbek) }))
      .filter((e) => e.english),
  }));
  const activity = (raw.activity && typeof raw.activity === "object" ? raw.activity : {}) as Json;
  const para = (raw.paragraph && typeof raw.paragraph === "object" ? raw.paragraph : null) as Json | null;
  const warnings: ImportWarning[] = [];
  // Four distinct options per blank, none repeated in another blank, answer included.
  const seen = new Set<string>();
  const blanks = para
    ? A(para.blanks).map((b, i) => {
        const answer = S(b.answer);
        let options = [...new Set(SA(b.options))];
        if (answer && !options.includes(answer)) options = [answer, ...options];
        options = options.filter((o) => o === answer || !seen.has(o)).slice(0, 4);
        if (answer && !options.includes(answer)) options[options.length - 1] = answer;
        options.forEach((o) => seen.add(o));
        if (options.length < 4) {
          warnings.push({ path: `paragraph.blanks.${i}.options`, note: "Variantlar 4 tadan kam — qo'shib qo'ying." });
        }
        return { key: "", answer, options, hintKo: S(b.hintKo), hintUz: S(b.hintUz) };
      })
    : [];
  return {
    title: S(raw.title),
    titleKo: S(raw.titleKo),
    titleUz: S(raw.titleUz),
    pattern: {
      subtitle: S(raw.subtitle),
      subtitleKo: S(raw.subtitleKo),
      subtitleUz: S(raw.subtitleUz),
      iceBreaking: A(raw.iceBreaking)
        .map((q) => ({ key: "", question: S(q.question), meaningKo: S(q.meaningKo), meaningUz: S(q.meaningUz) }))
        .filter((q) => q.question),
      patterns: patterns.filter((p) => p.formula),
      dialogueSpeakers: SA(raw.dialogueSpeakers),
      dialogue: A(raw.dialogue)
        .map((d) => ({
          key: "",
          speaker: S(d.speaker),
          english: S(d.english),
          korean: S(d.korean),
          uzbek: S(d.uzbek),
          highlights: SA(d.highlights),
        }))
        .filter((d) => d.english && d.speaker),
      dialogueOpenLine: S(raw.dialogueOpenLine),
      advanced: A(raw.advanced).map((g) => ({
        key: "",
        // resolved to the pattern's key after keys are assigned (see controller)
        patternKey: String(Number(g.patternNumber) || ""),
        items: A(g.items)
          .map((i) => ({ key: "", english: S(i.english), korean: S(i.korean), uzbek: S(i.uzbek) }))
          .filter((i) => i.english),
      })),
      activity: {
        title: S(activity.title),
        situationEn: S(activity.situationEn),
        situationKo: S(activity.situationKo),
        situationUz: S(activity.situationUz),
        wordBank: A(activity.wordBank)
          .map((w) => ({
            key: "",
            sentence: S(w.sentence),
            term: S(w.term),
            meaningKo: S(w.meaningKo),
            meaningUz: S(w.meaningUz),
            sentenceKo: S(w.sentenceKo),
            sentenceUz: S(w.sentenceUz),
          }))
          .filter((w) => w.sentence && w.term),
        expressions: A(activity.expressions)
          .map((x) => ({
            label: S(x.label),
            formula: S(x.formula),
            meaningKo: S(x.meaningKo),
            meaningUz: S(x.meaningUz),
            example: S(x.example),
            exampleKo: S(x.exampleKo),
            exampleUz: S(x.exampleUz),
          }))
          .filter((x) => x.formula),
      },
      paragraph: para
        ? {
            title: S(para.title),
            instructionEn: S(para.instructionEn),
            instructionKo: S(para.instructionKo),
            instructionUz: S(para.instructionUz),
            skills: A(para.skills)
              .map((x) => ({ english: S(x.english), korean: S(x.korean), uzbek: S(x.uzbek) }))
              .filter((x) => x.english),
            questions: A(para.questions)
              .map((q) => ({ key: "", question: S(q.question), korean: S(q.korean), uzbek: S(q.uzbek) }))
              .filter((q) => q.question),
            text: S(para.text),
            textKo: S(para.textKo),
            textUz: S(para.textUz),
            blanks,
          }
        : null,
    },
    warnings: [...A(raw.warnings).map((w) => ({ path: S(w.path), note: S(w.note) })).filter((w) => w.note), ...warnings],
  };
}

export async function importPatternLessonFromImages(
  images: ImportImage[],
  ctx: { level: number; lessonNumber: number },
): Promise<PatternImportResult> {
  if (!AI_API_KEY) {
    throw Object.assign(new Error("ENGLISH_AI_API_KEY is not configured"), { status: 503 });
  }
  const client = new Anthropic({ apiKey: AI_API_KEY });
  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium" },
    system: SYSTEM_PROMPT,
    messages: [
      {
        role: "user",
        content: [
          ...images.map((img) => ({
            type: "image" as const,
            source: { type: "base64" as const, media_type: img.mediaType, data: img.data.toString("base64") },
          })),
          {
            type: "text" as const,
            text: `These ${images.length} photo(s) are the pages of Lv.${ctx.level} lesson ${ctx.lessonNumber}, in order. Convert them into the lesson data.`,
          },
        ],
      },
    ],
  } as Parameters<typeof client.beta.messages.stream>[0]);

  const message = await stream.finalMessage();
  if (message.stop_reason === "refusal") {
    throw Object.assign(new Error("The AI declined to process these images. Try clearer photos of the pages."), { status: 422 });
  }
  if (message.stop_reason === "max_tokens") {
    throw Object.assign(new Error("The lesson was too long for one import. Try fewer pages at once."), { status: 422 });
  }
  const text = message.content
    .filter((b): b is Extract<(typeof message.content)[number], { type: "text" }> => b.type === "text")
    .map((b) => b.text)
    .join("");
  let parsed: ReturnType<typeof normalize>;
  try {
    parsed = normalize(JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)));
  } catch {
    throw Object.assign(new Error("The AI response could not be read. Please try again."), { status: 502 });
  }

  const usage = message.usage;
  const inputTokens =
    (usage.input_tokens ?? 0) + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
  const outputTokens = usage.output_tokens ?? 0;
  return {
    lesson: { title: parsed.title, titleKo: parsed.titleKo, titleUz: parsed.titleUz, format: "pattern", pattern: parsed.pattern },
    warnings: parsed.warnings,
    usage: {
      model: message.model,
      inputTokens,
      outputTokens,
      usd: Math.round(((inputTokens * PRICE_IN + outputTokens * PRICE_OUT) / 1_000_000) * 100) / 100,
    },
  };
}
