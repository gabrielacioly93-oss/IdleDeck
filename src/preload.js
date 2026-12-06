const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('idledeck', {
  checkUpdates: () => ipcRenderer.invoke('updates:check'),
  installUpdate: () => ipcRenderer.invoke('updates:install'),
  openExternal: url => ipcRenderer.invoke('open:external', url),
  setFocusMode: enabled => ipcRenderer.invoke('window:focus-mode', enabled),
  notify: notice => ipcRenderer.invoke('notification:show', notice),
  onUpdateStatus: callback => ipcRenderer.on('updates:status', (_event, data) => callback(data)),
  onPerformanceMetrics: callback => ipcRenderer.on('performance:metrics', (_event, data) => callback(data))
});
