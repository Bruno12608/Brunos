import { ArrowLeft, ArrowRight, Maximize2, Minimize2, RotateCw, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { DesktopTvState } from '@/src/lib/desktop';
import type { NavSection } from '@/src/types/media';

interface TopBarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onOpenSearch: () => void;
  solid?: boolean;
  desktopTvState?: DesktopTvState;
  onDesktopTvAction?: (action: 'back' | 'forward' | 'reload' | 'theater' | 'close') => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'movies', label: 'Movies' },
  { id: 'shows', label: 'Shows' },
  { id: 'anime', label: 'Anime' },
  { id: 'sports', label: 'Sports' },
  { id: 'tv', label: 'TV' },
  { id: 'mylist', label: 'My List' },
];

export function TopBar({
  activeSection,
  onSelectSection,
  onOpenSearch,
  solid = false,
  desktopTvState,
  onDesktopTvAction,
}: TopBarProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-40 transition-colors duration-200 ${
        solid
          ? 'bg-[#07080B] border-b border-white/[0.08]'
          : scrolled
            ? 'bg-[#07080B]/88 backdrop-blur-xl border-b border-white/[0.08]'
            : 'bg-gradient-to-b from-[#07080B]/85 via-[#07080B]/40 to-transparent border-b border-transparent'
      }`}
    >
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onSelectSection('home')}
          className="font-display text-lg font-semibold tracking-tight text-[#F5F6F8] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Kino
        </button>

        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'text-[#F5F6F8]' : 'text-[#A1A8B6] hover:text-[#F5F6F8]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 -bottom-0.5 h-[1.5px] bg-[#F5F6F8] rounded-full"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {desktopTvState?.open && onDesktopTvAction && (
            <div className="flex items-center gap-1 mr-1">
              <button
                type="button"
                onClick={() => onDesktopTvAction('back')}
                disabled={!desktopTvState.canGoBack}
                aria-label="Back"
                className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.16] disabled:opacity-35 flex items-center justify-center text-[#F5F6F8] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onDesktopTvAction('forward')}
                disabled={!desktopTvState.canGoForward}
                aria-label="Forward"
                className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.16] disabled:opacity-35 flex items-center justify-center text-[#F5F6F8] transition-colors cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onDesktopTvAction('reload')}
                aria-label="Reload view"
                className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.16] flex items-center justify-center text-[#F5F6F8] transition-colors cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onDesktopTvAction('theater')}
                aria-label={desktopTvState.theaterMode === false ? 'Focus stream only' : 'Show full page'}
                className="px-2.5 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.16] flex items-center gap-1.5 text-xs font-medium text-[#F5F6F8] transition-colors cursor-pointer whitespace-nowrap"
              >
                {desktopTvState.theaterMode === false ? (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Stream Only</span>
                  </>
                ) : (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Full Page</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => onDesktopTvAction('close')}
                aria-label="Close TV view"
                className="px-3 h-8 rounded-full bg-white/[0.12] hover:bg-white/[0.2] flex items-center gap-1 text-xs font-medium text-[#F5F6F8] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Close TV</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenSearch}
            className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#07080B] bg-[#F5F6F8] rounded-full hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Search library"
          >
            <Search className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Search</span>
          </button>
        </div>
      </div>

      {/* Compact mobile section row kept slim to honor mobile sticky height budget */}
      <nav
        className="flex md:hidden items-center gap-5 px-5 pb-2.5 overflow-x-auto no-scrollbar"
        aria-label="Mobile navigation"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive ? 'text-[#F5F6F8] underline underline-offset-4' : 'text-[#A1A8B6]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
