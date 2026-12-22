const { app, BrowserWindow, WebContentsView, ipcMain, session } = require('electron');
const path = require('path');

const KINO_URL = process.env.KINO_APP_URL || 'http://localhost:3000';
const TOP_BAR_HEIGHT = 64;
const TV_PARTITION = 'persist:kino-tv';

const ALLOWED_EMBED_HOSTS = new Set([
  'www.vtmgo.be',
  'vtmgo.be',
  'login.vtmgo.be',
  'www.vrt.be',
  'vrt.be',
  'login.vrt.be',
  'www.hln.be',
  'hln.be',
  'offside.st',
  'www.freef1.online',
  'freef1.online',
  'tim-streams.com',
]);

function isAllowedHost(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_EMBED_HOSTS.has(host)) return true;
    return (
      host.endsWith('.vtmgo.be') ||
      host.endsWith('.vrt.be') ||
      host.endsWith('.dpgmedia.be') ||
      host.endsWith('.dpgmedia.nl') ||
      host.endsWith('.hln.be')
    );
  } catch {
    return false;
  }
}

let mainWindow = null;
let tvView = null;

function layoutTvView() {
  if (!mainWindow || !tvView) return;
  const { width, height } = mainWindow.getContentBounds();
  tvView.setBounds({
    x: 0,
    y: TOP_BAR_HEIGHT,
    width: Math.max(0, width),
    height: Math.max(0, height - TOP_BAR_HEIGHT),
  });
}

function closeTvView() {
  if (!mainWindow || !tvView) return;
  try {
    mainWindow.contentView.removeChildView(tvView);
    if (!tvView.webContents.isDestroyed()) {
      tvView.webContents.close();
    }
  } catch {
    // View may already be closed
  }
  tvView = null;
  if (!mainWindow.isDestroyed()) {
    mainWindow.webContents.send('kino:tv-state', { open: false, url: null, title: null });
  }
}

function emitTvState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (!tvView || tvView.webContents.isDestroyed()) {
    mainWindow.webContents.send('kino:tv-state', { open: false, url: null, title: null });
    return;
  }
  mainWindow.webContents.send('kino:tv-state', {
    open: true,
    url: tvView.webContents.getURL(),
    title: tvView.webContents.getTitle(),
    canGoBack: tvView.webContents.navigationHistory.canGoBack(),
    canGoForward: tvView.webContents.navigationHistory.canGoForward(),
  });
}

function openTvView(targetUrl) {
  if (!mainWindow || !isAllowedHost(targetUrl)) {
    return { ok: false, error: 'URL host is not allowed in Kino Desktop.' };
  }

  if (!tvView) {
    const tvSession = session.fromPartition(TV_PARTITION, { cache: true });
    // Permit DRM media playback prompts cleanly for VTM GO / VRT MAX
    tvSession.setPermissionRequestHandler((_wc, permission, callback) => {
      const allowed = permission === 'mediaKeySystem' || permission === 'fullscreen' || permission === 'media';
      callback(allowed);
    });

    tvView = new WebContentsView({
      webPreferences: {
        session: tvSession,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    // Block untrusted popup spam inside the embedded TV view
    tvView.webContents.setWindowOpenHandler(({ url }) => {
      if (isAllowedHost(url)) {
        tvView.webContents.loadURL(url);
      }
      return { action: 'deny' };
    });

    tvView.webContents.on('did-navigate', emitTvState);
    tvView.webContents.on('did-navigate-in-page', emitTvState);
    tvView.webContents.on('page-title-updated', emitTvState);

    mainWindow.contentView.addChildView(tvView);
  }

  layoutTvView();
  tvView.webContents.loadURL(targetUrl);
  emitTvState();
  return { ok: true };
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#07080B',
    title: 'Kino',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.on('resize', layoutTvView);
  mainWindow.on('closed', () => {
    tvView = null;
    mainWindow = null;
  });

  mainWindow.loadURL(KINO_URL);
}

ipcMain.handle('kino:open-tv', (_event, url) => openTvView(String(url || '')));
ipcMain.handle('kino:close-tv', () => {
  closeTvView();
  return { ok: true };
});
ipcMain.handle('kino:tv-back', () => {
  if (tvView?.webContents.navigationHistory.canGoBack()) {
    tvView.webContents.navigationHistory.goBack();
  }
  return { ok: true };
});
ipcMain.handle('kino:tv-forward', () => {
  if (tvView?.webContents.navigationHistory.canGoForward()) {
    tvView.webContents.navigationHistory.goForward();
  }
  return { ok: true };
});
ipcMain.handle('kino:tv-reload', () => {
  if (tvView && !tvView.webContents.isDestroyed()) {
    tvView.webContents.reload();
  }
  return { ok: true };
});

app.whenReady().then(() => {
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
