import { Play } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MediaImage } from '@/src/components/MediaImage';
import { formatKindLabel } from '@/src/lib/format';
import type { MediaItem } from '@/src/types/media';

interface CategoryGridProps {
  title: string;
  subtitle: string;
  items: MediaItem[];
  onSelect: (item: MediaItem) => void;
  onPlay: (item: MediaItem) => void;
}

export function CategoryGrid({
  title,
  subtitle,
  items,
  onSelect,
  onPlay,
}: CategoryGridProps) {
  const [selectedGenre, setSelectedGenre] = useState<string>('All');

  const genres = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      for (const g of item.genres) {
        counts.set(g, (counts.get(g) ?? 0) + 1);
      }
    }
    return ['All', ...Array.from(counts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([g]) => g)];
  }, [items]);

  const filtered = useMemo(() => {
    if (selectedGenre === 'All') return items;
    return items.filter((item) => item.genres.includes(selectedGenre));
  }, [items, selectedGenre]);

  return (
    <div className="max-w-[1440px] mx-auto px-5 md:px-10 pt-28 pb-20 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 border-b border-white/[0.08] pb-6">
        <div className="space-y-1.5">
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#F5F6F8]">
            {title}
          </h1>
          <p className="text-sm text-[#A1A8B6]">{subtitle}</p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-white/[0.06] overflow-x-auto no-scrollbar self-start md:self-end max-w-full">
          {genres.map((genre) => {
            const active = selectedGenre === genre;
            return (
              <button
                key={genre}
                type="button"
                onClick={() => setSelectedGenre(genre)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F5F6F8] text-[#07080B]'
                    : 'text-[#A1A8B6] hover:text-[#F5F6F8]'
                }`}
              >
                {genre}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-5 gap-y-8">
        {filtered.map((item) => (
          <article key={`${item.kind}-${item.id}`} className="group flex flex-col">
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
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200"
              />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onPlay(item);
                }}
                aria-label={`Play ${item.title}`}
                className="absolute right-3 bottom-3 w-10 h-10 rounded-full bg-[#F5F6F8] text-[#07080B] flex items-center justify-center opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 hover:bg-white cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => onSelect(item)}
              className="mt-2.5 text-left space-y-0.5 cursor-pointer"
            >
              <h3 className="text-sm font-medium text-[#F5F6F8] truncate">{item.title}</h3>
              <p className="text-xs text-[#A1A8B6] truncate">
                {formatKindLabel(item.kind)} · {item.year}
                {item.rating ? ` · ${item.rating.toFixed(1)}` : ''}
              </p>
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
