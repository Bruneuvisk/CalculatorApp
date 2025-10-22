// main.js
// Processo principal do Electron: cria a janela e responde a pedidos de resize do renderer.

const { app, BrowserWindow, nativeTheme, ipcMain } = require('electron');
const path = require('path');

let mainWindow;

// tamanhos padrão (você pode ajustar)
const SIZE_STANDARD = { width: 360, height: 580 };
const SIZE_SCIENTIFIC = { width: 580, height: 580 };

function createWindow() {
  mainWindow = new BrowserWindow({
    ...SIZE_STANDARD,
    resizable: false,          // usuário não redimensiona manualmente
    title: 'Calculadora',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile('index.html');

  // mainWindow.webContents.openDevTools(); // debug

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Recebe pedidos do renderer para redimensionar a janela
ipcMain.on('resize-window', (_event, size) => {
  if (!mainWindow) return;
  const { width, height } = size || {};
  if (
    typeof width === 'number' &&
    typeof height === 'number' &&
    width > 200 &&
    height > 200
  ) {
    // setSize funciona mesmo com resizable:false (o usuário só não pode arrastar)
    mainWindow.setSize(Math.round(width), Math.round(height));
    // opcional: centralizar na tela depois do resize
    try { mainWindow.center(); } catch {}
  }
});

app.whenReady().then(() => {
  try { nativeTheme.themeSource = 'light'; } catch {}
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
