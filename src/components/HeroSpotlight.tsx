import { Check, ChevronLeft, ChevronRight, Info, Play, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatEpisodeLabel, formatKindLabel, formatRuntime, formatTimecode } from '@/src/lib/format';
import type { MediaItem, WatchProgressEntry } from '@/src/types/media';

interface HeroSpotlightProps {
  items: MediaItem[];
  onPlay: (item: MediaItem, season?: number, episode?: number, startTime?: number) => void;
  onInspect: (item: MediaItem) => void;
  isInWatchlist: (kind: MediaItem['kind'], id: number) => boolean;
  onToggleWatchlist: (item: MediaItem) => void;
  getLatestProgress: (kind: MediaItem['kind'], id: number) => WatchProgressEntry | null;
}

export function HeroSpotlight({
  items,
  onPlay,
  onInspect,
  isInWatchlist,
  onToggleWatchlist,
  getLatestProgress,
}: HeroSpotlightProps) {
  const [index, setIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused || items.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % items.length);
    }, 8000);
    return () => window.clearInterval(timer);
  }, [isPaused, items.length]);

  const current = items[index] ?? items[0];
  if (!current) return null;

  const progress = getLatestProgress(current.kind, current.id);
  const canResume = Boolean(progress && !progress.completed && progress.position >= 10);
  const saved = isInWatchlist(current.kind, current.id);

  const metaParts: string[] = [formatKindLabel(current.kind)];
  if (current.year) metaParts.push(current.year);
  if (current.kind === 'tv' && current.seasonsCount) {
    metaParts.push(`${current.seasonsCount} ${current.seasonsCount === 1 ? 'season' : 'seasons'}`);
  } else if (current.kind === 'anime' && current.episodeCount) {
    metaParts.push(`${current.episodeCount} episodes`);
  } else if (current.runtime) {
    const rt = formatRuntime(current.runtime);
    if (rt) metaParts.push(rt);
  }
  if (current.genres.length > 0) metaParts.push(current.genres.slice(0, 2).join(', '));
  if (current.rating) metaParts.push(`${current.rating.toFixed(1)} rating`);

  const handlePrev = () => setIndex((prev) => (prev - 1 + items.length) % items.length);
  const handleNext = () => setIndex((prev) => (prev + 1) % items.length);

  return (
    <section
      className="relative w-full min-h-[76vh] lg:min-h-[82vh] max-h-[860px] flex items-end overflow-hidden bg-[#07080B]"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      aria-label="Featured titles"
    >
      {/* Cross-fading full-bleed widescreen cinema backdrops */}
      {items.map((item, i) => {
        const active = i === index;
        return (
          <div
            key={`${item.kind}-${item.id}`}
            className={`absolute inset-0 transition-opacity duration-700 ${
              active ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
            style={{
              background: `linear-gradient(135deg, ${item.tone[0]}, ${item.tone[1]})`,
            }}
          >
            {item.backdropUrl && (
              <img
                src={item.backdropUrl}
                alt={active ? item.title : ''}
                loading={i === 0 ? 'eager' : 'lazy'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
            )}
          </div>
        );
      })}

      {/* Measured contrast scrims */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#07080B] via-[#07080B]/48 to-[#07080B]/25"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#07080B]/92 via-[#07080B]/50 to-transparent"
      />

      {/* Content */}
      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-5 md:px-10 pt-28 pb-12 md:pb-16 flex flex-col md:flex-row md:items-end justify-between gap-8">
        <div className="max-w-2xl space-y-5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs md:text-sm text-[#D1D6E0]">
            {metaParts.map((part, i) => (
              <span key={`${part}-${i}`} className="flex items-center gap-2">
                {i > 0 && (
                  <span aria-hidden="true" className="text-white/35">
                    ·
                  </span>
                )}
                <span>{part}</span>
              </span>
            ))}
          </div>

          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#F5F6F8] leading-[1.06] text-balance">
            {current.title}
          </h1>

          <p className="text-sm md:text-base text-[#D1D6E0]/90 leading-relaxed max-w-xl">
            {current.synopsis}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                if (canResume && progress) {
                  onPlay(current, progress.season, progress.episode, progress.position);
                } else {
                  onPlay(current, 1, 1, 0);
                }
              }}
              className="flex items-center gap-2.5 px-6 py-3 bg-[#F5F6F8] text-[#07080B] text-sm font-semibold rounded-full hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              <span>
                {canResume && progress
                  ? `Resume ${
                      current.kind === 'movie'
                        ? formatTimecode(progress.position)
                        : formatEpisodeLabel(current.kind, progress.season, progress.episode)
                    }`
                  : 'Watch Now'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onInspect(current)}
              className="flex items-center gap-2 px-5 py-3 bg-white/[0.12] text-[#F5F6F8] text-sm font-medium rounded-full backdrop-blur-md hover:bg-white/[0.2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Info className="w-4 h-4" aria-hidden="true" />
              <span>Details</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleWatchlist(current)}
              className="flex items-center gap-2 px-4 py-3 text-[#F5F6F8] text-sm font-medium rounded-full hover:bg-white/[0.1] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label={saved ? 'Remove from My List' : 'Add to My List'}
            >
              {saved ? (
                <Check className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Plus className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{saved ? 'In My List' : 'My List'}</span>
            </button>
          </div>
        </div>

        {/* Minimal spotlight pagination controls */}
        <div className="flex items-center gap-4 self-start md:self-end">
          <div className="flex items-center gap-2" role="tablist" aria-label="Spotlight slides">
            {items.map((item, i) => {
              const active = i === index;
              return (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Show ${item.title}`}
                  onClick={() => setIndex(i)}
                  className={`h-1 rounded-full transition-all duration-200 cursor-pointer ${
                    active ? 'w-7 bg-[#F5F6F8]' : 'w-2 bg-white/30 hover:bg-white/60'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous featured title"
              className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.18] flex items-center justify-center text-[#F5F6F8] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next featured title"
              className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.18] flex items-center justify-center text-[#F5F6F8] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
