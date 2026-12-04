import { TRAFFIC_BLOCKS } from './blocks.js';

const DICT = [
  ['Simulasi Kinrara 5A', 'Kinrara 5A Sim'],
  ['Skematik & Blok Pro', 'Schematic & Pro Blocks'],
  ['Kerja Berat & Plot', 'Heavy-Duty & Plot'],
  ['Alat AutoCAD Pro', 'AutoCAD Pro Tools'],
  ['Pelan Tapak (Kinrara)', 'Site Plan (Kinrara)'],
  ['Skematik Elektrik 8G', '8G Electrical Schematic'],
  ['Tapak, Geometri & Trafik', 'Site, Geometry & Traffic'],
  ['Layout1 (Pelan Tapak)', 'Layout1 (Site Plan)'],
  ['Layout2 (Skematik 8G)', 'Layout2 (8G Schematic)'],
  ['Skala: Auto Fit', 'Scale: Auto Fit'],
  ['Skala 1:', 'Scale 1:'],
  ['Baru', 'New'], ['Buka', 'Open'], ['Simpan', 'Save'],
  ['Padam', 'Erase'], ['Salin', 'Copy'], ['Gerak', 'Move'],
  ['Putar', 'Rotate'], ['Cermin', 'Mirror'], ['Skala', 'Scale'],
  ['Lapisan', 'Layers'], ['Sifat Objek', 'Properties'],
  ['Muat Turun & Kemaskini', 'Download & Update'],
  ['Semak Kemaskini', 'Check Updates'],
  ['Paip ML', 'Pipe ML'], ['Rumput', 'Grass'], ['Blok (B)', 'Block (B)'],
  ['Teks (ED)', 'Text (ED)'], ['Garisan', 'Line'], ['Bulatan', 'Circle'],
  ['Segi Empat', 'Rectangle'], ['Lengkok', 'Arc'], ['Teks', 'Text'],
  ['Dimensi', 'Dimension'], ['dipilih', 'selected'],
  ['Taip arahan', 'Type command']
];

export function initNetCadV18(api) {
  let lang = localStorage.getItem('netcad_lang') || 'bm';
  const tr = (bm, en) => (lang === 'en' ? en : bm);

  Object.assign(api.ALIASES, {
    XREF: 'XREF', XR: 'XREF', IMAGEATTACH: 'XREF',
    ALIGN: 'ALIGN', AL: 'ALIGN',
    PEDIT: 'PEDIT', PE: 'PEDIT',
    DIVIDE: 'DIVIDE', DIV: 'DIVIDE',
    MEASURE: 'MEASURE', ME: 'MEASURE',
    HATCHPRO: 'HATCHPRO', HP: 'HATCHPRO',
    UCS: 'UCS',
    PHASING: 'PHASING', PHASEGEN: 'PHASING', ASPECT: 'PHASING',
    LANG: 'LANG', LANGUAGE: 'LANG'
  });

  // 1. Sistem Dwibahasa BM <-> EN (tanpa rosakkan struktur DOM)
  const translateStr = (s, toEn) => {
    let out = s;
    for (const [bm, en] of DICT) {
      out = toEn ? out.split(bm).join(en) : out.split(en).join(bm);
    }
    return out;
  };

  const applyLanguage = (newLang, silent = false) => {
    lang = newLang === 'en' ? 'en' : 'bm';
    localStorage.setItem('netcad_lang', lang);
    const btn = document.getElementById('btn-lang-toggle');
    if (btn) btn.textContent = lang === 'en' ? '🌐 EN' : '🌐 BM';

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const p = node.parentElement;
      if (!p || ['SCRIPT', 'STYLE', 'CANVAS'].includes(p.tagName)) continue;
      if (p.closest('#cmd-log')) continue;
      const val = node.nodeValue;
      if (!val || !val.trim()) continue;
      if (!p.dataset.bmText && node === p.firstChild && p.childNodes.length === 1) {
        p.dataset.bmText = val;
      }
      if (lang === 'bm' && p.dataset.bmText && p.childNodes.length === 1) {
        node.nodeValue = p.dataset.bmText;
      } else {
        const next = translateStr(val, lang === 'en');
        if (next !== val) node.nodeValue = next;
      }
    }
    const ci = document.getElementById('cmd-input');
    if (ci) {
      ci.placeholder = tr(
        'Taip arahan (L, PL, M, S, ML, ED, B, XREF, AL, PE, DIV, ME, HP, UCS, PHASING, PLOT)...',
        'Type command (L, PL, M, S, ML, ED, B, XREF, AL, PE, DIV, ME, HP, UCS, PHASING, PLOT)...'
      );
    }
    if (!silent) api.logCmd(tr('🌐 Bahasa antaramuka ditukar ke Bahasa Melayu.', '🌐 Interface language switched to English.'));
  };

  // Helper Modal
  const makeModal = (title, bodyHtml, w = 440) => {
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.68);z-index:140;display:flex;align-items:center;justify-content:center';
    const box = document.createElement('div');
    box.style.cssText = `background:#1b2029;border:1px solid #38bdf8;border-radius:8px;padding:14px;width:${w}px;max-width:94vw;max-height:88vh;overflow:auto;color:#e2e8f0;font-size:12px`;
    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><strong style="color:#38bdf8;font-size:13px">${title}</strong><button data-close style="background:none;border:none;color:#94a3b8;font-size:16px;cursor:pointer">✕</button></div>${bodyHtml}`;
    ov.appendChild(box);
    document.body.appendChild(ov);
    const close = () => ov.remove();
    box.querySelector('[data-close]').onclick = close;
    return { box, close };
  };

  // 2. XREF Manager (DXF Reference & Image Underlay)
  const parseSimpleDxf = (txt) => {
    const lines = txt.replace(/\r/g, '').split('\n');
    const prims = [];
    let i = 0;
    const nextPair = () => (i + 1 < lines.length ? [lines[i++].trim(), lines[i++].trim()] : null);
    while (i < lines.length) {
      const p = nextPair();
      if (!p) break;
      if (p[0] === '0' && ['LINE', 'CIRCLE', 'LWPOLYLINE'].includes(p[1])) {
        const type = p[1], g = { pts: [] };
        let curX = null;
        while (i < lines.length) {
          const code = lines[i].trim(), val = (lines[i + 1] || '').trim();
          if (code === '0') break;
          i += 2;
          const n = parseFloat(val);
          if (type === 'LINE') {
            if (code === '10') g.x1 = n; else if (code === '20') g.y1 = n;
            else if (code === '11') g.x2 = n; else if (code === '21') g.y2 = n;
          } else if (type === 'CIRCLE') {
            if (code === '10') g.cx = n; else if (code === '20') g.cy = n; else if (code === '40') g.r = n;
          } else if (type === 'LWPOLYLINE') {
            if (code === '10') curX = n;
            else if (code === '20' && curX !== null) { g.pts.push({ x: curX, y: n }); curX = null; }
            else if (code === '70') g.closed = (parseInt(val, 10) & 1) === 1;
          }
        }
        if (type === 'LINE' && isFinite(g.x1) && isFinite(g.x2)) prims.push({ type, ...g });
        else if (type === 'CIRCLE' && isFinite(g.cx) && isFinite(g.r)) prims.push({ type, ...g });
        else if (type === 'LWPOLYLINE' && g.pts.length > 1) prims.push({ type, ...g });
      }
    }
    return prims;
  };

  const openXrefModal = () => {
    const t = api.curTab();
    if (!t.xrefs) t.xrefs = [];
    const { box, close } = makeModal(tr('📎 Pengurus XREF & Imej Latar', '📎 XREF & Image Underlay Manager'), `
      <div style="display:flex;gap:8px;margin-bottom:10px">
        <button id="xr-add-dxf" style="flex:1;padding:7px;background:#0ea5e9;color:#fff;border:none;border-radius:4px;font-weight:600;cursor:pointer">+ ${tr('Lampir DXF (XREF)', 'Attach DXF (XREF)')}</button>
        <button id="xr-add-img" style="flex:1;padding:7px;background:#8b5cf6;color:#fff;border:none;border-radius:4px;font-weight:600;cursor:pointer">+ ${tr('Lampir Imej Tapak', 'Attach Site Image')}</button>
      </div>
      <div style="font-size:11px;color:#94a3b8;margin-bottom:8px">${tr('Tip: Guna arahan AL (ALIGN) tanpa pilih objek untuk jajar & skala XREF/Imej mengikut ukuran sebenar.', 'Tip: Run AL (ALIGN) with no selection to align & scale the active XREF/Image to real road dimensions.')}</div>
      <div id="xr-list"></div>`, 460);

    const listEl = box.querySelector('#xr-list');
    const renderList = () => {
      if (!t.xrefs.length) {
        listEl.innerHTML = `<div style="padding:12px;text-align:center;color:#64748b;border:1px dashed #334155;border-radius:6px">${tr('Tiada XREF atau Imej latar dilampirkan.', 'No XREF or Image underlay attached.')}</div>`;
        return;
      }
      listEl.innerHTML = t.xrefs.map((x, idx) => `
        <div style="background:#0f172a;border:1px solid #334155;border-radius:6px;padding:8px;margin-bottom:6px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px">
            <strong>${x.kind === 'img' ? '🖼' : '📐'} ${x.name}</strong>
            <div style="display:flex;gap:5px">
              <button data-vis="${idx}" style="padding:2px 7px;background:#334155;color:#fff;border:none;border-radius:4px;cursor:pointer">${x.visible ? '👁' : '🚫'}</button>
              <button data-del="${idx}" style="padding:2px 7px;background:#dc2626;color:#fff;border:none;border-radius:4px;cursor:pointer">✕</button>
            </div>
          </div>
          <label style="display:flex;align-items:center;gap:8px;font-size:11px;color:#94a3b8">${tr('Kelegapan (Fade):', 'Opacity:')}
            <input type="range" min="10" max="100" value="${Math.round(x.opacity * 100)}" data-op="${idx}" style="flex:1"/>
            <span>${Math.round(x.opacity * 100)}%</span></label>
        </div>`).join('');
      listEl.querySelectorAll('[data-vis]').forEach(b => b.onclick = () => { const x = t.xrefs[b.dataset.vis]; x.visible = !x.visible; renderList(); api.render(); });
      listEl.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { t.xrefs.splice(b.dataset.del, 1); renderList(); api.render(); });
      listEl.querySelectorAll('[data-op]').forEach(inp => inp.oninput = () => { const x = t.xrefs[inp.dataset.op]; x.opacity = inp.value / 100; inp.nextElementSibling.textContent = inp.value + '%'; api.render(); });
    };
    renderList();

    const pickFile = (accept, onLoad) => {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = accept;
      inp.onchange = () => { if (inp.files?.[0]) onLoad(inp.files[0]); };
      inp.click();
    };
    box.querySelector('#xr-add-dxf').onclick = () => pickFile('.dxf', (f) => {
      const r = new FileReader();
      r.onload = () => {
        const prims = parseSimpleDxf(String(r.result || ''));
        t.xrefs.push({ id: Date.now(), kind: 'dxf', name: f.name, prims, x: 0, y: 0, scale: 1, rot: 0, opacity: 0.45, visible: true });
        api.logCmd(tr(`📎 XREF DXF "${f.name}" dilampirkan (${prims.length} entiti terkunci).`, `📎 DXF XREF "${f.name}" attached (${prims.length} locked entities).`));
        renderList(); api.render();
      };
      r.readAsText(f);
    });
    box.querySelector('#xr-add-img').onclick = () => pickFile('image/*', (f) => {
      const r = new FileReader();
      r.onload = () => {
        const img = new Image();
        img.onload = () => {
          const wWorld = 50000;
          const hWorld = wWorld * (img.height / Math.max(1, img.width));
          t.xrefs.push({ id: Date.now(), kind: 'img', name: f.name, img, x: t.cam.x - wWorld / 2, y: t.cam.y - hWorld / 2, w: wWorld, h: hWorld, scale: 1, rot: 0, opacity: 0.5, visible: true });
          api.logCmd(tr(`🖼 Imej latar "${f.name}" dilampirkan. Guna AL (ALIGN) untuk jajar skala.`, `🖼 Image underlay "${f.name}" attached. Use AL (ALIGN) to match scale.`));
          renderList(); api.render();
        };
        img.src = r.result;
      };
      r.readAsDataURL(f);
    });
  };

  // 3. ALIGN (2-Titik Putar + Skala untuk Objek Pilihan atau XREF)
  const applyAlign = (s1, d1, s2, d2) => {
    const t = api.curTab();
    const ang1 = Math.atan2(s2.y - s1.y, s2.x - s1.x);
    const ang2 = Math.atan2(d2.y - d1.y, d2.x - d1.x);
    const dAng = ang2 - ang1;
    const len1 = Math.hypot(s2.x - s1.x, s2.y - s1.y);
    const len2 = Math.hypot(d2.x - d1.x, d2.y - d1.y);
    const doScale = len1 > 1e-3 && confirm(tr(
      `Skalakan objek mengikut jarak titik jajar? (Faktor: ${(len2 / len1).toFixed(3)}x)`,
      `Scale objects based on alignment points? (Factor: ${(len2 / len1).toFixed(3)}x)`
    ));
    const scl = doScale ? len2 / len1 : 1;
    const cos = Math.cos(dAng) * scl, sin = Math.sin(dAng) * scl;
    const xfPt = (x, y) => {
      const rx = x - s1.x, ry = y - s1.y;
      return { x: d1.x + rx * cos - ry * sin, y: d1.y + rx * sin + ry * cos };
    };

    const sel = t.entities.filter(e => t.selection.has(e.id));
    if (sel.length) {
      api.pushUndo();
      for (const e of sel) {
        api.transformEntity(e, xfPt);
        if (e.type === 'circle' || e.type === 'arc') e.r *= scl;
        if (e.type === 'block') { e.scale = (e.scale || 1) * scl; e.rot = ((e.rot || 0) + (dAng * 180) / Math.PI) % 360; }
        if (e.type === 'text') { e.h = (e.h || 400) * scl; e.rot = ((e.rot || 0) + (dAng * 180) / Math.PI) % 360; }
      }
      api.logCmd(tr(`🧭 ALIGN: ${sel.length} objek dijajarkan (Sudut ${(dAng * 180 / Math.PI).toFixed(1)}°, Skala ${scl.toFixed(2)}x).`, `🧭 ALIGN: ${sel.length} objects aligned (Angle ${(dAng * 180 / Math.PI).toFixed(1)}°, Scale ${scl.toFixed(2)}x).`));
      api.syncUI();
    } else if (t.xrefs?.length) {
      const xr = [...t.xrefs].reverse().find(x => x.visible) || t.xrefs[t.xrefs.length - 1];
      const np = xfPt(xr.x, xr.y);
      xr.x = np.x; xr.y = np.y; xr.scale = (xr.scale || 1) * scl; xr.rot = (xr.rot || 0) + dAng;
      api.logCmd(tr(`🧭 ALIGN: XREF "${xr.name}" dijajarkan tepat.`, `🧭 ALIGN: XREF "${xr.name}" aligned.`));
      api.render();
    }
  };

  // 4. PEDIT (PE) — Sunting Polyline & Ketebalan Global (Global Width)
  const openPeditModal = (ent) => {
    const t = api.curTab();
    if (ent.type === 'line') {
      api.pushUndo();
      const idx = t.entities.indexOf(ent);
      ent = { id: ent.id, type: 'polyline', layer: ent.layer, pts: [{ x: ent.x1, y: ent.y1 }, { x: ent.x2, y: ent.y2 }], closed: false, width: 0 };
      if (idx >= 0) t.entities[idx] = ent;
    }
    const { box, close } = makeModal(tr('✏ PEDIT — Sunting Polyline', '✏ PEDIT — Polyline Edit'), `
      <label style="display:block;margin-bottom:8px"><span style="color:#94a3b8;font-size:10.5px">${tr('Ketebalan Global (Global Width mm, 0 = biasa):', 'Global Width (mm, 0 = normal):')}</span>
        <input id="pe-w" type="number" min="0" step="50" value="${ent.width || 0}" style="width:100%;box-sizing:border-box;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:4px;padding:6px;margin-top:3px"/></label>
      <label style="display:flex;align-items:center;gap:6px;margin-bottom:8px"><input type="checkbox" id="pe-cl" ${ent.closed ? 'checked' : ''}/> ${tr('Tutup Poligon (Closed Polyline)', 'Closed Polyline')}</label>
      <label style="display:flex;align-items:center;gap:6px;margin-bottom:10px"><input type="checkbox" id="pe-sub"/> ${tr('Tambah bucu tengah pada setiap segmen', 'Insert midpoint vertex on each segment')}</label>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button id="pe-ok" style="padding:6px 14px;background:#0ea5e9;color:#fff;border:none;border-radius:4px;font-weight:600;cursor:pointer">${tr('Guna', 'Apply')}</button>
      </div>`, 380);
    box.querySelector('#pe-ok').onclick = () => {
      api.pushUndo();
      ent.width = Math.max(0, parseFloat(box.querySelector('#pe-w').value) || 0);
      ent.closed = box.querySelector('#pe-cl').checked;
      if (box.querySelector('#pe-sub').checked && ent.pts.length >= 2) {
        const np = [];
        for (let i = 0; i < ent.pts.length - 1; i++) {
          np.push(ent.pts[i], { x: (ent.pts[i].x + ent.pts[i + 1].x) / 2, y: (ent.pts[i].y + ent.pts[i + 1].y) / 2 });
        }
        np.push(ent.pts[ent.pts.length - 1]);
        ent.pts = np;
      }
      api.syncUI();
      api.logCmd(tr(`✏ PEDIT: Width=${ent.width}mm, Closed=${ent.closed ? 'Ya' : 'Tidak'}.`, `✏ PEDIT: Width=${ent.width}mm, Closed=${ent.closed ? 'Yes' : 'No'}.`));
      close();
    };
  };

  // 5. DIVIDE (DIV) & MEASURE (ME)
  const openDivMeasureModal = (mode, ent) => {
    const segs = api.entityToSegments(ent);
    if (!segs.length) return;
    let totalLen = 0;
    for (const [a, b] of segs) totalLen += Math.hypot(b.x - a.x, b.y - a.y);
    const blkOpts = ['<option value="">— ' + tr('Penanda Titik (×)', 'Point Marker (×)') + ' —</option>',
      ...Object.keys(TRAFFIC_BLOCKS).map(k => `<option value="${k}">${k} (${TRAFFIC_BLOCKS[k].label || k})</option>`)].join('');
    const isDiv = mode === 'DIVIDE';
    const { box, close } = makeModal(isDiv ? tr('➗ DIVIDE — Bahagi Sekata', '➗ DIVIDE — Equal Segments') : tr('📏 MEASURE — Jarak Tetap', '📏 MEASURE — Fixed Interval'), `
      <div style="font-size:11px;color:#38bdf8;margin-bottom:8px">${tr('Panjang laluan:', 'Path length:')} ${(totalLen / 1000).toFixed(2)} m (${totalLen.toFixed(0)} mm)</div>
      <label style="display:block;margin-bottom:8px"><span style="color:#94a3b8;font-size:10.5px">${isDiv ? tr('Bilangan bahagian sekata:', 'Number of equal segments:') : tr('Jarak selang (mm, cth 30000 = 30m):', 'Interval spacing (mm, e.g. 30000 = 30m):')}</span>
        <input id="dm-val" type="number" min="1" value="${isDiv ? 4 : Math.max(1000, Math.round(totalLen / 5))}" style="width:100%;box-sizing:border-box;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:4px;padding:6px;margin-top:3px"/></label>
      <label style="display:block;margin-bottom:8px"><span style="color:#94a3b8;font-size:10.5px">${tr('Objek diletakkan:', 'Object to place:')}</span>
        <select id="dm-blk" style="width:100%;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:4px;padding:6px;margin-top:3px">${blkOpts}</select></label>
      <label style="display:flex;align-items:center;gap:6px;margin-bottom:10px"><input type="checkbox" id="dm-rot" checked/> ${tr('Selaraskan putaran blok mengikut sudut laluan', 'Align block rotation with path angle')}</label>
      <div style="display:flex;justify-content:flex-end"><button id="dm-go" style="padding:6px 14px;background:#0ea5e9;color:#fff;border:none;border-radius:4px;font-weight:600;cursor:pointer">${tr('Letak', 'Place')}</button></div>`, 400);

    box.querySelector('#dm-go').onclick = () => {
      const val = parseFloat(box.querySelector('#dm-val').value);
      if (!val || val <= 0) return;
      const blk = box.querySelector('#dm-blk').value;
      const alignRot = box.querySelector('#dm-rot').checked;
      const dists = [];
      if (isDiv) {
        const n = Math.min(200, Math.max(2, Math.floor(val)));
        for (let k = 1; k < n; k++) dists.push((totalLen * k) / n);
      } else {
        for (let d = val; d < totalLen - 1 && dists.length < 250; d += val) dists.push(d);
      }
      const sampleAt = (target) => {
        let acc = 0;
        for (const [a, b] of segs) {
          const l = Math.hypot(b.x - a.x, b.y - a.y);
          if (acc + l >= target && l > 1e-6) {
            const u = (target - acc) / l;
            return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, rot: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
          }
          acc += l;
        }
        return null;
      };
      const t = api.curTab();
      api.pushUndo();
      let placed = 0;
      for (const d of dists) {
        const pt = sampleAt(d);
        if (!pt) continue;
        if (blk) {
          t.entities.push({ id: api.nextId(), type: 'block', layer: TRAFFIC_BLOCKS[blk]?.defaultLayer || t.activeLayer, name: blk, x: pt.x, y: pt.y, scale: 1, rot: alignRot ? pt.rot : 0 });
        } else {
          const s = 300;
          t.entities.push(
            { id: api.nextId(), type: 'line', layer: t.activeLayer, x1: pt.x - s, y1: pt.y - s, x2: pt.x + s, y2: pt.y + s },
            { id: api.nextId(), type: 'line', layer: t.activeLayer, x1: pt.x - s, y1: pt.y + s, x2: pt.x + s, y2: pt.y - s }
          );
        }
        placed++;
      }
      api.syncUI();
      api.logCmd(tr(`📍 ${mode}: ${placed} penanda/blok diletakkan sepanjang laluan.`, `📍 ${mode}: ${placed} markers/blocks placed along path.`));
      close();
    };
  };

  // 6. Hatch Poligon Penuh (SOLID, ANSI31, CROSS)
  const buildPatternHatch = (pts, pat, spacing, color) => {
    const t = api.curTab();
    const angles = pat === 'CROSS' ? [Math.PI / 4, -Math.PI / 4] : [Math.PI / 4];
    for (const ang of angles) {
      const c = Math.cos(-ang), s = Math.sin(-ang);
      const rPts = pts.map(p => ({ x: p.x * c - p.y * s, y: p.x * s + p.y * c }));
      let minY = Infinity, maxY = -Infinity;
      rPts.forEach(p => { minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); });
      const step = Math.max(spacing, (maxY - minY) / 140);
      for (let y = minY + step * 0.5; y < maxY; y += step) {
        const xs = [];
        for (let i = 0; i < rPts.length; i++) {
          const a = rPts[i], b = rPts[(i + 1) % rPts.length];
          if ((a.y <= y && b.y > y) || (b.y <= y && a.y > y)) {
            xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y));
          }
        }
        xs.sort((a, b) => a - b);
        const ci = Math.cos(ang), si = Math.sin(ang);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const x1 = xs[k] * ci - y * si, y1 = xs[k] * si + y * ci;
          const x2 = xs[k + 1] * ci - y * si, y2 = xs[k + 1] * si + y * ci;
          t.entities.push({ id: api.nextId(), type: 'line', layer: t.activeLayer, x1, y1, x2, y2, color });
        }
      }
    }
  };

  const openHatchProModal = (pts) => {
    const { box, close } = makeModal(tr('🎨 Hatch Poligon Pro', '🎨 Pro Polygon Hatch'), `
      <label style="display:block;margin-bottom:8px"><span style="color:#94a3b8;font-size:10.5px">${tr('Corak Hatch:', 'Hatch Pattern:')}</span>
        <select id="hp-pat" style="width:100%;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:4px;padding:6px;margin-top:3px">
          <option value="SOLID">SOLID (${tr('Warna Penuh', 'Solid Fill')})</option>
          <option value="ANSI31">ANSI31 (${tr('Garisan Serong 45°', '45° Diagonal Lines')})</option>
          <option value="CROSS">CROSS (${tr('Kekisi Silang', 'Cross Hatch Grid')})</option>
        </select></label>
      <div style="display:flex;gap:8px;margin-bottom:10px">
        <label style="flex:1"><span style="color:#94a3b8;font-size:10.5px">${tr('Warna:', 'Color:')}</span>
          <input id="hp-col" type="color" value="#38bdf8" style="width:100%;height:30px;background:#0f172a;border:1px solid #334155;border-radius:4px;margin-top:3px"/></label>
        <label style="flex:1"><span style="color:#94a3b8;font-size:10.5px">${tr('Jarak / Kelegapan:', 'Spacing mm / Alpha:')}</span>
          <input id="hp-sp" type="number" value="800" min="100" step="100" style="width:100%;box-sizing:border-box;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:4px;padding:6px;margin-top:3px"/></label>
      </div>
      <div style="display:flex;justify-content:flex-end"><button id="hp-go" style="padding:6px 14px;background:#0ea5e9;color:#fff;border:none;border-radius:4px;font-weight:600;cursor:pointer">${tr('Jana Hatch', 'Apply Hatch')}</button></div>`, 380);
    box.querySelector('#hp-go').onclick = () => {
      const pat = box.querySelector('#hp-pat').value;
      const col = box.querySelector('#hp-col').value;
      const sp = Math.max(100, parseFloat(box.querySelector('#hp-sp').value) || 800);
      const t = api.curTab();
      api.pushUndo();
      const poly = { id: api.nextId(), type: 'polyline', layer: t.activeLayer, pts: pts.map(p => ({ ...p })), closed: true, color: col };
      if (pat === 'SOLID') { poly.fillColor = col; poly.fillAlpha = 0.45; }
      t.entities.push(poly);
      if (pat !== 'SOLID') buildPatternHatch(pts, pat, sp, col);
      api.syncUI();
      api.logCmd(tr(`🎨 Hatch ${pat} dijana (${pts.length} bucu).`, `🎨 ${pat} Hatch created (${pts.length} vertices).`));
      close();
    };
  };

  // 7. Penjana Phasing Diagram & Existing Aspect Interaktif
  const openPhasingModal = () => {
    const { box, close } = makeModal(tr('🚦 Penjana Phasing & Aspect Table', '🚦 Interactive Phasing & Aspect Generator'), `
      <label style="display:block;margin-bottom:8px"><span style="color:#94a3b8;font-size:10.5px">${tr('Bilangan Fasa (2 - 6):', 'Number of Phases (2 - 6):')}</span>
        <input id="ph-cnt" type="number" min="2" max="6" value="4" style="width:100%;box-sizing:border-box;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:4px;padding:6px;margin-top:3px"/></label>
      <div style="font-size:11px;color:#94a3b8;margin-bottom:4px">${tr('Kuantiti Existing Aspect (0 = sembunyi):', 'Existing Aspect Qty (0 = hide):')}</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:10px">
        ${[['1a', 2], ['1b', 2], ['1c', 1], ['1d', 1], ['2a', 1], ['2b', 1], ['2c', 1]].map(([k, v]) =>
          `<label style="font-size:10.5px">T-${k}<input data-asp="${k}" type="number" min="0" value="${v}" style="width:100%;box-sizing:border-box;background:#0f172a;color:#fff;border:1px solid #334155;border-radius:4px;padding:4px"/></label>`
        ).join('')}
      </div>
      <div style="display:flex;justify-content:flex-end"><button id="ph-go" style="padding:6px 14px;background:#10b981;color:#fff;border:none;border-radius:4px;font-weight:700;cursor:pointer">${tr('Klik Lokasi di Kanvas →', 'Pick Point on Canvas →')}</button></div>`, 430);
    box.querySelector('#ph-go').onclick = () => {
      const phases = Math.min(6, Math.max(2, parseInt(box.querySelector('#ph-cnt').value, 10) || 4));
      const aspects = [];
      box.querySelectorAll('[data-asp]').forEach(inp => {
        const q = parseInt(inp.value, 10) || 0;
        if (q > 0) aspects.push({ code: 'TYPE ' + inp.dataset.asp, qty: q, cols: inp.dataset.asp.startsWith('2') ? 2 : 1 });
      });
      close();
      api.curTab().space = 'model';
      api.setCmd({ name: 'PLACE_PHASING', step: 0, pts: [], temp: null, data: { phases, aspects } });
      api.setPrompt(tr('PHASING — Klik titik bucu kiri-atas untuk meletakkan Phasing Diagram & Aspect Table:', 'PHASING — Click top-left insertion point for Phasing Diagram & Aspect Table:'));
    };
  };

  const placePhasingTable = (pt, data) => {
    const t = api.curTab();
    const add = (e) => t.entities.push({ id: api.nextId(), ...e });
    api.pushUndo();
    const pw = 6600, ph = 6000, x0 = pt.x, y0 = pt.y - ph;
    add({ type: 'text', layer: 'TEXT', x: x0, y: y0 - 1000, h: 760, rot: 0, color: '#3b82f6', text: 'PHASING DIAGRAM' });
    for (let i = 0; i < data.phases; i++) {
      const bx = x0 + i * pw, cx = bx + pw / 2, cy = y0 + 3600;
      add({ type: 'rect', layer: 'TEXT', x: bx, y: y0, w: pw, h: ph });
      add({ type: 'line', layer: 'TEXT', x1: bx, y1: y0 + 1100, x2: bx + pw, y2: y0 + 1100 });
      add({ type: 'text', layer: 'TEXT', x: bx + 1350, y: y0 + 300, h: 520, rot: 0, color: '#22c55e', text: `PHASE ${i + 1}` });
      const dirs = [
        [bx + 600, cy + 400, cx - 400, cy + 400],
        [bx + pw - 600, cy - 400, cx + 400, cy - 400],
        [cx - 300, y0 + ph - 500, cx - 300, cy - 200],
        [cx + 400, y0 + 1400, cx + 400, cy + 500]
      ];
      dirs.forEach(([x1, y1, x2, y2], dIdx) => {
        const active = dIdx === (i % 4);
        add({ type: 'line', layer: 'TEXT', x1, y1, x2, y2, color: active ? '#22c55e' : '#ef4444' });
      });
    }
    // Aspect Table di bawah Phasing Diagram
    const ay0 = y0 - 8400;
    if (data.aspects.length) {
      add({ type: 'text', layer: 'TEXT', x: x0, y: ay0 + 6600, h: 740, rot: 0, color: '#3b82f6', text: 'EXISTING ASPECT' });
      let ax = x0;
      for (const a of data.aspects) {
        const w = a.cols === 1 ? 2100 : 3900;
        add({ type: 'rect', layer: 'TEXT', x: ax, y: ay0 + 1500, w, h: 4600 });
        for (let c = 0; c < a.cols; c++) {
          const cx = ax + 1050 + c * 1800;
          add({ type: 'circle', layer: 'TEXT', cx, cy: ay0 + 5200, r: 560, color: '#ef4444' });
          add({ type: 'circle', layer: 'TEXT', cx, cy: ay0 + 3800, r: 560, color: '#facc15' });
          add({ type: 'circle', layer: 'TEXT', cx, cy: ay0 + 2400, r: 560, color: '#22c55e' });
        }
        add({ type: 'text', layer: 'TEXT', x: ax + 100, y: ay0 + 620, h: 400, rot: 0, text: a.code });
        add({ type: 'text', layer: 'TEXT', x: ax + 100, y: ay0 + 80, h: 360, rot: 0, text: `(${a.qty} Nos)` });
        ax += w + 800;
      }
    }
    api.syncUI();
    api.logCmd(tr(`🚦 Phasing Diagram (${data.phases} fasa) & Aspect Table berjaya dijana.`, `🚦 Phasing Diagram (${data.phases} phases) & Aspect Table generated.`));
  };

  // 8. Suntik Butang Bahasa (BM/EN) & Kumpulan Alat Fasa 2 pada Ribbon
  const rightStrip = document.querySelector('.right-strip');
  if (rightStrip && !document.getElementById('btn-lang-toggle')) {
    const lb = document.createElement('button');
    lb.id = 'btn-lang-toggle';
    lb.className = 'qa-btn';
    lb.style.cssText = 'border-color:#38bdf8;color:#38bdf8;font-weight:700';
    lb.title = 'Tukar Bahasa / Switch Language (BM / EN)';
    lb.textContent = lang === 'en' ? '🌐 EN' : '🌐 BM';
    lb.onclick = () => applyLanguage(lang === 'bm' ? 'en' : 'bm');
    rightStrip.prepend(lb);
  }

  const paneBench = document.getElementById('pane-bench');
  if (paneBench && !paneBench.querySelector('[data-v18]')) {
    const g = document.createElement('div');
    g.className = 'rgroup';
    g.innerHTML = `<div class="rgroup-btns">
      <button class="rbtn" data-v18="XREF">📎 XREF</button>
      <button class="rbtn" data-v18="ALIGN">🧭 Align <small>AL</small></button>
      <button class="rbtn" data-v18="PEDIT">✏ PEdit <small>PE</small></button>
      <button class="rbtn" data-v18="DIVIDE">➗ Div</button>
      <button class="rbtn" data-v18="MEASURE">📏 Meas</button>
      <button class="rbtn" data-v18="HATCHPRO">🎨 Hatch</button>
      <button class="rbtn" data-v18="UCS">📐 UCS</button>
      <button class="rbtn" data-v18="PHASING">🚦 Phase</button>
    </div><div class="rgroup-title">Tapak, Geometri &amp; Trafik</div>`;
    paneBench.insertBefore(g, paneBench.children[1] || null);
    g.querySelectorAll('[data-v18]').forEach(b => b.addEventListener('click', () => {
      api.curTab().space = 'model';
      api.startCommand(b.dataset.v18);
    }));
  }

  // Jalankan bahasa tersimpan selepas UI selesai dimuat
  setTimeout(() => applyLanguage(lang, true), 120);

  return {
    drawUnderlay: (ctx) => {
      const t = api.curTab();
      // 1. Lukis XREF & Imej Latar di bawah entiti utama
      if (t.xrefs?.length) {
        for (const xr of t.xrefs) {
          if (!xr.visible) continue;
          ctx.save();
          ctx.globalAlpha = xr.opacity ?? 0.45;
          const sc = xr.scale || 1, rot = xr.rot || 0;
          const c = Math.cos(rot) * sc, s = Math.sin(rot) * sc;
          const mapP = (px, py) => api.worldToScreen(xr.x + px * c - py * s, xr.y + px * s + py * c);
          if (xr.kind === 'img' && xr.img) {
            const p0 = api.worldToScreen(xr.x, xr.y);
            ctx.translate(p0.x, p0.y);
            ctx.rotate(-rot);
            const wPx = xr.w * sc * t.cam.zoom, hPx = xr.h * sc * t.cam.zoom;
            ctx.drawImage(xr.img, 0, -hPx, wPx, hPx);
          } else if (xr.kind === 'dxf' && xr.prims) {
            ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1;
            ctx.beginPath();
            for (const pr of xr.prims) {
              if (pr.type === 'LINE') {
                const a = mapP(pr.x1, pr.y1), b = mapP(pr.x2, pr.y2);
                ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
              } else if (pr.type === 'LWPOLYLINE' && pr.pts.length > 1) {
                pr.pts.forEach((pt, idx) => { const sp = mapP(pt.x, pt.y); if (idx === 0) ctx.moveTo(sp.x, sp.y); else ctx.lineTo(sp.x, sp.y); });
                if (pr.closed) { const sp = mapP(pr.pts[0].x, pr.pts[0].y); ctx.lineTo(sp.x, sp.y); }
              } else if (pr.type === 'CIRCLE') {
                const cp = mapP(pr.cx, pr.cy), rr = pr.r * sc * t.cam.zoom;
                ctx.moveTo(cp.x + rr, cp.y); ctx.arc(cp.x, cp.y, rr, 0, Math.PI * 2);
              }
            }
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      // 2. Lukis isi warna penuh bagi Solid Polyline Hatch
      for (const e of t.entities) {
        if (e.type !== 'polyline' || !e.fillColor || !e.pts?.length) continue;
        if (!api.getLayer(e.layer).visible) continue;
        ctx.save();
        ctx.globalAlpha = e.fillAlpha ?? 0.45;
        ctx.fillStyle = e.fillColor;
        ctx.beginPath();
        e.pts.forEach((p, idx) => { const sp = api.worldToScreen(p.x, p.y); if (idx === 0) ctx.moveTo(sp.x, sp.y); else ctx.lineTo(sp.x, sp.y); });
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    },
    drawOverlay: (ctx) => {
      const t = api.curTab();
      // 1. Lukis Global Width bagi Polyline yang ditetapkan melalui PEDIT
      for (const e of t.entities) {
        if (e.type !== 'polyline' || !e.width || e.width <= 0 || !e.pts?.length) continue;
        const lay = api.getLayer(e.layer);
        if (!lay.visible) continue;
        ctx.save();
        ctx.strokeStyle = t.selection.has(e.id) ? '#38bdf8' : (e.color || lay.color);
        ctx.lineWidth = Math.max(2, e.width * t.cam.zoom);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath();
        e.pts.forEach((p, idx) => { const sp = api.worldToScreen(p.x, p.y); if (idx === 0) ctx.moveTo(sp.x, sp.y); else ctx.lineTo(sp.x, sp.y); });
        if (e.closed) ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
      // 2. Papar Paksi UCS jika diputar
      if (t.ucs && Math.abs(t.ucs.angle) > 1e-4) {
        const o = api.worldToScreen(t.ucs.ox, t.ucs.oy);
        const a = t.ucs.angle, len = 48;
        ctx.save();
        ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + Math.cos(a) * len, o.y - Math.sin(a) * len); ctx.stroke();
        ctx.strokeStyle = '#22c55e';
        ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x - Math.sin(a) * len, o.y - Math.cos(a) * len); ctx.stroke();
        ctx.fillStyle = '#fde68a'; ctx.font = 'bold 10px Consolas';
        ctx.fillText(`UCS ${(a * 180 / Math.PI).toFixed(1)}°`, o.x + 8, o.y + 14);
        ctx.restore();
      }
      // 3. Pratonton arahan ALIGN / HATCHPRO / UCS
      const c = api.getCmd(), ms = api.getMouseScreen();
      if (!ms.inside || !c.name) return;
      const cur = api.getEffectivePoint(), sc = api.worldToScreen(cur.x, cur.y);
      ctx.save();
      if (c.name === 'HATCHPRO' && c.pts.length) {
        ctx.strokeStyle = '#38bdf8'; ctx.setLineDash([5, 3]);
        ctx.beginPath();
        c.pts.forEach((p, i) => { const s = api.worldToScreen(p.x, p.y); if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y); });
        ctx.lineTo(sc.x, sc.y); ctx.closePath(); ctx.stroke();
      } else if ((c.name === 'ALIGN' || c.name === 'UCS') && c.pts.length) {
        const last = api.worldToScreen(c.pts[c.pts.length - 1].x, c.pts[c.pts.length - 1].y);
        ctx.strokeStyle = '#facc15'; ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(sc.x, sc.y); ctx.stroke();
      }
      ctx.restore();
    },
    startCommand: (name) => {
      if (name === 'LANG') { applyLanguage(lang === 'bm' ? 'en' : 'bm'); return true; }
      if (name === 'XREF') { openXrefModal(); return true; }
      if (name === 'PHASING') { openPhasingModal(); return true; }
      if (name === 'ALIGN') {
        const t = api.curTab();
        if (!t.selection.size && !(t.xrefs && t.xrefs.length)) {
          api.logCmd(tr('ALIGN (AL): Pilih objek dahulu atau lampirkan XREF/Imej.', 'ALIGN (AL): Select objects first or attach an XREF/Image.'));
          return true;
        }
        api.setCmd({ name: 'ALIGN', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt(tr('ALIGN (1/4) — Klik Titik Sumber 1:', 'ALIGN (1/4) — Click Source Point 1:'));
        return true;
      }
      if (name === 'PEDIT') {
        api.setCmd({ name: 'PEDIT', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt(tr('PEDIT (PE) — Klik garisan atau Polyline untuk disunting:', 'PEDIT (PE) — Click a Line or Polyline to edit:'));
        return true;
      }
      if (name === 'DIVIDE' || name === 'MEASURE') {
        api.setCmd({ name, step: 0, pts: [], temp: null, data: {} });
        api.setPrompt(tr(`${name} — Klik garisan atau Polyline sasaran:`, `${name} — Click target Line or Polyline:`));
        return true;
      }
      if (name === 'HATCHPRO') {
        api.setCmd({ name: 'HATCHPRO', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt(tr('HATCHPRO — Klik bucu poligon satu demi satu (Enter/Klik Kanan untuk isi):', 'HATCHPRO — Click polygon vertices (Enter/Right-click to fill):'));
        return true;
      }
      if (name === 'UCS') {
        api.setCmd({ name: 'UCS', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt(tr('UCS — Klik titik asal (atau tekan Enter untuk reset ke World 0°):', 'UCS — Click new origin (or press Enter to reset to World 0°):'));
        return true;
      }
      return false;
    },
    handlePoint: (pt) => {
      const t = api.curTab(), c = api.getCmd();
      if (c.name === 'PLACE_PHASING') { placePhasingTable(pt, c.data); api.cancelCommand(); return true; }
      if (c.name === 'PEDIT') {
        const hit = api.hitTestEntity(pt.x, pt.y);
        if (hit && (hit.type === 'polyline' || hit.type === 'line')) { openPeditModal(hit); api.cancelCommand(); }
        else api.logCmd(tr('PEDIT: Klik pada garisan atau Polyline.', 'PEDIT: Click on a Line or Polyline.'));
        return true;
      }
      if (c.name === 'DIVIDE' || c.name === 'MEASURE') {
        const hit = api.hitTestEntity(pt.x, pt.y);
        if (hit && ['line', 'polyline', 'rect'].includes(hit.type)) { openDivMeasureModal(c.name, hit); api.cancelCommand(); }
        else api.logCmd(tr(`${c.name}: Klik pada Line atau Polyline.`, `${c.name}: Click on a Line or Polyline.`));
        return true;
      }
      if (c.name === 'HATCHPRO') {
        c.pts.push(pt);
        api.setPrompt(tr(`HATCHPRO (${c.pts.length} bucu) — Klik bucu seterusnya, atau Enter/Klik Kanan untuk pilih corak:`, `HATCHPRO (${c.pts.length} pts) — Next vertex, or Enter/Right-click for pattern:`));
        return true;
      }
      if (c.name === 'ALIGN') {
        c.pts.push(pt);
        const prompts = [
          tr('ALIGN (2/4) — Klik Titik Destinasi 1:', 'ALIGN (2/4) — Click Destination Point 1:'),
          tr('ALIGN (3/4) — Klik Titik Sumber 2:', 'ALIGN (3/4) — Click Source Point 2:'),
          tr('ALIGN (4/4) — Klik Titik Destinasi 2:', 'ALIGN (4/4) — Click Destination Point 2:')
        ];
        if (c.pts.length < 4) api.setPrompt(prompts[c.pts.length - 1]);
        else { applyAlign(c.pts[0], c.pts[1], c.pts[2], c.pts[3]); api.cancelCommand(); }
        return true;
      }
      if (c.name === 'UCS') {
        c.pts.push(pt);
        if (c.pts.length === 1) api.setPrompt(tr('UCS — Klik arah paksi X baharu (selari bahu jalan):', 'UCS — Click new X-axis direction (along road edge):'));
        else {
          const ang = Math.atan2(pt.y - c.pts[0].y, pt.x - c.pts[0].x);
          t.ucs = { ox: c.pts[0].x, oy: c.pts[0].y, angle: ang };
          api.logCmd(tr(`📐 UCS ditetapkan pada sudut ${(ang * 180 / Math.PI).toFixed(1)}°. Taip UCS → Enter untuk reset.`, `📐 UCS set to ${(ang * 180 / Math.PI).toFixed(1)}°. Type UCS → Enter to reset.`));
          api.cancelCommand();
        }
        return true;
      }
      return false;
    },
    handleEmptyEnter: () => {
      const t = api.curTab(), c = api.getCmd();
      if (c.name === 'HATCHPRO') {
        if (c.pts.length >= 3) openHatchProModal(c.pts);
        else api.logCmd(tr('HATCHPRO: Perlukan sekurang-kurangnya 3 bucu.', 'HATCHPRO: Needs at least 3 vertices.'));
        api.cancelCommand();
        return true;
      }
      if (c.name === 'UCS') {
        t.ucs = { ox: 0, oy: 0, angle: 0 };
        api.logCmd(tr('📐 UCS dipulihkan ke World (0°).', '📐 UCS reset to World (0°).'));
        api.cancelCommand();
        return true;
      }
      return false;
    },
    handleEnter: (txt) => {
      const c = api.getCmd();
      if (c.name === 'UCS' && /^(w|world|0)$/i.test(txt.trim())) {
        api.curTab().ucs = { ox: 0, oy: 0, angle: 0 };
        api.logCmd(tr('📐 UCS dipulihkan ke World (0°).', '📐 UCS reset to World (0°).'));
        api.cancelCommand();
        return true;
      }
      return false;
    }
  };
}
