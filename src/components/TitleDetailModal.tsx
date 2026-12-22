import { Check, Play, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MediaImage } from '@/src/components/MediaImage';
import { fetchTitleDetails } from '@/src/lib/api';
import { formatEpisodeLabel, formatKindLabel, formatRuntime, formatTimecode } from '@/src/lib/format';
import type { MediaItem, TitleDetails, WatchProgressEntry } from '@/src/types/media';

interface TitleDetailModalProps {
  item: MediaItem | null;
  onClose: () => void;
  onPlay: (item: MediaItem, season?: number, episode?: number, startTime?: number) => void;
  isInWatchlist: boolean;
  onToggleWatchlist: (item: MediaItem) => void;
  latestProgress: WatchProgressEntry | null;
  getEpisodeProgress: (
    kind: MediaItem['kind'],
    id: number,
    season: number,
    episode: number,
  ) => WatchProgressEntry | null;
}

export function TitleDetailModal({
  item,
  onClose,
  onPlay,
  isInWatchlist,
  onToggleWatchlist,
  latestProgress,
  getEpisodeProgress,
}: TitleDetailModalProps) {
  const [details, setDetails] = useState<TitleDetails | null>(null);
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!item) return;
    setSelectedSeason(latestProgress?.season ?? 1);
  }, [item, latestProgress?.season]);

  useEffect(() => {
    if (!item) {
      setDetails(null);
      return;
    }
    let active = true;
    setLoading(true);
    fetchTitleDetails(item.kind, item.id, item.kind === 'tv' ? selectedSeason : 1)
      .then((res) => {
        if (!active) return;
        if (res) setDetails(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [item, selectedSeason]);

  useEffect(() => {
    if (!item) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [item, onClose]);

  if (!item) return null;

  const canResume = Boolean(
    latestProgress && !latestProgress.completed && latestProgress.position >= 10,
  );
  const genres = details?.genres?.length ? details.genres : item.genres;
  const rating = details?.rating ?? item.rating;
  const runtime = formatRuntime(details?.runtime ?? item.runtime);
  const synopsis = details?.overview || item.synopsis;
  const enrichedItem: MediaItem = {
    ...item,
    posterUrl: item.posterUrl ?? details?.posterUrl ?? null,
    backdropUrl: item.backdropUrl ?? details?.backdropUrl ?? null,
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 md:p-6 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0E1016] border border-white/[0.1] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-black/65 hover:bg-black/90 text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        {/* Hero banner */}
        <div className="relative aspect-[16/8] sm:aspect-[16/7] w-full overflow-hidden">
          <MediaImage item={enrichedItem} variant="backdrop" className="w-full h-full" />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0E1016] via-[#0E1016]/45 to-transparent"
          />

          <div className="absolute inset-x-6 bottom-6 space-y-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#D1D6E0]">
                <span>{formatKindLabel(item.kind)}</span>
                {item.year && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{item.year}</span>
                  </>
                )}
                {runtime && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{runtime}</span>
                  </>
                )}
                {rating && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{rating.toFixed(1)} rating</span>
                  </>
                )}
              </div>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#F5F6F8] text-balance">
                {item.title}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (canResume && latestProgress) {
                    onPlay(
                      enrichedItem,
                      latestProgress.season,
                      latestProgress.episode,
                      latestProgress.position,
                    );
                  } else {
                    onPlay(enrichedItem, 1, 1, 0);
                  }
                }}
                className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#F5F6F8] text-[#07080B] text-sm font-semibold hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>
                  {canResume && latestProgress
                    ? `Resume ${
                        item.kind === 'movie'
                          ? formatTimecode(latestProgress.position)
                          : formatEpisodeLabel(
                              item.kind,
                              latestProgress.season,
                              latestProgress.episode,
                            )
                      }`
                    : 'Watch Now'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onToggleWatchlist(enrichedItem)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/[0.12] hover:bg-white/[0.2] text-[#F5F6F8] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isInWatchlist ? (
                  <Check className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Plus className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{isInWatchlist ? 'In My List' : 'My List'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 md:p-8 space-y-8">
          <div className="space-y-3">
            <p className="text-sm md:text-[15px] text-[#C5CBD6] leading-relaxed max-w-3xl">
              {synopsis || 'Available to stream instantly.'}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#8A93A2]">
              {genres.length > 0 && <span>{genres.join(' · ')}</span>}
              {genres.length > 0 && <span aria-hidden="true">·</span>}
              <span className="font-mono">
                {item.kind === 'anime' ? `AniList ${item.id}` : `TMDB ${item.id}`}
              </span>
            </div>
          </div>

          {item.kind !== 'movie' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                <h3 className="font-display text-lg font-semibold text-[#F5F6F8]">Episodes</h3>

                {item.kind === 'tv' && details?.seasons && details.seasons.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {details.seasons.map((s) => (
                      <button
                        key={s.season}
                        type="button"
                        onClick={() => setSelectedSeason(s.season)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          selectedSeason === s.season
                            ? 'bg-[#F5F6F8] text-[#07080B]'
                            : 'text-[#A1A8B6] hover:text-[#F5F6F8] hover:bg-white/[0.06]'
                        }`}
                      >
                        Season {s.season}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {loading && (!details?.episodes || details.episodes.length === 0) ? (
                <div className="space-y-2.5">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-14 rounded-xl bg-white/[0.04] animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="divide-y divide-white/[0.06] max-h-[340px] overflow-y-auto pr-1">
                  {(
                    details?.episodes ??
                    Array.from({ length: item.episodeCount ?? 10 }, (_, idx) => ({
                      number: idx + 1,
                      title: `Episode ${idx + 1}`,
                      overview: null,
                      stillUrl: null,
                      runtime: null,
                    }))
                  ).map((ep) => {
                    const epProg = getEpisodeProgress(
                      item.kind,
                      item.id,
                      item.kind === 'tv' ? selectedSeason : 1,
                      ep.number,
                    );
                    const ratio = epProg?.completed
                      ? 1
                      : epProg && epProg.duration > 0
                        ? Math.min(1, epProg.position / epProg.duration)
                        : 0;

                    return (
                      <button
                        key={ep.number}
                        type="button"
                        onClick={() =>
                          onPlay(
                            enrichedItem,
                            item.kind === 'tv' ? selectedSeason : 1,
                            ep.number,
                            epProg && !epProg.completed ? epProg.position : 0,
                          )
                        }
                        className="w-full py-3.5 px-2 flex items-center justify-between gap-4 hover:bg-white/[0.04] rounded-lg transition-colors text-left cursor-pointer group"
                      >
                        <div className="flex items-start gap-4 min-w-0 flex-1">
                          <span className="font-mono text-xs text-[#707887] w-6 pt-0.5 shrink-0">
                            {String(ep.number).padStart(2, '0')}
                          </span>
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-sm font-medium text-[#F5F6F8] truncate">
                              {ep.title}
                            </p>
                            {ep.overview && (
                              <p className="text-xs text-[#8A93A2] line-clamp-1">{ep.overview}</p>
                            )}
                            {ratio > 0 && (
                              <div className="h-0.5 w-32 bg-white/15 rounded-full overflow-hidden mt-1.5">
                                <div
                                  className="h-full w-full bg-[#F5F6F8] origin-left"
                                  style={{ transform: `scaleX(${ratio})` }}
                                />
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          {ep.runtime && (
                            <span className="text-xs font-mono text-[#707887]">
                              {ep.runtime}m
                            </span>
                          )}
                          <span className="w-8 h-8 rounded-full bg-white/[0.08] group-hover:bg-[#F5F6F8] group-hover:text-[#07080B] flex items-center justify-center transition-colors">
                            <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
