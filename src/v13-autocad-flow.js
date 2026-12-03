export function initNetCadV13(api) {
  Object.assign(api.ALIASES, {
    J: 'JOIN', JOIN: 'JOIN',
    BR: 'BREAK', BREAK: 'BREAK',
    MA: 'MATCHPROP', MATCHPROP: 'MATCHPROP'
  });

  // Tambah butang pantas pada Ribbon Home -> Modify
  const homeMod = document.querySelector('#pane-home .rgroup:nth-child(2) .rgroup-btns');
  if (homeMod && !homeMod.querySelector('[data-v13]')) {
    const st = document.createElement('div');
    st.className = 'rstack';
    st.innerHTML = `<button class="rbtn" data-v13="JOIN" title="Join Garisan/Pline (J)">⛓ Join <small>J</small></button>
      <button class="rbtn" data-v13="MATCHPROP" title="Match Properties (MA)">🖌 Match <small>MA</small></button>`;
    homeMod.insertBefore(st, homeMod.lastElementChild);
    st.querySelectorAll('[data-v13]').forEach(b =>
      b.addEventListener('click', () => api.startCommand(b.dataset.v13))
    );
  }

  const doJoin = () => {
    const t = api.curTab();
    const selLines = t.entities.filter(e => t.selection.has(e.id) && e.type === 'line');
    if (selLines.length < 2) {
      api.logCmd('JOIN (J): Pilih 2 atau lebih garisan (Line) bersambung dahulu, kemudian taip J.');
      return;
    }
    const tol = 5;
    const pts = [{ x: selLines[0].x1, y: selLines[0].y1 }, { x: selLines[0].x2, y: selLines[0].y2 }];
    const used = new Set([selLines[0].id]);
    let progressed = true;
    while (progressed) {
      progressed = false;
      for (const l of selLines) {
        if (used.has(l.id)) continue;
        const a = { x: l.x1, y: l.y1 }, b = { x: l.x2, y: l.y2 };
        const head = pts[0], tail = pts[pts.length - 1];
        if (Math.hypot(a.x - tail.x, a.y - tail.y) <= tol) { pts.push(b); used.add(l.id); progressed = true; }
        else if (Math.hypot(b.x - tail.x, b.y - tail.y) <= tol) { pts.push(a); used.add(l.id); progressed = true; }
        else if (Math.hypot(b.x - head.x, b.y - head.y) <= tol) { pts.unshift(a); used.add(l.id); progressed = true; }
        else if (Math.hypot(a.x - head.x, a.y - head.y) <= tol) { pts.unshift(b); used.add(l.id); progressed = true; }
      }
    }
    if (used.size < 2) {
      api.logCmd('JOIN: Tiada hujung garisan yang bertemu dalam julat sambungan.');
      return;
    }
    api.pushUndo();
    const layer = selLines[0].layer;
    t.entities = t.entities.filter(e => !used.has(e.id));
    t.entities.push({ id: api.nextId(), type: 'polyline', layer, pts, closed: false });
    t.selection.clear();
    api.logCmd(`JOIN: ${used.size} garisan digabungkan menjadi 1 Polyline.`);
    api.syncUI();
  };

  const applyBreakAtPoint = (pt) => {
    const t = api.curTab();
    const hit = api.hitTestEntity(pt.x, pt.y);
    if (!hit || hit.type !== 'line') {
      api.logCmd('BREAK: Klik pada garisan (Line) untuk memecahkannya kepada 2 bahagian.');
      return;
    }
    const dx = hit.x2 - hit.x1, dy = hit.y2 - hit.y1;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-6) return;
    const rawT = ((pt.x - hit.x1) * dx + (pt.y - hit.y1) * dy) / len2;
    if (rawT <= 0.02 || rawT >= 0.98) {
      api.logCmd('BREAK: Klik di bahagian tengah garisan, bukan terlalu dekat dengan hujung.');
      return;
    }
    const bx = hit.x1 + rawT * dx, by = hit.y1 + rawT * dy;
    api.pushUndo();
    t.entities = t.entities.filter(e => e.id !== hit.id);
    t.entities.push(
      { id: api.nextId(), type: 'line', layer: hit.layer, x1: hit.x1, y1: hit.y1, x2: bx, y2: by },
      { id: api.nextId(), type: 'line', layer: hit.layer, x1: bx, y1: by, x2: hit.x2, y2: hit.y2 }
    );
    api.logCmd('BREAK: Garisan dipecahkan kepada 2 segmen.');
    api.syncUI();
  };

  const applyMatchProp = (pt) => {
    const t = api.curTab();
    const hit = api.hitTestEntity(pt.x, pt.y);
    if (!hit) return;
    const c = api.getCmd();
    if (!c.data.srcLayer) {
      c.data.srcLayer = hit.layer;
      api.setPrompt(`MATCHPROP (Lapisan: ${hit.layer}) — Klik objek destinasi untuk salin lapisan (Esc tamat):`);
      api.logCmd(`🖌 Salin sifat lapisan "${hit.layer}".`);
    } else {
      api.pushUndo();
      hit.layer = c.data.srcLayer;
      api.syncUI();
    }
  };

  return {
    startCommand: (name) => {
      if (name === 'JOIN') { doJoin(); return true; }
      if (name === 'BREAK') {
        api.setLastCmd('BREAK');
        api.setCmd({ name: 'BREAK', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt('BREAK — Klik titik pada garisan untuk memecahkannya (Esc tamat):');
        return true;
      }
      if (name === 'MATCHPROP') {
        api.setLastCmd('MATCHPROP');
        api.setCmd({ name: 'MATCHPROP', step: 0, pts: [], temp: null, data: {} });
        api.setPrompt('MATCHPROP — Klik objek sumber untuk menyalin lapisannya:');
        return true;
      }
      return false;
    },
    handlePoint: (pt) => {
      const n = api.getCmd().name;
      if (n === 'BREAK') { applyBreakAtPoint(pt); return true; }
      if (n === 'MATCHPROP') { applyMatchProp(pt); return true; }
      return false;
    }
  };
}
