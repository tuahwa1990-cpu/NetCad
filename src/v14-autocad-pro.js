export function initNetCadV14(api) {
  let clip = { base: { x: 0, y: 0 }, items: [] };
  let layoutScale = 0; // 0 = Fit, 100/200/250/500 = 1:N

  Object.assign(api.ALIASES, {
    S: 'STRETCH', STRETCH: 'STRETCH',
    LE: 'LEADER', MLEADER: 'LEADER', LEADER: 'LEADER',
    LAYISO: 'LAYISO', LAYUNISO: 'LAYUNISO', LAYOFF: 'LAYOFF',
    SS: 'SELECTSIMILAR', SELECTSIMILAR: 'SELECTSIMILAR',
    COPYBASE: 'COPYBASE', PASTE: 'PASTE',
    QSAVE: 'QSAVE', SAVE: 'QSAVE', SAVEAS: 'SAVEAS',
    RECOVER: 'RECOVER'
  });

  // 1. Pemilih Skala Rasmi pada Bar Model / Layout1
  const spTabs = document.querySelector('.space-tabs');
  const scaleSel = document.createElement('select');
  scaleSel.id = 'layout-scale-sel';
  scaleSel.style.cssText = 'background:#0f172a;color:#38bdf8;border:1px solid #323844;border-radius:4px;padding:2px 6px;font-size:11px;margin-left:6px;display:none';
  scaleSel.innerHTML = '<option value="0">Skala: Auto Fit</option><option value="100">Skala 1:100</option><option value="200">Skala 1:200</option><option value="250">Skala 1:250</option><option value="500">Skala 1:500</option>';
  scaleSel.addEventListener('change', () => { layoutScale = parseInt(scaleSel.value, 10) || 0; api.render(); });
  if (spTabs) spTabs.appendChild(scaleSel);

  // 2. Ikat semula butang Zoom, ViewCube, Space Tabs & Ribbon supaya sentiasa responsif
  const bind = (el, fn) => { if (el) el.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); fn(ev); }; };
  bind(document.getElementById('vc-top-btn'), () => { api.curTab().space = 'model'; api.zoomExtents(); api.syncUI(); });
  bind(document.getElementById('nav-ze'), () => { api.curTab().space = 'model'; api.zoomExtents(); api.syncUI(); });
  bind(document.getElementById('nav-zin'), () => { const t = api.curTab(); t.space = 'model'; t.cam.zoom = Math.min(20, t.cam.zoom * 1.25); api.syncUI(); });
  bind(document.getElementById('nav-zout'), () => { const t = api.curTab(); t.space = 'model'; t.cam.zoom = Math.max(0.0001, t.cam.zoom / 1.25); api.syncUI(); });
  document.querySelectorAll('.vc-dir').forEach(el => bind(el, () => {
    const t = api.curTab(); t.space = 'model';
    const step = 12000 / Math.max(0.2, t.cam.zoom / 0.014);
    if (el.dataset.vc === 'N') t.cam.y += step;
    if (el.dataset.vc === 'S') t.cam.y -= step;
    if (el.dataset.vc === 'E') t.cam.x += step;
    if (el.dataset.vc === 'W') t.cam.x -= step;
    api.syncUI();
  }));
  document.querySelectorAll('.sp-tab').forEach(b => bind(b, () => {
    api.curTab().space = b.dataset.space;
    scaleSel.style.display = b.dataset.space === 'layout' ? 'inline-block' : 'none';
    document.querySelectorAll('.sp-tab').forEach(x => x.classList.toggle('active', x === b));
    api.render();
  }));
  ['tb-project', 'tb-dwgno', 'tb-paper'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', () => api.render());
  });

  // Butang ringkas pada Ribbon Home (Stretch & Leader)
  const homeAnn = document.querySelector('#pane-home .rgroup:nth-child(3) .rgroup-btns');
  if (homeAnn && !homeAnn.querySelector('[data-v14]')) {
    const st = document.createElement('div');
    st.className = 'rstack';
    st.innerHTML = '<button class="rbtn" data-v14="LEADER" title="Leader Callout (LE)">↗ Lead <small>LE</small></button><button class="rbtn" data-v14="STRETCH" title="Stretch (S)">↔ Str <small>S</small></button>';
    homeAnn.appendChild(st);
    st.querySelectorAll('[data-v14]').forEach(b => b.addEventListener('click', () => { api.curTab().space = 'model'; api.startCommand(b.dataset.v14); }));
  }

  // 3. Simpanan Gaya AutoCAD (.DXF) + Silent QSAVE + Auto-Save 3 minit
  const qsave = async (forceDialog = false) => {
    const t = api.curTab();
    const dxf = api.exportDXF(t);
    const base = (t.name || 'Drawing1').replace(/\.(ncad|dxf|json)$/i, '');
    if (!forceDialog && t.filePath && /\.dxf$/i.test(t.filePath) && window.NetCadAPI?.writeDirect) {
      await window.NetCadAPI.writeDirect({ filePath: t.filePath, content: dxf });
      api.logCmd(`💾 QSAVE (DXF): ${t.filePath}`);
      return;
    }
    if (window.NetCadAPI?.saveFile) {
      const res = await window.NetCadAPI.saveFile({
        defaultName: `${base}.dxf`, content: dxf,
        filters: [{ name: 'AutoCAD DXF (*.dxf)', extensions: ['dxf'] }, { name: 'All Files', extensions: ['*'] }]
      });
      if (res) { t.name = res.name; t.filePath = res.filePath; api.syncUI(); api.logCmd(`💾 Disimpan (DXF): ${res.filePath}`); }
    } else {
      api.downloadBrowserFile(dxf, `${base}.dxf`, 'application/dxf');
      t.name = `${base}.dxf`; api.syncUI();
    }
  };
  bind(document.getElementById('btn-save'), () => qsave(false));

  setInterval(() => {
    try {
      const t = api.curTab();
      if (t.entities.length) localStorage.setItem('netcad_autosave_v14', JSON.stringify({ name: t.name, layers: t.layers, entities: t.entities, at: new Date().toLocaleTimeString('ms-MY') }));
    } catch (_) {}
  }, 180000);

  // 4. Pintasan Papan Kekunci: Ctrl+C / Ctrl+Shift+C / Ctrl+V / Ctrl+Shift+S
  const copySelection = (basePt) => {
    const t = api.curTab();
    const sel = t.entities.filter(e => t.selection.has(e.id));
    if (!sel.length) { api.logCmd('Pilih objek dahulu sebelum salin.'); return; }
    let minX = Infinity, minY = Infinity;
    for (const e of sel) { const bb = api.getEntityBounds(e); minX = Math.min(minX, bb.minX); minY = Math.min(minY, bb.minY); }
    clip = { base: basePt || { x: minX, y: minY }, items: sel.map(e => structuredClone(e)) };
    api.logCmd(`📋 ${sel.length} objek disalin ke papan klip (Ctrl+V untuk tampal).`);
  };

  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT') return;
    const k = e.key.toLowerCase();
    if (e.ctrlKey && e.shiftKey && k === 's') { e.preventDefault(); e.stopImmediatePropagation(); qsave(true); }
    else if (e.ctrlKey && e.shiftKey && k === 'c') { e.preventDefault(); e.stopImmediatePropagation(); api.startCommand('COPYBASE'); }
    else if (e.ctrlKey && !e.shiftKey && k === 'c') { e.preventDefault(); e.stopImmediatePropagation(); copySelection(null); }
    else if (e.ctrlKey && !e.shiftKey && k === 'v') { e.preventDefault(); e.stopImmediatePropagation(); api.startCommand('PASTE'); }
  }, true);

  // 5. OSNAP Tambahan: INT (Intersection) & PER (Perpendicular)
  const extraSnap = (wx, wy, best, tol) => {
    let bestD = best ? Math.hypot(wx - best.x, wy - best.y) : tol;
    const segs = [];
    const t = api.curTab();
    for (const e of t.entities) {
      if (!api.getLayer(e.layer).visible) continue;
      const bb = api.getEntityBounds(e);
      if (wx < bb.minX - tol * 4 || wx > bb.maxX + tol * 4 || wy < bb.minY - tol * 4 || wy > bb.maxY + tol * 4) continue;
      for (const [a, b] of api.entityToSegments(e)) { segs.push({ id: e.id, a, b }); if (segs.length >= 60) break; }
      if (segs.length >= 60) break;
    }
    // INT
    for (let i = 0; i < segs.length; i++) {
      for (let j = i + 1; j < segs.length; j++) {
        if (segs[i].id === segs[j].id) continue;
        const p = api.lineIntersect(segs[i].a, segs[i].b, segs[j].a, segs[j].b, false);
        if (p) {
          const d = Math.hypot(wx - p.x, wy - p.y);
          if (d < bestD) { bestD = d; best = { x: p.x, y: p.y, kind: 'INT' }; }
        }
      }
    }
    // PER dari titik rujukan terakhir
    const c = api.getCmd();
    const base = c.pts?.length ? c.pts[c.pts.length - 1] : null;
    if (base) {
      for (const s of segs) {
        const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, l2 = dx * dx + dy * dy;
        if (l2 < 1e-6) continue;
        const u = ((base.x - s.a.x) * dx + (base.y - s.a.y) * dy) / l2;
        if (u >= 0 && u <= 1) {
          const fx = s.a.x + u * dx, fy = s.a.y + u * dy;
          const d = Math.hypot(wx - fx, wy - fy);
          if (d < bestD) { bestD = d; best = { x: fx, y: fy, kind: 'PER' }; }
        }
      }
    }
    return best;
  };

  // 6. Pelaksanaan Stretch, LayIso, SelectSimilar & Leader
  const inBox = (x, y, b) => x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY;
  const doStretch = (box, dx, dy) => {
    const t = api.curTab();
    api.pushUndo();
    let count = 0;
    for (const e of t.entities) {
      const lay = api.getLayer(e.layer);
      if (!lay.visible || lay.locked) continue;
      if (e.type === 'line') {
        const i1 = inBox(e.x1, e.y1, box), i2 = inBox(e.x2, e.y2, box);
        if (i1) { e.x1 += dx; e.y1 += dy; }
        if (i2) { e.x2 += dx; e.y2 += dy; }
        if (i1 || i2) count++;
      } else if (e.type === 'polyline') {
        let hit = false;
        for (const p of e.pts) if (inBox(p.x, p.y, box)) { p.x += dx; p.y += dy; hit = true; }
        if (hit) count++;
      } else if (e.type === 'rect' || e.type === 'hatch') {
        const a = inBox(e.x, e.y, box), b = inBox(e.x + e.w, e.y, box), c = inBox(e.x + e.w, e.y + e.h, box), d = inBox(e.x, e.y + e.h, box);
        if (a && b && c && d) { e.x += dx; e.y += dy; count++; }
        else if (b || c) { e.w = Math.max(10, e.w + dx); if (c && d) e.h = Math.max(10, e.h + dy); count++; }
        else if (a || d) { e.x += dx; e.w = Math.max(10, e.w - dx); count++; }
      } else if (e.type === 'block' || e.type === 'text') {
        if (inBox(e.x, e.y, box)) { e.x += dx; e.y += dy; count++; }
      } else if (e.type === 'circle' || e.type === 'arc') {
        if (inBox(e.cx, e.cy, box)) { e.cx += dx; e.cy += dy; count++; }
      }
    }
    api.logCmd(`↔ STRETCH: ${count} objek diregangkan (dX=${dx.toFixed(0)}, dY=${dy.toFixed(0)} mm).`);
    api.syncUI();
  };

  const isolateLayers = (keepSet) => {
    const t = api.curTab();
    t._prevVis = t.layers.map(l => ({ name: l.name, visible: l.visible }));
    for (const l of t.layers) l.visible = keepSet.has(l.name);
    api.logCmd(`👁 LAYISO: Hanya lapisan [${[...keepSet].join(', ')}] dipaparkan. Taip LAYUNISO untuk pulihkan.`);
    api.syncUI();
  };

  const selectSimilarFrom = (ref) => {
    const t = api.curTab();
    let n = 0;
    for (const e of t.entities) {
      const l = api.getLayer(e.layer);
      if (!l.visible || l.locked) continue;
      const same = e.type === ref.type && e.layer === ref.layer && (e.type !== 'block' || e.name === ref.name);
      if (same) { t.selection.add(e.id); n++; }
    }
    api.logCmd(`☑ SELECTSIMILAR: ${n} objek sejenis dipilih.`);
    api.updatePropsPanel();
    api.render();
  };

  const createLeader = (p1, p2, label) => {
    const t = api.curTab();
    const right = p2.x >= p1.x;
    const landLen = Math.max(2500, Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.45);
    const p3 = { x: p2.x + (right ? landLen : -landLen), y: p2.y };
    const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    const aLen = 750;
    api.pushUndo();
    t.entities.push(
      { id: api.nextId(), type: 'polyline', layer: 'DIM', pts: [p1, p2, p3], closed: false },
      { id: api.nextId(), type: 'line', layer: 'DIM', x1: p1.x, y1: p1.y, x2: p1.x + Math.cos(ang + 0.42) * aLen, y2: p1.y + Math.sin(ang + 0.42) * aLen },
      { id: api.nextId(), type: 'line', layer: 'DIM', x1: p1.x, y1: p1.y, x2: p1.x + Math.cos(ang - 0.42) * aLen, y2: p1.y + Math.sin(ang - 0.42) * aLen },
      { id: api.nextId(), type: 'text', layer: 'TEXT', x: right ? p2.x + 250 : p3.x + 150, y: p2.y + 260, h: 460, rot: 0, text: label }
    );
    api.syncUI();
  };

  // 7. Render Layout1 (A3 Sheet) dengan Title Block Tanpa Bertindih + Kunci Skala Rasmi
  const renderLayout = (W, H) => {
    const t = api.curTab(), ctx = api.ctx;
    scaleSel.style.display = 'inline-block';
    ctx.fillStyle = '#252a34'; ctx.fillRect(0, 0, W, H);

    const sheetH = Math.max(240, H - 125);
    const sheetW = Math.min(W - 72, sheetH * 1.414);
    const sx = (W - sheetW) / 2, sy = 18, pad = 14, tbH = 46;

    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(sx + 6, sy + 6, sheetW, sheetH);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(sx, sy, sheetW, sheetH);
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.strokeRect(sx + pad, sy + pad, sheetW - pad * 2, sheetH - pad * 2);

    const vpX = sx + pad + 6, vpY = sy + pad + 6, vpW = sheetW - (pad + 6) * 2, vpH = sheetH - (pad + 6) * 2 - tbH - 6;
    ctx.lineWidth = 1; ctx.strokeStyle = '#475569'; ctx.strokeRect(vpX, vpY, vpW, vpH);

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const e of t.entities) {
      if (!api.getLayer(e.layer).visible) continue;
      const bb = api.getEntityBounds(e);
      minX = Math.min(minX, bb.minX); minY = Math.min(minY, bb.minY);
      maxX = Math.max(maxX, bb.maxX); maxY = Math.max(maxY, bb.maxY);
    }
    if (!isFinite(minX)) { minX = -20000; minY = -20000; maxX = 20000; maxY = 20000; }
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const pZoom = layoutScale > 0
      ? (sheetW / 420) / layoutScale
      : Math.min((vpW * 0.9) / Math.max(1000, maxX - minX), (vpH * 0.9) / Math.max(1000, maxY - minY));
    const pXf = (wx, wy) => ({ x: (wx - cx) * pZoom + vpX + vpW / 2, y: -(wy - cy) * pZoom + vpY + vpH / 2 });

    ctx.save(); ctx.beginPath(); ctx.rect(vpX, vpY, vpW, vpH); ctx.clip();
    for (const e of t.entities) {
      const lay = api.getLayer(e.layer);
      if (!lay.visible) continue;
      const pLay = { ...lay, color: ['#ffffff', '#f8fafc', '#e2e8f0'].includes(lay.color) ? '#0f172a' : lay.color };
      api.drawEntity(ctx, e, pLay, false, pXf, pZoom);
    }
    ctx.restore();

    const tbY = vpY + vpH + 6, c1 = vpX + vpW * 0.46, c2 = vpX + vpW * 0.72;
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5; ctx.strokeRect(vpX, tbY, vpW, tbH);
    ctx.beginPath(); ctx.moveTo(c1, tbY); ctx.lineTo(c1, tbY + tbH); ctx.moveTo(c2, tbY); ctx.lineTo(c2, tbY + tbH); ctx.stroke();

    const drawCell = (lbl, val, x, w, font) => {
      ctx.save(); ctx.beginPath(); ctx.rect(x + 3, tbY, Math.max(10, w - 6), tbH); ctx.clip();
      ctx.fillStyle = '#475569'; ctx.font = 'bold 8.5px Arial'; ctx.fillText(lbl, x + 7, tbY + 13);
      ctx.fillStyle = '#0f172a'; ctx.font = font; ctx.fillText(val, x + 7, tbY + 32);
      ctx.restore();
    };
    const proj = (document.getElementById('tb-project')?.value || 'LUKISAN KEJURUTERAAN').trim();
    const dwgNo = (document.getElementById('tb-dwgno')?.value || 'NC-001').trim();
    const paper = (document.getElementById('tb-paper')?.value || 'A3').trim();
    const scTxt = layoutScale > 0 ? `1:${layoutScale}` : 'NTS';
    drawCell('TAJUK PROJEK', proj, vpX, c1 - vpX, 'bold 10px Arial');
    drawCell('NO. LUKISAN', dwgNo, c1, c2 - c1, 'bold 9.5px Arial');
    drawCell('KERTAS / SKALA / TARIKH', `${paper} • ${scTxt} • ${new Date().toLocaleDateString('ms-MY')}`, c2, (vpX + vpW) - c2, 'bold 9px Arial');
  };

  return {
    qsave, extraSnap, renderLayout,
    beginVerbNoun: (target) => {
      api.setLastCmd(target);
      api.setCmd({ name: 'VERB_SELECT', step: 0, pts: [], temp: null, data: { target } });
      api.setPrompt(`${target} — Klik objek untuk dipilih, kemudian tekan Enter/Space/Klik Kanan:`);
    },
    startCommand: (name) => {
      const t = api.curTab();
      if (name === 'QSAVE') { qsave(false); return true; }
      if (name === 'SAVEAS') { qsave(true); return true; }
      if (name === 'RECOVER') {
        const raw = localStorage.getItem('netcad_autosave_v14');
        if (!raw) { api.logCmd('Tiada data Auto-Save ditemui.'); return true; }
        const d = JSON.parse(raw);
        api.pushUndo(); t.layers = d.layers; t.entities = d.entities; t.name = d.name;
        api.logCmd(`♻ Dipulihkan daripada Auto-Save (${d.at}).`); api.syncUI(); api.zoomExtents(); return true;
      }
      if (name === 'LAYUNISO') {
        if (t._prevVis) t._prevVis.forEach(p => { const l = t.layers.find(x => x.name === p.name); if (l) l.visible = p.visible; });
        else t.layers.forEach(l => { l.visible = true; });
        api.logCmd('👁 LAYUNISO: Semua lapisan dipulihkan.'); api.syncUI(); return true;
      }
      if (name === 'LAYISO') {
        if (t.selection.size) { isolateLayers(new Set(t.entities.filter(e => t.selection.has(e.id)).map(e => e.layer))); return true; }
        api.setCmd({ name: 'LAYISO', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt('LAYISO — Klik objek pada lapisan yang ingin diasingkan:'); return true;
      }
      if (name === 'LAYOFF') {
        api.setCmd({ name: 'LAYOFF', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt('LAYOFF — Klik objek untuk sembunyikan lapisannya (Esc tamat):'); return true;
      }
      if (name === 'SELECTSIMILAR') {
        if (t.selection.size) { const first = t.entities.find(e => t.selection.has(e.id)); if (first) selectSimilarFrom(first); return true; }
        api.setCmd({ name: 'SELECTSIMILAR', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt('SELECTSIMILAR — Klik satu objek contoh untuk pilih semua sejenis:'); return true;
      }
      if (name === 'STRETCH') {
        api.setLastCmd('STRETCH');
        api.setCmd({ name: 'STRETCH', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt('STRETCH — Klik bucu 1 kotak Crossing (kawasan hujung yang hendak diregang):'); return true;
      }
      if (name === 'LEADER') {
        api.setLastCmd('LEADER');
        api.setCmd({ name: 'LEADER', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt('LEADER — Klik hujung anak panah (titik sasaran):'); return true;
      }
      if (name === 'COPYBASE') {
        if (!t.selection.size) { api.logCmd('COPYBASE: Pilih objek dahulu.'); return true; }
        api.setCmd({ name: 'COPYBASE', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt('COPYBASE — Klik titik asas (Base Point) untuk salinan:'); return true;
      }
      if (name === 'PASTE') {
        if (!clip.items.length) { api.logCmd('Papan klip kosong. Gunakan Ctrl+C dahulu.'); return true; }
        api.setCmd({ name: 'PASTE', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt(`PASTE (${clip.items.length} objek) — Klik lokasi untuk tampal:`); return true;
      }
      return false;
    },
    handlePoint: (pt) => {
      const t = api.curTab(), c = api.getCmd();
      if (c.name === 'VERB_SELECT') {
        const hit = api.hitTestEntity(pt.x, pt.y);
        if (hit) { if (t.selection.has(hit.id)) t.selection.delete(hit.id); else t.selection.add(hit.id); api.updatePropsPanel(); }
        return true;
      }
      if (c.name === 'LAYISO') { const hit = api.hitTestEntity(pt.x, pt.y); if (hit) { isolateLayers(new Set([hit.layer])); api.cancelCommand(); } return true; }
      if (c.name === 'LAYOFF') { const hit = api.hitTestEntity(pt.x, pt.y); if (hit) { api.getLayer(hit.layer).visible = false; api.logCmd(`🚫 Lapisan ${hit.layer} ditutup.`); api.syncUI(); } return true; }
      if (c.name === 'SELECTSIMILAR') { const hit = api.hitTestEntity(pt.x, pt.y); if (hit) { selectSimilarFrom(hit); api.cancelCommand(); } return true; }
      if (c.name === 'COPYBASE') { copySelection(pt); api.cancelCommand(); return true; }
      if (c.name === 'PASTE') {
        const dx = pt.x - clip.base.x, dy = pt.y - clip.base.y;
        api.pushUndo();
        for (const item of clip.items) {
          const cl = structuredClone(item); cl.id = api.nextId();
          api.transformEntity(cl, (x, y) => ({ x: x + dx, y: y + dy }));
          t.entities.push(cl);
        }
        api.logCmd(`📌 Ditampal ${clip.items.length} objek.`); api.syncUI(); api.cancelCommand(); return true;
      }
      if (c.name === 'STRETCH') {
        c.pts.push(pt);
        if (c.pts.length === 1) api.setPrompt('STRETCH — Klik bucu bertentangan kotak Crossing:');
        else if (c.pts.length === 2) {
          c.data.box = { minX: Math.min(c.pts[0].x, c.pts[1].x), maxX: Math.max(c.pts[0].x, c.pts[1].x), minY: Math.min(c.pts[0].y, c.pts[1].y), maxY: Math.max(c.pts[0].y, c.pts[1].y) };
          api.setPrompt('STRETCH — Klik titik asas (Base Point):');
        } else if (c.pts.length === 3) api.setPrompt('STRETCH — Klik titik destinasi regangan (atau taip jarak mm):');
        else { doStretch(c.data.box, pt.x - c.pts[2].x, pt.y - c.pts[2].y); api.cancelCommand(); }
        return true;
      }
      if (c.name === 'LEADER') {
        if (c.pts.length === 0) { c.pts.push(pt); api.setPrompt('LEADER — Klik titik siku / hujung teks:'); }
        else if (c.pts.length === 1) { c.pts.push(pt); api.setPrompt('LEADER — Taip teks label callout & tekan Enter:'); api.cmdInput.focus(); }
        return true;
      }
      return false;
    },
    handleEmptyEnter: () => {
      const c = api.getCmd();
      if (c.name === 'VERB_SELECT') {
        const target = c.data.target;
        if (!api.curTab().selection.size) { api.logCmd(`${target}: Tiada objek dipilih.`); api.cancelCommand(); return true; }
        api.cancelCommand(false);
        api.startCommand(target);
        return true;
      }
      return false;
    },
    handleEnter: (txt) => {
      const c = api.getCmd();
      if (c.name === 'LEADER' && c.pts.length === 2) {
        createLeader(c.pts[0], c.pts[1], txt);
        api.cancelCommand();
        return true;
      }
      return false;
    },
    drawPreview: (ctx) => {
      if (api.curTab().space === 'model') scaleSel.style.display = 'none';
      const sn = api.getActiveSnap();
      if (sn && (sn.kind === 'INT' || sn.kind === 'PER')) {
        const sp = api.worldToScreen(sn.x, sn.y);
        ctx.save(); ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2;
        if (sn.kind === 'INT') {
          ctx.beginPath(); ctx.moveTo(sp.x - 6, sp.y - 6); ctx.lineTo(sp.x + 6, sp.y + 6); ctx.moveTo(sp.x + 6, sp.y - 6); ctx.lineTo(sp.x - 6, sp.y + 6); ctx.stroke();
        } else {
          ctx.beginPath(); ctx.moveTo(sp.x - 6, sp.y + 6); ctx.lineTo(sp.x + 6, sp.y + 6); ctx.moveTo(sp.x, sp.y + 6); ctx.lineTo(sp.x, sp.y - 6); ctx.stroke();
        }
        ctx.fillStyle = '#facc15'; ctx.font = 'bold 10px Consolas'; ctx.fillText(sn.kind, sp.x + 9, sp.y - 7);
        ctx.restore();
      }
      const c = api.getCmd(), ms = api.getMouseScreen();
      if (!ms.inside || !c.name) return;
      const cur = api.getEffectivePoint(), sc = api.worldToScreen(cur.x, cur.y);
      ctx.save();
      if (c.name === 'STRETCH' && c.pts.length === 1) {
        const a = api.worldToScreen(c.pts[0].x, c.pts[0].y);
        ctx.fillStyle = 'rgba(34,197,94,0.16)'; ctx.strokeStyle = '#22c55e'; ctx.setLineDash([5, 4]);
        ctx.fillRect(Math.min(a.x, sc.x), Math.min(a.y, sc.y), Math.abs(sc.x - a.x), Math.abs(sc.y - a.y));
        ctx.strokeRect(Math.min(a.x, sc.x), Math.min(a.y, sc.y), Math.abs(sc.x - a.x), Math.abs(sc.y - a.y));
      } else if (c.name === 'STRETCH' && c.pts.length === 3) {
        const a = api.worldToScreen(c.pts[2].x, c.pts[2].y);
        ctx.strokeStyle = '#38bdf8'; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(sc.x, sc.y); ctx.stroke();
      } else if (c.name === 'LEADER' && c.pts.length === 1) {
        const a = api.worldToScreen(c.pts[0].x, c.pts[0].y);
        ctx.strokeStyle = '#facc15'; ctx.setLineDash([5, 3]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(sc.x, sc.y); ctx.stroke();
      } else if (c.name === 'PASTE' && clip.items.length) {
        ctx.strokeStyle = '#38bdf8'; ctx.strokeRect(sc.x - 14, sc.y - 14, 28, 28);
      }
      ctx.restore();
    }
  };
}
