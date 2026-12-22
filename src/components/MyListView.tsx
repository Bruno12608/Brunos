import { Check, Copy, Download, ExternalLink, Play, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MediaImage } from '@/src/components/MediaImage';
import { ANTHRA_ACCENTS, normalizeHexColor } from '@/src/lib/anthra';
import { formatEpisodeLabel, formatKindLabel, formatTimecode } from '@/src/lib/format';
import type {
  MediaItem,
  MediaKind,
  PlayerPreferences,
  WatchProgressEntry,
} from '@/src/types/media';

interface MyListViewProps {
  watchlist: MediaItem[];
  continueWatching: WatchProgressEntry[];
  preferences: PlayerPreferences;
  onUpdatePreferences: (patch: Partial<PlayerPreferences>) => void;
  onSelect: (item: MediaItem) => void;
  onPlay: (item: MediaItem, season?: number, episode?: number, startTime?: number) => void;
  onToggleWatchlist: (item: MediaItem) => void;
  onRemoveProgress: (key: string) => void;
  onClearAllProgress: () => void;
}

const UBLOCK_FILTERS_KEY = 'kino.ublock.filters.v1';
const DEFAULT_UBLOCK_FILTERS = `! Kino custom uBlock Origin rules (Firefox 128+)
! Paste into uBlock Origin -> Dashboard -> My filters
||urlmidi.com$domain=urlmidi.com,doc,replace=/<iframe .*src="(.+?)".*<\\/iframe>/<meta http-equiv="refresh" content="0; url=\\$1">/`;

export function MyListView({
  watchlist,
  continueWatching,
  preferences,
  onUpdatePreferences,
  onSelect,
  onPlay,
  onToggleWatchlist,
  onRemoveProgress,
  onClearAllProgress,
}: MyListViewProps) {
  const [filter, setFilter] = useState<'all' | MediaKind>('all');
  const [hexDraft, setHexDraft] = useState(preferences.accentHex);
  const [ublockText, setUblockText] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(UBLOCK_FILTERS_KEY);
      return saved !== null ? saved : DEFAULT_UBLOCK_FILTERS;
    } catch {
      return DEFAULT_UBLOCK_FILTERS;
    }
  });
  const [copiedFilters, setCopiedFilters] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(UBLOCK_FILTERS_KEY, ublockText);
    } catch {
      // Ignore storage errors
    }
  }, [ublockText]);

  const handleCopyFilters = async () => {
    try {
      await navigator.clipboard.writeText(ublockText);
      setCopiedFilters(true);
      window.setTimeout(() => setCopiedFilters(false), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const handleDownloadFilters = () => {
    const blob = new Blob([ublockText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kino-ublock-filters.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const filteredList = watchlist.filter(
    (item) => filter === 'all' || item.kind === filter,
  );

  return (
    <div className="max-w-[1440px] mx-auto px-5 md:px-10 pt-28 pb-20 space-y-14">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
        <div className="space-y-1">
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#F5F6F8]">
            My List
          </h1>
          <p className="text-sm text-[#A1A8B6]">
            {watchlist.length} saved · {continueWatching.length} in watch history
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-white/[0.06] self-start sm:self-end">
          {(['all', 'movie', 'tv', 'anime'] as const).map((k) => {
            const active = filter === k;
            const label = k === 'all' ? 'All' : k === 'movie' ? 'Movies' : k === 'tv' ? 'Shows' : 'Anime';
            return (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F5F6F8] text-[#07080B]'
                    : 'text-[#A1A8B6] hover:text-[#F5F6F8]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Saved titles grid */}
      <section className="space-y-5">
        {filteredList.length === 0 ? (
          <div className="py-16 rounded-2xl bg-[#111319] border border-white/[0.06] text-center space-y-2">
            <p className="text-base font-medium text-[#F5F6F8]">Nothing saved yet</p>
            <p className="text-sm text-[#8A93A2]">
              Add movies, shows, or anime to keep them ready right here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
            {filteredList.map((item) => (
              <article key={`${item.kind}-${item.id}`} className="group space-y-2.5">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelect(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelect(item);
                    }
                  }}
                  className="relative aspect-[2/3] rounded-xl overflow-hidden bg-[#111319] cursor-pointer transition-transform duration-200 group-hover:scale-[1.025]"
                >
                  <MediaImage item={item} variant="poster" className="w-full h-full" />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlay(item, 1, 1, 0);
                    }}
                    aria-label={`Play ${item.title}`}
                    className="absolute right-3 bottom-3 w-9 h-9 rounded-full bg-[#F5F6F8] text-[#07080B] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-medium text-[#F5F6F8] truncate">{item.title}</h3>
                    <p className="text-xs text-[#8A93A2]">
                      {formatKindLabel(item.kind)} · {item.year}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleWatchlist(item)}
                    aria-label={`Remove ${item.title} from My List`}
                    className="text-[#707887] hover:text-[#F5F6F8] transition-colors shrink-0 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Watch history */}
      {continueWatching.length > 0 && (
        <section className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl md:text-2xl font-semibold text-[#F5F6F8]">
              Watch History
            </h2>
            <button
              type="button"
              onClick={onClearAllProgress}
              className="text-xs font-medium text-[#A1A8B6] hover:text-[#F5F6F8] transition-colors cursor-pointer"
            >
              Clear History
            </button>
          </div>

          <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {continueWatching.map((entry) => {
              const item: MediaItem = {
                kind: entry.kind,
                id: entry.id,
                title: entry.title,
                year: entry.year,
                genres: entry.genres,
                synopsis: entry.synopsis,
                tone: entry.tone,
                posterUrl: entry.posterUrl,
                backdropUrl: entry.backdropUrl,
              };
              return (
                <div
                  key={entry.key}
                  className="py-4 flex items-center justify-between gap-4"
                >
                  <button
                    type="button"
                    onClick={() =>
                      onPlay(
                        item,
                        entry.season,
                        entry.episode,
                        entry.completed ? 0 : entry.position,
                      )
                    }
                    className="flex items-center gap-4 min-w-0 flex-1 text-left cursor-pointer group"
                  >
                    <div className="w-24 aspect-video rounded-lg overflow-hidden bg-[#111319] shrink-0">
                      <MediaImage item={item} variant="backdrop" className="w-full h-full" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium text-[#F5F6F8] truncate group-hover:underline">
                        {entry.title}
                      </p>
                      <p className="text-xs text-[#8A93A2] truncate">
                        {formatKindLabel(entry.kind)} ·{' '}
                        {formatEpisodeLabel(entry.kind, entry.season, entry.episode)} ·{' '}
                        {entry.completed ? 'Completed' : formatTimecode(entry.position)}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onPlay(
                          item,
                          entry.season,
                          entry.episode,
                          entry.completed ? 0 : entry.position,
                        )
                      }
                      className="px-3.5 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-xs font-medium text-[#F5F6F8] cursor-pointer"
                    >
                      {entry.completed ? 'Replay' : 'Resume'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveProgress(entry.key)}
                      aria-label={`Remove ${entry.title} from history`}
                      className="p-2 text-[#707887] hover:text-[#F5F6F8] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Player preferences */}
      <section className="space-y-5 max-w-2xl">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-semibold text-[#F5F6F8]">
            Playback Preferences
          </h2>
          <p className="text-sm text-[#8A93A2]">
            Applied automatically whenever you open a title in the player.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-[#F5F6F8]">Progress bar color</p>
              <p className="text-xs text-[#8A93A2]">Matches the Anthra player accent.</p>
            </div>
            <div className="flex items-center gap-2">
              {ANTHRA_ACCENTS.map((preset) => {
                const active = preferences.accentHex === preset.hex;
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    title={preset.name}
                    aria-label={preset.name}
                    onClick={() => {
                      setHexDraft(preset.hex);
                      onUpdatePreferences({ accentHex: preset.hex });
                    }}
                    className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                      active ? 'ring-2 ring-white ring-offset-2 ring-offset-[#111319] scale-110' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: `#${preset.hex}` }}
                  />
                );
              })}
              <input
                type="text"
                value={hexDraft}
                onChange={(e) => {
                  setHexDraft(e.target.value);
                  const valid = normalizeHexColor(e.target.value);
                  if (valid) onUpdatePreferences({ accentHex: valid });
                }}
                aria-label="Custom hex color"
                className="w-20 ml-1 px-2.5 py-1 rounded-lg bg-[#07080B] border border-white/10 text-xs font-mono text-[#F5F6F8]"
              />
            </div>
          </div>

          <div className="h-px bg-white/[0.06]" aria-hidden="true" />

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-[#F5F6F8]">Autoplay on launch</p>
              <p className="text-xs text-[#8A93A2]">
                Starts playback immediately when opening a film or episode.
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.autoplay}
              onChange={(e) => onUpdatePreferences({ autoplay: e.target.checked })}
              className="w-4 h-4 accent-[#F5F6F8] cursor-pointer"
            />
          </label>

          <div className="h-px bg-white/[0.06]" aria-hidden="true" />

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-[#F5F6F8]">Resume where you left off</p>
              <p className="text-xs text-[#8A93A2]">
                Restores your last saved timestamp automatically.
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.resumeFromSaved}
              onChange={(e) => onUpdatePreferences({ resumeFromSaved: e.target.checked })}
              className="w-4 h-4 accent-[#F5F6F8] cursor-pointer"
            />
          </label>
        </div>
      </section>

      {/* Ad & Popup Protection */}
      <section className="space-y-5 max-w-2xl">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-semibold text-[#F5F6F8]">
            Ad &amp; Popup Protection
          </h2>
          <p className="text-sm text-[#8A93A2]">
            Kino itself contains zero ads or trackers. For full network-level ad blocking inside third-party video players, install uBlock Origin directly in your browser.
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-[#111319] border border-white/[0.08] space-y-6">
          <label className="flex items-start justify-between gap-4 cursor-pointer">
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#F5F6F8]">Block player popups</p>
              <p className="text-xs text-[#8A93A2] leading-relaxed">
                On by default. Sandboxes the player iframe without popup or redirect permissions so clicking Play cannot open new ad windows or hijack your tab. If Anthra refuses to play while blocked, use the Popups toggle in the player bar.
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.blockPlayerPopups}
              onChange={(e) => onUpdatePreferences({ blockPlayerPopups: e.target.checked })}
              className="w-4 h-4 mt-1 accent-[#F5F6F8] shrink-0 cursor-pointer"
            />
          </label>

          <div className="h-px bg-white/[0.06]" aria-hidden="true" />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#F5F6F8]">uBlock Origin 1.78.0</p>
              <p className="text-xs text-[#8A93A2] leading-relaxed">
                Websites cannot bundle browser extensions or inspect cross-origin player traffic. Install v1.78.0 in Firefox 128+ or Chromium 119+ to filter ads inside the stream player itself.
              </p>
            </div>
            <a
              href="https://github.com/gorhill/uBlock/releases/tag/1.78.0"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#F5F6F8] text-[#07080B] text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              <span>Get uBlock 1.78.0</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>

          <div className="h-px bg-white/[0.06]" aria-hidden="true" />

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[#F5F6F8]">Saved uBlock filter list</p>
                <p className="text-xs text-[#8A93A2]">
                  Saved locally for quick import into uBlock Origin’s <span className="text-[#C5CBD6]">My filters</span> tab in Firefox.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-xs font-medium text-[#F5F6F8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedFilters ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy rules</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-xs font-medium text-[#F5F6F8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Export .txt</span>
                </button>
              </div>
            </div>

            <textarea
              value={ublockText}
              onChange={(e) => setUblockText(e.target.value)}
              rows={4}
              spellCheck={false}
              aria-label="Saved uBlock Origin filter rules"
              className="w-full p-3.5 rounded-xl bg-[#07080B] border border-white/[0.08] font-mono text-xs text-[#D1D6E0] leading-relaxed resize-y"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
