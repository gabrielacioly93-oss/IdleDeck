const { app, BrowserWindow, ipcMain, shell, Notification } = require('electron');
const path = require('node:path');
const os = require('node:os');
const { autoUpdater } = require('electron-updater');
let mainWindow;
let metricsTimer;
let focusRestore = null;

autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;
function sendUpdateStatus(status, details = {}) {
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send('updates:status', { status, ...details });
  }
}
autoUpdater.on('checking-for-update', () => sendUpdateStatus('checking'));
autoUpdater.on('update-available', info => sendUpdateStatus('available', { version: info.version }));
autoUpdater.on('update-not-available', info => sendUpdateStatus('current', { version: info.version }));
autoUpdater.on('download-progress', progress => sendUpdateStatus('downloading', { percent: Math.round(progress.percent) }));
autoUpdater.on('update-downloaded', info => {
  sendUpdateStatus('downloaded', { version: info.version });
  setTimeout(() => autoUpdater.quitAndInstall(false, true), 2500);
});
autoUpdater.on('error', error => sendUpdateStatus('error', { message: error?.message || String(error) }));

ipcMain.handle('updates:check', async () => {
  if (!app.isPackaged) return { status: 'unconfigured' };
  try {
    await autoUpdater.checkForUpdates();
    return { status: 'checking' };
  } catch (error) {
    sendUpdateStatus('error', { message: error?.message || String(error) });
    return { status: 'error', message: error?.message || String(error) };
  }
});
ipcMain.handle('updates:install', () => { autoUpdater.quitAndInstall(); return { status: 'installing' }; });
ipcMain.handle('open:external', async (_event, url) => {
  try { const parsed = new URL(url); if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('URL não permitida'); await shell.openExternal(parsed.href); return { ok: true }; }
  catch (error) { return { ok: false, message: error.message }; }
});
ipcMain.handle('window:focus-mode', (event, enabled) => {
  const window = BrowserWindow.fromWebContents(event.sender);
  if (!window || window.isDestroyed()) return { ok: false };
  if (enabled) {
    if (!focusRestore) focusRestore = { bounds: window.getBounds(), maximized: window.isMaximized(), fullscreen: window.isFullScreen() };
    if (window.isFullScreen()) window.setFullScreen(false);
    window.setMinimumSize(700, 500);
    window.setSize(840, 660);
    window.center();
  } else if (focusRestore) {
    const previous = focusRestore; focusRestore = null;
    window.setMinimumSize(920, 650);
    window.unmaximize(); window.setFullScreen(false); window.setBounds(previous.bounds);
    if (previous.maximized) window.maximize();
    if (previous.fullscreen) window.setFullScreen(true);
  }
  return { ok: true };
});
ipcMain.handle('notification:show', (event, notice) => {
  if (!Notification.isSupported()) return { ok: false };
  const title = String(notice?.title || 'IdleDeck').slice(0, 100);
  const body = String(notice?.body || '').slice(0, 240);
  new Notification({ title, body }).show();
  return { ok: true };
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1480, height: 930, minWidth: 920, minHeight: 650,
    backgroundColor: '#0c121a', title: 'IdleDeck',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, webviewTag: true
    }
  });
  mainWindow.loadFile(path.join(__dirname, 'index.html'));
}
function sendPerformanceMetrics() {
  const processes = app.getAppMetrics();
  const memoryKb = processes.reduce((total, metric) => total + (metric.memory?.workingSetSize || 0), 0);
  const cpuPercent = processes.reduce((total, metric) => total + (metric.cpu?.percentCPUUsage || 0), 0) / Math.max(1, os.cpus().length);
  const data = { memoryMb: Math.round(memoryKb / 1024), cpuPercent: Math.round(cpuPercent * 10) / 10 };
  for (const window of BrowserWindow.getAllWindows()) {
    if (!window.isDestroyed()) window.webContents.send('performance:metrics', data);
  }
}

app.whenReady().then(() => {
  createWindow();
  sendPerformanceMetrics();
  metricsTimer = setInterval(sendPerformanceMetrics, 5000);
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('before-quit', () => clearInterval(metricsTimer));
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
