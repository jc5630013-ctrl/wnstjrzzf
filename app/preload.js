/* 게임이 쓸 수 있는 것은 끝내기 하나뿐이다 */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { quit: () => ipcRenderer.send('quit') });
