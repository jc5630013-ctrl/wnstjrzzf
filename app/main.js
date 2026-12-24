/* 컴퓨터용 창. 게임은 www에 복사해 둔 mini-rts를 그대로 띄운다 */
const { app, BrowserWindow, Menu, ipcMain } = require('electron'), fs = require('fs'), path = require('path');

const memo = () => path.join(app.getPath('userData'), 'window.json');
const recall = () => { try { return JSON.parse(fs.readFileSync(memo(), 'utf8')); } catch (_) { return { full: true }; } };

/* 두 번 켜면 새 창 대신 켜져 있던 창을 보여 준다. 저장이 서로 덮어쓰지 않게 하려는 것이다 */
if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({ width: 1280, height: 720, minWidth: 900, minHeight: 540, backgroundColor: '#231c17', show: false, fullscreen: recall().full, webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, spellcheck: false } });
  const remember = () => { try { fs.writeFileSync(memo(), JSON.stringify({ full: win.isFullScreen() })); } catch (_) { /* 못 적으면 다음에도 전체 화면으로 뜬다 */ } };
  win.once('ready-to-show', () => win.show());
  win.on('enter-full-screen', remember); win.on('leave-full-screen', remember);
  /* F11이나 Alt+Enter로 전체 화면을 켜고 끈다 */
  win.webContents.on('before-input-event', (e, k) => {
    if (k.type === 'keyDown' && !k.isAutoRepeat && (k.key === 'F11' || (k.alt && k.key === 'Enter'))) { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); }
  });
  /* 게임 밖으로 나가는 길은 막는다 */
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  app.on('second-instance', () => { if (win.isMinimized()) win.restore(); win.focus(); });
  ipcMain.on('quit', () => app.quit());
  win.loadFile(path.join(__dirname, 'www', 'index.html'));
});
app.on('window-all-closed', () => app.quit());
