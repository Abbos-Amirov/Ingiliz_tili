import { RequestHandler } from "express";
import { Types } from "mongoose";
import { GrammarType, ROUND_SUBJECTS, Transform, VERB_TYPES, VerbType } from "../config/textbook";
import { TextbookLesson, TextbookLessonDoc } from "../models/TextbookLesson";
import { UserLessonProgress } from "../models/UserLessonProgress";
import { UserMistake } from "../models/UserMistake";
import { gradeStoryAnswer } from "../services/ai.service";
import { PUBLIC_BASE_URL } from "../config/env";
import { TextbookBook } from "../models/TextbookBook";

// Book fields for listings — the cover bytes themselves are only read by bookCover.
export const BOOK_LIST_FIELDS = "level title subtitle coverUrl updatedAt coverImage.contentType";
import {
  computeChecklist,
  fillPrompt,
  isBlankCorrect,
  isSentenceCorrect,
  lessonAudioMap,
  lessonSpeakableTexts,
} from "../services/textbook.service";

const VERB_TYPE_TO_GRAMMAR: Record<VerbType, GrammarType> = {
  be_verb: "be_verb",
  general_verb: "general_verb",
  modal_verb: "modal",
};

function transformToGrammar(transform: Transform, verbType: VerbType): GrammarType {
  return transform === "base" ? VERB_TYPE_TO_GRAMMAR[verbType] : transform;
}

const GRAMMAR_FOCUS_LABEL: Record<GrammarType, string> = {
  be_verb: "a basic sentence with a be-verb (am / is / are)",
  general_verb: "a basic sentence with a general (action) verb",
  modal: "a basic sentence with a modal verb (can / will / should) + base verb",
  negative: "a negative sentence (don't / doesn't / not)",
  question: "a yes/no question",
  wh_question: "a wh-question",
  subject: "a sentence with the given subject",
  past: "the simple past tense",
  future: "the future with will + base verb",
  continuous: "the present continuous (be + verb-ing)",
  imperative: "an imperative (command) sentence",
};

function parseLevel(levelParam: unknown): number | null {
  const level = Number(levelParam);
  return Number.isInteger(level) && level >= 0 ? level : null;
}

async function findLesson(levelParam: unknown, lessonNumberParam: unknown) {
  const level = parseLevel(levelParam);
  const n = Number(lessonNumberParam);
  if (level === null || !Number.isInteger(n) || n < 1) return null;
  return TextbookLesson.findOne({ level, lessonNumber: n, status: "published" });
}

// Public book shape: an uploaded cover is served by GET /books/:level/cover
// (cache-busted by updatedAt); otherwise the bundled frontend image path.
export function publicBook(b: {
  level: number;
  title: string;
  subtitle?: string | null;
  coverUrl?: string | null;
  coverImage?: { contentType?: string | null } | null;
  updatedAt?: Date | null;
}) {
  const cover = b.coverImage?.contentType
    ? `${PUBLIC_BASE_URL}/api/textbook/books/${b.level}/cover?v=${new Date(b.updatedAt ?? 0).getTime()}`
    : b.coverUrl ?? null;
  return { level: b.level, title: b.title, subtitle: b.subtitle ?? "", coverUrl: cover };
}

// The lesson as sent to learners: puzzle answers are stripped (blanks are
// checked server-side, see checkPuzzle) — everything else is display content.
function publicLesson(lesson: TextbookLessonDoc) {
  return {
    _id: lesson._id,
    level: lesson.level,
    lessonNumber: lesson.lessonNumber,
    title: lesson.title,
    titleKo: lesson.titleKo,
    titleUz: lesson.titleUz,
    videoUrl: lesson.videoUrl ?? "",
    partOfSpeechGuide: lesson.partOfSpeechGuide,
    keywords: lesson.keywords,
    verbTypes: lesson.verbTypes,
    verbRuleKo: lesson.verbRuleKo,
    verbRuleUz: lesson.verbRuleUz,
    shapeTransforms: lesson.shapeTransforms,
    subjectTenseTransforms: lesson.subjectTenseTransforms,
    imperative: lesson.imperative,
    puzzles: lesson.puzzles.map((p) => ({
      verbType: p.verbType,
      baseSentence: p.baseSentence,
      baseMeaningKo: p.baseMeaningKo,
      baseMeaningUz: p.baseMeaningUz,
      pronunciationKo: p.pronunciationKo,
      rows: p.rows.map((r) => ({ key: r.key, transform: r.transform, prompt: r.prompt, hintKo: r.hintKo, hintUz: r.hintUz })),
    })),
    storyQuestions: lesson.storyQuestions,
    verbClassificationQuiz: lesson.verbClassificationQuiz,
    selfTransform: (lesson.selfTransform ?? []).map((b) => ({
      key: b.key,
      titleKo: b.titleKo,
      titleUz: b.titleUz,
      rows: b.rows.map((r) => ({
        key: r.key,
        labelKo: r.labelKo,
        labelUz: r.labelUz,
        promptKo: r.promptKo,
        promptUz: r.promptUz,
        given: r.given,
        // only the printed worked example ships with its answer
        answer: r.given ? r.answers[0] : null,
      })),
    })),
    sentencePractice: lesson.sentencePractice ?? [],
    freeTalk: lesson.freeTalk ?? [],
    format: lesson.format ?? "classic",
    // Pattern lessons: everything is display content except the drill
    // answer variants (checked by checkPatternItem).
    pattern: lesson.pattern
      ? {
          // plain object (the lesson is a hydrated Mongoose document)
          ...(JSON.parse(JSON.stringify(lesson.pattern)) as NonNullable<TextbookLessonDoc["pattern"]>),
          patterns: (lesson.pattern.patterns ?? []).map((p) => ({
            key: p.key,
            formula: p.formula,
            formulaUz: p.formulaUz,
            meaningKo: p.meaningKo,
            meaningUz: p.meaningUz,
            explanationKo: p.explanationKo,
            explanationUz: p.explanationUz,
            tipKo: p.tipKo,
            tipUz: p.tipUz,
            examples: (p.examples ?? []).map(({ key, english, korean, uzbek }) => ({ key, english, korean, uzbek })),
          })),
        }
      : null,
  };
}

type PatternKeys = {
  patterns?: { examples?: { key: string }[] | null }[] | null;
  activity?: { wordBank?: { key: string }[] | null } | null;
} | null;

function patternItemKeys(pattern: PatternKeys | undefined): string[] {
  if (!pattern) return [];
  return [
    ...(pattern.patterns ?? []).flatMap((p) => (p.examples ?? []).map((e) => e.key)),
    ...(pattern.activity?.wordBank ?? []).map((w) => w.key),
  ];
}

function progressSummary(
  lesson: Pick<TextbookLessonDoc, "puzzles" | "storyQuestions"> & {
    selfTransform?: { rows: { key: string; given?: boolean | null }[] }[] | null;
    pattern?: PatternKeys;
  },
  progress: { completedExercises: string[]; storyAnswers: { isCorrect: boolean }[] } | null,
) {
  // completedExercises holds both puzzle-row and self-transform-row keys.
  const done = new Set(progress?.completedExercises ?? []);
  const puzzleKeys = lesson.puzzles.flatMap((p) => p.rows.map((r) => r.key));
  // Pattern lessons count their "say it in English" drills and word-bank
  // items as drills too.
  const drillKeys = [
    ...(lesson.selfTransform ?? []).flatMap((b) => b.rows.filter((r) => !r.given).map((r) => r.key)),
    ...patternItemKeys(lesson.pattern),
  ];
  const puzzleTotal = puzzleKeys.length;
  const storyTotal = lesson.storyQuestions.length * 3;
  return {
    puzzleDone: puzzleKeys.filter((k) => done.has(k)).length,
    drillDone: drillKeys.filter((k) => done.has(k)).length,
    drillTotal: drillKeys.length,
    puzzleTotal,
    storyDone: progress?.storyAnswers.filter((a) => a.isCorrect).length ?? 0,
    storyTotal,
  };
}

async function userProgressByLesson(userId: string, lessonIds: Types.ObjectId[]) {
  const progresses = await UserLessonProgress.find({ userId, lessonId: { $in: lessonIds } }).lean();
  return new Map(progresses.map((p) => [String(p.lessonId), p]));
}

// GET /api/textbook/books — the shelf: every book with its lesson count and
// this learner's overall progress in it.
export const listTextbookBooks: RequestHandler = async (req, res, next) => {
  try {
    const books = await TextbookBook.find().select(BOOK_LIST_FIELDS).sort({ level: 1 }).lean();
    const lessons = await TextbookLesson.find({ status: "published" })
      .select(
        "level puzzles.rows.key storyQuestions.key selfTransform.rows.key selfTransform.rows.given pattern.patterns.examples.key pattern.activity.wordBank.key",
      )
      .lean();
    const byLesson = await userProgressByLesson(req.user!.id, lessons.map((l) => l._id));
    res.json({
      books: books.map((book) => {
        const own = lessons.filter((l) => l.level === book.level);
        const totals = own.reduce(
          (acc, l) => {
            const p = progressSummary(l, byLesson.get(String(l._id)) ?? null);
            return {
              done: acc.done + p.puzzleDone + p.drillDone + p.storyDone,
              total: acc.total + p.puzzleTotal + p.drillTotal + p.storyTotal,
            };
          },
          { done: 0, total: 0 },
        );
        return { ...publicBook(book), lessonCount: own.length, available: own.length > 0, ...totals };
      }),
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/textbook/books/:level/lessons
export const listTextbookLessons: RequestHandler = async (req, res, next) => {
  try {
    const level = parseLevel(req.params.level);
    const book = level === null ? null : await TextbookBook.findOne({ level }).select(BOOK_LIST_FIELDS).lean();
    if (level === null || !book) {
      res.status(404).json({ error: "Book not found" });
      return;
    }
    const lessons = await TextbookLesson.find({ level, status: "published" }).sort({ lessonNumber: 1 });
    const byLesson = await userProgressByLesson(req.user!.id, lessons.map((l) => l._id));
    res.json({
      book: publicBook(book),
      lessons: lessons.map((l) => ({
        _id: l._id,
        level: l.level,
        lessonNumber: l.lessonNumber,
        title: l.title,
        titleKo: l.titleKo,
        titleUz: l.titleUz,
        keywordCount: l.keywords.length,
        format: l.format ?? "classic",
        patternCount: l.pattern?.patterns?.length ?? 0,
        subtitle: l.pattern?.subtitle ?? "",
        ...progressSummary(l, byLesson.get(String(l._id)) ?? null),
      })),
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/textbook/books/:level/lessons/:lessonNumber
export const getTextbookLesson: RequestHandler = async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const lesson = await findLesson(req.params.level, req.params.lessonNumber);
    if (!lesson) {
      res.status(404).json({ error: "Lesson not found" });
      return;
    }
    const progress = await UserLessonProgress.findOne({ userId, lessonId: lesson._id }).lean();

    res.json({
      lesson: publicLesson(lesson),
      progress: {
        completedExercises: progress?.completedExercises ?? [],
        storyAnswers: progress?.storyAnswers ?? [],
        checklist: computeChecklist(progress),
        ...progressSummary(lesson, progress),
      },
      audio: lessonAudioMap(lessonSpeakableTexts(lesson)),
      // Ordered sentences for the "listen to all" buttons of sections whose
      // answers aren't otherwise sent to the client: each puzzle table (base
      // sentence + every transformed sentence) and each self-transform block.
      playlists: {
        puzzles: lesson.puzzles.map((p) => [p.baseSentence, ...p.rows.map((r) => fillPrompt(r.prompt, r.answers[0] ?? ""))]),
        selfTransform: (lesson.selfTransform ?? []).map((b) => b.rows.map((r) => r.answers[0] ?? "").filter(Boolean)),
      },
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/textbook/books/:level/lessons/:lessonNumber/puzzle-check  { rowKey, answer, reveal? }
// Checks one 오늘의 퍼즐 blank. A correct answer marks the row completed; a
// wrong one is logged as a UserMistake. `reveal: true` just returns the
// answer (a "show answer" button) without completing or logging anything.
export const checkPuzzle: RequestHandler = async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const { rowKey, answer, reveal } = req.body ?? {};
    const lesson = await findLesson(req.params.level, req.params.lessonNumber);
    if (!lesson) {
      res.status(404).json({ error: "Lesson not found" });
      return;
    }
    const puzzle = lesson.puzzles.find((p) => p.rows.some((r) => r.key === rowKey));
    const row = puzzle?.rows.find((r) => r.key === rowKey);
    if (!puzzle || !row) {
      res.status(400).json({ error: "Unknown puzzle row" });
      return;
    }
    if (reveal === true) {
      res.json({ isCorrect: false, correctAnswer: row.answers[0], sentence: fillPrompt(row.prompt, row.answers[0]) });
      return;
    }
    if (typeof answer !== "string" || answer.trim().length === 0 || answer.length > 100) {
      res.status(400).json({ error: "answer is required" });
      return;
    }

    const isCorrect = isBlankCorrect(answer, row.answers);
    if (isCorrect) {
      await UserLessonProgress.findOneAndUpdate(
        { userId, lessonId: lesson._id },
        { $addToSet: { completedExercises: row.key }, $set: { updatedAt: new Date() } },
        { upsert: true },
      );
    } else {
      await UserMistake.create({
        userId,
        lessonId: lesson._id,
        exerciseId: row.key,
        source: "puzzle",
        grammarType: transformToGrammar(row.transform as Transform, puzzle.verbType as VerbType),
        answer: answer.trim(),
        errorLocation: answer.trim(),
        errorExplanation: row.hintKo,
        errorExplanationUz: row.hintUz,
      });
    }
    // Show the book's spelling of the accepted answer the learner matched
    // ("Don’t" → "don't"), which is also the text the 🔊 clip was made for.
    const matched = isCorrect ? row.answers.find((a) => isBlankCorrect(answer, [a])) ?? row.answers[0] : null;
    res.json({
      isCorrect,
      correctAnswer: matched,
      sentence: matched ? fillPrompt(row.prompt, matched) : null,
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/textbook/books/:level/lessons/:lessonNumber/drill-check  { rowKey, answer, reveal? }
// Checks one 스스로 변형하기 sentence (whole English sentence, compared
// leniently like puzzle blanks). Same completion / mistake rules as puzzles.
export const checkDrill: RequestHandler = async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const { rowKey, answer, reveal } = req.body ?? {};
    const lesson = await findLesson(req.params.level, req.params.lessonNumber);
    if (!lesson) {
      res.status(404).json({ error: "Lesson not found" });
      return;
    }
    const row = (lesson.selfTransform ?? []).flatMap((b) => b.rows).find((r) => r.key === rowKey);
    if (!row || row.given) {
      res.status(400).json({ error: "Unknown exercise" });
      return;
    }
    if (reveal === true) {
      res.json({ isCorrect: false, correctAnswer: row.answers[0] });
      return;
    }
    if (typeof answer !== "string" || answer.trim().length === 0 || answer.length > 200) {
      res.status(400).json({ error: "answer is required" });
      return;
    }
    const isCorrect = isBlankCorrect(answer, row.answers);
    if (isCorrect) {
      await UserLessonProgress.findOneAndUpdate(
        { userId, lessonId: lesson._id },
        { $addToSet: { completedExercises: row.key }, $set: { updatedAt: new Date() } },
        { upsert: true },
      );
    } else {
      await UserMistake.create({
        userId,
        lessonId: lesson._id,
        exerciseId: row.key,
        source: "puzzle",
        grammarType: row.grammarType,
        answer: answer.trim(),
        errorLocation: answer.trim(),
        errorExplanation: row.promptKo,
        errorExplanationUz: row.promptUz,
      });
    }
    // Show the book's spelling of the accepted answer that matched.
    const matched = isCorrect ? row.answers.find((a) => isBlankCorrect(answer, [a])) ?? row.answers[0] : null;
    res.json({ isCorrect, correctAnswer: matched });
  } catch (err) {
    next(err);
  }
};

// POST /api/textbook/books/:level/lessons/:lessonNumber/pattern-check  { itemKey, answer, reveal? }
// Pattern lessons. itemKey is either a pattern example (the learner sees the
// Korean/Uzbek meaning and types the English sentence) or a word-bank item
// (the learner picks the meaning of the bold word; answer = the picked
// meaning). Correct answers complete the item.
export const checkPatternItem: RequestHandler = async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const { itemKey, answer, reveal } = req.body ?? {};
    const lesson = await findLesson(req.params.level, req.params.lessonNumber);
    if (!lesson?.pattern) {
      res.status(404).json({ error: "Lesson not found" });
      return;
    }
    const example = (lesson.pattern.patterns ?? []).flatMap((p) => p.examples ?? []).find((e) => e.key === itemKey);
    const word = (lesson.pattern.activity?.wordBank ?? []).find((w) => w.key === itemKey);
    if (!example && !word) {
      res.status(400).json({ error: "Unknown exercise" });
      return;
    }
    if (reveal === true) {
      res.json({ isCorrect: false, correctAnswer: example ? example.english : word!.term });
      return;
    }
    if (typeof answer !== "string" || answer.trim().length === 0 || answer.length > 300) {
      res.status(400).json({ error: "answer is required" });
      return;
    }
    const isCorrect = example
      ? isSentenceCorrect(answer, [example.english, ...(example.answers ?? [])])
      : [word!.meaningKo, word!.meaningUz].some((m) => m && m.trim() === answer.trim());
    if (isCorrect) {
      await UserLessonProgress.findOneAndUpdate(
        { userId, lessonId: lesson._id },
        { $addToSet: { completedExercises: itemKey }, $set: { updatedAt: new Date() } },
        { upsert: true },
      );
    }
    res.json({ isCorrect, correctAnswer: isCorrect && example ? example.english : null });
  } catch (err) {
    next(err);
  }
};

// POST /api/textbook/books/:level/lessons/:lessonNumber/verb-quiz  { itemKey, selectedType }
export const checkVerbQuiz: RequestHandler = async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const { itemKey, selectedType } = req.body ?? {};
    const lesson = await findLesson(req.params.level, req.params.lessonNumber);
    if (!lesson) {
      res.status(404).json({ error: "Lesson not found" });
      return;
    }
    const item = lesson.verbClassificationQuiz.find((q) => q.key === itemKey);
    if (!item || !(VERB_TYPES as readonly string[]).includes(selectedType)) {
      res.status(400).json({ error: "Unknown quiz item or type" });
      return;
    }
    const isCorrect = selectedType === item.correctType;
    if (!isCorrect) {
      await UserMistake.create({
        userId,
        lessonId: lesson._id,
        exerciseId: item.key,
        source: "verb_quiz",
        grammarType: VERB_TYPE_TO_GRAMMAR[item.correctType as VerbType],
        answer: selectedType,
        errorLocation: item.word,
      });
    }
    res.json({ isCorrect, correctType: item.correctType });
  } catch (err) {
    next(err);
  }
};

// POST /api/textbook/check-answer
//   { lessonId (or level + lessonNumber), questionKey, round: 1|2|3, answer, koreanDraft? }
// AI-grades one Our Story answer, stores it as the latest answer for that
// (question, round) — which drives the auto checklist and round comparison —
// and logs a UserMistake when it's wrong.
export const checkStoryAnswer: RequestHandler = async (req, res, next) => {
  try {
    const userId = req.user!.id;
    const { level, lessonNumber, lessonId, questionKey, round, answer, koreanDraft } = req.body ?? {};

    const lesson =
      lessonId && Types.ObjectId.isValid(lessonId)
        ? await TextbookLesson.findOne({ _id: lessonId, status: "published" })
        : await findLesson(level ?? 0, lessonNumber);
    if (!lesson) {
      res.status(404).json({ error: "Lesson not found" });
      return;
    }
    const question = lesson.storyQuestions.find((q) => q.key === questionKey);
    if (!question) {
      res.status(400).json({ error: "Unknown question" });
      return;
    }
    if (round !== 1 && round !== 2 && round !== 3) {
      res.status(400).json({ error: "round must be 1, 2 or 3" });
      return;
    }
    if (typeof answer !== "string" || answer.trim().length === 0 || answer.length > 300) {
      res.status(400).json({ error: "answer is required (max 300 characters)" });
      return;
    }
    const draft = typeof koreanDraft === "string" ? koreanDraft.trim().slice(0, 300) : "";

    // AI failures (bad key, rate limit, outage) become a clean 503 — the
    // client shows a friendly "try again shortly"; details stay in the log.
    let grade: Awaited<ReturnType<typeof gradeStoryAnswer>>;
    try {
      grade = await gradeStoryAnswer({
        question: question.question,
        questionMeaningKo: question.meaningKo,
        grammarFocus: GRAMMAR_FOCUS_LABEL[question.grammarType as GrammarType],
        subject: ROUND_SUBJECTS[round as 1 | 2 | 3],
        exampleAnswer: (question.examples as Record<string, string>)[round] ?? "",
        answer: answer.trim(),
        koreanDraft: draft || undefined,
      });
    } catch (err) {
      console.error("Story answer grading failed:", (err as Error).message);
      res.status(503).json({ error: "AI check is temporarily unavailable" });
      return;
    }

    // Replace any earlier answer for this (question, round) with the new one.
    const filter = { userId, lessonId: lesson._id };
    await UserLessonProgress.updateOne(
      filter,
      { $pull: { storyAnswers: { questionKey: question.key, round } } },
      { upsert: true },
    );
    const progress = await UserLessonProgress.findOneAndUpdate(
      filter,
      {
        $push: {
          storyAnswers: { questionKey: question.key, round, koreanDraft: draft, answer: answer.trim(), ...grade, checkedAt: new Date() },
        },
        $set: { updatedAt: new Date() },
      },
      { new: true },
    ).lean();

    if (!grade.isCorrect) {
      await UserMistake.create({
        userId,
        lessonId: lesson._id,
        exerciseId: question.key,
        source: "story",
        grammarType: question.grammarType,
        answer: answer.trim(),
        errorLocation: grade.errorLocation,
        errorExplanation: grade.explanationKo,
        errorExplanationUz: grade.explanationUz,
      });
    }

    res.json({
      result: grade,
      example: (question.examples as Record<string, string>)[round] ?? "",
      checklist: computeChecklist(progress),
      ...progressSummary(lesson, progress),
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/user/mistake-stats — mistakes per grammar point, most first.
export const mistakeStats: RequestHandler = async (req, res, next) => {
  try {
    const stats = await UserMistake.aggregate<{ _id: GrammarType; count: number }>([
      { $match: { userId: new Types.ObjectId(req.user!.id) } },
      { $group: { _id: "$grammarType", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);
    res.json(stats);
  } catch (err) {
    next(err);
  }
};

// GET /api/textbook/books/:level/cover — the admin-uploaded cover image
// (public: used directly in <img>, no auth header).
export const bookCover: RequestHandler = async (req, res, next) => {
  try {
    const level = parseLevel(req.params.level);
    const book = level === null ? null : await TextbookBook.findOne({ level }).select("coverImage").lean();
    if (!book?.coverImage) {
      res.status(404).end();
      return;
    }
    res.setHeader("Content-Type", book.coverImage.contentType);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    const data = book.coverImage.data as unknown as { buffer?: Uint8Array } | Uint8Array;
    res.send(Buffer.from(data instanceof Uint8Array ? data : (data.buffer as Uint8Array)));
  } catch (err) {
    next(err);
  }
};
