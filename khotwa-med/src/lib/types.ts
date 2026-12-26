export interface AppUser { id: string; email: string; name: string; }
export interface Notebook { id: string; title: string; course: string; color: string; createdAt: number; }
export interface PageText { page: number; text: string; scanned: boolean; words: number; }
export interface SourceDoc {
  id: string; notebookId: string; name: string; sizeMB: number;
  pageCount: number; pages: PageText[]; uploadedAt: number; status: string;
}
export interface Chunk {
  id: string; page: number; heading: string; text: string;
  kind: "text" | "table" | "caption" | "heading";
}
export interface GuideSection {
  id: string; title: string; page: number;
  simple: string; term: string; arabic?: string;
  bullets: string[]; table?: { headers: string[]; rows: string[][] };
  flowchart: string[]; clinical: string[]; pages: number[];
}
export interface StudyGuide {
  id: string; notebookId: string; sourceName: string; generatedAt: number;
  mode: "demo" | "ai";
  title: string; objectives: string[];
  topicMap: { title: string; page: number }[];
  sections: GuideSection[]; highYield: string[];
  flags: string[]; missed: string[];
  revisionPriorities: { topic: string; reason: string }[];
}
export interface Flashcard {
  id: string; notebookId?: string;
  front: string; back: string; page: number; topic: string;
  ease: number; intervalDays: number; reps: number; lapses: number; dueAt: number;
}
export type QuestionType = "mcq" | "tf" | "short";
export interface Question {
  id: string; notebookId?: string;
  type: QuestionType; prompt: string; options?: string[];
  answer: string; explanation: string; page: number; topic: string;
  generalKnowledge?: boolean;
}
export interface Attempt {
  id: string; topic: string; correct: boolean; mode: string; at: number;
}
export interface NotebookData {
  notebooks: Notebook[]; sources: SourceDoc[];
  guides: StudyGuide[]; flashcards: Flashcard[];
  questions: Question[]; attempts: Attempt[];
  dailyUsage: { date: string; count: number };
}
export interface ChatMsg { role: "user" | "tutor"; content: string; pages?: number[]; generalKnowledge?: boolean; }
export const emptyData = (): NotebookData => ({
  notebooks: [], sources: [], guides: [], flashcards: [], questions: [], attempts: [],
  dailyUsage: { date: new Date().toISOString().slice(0, 10), count: 0 },
});
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
