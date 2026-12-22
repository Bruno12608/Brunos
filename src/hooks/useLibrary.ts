import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_ANTHRA_ACCENT, normalizeHexColor } from '@/src/lib/anthra';
import type {
  MediaItem,
  MediaKind,
  PlayerPreferences,
  WatchProgressEntry,
} from '@/src/types/media';

const WATCHLIST_STORAGE_KEY = 'kino.watchlist.v1';
const PROGRESS_STORAGE_KEY = 'kino.progress.v1';
const PREFS_STORAGE_KEY = 'kino.preferences.v2';

const DEFAULT_PREFERENCES: PlayerPreferences = {
  accentHex: DEFAULT_ANTHRA_ACCENT,
  autoplay: true,
  resumeFromSaved: true,
  blockPlayerPopups: true,
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota or privacy mode; keep working in memory
  }
}

export function buildProgressKey(kind: MediaKind, id: number, season: number, episode: number): string {
  if (kind === 'movie') return `movie:${id}`;
  if (kind === 'anime') return `anime:${id}:e${episode}`;
  return `tv:${id}:s${season}e${episode}`;
}

export function useLibrary() {
  const [watchlist, setWatchlist] = useState<MediaItem[]>(() =>
    readStorage<MediaItem[]>(WATCHLIST_STORAGE_KEY, []),
  );
  const [progressMap, setProgressMap] = useState<Record<string, WatchProgressEntry>>(() =>
    readStorage<Record<string, WatchProgressEntry>>(PROGRESS_STORAGE_KEY, {}),
  );
  const [preferences, setPreferences] = useState<PlayerPreferences>(() => {
    const stored = readStorage<Partial<PlayerPreferences>>(PREFS_STORAGE_KEY, {});
    return {
      accentHex: normalizeHexColor(stored.accentHex ?? '') ?? DEFAULT_ANTHRA_ACCENT,
      autoplay: typeof stored.autoplay === 'boolean' ? stored.autoplay : true,
      resumeFromSaved: typeof stored.resumeFromSaved === 'boolean' ? stored.resumeFromSaved : true,
      blockPlayerPopups: typeof stored.blockPlayerPopups === 'boolean' ? stored.blockPlayerPopups : true,
    };
  });

  useEffect(() => {
    writeStorage(WATCHLIST_STORAGE_KEY, watchlist);
  }, [watchlist]);

  useEffect(() => {
    writeStorage(PROGRESS_STORAGE_KEY, progressMap);
  }, [progressMap]);

  useEffect(() => {
    writeStorage(PREFS_STORAGE_KEY, preferences);
  }, [preferences]);

  const isInWatchlist = useCallback(
    (kind: MediaKind, id: number) =>
      watchlist.some((entry) => entry.kind === kind && entry.id === id),
    [watchlist],
  );

  const toggleWatchlist = useCallback((item: MediaItem) => {
    setWatchlist((prev) => {
      const exists = prev.some((entry) => entry.kind === item.kind && entry.id === item.id);
      if (exists) {
        return prev.filter((entry) => !(entry.kind === item.kind && entry.id === item.id));
      }
      return [item, ...prev];
    });
  }, []);

  const upsertProgress = useCallback(
    (payload: {
      item: MediaItem;
      season: number;
      episode: number;
      episodeTitle?: string | null;
      position: number;
      duration: number;
      completed?: boolean;
    }) => {
      const { item, season, episode, episodeTitle, position, duration, completed } = payload;
      const key = buildProgressKey(item.kind, item.id, season, episode);
      setProgressMap((prev) => {
        const existing = prev[key];
        const safePos = Math.max(0, Math.floor(position));
        const safeDur = Math.max(0, Math.floor(duration || existing?.duration || 0));
        const isDone = Boolean(existing?.completed) || completed === true || (safeDur > 0 && safePos / safeDur >= 0.95);
        return {
          ...prev,
          [key]: {
            key,
            kind: item.kind,
            id: item.id,
            title: item.title,
            year: item.year,
            genres: item.genres,
            synopsis: item.synopsis,
            tone: item.tone,
            posterUrl: item.posterUrl ?? existing?.posterUrl ?? null,
            backdropUrl: item.backdropUrl ?? existing?.backdropUrl ?? null,
            season: item.kind === 'movie' ? 1 : season,
            episode: item.kind === 'movie' ? 1 : episode,
            episodeTitle: episodeTitle ?? existing?.episodeTitle ?? null,
            position: safePos,
            duration: safeDur,
            completed: isDone,
            updatedAt: Date.now(),
          },
        };
      });
    },
    [],
  );

  const removeProgress = useCallback((key: string) => {
    setProgressMap((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }, []);

  const clearAllProgress = useCallback(() => {
    setProgressMap({});
  }, []);

  const getEpisodeProgress = useCallback(
    (kind: MediaKind, id: number, season: number, episode: number): WatchProgressEntry | null => {
      const key = buildProgressKey(kind, id, season, episode);
      return progressMap[key] ?? null;
    },
    [progressMap],
  );

  const getLatestTitleProgress = useCallback(
    (kind: MediaKind, id: number): WatchProgressEntry | null => {
      const matches = Object.values(progressMap).filter(
        (entry) => entry.kind === kind && entry.id === id,
      );
      if (matches.length === 0) return null;
      matches.sort((a, b) => b.updatedAt - a.updatedAt);
      return matches[0];
    },
    [progressMap],
  );

  const continueWatching = Object.values(progressMap)
    .filter((entry) => entry.position >= 5 || entry.completed)
    .reduce<WatchProgressEntry[]>((acc, entry) => {
      const existingIdx = acc.findIndex((x) => x.kind === entry.kind && x.id === entry.id);
      if (existingIdx === -1) {
        acc.push(entry);
      } else if (entry.updatedAt > acc[existingIdx].updatedAt) {
        acc[existingIdx] = entry;
      }
      return acc;
    }, [])
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const updatePreferences = useCallback((patch: Partial<PlayerPreferences>) => {
    setPreferences((prev) => {
      const nextHex =
        patch.accentHex !== undefined
          ? (normalizeHexColor(patch.accentHex) ?? prev.accentHex)
          : prev.accentHex;
      return {
        ...prev,
        ...patch,
        accentHex: nextHex,
      };
    });
  }, []);

  return {
    watchlist,
    isInWatchlist,
    toggleWatchlist,
    progressMap,
    continueWatching,
    upsertProgress,
    removeProgress,
    clearAllProgress,
    getEpisodeProgress,
    getLatestTitleProgress,
    preferences,
    updatePreferences,
    defaultPreferences: DEFAULT_PREFERENCES,
  };
}
