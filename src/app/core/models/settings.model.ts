import type { SrsAlgo } from './srs.model';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface Settings {
  theme: ThemePreference;
  dailyGoal: number; // target reviews/day
  newPerDay: number;
  defaultAlgo: SrsAlgo;
  keyboardShortcuts: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  dailyGoal: 20,
  newPerDay: 20,
  defaultAlgo: 'sm2',
  keyboardShortcuts: true,
};
