/** What a new player is told, one thing at a time and once each (T-901). Drafts, for Evan's edit. */
export interface Lesson {
  title: string;
  text: string;
}

export const LESSONS = {
  sail: {
    title: "Sailing",
    text: "More sail is faster, up to a point, and the wind decides where the point is.",
  },
} as const satisfies Record<string, Lesson>;
export type LessonId = keyof typeof LESSONS;
export const LESSON_IDS = Object.keys(LESSONS) as LessonId[];
