const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('NetCadAPI', {
  openFile: (filters) => ipcRenderer.invoke('dialog:openFile', filters),
  saveFile: (opts) => ipcRenderer.invoke('dialog:saveFile', opts),
  plotPdf: (opts) => ipcRenderer.invoke('dialog:plotPdf', opts),
  openExternal: (url) => ipcRenderer.invoke('app:openExternal', url)
});
