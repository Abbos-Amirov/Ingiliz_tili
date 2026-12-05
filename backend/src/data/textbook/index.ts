import type { PatternLessonSeed, TextbookLessonSeed } from "./types";
import { lesson01 } from "./lesson01";
import { lesson02 } from "./lesson02";
import { lv1lesson18 } from "./lv1lesson18";

// Add each new textbook lesson here; syncTextbookLessons() upserts them all
// by lessonNumber on server start.
export const TEXTBOOK_LESSONS: (TextbookLessonSeed | PatternLessonSeed)[] = [lesson01, lesson02, lv1lesson18];
