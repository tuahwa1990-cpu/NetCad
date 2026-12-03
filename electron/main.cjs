const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

let mainWin = null;

function createWindow() {
  mainWin = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'NetCad Pro — Smart Traffic & Engineering CAD',
    backgroundColor: '#16191f',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWin.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWin.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('dialog:openFile', async (_ev, filters) => {
  const res = await dialog.showOpenDialog(mainWin, {
    properties: ['openFile'],
    filters: filters || [
      { name: 'CAD & DXF Files', extensions: ['ncad', 'dxf'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });
  if (res.canceled || !res.filePaths.length) return null;
  const filePath = res.filePaths[0];
  const ext = path.extname(filePath).toLowerCase();
  const isImage = ['.png', '.jpg', '.jpeg', '.webp', '.bmp'].includes(ext);
  const content = isImage
    ? `data:image/${ext.replace('.', '') === 'jpg' ? 'jpeg' : ext.replace('.', '')};base64,${fs.readFileSync(filePath).toString('base64')}`
    : fs.readFileSync(filePath, 'utf8');
  return { filePath, name: path.basename(filePath), ext, content };
});

ipcMain.handle('dialog:saveFile', async (_ev, { defaultName, content, filters }) => {
  const res = await dialog.showSaveDialog(mainWin, {
    defaultPath: defaultName,
    filters: filters || [{ name: 'All Files', extensions: ['*'] }]
  });
  if (res.canceled || !res.filePath) return null;
  fs.writeFileSync(res.filePath, content, 'utf8');
  return { filePath: res.filePath, name: path.basename(res.filePath) };
});

ipcMain.handle('dialog:plotPdf', async (_ev, { html, pageSize, defaultName }) => {
  const res = await dialog.showSaveDialog(mainWin, {
    defaultPath: defaultName || 'NetCad-Drawing.pdf',
    filters: [{ name: 'PDF Document', extensions: ['pdf'] }]
  });
  if (res.canceled || !res.filePath) return null;

  const tmpHtml = path.join(os.tmpdir(), `netcad_plot_${Date.now()}.html`);
  fs.writeFileSync(tmpHtml, html, 'utf8');

  const printWin = new BrowserWindow({
    show: false,
    width: 1400,
    height: 1000,
    webPreferences: { contextIsolation: true, nodeIntegration: false }
  });

  try {
    await printWin.loadFile(tmpHtml);
    const pdfBuf = await printWin.webContents.printToPDF({
      landscape: true,
      pageSize: pageSize || 'A3',
      printBackground: true,
      margins: { top: 0.2, bottom: 0.2, left: 0.2, right: 0.2 }
    });
    fs.writeFileSync(res.filePath, pdfBuf);
    return { filePath: res.filePath, name: path.basename(res.filePath) };
  } finally {
    printWin.close();
    try { fs.unlinkSync(tmpHtml); } catch (_) {}
  }
});

ipcMain.handle('app:openExternal', async (_ev, url) => {
  await shell.openExternal(url);
});
