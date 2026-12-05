// The Pallo! textbook series — one book per level. A book is "available"
// once at least one of its lessons is authored in TEXTBOOK_LESSONS; the
// others show on the shelf as "coming soon". `coverUrl` is a path in the
// frontend's public/ folder.
export interface TextbookBook {
  level: number;
  title: string;
  subtitle: string;
  coverUrl: string | null;
  lessonFormat: "classic" | "pattern";
}

export const TEXTBOOK_BOOKS: TextbookBook[] = [
  { level: 0, title: "Hello English", subtitle: "Start Talking", coverUrl: "/images/books/pallo-lv0.jpg", lessonFormat: "classic" },
  { level: 1, title: "Everyday English", subtitle: "Speak More, Live More", coverUrl: "/images/books/pallo-lv1.jpg", lessonFormat: "pattern" },
  { level: 2, title: "Level 2", subtitle: "", coverUrl: null, lessonFormat: "pattern" },
  { level: 3, title: "Level 3", subtitle: "", coverUrl: null, lessonFormat: "pattern" },
];
