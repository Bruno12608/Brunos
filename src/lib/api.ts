import type {
  MediaItem,
  MediaKind,
  OffsideMatch,
  SportsDirectoryResponse,
  SportsFixture,
  TitleDetails,
} from '@/src/types/media';

export async function fetchSportsDirectory(): Promise<SportsDirectoryResponse> {
  const empty: SportsDirectoryResponse = {
    updatedAt: '',
    counts: { total: 0, live: 0, channels: 0, upcoming: 0, ppv: 0, strmfree: 0, offside: 0 },
    items: [],
  };
  try {
    const resp = await fetch('/api/sports/directory');
    if (!resp.ok) return empty;
    return (await resp.json()) as SportsDirectoryResponse;
  } catch {
    return empty;
  }
}

export async function fetchOffsideMatches(params?: {
  status?: 'live' | 'upcoming';
  sport?: string;
  hasStream?: boolean;
}): Promise<{ updatedAt: string; count: number; matches: OffsideMatch[] }> {
  try {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.sport) qs.set('sport', params.sport);
    if (params?.hasStream) qs.set('has_stream', '1');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const resp = await fetch(`/api/sports/matches${suffix}`);
    if (!resp.ok) return { updatedAt: '', count: 0, matches: [] };
    return (await resp.json()) as { updatedAt: string; count: number; matches: OffsideMatch[] };
  } catch {
    return { updatedAt: '', count: 0, matches: [] };
  }
}

export async function fetchSportsScores(): Promise<{ fixtures: SportsFixture[]; updatedAt: number }> {
  try {
    const resp = await fetch('/api/sports/scores');
    if (!resp.ok) return { fixtures: [], updatedAt: Date.now() };
    return (await resp.json()) as { fixtures: SportsFixture[]; updatedAt: number };
  } catch {
    return { fixtures: [], updatedAt: Date.now() };
  }
}

const titleCache = new Map<string, TitleDetails>();
const inflight = new Map<string, Promise<TitleDetails | null>>();

export async function fetchAppConfig(): Promise<{ tmdbConfigured: boolean; playerOrigin: string }> {
  try {
    const resp = await fetch('/api/config');
    if (!resp.ok) return { tmdbConfigured: false, playerOrigin: 'https://player.anthra.to' };
    return (await resp.json()) as { tmdbConfigured: boolean; playerOrigin: string };
  } catch {
    return { tmdbConfigured: false, playerOrigin: 'https://player.anthra.to' };
  }
}

export async function fetchTitleDetails(
  kind: MediaKind,
  id: number,
  season = 1,
): Promise<TitleDetails | null> {
  const key = `${kind}:${id}:${kind === 'tv' ? season : 0}`;
  const cached = titleCache.get(key);
  if (cached) return cached;

  const existingPromise = inflight.get(key);
  if (existingPromise) return existingPromise;

  const promise = (async () => {
    try {
      const params = new URLSearchParams({ kind, id: String(id) });
      if (kind === 'tv') params.set('season', String(season));
      const resp = await fetch(`/api/title?${params.toString()}`);
      if (!resp.ok) return null;
      const data = (await resp.json()) as { title?: TitleDetails };
      if (data.title) {
        titleCache.set(key, data.title);
        return data.title;
      }
      return null;
    } catch {
      return null;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, promise);
  return promise;
}

export interface SearchResponse {
  results: Array<Omit<MediaItem, 'tone'>>;
  tmdbConfigured: boolean;
  animeLive: boolean;
}

export async function searchRemoteTitles(
  query: string,
  kind: 'all' | MediaKind = 'all',
  signal?: AbortSignal,
): Promise<SearchResponse> {
  const params = new URLSearchParams({ q: query, kind });
  const resp = await fetch(`/api/search?${params.toString()}`, { signal });
  if (!resp.ok) {
    return { results: [], tmdbConfigured: false, animeLive: false };
  }
  return (await resp.json()) as SearchResponse;
}

export function paletteForTitle(kind: MediaKind, id: number): [string, string] {
  const palettes: Record<MediaKind, Array<[string, string]>> = {
    movie: [
      ['#261E19', '#0C0A09'],
      ['#182230', '#090C12'],
      ['#241C2A', '#0B090E'],
      ['#1C2623', '#090D0C'],
    ],
    tv: [
      ['#1B242B', '#090D11'],
      ['#27201A', '#0C0A08'],
      ['#20232B', '#0A0B0F'],
      ['#1D2824', '#090E0C'],
    ],
    anime: [
      ['#281B22', '#0D090C'],
      ['#1C2230', '#090C12'],
      ['#291E18', '#0D0A08'],
      ['#1F262A', '#0A0D10'],
    ],
  };
  const set = palettes[kind];
  return set[Math.abs(id) % set.length];
}
