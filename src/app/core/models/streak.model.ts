export interface StreakHistory {
  date: string; // start-of-day ISO (YYYY-MM-DD)
  reviewed: number;
}

export interface Streak {
  current: number; // consecutive days
  longest: number;
  lastStudyDate: string | null;
  history: StreakHistory[]; // rolling 365
}

export const EMPTY_STREAK: Streak = {
  current: 0,
  longest: 0,
  lastStudyDate: null,
  history: [],
};
