import type { TextbookLesson } from "@/lib/textbook";

// Sent to POST /chat/talk(/voice) as `lesson` — the backend's
// TalkLessonContext. Lily steers the conversation toward this material.
export interface TalkLessonContext {
  title: string;
  level?: number;
  lessonNumber?: number;
  words?: string[];
  patterns?: string[];
  questions?: string[];
}

const uniq = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter(Boolean))];

export function buildTalkContext(lesson: TextbookLesson): TalkLessonContext {
  const p = lesson.pattern;
  if (lesson.format === "pattern" && p) {
    return {
      title: lesson.title,
      level: lesson.level,
      lessonNumber: lesson.lessonNumber,
      words: uniq([...(lesson.keywords ?? []).map((k) => k.word), ...(p.activity?.wordBank ?? []).map((w) => w.term)]),
      patterns: uniq(p.patterns.map((x) => x.formula)),
      questions: uniq(p.iceBreaking.map((q) => q.question)),
    };
  }
  return {
    title: lesson.title,
    level: lesson.level,
    lessonNumber: lesson.lessonNumber,
    words: uniq((lesson.keywords ?? []).map((k) => k.word)),
    questions: uniq([...(lesson.storyQuestions ?? []).map((q) => q.question), ...(lesson.freeTalk ?? []).map((q) => q.question)]),
  };
}
