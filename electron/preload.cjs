const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('NetCadAPI', {
  getEnv: () => ipcRenderer.invoke('app:getEnv'),
  openFile: (filters) => ipcRenderer.invoke('dialog:openFile', filters),
  saveFile: (opts) => ipcRenderer.invoke('dialog:saveFile', opts),
  plotPdf: (opts) => ipcRenderer.invoke('dialog:plotPdf', opts),
  writeDirect: (opts) => ipcRenderer.invoke('file:writeDirect', opts),
  exportMultiPdf: (opts) => ipcRenderer.invoke('file:exportMultiPdf', opts),
  openExternal: (url) => ipcRenderer.invoke('app:openExternal', url),
  installUpdate: (opts) => ipcRenderer.invoke('app:installUpdate', opts),
  onUpdateProgress: (cb) => {
    ipcRenderer.removeAllListeners('update:progress');
    ipcRenderer.on('update:progress', (_ev, data) => cb(data));
  }
});
