import type { LevelRecord, LevelStats } from './types';

const RECORDS_KEY = 'abismo64_records_v1';
const SETTINGS_KEY = 'abismo64_settings_v1';

export interface UserSettings {
  sensitivity: number; // 0.5 .. 2.5
  muted: boolean;
}

export function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { sensitivity: 1.0, muted: false };
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      sensitivity:
        typeof parsed.sensitivity === 'number'
          ? Math.min(2.5, Math.max(0.4, parsed.sensitivity))
          : 1.0,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { sensitivity: 1.0, muted: false };
  }
}

export function saveSettings(settings: UserSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

export function loadRecords(): Record<number, LevelRecord> {
  try {
    const raw = localStorage.getItem(RECORDS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<number, LevelRecord>;
  } catch {
    return {};
  }
}

export function saveLevelRecord(stats: LevelStats): Record<number, LevelRecord> {
  const current = loadRecords();
  const prev = current[stats.levelIndex];
  const killsPct =
    stats.totalEnemies > 0
      ? Math.round((stats.kills / stats.totalEnemies) * 100)
      : 100;

  current[stats.levelIndex] = {
    bestTime: prev
      ? Math.min(prev.bestTime, stats.elapsedSeconds)
      : stats.elapsedSeconds,
    bestScore: prev ? Math.max(prev.bestScore, stats.score) : stats.score,
    bestKillsPct: prev ? Math.max(prev.bestKillsPct, killsPct) : killsPct,
  };

  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(current));
  } catch {
    // ignore storage errors
  }
  return current;
}
