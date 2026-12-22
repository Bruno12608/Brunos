export interface DesktopTvState {
  open: boolean;
  url: string | null;
  title: string | null;
  canGoBack?: boolean;
  canGoForward?: boolean;
}

export interface KinoDesktopBridge {
  isDesktop: boolean;
  openTvView: (url: string) => Promise<{ ok: boolean; error?: string }>;
  closeTvView: () => Promise<{ ok: boolean }>;
  goBack: () => Promise<{ ok: boolean }>;
  goForward: () => Promise<{ ok: boolean }>;
  reload: () => Promise<{ ok: boolean }>;
  onTvState: (callback: (state: DesktopTvState) => void) => () => void;
}

declare global {
  interface Window {
    kinoDesktop?: KinoDesktopBridge;
  }
}

export function getKinoDesktop(): KinoDesktopBridge | null {
  if (typeof window === 'undefined') return null;
  return window.kinoDesktop?.isDesktop ? window.kinoDesktop : null;
}

export function isKinoDesktop(): boolean {
  return getKinoDesktop() !== null;
}
