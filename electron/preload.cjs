const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kinoDesktop', {
  isDesktop: true,
  openTvView: (url) => ipcRenderer.invoke('kino:open-tv', url),
  closeTvView: () => ipcRenderer.invoke('kino:close-tv'),
  goBack: () => ipcRenderer.invoke('kino:tv-back'),
  goForward: () => ipcRenderer.invoke('kino:tv-forward'),
  reload: () => ipcRenderer.invoke('kino:tv-reload'),
  onTvState: (callback) => {
    const handler = (_event, state) => callback(state);
    ipcRenderer.on('kino:tv-state', handler);
    return () => ipcRenderer.removeListener('kino:tv-state', handler);
  },
});
