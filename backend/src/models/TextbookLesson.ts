import { Schema, model, InferSchemaType, Types, type SchemaDefinition } from "mongoose";
import { GRAMMAR_TYPES, KEYWORD_POS, LESSON_FORMATS, TRANSFORMS, VERB_TYPES } from "../config/textbook";

// One lesson (과) of the Pallo! textbook. Lessons 1–2 of Lv.0 are seeded
// from src/data/textbook/*.ts on first start (insert-only, see
// textbook.service.ts syncTextbookLessons); everything else is created in
// the admin "Textbooks" page — by AI import from page photos, then reviewed.
//
// Every exercise carries a stable string `key` (e.g. "L1-Q3") instead of
// relying on Mongo _ids, so re-syncing edited content never orphans a
// learner's saved progress (UserLessonProgress / UserMistake point at keys).
//
// Learner-facing text exists in Korean (from the book) and Uzbek (this app's
// second content language — see frontend/src/lib/contentLocale.ts).

const keywordSchema = new Schema(
  {
    word: { type: String, required: true },
    pronunciationKo: { type: String, default: "" },
    korean: { type: String, required: true },
    uzbek: { type: String, required: true },
    partOfSpeech: { type: String, enum: KEYWORD_POS, required: true },
  },
  { _id: false },
);

// "동사 한눈에 보기" — one row per verb family.
const verbTypeSchema = new Schema(
  {
    type: { type: String, enum: VERB_TYPES, required: true },
    meaningKo: { type: String, required: true },
    meaningUz: { type: String, required: true },
    examples: { type: [String], default: [] },
    baseSentence: { type: String, required: true },
  },
  { _id: false },
);

// "변형 한눈에 보기" — one card per transformation, holding the same base
// sentences transformed (I am happy. → I am not happy. → ...).
const transformCardSchema = new Schema(
  {
    transform: { type: String, enum: TRANSFORMS, required: true },
    ruleKo: { type: String, default: "" },
    ruleUz: { type: String, default: "" },
    sentences: { type: [String], default: [] },
    noteKo: { type: String, default: "" },
    noteUz: { type: String, default: "" },
  },
  { _id: false },
);

// "오늘의 퍼즐" — fill-in-the-blank rows. `prompt` holds "___" where the
// learner types; any entry of `answers` is accepted (e.g. don't / do not).
const puzzleRowSchema = new Schema(
  {
    key: { type: String, required: true },
    transform: { type: String, enum: TRANSFORMS, required: true },
    prompt: { type: String, required: true },
    answers: { type: [String], required: true },
    hintKo: { type: String, default: "" },
    hintUz: { type: String, default: "" },
  },
  { _id: false },
);

const puzzleSchema = new Schema(
  {
    verbType: { type: String, enum: VERB_TYPES, required: true },
    baseSentence: { type: String, required: true },
    baseMeaningKo: { type: String, default: "" },
    baseMeaningUz: { type: String, default: "" },
    pronunciationKo: { type: String, default: "" },
    rows: { type: [puzzleRowSchema], default: [] },
  },
  { _id: false },
);

// "Our Story" — open questions answered three times (I / She / He) and
// graded by AI. `examples` holds a model answer per round.
const storyQuestionSchema = new Schema(
  {
    key: { type: String, required: true },
    question: { type: String, required: true },
    pronunciationKo: { type: String, default: "" },
    meaningKo: { type: String, required: true },
    meaningUz: { type: String, required: true },
    grammarType: { type: String, enum: GRAMMAR_TYPES, required: true },
    examples: {
      type: new Schema({ 1: String, 2: String, 3: String }, { _id: false }),
      required: true,
    },
  },
  { _id: false },
);

// "스스로 변형하기" — the learner sees a sentence in Korean/Uzbek and writes
// it in English. Rows are checked server-side like puzzle blanks (any of
// `answers` is accepted); a `given` row is the printed worked example.
const selfTransformRowSchema = new Schema(
  {
    key: { type: String, required: true },
    labelKo: { type: String, required: true },
    labelUz: { type: String, required: true },
    promptKo: { type: String, required: true },
    promptUz: { type: String, required: true },
    answers: { type: [String], required: true },
    grammarType: { type: String, enum: GRAMMAR_TYPES, required: true },
    given: { type: Boolean, default: false },
  },
  { _id: false },
);

const selfTransformBlockSchema = new Schema(
  {
    key: { type: String, required: true },
    titleKo: { type: String, required: true },
    titleUz: { type: String, required: true },
    rows: { type: [selfTransformRowSchema], default: [] },
  },
  { _id: false },
);

// "문장 연습" — read aloud, check the meaning, then say it from the meaning.
const practiceSentenceSchema = new Schema(
  {
    key: { type: String, required: true },
    english: { type: String, required: true },
    pronunciationKo: { type: String, default: "" },
    korean: { type: String, required: true },
    uzbek: { type: String, required: true },
  },
  { _id: false },
);

// "프리토킹" — open questions on the day's topic (display only).
const freeTalkSchema = new Schema(
  {
    key: { type: String, required: true },
    question: { type: String, required: true },
    pronunciationKo: { type: String, default: "" },
    meaningKo: { type: String, required: true },
    meaningUz: { type: String, required: true },
  },
  { _id: false },
);

const verbQuizItemSchema = new Schema(
  {
    key: { type: String, required: true },
    word: { type: String, required: true },
    correctType: { type: String, enum: VERB_TYPES, required: true },
    exampleSentence: { type: String, required: true },
  },
  { _id: false },
);


// ─── "pattern" lessons (Lv.1+) ─────────────────────────────────────────────
// 오늘의 패턴: a few sentence patterns ("You're good at + 명사·동사-ing"), each
// explained and practised with example sentences, then a dialogue that uses
// them, Advanced sentences and the "Get Ready to Talk!" word bank.
const sub = <T extends SchemaDefinition>(def: T) => new Schema(def, { _id: false });
const str = { type: String, default: "" } as const;

const patternExampleSchema = sub({
  key: { type: String, required: true },
  english: { type: String, required: true },
  // Accepted typed answers for the "say it in English" drill (english + variants).
  answers: { type: [String], default: [] },
  korean: str,
  uzbek: str,
});

const patternSchema = sub({
  key: { type: String, required: true },
  formula: { type: String, required: true }, // as printed: "You're good at + 명사·동사-ing"
  formulaUz: str, // "You're good at + ot / fe'l-ing"
  meaningKo: str, // "~을/를 잘하세요"
  meaningUz: str,
  explanationKo: str, // how and when to use it
  explanationUz: str,
  tipKo: str, // a common mistake / extra note
  tipUz: str,
  examples: { type: [patternExampleSchema], default: [] },
});

const translatedLineSchema = sub({
  key: { type: String, required: true },
  english: { type: String, required: true },
  korean: str,
  uzbek: str,
});

const dialogueLineSchema = sub({
  key: { type: String, required: true },
  speaker: { type: String, required: true },
  english: { type: String, required: true },
  korean: str,
  uzbek: str,
  // Phrases printed in bold (the patterns at work) — highlighted in the app.
  highlights: { type: [String], default: [] },
});

const advancedGroupSchema = sub({
  key: { type: String, required: true },
  patternKey: str, // which pattern the group builds on
  items: { type: [translatedLineSchema], default: [] },
});

const wordBankSchema = sub({
  key: { type: String, required: true },
  sentence: { type: String, required: true }, // "You're good at archery. How often do you practice?"
  term: { type: String, required: true }, // the bold word / phrase: "archery"
  meaningKo: str, // what fills the Korean blank: "양궁"
  meaningUz: str,
  sentenceKo: str, // full translation
  sentenceUz: str,
});

const expressionSchema = sub({
  label: str, // "5과 Expression 1"
  formula: { type: String, required: true },
  meaningKo: str,
  meaningUz: str,
  example: str,
  exampleKo: str,
  exampleUz: str,
});

// ACTIVITY 02 (e.g. "My Surprisingly Useful Skill"): a skill list, interview
// questions and "Complete Your Paragraph" — a model paragraph whose blanks
// ({{1}}, {{2}}…) the learner fills by picking one of four options.
const paragraphBlankSchema = sub({
  key: { type: String, required: true },
  answer: { type: String, required: true },
  options: { type: [String], default: [] }, // 4 choices incl. the answer, unique across blanks
  hintKo: str, // why the answer is right
  hintUz: str,
});

const paragraphActivitySchema = sub({
  title: str,
  instructionEn: str,
  instructionKo: str,
  instructionUz: str,
  skills: { type: [sub({ english: { type: String, required: true }, korean: str, uzbek: str })], default: [] },
  questions: { type: [sub({ key: { type: String, required: true }, question: { type: String, required: true }, korean: str, uzbek: str })], default: [] },
  text: str, // "I'm good at {{1}}. …"
  textKo: str, // translation of the completed paragraph
  textUz: str,
  blanks: { type: [paragraphBlankSchema], default: [] },
});

const patternLessonSchema = sub({
  subtitle: str, // English line under the title
  subtitleKo: str,
  subtitleUz: str,
  iceBreaking: { type: [sub({ key: { type: String, required: true }, question: { type: String, required: true }, meaningKo: str, meaningUz: str })], default: [] },
  patterns: { type: [patternSchema], default: [] },
  dialogueSpeakers: { type: [String], default: [] },
  dialogue: { type: [dialogueLineSchema], default: [] },
  // The speaker of the empty last line the learner completes ("" = none).
  dialogueOpenLine: str,
  advanced: { type: [advancedGroupSchema], default: [] },
  activity: {
    type: sub({
      title: str,
      situationEn: str,
      situationKo: str,
      situationUz: str,
      wordBank: { type: [wordBankSchema], default: [] },
      expressions: { type: [expressionSchema], default: [] },
    }),
    default: null,
  },
  paragraph: { type: paragraphActivitySchema, default: null },
});

const textbookLessonSchema = new Schema({
  // Book level (Lv.0, Lv.1, ...). Lesson numbers restart in every book, so
  // (level, lessonNumber) is the unique key — see the index below.
  level: { type: Number, required: true, default: 0 },
  lessonNumber: { type: Number, required: true },
  title: { type: String, required: true },
  titleKo: { type: String, default: "" },
  titleUz: { type: String, default: "" },
  partOfSpeechGuide: {
    type: [
      new Schema(
        {
          partOfSpeech: { type: String, enum: KEYWORD_POS, required: true },
          descriptionKo: String,
          descriptionUz: String,
          exampleKo: String,
          exampleUz: String,
        },
        { _id: false },
      ),
    ],
    default: [],
  },
  keywords: { type: [keywordSchema], default: [] },
  verbTypes: { type: [verbTypeSchema], default: [] },
  verbRuleKo: { type: String, default: "" },
  verbRuleUz: { type: String, default: "" },
  shapeTransforms: { type: [transformCardSchema], default: [] },
  subjectTenseTransforms: { type: [transformCardSchema], default: [] },
  imperative: {
    type: new Schema(
      { ruleKo: String, ruleUz: String, examples: [String], dontRuleKo: String, dontRuleUz: String, dontExample: String },
      { _id: false },
    ),
    default: null,
  },
  puzzles: { type: [puzzleSchema], default: [] },
  storyQuestions: { type: [storyQuestionSchema], default: [] },
  verbClassificationQuiz: { type: [verbQuizItemSchema], default: [] },
  selfTransform: { type: [selfTransformBlockSchema], default: [] },
  sentencePractice: { type: [practiceSentenceSchema], default: [] },
  freeTalk: { type: [freeTalkSchema], default: [] },
  // The lesson video (made with this lesson's words), uploaded in the admin
  // and stored in public/videos like Shadowing videos. "" = no video.
  videoUrl: { type: String, default: "" },
  // Which layout this lesson uses (see LESSON_FORMATS). Pattern lessons keep
  // their content in `pattern`; the classic arrays above stay empty.
  format: { type: String, enum: LESSON_FORMATS, default: "classic" },
  pattern: { type: patternLessonSchema, default: null },
  // Lifecycle: AI-imported lessons start as "draft" and are only visible to
  // learners once an admin publishes them. Lessons that predate this field
  // are treated as published (see syncTextbookLessons migration).
  status: { type: String, enum: ["draft", "published"], default: "published" },
  // Where the content came from: authored in code (src/data/textbook), built
  // by the admin AI import, or created/edited by hand in the admin.
  source: { type: String, enum: ["seed", "ai", "admin"], default: "seed" },
  // Things the AI import was unsure about, shown to the admin as review
  // hints ({ path: "keywords.3.uzbek", note: "blurry" }). Cleared by the admin.
  aiWarnings: {
    type: [new Schema({ path: { type: String, default: "" }, note: { type: String, required: true } }, { _id: false })],
    default: [],
  },
  // Token usage + estimated USD of the AI import that produced this lesson.
  aiUsage: {
    type: new Schema(
      { model: String, inputTokens: Number, outputTokens: Number, usd: Number, createdAt: Date },
      { _id: false },
    ),
    default: null,
  },
  updatedAt: { type: Date, default: Date.now },
});

textbookLessonSchema.index({ level: 1, lessonNumber: 1 }, { unique: true });

export type TextbookLessonDoc = InferSchemaType<typeof textbookLessonSchema> & { _id: Types.ObjectId };

export const TextbookLesson = model("TextbookLesson", textbookLessonSchema);
