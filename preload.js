// preload.js
// Bridge seguro: expõe funções controladas ao renderer.

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('appInfo', {
  name: 'Calculadora',
  version: '1.0.0',
});

// expõe um helper de resize
contextBridge.exposeInMainWorld('controls', {
  resizeWindow: (width, height) => {
    ipcRenderer.send('resize-window', { width, height });
  },
});
