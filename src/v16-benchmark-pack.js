import { TRAFFIC_BLOCKS } from './blocks.js';

// 1. Pustaka Penuh Blok Trafik Pintar & Skematik Elektrik (Benchmark Kinrara)
const BENCHMARK_BLOCKS = {
  'POLE-VERT-3.5M': { label: 'Vertical Pole 3.5M', defaultLayer: 'TL-POLE', primitives: [{ kind: 'circle', x: 0, y: 0, r: 520 }] },
  'POLE-OH-6.5M': { label: 'Overhead Pole 6.5M', defaultLayer: 'TL-POLE', primitives: [{ kind: 'rect', x: -550, y: -550, w: 1100, h: 1100 }, { kind: 'circle', x: 0, y: 0, r: 440 }] },
  'POLE-EXT-6M': { label: 'Extended Pole 6M', defaultLayer: 'TL-POLE', primitives: [{ kind: 'line', x1: 0, y1: 680, x2: -620, y2: -480 }, { kind: 'line', x1: -620, y1: -480, x2: 620, y2: -480 }, { kind: 'line', x1: 620, y1: -480, x2: 0, y2: 680 }, { kind: 'circle', x: 0, y: -120, r: 340 }] },
  'CABLE-PIT': { label: 'Cable Pit (JB)', defaultLayer: 'TL-CABLE-PWR', primitives: [{ kind: 'rect', x: -340, y: -340, w: 680, h: 680 }, { kind: 'line', x1: -340, y1: -340, x2: 340, y2: 340 }, { kind: 'line', x1: -340, y1: 340, x2: 340, y2: -340 }] },
  'RADAR-FUSION': { label: 'Radar Fusion', defaultLayer: 'TL-SENSOR-AI', primitives: [{ kind: 'rect', x: -420, y: -420, w: 840, h: 840 }, { kind: 'line', x1: -360, y1: 340, x2: 360, y2: 340 }, { kind: 'line', x1: -360, y1: 340, x2: 0, y2: -340 }, { kind: 'line', x1: 360, y1: 340, x2: 0, y2: -340 }] },
  'COUNTDOWN-800': { label: 'Countdown 800MM', defaultLayer: 'TL-CONTROLLER', primitives: [{ kind: 'rect', x: -480, y: -560, w: 960, h: 1120 }, { kind: 'line', x1: 0, y1: -560, x2: 0, y2: 560 }, { kind: 'text', x: 0, y: -120, h: 460, text: '88' }] },
  'PTZ-CAM': { label: 'PTZ Camera', defaultLayer: 'TL-POLE', primitives: [{ kind: 'circle', x: 0, y: 0, r: 420 }, { kind: 'line', x1: -420, y1: 0, x2: 420, y2: 0 }, { kind: 'line', x1: 0, y1: 0, x2: 0, y2: -560 }] },
  'SABER-LIGHT': { label: 'Saber Lights', defaultLayer: 'TL-CABLE-FO', primitives: [{ kind: 'rect', x: -120, y: -1400, w: 240, h: 2800 }, { kind: 'line', x1: 0, y1: -1400, x2: 0, y2: 1400 }] },
  'AI-PANEL': { label: 'AI Panel', defaultLayer: 'TL-DUCT', primitives: [{ kind: 'rect', x: -650, y: -480, w: 1300, h: 960 }, { kind: 'text', x: 0, y: -120, h: 420, text: 'AI' }] },
  'ASPECT-3X300': { label: 'Aspect 3x300mm', defaultLayer: 'TEXT', primitives: [{ kind: 'rect', x: -600, y: -1650, w: 1200, h: 3300 }, { kind: 'circle', x: 0, y: 1000, r: 420 }, { kind: 'circle', x: 0, y: 0, r: 420 }, { kind: 'circle', x: 0, y: -1000, r: 420 }] },
  // Simbol Skematik Elektrik
  'EL-RCCB': { label: 'RCCB / MCB', defaultLayer: 'TL-CABLE-PWR', primitives: [{ kind: 'line', x1: 0, y1: 900, x2: 0, y2: 300 }, { kind: 'line', x1: 0, y1: 300, x2: -380, y2: -300 }, { kind: 'line', x1: 0, y1: -300, x2: 0, y2: -900 }, { kind: 'circle', x: 0, y: 300, r: 90 }, { kind: 'circle', x: 0, y: -300, r: 90 }] },
  'EL-OU-RELAY': { label: 'O/U Voltage Relay', defaultLayer: 'TL-CABLE-PWR', primitives: [{ kind: 'rect', x: -900, y: -550, w: 1800, h: 1100 }, { kind: 'text', x: 0, y: -140, h: 460, text: 'O/U' }] },
  'EL-TRANS': { label: '1.5kVA Transformer', defaultLayer: 'TL-CABLE-PWR', primitives: [{ kind: 'circle', x: 0, y: 380, r: 520 }, { kind: 'circle', x: 0, y: -380, r: 520 }] },
  'EL-METER': { label: 'TNB kWh Meter', defaultLayer: 'TL-FEEDER', primitives: [{ kind: 'circle', x: 0, y: 0, r: 750 }, { kind: 'text', x: 0, y: -220, h: 650, text: 'M' }] },
  'EL-SPD': { label: 'Surge Protector SPD', defaultLayer: 'TL-CABLE-PWR', primitives: [{ kind: 'rect', x: -800, y: -600, w: 1600, h: 1200 }, { kind: 'text', x: 0, y: -140, h: 460, text: 'SPD' }] },
  'EL-EARTH': { label: 'Earthing Rod / Bar', defaultLayer: 'TL-CABLE-FO', primitives: [{ kind: 'line', x1: 0, y1: 700, x2: 0, y2: 0 }, { kind: 'line', x1: -650, y1: 0, x2: 650, y2: 0 }, { kind: 'line', x1: -420, y1: -260, x2: 420, y2: -260 }, { kind: 'line', x1: -200, y1: -520, x2: 200, y2: -520 }] },
  'EL-POE': { label: 'PoE Switch', defaultLayer: 'TL-DUCT', primitives: [{ kind: 'rect', x: -1600, y: -550, w: 3200, h: 1100 }, { kind: 'text', x: 0, y: -140, h: 420, text: 'POE SW' }] },
  'EL-AI-EDGE': { label: 'AI Edge Computer', defaultLayer: 'TL-DUCT', primitives: [{ kind: 'rect', x: -1400, y: -900, w: 2800, h: 1800 }, { kind: 'text', x: 0, y: -150, h: 440, text: 'AI EDGE' }] },
  'EL-ROUTER': { label: '4G Router', defaultLayer: 'TL-DUCT', primitives: [{ kind: 'rect', x: -1100, y: -600, w: 2200, h: 1200 }, { kind: 'text', x: 0, y: -140, h: 380, text: '4G RTR' }] }
};
Object.assign(TRAFFIC_BLOCKS, BENCHMARK_BLOCKS);

export function initNetCadV16(api) {
  Object.assign(api.ALIASES, {
    ML: 'MLINE', MLINE: 'MLINE',
    ED: 'DDEDIT', DDEDIT: 'DDEDIT',
    B: 'BLOCK', BLOCK: 'BLOCK',
    YBOX: 'YELLOWBOX', YELLOWBOX: 'YELLOWBOX',
    GRASS: 'GRASS',
    TB: 'TITLEBLOCK', TITLEBLOCK: 'TITLEBLOCK'
  });

  // Helper pastikan data Multi-Layout & Title Block Rasmi wujud pada setiap tab
  const ensureLayoutState = (t) => {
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
        project: (document.getElementById('tb-project')?.value || 'JALAN KINRARA 5A - JALAN BK 5A/1').trim(),
        drawn: 'HAZIQ', checked: 'AMIR', approved: 'JEFRIDDIN',
        date: new Date().toLocaleDateString('ms-MY')
      };
    }
    return t.layouts.find(x => x.id === t.activeLayoutId) || t.layouts[0];
  };

  // 2. Suntik Bar Multi-Layout & Butang Title Block Rasmi
  const spTabs = document.querySelector('.space-tabs');
  const layoutBar = document.createElement('span');
  layoutBar.style.cssText = 'display:inline-flex;align-items:center;gap:4px;margin-left:4px';
  const renderSpaceControls = () => {
    if (!spTabs) return;
    const t = api.curTab();
    ensureLayoutState(t);
    // Sorok butang layout1 asal v1.0 dan guna bar Multi-Layout dinamik
    spTabs.querySelectorAll('.sp-tab[data-space="layout"]').forEach(el => { el.style.display = 'none'; });
    layoutBar.innerHTML = '';
    for (const lay of t.layouts) {
      const b = document.createElement('button');
      b.className = 'sp-tab' + (t.space === 'layout' && t.activeLayoutId === lay.id ? ' active' : '');
      b.textContent = lay.name;
      b.onclick = () => {
        t.space = 'layout'; t.activeLayoutId = lay.id;
        spTabs.querySelector('.sp-tab[data-space="model"]')?.classList.remove('active');
        renderSpaceControls(); api.render();
      };
      layoutBar.appendChild(b);
    }
    const addB = document.createElement('button');
    addB.className = 'sp-tab'; addB.title = 'Tambah Layout Baharu'; addB.textContent = '+';
    addB.onclick = () => {
      const n = t.layouts.length + 1;
      const name = prompt('Nama Layout Baharu:', `Layout${n} (Helaian ${n})`);
      if (!name) return;
      const id = `layout${Date.now()}`;
      t.layouts.push({ id, name, scale: 0, title: name.toUpperCase(), dwgNo: `DWG-00${n}` });
      t.space = 'layout'; t.activeLayoutId = id;
      renderSpaceControls(); api.render();
    };
    layoutBar.appendChild(addB);

    const tbB = document.createElement('button');
    tbB.className = 'sp-tab'; tbB.style.color = '#fde68a'; tbB.textContent = '📋 Title Block';
    tbB.onclick = () => openTitleBlockModal();
    layoutBar.appendChild(tbB);
  };
  if (spTabs) {
    spTabs.appendChild(layoutBar);
    spTabs.querySelector('.sp-tab[data-space="model"]')?.addEventListener('click', () => {
      api.curTab().space = 'model'; renderSpaceControls(); api.render();
    });
    renderSpaceControls();
  }

  // 3. Tambah Tab Ribbon Khas "Skematik & Blok Pro" + Butang ML/B/ED/YBOX
  const rTabs = document.querySelector('.ribbon-tabs');
  const rBody = document.querySelector('.ribbon-body');
  if (rTabs && rBody && !document.getElementById('pane-bench')) {
    const tBtn = document.createElement('button');
    tBtn.className = 'rtab'; tBtn.dataset.tab = 'bench'; tBtn.textContent = 'Skematik & Blok Pro';
    rTabs.appendChild(tBtn);

    const pane = document.createElement('div');
    pane.className = 'ribbon-pane hidden'; pane.id = 'pane-bench';
    const mkGrp = (title, items, attr) => `<div class="rgroup"><div class="rgroup-btns">${
      items.map(([k, lbl]) => `<button class="rbtn" ${attr}="${k}">${lbl}</button>`).join('')
    }</div><div class="rgroup-title">${title}</div></div>`;

    pane.innerHTML =
      mkGrp('Alat AutoCAD Pro', [['MLINE', '═ Paip ML'], ['YELLOWBOX', '☒ YellowBox'], ['GRASS', '🌿 Rumput'], ['BLOCK', '📦 Blok (B)'], ['DDEDIT', '✎ Teks (ED)'], ['TITLEBLOCK', '📋 TitleBlk']], 'data-v16cmd') +
      mkGrp('Pelan Tapak (Kinrara)', [['POLE-VERT-3.5M', '○ Pole 3.5m'], ['POLE-OH-6.5M', '回 OH 6.5m'], ['POLE-EXT-6M', '△ Ext 6m'], ['CABLE-PIT', '☒ Cable Pit'], ['RADAR-FUSION', '▽ Radar'], ['COUNTDOWN-800', '88 CD800'], ['PTZ-CAM', '◉ PTZ'], ['SABER-LIGHT', '▮ Saber'], ['AI-PANEL', '▣ AI Panel'], ['ASPECT-3X300', '🚦 Aspect']], 'data-v16blk') +
      mkGrp('Skematik Elektrik 8G', [['EL-RCCB', '⚡ RCCB'], ['EL-OU-RELAY', 'O/U Relay'], ['EL-TRANS', '⧗ 1.5kVA'], ['EL-METER', 'Ⓜ Meter'], ['EL-SPD', '🛡 SPD'], ['EL-EARTH', '⏚ Earth'], ['EL-POE', '🔌 PoE SW'], ['EL-AI-EDGE', '🖥 AI Edge'], ['EL-ROUTER', '📡 4G Rtr']], 'data-v16blk');

    rBody.appendChild(pane);
    tBtn.addEventListener('click', () => {
      document.querySelectorAll('.rtab').forEach(b => b.classList.toggle('active', b === tBtn));
      document.querySelectorAll('.ribbon-pane').forEach(p => p.classList.toggle('hidden', p !== pane));
    });
    pane.querySelectorAll('[data-v16cmd]').forEach(b => b.addEventListener('click', () => {
      api.curTab().space = 'model'; api.startCommand(b.dataset.v16cmd);
    }));
    pane.querySelectorAll('[data-v16blk]').forEach(b => b.addEventListener('click', () => {
      api.curTab().space = 'model'; api.startCommand('INSERT_BLOCK', { blockName: b.dataset.v16blk, rot: 0 });
    }));
  }

  // 4. Modal Suntingan Title Block Rasmi & Suntingan Teks (ED / Double-Click)
  const openModal = (title, fields, onSave) => {
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:120;display:flex;align-items:center;justify-content:center';
    const box = document.createElement('div');
    box.style.cssText = 'background:#1b2029;border:1px solid #38bdf8;border-radius:8px;padding:14px;width:420px;max-width:92vw;color:#e2e8f0;font-size:12px';
    box.innerHTML = `<div style="font-weight:700;color:#38bdf8;margin-bottom:10px">${title}</div>` +
      fields.map(f => `<label style="display:block;margin-bottom:7px"><span style="display:block;color:#94a3b8;font-size:10.5px;margin-bottom:2px">${f.label}</span><input data-fk="${f.key}" value="${String(f.val ?? '').replace(/"/g, '&quot;')}" style="width:100%;box-sizing:border-box;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:4px;padding:5px 7px;font-size:12px"/></label>`).join('') +
      `<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px"><button data-act="cancel" style="padding:5px 12px;background:#334155;color:#fff;border:none;border-radius:4px;cursor:pointer">Batal</button><button data-act="ok" style="padding:5px 14px;background:#0ea5e9;color:#fff;border:none;border-radius:4px;font-weight:600;cursor:pointer">Simpan</button></div>`;
    ov.appendChild(box);
    document.body.appendChild(ov);
    box.querySelector('input')?.focus();
    const close = () => ov.remove();
    box.querySelector('[data-act="cancel"]').onclick = close;
    box.querySelector('[data-act="ok"]').onclick = () => {
      const out = {};
      box.querySelectorAll('[data-fk]').forEach(inp => { out[inp.dataset.fk] = inp.value; });
      onSave(out); close();
    };
  };

  const openTitleBlockModal = () => {
    const t = api.curTab(), lay = ensureLayoutState(t), m = t.tbMeta;
    openModal(`📋 Title Block Rasmi — ${lay.name}`, [
      { key: 'project', label: 'Nama Projek (PROJECT)', val: m.project },
      { key: 'title', label: 'Tajuk Helaian Ini (TITLE)', val: lay.title },
      { key: 'dwgNo', label: 'No. Lukisan (DWG. NO)', val: lay.dwgNo },
      { key: 'contractor', label: 'Electrical Contractor', val: m.contractor },
      { key: 'manufacture', label: 'Manufacture / Syarikat (Guna | untuk baris baru)', val: m.manufacture.replace(/\n/g, ' | ') },
      { key: 'drawn', label: 'Dilukis Oleh (DRAWN)', val: m.drawn },
      { key: 'checked', label: 'Disemak Oleh (CHECKED)', val: m.checked },
      { key: 'approved', label: 'Diluluskan Oleh (APPROVED)', val: m.approved },
      { key: 'date', label: 'Tarikh (DATE)', val: m.date }
    ], (d) => {
      m.project = d.project; lay.title = d.title; lay.dwgNo = d.dwgNo;
      m.contractor = d.contractor; m.manufacture = d.manufacture.replace(/\s*\|\s*/g, '\n');
      m.drawn = d.drawn; m.checked = d.checked; m.approved = d.approved; m.date = d.date;
      const pEl = document.getElementById('tb-project'); if (pEl) pEl.value = m.project;
      const dEl = document.getElementById('tb-dwgno'); if (dEl) dEl.value = lay.dwgNo;
      api.render(); api.logCmd('📋 Maklumat Title Block rasmi dikemas kini.');
    });
  };

  const editTextEntity = (ent) => {
    openModal('✎ Sunting Teks (DDEDIT)', [
      { key: 'text', label: 'Kandungan Teks', val: ent.text },
      { key: 'h', label: 'Tinggi Teks (mm)', val: ent.h || 500 },
      { key: 'rot', label: 'Sudut Putaran (darjah, cth 0 atau 90)', val: ent.rot || 0 }
    ], (d) => {
      api.pushUndo();
      ent.text = d.text || ent.text;
      ent.h = Math.max(50, parseFloat(d.h) || ent.h || 500);
      ent.rot = parseFloat(d.rot) || 0;
      api.syncUI();
      api.logCmd(`✎ Teks dikemas kini: "${ent.text}" (H=${ent.h}mm, Rot=${ent.rot}°)`);
    });
  };

  // Double-click teks pada kanvas untuk sunting terus seperti AutoCAD
  api.canvas.addEventListener('dblclick', (ev) => {
    const t = api.curTab();
    if (t.space !== 'model' || api.getCmd().name) return;
    const rect = api.canvas.getBoundingClientRect();
    const w = api.screenToWorld(ev.clientX - rect.left, ev.clientY - rect.top);
    const hit = api.hitTestEntity(w.x, w.y);
    if (hit && hit.type === 'text') editTextEntity(hit);
  });

  // 5. Enjin MLINE (Paip Berganda), Yellow Box, Grass Hatch & Cipta Blok (B)
  const buildOffsetChain = (pts, halfW) => {
    const segs = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1].x - pts[i].x, dy = pts[i + 1].y - pts[i].y, l = Math.hypot(dx, dy) || 1;
      const nx = (-dy / l) * halfW, ny = (dx / l) * halfW;
      segs.push([{ x: pts[i].x + nx, y: pts[i].y + ny }, { x: pts[i + 1].x + nx, y: pts[i + 1].y + ny }]);
    }
    if (!segs.length) return [];
    const out = [segs[0][0]];
    for (let i = 0; i < segs.length - 1; i++) {
      const a1 = segs[i][0], a2 = segs[i][1], b1 = segs[i + 1][0], b2 = segs[i + 1][1];
      const den = (a1.x - a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x - b2.x);
      if (Math.abs(den) > 1e-4) {
        const px = ((a1.x * a2.y - a1.y * a2.x) * (b1.x - b2.x) - (a1.x - a2.x) * (b1.x * b2.y - b1.y * b2.x)) / den;
        const py = ((a1.x * a2.y - a1.y * a2.x) * (b1.y - b2.y) - (a1.y - a2.y) * (b1.x * b2.y - b1.y * b2.x)) / den;
        if (Math.hypot(px - a2.x, py - a2.y) < Math.abs(halfW) * 4) { out.push({ x: px, y: py }); continue; }
      }
      out.push(a2);
    }
    out.push(segs[segs.length - 1][1]);
    return out;
  };

  const finishMline = (pts, width) => {
    if (pts.length < 2) return;
    const t = api.curTab();
    api.pushUndo();
    t.entities.push(
      { id: api.nextId(), type: 'polyline', layer: t.activeLayer, pts: buildOffsetChain(pts, width / 2), closed: false },
      { id: api.nextId(), type: 'polyline', layer: t.activeLayer, pts: buildOffsetChain(pts, -width / 2), closed: false }
    );
    api.logCmd(`═ MLINE (${width}mm, ${pts.length} bucu) dilukis.`);
    api.syncUI();
  };

  const createCustomBlock = (basePt, name) => {
    const t = api.curTab();
    const sel = t.entities.filter(e => t.selection.has(e.id));
    if (!sel.length) return;
    const prims = [];
    for (const e of sel) {
      if (e.type === 'line') prims.push({ kind: 'line', x1: e.x1 - basePt.x, y1: e.y1 - basePt.y, x2: e.x2 - basePt.x, y2: e.y2 - basePt.y });
      else if (e.type === 'rect') prims.push({ kind: 'rect', x: e.x - basePt.x, y: e.y - basePt.y, w: e.w, h: e.h });
      else if (e.type === 'circle') prims.push({ kind: 'circle', x: e.cx - basePt.x, y: e.cy - basePt.y, r: e.r });
      else if (e.type === 'text') prims.push({ kind: 'text', x: e.x - basePt.x, y: e.y - basePt.y, h: e.h, text: e.text });
      else if (e.type === 'polyline') {
        for (const [a, b] of api.entityToSegments(e)) prims.push({ kind: 'line', x1: a.x - basePt.x, y1: a.y - basePt.y, x2: b.x - basePt.x, y2: b.y - basePt.y });
      }
    }
    const key = name.trim().toUpperCase().replace(/\s+/g, '-');
    TRAFFIC_BLOCKS[key] = { label: name.trim(), defaultLayer: t.activeLayer, primitives: prims };
    api.pushUndo();
    t.entities = t.entities.filter(e => !t.selection.has(e.id));
    t.entities.push({ id: api.nextId(), type: 'block', layer: t.activeLayer, name: key, x: basePt.x, y: basePt.y, scale: 1, rot: 0 });
    t.selection.clear();
    api.logCmd(`📦 Blok baharu "${key}" dicipta (${prims.length} geometri). Guna Copy atau Insert untuk guna semula.`);
    api.syncUI();
  };

  // 6. Paparan Layout A3 Rasmi (Format Penyerahan Kontraktor / JKR — Tiada Teks Bertindih)
  const renderOfficialLayout = (W, H) => {
    const t = api.curTab(), ctx = api.ctx;
    const lay = ensureLayoutState(t), m = t.tbMeta;
    const scaleSel = document.getElementById('layout-scale-sel');
    if (scaleSel) {
      scaleSel.style.display = 'inline-block';
      lay.scale = parseInt(scaleSel.value, 10) || 0;
    }

    ctx.fillStyle = '#252a34'; ctx.fillRect(0, 0, W, H);
    const sheetH = Math.max(260, H - 120), sheetW = Math.min(W - 64, sheetH * 1.414);
    const sx = (W - sheetW) / 2, sy = 16, pad = 12, tbH = 68;

    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(sx + 6, sy + 6, sheetW, sheetH);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(sx, sy, sheetW, sheetH);
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.strokeRect(sx + pad, sy + pad, sheetW - pad * 2, sheetH - pad * 2);

    const vpX = sx + pad + 5, vpY = sy + pad + 5, vpW = sheetW - (pad + 5) * 2, vpH = sheetH - (pad + 5) * 2 - tbH - 5;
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
    const pZoom = lay.scale > 0 ? (sheetW / 420) / lay.scale : Math.min((vpW * 0.92) / Math.max(1000, maxX - minX), (vpH * 0.92) / Math.max(1000, maxY - minY));
    const pXf = (wx, wy) => ({ x: (wx - cx) * pZoom + vpX + vpW / 2, y: -(wy - cy) * pZoom + vpY + vpH / 2 });

    ctx.save(); ctx.beginPath(); ctx.rect(vpX, vpY, vpW, vpH); ctx.clip();
    for (const e of t.entities) {
      const ly = api.getLayer(e.layer);
      if (!ly.visible) continue;
      const pLay = { ...ly, color: ['#ffffff', '#f8fafc', '#e2e8f0'].includes(ly.color) ? '#0f172a' : ly.color };
      api.drawEntity(ctx, e, pLay, false, pXf, pZoom);
    }
    ctx.restore();

    // Title Block 4 Lajur Rasmi (Contractor | Manufacture | Project & Title | Drawn/Checked/Approved/Scale/DwgNo)
    const tbY = vpY + vpH + 5;
    const c1 = vpX + vpW * 0.16, c2 = vpX + vpW * 0.41, c3 = vpX + vpW * 0.74;
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.4; ctx.strokeRect(vpX, tbY, vpW, tbH);
    ctx.beginPath();
    ctx.moveTo(c1, tbY); ctx.lineTo(c1, tbY + tbH);
    ctx.moveTo(c2, tbY); ctx.lineTo(c2, tbY + tbH);
    ctx.moveTo(c3, tbY); ctx.lineTo(c3, tbY + tbH);
    ctx.moveTo(c2, tbY + tbH * 0.45); ctx.lineTo(c3, tbY + tbH * 0.45);
    ctx.moveTo(c3, tbY + tbH * 0.33); ctx.lineTo(vpX + vpW, tbY + tbH * 0.33);
    ctx.moveTo(c3, tbY + tbH * 0.66); ctx.lineTo(vpX + vpW, tbY + tbH * 0.66);
    ctx.stroke();

    const cell = (x, y, w, h, lbl, lines, bold = true) => {
      ctx.save(); ctx.beginPath(); ctx.rect(x + 2, y + 1, Math.max(8, w - 4), Math.max(8, h - 2)); ctx.clip();
      ctx.fillStyle = '#475569'; ctx.font = 'bold 7.5px Arial'; ctx.fillText(lbl, x + 5, y + 10);
      ctx.fillStyle = '#0f172a'; ctx.font = (bold ? 'bold ' : '') + '8.5px Arial';
      lines.forEach((ln, i) => ctx.fillText(ln, x + 5, y + 21 + i * 10));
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

  return {
    renderLayout: renderOfficialLayout,
    startCommand: (name) => {
      if (name === 'TITLEBLOCK') { openTitleBlockModal(); return true; }
      if (name === 'DDEDIT') {
        api.setCmd({ name: 'DDEDIT', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt('DDEDIT (ED) — Klik mana-mana teks untuk sunting (atau klik 2 kali terus pada teks):');
        return true;
      }
      if (name === 'MLINE') {
        api.setLastCmd('MLINE');
        api.setCmd({ name: 'MLINE', step: 0, pts: [], temp: null, data: { width: 350 } });
        api.setPrompt('MLINE (W=350mm) — Taip lebar mm & Enter, atau klik titik mula laluan paip berganda:');
        return true;
      }
      if (name === 'YELLOWBOX') {
        api.setLastCmd('YELLOWBOX');
        api.setCmd({ name: 'YELLOWBOX', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt('YELLOWBOX — Klik bucu 1 Petak Kuning:');
        return true;
      }
      if (name === 'GRASS') {
        api.setLastCmd('GRASS');
        api.setCmd({ name: 'GRASS', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt('GRASS HATCH — Klik bucu 1 kawasan rumput/landskap:');
        return true;
      }
      if (name === 'BLOCK') {
        if (!api.curTab().selection.size) { api.logCmd('BLOCK (B): Pilih objek dahulu sebelum tukar ke Blok.'); return true; }
        api.setCmd({ name: 'BLOCK', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt('BLOCK (B) — Klik titik asas (Base Point) bagi blok baharu:');
        return true;
      }
      return false;
    },
    handlePoint: (pt) => {
      const t = api.curTab(), c = api.getCmd();
      if (c.name === 'DDEDIT') {
        const hit = api.hitTestEntity(pt.x, pt.y);
        if (hit && hit.type === 'text') { editTextEntity(hit); api.cancelCommand(); }
        else api.logCmd('DDEDIT: Klik tepat pada objek teks.');
        return true;
      }
      if (c.name === 'MLINE') {
        c.pts.push(pt);
        api.setPrompt(`MLINE (W=${c.data.width}mm, ${c.pts.length} titik) — Klik bucu seterusnya, atau Enter/Klik Kanan untuk tamat:`);
        return true;
      }
      if (c.name === 'YELLOWBOX' || c.name === 'GRASS') {
        c.pts.push(pt);
        if (c.pts.length === 1) { api.setPrompt(`${c.name} — Klik bucu bertentangan:`); return true; }
        const x = Math.min(c.pts[0].x, pt.x), y = Math.min(c.pts[0].y, pt.y);
        const w = Math.abs(pt.x - c.pts[0].x), h = Math.abs(pt.y - c.pts[0].y);
        api.pushUndo();
        if (c.name === 'YELLOWBOX') {
          t.entities.push(
            { id: api.nextId(), type: 'rect', layer: 'TL-LOOP', x, y, w, h, color: '#facc15' },
            { id: api.nextId(), type: 'line', layer: 'TL-LOOP', x1: x, y1: y, x2: x + w, y2: y + h, color: '#facc15' },
            { id: api.nextId(), type: 'line', layer: 'TL-LOOP', x1: x, y1: y + h, x2: x + w, y2: y, color: '#facc15' }
          );
        } else {
          const sp = Math.max(1800, Math.min(w, h) / 4);
          for (let gx = x + sp * 0.5; gx < x + w - sp * 0.3; gx += sp) {
            for (let gy = y + sp * 0.5; gy < y + h - sp * 0.3; gy += sp) {
              t.entities.push({ id: api.nextId(), type: 'text', layer: 'TL-CABLE-FO', x: gx, y: gy, h: 480, rot: 0, text: 'v', color: '#22c55e' });
            }
          }
        }
        api.syncUI(); api.cancelCommand(); return true;
      }
      if (c.name === 'BLOCK') {
        const bName = prompt('Nama Blok Baharu (cth: TIANG-KHAS):', 'BLOK-CUSTOM-1');
        if (bName) createCustomBlock(pt, bName);
        api.cancelCommand();
        return true;
      }
      return false;
    },
    handleEmptyEnter: () => {
      const c = api.getCmd();
      if (c.name === 'MLINE') { finishMline(c.pts, c.data.width); api.cancelCommand(); return true; }
      return false;
    },
    handleEnter: (txt) => {
      const c = api.getCmd();
      if (c.name === 'MLINE' && !c.pts.length && !isNaN(parseFloat(txt))) {
        c.data.width = Math.max(50, parseFloat(txt));
        api.setPrompt(`MLINE (W=${c.data.width}mm) — Klik titik mula laluan paip berganda:`);
        return true;
      }
      return false;
    },
    drawPreview: (ctx) => {
      const c = api.getCmd(), ms = api.getMouseScreen();
      if (!ms.inside || !c.name) return;
      const cur = api.getEffectivePoint();
      if (c.name === 'MLINE' && c.pts.length) {
        const pts = [...c.pts, cur];
        ctx.save(); ctx.strokeStyle = '#f97316'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 3]);
        for (const side of [c.data.width / 2, -c.data.width / 2]) {
          const ch = buildOffsetChain(pts, side);
          ctx.beginPath();
          ch.forEach((p, i) => { const s = api.worldToScreen(p.x, p.y); if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y); });
          ctx.stroke();
        }
        ctx.restore();
      } else if ((c.name === 'YELLOWBOX' || c.name === 'GRASS') && c.pts.length === 1) {
        const a = api.worldToScreen(c.pts[0].x, c.pts[0].y), b = api.worldToScreen(cur.x, cur.y);
        ctx.save(); ctx.strokeStyle = c.name === 'YELLOWBOX' ? '#facc15' : '#22c55e'; ctx.setLineDash([5, 3]);
        ctx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
        ctx.restore();
      }
    }
  };
}
