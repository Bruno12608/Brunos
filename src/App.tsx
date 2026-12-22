/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { CategoryGrid } from '@/src/components/CategoryGrid';
import { HeroSpotlight } from '@/src/components/HeroSpotlight';
import { MyListView } from '@/src/components/MyListView';
import { SearchOverlay } from '@/src/components/SearchOverlay';
import { ContinueWatchingRow, ShelfRow } from '@/src/components/ShelfRow';
import { SportsDirectoryPlayer } from '@/src/components/SportsDirectoryPlayer';
import { SportsDirectoryView } from '@/src/components/SportsDirectoryView';
import { TheaterPlayer } from '@/src/components/TheaterPlayer';
import { TitleDetailModal } from '@/src/components/TitleDetailModal';
import { TopBar } from '@/src/components/TopBar';
import { TvView } from '@/src/components/TvView';
import {
  ANIME_CATALOG,
  HERO_SPOTLIGHT_ITEMS,
  MOVIES_CATALOG,
  SHOWS_CATALOG,
} from '@/src/data/catalog';
import { useLibrary } from '@/src/hooks/useLibrary';
import { fetchAppConfig } from '@/src/lib/api';
import { getKinoDesktop, type DesktopTvState } from '@/src/lib/desktop';
import type {
  ActivePlayback,
  CustomStream,
  MediaItem,
  NavSection,
  SportsDirectoryItem,
  WatchProgressEntry,
} from '@/src/types/media';

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>(() => {
    const hash = window.location.hash.replace('#', '').toLowerCase();
    if (
      hash === 'sports' ||
      hash === 'tv' ||
      hash === 'movies' ||
      hash === 'shows' ||
      hash === 'anime' ||
      hash === 'mylist'
    ) {
      return hash;
    }
    return 'home';
  });
  const [selectedItem, setSelectedItem] = useState<MediaItem | null>(null);
  const [playback, setPlayback] = useState<ActivePlayback | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [tmdbConfigured, setTmdbConfigured] = useState(false);
  const [desktopTvState, setDesktopTvState] = useState<DesktopTvState>({
    open: false,
    url: null,
    title: null,
  });
  const [activeBroadcast, setActiveBroadcast] = useState<{
    item: SportsDirectoryItem | null;
    customStream: CustomStream | null;
  } | null>(null);
  const [directoryItems, setDirectoryItems] = useState<SportsDirectoryItem[]>([]);

  const {
    watchlist,
    isInWatchlist,
    toggleWatchlist,
    continueWatching,
    upsertProgress,
    removeProgress,
    clearAllProgress,
    getEpisodeProgress,
    getLatestTitleProgress,
    preferences,
    updatePreferences,
  } = useLibrary();

  useEffect(() => {
    fetchAppConfig().then((cfg) => setTmdbConfigured(cfg.tmdbConfigured));
    const bridge = getKinoDesktop();
    if (!bridge) return;
    return bridge.onTvState((state) => setDesktopTvState(state));
  }, []);

  // Global Command/Ctrl+K or '/' shortcut to open Spotlight Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (playback || selectedItem || activeBroadcast) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (!isTyping && e.key === '/') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [playback, selectedItem, activeBroadcast]);

  const handleSelectSection = useCallback((section: NavSection) => {
    const bridge = getKinoDesktop();
    if (bridge && section !== 'tv') {
      bridge.closeTvView();
    }
    setActiveSection(section);
    window.history.replaceState(null, '', section === 'home' ? window.location.pathname : `#${section}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleDesktopTvAction = useCallback((action: 'back' | 'forward' | 'reload' | 'theater' | 'close') => {
    const bridge = getKinoDesktop();
    if (!bridge) return;
    if (action === 'back') bridge.goBack();
    if (action === 'forward') bridge.goForward();
    if (action === 'reload') bridge.reload();
    if (action === 'theater') bridge.toggleTheaterMode();
    if (action === 'close') bridge.closeTvView();
  }, []);

  const handlePlayDirectStream = useCallback((stream: CustomStream) => {
    try {
      const raw = window.localStorage.getItem('kino.custom.streams.v1');
      const parsed = raw ? JSON.parse(raw) : [];
      const existing = Array.isArray(parsed) ? (parsed as CustomStream[]) : [];
      const next = [stream, ...existing.filter((s) => s.url !== stream.url)].slice(0, 200);
      window.localStorage.setItem('kino.custom.streams.v1', JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
    setActiveBroadcast({ item: null, customStream: stream });
  }, []);

  const handlePlay = useCallback(
    (item: MediaItem, season?: number, episode?: number, startTime?: number) => {
      const latest = getLatestTitleProgress(item.kind, item.id);
      const resolvedSeason = season ?? (item.kind === 'tv' ? (latest?.season ?? 1) : 1);
      const resolvedEpisode = episode ?? (item.kind === 'movie' ? 1 : (latest?.episode ?? 1));
      const epProgress = getEpisodeProgress(item.kind, item.id, resolvedSeason, resolvedEpisode);
      const resolvedStart =
        startTime !== undefined
          ? startTime
          : preferences.resumeFromSaved && epProgress && !epProgress.completed
            ? epProgress.position
            : 0;

      setSelectedItem(null);
      setPlayback({
        item,
        season: resolvedSeason,
        episode: resolvedEpisode,
        startTime: resolvedStart,
      });
    },
    [getEpisodeProgress, getLatestTitleProgress, preferences.resumeFromSaved],
  );

  const handleResumeEntry = useCallback(
    (entry: WatchProgressEntry) => {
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
      setPlayback({
        item,
        season: entry.season,
        episode: entry.episode,
        startTime: entry.completed ? 0 : entry.position,
      });
    },
    [],
  );

  const handleChangeEpisode = useCallback((season: number, episode: number, startTime: number) => {
    setPlayback((prev) =>
      prev ? { ...prev, season, episode, startTime } : null,
    );
  }, []);

  return (
    <div className="min-h-screen bg-[#07080B] text-[#F5F6F8] flex flex-col">
      <TopBar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        onOpenSearch={() => {
          getKinoDesktop()?.closeTvView();
          setSearchOpen(true);
        }}
        solid={desktopTvState.open}
        desktopTvState={desktopTvState}
        onDesktopTvAction={handleDesktopTvAction}
      />

      <main className="flex-1">
        {activeSection === 'home' && (
          <div className="pb-20 space-y-12 md:space-y-16">
            <HeroSpotlight
              items={HERO_SPOTLIGHT_ITEMS}
              onPlay={handlePlay}
              onInspect={setSelectedItem}
              isInWatchlist={isInWatchlist}
              onToggleWatchlist={toggleWatchlist}
              getLatestProgress={getLatestTitleProgress}
            />

            <div className="space-y-12 md:space-y-14 -mt-4 relative z-10">
              <ContinueWatchingRow
                entries={continueWatching}
                onResume={handleResumeEntry}
                onRemove={removeProgress}
              />

              <ShelfRow
                title="Featured Premieres"
                items={HERO_SPOTLIGHT_ITEMS}
                variant="landscape"
                onSelect={setSelectedItem}
                onPlay={(item) => handlePlay(item)}
              />

              <ShelfRow
                title="Films"
                items={MOVIES_CATALOG}
                variant="poster"
                onSelect={setSelectedItem}
                onPlay={(item) => handlePlay(item)}
                onSeeAll={() => handleSelectSection('movies')}
              />

              <ShelfRow
                title="Series"
                items={SHOWS_CATALOG}
                variant="poster"
                onSelect={setSelectedItem}
                onPlay={(item) => handlePlay(item)}
                onSeeAll={() => handleSelectSection('shows')}
              />

              <ShelfRow
                title="Anime"
                items={ANIME_CATALOG}
                variant="poster"
                onSelect={setSelectedItem}
                onPlay={(item) => handlePlay(item)}
                onSeeAll={() => handleSelectSection('anime')}
              />
            </div>
          </div>
        )}

        {activeSection === 'movies' && (
          <CategoryGrid
            title="Movies"
            subtitle="Curated feature films ready for instant widescreen playback."
            items={MOVIES_CATALOG}
            onSelect={setSelectedItem}
            onPlay={(item) => handlePlay(item)}
          />
        )}

        {activeSection === 'shows' && (
          <CategoryGrid
            title="Shows"
            subtitle="Prestige series with synced season and episode tracking."
            items={SHOWS_CATALOG}
            onSelect={setSelectedItem}
            onPlay={(item) => handlePlay(item)}
          />
        )}

        {activeSection === 'anime' && (
          <CategoryGrid
            title="Anime"
            subtitle="Acclaimed anime series mapped directly by AniList ID."
            items={ANIME_CATALOG}
            onSelect={setSelectedItem}
            onPlay={(item) => handlePlay(item)}
          />
        )}

        {activeSection === 'sports' && (
          <SportsDirectoryView
            onWatchItem={(item, allItems) => {
              setDirectoryItems(allItems);
              setActiveBroadcast({ item, customStream: null });
            }}
            onWatchCustomStream={(stream, allItems) => {
              setDirectoryItems(allItems);
              setActiveBroadcast({ item: null, customStream: stream });
            }}
          />
        )}

        {activeSection === 'tv' && (
          <TvView
            onWatchCustomStream={(stream) => {
              setActiveBroadcast({ item: null, customStream: stream });
            }}
          />
        )}

        {activeSection === 'mylist' && (
          <MyListView
            watchlist={watchlist}
            continueWatching={continueWatching}
            preferences={preferences}
            onUpdatePreferences={updatePreferences}
            onSelect={setSelectedItem}
            onPlay={handlePlay}
            onToggleWatchlist={toggleWatchlist}
            onRemoveProgress={removeProgress}
            onClearAllProgress={clearAllProgress}
          />
        )}
      </main>

      <footer className="border-t border-white/[0.06] py-8 px-5 md:px-10">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#707887]">
          <div className="flex items-center gap-2">
            <span className="font-display font-semibold text-[#F5F6F8]">Kino</span>
            <span aria-hidden="true">·</span>
            <span>Powered by Anthra Player</span>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hover:text-[#F5F6F8] transition-colors cursor-pointer"
            >
              Open by ID
            </button>
            <button
              type="button"
              onClick={() => handleSelectSection('mylist')}
              className="hover:text-[#F5F6F8] transition-colors cursor-pointer"
            >
              Playback Preferences
            </button>
            <a
              href="https://anthra.to/#docs"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#F5F6F8] transition-colors"
            >
              Anthra Docs
            </a>
          </div>
        </div>
      </footer>

      <TitleDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        onPlay={handlePlay}
        isInWatchlist={selectedItem ? isInWatchlist(selectedItem.kind, selectedItem.id) : false}
        onToggleWatchlist={toggleWatchlist}
        latestProgress={selectedItem ? getLatestTitleProgress(selectedItem.kind, selectedItem.id) : null}
        getEpisodeProgress={getEpisodeProgress}
      />

      <SearchOverlay
        open={searchOpen}
        tmdbConfigured={tmdbConfigured}
        onClose={() => setSearchOpen(false)}
        onSelect={setSelectedItem}
        onPlay={handlePlay}
      />

      {playback && (
        <TheaterPlayer
          playback={playback}
          preferences={preferences}
          onUpdatePreferences={updatePreferences}
          onClose={() => setPlayback(null)}
          onChangeEpisode={handleChangeEpisode}
          onProgress={upsertProgress}
          getEpisodeProgress={getEpisodeProgress}
          isInWatchlist={isInWatchlist(playback.item.kind, playback.item.id)}
          onToggleWatchlist={toggleWatchlist}
        />
      )}

      {activeBroadcast && (
        <SportsDirectoryPlayer
          item={activeBroadcast.item}
          customStream={activeBroadcast.customStream}
          allItems={directoryItems}
          onSwitchItem={(item) => setActiveBroadcast({ item, customStream: null })}
          onPlayDirectStream={handlePlayDirectStream}
          onClose={() => setActiveBroadcast(null)}
        />
      )}
    </div>
  );
}
