const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const https = require('node:https');
const http = require('node:http');

let mainWin = null;
let isUpdating = false;

function createWindow() {
  mainWin = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1080,
    minHeight: 700,
    title: 'NetCad Pro — Smart Traffic & Engineering CAD',
    backgroundColor: '#13161c',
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

ipcMain.handle('app:getEnv', () => ({
  version: app.getVersion(),
  isPortable: !!process.env.PORTABLE_EXECUTABLE_FILE,
  portablePath: process.env.PORTABLE_EXECUTABLE_FILE || '',
  execPath: process.execPath
}));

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

ipcMain.handle('file:writeDirect', async (_ev, { filePath, content }) => {
  fs.writeFileSync(filePath, content, 'utf8');
  return { filePath, name: path.basename(filePath) };
});

ipcMain.handle('file:exportMultiPdf', async (_ev, { defaultName, pages, paper }) => {
  const { canceled, filePath } = await dialog.showSaveDialog({
    defaultPath: defaultName || 'NetCad_Plot.pdf',
    filters: [{ name: 'PDF Document (*.pdf)', extensions: ['pdf'] }]
  });
  if (canceled || !filePath) return null;
  const tmpHtml = path.join(os.tmpdir(), 'netcad_plot_' + Date.now() + '.html');
  const sizeCss = paper === 'A4' ? 'A4 landscape' : paper === 'A1' ? 'A1 landscape' : 'A3 landscape';
  const html = '<!doctype html><html><head><style>@page{size:' + sizeCss + ';margin:0}body{margin:0;background:#fff}img{display:block;width:100vw;height:100vh;object-fit:contain;page-break-after:always}img:last-child{page-break-after:auto}</style></head><body>' +
    pages.map(p => '<img src="' + p + '"/>').join('') + '</body></html>';
  fs.writeFileSync(tmpHtml, html, 'utf8');
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
  try {
    await win.loadFile(tmpHtml);
    const pdfBuf = await win.webContents.printToPDF({
      pageSize: paper === 'A4' ? 'A4' : paper === 'A3' ? 'A3' : { width: 33.11, height: 23.39 },
      landscape: paper !== 'A1',
      printBackground: true,
      margins: { top: 0, bottom: 0, left: 0, right: 0 }
    });
    fs.writeFileSync(filePath, pdfBuf);
    return { filePath, name: path.basename(filePath) };
  } finally {
    win.destroy();
    try { fs.unlinkSync(tmpHtml); } catch (_) {}
  }
});

ipcMain.handle('app:openExternal', async (_ev, url) => {
  await shell.openExternal(url);
});

function emitUpdateProgress(pct, msg) {
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('update:progress', { pct, msg });
  }
}

function downloadFileWithRedirects(targetUrl, destPath, redirectsLeft = 8) {
  return new Promise((resolve, reject) => {
    const client = targetUrl.startsWith('https') ? https : http;
    const req = client.get(targetUrl, { headers: { 'User-Agent': 'NetCad-Windows-Updater' } }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        if (redirectsLeft <= 0) return reject(new Error('Terlalu banyak redirect.'));
        const nextUrl = new URL(res.headers.location, targetUrl).toString();
        return resolve(downloadFileWithRedirects(nextUrl, destPath, redirectsLeft - 1));
      }
      if (res.statusCode >= 400) {
        res.resume();
        return reject(new Error(`Ralat pelayan HTTP ${res.statusCode}`));
      }

      const total = parseInt(res.headers['content-length'] || '0', 10);
      let downloaded = 0;
      let lastPct = 0;
      const file = fs.createWriteStream(destPath);

      res.on('data', (chunk) => {
        downloaded += chunk.length;
        if (total > 0) {
          const pct = Math.min(99, Math.floor((downloaded * 100) / total));
          if (pct > lastPct) {
            lastPct = pct;
            const mbDone = (downloaded / 1048576).toFixed(1);
            const mbTotal = (total / 1048576).toFixed(1);
            emitUpdateProgress(pct, `Memuat turun kemaskini... ${pct}% (${mbDone} / ${mbTotal} MB)`);
          }
        }
      });

      res.pipe(file);
      file.on('finish', () => {
        file.close(() => resolve(destPath));
      });
      file.on('error', (err) => {
        try { fs.unlinkSync(destPath); } catch (_) {}
        reject(err);
      });
    });
    req.on('error', reject);
  });
}

ipcMain.handle('app:installUpdate', async (_ev, { url, assetName }) => {
  if (isUpdating) return { ok: false, error: 'Muat turun sedang berjalan.' };
  isUpdating = true;
  try {
    emitUpdateProgress(1, 'Menyambung ke GitHub Releases...');
    const safeName = (assetName || 'NetCad-Update.exe').replace(/[^a-zA-Z0-9._-]/g, '_');
    const stagePath = path.join(os.tmpdir(), `netcad_upd_${Date.now()}_${safeName}`);
    await downloadFileWithRedirects(url, stagePath);

    const portableTarget = process.env.PORTABLE_EXECUTABLE_FILE;
    if (portableTarget && safeName.toLowerCase().includes('portable')) {
      emitUpdateProgress(100, 'Muat turun selesai! Menggantikan fail Portable & membuka semula NetCad...');
      const batPath = path.join(os.tmpdir(), `netcad_swap_${Date.now()}.cmd`);
      const batScript = [
        '@echo off',
        'ping 127.0.0.1 -n 3 > nul',
        `copy /Y "${stagePath}" "${portableTarget}" > nul`,
        `del /F /Q "${stagePath}" > nul 2>&1`,
        `start "" "${portableTarget}"`,
        'del "%~f0"'
      ].join('\r\n');
      fs.writeFileSync(batPath, batScript, 'utf8');
      setTimeout(() => {
        spawn('cmd.exe', ['/c', batPath], { detached: true, windowsHide: true, stdio: 'ignore' }).unref();
        app.quit();
      }, 700);
    } else {
      emitUpdateProgress(100, 'Muat turun selesai! Melancarkan pemasang NetCad...');
      setTimeout(() => {
        spawn(stagePath, [], { detached: true, stdio: 'ignore' }).unref();
        app.quit();
      }, 700);
    }
    return { ok: true };
  } catch (err) {
    emitUpdateProgress(-1, `Gagal kemaskini: ${err.message}`);
    return { ok: false, error: err.message };
  } finally {
    isUpdating = false;
  }
});
