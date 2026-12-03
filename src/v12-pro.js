import './v12-pro.css';

const PRICE_KEY = 'netcad_boq_prices_v12';
const DEFAULT_RATES = {
  'TL-CANTILEVER': 18500, 'TL-PRIMARY': 4800, 'TL-CONTROLLER': 42000,
  'TL-FEEDER': 9500, 'TL-LOOP': 2200, 'TL-AI-CAM': 12500, 'TL-PED': 3200,
  'TL-MANHOLE': 1800, 'ARROW-S': 250, 'ARROW-L': 250, 'ARROW-R': 250,
  'TL-CABLE-PWR': 48, 'TL-CABLE-FO': 22, 'TL-DUCT': 65
};

const CMD_LIST = [
  ['L', 'LINE', 'Garisan (Line)'], ['PL', 'PLINE', 'Polyline / Laluan Kabel'],
  ['C', 'CIRCLE', 'Bulatan'], ['A', 'ARC', 'Lengkok 3-Titik'], ['REC', 'RECT', 'Segi Empat'],
  ['H', 'HATCH', 'Kawasan Isian'], ['T', 'TEXT', 'Label Teks'],
  ['DLI', 'DIMLINEAR', 'Dimensi Linear'], ['DAL', 'DIMALIGNED', 'Dimensi Aligned'],
  ['M', 'MOVE', 'Alih Objek'], ['CO', 'COPY', 'Salin Objek'], ['RO', 'ROTATE', 'Putar Objek'],
  ['MI', 'MIRROR', 'Cermin Objek'], ['SC', 'SCALE', 'Skala'], ['O', 'OFFSET', 'Offset Lorong/Kabel'],
  ['TR', 'TRIM', 'Potong Garisan'], ['EX', 'EXTEND', 'Panjang Garisan ke Sempadan'],
  ['F', 'FILLET', 'Lengkung Bucu'], ['CH', 'CHAMFER', 'Potong Bucu Serong'],
  ['AR', 'ARRAY', 'Array Baris/Lajur'], ['X', 'EXPLODE', 'Pecah Blok/Polyline'],
  ['E', 'ERASE', 'Padam'], ['DI', 'DIST', 'Ukur Jarak'], ['AA', 'AREA', 'Ukur Luas'],
  ['ZE', 'ZE', 'Zoom Extents'], ['LA', 'LA', 'Panel Layers'],
  ['BOQ', 'BOQ', 'Auto-BOQ Pro (RM & Slack)'], ['LEGEND', 'LEGEND', 'Jana Petunjuk Simbol 1-Klik'],
  ['SLD', 'SLD', 'Jana Single Line Diagram Automatik'], ['PHASE', 'PHASE', 'Jadual Fasa Trafik JKR'],
  ['PLOT', 'PLOT', 'Cetak PDF']
];

export function initNetCadV12(api) {
  let rates;
  try { rates = { ...DEFAULT_RATES, ...JSON.parse(localStorage.getItem(PRICE_KEY) || '{}') }; }
  catch { rates = { ...DEFAULT_RATES }; }
  const saveRates = () => { try { localStorage.setItem(PRICE_KEY, JSON.stringify(rates)); } catch (_) {} };

  // Daftar alias arahan baharu
  Object.assign(api.ALIASES, {
    EX: 'EXTEND', EXTEND: 'EXTEND',
    CH: 'CHAMFER', CHAMFER: 'CHAMFER',
    LEGEND: 'LEGEND', SLD: 'SLD'
  });

  // 1. Butang Sorok Panel Kiri (Ctrl+1)
  const sidePanel = document.getElementById('side-panel');
  const tabsBar = document.querySelector('.dwg-tabs-bar');
  const togSideBtn = document.createElement('button');
  togSideBtn.className = 'side-toggle-btn';
  togSideBtn.title = 'Sorok / Papar Panel Kiri (Ctrl+1)';
  togSideBtn.textContent = '◀';
  const toggleSide = () => {
    const col = sidePanel.classList.toggle('collapsed');
    togSideBtn.textContent = col ? '▶' : '◀';
    setTimeout(api.resizeCanvas, 170);
  };
  togSideBtn.addEventListener('click', toggleSide);
  tabsBar.prepend(togSideBtn);

  // 2. Suntik butang EX, CH pada Tab Home & Legend, Auto-SLD pada Tab Traffic
  const homeMod = document.querySelector('#pane-home .rgroup:nth-child(2) .rgroup-btns');
  if (homeMod) {
    const st = document.createElement('div');
    st.className = 'rstack';
    st.innerHTML = `<button class="rbtn" data-v12="EXTEND" title="Extend (EX)">⇥ Ext <small>EX</small></button>
      <button class="rbtn" data-v12="CHAMFER" title="Chamfer (CH)">◿ Chm <small>CH</small></button>`;
    homeMod.insertBefore(st, homeMod.lastElementChild);
  }
  const trafGrp = document.querySelector('#pane-traffic .rgroup:nth-child(2) .rgroup-btns');
  if (trafGrp) {
    const st = document.createElement('div');
    st.className = 'rstack';
    st.innerHTML = `<button class="rbtn" data-v12="LEGEND" title="Jana Petunjuk Rasmi">📋 Legend</button>
      <button class="rbtn" data-v12="SLD" title="Jana Single Line Diagram Automatik">⚡ Auto-SLD</button>`;
    trafGrp.appendChild(st);
  }
  document.querySelectorAll('[data-v12]').forEach(b => b.addEventListener('click', () => api.startCommand(b.dataset.v12)));

  // 3. Suntik pemilih Slack % dalam Panel BOQ Pro
  const boqBar = document.querySelector('#side-boq .side-toolbar');
  const slackSel = document.createElement('select');
  slackSel.className = 'slack-sel';
  slackSel.title = 'Elaun Slack / Wastage Kabel';
  slackSel.innerHTML = '<option value="0">Slack 0%</option><option value="5">+5%</option><option value="10" selected>+10%</option><option value="15">+15%</option><option value="20">+20%</option>';
  if (boqBar) boqBar.insertBefore(slackSel, boqBar.lastElementChild);
  const boqTabBtn = document.querySelector('.stab[data-side="boq"]');
  if (boqTabBtn) boqTabBtn.textContent = 'BOQ Pro';

  // 4. Auto-Complete Command Line
  const cmdCont = document.querySelector('.cmd-container');
  const acBox = document.createElement('div');
  acBox.className = 'cmd-ac hidden';
  cmdCont.prepend(acBox);
  let acMatches = [];

  const updateAC = () => {
    const q = api.cmdInput.value.trim().toUpperCase();
    if (!q || api.getCmd().name) { acBox.classList.add('hidden'); acMatches = []; return; }
    acMatches = CMD_LIST.filter(([s, f]) => s.startsWith(q) || f.startsWith(q)).slice(0, 7);
    if (!acMatches.length) { acBox.classList.add('hidden'); return; }
    acBox.innerHTML = '';
    acMatches.forEach(([s, f, desc], i) => {
      const row = document.createElement('div');
      row.className = 'ac-item' + (i === 0 ? ' first' : '');
      row.innerHTML = `<span><strong>${f}</strong> (${s})</span><small>${desc}</small>`;
      row.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        api.cmdInput.value = '';
        acBox.classList.add('hidden');
        api.startCommand(f);
      });
      acBox.appendChild(row);
    });
    acBox.classList.remove('hidden');
  };
  api.cmdInput.addEventListener('input', updateAC);

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === '1') { e.preventDefault(); toggleSide(); return; }
    if (e.ctrlKey && e.key.toLowerCase() === 'a' && document.activeElement !== api.cmdInput) {
      e.preventDefault(); selectAll(); return;
    }
    if (e.key === 'Tab' && acMatches.length && document.activeElement === api.cmdInput) {
      e.preventDefault(); api.cmdInput.value = acMatches[0][1]; updateAC(); return;
    }
    if (e.key === 'Escape' || e.key === 'Enter') { acBox.classList.add('hidden'); hideCtx(); }
  });

  // 5. Menu Klik Kanan Gaya AutoCAD
  const ctxMenu = document.createElement('div');
  ctxMenu.className = 'ctx-menu hidden';
  document.body.appendChild(ctxMenu);
  const hideCtx = () => ctxMenu.classList.add('hidden');
  window.addEventListener('mousedown', (e) => { if (!ctxMenu.contains(e.target)) hideCtx(); });

  const selectAll = () => {
    const t = api.curTab();
    for (const e of t.entities) {
      const l = api.getLayer(e.layer);
      if (l.visible && !l.locked) t.selection.add(e.id);
    }
    api.updatePropsPanel();
    api.render();
  };

  const showCtx = (x, y) => {
    const hasSel = api.curTab().selection.size > 0;
    const last = api.getLastCmd() || 'LINE';
    const items = [
      { label: `↻ Ulang ${last}`, hint: 'Space', act: () => api.startCommand(last) },
      { sep: true },
      { label: '✥ Move', hint: 'M', act: () => api.startCommand('MOVE'), show: hasSel },
      { label: '❐ Copy', hint: 'CO', act: () => api.startCommand('COPY'), show: hasSel },
      { label: '↻ Rotate', hint: 'RO', act: () => api.startCommand('ROTATE'), show: hasSel },
      { label: '⧓ Mirror', hint: 'MI', act: () => api.startCommand('MIRROR'), show: hasSel },
      { label: '🗑 Erase', hint: 'Del', act: () => api.startCommand('ERASE'), show: hasSel },
      { sep: true, show: hasSel },
      { label: '⫴ Offset', hint: 'O', act: () => api.startCommand('OFFSET') },
      { label: '✂ Trim', hint: 'TR', act: () => api.startCommand('TRIM') },
      { label: '⇥ Extend', hint: 'EX', act: () => api.startCommand('EXTEND') },
      { label: '╭ Fillet', hint: 'F', act: () => api.startCommand('FILLET') },
      { label: '◿ Chamfer', hint: 'CH', act: () => api.startCommand('CHAMFER') },
      { sep: true },
      { label: '🔍 Zoom Extents', hint: 'ZE', act: api.zoomExtents },
      { label: '☑ Pilih Semua', hint: 'Ctrl+A', act: selectAll },
      { label: '☐ Nyahpilih', hint: 'Esc', act: () => api.cancelCommand(true) },
      { sep: true },
      { label: '📋 Jana Legend', hint: 'LEGEND', act: () => api.startCommand('LEGEND') },
      { label: '⚡ Jana Auto-SLD', hint: 'SLD', act: () => api.startCommand('SLD') },
      { label: '📊 Auto-BOQ Pro', hint: 'BOQ', act: () => api.startCommand('BOQ') }
    ].filter(i => i.show !== false);

    ctxMenu.innerHTML = '';
    for (const it of items) {
      if (it.sep) { const s = document.createElement('div'); s.className = 'ctx-sep'; ctxMenu.appendChild(s); continue; }
      const r = document.createElement('div');
      r.className = 'ctx-item';
      r.innerHTML = `<span>${it.label}</span><small>${it.hint || ''}</small>`;
      r.addEventListener('click', () => { hideCtx(); it.act(); });
      ctxMenu.appendChild(r);
    }
    ctxMenu.classList.remove('hidden');
    ctxMenu.style.left = `${Math.min(window.innerWidth - (ctxMenu.offsetWidth || 200) - 8, x)}px`;
    ctxMenu.style.top = `${Math.min(window.innerHeight - (ctxMenu.offsetHeight || 280) - 8, y)}px`;
  };

  // 6. Kiraan BOQ Pro (Asingkan Kabel vs Jalan + Harga RM + Slack %)
  const isCable = (n) => /^(TL-CABLE|TL-DUCT)/i.test(n);
  const calcBoqPro = () => {
    const blocks = new Map(), cables = new Map(), roads = new Map();
    for (const e of api.curTab().entities) {
      if (e.type === 'block') blocks.set(e.name, (blocks.get(e.name) || 0) + 1);
      else if (e.type === 'line' || e.type === 'polyline') {
        let s = 0;
        for (const [a, b] of api.entityToSegments(e)) s += Math.hypot(b.x - a.x, b.y - a.y);
        const m = isCable(e.layer) ? cables : roads;
        m.set(e.layer, (m.get(e.layer) || 0) + s);
      }
    }
    return { blocks, cables, roads };
  };

  const renderBoqPro = () => {
    const { blocks, cables, roads } = calcBoqPro();
    const slack = parseFloat(slackSel.value) || 0;
    const mul = 1 + slack / 100;
    let total = 0;

    let eq = '';
    for (const [k, qty] of blocks) {
      const r = Number(rates[k] ?? 0), sub = qty * r;
      total += sub;
      const lbl = api.TRAFFIC_BLOCKS[k]?.label || k;
      eq += `<tr><td><strong>${k}</strong><br><small style="color:#94a3b8">${lbl}</small></td><td>${qty}</td>
        <td><input class="boq-rate-in" data-rk="${k}" type="number" step="10" value="${r}"/></td>
        <td style="text-align:right"><strong>${sub.toLocaleString('en-MY', { maximumFractionDigits: 0 })}</strong></td></tr>`;
    }

    let cab = '';
    for (const [k, mm] of cables) {
      const m0 = mm / 1000, m1 = m0 * mul, r = Number(rates[k] ?? 0), sub = m1 * r;
      total += sub;
      cab += `<tr><td><strong>${k}</strong><br><small style="color:#94a3b8">Asal ${m0.toFixed(1)}m</small></td><td>${m1.toFixed(1)}m</td>
        <td><input class="boq-rate-in" data-rk="${k}" type="number" step="1" value="${r}"/></td>
        <td style="text-align:right"><strong>${sub.toLocaleString('en-MY', { maximumFractionDigits: 0 })}</strong></td></tr>`;
    }

    let rd = '';
    for (const [k, mm] of roads) rd += `<tr><td>${k}</td><td style="text-align:right">${(mm / 1000).toFixed(2)} m</td></tr>`;

    api.boqBody.innerHTML = `
      <div class="boq-total-banner"><small>Anggaran Jumlah Kos (+${slack}% Slack Kabel)</small>
        <strong>RM ${total.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></div>
      <div class="boq-sec-title">🚦 Peralatan / Blok (RM/Unit)</div>
      ${eq ? `<table class="boq-table"><tr><th>Item</th><th>Qty</th><th>RM/u</th><th>Jumlah</th></tr>${eq}</table>` : '<p class="muted">Tiada blok.</p>'}
      <div class="boq-sec-title">⚡ Kabel &amp; Ducting (+${slack}% Slack)</div>
      ${cab ? `<table class="boq-table"><tr><th>Lapisan</th><th>Pjg</th><th>RM/m</th><th>Jumlah</th></tr>${cab}</table>` : '<p class="muted">Tiada laluan kabel.</p>'}
      ${rd ? `<div class="boq-sec-title">🛣️ Rujukan Jalan (Tidak Masuk Kos)</div><table class="boq-table"><tr><th>Lapisan</th><th style="text-align:right">Panjang</th></tr>${rd}</table>` : ''}`;

    api.boqBody.querySelectorAll('.boq-rate-in').forEach(inp => {
      inp.addEventListener('change', () => {
        rates[inp.dataset.rk] = Math.max(0, parseFloat(inp.value) || 0);
        saveRates();
        renderBoqPro();
      });
    });
  };
  slackSel.addEventListener('change', renderBoqPro);

  const exportBoqCsvPro = async () => {
    const { blocks, cables, roads } = calcBoqPro();
    const slack = parseFloat(slackSel.value) || 0, mul = 1 + slack / 100;
    let total = 0;
    const rows = [['Kategori', 'Kod / Lapisan', 'Penerangan', 'Qty Asal', `Qty (+${slack}% Slack)`, 'Unit', 'Harga Seunit (RM)', 'Jumlah (RM)']];
    for (const [k, q] of blocks) {
      const r = Number(rates[k] ?? 0), s = q * r; total += s;
      rows.push(['Peralatan', k, api.TRAFFIC_BLOCKS[k]?.label || k, String(q), String(q), 'Nos', r.toFixed(2), s.toFixed(2)]);
    }
    for (const [k, mm] of cables) {
      const m0 = mm / 1000, m1 = m0 * mul, r = Number(rates[k] ?? 0), s = m1 * r; total += s;
      rows.push(['Kabel & Ducting', k, `Laluan ${k}`, m0.toFixed(2), m1.toFixed(2), 'Meter', r.toFixed(2), s.toFixed(2)]);
    }
    rows.push(['JUMLAH BESAR', '', '', '', '', '', '', total.toFixed(2)]);
    for (const [k, mm] of roads) rows.push(['Rujukan Jalan', k, k, (mm / 1000).toFixed(2), (mm / 1000).toFixed(2), 'Meter', '0.00', '0.00']);

    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const base = api.curTab().name.replace(/\.[^.]+$/, '');
    if (window.NetCadAPI) {
      const res = await window.NetCadAPI.saveFile({ defaultName: `${base}_BOQ_Pro.csv`, content: csv, filters: [{ name: 'Excel CSV', extensions: ['csv'] }] });
      if (res) api.logCmd(`📑 BOQ Pro dieksport: ${res.filePath}`);
    } else api.downloadBrowserFile(csv, `${base}_BOQ_Pro.csv`, 'text/csv');
  };

  // 7. Suntingan Penuh Layers (Warna, Jenis Garisan, Ketebalan, Padam)
  const renderLayersPro = () => {
    const t = api.curTab();
    const ltypes = ['SOLID', 'DASHED', 'DASHDOT'];
    const lIcon = { SOLID: '—', DASHED: '--', DASHDOT: '-.' };
    api.layerSelect.innerHTML = '';
    api.layersListEl.innerHTML = '';

    for (const l of t.layers) {
      const opt = document.createElement('option');
      opt.value = l.name;
      opt.textContent = `■ ${l.name} (${l.ltype})`;
      if (l.name === t.activeLayer) opt.selected = true;
      api.layerSelect.appendChild(opt);

      const row = document.createElement('div');
      row.className = 'layer-item' + (l.name === t.activeLayer ? ' current' : '');
      row.innerHTML = `<input type="color" class="layer-color-pick" value="${l.color}" title="Tukar Warna"/>
        <span class="layer-name">${l.name}</span>
        <button class="layer-ctl" data-act="lt" title="${l.ltype}">${lIcon[l.ltype] || '—'}</button>
        <button class="layer-ctl" data-act="lw" title="Tebal ${l.lw}px">${l.lw}</button>
        <button class="layer-ctl" data-act="vis">${l.visible ? '👁' : '🚫'}</button>
        <button class="layer-ctl" data-act="lock">${l.locked ? '🔒' : '🔓'}</button>
        ${l.name !== '0' ? '<button class="layer-ctl" data-act="del" title="Padam">✕</button>' : ''}`;

      const cp = row.querySelector('.layer-color-pick');
      cp.addEventListener('click', ev => ev.stopPropagation());
      cp.addEventListener('input', ev => { l.color = ev.target.value; api.render(); });

      row.addEventListener('click', (ev) => {
        const a = ev.target.dataset?.act;
        if (a === 'vis') { l.visible = !l.visible; api.syncUI(); return; }
        if (a === 'lock') { l.locked = !l.locked; api.syncUI(); return; }
        if (a === 'lt') { l.ltype = ltypes[(ltypes.indexOf(l.ltype) + 1) % ltypes.length]; api.syncUI(); return; }
        if (a === 'lw') { const ws = [1, 1.5, 2, 2.5, 3]; l.lw = ws[(ws.indexOf(l.lw) + 1) % ws.length]; api.syncUI(); return; }
        if (a === 'del') {
          if (!confirm(`Padam lapisan "${l.name}"?`)) return;
          t.layers = t.layers.filter(x => x.name !== l.name);
          if (t.activeLayer === l.name) t.activeLayer = '0';
          api.syncUI(); return;
        }
        t.activeLayer = l.name;
        renderLayersPro();
      });
      api.layersListEl.appendChild(row);
    }
  };

  // 8. Penjana Legend 1-Klik, Auto-SLD, Extend (EX) & Chamfer (CH)
  const insertLegend = (pt) => {
    const t = api.curTab(), { blocks, cables } = calcBoqPro();
    const bKeys = blocks.size ? [...blocks.keys()] : ['TL-CANTILEVER', 'TL-PRIMARY', 'TL-CONTROLLER', 'TL-LOOP', 'TL-AI-CAM'];
    const cKeys = cables.size ? [...cables.keys()] : ['TL-CABLE-PWR', 'TL-CABLE-FO', 'TL-DUCT'];
    api.pushUndo();
    const boxW = 19500, hdrH = 1800, rowH = 1750, boxH = hdrH + (bKeys.length + cKeys.length) * rowH + 600;
    const add = (e) => t.entities.push({ id: api.nextId(), ...e });

    add({ type: 'rect', layer: 'TEXT', x: pt.x, y: pt.y - boxH, w: boxW, h: boxH });
    add({ type: 'hatch', layer: 'TEXT', x: pt.x, y: pt.y - hdrH, w: boxW, h: hdrH });
    add({ type: 'text', layer: 'TEXT', x: pt.x + 600, y: pt.y - 1150, h: 620, rot: 0, text: 'PETUNJUK SIMBOL / LEGEND (SMART TRAFFIC)' });

    let idx = 0;
    for (const k of bKeys) {
      const def = api.TRAFFIC_BLOCKS[k], cy = pt.y - hdrH - idx * rowH - rowH / 2 - 150;
      const sc = k === 'TL-CANTILEVER' ? 0.36 : k === 'TL-AI-CAM' ? 0.45 : k === 'TL-LOOP' ? 0.32 : 0.65;
      add({ type: 'block', layer: def?.defaultLayer || 'TL-POLE', name: k, x: pt.x + 2100, y: cy, scale: sc, rot: 0 });
      add({ type: 'text', layer: 'TEXT', x: pt.x + 4800, y: cy - 180, h: 450, rot: 0, text: `${k} — ${def?.label || k}${blocks.get(k) ? ` (${blocks.get(k)} unit)` : ''}` });
      idx++;
    }
    const cDesc = { 'TL-CABLE-PWR': 'Kabel Kuasa Armoured', 'TL-CABLE-FO': 'Kabel Fibre Optic SMF', 'TL-DUCT': 'Paip Ducting HDPE 100mm' };
    for (const k of cKeys) {
      const cy = pt.y - hdrH - idx * rowH - rowH / 2 - 150;
      add({ type: 'line', layer: k, x1: pt.x + 900, y1: cy, x2: pt.x + 3900, y2: cy });
      const m = cables.get(k);
      add({ type: 'text', layer: 'TEXT', x: pt.x + 4800, y: cy - 180, h: 450, rot: 0, text: `${k} — ${cDesc[k] || k}${m ? ` (${(m / 1000).toFixed(1)} m)` : ''}` });
      idx++;
    }
    api.logCmd(`📋 Legend (${idx} item) dimasukkan.`);
    api.syncUI();
  };

  const generateSld = () => {
    const src = api.curTab(), { blocks, cables } = calcBoqPro();
    const slack = parseFloat(slackSel.value) || 0, mul = 1 + slack / 100;
    const pwrM = ((cables.get('TL-CABLE-PWR') || 30000) / 1000) * mul;
    const foM = ((cables.get('TL-CABLE-FO') || 40000) / 1000) * mul;
    const ductM = ((cables.get('TL-DUCT') || 60000) / 1000) * mul;
    const spec = pwrM <= 45 ? '4C 16mm² PVC/SWA/PVC' : pwrM <= 95 ? '4C 25mm² PVC/SWA/PVC' : '4C 35mm² PVC/SWA/PVC';
    const vDrop = Math.min(4.8, pwrM * 0.022).toFixed(2);

    const base = src.name.replace(/\.[^.]+$/, '');
    const tab = api.makeNewTabState(`SLD_${base}.ncad`, false);
    const add = (e) => tab.entities.push({ id: api.nextId(), ...e });

    add({ type: 'text', layer: 'TEXT', x: -24000, y: 23500, h: 1050, rot: 0, text: `SINGLE LINE DIAGRAM (SLD) — ${base.toUpperCase()}` });
    add({ type: 'text', layer: 'TEXT', x: -24000, y: 21800, h: 580, rot: 0, text: `TNB 415V/240V 50Hz | CADANGAN KABEL: ${spec} (V-DROP: ${vDrop}%)` });
    add({ type: 'rect', layer: 'TL-CONTROLLER', x: -6500, y: 15500, w: 13000, h: 4200 });
    add({ type: 'text', layer: 'TEXT', x: -5600, y: 18100, h: 560, rot: 0, text: `FEEDER PILLAR TNB (${blocks.get('TL-FEEDER') || 1} UNIT)` });
    add({ type: 'text', layer: 'TEXT', x: -5600, y: 16800, h: 440, rot: 0, text: 'MCCB 63A 3P • ELCB 100mA • SPD • METER TNB' });
    add({ type: 'line', layer: 'TL-CABLE-PWR', x1: 0, y1: 15500, x2: 0, y2: 10500 });
    add({ type: 'text', layer: 'TL-CABLE-PWR', x: 700, y: 13100, h: 450, rot: 0, text: `${spec} (${pwrM.toFixed(1)}m incl. +${slack}% slack | V-Drop ${vDrop}%)` });

    add({ type: 'hatch', layer: 'TL-CONTROLLER', x: -9500, y: 4500, w: 19000, h: 6000 });
    add({ type: 'text', layer: 'TEXT', x: -8600, y: 8800, h: 620, rot: 0, text: `SMART AI TRAFFIC CONTROLLER (${blocks.get('TL-CONTROLLER') || 1} UNIT)` });
    add({ type: 'text', layer: 'TEXT', x: -8600, y: 7100, h: 440, rot: 0, text: '• PLC Traffic CPU + AI Edge Analytics + PoE/Fibre Switch + UPS 1.5kVA' });

    add({ type: 'line', layer: 'TL-POLE', x1: 0, y1: 4500, x2: 0, y2: 1200 });
    add({ type: 'line', layer: 'TL-POLE', x1: -21000, y1: 1200, x2: 21000, y2: 1200 });

    const branches = [
      { x: -21000, lay: 'TL-POLE', t: 'LITAR 1: LAMPU ISYARAT', l1: `Cantilever: ${blocks.get('TL-CANTILEVER') || 0} | Primer: ${blocks.get('TL-PRIMARY') || 0}`, l2: `Pejalan Kaki: ${blocks.get('TL-PED') || 0} | 12C 1.5mm²` },
      { x: -7000, lay: 'TL-LOOP', t: 'LITAR 2: INDUCTIVE LOOP', l1: `Loop 2×4m: ${blocks.get('TL-LOOP') || 0} unit`, l2: 'Detector Card 4-Ch | 2C 1.5mm²' },
      { x: 7000, lay: 'TL-SENSOR-AI', t: 'LITAR 3: AI CAM & FIBRE', l1: `AI Cam/ANPR: ${blocks.get('TL-AI-CAM') || 0} unit`, l2: `Fibre Optic: ${foM.toFixed(1)} m (SMF)` },
      { x: 21000, lay: 'TL-DUCT', t: 'INFRASTRUKTUR DUCTING', l1: `Manhole / JB: ${blocks.get('TL-MANHOLE') || 0} unit`, l2: `HDPE 100mm: ${ductM.toFixed(1)} m` }
    ];
    for (const b of branches) {
      add({ type: 'line', layer: b.lay, x1: b.x, y1: 1200, x2: b.x, y2: -3200 });
      add({ type: 'circle', layer: b.lay, cx: b.x, cy: -1000, r: 420 });
      add({ type: 'rect', layer: b.lay, x: b.x - 6200, y: -9200, w: 12400, h: 6000 });
      add({ type: 'text', layer: 'TEXT', x: b.x - 5600, y: -4900, h: 480, rot: 0, text: b.t });
      add({ type: 'text', layer: 'TEXT', x: b.x - 5600, y: -6500, h: 420, rot: 0, text: b.l1 });
      add({ type: 'text', layer: 'TEXT', x: b.x - 5600, y: -8000, h: 410, rot: 0, text: b.l2 });
    }
    api.tabs.push(tab);
    api.setTabIdx(api.tabs.length - 1);
    api.cancelCommand();
    api.syncUI();
    api.zoomExtents();
    api.logCmd(`⚡ Auto-SLD dijana pada tab baharu "${tab.name}".`);
  };

  const applyExtend = (pt) => {
    const t = api.curTab(), hit = api.hitTestEntity(pt.x, pt.y);
    if (!hit || hit.type !== 'line') { api.logCmd('EXTEND: Klik hujung garisan (Line) untuk dipanjangkan.'); return; }
    const end2 = Math.hypot(pt.x - hit.x2, pt.y - hit.y2) <= Math.hypot(pt.x - hit.x1, pt.y - hit.y1);
    const o = end2 ? { x: hit.x1, y: hit.y1 } : { x: hit.x2, y: hit.y2 };
    const m = end2 ? { x: hit.x2, y: hit.y2 } : { x: hit.x1, y: hit.y1 };
    let bestT = Infinity, bestPt = null;
    for (const other of t.entities) {
      if (other.id === hit.id || !api.getLayer(other.layer).visible) continue;
      for (const [oa, ob] of api.entityToSegments(other)) {
        const inter = api.lineIntersect(o, m, oa, ob, true);
        if (inter && inter.t > 1.0005 && inter.u >= -0.001 && inter.u <= 1.001 && inter.t < bestT) {
          bestT = inter.t; bestPt = { x: inter.x, y: inter.y };
        }
      }
    }
    if (!bestPt) { api.logCmd('EXTEND: Tiada sempadan di hadapan hujung garisan ini.'); return; }
    api.pushUndo();
    if (end2) { hit.x2 = bestPt.x; hit.y2 = bestPt.y; } else { hit.x1 = bestPt.x; hit.y1 = bestPt.y; }
    api.syncUI();
  };

  const applyChamfer = (l1, l2, dist) => {
    const a1 = { x: l1.x1, y: l1.y1 }, a2 = { x: l1.x2, y: l1.y2 };
    const b1 = { x: l2.x1, y: l2.y1 }, b2 = { x: l2.x2, y: l2.y2 };
    const p = api.lineIntersect(a1, a2, b1, b2, true);
    if (!p) { api.logCmd('CHAMFER: Garisan selari.'); return; }
    const k1 = Math.hypot(a1.x - p.x, a1.y - p.y) >= Math.hypot(a2.x - p.x, a2.y - p.y) ? a1 : a2;
    const k2 = Math.hypot(b1.x - p.x, b1.y - p.y) >= Math.hypot(b2.x - p.x, b2.y - p.y) ? b1 : b2;
    const d1 = Math.hypot(k1.x - p.x, k1.y - p.y) || 1, d2 = Math.hypot(k2.x - p.x, k2.y - p.y) || 1;
    if (dist >= d1 || dist >= d2) { api.logCmd('CHAMFER: Jarak serong terlalu besar.'); return; }
    const c1 = { x: p.x + ((k1.x - p.x) / d1) * dist, y: p.y + ((k1.y - p.y) / d1) * dist };
    const c2 = { x: p.x + ((k2.x - p.x) / d2) * dist, y: p.y + ((k2.y - p.y) / d2) * dist };
    api.pushUndo();
    l1.x1 = k1.x; l1.y1 = k1.y; l1.x2 = c1.x; l1.y2 = c1.y;
    l2.x1 = k2.x; l2.y1 = k2.y; l2.x2 = c2.x; l2.y2 = c2.y;
    if (dist > 1) api.curTab().entities.push({ id: api.nextId(), type: 'line', layer: l1.layer, x1: c1.x, y1: c1.y, x2: c2.x, y2: c2.y });
    api.logCmd(`CHAMFER: Bucu diserongkan (${dist} mm).`);
    api.syncUI();
  };

  return {
    renderLayerUI: renderLayersPro,
    updateBoqPanel: renderBoqPro,
    exportBoqCsv: exportBoqCsvPro,
    onContextMenu: (e) => { showCtx(e.clientX, e.clientY); },
    startCommand: (name) => {
      if (name === 'SLD') { generateSld(); return true; }
      if (name === 'LEGEND') {
        api.setLastCmd('LEGEND');
        api.setCmd({ name: 'LEGEND', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt('LEGEND — Klik lokasi untuk letak Kotak Petunjuk Simbol Rasmi:');
        return true;
      }
      if (name === 'EXTEND') {
        api.setLastCmd('EXTEND');
        api.setCmd({ name: 'EXTEND', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt('EXTEND — Klik hujung garisan (Line) untuk panjangkan ke sempadan (Esc tamat):');
        return true;
      }
      if (name === 'CHAMFER') {
        api.setLastCmd('CHAMFER');
        api.setCmd({ name: 'CHAMFER', step: 0, pts: [], temp: null, data: { dist: 2000 } });
        api.setPrompt('CHAMFER (D=2000mm) — Taip jarak mm & Enter, atau terus klik garisan pertama:');
        return true;
      }
      return false;
    },
    handlePoint: (pt) => {
      const c = api.getCmd();
      if (c.name === 'LEGEND') { insertLegend(pt); api.cancelCommand(); return true; }
      if (c.name === 'EXTEND') { applyExtend(pt); return true; }
      if (c.name === 'CHAMFER') {
        const hit = api.hitTestEntity(pt.x, pt.y);
        if (!hit || hit.type !== 'line') { api.logCmd('CHAMFER: Klik garisan (Line).'); return true; }
        if (!c.data.l1) { c.data.l1 = hit; api.setPrompt(`CHAMFER (D=${c.data.dist}mm) — Klik garisan kedua:`); }
        else if (c.data.l1.id !== hit.id) { applyChamfer(c.data.l1, hit, c.data.dist); api.cancelCommand(); }
        return true;
      }
      return false;
    },
    handleEnter: (txt) => {
      const c = api.getCmd();
      if (c.name === 'CHAMFER' && !isNaN(parseFloat(txt))) {
        c.data.dist = Math.max(0, parseFloat(txt));
        api.setPrompt(`CHAMFER (D=${c.data.dist}mm) — Klik garisan pertama:`);
        return true;
      }
      return false;
    }
  };
}
