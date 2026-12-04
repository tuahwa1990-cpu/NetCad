export function initNetCadV17(api) {
  Object.assign(api.ALIASES, {
    OVERKILL: 'OVERKILL', OV: 'OVERKILL',
    PURGE: 'PURGE', PU: 'PURGE',
    FIND: 'FIND',
    QSELECT: 'QSELECT', QSE: 'QSELECT',
    PLOT: 'PLOT', PRINT: 'PLOT'
  });

  // 1. Viewport Culling + LOD untuk fail besar (50,000+ entiti)
  const shouldCull = (e, c, xf, z) => {
    if (!e || !c || !c.canvas) return false;
    const toScr = typeof xf === 'function' ? xf : api.worldToScreen;
    const zv = typeof z === 'number' ? z : api.curTab().cam.zoom;
    if (e.type === 'text' && (e.h || 500) * zv < 1.6) return true;
    const bb = api.getEntityBounds(e);
    const p1 = toScr(bb.minX, bb.minY), p2 = toScr(bb.maxX, bb.maxY);
    const minX = Math.min(p1.x, p2.x), maxX = Math.max(p1.x, p2.x);
    const minY = Math.min(p1.y, p2.y), maxY = Math.max(p1.y, p2.y);
    const cw = (c.canvas.clientWidth || c.canvas.width) + 60;
    const ch = (c.canvas.clientHeight || c.canvas.height) + 60;
    return maxX < -60 || minX > cw || maxY < -60 || minY > ch;
  };

  // Helper pastikan data Multi-Layout & Title Block wujud
  const ensureLayout = (t) => {
    if (!t.layouts) {
      t.layouts = [
        { id: 'layout1', name: 'Layout1 (Pelan Tapak)', scale: 0, title: 'LAYOUT PLAN, ASPECT, PHASING DIAGRAM, CABLE PIT & LEGEND', dwgNo: 'DTS/TL/2026/001' },
        { id: 'layout2', name: 'Layout2 (Skematik 8G)', scale: 0, title: 'SCHEMATIC WIRING CONTROLLER & AI PANEL', dwgNo: 'DTS/TL/2026/002' }
      ];
      t.activeLayoutId = 'layout1';
    }
    if (!t.tbMeta) {
      t.tbMeta = {
        contractor: 'ELECTRICAL CONTRACTOR',
        manufacture: 'DYNAMIC TRAFFIC SYSTEM SDN BHD\nNO.52 JALAN SEROJA 5D/2, BUKIT SENTOSA, RAWANG',
        project: (document.getElementById('tb-project')?.value || 'LUKISAN KEJURUTERAAN').trim(),
        drawn: 'HAZIQ', checked: 'AMIR', approved: 'JEFRIDDIN',
        date: new Date().toLocaleDateString('ms-MY')
      };
    }
    return t.layouts.find(x => x.id === t.activeLayoutId) || t.layouts[0];
  };

  // 2. OVERKILL — Buang entiti bertindih / pendua
  const runOverkill = () => {
    const t = api.curTab();
    const seen = new Set();
    const keep = [];
    const r = (v) => Math.round((v || 0) * 2) / 2;
    for (const e of t.entities) {
      let key = '';
      if (e.type === 'line') {
        const a = `${r(e.x1)},${r(e.y1)}`, b = `${r(e.x2)},${r(e.y2)}`;
        key = `L|${e.layer}|${a < b ? a + '|' + b : b + '|' + a}`;
      } else if (e.type === 'circle') key = `C|${e.layer}|${r(e.cx)},${r(e.cy)},${r(e.r)}`;
      else if (e.type === 'rect' || e.type === 'hatch') key = `${e.type}|${e.layer}|${r(e.x)},${r(e.y)},${r(e.w)},${r(e.h)}`;
      else if (e.type === 'block') key = `B|${e.layer}|${e.name}|${r(e.x)},${r(e.y)},${r(e.rot)}`;
      else if (e.type === 'text') key = `T|${e.layer}|${r(e.x)},${r(e.y)}|${e.text}`;
      else if (e.type === 'polyline' && e.pts?.length) {
        const ps = e.pts.map(p => `${r(p.x)},${r(p.y)}`).join(';');
        key = `P|${e.layer}|${e.closed ? 1 : 0}|${ps}`;
      }
      if (key && seen.has(key)) continue;
      if (key) seen.add(key);
      keep.push(e);
    }
    const removed = t.entities.length - keep.length;
    if (!removed) { api.logCmd('🧹 OVERKILL: Tiada objek pendua/bertindih ditemui.'); return; }
    api.pushUndo();
    t.entities = keep;
    t.selection.clear();
    api.syncUI();
    api.logCmd(`🧹 OVERKILL: ${removed} objek pendua/bertindih dipadam (fail & BOQ lebih bersih).`);
  };

  // 3. PURGE (PU) — Buang lapisan kosong tidak digunakan
  const runPurge = () => {
    const t = api.curTab();
    const used = new Set(['0', t.activeLayer]);
    for (const e of t.entities) used.add(e.layer);
    const before = t.layers.length;
    const kept = t.layers.filter(l => used.has(l.name));
    const removed = before - kept.length;
    if (!removed) { api.logCmd('🗑 PURGE: Semua lapisan sedang digunakan (tiada yang perlu dibuang).'); return; }
    api.pushUndo();
    t.layers = kept;
    api.syncUI();
    api.logCmd(`🗑 PURGE: ${removed} lapisan kosong dibersihkan.`);
  };

  // Helper Modal Ringkas
  const makeModal = (title, bodyHtml, width = 420) => {
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.68);z-index:130;display:flex;align-items:center;justify-content:center';
    const box = document.createElement('div');
    box.style.cssText = `background:#1b2029;border:1px solid #38bdf8;border-radius:8px;padding:14px;width:${width}px;max-width:94vw;color:#e2e8f0;font-size:12px`;
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><strong style="color:#38bdf8;font-size:13px">${title}</strong><button data-close style="background:none;border:none;color:#94a3b8;font-size:16px;cursor:pointer">✕</button></div>${bodyHtml}`;
    ov.appendChild(box);
    document.body.appendChild(ov);
    const close = () => ov.remove();
    box.querySelector('[data-close]').onclick = close;
    return { ov, box, close };
  };

  // 4. FIND — Cari & Ganti Teks Seluruh Lukisan
  const openFindModal = () => {
    const { box, close } = makeModal('🔎 FIND — Cari & Ganti Teks', `
      <label style="display:block;margin-bottom:8px"><span style="color:#94a3b8;font-size:10.5px">Cari teks:</span>
        <input id="f-find" style="width:100%;box-sizing:border-box;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:4px;padding:6px;margin-top:3px"/></label>
      <label style="display:block;margin-bottom:8px"><span style="color:#94a3b8;font-size:10.5px">Ganti dengan:</span>
        <input id="f-rep" style="width:100%;box-sizing:border-box;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:4px;padding:6px;margin-top:3px"/></label>
      <label style="display:flex;align-items:center;gap:6px;margin-bottom:10px;font-size:11px;color:#cbd5e1"><input type="checkbox" id="f-case"/> Padanan huruf besar/kecil (Case-sensitive)</label>
      <div id="f-stat" style="font-size:11px;color:#38bdf8;margin-bottom:10px">Taip teks untuk menyemak padanan.</div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button id="f-sel" style="padding:6px 12px;background:#334155;color:#fff;border:none;border-radius:4px;cursor:pointer">Cari &amp; Pilih</button>
        <button id="f-all" style="padding:6px 14px;background:#0ea5e9;color:#fff;border:none;border-radius:4px;font-weight:600;cursor:pointer">Ganti Semua</button>
      </div>`);
    const fIn = box.querySelector('#f-find'), rIn = box.querySelector('#f-rep'), cIn = box.querySelector('#f-case'), st = box.querySelector('#f-stat');
    const getMatches = () => {
      const q = fIn.value;
      if (!q) return [];
      const cs = cIn.checked;
      return api.curTab().entities.filter(e => e.type === 'text' && (cs ? String(e.text).includes(q) : String(e.text).toLowerCase().includes(q.toLowerCase())));
    };
    const refresh = () => { st.textContent = fIn.value ? `Ditemui ${getMatches().length} objek teks yang sepadan.` : 'Taip teks untuk menyemak padanan.'; };
    fIn.oninput = refresh; cIn.onchange = refresh; fIn.focus();

    box.querySelector('#f-sel').onclick = () => {
      const m = getMatches(), t = api.curTab();
      t.selection.clear();
      m.forEach(e => t.selection.add(e.id));
      if (m[0]) { t.space = 'model'; t.cam.x = m[0].x; t.cam.y = m[0].y; }
      api.updatePropsPanel(); api.render();
      api.logCmd(`🔎 FIND: ${m.length} teks dipilih.`);
      close();
    };
    box.querySelector('#f-all').onclick = () => {
      const q = fIn.value, m = getMatches();
      if (!q || !m.length) return;
      const esc = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(esc, cIn.checked ? 'g' : 'gi');
      api.pushUndo();
      m.forEach(e => { e.text = String(e.text).replace(re, rIn.value); });
      api.syncUI();
      api.logCmd(`🔎 FIND: ${m.length} teks digantikan ("${q}" → "${rIn.value}").`);
      close();
    };
  };

  // 5. QSELECT (QSE) — Pemilihan Pukal Bersyarat
  const openQSelectModal = () => {
    const t = api.curTab();
    const layers = ['ALL', ...t.layers.map(l => l.name)];
    const blocks = ['ALL', ...new Set(t.entities.filter(e => e.type === 'block').map(e => e.name))];
    const types = ['ALL', 'line', 'polyline', 'circle', 'arc', 'rect', 'text', 'block', 'hatch', 'dim'];
    const opt = (arr) => arr.map(v => `<option value="${v}">${v === 'ALL' ? '— Semua —' : v}</option>`).join('');
    const { box, close } = makeModal('⚡ QSELECT — Pilih Pukal Bersyarat', `
      <label style="display:block;margin-bottom:8px"><span style="color:#94a3b8;font-size:10.5px">Jenis Objek:</span>
        <select id="q-type" style="width:100%;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:4px;padding:6px;margin-top:3px">${opt(types)}</select></label>
      <label style="display:block;margin-bottom:8px"><span style="color:#94a3b8;font-size:10.5px">Lapisan (Layer):</span>
        <select id="q-lay" style="width:100%;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:4px;padding:6px;margin-top:3px">${opt(layers)}</select></label>
      <label style="display:block;margin-bottom:8px"><span style="color:#94a3b8;font-size:10.5px">Nama Blok (jika pilih block):</span>
        <select id="q-blk" style="width:100%;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:4px;padding:6px;margin-top:3px">${opt(blocks)}</select></label>
      <label style="display:flex;align-items:center;gap:6px;margin-bottom:10px;font-size:11px;color:#cbd5e1"><input type="checkbox" id="q-add"/> Tambah kepada pilihan semasa</label>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button id="q-go" style="padding:6px 14px;background:#0ea5e9;color:#fff;border:none;border-radius:4px;font-weight:600;cursor:pointer">Pilih Objek</button>
      </div>`);
    box.querySelector('#q-go').onclick = () => {
      const tp = box.querySelector('#q-type').value;
      const ly = box.querySelector('#q-lay').value;
      const bk = box.querySelector('#q-blk').value;
      if (!box.querySelector('#q-add').checked) t.selection.clear();
      let n = 0;
      for (const e of t.entities) {
        const lObj = api.getLayer(e.layer);
        if (!lObj.visible || lObj.locked) continue;
        if (tp !== 'ALL' && e.type !== tp) continue;
        if (ly !== 'ALL' && e.layer !== ly) continue;
        if (bk !== 'ALL' && (e.type !== 'block' || e.name !== bk)) continue;
        t.selection.add(e.id); n++;
      }
      t.space = 'model';
      api.updatePropsPanel(); api.render();
      api.logCmd(`⚡ QSELECT: ${n} objek sepadan telah dipilih.`);
      close();
    };
  };

  // 6. Enjin Render Helaian Rasmi (Sokong Viewport Bebas Setiap Layout + Gaya Plot CTB)
  let lastVpRect = null;
  const ctbColor = (hex, mode) => {
    if (mode === 'monochrome') return '#000000';
    if (mode === 'grayscale') {
      const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '#000000');
      if (!m) return '#222222';
      let g = Math.round(0.299 * parseInt(m[1], 16) + 0.587 * parseInt(m[2], 16) + 0.114 * parseInt(m[3], 16));
      if (g > 180) g = 45;
      return `rgb(${g},${g},${g})`;
    }
    if (['#ffffff', '#f8fafc', '#e2e8f0', '#facc15'].includes((hex || '').toLowerCase())) {
      return (hex || '').toLowerCase() === '#facc15' ? '#ca8a04' : '#0f172a';
    }
    return hex || '#0f172a';
  };

  const renderSheet = (ctx, W, H, tab, lay, opts = {}) => {
    const forPdf = !!opts.forPdf;
    const ctb = opts.ctb || 'color';
    const m = tab.tbMeta;

    if (!forPdf) { ctx.fillStyle = '#252a34'; ctx.fillRect(0, 0, W, H); }
    const sheetH = forPdf ? H : Math.max(260, H - 120);
    const sheetW = forPdf ? W : Math.min(W - 64, sheetH * 1.414);
    const sx = forPdf ? 0 : (W - sheetW) / 2;
    const sy = forPdf ? 0 : 16;
    const sFac = sheetW / 960;
    const pad = Math.round(12 * sFac), tbH = Math.round(68 * sFac);

    if (!forPdf) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(sx + 6, sy + 6, sheetW, sheetH); }
    ctx.fillStyle = '#ffffff'; ctx.fillRect(sx, sy, sheetW, sheetH);
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = Math.max(1.5, 2 * sFac);
    ctx.strokeRect(sx + pad, sy + pad, sheetW - pad * 2, sheetH - pad * 2);

    const gap = Math.round(5 * sFac);
    const vpX = sx + pad + gap, vpY = sy + pad + gap;
    const vpW = sheetW - (pad + gap) * 2, vpH = sheetH - (pad + gap) * 2 - tbH - gap;
    if (!forPdf) lastVpRect = { x: vpX, y: vpY, w: vpW, h: vpH, sheetW };
    ctx.lineWidth = Math.max(1, sFac); ctx.strokeStyle = '#475569';
    ctx.strokeRect(vpX, vpY, vpW, vpH);

    // Hitung batas entiti jika layout masih Auto-Fit
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const e of tab.entities) {
      if (!api.getLayer(e.layer).visible) continue;
      const bb = api.getEntityBounds(e);
      minX = Math.min(minX, bb.minX); minY = Math.min(minY, bb.minY);
      maxX = Math.max(maxX, bb.maxX); maxY = Math.max(maxY, bb.maxY);
    }
    if (!isFinite(minX)) { minX = -20000; minY = -20000; maxX = 20000; maxY = 20000; }
    const cx = typeof lay.vpCx === 'number' ? lay.vpCx : (minX + maxX) / 2;
    const cy = typeof lay.vpCy === 'number' ? lay.vpCy : (minY + maxY) / 2;
    const pZoom = lay.scale > 0
      ? (sheetW / 420) / lay.scale
      : (typeof lay.vpZoomNorm === 'number' ? lay.vpZoomNorm * sheetW : Math.min((vpW * 0.92) / Math.max(1000, maxX - minX), (vpH * 0.92) / Math.max(1000, maxY - minY)));
    const pXf = (wx, wy) => ({ x: (wx - cx) * pZoom + vpX + vpW / 2, y: -(wy - cy) * pZoom + vpY + vpH / 2 });

    ctx.save(); ctx.beginPath(); ctx.rect(vpX, vpY, vpW, vpH); ctx.clip();
    for (const e of tab.entities) {
      const ly = api.getLayer(e.layer);
      if (!ly.visible) continue;
      const pLay = { ...ly, color: ctbColor(ly.color, ctb), lw: Math.max(0.8, (ly.lw || 1.2) * (forPdf ? sFac * 0.9 : 1)) };
      const eCopy = e.color ? { ...e, color: ctbColor(e.color, ctb) } : e;
      api.drawEntity(ctx, eCopy, pLay, false, pXf, pZoom);
    }
    ctx.restore();

    // Title Block 4 Lajur Rasmi
    const tbY = vpY + vpH + gap;
    const c1 = vpX + vpW * 0.16, c2 = vpX + vpW * 0.41, c3 = vpX + vpW * 0.74;
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = Math.max(1.2, 1.4 * sFac);
    ctx.strokeRect(vpX, tbY, vpW, tbH);
    ctx.beginPath();
    ctx.moveTo(c1, tbY); ctx.lineTo(c1, tbY + tbH);
    ctx.moveTo(c2, tbY); ctx.lineTo(c2, tbY + tbH);
    ctx.moveTo(c3, tbY); ctx.lineTo(c3, tbY + tbH);
    ctx.moveTo(c2, tbY + tbH * 0.45); ctx.lineTo(c3, tbY + tbH * 0.45);
    ctx.moveTo(c3, tbY + tbH * 0.33); ctx.lineTo(vpX + vpW, tbY + tbH * 0.33);
    ctx.moveTo(c3, tbY + tbH * 0.66); ctx.lineTo(vpX + vpW, tbY + tbH * 0.66);
    ctx.stroke();

    const fLbl = Math.max(7.5, 7.5 * sFac), fVal = Math.max(8.5, 8.5 * sFac);
    const cell = (x, y, w, h, lbl, lines, bold = true) => {
      ctx.save(); ctx.beginPath(); ctx.rect(x + 2 * sFac, y + sFac, Math.max(8, w - 4 * sFac), Math.max(8, h - 2 * sFac)); ctx.clip();
      ctx.fillStyle = '#475569'; ctx.font = `bold ${fLbl}px Arial`; ctx.fillText(lbl, x + 5 * sFac, y + 10 * sFac);
      ctx.fillStyle = '#0f172a'; ctx.font = `${bold ? 'bold ' : ''}${fVal}px Arial`;
      lines.forEach((ln, i) => ctx.fillText(ln, x + 5 * sFac, y + (21 + i * 10) * sFac));
      ctx.restore();
    };
    const scTxt = lay.scale > 0 ? `1:${lay.scale}` : 'NOT TO SCALE';
    cell(vpX, tbY, c1 - vpX, tbH, 'ELECTRICAL CONTRACTOR', [m.contractor]);
    cell(c1, tbY, c2 - c1, tbH, 'MANUFACTURE', m.manufacture.split('\n').slice(0, 4), false);
    cell(c2, tbY, c3 - c2, tbH * 0.45, 'PROJECT:', [m.project]);
    cell(c2, tbY + tbH * 0.45, c3 - c2, tbH * 0.55, 'TITLE:', [lay.title]);
    cell(c3, tbY, vpX + vpW - c3, tbH * 0.33, `DRAWN: ${m.drawn}   |   DATE: ${m.date}`, []);
    cell(c3, tbY + tbH * 0.33, vpX + vpW - c3, tbH * 0.33, `CHECKED: ${m.checked}   |   APPROVED: ${m.approved}`, []);
    cell(c3, tbY + tbH * 0.66, vpX + vpW - c3, tbH * 0.34, `SCALE: ${scTxt}   |   DWG NO: ${lay.dwgNo}`, []);
  };

  // Kawalan Pan & Zoom Bebas terus dalam Viewport Layout
  let vpDrag = null;
  api.canvas.addEventListener('mousedown', (ev) => {
    const t = api.curTab();
    if (t.space !== 'layout' || !lastVpRect) return;
    const rc = api.canvas.getBoundingClientRect();
    const x = ev.clientX - rc.left, y = ev.clientY - rc.top;
    if (x >= lastVpRect.x && x <= lastVpRect.x + lastVpRect.w && y >= lastVpRect.y && y <= lastVpRect.y + lastVpRect.h) {
      const lay = ensureLayout(t);
      if (typeof lay.vpCx !== 'number') {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const e of t.entities) { const bb = api.getEntityBounds(e); minX = Math.min(minX, bb.minX); minY = Math.min(minY, bb.minY); maxX = Math.max(maxX, bb.maxX); maxY = Math.max(maxY, bb.maxY); }
        lay.vpCx = isFinite(minX) ? (minX + maxX) / 2 : 0;
        lay.vpCy = isFinite(minY) ? (minY + maxY) / 2 : 0;
      }
      vpDrag = { sx: x, sy: y, cx: lay.vpCx, cy: lay.vpCy, lay };
    }
  });
  window.addEventListener('mousemove', (ev) => {
    if (!vpDrag || !lastVpRect) return;
    const rc = api.canvas.getBoundingClientRect();
    const dx = (ev.clientX - rc.left) - vpDrag.sx, dy = (ev.clientY - rc.top) - vpDrag.sy;
    const lay = vpDrag.lay;
    const pZoom = lay.scale > 0 ? (lastVpRect.sheetW / 420) / lay.scale : (lay.vpZoomNorm ? lay.vpZoomNorm * lastVpRect.sheetW : 0.01);
    lay.vpCx = vpDrag.cx - dx / pZoom;
    lay.vpCy = vpDrag.cy + dy / pZoom;
    api.render();
  });
  window.addEventListener('mouseup', () => { vpDrag = null; });
  api.canvas.addEventListener('wheel', (ev) => {
    const t = api.curTab();
    if (t.space !== 'layout' || !lastVpRect) return;
    ev.preventDefault(); ev.stopPropagation();
    const lay = ensureLayout(t);
    const curZ = lay.scale > 0 ? (lastVpRect.sheetW / 420) / lay.scale : (lay.vpZoomNorm ? lay.vpZoomNorm * lastVpRect.sheetW : 0.01);
    const nextZ = curZ * (ev.deltaY < 0 ? 1.15 : 1 / 1.15);
    lay.scale = 0;
    lay.vpZoomNorm = Math.max(0.000001, nextZ / lastVpRect.sheetW);
    const sel = document.getElementById('layout-scale-sel'); if (sel) sel.value = '0';
    api.render();
  }, { passive: false, capture: true });

  // 7. Modal Plot PDF Multi-Layout + CTB (monochrome / color / grayscale)
  const openPlotModal = () => {
    const t = api.curTab(), curLay = ensureLayout(t);
    const { box, close } = makeModal('🖨 Plot PDF Rasmi (Multi-Layout + CTB)', `
      <label style="display:block;margin-bottom:8px"><span style="color:#94a3b8;font-size:10.5px">Julat Helaian:</span>
        <select id="pl-range" style="width:100%;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:4px;padding:6px;margin-top:3px">
          <option value="all">Semua Helaian Multi-Layout (${t.layouts.length} muka surat)</option>
          <option value="cur">Helaian Aktif Sahaja (${curLay.name})</option>
        </select></label>
      <label style="display:block;margin-bottom:8px"><span style="color:#94a3b8;font-size:10.5px">Saiz Kertas:</span>
        <select id="pl-paper" style="width:100%;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:4px;padding:6px;margin-top:3px">
          <option value="A3">A3 Landskap (420 × 297 mm — Standard JKR)</option>
          <option value="A4">A4 Landskap (297 × 210 mm)</option>
          <option value="A1">A1 Landskap (841 × 594 mm)</option>
        </select></label>
      <label style="display:block;margin-bottom:10px"><span style="color:#94a3b8;font-size:10.5px">Gaya Plot (AutoCAD CTB):</span>
        <select id="pl-ctb" style="width:100%;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:4px;padding:6px;margin-top:3px">
          <option value="color">color.ctb — Warna Penuh (Kontras Kertas Putih)</option>
          <option value="monochrome">monochrome.ctb — Hitam-Putih Tajam (Penyerahan Rasmi)</option>
          <option value="grayscale">grayscale.ctb — Skala Kelabu</option>
        </select></label>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button id="pl-go" style="padding:7px 16px;background:#10b981;color:#fff;border:none;border-radius:4px;font-weight:700;cursor:pointer">⬇ Eksport PDF</button>
      </div>`, 440);

    box.querySelector('#pl-go').onclick = async () => {
      const range = box.querySelector('#pl-range').value;
      const paper = box.querySelector('#pl-paper').value;
      const ctb = box.querySelector('#pl-ctb').value;
      const targets = range === 'all' ? t.layouts : [curLay];
      const off = document.createElement('canvas');
      off.width = 2480; off.height = 1754;
      const octx = off.getContext('2d');
      const pages = targets.map(lay => {
        renderSheet(octx, off.width, off.height, t, lay, { forPdf: true, ctb });
        return off.toDataURL('image/png');
      });
      const base = (t.name || 'NetCad_Drawing').replace(/\.[^.]+$/, '');
      if (window.NetCadAPI?.exportMultiPdf) {
        const res = await window.NetCadAPI.exportMultiPdf({ defaultName: `${base}_${paper}_${ctb}.pdf`, pages, paper });
        if (res) api.logCmd(`🖨 PDF Rasmi (${pages.length} helaian ${paper}, ${ctb}.ctb) disimpan: ${res.filePath}`);
      } else {
        const w = window.open('', '_blank');
        if (w) {
          w.document.write(`<!doctype html><html><head><style>@page{size:${paper} landscape;margin:0}body{margin:0}img{width:100%;page-break-after:always}</style></head><body>${pages.map(p => `<img src="${p}"/>`).join('')}</body></html>`);
          w.document.close(); setTimeout(() => w.print(), 300);
        }
      }
      close();
    };
  };

  // 8. Suntik Butang Kawalan Viewport & Alat Kerja Berat pada UI
  const spTabs = document.querySelector('.space-tabs');
  const vpCtrl = document.createElement('span');
  vpCtrl.id = 'v17-vp-ctrl';
  vpCtrl.style.cssText = 'display:none;align-items:center;gap:4px;margin-left:6px';
  vpCtrl.innerHTML = `<button class="sp-tab" id="v17-cap" title="Tangkap paparan Model Space semasa ke Layout ini">📷 Set View</button>
    <button class="sp-tab" id="v17-fit" title="Reset viewport Layout ini ke Auto Fit">🎯 Fit</button>
    <button class="sp-tab" id="v17-plot" style="color:#6ee7b7" title="Cetak Multi-Layout ke PDF (CTB)">🖨 Plot PDF</button>`;
  if (spTabs) spTabs.appendChild(vpCtrl);

  vpCtrl.querySelector('#v17-cap').onclick = () => {
    const t = api.curTab(), lay = ensureLayout(t);
    lay.vpCx = t.cam.x; lay.vpCy = t.cam.y;
    lay.scale = 0;
    lay.vpZoomNorm = t.cam.zoom / Math.max(400, api.canvas.clientWidth || 1000);
    api.render();
    api.logCmd(`📷 Pandangan Model Space dikunci pada "${lay.name}".`);
  };
  vpCtrl.querySelector('#v17-fit').onclick = () => {
    const t = api.curTab(), lay = ensureLayout(t);
    delete lay.vpCx; delete lay.vpCy; delete lay.vpZoomNorm; lay.scale = 0;
    const sel = document.getElementById('layout-scale-sel'); if (sel) sel.value = '0';
    api.render();
  };
  vpCtrl.querySelector('#v17-plot').onclick = openPlotModal;

  // Tambah pilihan skala 1:1000 & ikat skala mengikut Layout aktif
  const scSel = document.getElementById('layout-scale-sel');
  if (scSel && !scSel.querySelector('option[value="1000"]')) {
    const o = document.createElement('option'); o.value = '1000'; o.textContent = 'Skala 1:1000';
    scSel.appendChild(o);
    scSel.addEventListener('change', () => {
      const lay = ensureLayout(api.curTab());
      lay.scale = parseInt(scSel.value, 10) || 0;
      if (lay.scale > 0) delete lay.vpZoomNorm;
      api.render();
    });
  }

  // Tambah kumpulan butang Kerja Berat pada tab Skematik & Blok Pro
  const paneBench = document.getElementById('pane-bench');
  if (paneBench && !paneBench.querySelector('[data-v17]')) {
    const g = document.createElement('div');
    g.className = 'rgroup';
    g.innerHTML = `<div class="rgroup-btns">
      <button class="rbtn" data-v17="OVERKILL">🧹 Overkill</button>
      <button class="rbtn" data-v17="PURGE">🗑 Purge</button>
      <button class="rbtn" data-v17="FIND">🔎 Find</button>
      <button class="rbtn" data-v17="QSELECT">⚡ QSelect</button>
      <button class="rbtn" data-v17="PLOT">🖨 Plot Pro</button>
    </div><div class="rgroup-title">Kerja Berat &amp; Plot</div>`;
    paneBench.prepend(g);
    g.querySelectorAll('[data-v17]').forEach(b => b.addEventListener('click', () => api.startCommand(b.dataset.v17)));
  }

  // Ikat butang Plot sedia ada ke Modal Plot PDF Multi-Layout + CTB
  document.querySelectorAll('#btn-plot, [data-cmd="PLOT"]').forEach(el => {
    el.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); openPlotModal(); };
  });

  return {
    shouldCull,
    renderLayout: (W, H) => {
      const t = api.curTab(), lay = ensureLayout(t);
      vpCtrl.style.display = 'inline-flex';
      if (scSel) { scSel.style.display = 'inline-block'; scSel.value = String(lay.scale || 0); }
      renderSheet(api.ctx, W, H, t, lay, { forPdf: false, ctb: 'color' });
    },
    onModelRender: () => { vpCtrl.style.display = 'none'; },
    startCommand: (name) => {
      if (name === 'OVERKILL') { runOverkill(); return true; }
      if (name === 'PURGE') { runPurge(); return true; }
      if (name === 'FIND') { openFindModal(); return true; }
      if (name === 'QSELECT') { openQSelectModal(); return true; }
      if (name === 'PLOT') { openPlotModal(); return true; }
      return false;
    }
  };
}
