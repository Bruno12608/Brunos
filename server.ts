import express, { type Request, type Response as ExpressResponse } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG_W780 = 'https://image.tmdb.org/t/p/w780';
const TMDB_IMG_W1280 = 'https://image.tmdb.org/t/p/w1280';
const ANILIST_GRAPHQL = 'https://graphql.anilist.co';
const ANTHRA_TITLE_API = 'https://anthra.to/api/title';
const OFFSIDE_API_BASE = 'https://offside.st/api/v1/public';
const PPV_API_URL = 'https://api.ppv.st/api/streams';
const STRMFREE_API_URL = 'https://strmfree.st/api/v1/streams';
const OFFSIDE_CACHE_TTL_MS = 30 * 1000;
const DIRECTORY_FEED_TTL_MS = 60 * 1000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const CACHE_TTL_MS = 15 * 60 * 1000;

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T, ttlMs = CACHE_TTL_MS): void {
  if (cache.size > 400) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function parsePositiveInt(raw: unknown, max: number): number | null {
  if (typeof raw !== 'string') return null;
  if (!/^\d+$/.test(raw.trim())) return null;
  const n = Number.parseInt(raw.trim(), 10);
  if (!Number.isSafeInteger(n) || n < 1 || n > max) return null;
  return n;
}

function sanitizeImageUrl(url: unknown): string | null {
  if (typeof url !== 'string' || !url.trim()) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const allowedHosts = new Set([
      'image.tmdb.org',
      's4.anilist.co',
      's3.anilist.co',
      's2.anilist.co',
      's1.anilist.co',
      'a.espncdn.com',
      'r2.thesportsdb.com',
      'static.ppvservices.st',
      'thumbs.poocloud.in',
      'streamfree.top',
    ]);
    if (!allowedHosts.has(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeSportsEmbedUrl(url: unknown): string | null {
  if (typeof url !== 'string' || !url.trim()) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return null;
    const allowedEmbedHosts = new Set(['offside.st', 'streamer.st', 'strmfree.st']);
    if (!allowedEmbedHosts.has(parsed.hostname)) return null;
    if (!parsed.pathname.startsWith('/embed/')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function normalizeSportCategory(raw: string, alwaysLive = false): string {
  const s = raw.trim().toLowerCase();
  if (alwaysLive || s.includes('24/7')) return '24/7 Channels';
  if (s === 'football' || s === 'soccer') return 'Football';
  if (s === 'basketball') return 'Basketball';
  if (s === 'american football' || s === 'nfl') return 'American Football';
  if (s === 'australian football' || s === 'afl') return 'Australian Football';
  if (s === 'ice hockey' || s === 'hockey' || s === 'nhl') return 'Ice Hockey';
  if (s === 'motorsport' || s === 'motorsports' || s === 'f1' || s === 'formula 1') return 'Motorsport';
  if (s === 'mma' || s === 'boxing' || s === 'ufc' || s === 'fighting' || s === 'combat') return 'MMA & Boxing';
  if (s === 'wrestling' || s === 'wwe') return 'Wrestling';
  if (s === 'cricket') return 'Cricket';
  if (s === 'rugby') return 'Rugby';
  if (s === 'tennis') return 'Tennis';
  if (s === 'darts') return 'Darts';
  if (s === 'baseball' || s === 'mlb') return 'Baseball';
  if (s === 'golf') return 'Golf';
  return raw.trim() ? raw.trim().slice(0, 40) : 'Live Sports';
}

interface DirectorySource {
  label: string;
  embedUrl: string;
}

interface DirectoryItem {
  id: string;
  provider: 'ppv' | 'strmfree' | 'offside';
  providerLabel: string;
  title: string;
  category: string;
  league: string;
  status: 'live' | 'upcoming' | '24/7';
  startsAt: string;
  posterUrl: string | null;
  homeTeam: string | null;
  awayTeam: string | null;
  homeLogo: string | null;
  awayLogo: string | null;
  tone: [string, string];
  sources: DirectorySource[];
  pageUrl: string | null;
}

function toneForCategory(cat: string): [string, string] {
  switch (cat) {
    case 'Football': return ['#13281D', '#070D0A'];
    case 'Basketball': return ['#2B2014', '#0D0A07'];
    case 'American Football': return ['#18291E', '#080D0A'];
    case 'Ice Hockey': return ['#132431', '#070C10'];
    case 'Motorsport': return ['#2D1619', '#0D0809'];
    case 'MMA & Boxing': return ['#2B181B', '#0D0809'];
    case 'Wrestling': return ['#23192D', '#0B080E'];
    case 'Cricket': return ['#1C2918', '#080D07'];
    case '24/7 Channels': return ['#15252B', '#070C0E'];
    default: return ['#1B1F2A', '#090B0F'];
  }
}

async function fetchPpvDirectoryItems(): Promise<DirectoryItem[]> {
  const cacheKey = 'sports:dir:ppv';
  const cached = getCached<DirectoryItem[]>(cacheKey);
  if (cached) return cached;

  try {
    const resp = await fetchJsonWithTimeout(PPV_API_URL, { headers: { Accept: 'application/json' } }, 8000);
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      streams?: Array<{
        category?: string;
        streams?: Array<{
          id?: number | string;
          name?: string;
          tag?: string;
          source_tag?: string;
          poster?: string | null;
          colors?: string[];
          starts_at?: number;
          ends_at?: number;
          always_live?: number | boolean;
          category_name?: string;
          iframe?: string;
          substreams?: Array<{
            id?: number | string;
            source_tag?: string;
            tag?: string;
            iframe?: string;
          }>;
        }>;
      }>;
    };

    const nowSec = Math.floor(Date.now() / 1000);
    const items: DirectoryItem[] = [];

    for (const group of data.streams || []) {
      const groupCat = typeof group.category === 'string' ? group.category : '';
      for (const s of group.streams || []) {
        const title = typeof s.name === 'string' ? s.name.trim().slice(0, 160) : '';
        if (!title) continue;

        const sources: DirectorySource[] = [];
        const primaryUrl = sanitizeSportsEmbedUrl(s.iframe);
        if (primaryUrl) {
          const primaryLabel = typeof s.source_tag === 'string' && s.source_tag.trim()
            ? s.source_tag.trim().slice(0, 48)
            : 'HD Main';
          sources.push({ label: primaryLabel, embedUrl: primaryUrl });
        }

        if (Array.isArray(s.substreams)) {
          for (const sub of s.substreams) {
            const subUrl = sanitizeSportsEmbedUrl(sub.iframe);
            if (!subUrl || sources.some((x) => x.embedUrl === subUrl)) continue;
            const subLabel = typeof sub.source_tag === 'string' && sub.source_tag.trim()
              ? sub.source_tag.trim().slice(0, 48)
              : 'Backup';
            sources.push({ label: subLabel, embedUrl: subUrl });
          }
        }

        if (sources.length === 0) continue;

        const isAlwaysLive = Boolean(s.always_live) || groupCat.toLowerCase().includes('24/7');
        const startsAtSec = typeof s.starts_at === 'number' ? s.starts_at : 0;
        const endsAtSec = typeof s.ends_at === 'number' ? s.ends_at : 0;

        let status: 'live' | 'upcoming' | '24/7' = 'live';
        if (isAlwaysLive) {
          status = '24/7';
        } else if (startsAtSec > nowSec) {
          status = 'upcoming';
        } else if (endsAtSec > 0 && endsAtSec < nowSec) {
          continue;
        }

        const rawCat = (typeof s.category_name === 'string' && s.category_name) || groupCat || 'Live Sports';
        const category = normalizeSportCategory(rawCat, isAlwaysLive);
        const safeColor = Array.isArray(s.colors) && /^#[0-9a-f]{6}$/i.test(s.colors[0] || '')
          ? s.colors[0]
          : null;

        items.push({
          id: `ppv-${String(s.id ?? title)}`,
          provider: 'ppv',
          providerLabel: 'PPV',
          title,
          category,
          league: typeof s.tag === 'string' && s.tag.trim() ? s.tag.trim().slice(0, 60) : rawCat || category,
          status,
          startsAt: startsAtSec > 0 ? new Date(startsAtSec * 1000).toISOString() : '',
          posterUrl: sanitizeImageUrl(s.poster),
          homeTeam: null,
          awayTeam: null,
          homeLogo: null,
          awayLogo: null,
          tone: safeColor ? [safeColor, '#07080B'] : toneForCategory(category),
          sources,
          pageUrl: null,
        });
      }
    }

    setCached(cacheKey, items, DIRECTORY_FEED_TTL_MS);
    return items;
  } catch {
    return [];
  }
}

async function fetchStrmFreeDirectoryItems(): Promise<DirectoryItem[]> {
  const cacheKey = 'sports:dir:strmfree';
  const cached = getCached<DirectoryItem[]>(cacheKey);
  if (cached) return cached;

  try {
    const resp = await fetchJsonWithTimeout(STRMFREE_API_URL, { headers: { Accept: 'application/json' } }, 8000);
    if (!resp.ok) return [];
    const data = (await resp.json()) as {
      streams?: Array<{
        id?: string;
        name?: string;
        category?: string;
        league?: string;
        match_timestamp?: number;
        thumbnail_url?: string | null;
        iframe?: string;
        additional_sources?: Array<{ name?: string; iframe?: string; url?: string }>;
        team1?: { name?: string; logo?: string | null };
        team2?: { name?: string; logo?: string | null };
      }>;
    };

    const nowMs = Date.now();
    const items: DirectoryItem[] = [];

    for (const s of data.streams || []) {
      const title = typeof s.name === 'string' ? s.name.trim().slice(0, 160) : '';
      if (!title) continue;

      const sources: DirectorySource[] = [];
      const primaryUrl = sanitizeSportsEmbedUrl(s.iframe);
      if (primaryUrl) {
        sources.push({ label: '1080p Main', embedUrl: primaryUrl });
      }
      if (Array.isArray(s.additional_sources)) {
        for (let i = 0; i < s.additional_sources.length; i++) {
          const src = s.additional_sources[i];
          const url = sanitizeSportsEmbedUrl(src.iframe || src.url);
          if (!url || sources.some((x) => x.embedUrl === url)) continue;
          sources.push({
            label: typeof src.name === 'string' && src.name.trim() ? src.name.trim().slice(0, 48) : `Source ${i + 2}`,
            embedUrl: url,
          });
        }
      }
      if (sources.length === 0) continue;

      const tsMs = typeof s.match_timestamp === 'number' && s.match_timestamp > 0 ? s.match_timestamp * 1000 : 0;
      const status: 'live' | 'upcoming' = tsMs > nowMs ? 'upcoming' : 'live';
      const category = normalizeSportCategory(typeof s.category === 'string' ? s.category : 'Live Sports');

      items.push({
        id: `strmfree-${String(s.id ?? title)}`,
        provider: 'strmfree',
        providerLabel: 'StreamFree',
        title,
        category,
        league: typeof s.league === 'string' && s.league.trim() ? s.league.trim().slice(0, 60) : category,
        status,
        startsAt: tsMs > 0 ? new Date(tsMs).toISOString() : '',
        posterUrl: sanitizeImageUrl(s.thumbnail_url),
        homeTeam: typeof s.team1?.name === 'string' ? s.team1.name.trim().slice(0, 80) : null,
        awayTeam: typeof s.team2?.name === 'string' ? s.team2.name.trim().slice(0, 80) : null,
        homeLogo: sanitizeImageUrl(s.team1?.logo),
        awayLogo: sanitizeImageUrl(s.team2?.logo),
        tone: toneForCategory(category),
        sources,
        pageUrl: null,
      });
    }

    setCached(cacheKey, items, DIRECTORY_FEED_TTL_MS);
    return items;
  } catch {
    return [];
  }
}

function sanitizeOffsideEmbedUrl(url: unknown): string | null {
  if (typeof url !== 'string' || !url.trim()) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'offside.st') return null;
    if (!parsed.pathname.startsWith('/embed/')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeOffsidePageUrl(url: unknown): string | null {
  if (typeof url !== 'string' || !url.trim()) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'offside.st') return null;
    if (!parsed.pathname.startsWith('/live/')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

interface OffsideSourcePayload {
  number: number;
  name: string;
  embed_url: string;
}

interface OffsideMatchPayload {
  slug: string;
  title: string;
  sport: string;
  league: string;
  home: string;
  away: string;
  home_logo: string | null;
  away_logo: string | null;
  poster: string | null;
  starts_at: string;
  live_until: string;
  status: 'live' | 'upcoming';
  page_url: string | null;
  has_stream: boolean;
  embed_url: string | null;
  sources: OffsideSourcePayload[];
}

interface OffsideCacheState {
  fetchedAt: number;
  retryAfterUntil: number;
  etag: string | null;
  updatedAt: string;
  matches: OffsideMatchPayload[];
}

const offsideCache: OffsideCacheState = {
  fetchedAt: 0,
  retryAfterUntil: 0,
  etag: null,
  updatedAt: '',
  matches: [],
};

let offsideInflight: Promise<OffsideCacheState> | null = null;

function normalizeOffsideMatch(raw: unknown): OffsideMatchPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  const slug = typeof m.slug === 'string' && /^[a-z0-9-]{1,140}$/i.test(m.slug) ? m.slug : null;
  const title = typeof m.title === 'string' ? m.title.trim().slice(0, 180) : '';
  if (!slug || !title) return null;

  const sourcesRaw = Array.isArray(m.sources) ? m.sources : [];
  const sources: OffsideSourcePayload[] = [];
  for (const s of sourcesRaw) {
    if (!s || typeof s !== 'object') continue;
    const src = s as Record<string, unknown>;
    const embedUrl = sanitizeOffsideEmbedUrl(src.embed_url);
    if (!embedUrl) continue;
    const num = typeof src.number === 'number' && Number.isFinite(src.number) ? src.number : sources.length + 1;
    const name = typeof src.name === 'string' && src.name.trim() ? src.name.trim().slice(0, 80) : `Source ${num}`;
    sources.push({ number: num, name, embed_url: embedUrl });
  }

  const primaryEmbed = sanitizeOffsideEmbedUrl(m.embed_url) ?? (sources[0]?.embed_url ?? null);
  const status: 'live' | 'upcoming' = m.status === 'live' ? 'live' : 'upcoming';

  return {
    slug,
    title,
    sport: typeof m.sport === 'string' ? m.sport.trim().toLowerCase().slice(0, 40) : 'other',
    league: typeof m.league === 'string' ? m.league.trim().slice(0, 80) : 'Live Sports',
    home: typeof m.home === 'string' ? m.home.trim().slice(0, 100) : '',
    away: typeof m.away === 'string' ? m.away.trim().slice(0, 100) : '',
    home_logo: sanitizeImageUrl(m.home_logo),
    away_logo: sanitizeImageUrl(m.away_logo),
    poster: sanitizeImageUrl(m.poster),
    starts_at: typeof m.starts_at === 'string' ? m.starts_at : '',
    live_until: typeof m.live_until === 'string' ? m.live_until : '',
    status,
    page_url: sanitizeOffsidePageUrl(m.page_url),
    has_stream: Boolean(m.has_stream && (primaryEmbed || sources.length > 0)),
    embed_url: primaryEmbed,
    sources,
  };
}

async function getOffsideMatchesCached(): Promise<OffsideCacheState> {
  const now = Date.now();
  if (offsideCache.matches.length > 0 && now - offsideCache.fetchedAt < OFFSIDE_CACHE_TTL_MS) {
    return offsideCache;
  }
  if (now < offsideCache.retryAfterUntil) {
    return offsideCache;
  }
  if (offsideInflight) return offsideInflight;

  offsideInflight = (async () => {
    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (offsideCache.etag) headers['If-None-Match'] = offsideCache.etag;

      const resp = await fetchJsonWithTimeout(`${OFFSIDE_API_BASE}/matches`, { headers }, 8000);
      if (resp.status === 304) {
        offsideCache.fetchedAt = Date.now();
        return offsideCache;
      }
      if (resp.status === 429 || resp.status === 503) {
        const retryRaw = resp.headers.get('retry-after');
        const retrySec = retryRaw && /^\d+$/.test(retryRaw.trim()) ? Number.parseInt(retryRaw.trim(), 10) : 30;
        offsideCache.retryAfterUntil = Date.now() + Math.min(Math.max(retrySec, 10), 300) * 1000;
        return offsideCache;
      }
      if (!resp.ok) {
        return offsideCache;
      }

      const data = (await resp.json()) as { updated_at?: unknown; matches?: unknown[] };
      const normalized = Array.isArray(data.matches)
        ? data.matches.map(normalizeOffsideMatch).filter((x): x is OffsideMatchPayload => x !== null)
        : [];

      offsideCache.fetchedAt = Date.now();
      offsideCache.retryAfterUntil = 0;
      offsideCache.etag = resp.headers.get('etag') || offsideCache.etag;
      offsideCache.updatedAt = typeof data.updated_at === 'string' ? data.updated_at : new Date().toISOString();
      offsideCache.matches = normalized;
      return offsideCache;
    } catch {
      return offsideCache;
    } finally {
      offsideInflight = null;
    }
  })();

  return offsideInflight;
}

function stripHtmlTags(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function getTmdbApiKey(): string | null {
  const key = process.env.TMDB_API_KEY?.trim();
  return key ? key : null;
}

async function fetchJsonWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 7000): Promise<globalThis.Response> {
  return fetch(url, {
    ...init,
    signal: AbortSignal.timeout(timeoutMs),
  });
}

async function fetchAniListDetails(id: number) {
  const query = `
    query ($id: Int!) {
      Media(id: $id, type: ANIME) {
        id
        title {
          english
          romaji
        }
        description(asHtml: false)
        seasonYear
        startDate { year }
        episodes
        duration
        genres
        averageScore
        coverImage {
          extraLarge
          large
        }
        bannerImage
        status
      }
    }
  `;
  const resp = await fetchJsonWithTimeout(ANILIST_GRAPHQL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables: { id } }),
  });
  if (!resp.ok) {
    throw new Error(`AniList lookup failed (${resp.status})`);
  }
  const payload = (await resp.json()) as {
    data?: {
      Media?: {
        id: number;
        title?: { english?: string | null; romaji?: string | null };
        description?: string | null;
        seasonYear?: number | null;
        startDate?: { year?: number | null };
        episodes?: number | null;
        duration?: number | null;
        genres?: string[] | null;
        averageScore?: number | null;
        coverImage?: { extraLarge?: string | null; large?: string | null };
        bannerImage?: string | null;
      } | null;
    };
  };
  const m = payload.data?.Media;
  if (!m) return null;

  const epCount = typeof m.episodes === 'number' && m.episodes > 0 ? m.episodes : 12;
  const episodes = Array.from({ length: Math.min(epCount, 500) }, (_, idx) => ({
    number: idx + 1,
    title: `Episode ${idx + 1}`,
    overview: null,
    stillUrl: null,
    runtime: typeof m.duration === 'number' ? m.duration : null,
  }));

  return {
    kind: 'anime' as const,
    id: m.id,
    title: m.title?.english || m.title?.romaji || `Anime #${m.id}`,
    year: String(m.seasonYear || m.startDate?.year || ''),
    overview: stripHtmlTags(m.description || ''),
    genres: Array.isArray(m.genres) ? m.genres.slice(0, 4) : ['Anime'],
    rating: typeof m.averageScore === 'number' ? Number((m.averageScore / 10).toFixed(1)) : null,
    runtime: typeof m.duration === 'number' ? m.duration : null,
    posterUrl: sanitizeImageUrl(m.coverImage?.extraLarge || m.coverImage?.large),
    backdropUrl: sanitizeImageUrl(m.bannerImage || m.coverImage?.extraLarge),
    episodeCount: typeof m.episodes === 'number' ? m.episodes : null,
    seasons: null,
    episodes,
    source: 'anilist' as const,
  };
}

async function fetchTmdbDetails(kind: 'movie' | 'tv', id: number, season: number, apiKey: string) {
  const mainUrl = `${TMDB_BASE}/${kind}/${id}?api_key=${encodeURIComponent(apiKey)}&language=en-US`;
  const mainResp = await fetchJsonWithTimeout(mainUrl);
  if (!mainResp.ok) {
    throw new Error(`TMDB lookup failed (${mainResp.status})`);
  }
  const data = (await mainResp.json()) as {
    id: number;
    title?: string;
    name?: string;
    release_date?: string;
    first_air_date?: string;
    overview?: string;
    genres?: Array<{ name: string }>;
    vote_average?: number;
    runtime?: number;
    episode_run_time?: number[];
    poster_path?: string | null;
    backdrop_path?: string | null;
    seasons?: Array<{ season_number: number; episode_count: number; name?: string }>;
  };

  const title = (kind === 'movie' ? data.title : data.name) || `Title #${id}`;
  const rawDate = (kind === 'movie' ? data.release_date : data.first_air_date) || '';
  const year = rawDate ? rawDate.slice(0, 4) : '';
  const posterUrl = data.poster_path ? sanitizeImageUrl(`${TMDB_IMG_W780}${data.poster_path}`) : null;
  const backdropUrl = data.backdrop_path ? sanitizeImageUrl(`${TMDB_IMG_W1280}${data.backdrop_path}`) : null;

  let seasons: Array<{ season: number; episodes: number; name?: string }> | null = null;
  let episodes: Array<{ number: number; title: string; overview: string | null; stillUrl: string | null; runtime: number | null }> | null = null;
  let episodeCount: number | null = null;

  if (kind === 'tv') {
    seasons = (data.seasons || [])
      .filter((s) => s.season_number >= 1 && s.episode_count > 0)
      .map((s) => ({ season: s.season_number, episodes: s.episode_count, name: s.name }));

    const activeSeason = seasons.some((s) => s.season === season)
      ? season
      : (seasons[0]?.season ?? 1);

    try {
      const seasonUrl = `${TMDB_BASE}/tv/${id}/season/${activeSeason}?api_key=${encodeURIComponent(apiKey)}&language=en-US`;
      const seasonResp = await fetchJsonWithTimeout(seasonUrl);
      if (seasonResp.ok) {
        const sData = (await seasonResp.json()) as {
          episodes?: Array<{
            episode_number: number;
            name?: string;
            overview?: string;
            still_path?: string | null;
            runtime?: number | null;
          }>;
        };
        episodes = (sData.episodes || []).map((ep) => ({
          number: ep.episode_number,
          title: ep.name || `Episode ${ep.episode_number}`,
          overview: ep.overview || null,
          stillUrl: ep.still_path ? sanitizeImageUrl(`${TMDB_IMG_W780}${ep.still_path}`) : null,
          runtime: typeof ep.runtime === 'number' ? ep.runtime : null,
        }));
        episodeCount = episodes.length;
      }
    } catch {
      // Keep seasons list even if episode detail fetch fails
    }
  }

  return {
    kind,
    id: data.id,
    title,
    year,
    overview: data.overview || '',
    genres: (data.genres || []).map((g) => g.name).slice(0, 4),
    rating: typeof data.vote_average === 'number' && data.vote_average > 0 ? Number(data.vote_average.toFixed(1)) : null,
    runtime: kind === 'movie'
      ? (typeof data.runtime === 'number' ? data.runtime : null)
      : (Array.isArray(data.episode_run_time) && data.episode_run_time[0] ? data.episode_run_time[0] : null),
    posterUrl,
    backdropUrl,
    episodeCount,
    seasons,
    episodes,
    source: 'tmdb' as const,
  };
}

async function fetchAnthraTitleFallback(kind: 'movie' | 'tv', id: number, season: number) {
  const params = new URLSearchParams({ kind, id: String(id) });
  if (kind === 'tv') params.set('season', String(season));

  const resp = await fetchJsonWithTimeout(`${ANTHRA_TITLE_API}?${params.toString()}`, {
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) {
    throw new Error(`Title lookup failed (${resp.status})`);
  }
  const contentType = resp.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return null;
  }
  const payload = (await resp.json()) as {
    title?: {
      id: number;
      title?: string;
      year?: string;
      posterUrl?: string | null;
      episodeCount?: number | null;
      seasons?: Array<{ season: number; episodes: number }> | null;
      episodes?: Array<{ number: number; title: string }> | null;
    } | null;
  };

  const t = payload.title;
  if (!t || !t.title) return null;

  return {
    kind,
    id: t.id,
    title: t.title,
    year: String(t.year || ''),
    overview: '',
    genres: [] as string[],
    rating: null,
    runtime: null,
    posterUrl: sanitizeImageUrl(t.posterUrl),
    backdropUrl: null,
    episodeCount: typeof t.episodeCount === 'number' ? t.episodeCount : null,
    seasons: Array.isArray(t.seasons) ? t.seasons : null,
    episodes: Array.isArray(t.episodes)
      ? t.episodes.map((ep) => ({
          number: ep.number,
          title: ep.title || `Episode ${ep.number}`,
          overview: null,
          stillUrl: null,
          runtime: null,
        }))
      : null,
    source: 'anthra' as const,
  };
}

async function searchAniList(q: string) {
  const query = `
    query ($search: String!) {
      Page(perPage: 10) {
        media(search: $search, type: ANIME, sort: POPULARITY_DESC) {
          id
          title {
            english
            romaji
          }
          description(asHtml: false)
          seasonYear
          startDate { year }
          episodes
          genres
          averageScore
          coverImage {
            extraLarge
            large
          }
          bannerImage
        }
      }
    }
  `;
  const resp = await fetchJsonWithTimeout(ANILIST_GRAPHQL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables: { search: q } }),
  });
  if (!resp.ok) return [];
  const payload = (await resp.json()) as {
    data?: {
      Page?: {
        media?: Array<{
          id: number;
          title?: { english?: string | null; romaji?: string | null };
          description?: string | null;
          seasonYear?: number | null;
          startDate?: { year?: number | null };
          episodes?: number | null;
          genres?: string[] | null;
          averageScore?: number | null;
          coverImage?: { extraLarge?: string | null; large?: string | null };
          bannerImage?: string | null;
        }>;
      };
    };
  };
  return (payload.data?.Page?.media || []).map((m) => ({
    kind: 'anime' as const,
    id: m.id,
    title: m.title?.english || m.title?.romaji || `Anime #${m.id}`,
    year: String(m.seasonYear || m.startDate?.year || ''),
    synopsis: stripHtmlTags(m.description || '').slice(0, 220),
    genres: Array.isArray(m.genres) ? m.genres.slice(0, 3) : ['Anime'],
    rating: typeof m.averageScore === 'number' ? Number((m.averageScore / 10).toFixed(1)) : null,
    episodeCount: typeof m.episodes === 'number' ? m.episodes : null,
    seasonsCount: 1,
    posterUrl: sanitizeImageUrl(m.coverImage?.extraLarge || m.coverImage?.large),
    backdropUrl: sanitizeImageUrl(m.bannerImage || m.coverImage?.extraLarge),
  }));
}

async function searchTmdb(q: string, kind: 'all' | 'movie' | 'tv', apiKey: string) {
  const endpoint = kind === 'movie' ? 'movie' : kind === 'tv' ? 'tv' : 'multi';
  const url = `${TMDB_BASE}/search/${endpoint}?api_key=${encodeURIComponent(apiKey)}&query=${encodeURIComponent(q)}&language=en-US&include_adult=false&page=1`;
  const resp = await fetchJsonWithTimeout(url);
  if (!resp.ok) return [];
  const payload = (await resp.json()) as {
    results?: Array<{
      id: number;
      media_type?: string;
      title?: string;
      name?: string;
      release_date?: string;
      first_air_date?: string;
      overview?: string;
      vote_average?: number;
      poster_path?: string | null;
      backdrop_path?: string | null;
    }>;
  };
  return (payload.results || [])
    .filter((item) => {
      const mt = kind === 'all' ? item.media_type : kind;
      return mt === 'movie' || mt === 'tv';
    })
    .slice(0, 12)
    .map((item) => {
      const mt = (kind === 'all' ? item.media_type : kind) as 'movie' | 'tv';
      const rawDate = (mt === 'movie' ? item.release_date : item.first_air_date) || '';
      return {
        kind: mt,
        id: item.id,
        title: (mt === 'movie' ? item.title : item.name) || `Title #${item.id}`,
        year: rawDate ? rawDate.slice(0, 4) : '',
        synopsis: (item.overview || '').slice(0, 220),
        genres: [mt === 'movie' ? 'Film' : 'Series'],
        rating: typeof item.vote_average === 'number' && item.vote_average > 0 ? Number(item.vote_average.toFixed(1)) : null,
        episodeCount: null,
        seasonsCount: null,
        posterUrl: item.poster_path ? sanitizeImageUrl(`${TMDB_IMG_W780}${item.poster_path}`) : null,
        backdropUrl: item.backdrop_path ? sanitizeImageUrl(`${TMDB_IMG_W1280}${item.backdrop_path}`) : null,
      };
    });
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.use((_req: Request, res: ExpressResponse, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()');
    next();
  });

  app.get('/api/config', (_req: Request, res: ExpressResponse) => {
    res.json({
      tmdbConfigured: Boolean(getTmdbApiKey()),
      playerOrigin: 'https://player.anthra.to',
    });
  });

  app.get('/api/title', async (req: Request, res: ExpressResponse) => {
    const rawKind = req.query.kind;
    if (rawKind !== 'movie' && rawKind !== 'tv' && rawKind !== 'anime') {
      res.status(400).json({ error: 'Invalid kind. Expected movie, tv, or anime.' });
      return;
    }

    const id = parsePositiveInt(req.query.id, 999999999);
    if (!id) {
      res.status(400).json({ error: 'Invalid positive integer id.' });
      return;
    }

    const season = req.query.season ? parsePositiveInt(req.query.season, 200) : 1;
    if (rawKind === 'tv' && !season) {
      res.status(400).json({ error: 'Invalid season number.' });
      return;
    }

    const cacheKey = `title:${rawKind}:${id}:${rawKind === 'tv' ? season : 0}`;
    const cached = getCached(cacheKey);
    if (cached) {
      res.json({ title: cached });
      return;
    }

    try {
      let result = null;
      if (rawKind === 'anime') {
        result = await fetchAniListDetails(id);
      } else {
        const apiKey = getTmdbApiKey();
        if (apiKey) {
          try {
            result = await fetchTmdbDetails(rawKind, id, season ?? 1, apiKey);
          } catch {
            result = await fetchAnthraTitleFallback(rawKind, id, season ?? 1);
          }
        } else {
          result = await fetchAnthraTitleFallback(rawKind, id, season ?? 1);
        }
      }

      if (!result) {
        res.status(404).json({ error: 'Title not found.' });
        return;
      }

      setCached(cacheKey, result);
      res.json({ title: result });
    } catch {
      res.status(502).json({ error: 'Metadata provider unavailable. You can still play this title directly.' });
    }
  });

  app.get('/api/search', async (req: Request, res: ExpressResponse) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    const rawKind = req.query.kind;
    const kind: 'all' | 'movie' | 'tv' | 'anime' =
      rawKind === 'movie' || rawKind === 'tv' || rawKind === 'anime' ? rawKind : 'all';

    if (rawQ.length < 2) {
      res.json({ results: [], tmdbConfigured: Boolean(getTmdbApiKey()), animeLive: true });
      return;
    }

    const cacheKey = `search:${kind}:${rawQ.toLowerCase()}`;
    const cached = getCached(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const apiKey = getTmdbApiKey();
    const tasks: Promise<unknown[]>[] = [];

    if (apiKey && (kind === 'all' || kind === 'movie' || kind === 'tv')) {
      tasks.push(searchTmdb(rawQ, kind, apiKey).catch(() => []));
    }
    if (kind === 'all' || kind === 'anime') {
      tasks.push(searchAniList(rawQ).catch(() => []));
    }

    const settled = await Promise.all(tasks);
    const merged = settled.flat();
    const payload = {
      results: merged,
      tmdbConfigured: Boolean(apiKey),
      animeLive: true,
    };

    setCached(cacheKey, payload, 5 * 60 * 1000);
    res.json(payload);
  });

  app.get('/api/sports/directory', async (_req: Request, res: ExpressResponse) => {
    const [ppvItems, strmFreeItems, offsideState] = await Promise.all([
      fetchPpvDirectoryItems(),
      fetchStrmFreeDirectoryItems(),
      getOffsideMatchesCached(),
    ]);

    const offsideItems: DirectoryItem[] = offsideState.matches
      .filter((m) => m.has_stream && (m.sources.length > 0 || m.embed_url))
      .map((m) => {
        const sources: DirectorySource[] = [];
        for (const s of m.sources) {
          const valid = sanitizeSportsEmbedUrl(s.embed_url);
          if (valid && !sources.some((x) => x.embedUrl === valid)) {
            sources.push({ label: s.name, embedUrl: valid });
          }
        }
        if (sources.length === 0 && m.embed_url) {
          const valid = sanitizeSportsEmbedUrl(m.embed_url);
          if (valid) sources.push({ label: 'Main', embedUrl: valid });
        }
        const category = normalizeSportCategory(m.sport);
        return {
          id: `offside-${m.slug}`,
          provider: 'offside' as const,
          providerLabel: 'Offside',
          title: m.title,
          category,
          league: m.league,
          status: m.status,
          startsAt: m.starts_at,
          posterUrl: m.poster,
          homeTeam: m.home || null,
          awayTeam: m.away || null,
          homeLogo: m.home_logo,
          awayLogo: m.away_logo,
          tone: toneForCategory(category),
          sources,
          pageUrl: m.page_url,
        };
      })
      .filter((item) => item.sources.length > 0);

    const priority: Record<string, number> = { live: 0, '24/7': 1, upcoming: 2 };
    const items = [...strmFreeItems, ...ppvItems, ...offsideItems].sort((a, b) => {
      const pa = priority[a.status] ?? 2;
      const pb = priority[b.status] ?? 2;
      if (pa !== pb) return pa - pb;
      if (a.status === 'upcoming') {
        return (Date.parse(a.startsAt) || 0) - (Date.parse(b.startsAt) || 0);
      }
      return (b.posterUrl ? 1 : 0) - (a.posterUrl ? 1 : 0) || a.title.localeCompare(b.title);
    });

    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json({
      updatedAt: new Date().toISOString(),
      counts: {
        total: items.length,
        live: items.filter((i) => i.status === 'live').length,
        channels: items.filter((i) => i.status === '24/7').length,
        upcoming: items.filter((i) => i.status === 'upcoming').length,
        ppv: ppvItems.length,
        strmfree: strmFreeItems.length,
        offside: offsideItems.length,
      },
      items,
    });
  });

  app.get('/api/sports/matches', async (req: Request, res: ExpressResponse) => {
    const state = await getOffsideMatchesCached();
    const statusParam = req.query.status === 'live' || req.query.status === 'upcoming' ? req.query.status : null;
    const sportParam = typeof req.query.sport === 'string' ? req.query.sport.trim().toLowerCase().slice(0, 40) : '';
    const hasStreamOnly = req.query.has_stream === '1';

    const matches = state.matches.filter((m) => {
      if (statusParam && m.status !== statusParam) return false;
      if (sportParam && m.sport !== sportParam) return false;
      if (hasStreamOnly && !m.has_stream) return false;
      return true;
    });

    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json({
      updatedAt: state.updatedAt || new Date().toISOString(),
      count: matches.length,
      matches,
    });
  });

  app.get('/api/sports/matches/:slug', async (req: Request, res: ExpressResponse) => {
    const slug = typeof req.params.slug === 'string' ? req.params.slug.trim() : '';
    if (!/^[a-z0-9-]{1,140}$/i.test(slug)) {
      res.status(400).json({ error: 'Invalid match slug.' });
      return;
    }

    const state = await getOffsideMatchesCached();
    const found = state.matches.find((m) => m.slug.toLowerCase() === slug.toLowerCase());
    if (!found) {
      res.status(404).json({ error: 'Match not found or already finished.' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json({ match: found });
  });

  app.get('/api/sports/scores', async (_req: Request, res: ExpressResponse) => {
    const cacheKey = 'sports:scores:all';
    const cached = getCached<{ fixtures: unknown[]; updatedAt: number }>(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const feeds: Array<{
      sport: string;
      league: string;
      streamPath: string;
      url: string;
    }> = [
      {
        sport: 'football',
        league: 'Premier League',
        streamPath: '/',
        url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard',
      },
      {
        sport: 'football',
        league: 'Champions League',
        streamPath: '/',
        url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/scoreboard',
      },
      {
        sport: 'football',
        league: 'La Liga',
        streamPath: '/',
        url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/scoreboard',
      },
      {
        sport: 'football',
        league: 'Serie A',
        streamPath: '/',
        url: 'https://site.api.espn.com/apis/site/v2/sports/soccer/ita.1/scoreboard',
      },
      {
        sport: 'basketball',
        league: 'NBA',
        streamPath: '/',
        url: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard',
      },
      {
        sport: 'american-football',
        league: 'NFL',
        streamPath: '/',
        url: 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard',
      },
      {
        sport: 'hockey',
        league: 'NHL',
        streamPath: '/',
        url: 'https://site.api.espn.com/apis/site/v2/sports/hockey/nhl/scoreboard',
      },
      {
        sport: 'f1',
        league: 'Formula 1',
        streamPath: '/',
        url: 'https://site.api.espn.com/apis/site/v2/sports/racing/f1/scoreboard',
      },
    ];

    interface EspnCompetitor {
      homeAway?: string;
      score?: string;
      team?: {
        displayName?: string;
        shortDisplayName?: string;
        abbreviation?: string;
        logo?: string;
      };
    }

    interface EspnEvent {
      id?: string;
      name?: string;
      shortName?: string;
      date?: string;
      status?: {
        type?: {
          state?: string;
          shortDetail?: string;
          detail?: string;
        };
      };
      competitions?: Array<{
        venue?: { fullName?: string };
        competitors?: EspnCompetitor[];
      }>;
    }

    const settled = await Promise.all(
      feeds.map(async (feed) => {
        try {
          const resp = await fetchJsonWithTimeout(feed.url, { headers: { Accept: 'application/json' } }, 5000);
          if (!resp.ok) return [];
          const data = (await resp.json()) as { events?: EspnEvent[] };
          const events = Array.isArray(data.events) ? data.events.slice(0, 12) : [];

          return events.map((ev) => {
            const comp = ev.competitions?.[0];
            const competitors = Array.isArray(comp?.competitors) ? comp.competitors : [];
            const homeRaw = competitors.find((c) => c.homeAway === 'home') ?? competitors[0];
            const awayRaw = competitors.find((c) => c.homeAway === 'away') ?? competitors[1];

            const rawState = ev.status?.type?.state;
            const statusState: 'pre' | 'in' | 'post' =
              rawState === 'in' ? 'in' : rawState === 'post' ? 'post' : 'pre';

            const mapSide = (side?: EspnCompetitor) => {
              if (!side?.team) return null;
              return {
                name: side.team.shortDisplayName || side.team.displayName || 'TBD',
                abbr: (side.team.abbreviation || side.team.shortDisplayName || 'TBD').slice(0, 5),
                score: statusState === 'pre' ? null : (typeof side.score === 'string' ? side.score : null),
                logoUrl: sanitizeImageUrl(side.team.logo),
              };
            };

            return {
              id: `${feed.sport}-${feed.league}-${ev.id || ev.shortName || Math.random()}`,
              sport: feed.sport,
              league: feed.league,
              name: ev.name || ev.shortName || 'Matchup',
              shortName: ev.shortName || ev.name || 'Matchup',
              statusState,
              statusDetail: ev.status?.type?.shortDetail || ev.status?.type?.detail || 'Scheduled',
              startTime: ev.date || '',
              venue: comp?.venue?.fullName || null,
              home: feed.sport === 'f1' ? null : mapSide(homeRaw),
              away: feed.sport === 'f1' ? null : mapSide(awayRaw),
              streamPath: feed.streamPath,
            };
          });
        } catch {
          return [];
        }
      }),
    );

    const priorityOrder: Record<string, number> = { in: 0, pre: 1, post: 2 };
    const fixtures = settled.flat().sort((a, b) => {
      const pa = priorityOrder[a.statusState] ?? 1;
      const pb = priorityOrder[b.statusState] ?? 1;
      if (pa !== pb) return pa - pb;
      return (Date.parse(a.startTime) || 0) - (Date.parse(b.startTime) || 0);
    });

    const payload = { fixtures, updatedAt: Date.now() };
    setCached(cacheKey, payload, 60 * 1000);
    res.json(payload);
  });

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: ExpressResponse) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kino server running at http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
