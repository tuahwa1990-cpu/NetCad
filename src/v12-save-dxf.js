export function applyAutoCadSave(api) {
  Object.assign(api.ALIASES, {
    SAVE: 'SAVEAS',
    SAVEAS: 'SAVEAS',
    QSA: 'SAVEAS'
  });

  const saveAsDxf = async () => {
    const t = api.curTab();
    const dxfStr = api.exportDXF(t);
    const baseName = (t.name || 'Drawing1').replace(/\.(ncad|dxf|json)$/i, '');
    const defaultName = `${baseName}.dxf`;

    if (window.NetCadAPI?.saveFile) {
      const res = await window.NetCadAPI.saveFile({
        defaultName,
        content: dxfStr,
        filters: [
          { name: 'AutoCAD DXF Drawing (*.dxf)', extensions: ['dxf'] },
          { name: 'All Files (*.*)', extensions: ['*'] }
        ]
      });
      if (res) {
        t.name = res.name;
        api.syncUI();
        api.logCmd(`💾 Disimpan (AutoCAD DXF): ${res.filePath}`);
      }
    } else if (typeof api.downloadBrowserFile === 'function') {
      api.downloadBrowserFile(dxfStr, defaultName, 'application/dxf');
      t.name = defaultName;
      api.syncUI();
      api.logCmd(`💾 Dimuat turun sebagai ${defaultName}`);
    }
  };

  const btnSave = document.getElementById('btn-save');
  if (btnSave) {
    btnSave.title = 'Simpan Fail AutoCAD .DXF (Ctrl+S / SAVE)';
    if (!btnSave.onclick) btnSave.onclick = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      saveAsDxf();
    };
  }

  return {
    saveAsDxf,
    startCommand: (name) => {
      if (name === 'SAVEAS') {
        saveAsDxf();
        return true;
      }
      return false;
    }
  };
}
