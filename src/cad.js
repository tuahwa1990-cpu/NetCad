import './style.css';
import { DEFAULT_LAYERS, TRAFFIC_BLOCKS, createDemoTrafficJunction } from './blocks.js';
import { exportDXF, importDXF } from './dxf.js';

const APP_VERSION = '1.0.0';
const GITHUB_REPO = 'tuahwa1990-cpu/NetCad';

// ===== STATE DOKUMEN =====
let idSeq = 1;
const nextId = () => idSeq++;

const doc = {
  name: 'Persimpangan_Baru.ncad',
  layers: structuredClone(DEFAULT_LAYERS),
  activeLayer: 'TL-POLE',
  entities: [],
  underlay: null // { img, dataUrl, x, y, width, height, opacity }
};

const cam = { x: 0, y: 0, zoom: 0.014 }; // 1 unit = 1 mm
const settings = { grid: true, ortho: false, polar: true, osnap: true, lwt: true };
const selection = new Set();
const undoStack = [];
const redoStack = [];

// State Arahan Aktif
let cmd = { name: null, step: 0, pts: [], temp: null, data: {} };
let lastCommandName = 'LINE';
let mouseScreen = { x: 0, y: 0, inside: false };
let mouseWorld = { x: 0, y: 0 };
let activeSnap = null;
let isPanning = false;
let panStart = null;
let boxSelect = null; // { sx, sy, ex, ey }
let dragGrip = null;

// ===== ELEMEN DOM =====
const canvas = document.getElementById('cad-canvas');
const ctx = canvas.getContext('2d');
const canvasWrap = document.getElementById('canvas-wrap');
const cmdInput = document.getElementById('cmd-input');
const cmdPrompt = document.getElementById('cmd-prompt');
const cmdLog = document.getElementById('cmd-log');
const dynHud = document.getElementById('dyn-hud');
const coordReadout = document.getElementById('coord-readout');
const statEntities = document.getElementById('stat-entities');
const statSelected = document.getElementById('stat-selected');
const layerSelect = document.getElementById('active-layer-select');
const layersListEl = document.getElementById('layers-list');
const propsBody = document.getElementById('props-body');
const boqBody = document.getElementById('boq-body');
const docNameEl = document.getElementById('doc-name');
const blockScaleInput = document.getElementById('block-scale-input');

const modalBox = document.getElementById('modal-box');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const modalActions = document.getElementById('modal-actions');

document.getElementById('ver-badge').textContent = `v${APP_VERSION}`;

// ===== KOORDINAT DUNIA (Y KE ATAS SEPERTI AUTOCAD) =====
function worldToScreen(wx, wy) {
  return {
    x: (wx - cam.x) * cam.zoom + canvas.clientWidth / 2,
    y: -(wy - cam.y) * cam.zoom + canvas.clientHeight / 2
  };
}

function screenToWorld(sx, sy) {
  return {
    x: (sx - canvas.clientWidth / 2) / cam.zoom + cam.x,
    y: -(sy - canvas.clientHeight / 2) / cam.zoom + cam.y
  };
}

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  const w = canvasWrap.clientWidth;
  const h = canvasWrap.clientHeight;
  canvas.width = Math.max(1, Math.floor(w * dpr));
  canvas.height = Math.max(1, Math.floor(h * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render();
}
window.addEventListener('resize', resizeCanvas);

// ===== UNDO / REDO =====
function pushUndo() {
  undoStack.push(JSON.stringify({ entities: doc.entities, layers: doc.layers }));
  if (undoStack.length > 60) undoStack.shift();
  redoStack.length = 0;
}

function doUndo() {
  if (!undoStack.length) { logCmd('Tiada lagi tindakan untuk Undo.'); return; }
  redoStack.push(JSON.stringify({ entities: doc.entities, layers: doc.layers }));
  const snap = JSON.parse(undoStack.pop());
  doc.entities = snap.entities;
  doc.layers = snap.layers;
  selection.clear();
  syncUI();
  logCmd('Undo berjaya.');
}

function doRedo() {
  if (!redoStack.length) { logCmd('Tiada lagi tindakan untuk Redo.'); return; }
  undoStack.push(JSON.stringify({ entities: doc.entities, layers: doc.layers }));
  const snap = JSON.parse(redoStack.pop());
  doc.entities = snap.entities;
  doc.layers = snap.layers;
  selection.clear();
  syncUI();
  logCmd('Redo berjaya.');
}

// ===== LOG & PROMPT =====
function logCmd(msg) {
  const d = document.createElement('div');
  d.textContent = msg;
  cmdLog.appendChild(d);
  while (cmdLog.children.length > 40) cmdLog.removeChild(cmdLog.firstChild);
  cmdLog.scrollTop = cmdLog.scrollHeight;
}

function setPrompt(txt) {
  cmdPrompt.textContent = txt;
}

function getLayer(name) {
  return doc.layers.find(l => l.name === name) || doc.layers[0];
}

// ===== GEOMETRI & BOUNDING BOX (VIEWPORT CULLING) =====
function getEntityBounds(e) {
  if (e.type === 'line') {
    return { minX: Math.min(e.x1, e.x2), minY: Math.min(e.y1, e.y2), maxX: Math.max(e.x1, e.x2), maxY: Math.max(e.y1, e.y2) };
  }
  if (e.type === 'rect' || e.type === 'hatch') {
    return { minX: Math.min(e.x, e.x + e.w), minY: Math.min(e.y, e.y + e.h), maxX: Math.max(e.x, e.x + e.w), maxY: Math.max(e.y, e.y + e.h) };
  }
  if (e.type === 'circle' || e.type === 'arc') {
    return { minX: e.cx - e.r, minY: e.cy - e.r, maxX: e.cx + e.r, maxY: e.cy + e.r };
  }
  if (e.type === 'polyline' && e.pts.length) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of e.pts) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return { minX, minY, maxX, maxY };
  }
  if (e.type === 'text') {
    const h = e.h || 500;
    const w = (e.text?.length || 4) * h * 0.65;
    return { minX: e.x, minY: e.y - h, maxX: e.x + w, maxY: e.y + h };
  }
  if (e.type === 'block') {
    const s = (e.scale || 1) * 5500;
    return { minX: e.x - s, minY: e.y - s, maxX: e.x + s, maxY: e.y + s };
  }
  if (e.type === 'dim') {
    return {
      minX: Math.min(e.x1, e.x2, e.px) - 500,
      minY: Math.min(e.y1, e.y2, e.py) - 500,
      maxX: Math.max(e.x1, e.x2, e.px) + 500,
      maxY: Math.max(e.y1, e.y2, e.py) + 500
    };
  }
  return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
}

function entityToSegments(e) {
  if (e.type === 'line') return [[{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }]];
  if (e.type === 'rect' || e.type === 'hatch') {
    const a = { x: e.x, y: e.y }, b = { x: e.x + e.w, y: e.y }, c = { x: e.x + e.w, y: e.y + e.h }, d = { x: e.x, y: e.y + e.h };
    return [[a, b], [b, c], [c, d], [d, a]];
  }
  if (e.type === 'polyline' && e.pts.length >= 2) {
    const segs = [];
    for (let i = 0; i < e.pts.length - 1; i++) segs.push([e.pts[i], e.pts[i + 1]]);
    if (e.closed) segs.push([e.pts[e.pts.length - 1], e.pts[0]]);
    return segs;
  }
  return [];
}

function pointToSegDist(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - a.x, py - a.y);
  let t = ((px - a.x) * dx + (py - a.y) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

function lineIntersect(a1, a2, b1, b2) {
  const dax = a2.x - a1.x, day = a2.y - a1.y;
  const dbx = b2.x - b1.x, dby = b2.y - b1.y;
  const denom = dax * dby - day * dbx;
  if (Math.abs(denom) < 1e-9) return null;
  const t = ((b1.x - a1.x) * dby - (b1.y - a1.y) * dbx) / denom;
  const u = ((b1.x - a1.x) * day - (b1.y - a1.y) * dax) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return { x: a1.x + t * dax, y: a1.y + t * day, t, u };
  }
  return null;
}

// ===== OSNAP (F3) & ORTHO/POLAR =====
function findOSnap(wx, wy) {
  if (!settings.osnap) return null;
  const tol = 14 / cam.zoom;
  let best = null;
  let bestD = tol;

  const check = (x, y, kind) => {
    const d = Math.hypot(wx - x, wy - y);
    if (d < bestD) { bestD = d; best = { x, y, kind }; }
  };

  for (const e of doc.entities) {
    const lay = getLayer(e.layer);
    if (!lay.visible) continue;
    const bb = getEntityBounds(e);
    if (wx < bb.minX - tol || wx > bb.maxX + tol || wy < bb.minY - tol || wy > bb.maxY + tol) continue;

    if (e.type === 'line') {
      check(e.x1, e.y1, 'END');
      check(e.x2, e.y2, 'END');
      check((e.x1 + e.x2) / 2, (e.y1 + e.y2) / 2, 'MID');
    } else if (e.type === 'polyline') {
      for (let i = 0; i < e.pts.length; i++) {
        check(e.pts[i].x, e.pts[i].y, 'END');
        if (i + 1 < e.pts.length) {
          check((e.pts[i].x + e.pts[i + 1].x) / 2, (e.pts[i].y + e.pts[i + 1].y) / 2, 'MID');
        }
      }
    } else if (e.type === 'rect' || e.type === 'hatch') {
      const segs = entityToSegments(e);
      for (const [a, b] of segs) {
        check(a.x, a.y, 'END');
        check((a.x + b.x) / 2, (a.y + b.y) / 2, 'MID');
      }
    } else if (e.type === 'circle' || e.type === 'arc') {
      check(e.cx, e.cy, 'CEN');
      if (e.type === 'circle') {
        check(e.cx + e.r, e.cy, 'QUA');
        check(e.cx - e.r, e.cy, 'QUA');
        check(e.cx, e.cy + e.r, 'QUA');
        check(e.cx, e.cy - e.r, 'QUA');
      }
    } else if (e.type === 'block' || e.type === 'text') {
      check(e.x, e.y, 'INS');
    }
  }
  return best;
}

function applyAngleConstraint(basePt, pt) {
  if (!basePt) return pt;
  const dx = pt.x - basePt.x;
  const dy = pt.y - basePt.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-6) return pt;

  if (settings.ortho) {
    if (Math.abs(dx) >= Math.abs(dy)) return { x: pt.x, y: basePt.y };
    return { x: basePt.x, y: pt.y };
  }
  if (settings.polar) {
    const deg = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
    const nearest = Math.round(deg / 45) * 45;
    if (Math.abs(deg - nearest) < 4) {
      const rad = nearest * Math.PI / 180;
      return { x: basePt.x + Math.cos(rad) * dist, y: basePt.y + Math.sin(rad) * dist, polarDeg: nearest % 360 };
    }
  }
  return pt;
}

function getEffectivePoint() {
  if (activeSnap) return { x: activeSnap.x, y: activeSnap.y };
  const base = cmd.pts.length ? cmd.pts[cmd.pts.length - 1] : null;
  if (base && ['LINE', 'PLINE', 'MOVE', 'COPY', 'MIRROR', 'DIMLINEAR', 'DIMALIGNED', 'DIST', 'CALMAP'].includes(cmd.name)) {
    return applyAngleConstraint(base, mouseWorld);
  }
  return { x: mouseWorld.x, y: mouseWorld.y };
}

// ===== HIT TEST & SELECTION =====
function hitTestEntity(wx, wy) {
  const tol = 8 / cam.zoom;
  for (let i = doc.entities.length - 1; i >= 0; i--) {
    const e = doc.entities[i];
    const lay = getLayer(e.layer);
    if (!lay.visible || lay.locked) continue;
    const bb = getEntityBounds(e);
    if (wx < bb.minX - tol || wx > bb.maxX + tol || wy < bb.minY - tol || wy > bb.maxY + tol) continue;

    if (e.type === 'line' || e.type === 'polyline' || e.type === 'rect' || e.type === 'hatch') {
      for (const [a, b] of entityToSegments(e)) {
        if (pointToSegDist(wx, wy, a, b) <= tol) return e;
      }
      if (e.type === 'hatch' && wx >= bb.minX && wx <= bb.maxX && wy >= bb.minY && wy <= bb.maxY) return e;
    } else if (e.type === 'circle' || e.type === 'arc') {
      if (Math.abs(Math.hypot(wx - e.cx, wy - e.cy) - e.r) <= tol) return e;
    } else if (e.type === 'block') {
      if (Math.hypot(wx - e.x, wy - e.y) <= Math.max(tol * 2, 1600 * (e.scale || 1))) return e;
    } else if (e.type === 'text' || e.type === 'dim') {
      return e;
    }
  }
  return null;
}

function getEntityGrips(e) {
  if (e.type === 'line') return [{ key: 'p1', x: e.x1, y: e.y1 }, { key: 'p2', x: e.x2, y: e.y2 }];
  if (e.type === 'circle') return [{ key: 'c', x: e.cx, y: e.cy }, { key: 'r', x: e.cx + e.r, y: e.cy }];
  if (e.type === 'rect' || e.type === 'hatch') return [{ key: 'tl', x: e.x, y: e.y }, { key: 'br', x: e.x + e.w, y: e.y + e.h }];
  if (e.type === 'polyline') return e.pts.map((p, idx) => ({ key: `v${idx}`, x: p.x, y: p.y }));
  if (e.type === 'block' || e.type === 'text') return [{ key: 'pos', x: e.x, y: e.y }];
  return [];
}

function transformEntity(e, fn) {
  if (e.type === 'line') {
    const a = fn(e.x1, e.y1), b = fn(e.x2, e.y2);
    e.x1 = a.x; e.y1 = a.y; e.x2 = b.x; e.y2 = b.y;
  } else if (e.type === 'polyline') {
    e.pts = e.pts.map(p => fn(p.x, p.y));
  } else if (e.type === 'rect' || e.type === 'hatch') {
    const a = fn(e.x, e.y), b = fn(e.x + e.w, e.y + e.h);
    e.x = Math.min(a.x, b.x); e.y = Math.min(a.y, b.y);
    e.w = Math.abs(b.x - a.x); e.h = Math.abs(b.y - a.y);
  } else if (e.type === 'circle' || e.type === 'arc') {
    const c = fn(e.cx, e.cy);
    const edge = fn(e.cx + e.r, e.cy);
    e.cx = c.x; e.cy = c.y;
    e.r = Math.hypot(edge.x - c.x, edge.y - c.y);
  } else if (e.type === 'block' || e.type === 'text') {
    const p = fn(e.x, e.y);
    e.x = p.x; e.y = p.y;
  } else if (e.type === 'dim') {
    const a = fn(e.x1, e.y1), b = fn(e.x2, e.y2), c = fn(e.px, e.py);
    e.x1 = a.x; e.y1 = a.y; e.x2 = b.x; e.y2 = b.y; e.px = c.x; e.py = c.y;
  }
}

// ===== ENJIN ARAHAN (AUTOCAD COMMAND SYSTEM) =====
const ALIASES = {
  L: 'LINE', LINE: 'LINE',
  PL: 'PLINE', PLINE: 'PLINE', POLYLINE: 'PLINE',
  C: 'CIRCLE', CIRCLE: 'CIRCLE',
  A: 'ARC', ARC: 'ARC',
  REC: 'RECT', RECT: 'RECT', RECTANGLE: 'RECT',
  H: 'HATCH', HATCH: 'HATCH',
  T: 'TEXT', TEXT: 'TEXT', MTEXT: 'TEXT',
  DLI: 'DIMLINEAR', DIMLINEAR: 'DIMLINEAR',
  DAL: 'DIMALIGNED', DIMALIGNED: 'DIMALIGNED',
  DRA: 'DIMRADIUS', DIMRADIUS: 'DIMRADIUS',
  M: 'MOVE', MOVE: 'MOVE',
  CO: 'COPY', CP: 'COPY', COPY: 'COPY',
  RO: 'ROTATE', ROTATE: 'ROTATE',
  MI: 'MIRROR', MIRROR: 'MIRROR',
  SC: 'SCALE', SCALE: 'SCALE',
  O: 'OFFSET', OFFSET: 'OFFSET',
  TR: 'TRIM', TRIM: 'TRIM',
  E: 'ERASE', ERASE: 'ERASE',
  X: 'EXPLODE', EXPLODE: 'EXPLODE',
  DI: 'DIST', DIST: 'DIST',
  AA: 'AREA', AREA: 'AREA',
  ZE: 'ZE', Z: 'ZE', ZOOM: 'ZE',
  LA: 'LA', LAYER: 'LA',
  U: 'UNDO', UNDO: 'UNDO',
  REDO: 'REDO',
  BOQ: 'BOQ',
  PLOT: 'PLOT'
};

function cancelCommand(clearSel = false) {
  cmd = { name: null, step: 0, pts: [], temp: null, data: {} };
  if (clearSel) selection.clear();
  setPrompt('Command:');
  dynHud.classList.add('hidden');
  document.querySelectorAll('.rbtn.active').forEach(b => b.classList.remove('active'));
  updatePropsPanel();
  render();
}

function startCommand(rawName, extra = {}) {
  const name = ALIASES[rawName.toUpperCase()] || rawName.toUpperCase();
  if (name === 'ZE') { zoomExtents(); return; }
  if (name === 'UNDO') { doUndo(); return; }
  if (name === 'REDO') { doRedo(); return; }
  if (name === 'LA') { switchSideTab('layers'); return; }
  if (name === 'BOQ') { switchSideTab('boq'); updateBoqPanel(); return; }
  if (name === 'PLOT') { doPlotPdf(); return; }

  if (name === 'ERASE') {
    if (selection.size) {
      pushUndo();
      doc.entities = doc.entities.filter(e => !selection.has(e.id));
      logCmd(`Dipadam: ${selection.size} objek.`);
      selection.clear();
      syncUI();
      return;
    }
    cmd = { name: 'ERASE', step: 0, pts: [], data: {} };
    setPrompt('ERASE — Klik objek untuk padam (Esc untuk selesai):');
    return;
  }

  if (name === 'EXPLODE') {
    if (!selection.size) { logCmd('Pilih objek (Polyline/Rect/Block) dahulu sebelum EXPLODE.'); return; }
    pushUndo();
    const added = [];
    const removed = new Set();
    for (const e of doc.entities) {
      if (!selection.has(e.id)) continue;
      if (e.type === 'rect' || e.type === 'polyline') {
        for (const [a, b] of entityToSegments(e)) {
          added.push({ id: nextId(), type: 'line', layer: e.layer, x1: a.x, y1: a.y, x2: b.x, y2: b.y });
        }
        removed.add(e.id);
      } else if (e.type === 'block' && TRAFFIC_BLOCKS[e.name]) {
        const s = e.scale || 1;
        const rad = (e.rot || 0) * Math.PI / 180;
        const xf = (x, y) => ({
          x: e.x + (x * Math.cos(rad) - y * Math.sin(rad)) * s,
          y: e.y + (x * Math.sin(rad) + y * Math.cos(rad)) * s
        });
        for (const pr of TRAFFIC_BLOCKS[e.name].primitives) {
          if (pr.kind === 'line') {
            const a = xf(pr.x1, pr.y1), b = xf(pr.x2, pr.y2);
            added.push({ id: nextId(), type: 'line', layer: e.layer, x1: a.x, y1: a.y, x2: b.x, y2: b.y });
          } else if (pr.kind === 'circle') {
            const c = xf(pr.x, pr.y);
            added.push({ id: nextId(), type: 'circle', layer: e.layer, cx: c.x, cy: c.y, r: pr.r * s });
          } else if (pr.kind === 'rect') {
            const pts = [xf(pr.x, pr.y), xf(pr.x + pr.w, pr.y), xf(pr.x + pr.w, pr.y + pr.h), xf(pr.x, pr.y + pr.h)];
            added.push({ id: nextId(), type: 'polyline', layer: e.layer, pts, closed: true });
          }
        }
        removed.add(e.id);
      }
    }
    doc.entities = doc.entities.filter(e => !removed.has(e.id)).concat(added);
    selection.clear();
    logCmd(`EXPLODE: ${removed.size} objek dipecahkan kepada ${added.length} elemen.`);
    syncUI();
    return;
  }

  // Semak arahan ubahsuai yang perlukan objek dipilih
  if (['MOVE', 'COPY', 'ROTATE', 'MIRROR', 'SCALE'].includes(name) && selection.size === 0) {
    logCmd(`${name}: Sila pilih objek dahulu (klik / seret kotak), kemudian jalankan ${name} semula.`);
    return;
  }

  lastCommandName = name;
  cmd = { name, step: 0, pts: [], temp: null, data: { ...extra } };

  document.querySelectorAll('.rbtn.active').forEach(b => b.classList.remove('active'));
  const btn = document.querySelector(`.rbtn[data-cmd="${name}"]`);
  if (btn) btn.classList.add('active');

  const prompts = {
    LINE: 'LINE — Tentukan titik mula (klik atau taip X,Y):',
    PLINE: 'PLINE — Tentukan titik mula (Enter untuk tamat, taip C untuk tutup):',
    CIRCLE: 'CIRCLE — Tentukan titik pusat bulatan:',
    ARC: 'ARC — Tentukan titik mula (1/3):',
    RECT: 'RECTANGLE — Tentukan bucu pertama:',
    HATCH: 'HATCH — Tentukan bucu pertama kawasan isian:',
    TEXT: 'TEXT — Klik lokasi teks:',
    DIMLINEAR: 'DIMLINEAR — Titik asal pertama:',
    DIMALIGNED: 'DIMALIGNED — Titik asal pertama:',
    DIMRADIUS: 'DIMRADIUS — Klik bulatan atau lengkok:',
    MOVE: 'MOVE — Tentukan titik asas (Base point):',
    COPY: 'COPY — Tentukan titik asas (Base point):',
    ROTATE: 'ROTATE — Tentukan titik paksi putaran:',
    MIRROR: 'MIRROR — Titik pertama garisan cermin:',
    SCALE: 'SCALE — Tentukan titik asas skala:',
    OFFSET: 'OFFSET — Taip jarak offset dalam mm (cth. 3500) & tekan Enter:',
    TRIM: 'TRIM — Klik bahagian garisan yang hendak dipotong (Esc untuk tamat):',
    DIST: 'DIST — Klik titik pertama:',
    AREA: 'AREA — Klik bucu poligon (Enter untuk kira luas):',
    INSERT_BLOCK: `INSERT [${extra.blockName}] — Klik lokasi pemasangan (taip sudut putaran cth. 90 & Enter):`,
    CALMAP: 'KALIBRASI PETA — Klik titik rujukan pertama pada peta:'
  };

  setPrompt(prompts[name] || `${name}:`);
  logCmd(`> ${name}`);
  render();
}

function handlePointInput(pt) {
  const c = cmd.name;
  if (!c) return;

  if (c === 'LINE') {
    if (cmd.pts.length === 0) {
      cmd.pts.push(pt);
      setPrompt('LINE — Titik seterusnya (klik / taip panjang cth. 3500 / Enter untuk tamat):');
    } else {
      const a = cmd.pts[cmd.pts.length - 1];
      pushUndo();
      doc.entities.push({ id: nextId(), type: 'line', layer: doc.activeLayer, x1: a.x, y1: a.y, x2: pt.x, y2: pt.y });
      cmd.pts.push(pt);
      syncUI();
    }
  } else if (c === 'PLINE') {
    cmd.pts.push(pt);
    setPrompt(`PLINE — Titik #${cmd.pts.length + 1} (Enter=Selesai, C=Tutup poligon):`);
  } else if (c === 'CIRCLE') {
    if (cmd.pts.length === 0) {
      cmd.pts.push(pt);
      setPrompt('CIRCLE — Tentukan jejari (klik atau taip jejari dalam mm):');
    } else {
      const r = Math.hypot(pt.x - cmd.pts[0].x, pt.y - cmd.pts[0].y);
      if (r > 0.1) {
        pushUndo();
        doc.entities.push({ id: nextId(), type: 'circle', layer: doc.activeLayer, cx: cmd.pts[0].x, cy: cmd.pts[0].y, r });
        syncUI();
      }
      cancelCommand();
    }
  } else if (c === 'ARC') {
    cmd.pts.push(pt);
    if (cmd.pts.length === 1) setPrompt('ARC — Tentukan titik kedua di atas lengkok (2/3):');
    else if (cmd.pts.length === 2) setPrompt('ARC — Tentukan titik hujung (3/3):');
    else {
      const arc = calcArcFrom3Points(cmd.pts[0], cmd.pts[1], cmd.pts[2]);
      if (arc) {
        pushUndo();
        doc.entities.push({ id: nextId(), type: 'arc', layer: doc.activeLayer, ...arc });
        syncUI();
      } else {
        logCmd('ARC: 3 titik terlalu segaris.');
      }
      cancelCommand();
    }
  } else if (c === 'RECT' || c === 'HATCH') {
    if (cmd.pts.length === 0) {
      cmd.pts.push(pt);
      setPrompt(`${c} — Tentukan bucu bertentangan (atau taip @lebar,tinggi):`);
    } else {
      const a = cmd.pts[0];
      pushUndo();
      doc.entities.push({
        id: nextId(),
        type: c === 'HATCH' ? 'hatch' : 'rect',
        layer: doc.activeLayer,
        x: Math.min(a.x, pt.x),
        y: Math.min(a.y, pt.y),
        w: Math.abs(pt.x - a.x),
        h: Math.abs(pt.y - a.y)
      });
      syncUI();
      cancelCommand();
    }
  } else if (c === 'TEXT') {
    cmd.pts = [pt];
    setPrompt('TEXT — Taip teks label & tekan Enter:');
    cmdInput.focus();
  } else if (c === 'DIMLINEAR' || c === 'DIMALIGNED') {
    cmd.pts.push(pt);
    if (cmd.pts.length === 1) setPrompt(`${c} — Titik asal kedua:`);
    else if (cmd.pts.length === 2) setPrompt(`${c} — Klik kedudukan garisan dimensi:`);
    else {
      pushUndo();
      doc.entities.push({
        id: nextId(),
        type: 'dim',
        layer: 'DIM',
        x1: cmd.pts[0].x, y1: cmd.pts[0].y,
        x2: cmd.pts[1].x, y2: cmd.pts[1].y,
        px: pt.x, py: pt.y,
        aligned: c === 'DIMALIGNED'
      });
      syncUI();
      cancelCommand();
    }
  } else if (c === 'DIMRADIUS') {
    const hit = hitTestEntity(pt.x, pt.y);
    if (hit && (hit.type === 'circle' || hit.type === 'arc')) {
      pushUndo();
      doc.entities.push({
        id: nextId(),
        type: 'text',
        layer: 'DIM',
        x: hit.cx + hit.r * 0.7,
        y: hit.cy + hit.r * 0.7,
        h: Math.max(250, hit.r * 0.18),
        rot: 0,
        text: `R${hit.r.toFixed(0)}`
      });
      logCmd(`Jejari = ${hit.r.toFixed(1)} mm`);
      syncUI();
      cancelCommand();
    }
  } else if (c === 'MOVE' || c === 'COPY') {
    if (cmd.pts.length === 0) {
      cmd.pts.push(pt);
      setPrompt(`${c} — Tentukan titik destinasi (klik atau taip jarak):`);
    } else {
      const dx = pt.x - cmd.pts[0].x;
      const dy = pt.y - cmd.pts[0].y;
      pushUndo();
      if (c === 'MOVE') {
        for (const e of doc.entities) if (selection.has(e.id)) transformEntity(e, (x, y) => ({ x: x + dx, y: y + dy }));
        syncUI();
        cancelCommand();
      } else {
        const copies = [];
        for (const e of doc.entities) {
          if (!selection.has(e.id)) continue;
          const cl = structuredClone(e);
          cl.id = nextId();
          transformEntity(cl, (x, y) => ({ x: x + dx, y: y + dy }));
          copies.push(cl);
        }
        doc.entities.push(...copies);
        syncUI();
        logCmd(`COPY: ${copies.length} salinan dibuat (klik lagi atau Esc untuk tamat).`);
      }
    }
  } else if (c === 'ROTATE') {
    if (cmd.pts.length === 0) {
      cmd.pts.push(pt);
      setPrompt('ROTATE — Taip sudut darjah (cth. 90) & Enter, atau klik arah sudut:');
    } else {
      const deg = Math.atan2(pt.y - cmd.pts[0].y, pt.x - cmd.pts[0].x) * 180 / Math.PI;
      applyRotate(cmd.pts[0], deg);
      cancelCommand();
    }
  } else if (c === 'MIRROR') {
    if (cmd.pts.length === 0) {
      cmd.pts.push(pt);
      setPrompt('MIRROR — Titik kedua garisan cermin:');
    } else {
      applyMirror(cmd.pts[0], pt);
      cancelCommand();
    }
  } else if (c === 'SCALE') {
    if (cmd.pts.length === 0) {
      cmd.pts.push(pt);
      setPrompt('SCALE — Taip faktor skala (cth. 2 atau 0.5) & tekan Enter:');
    }
  } else if (c === 'OFFSET') {
    if (!cmd.data.dist) {
      logCmd('Sila taip jarak offset dahulu (cth. 3500) dan tekan Enter.');
      return;
    }
    if (!cmd.data.target) {
      const hit = hitTestEntity(pt.x, pt.y);
      if (hit && ['line', 'circle', 'polyline'].includes(hit.type)) {
        cmd.data.target = hit;
        setPrompt(`OFFSET (${cmd.data.dist} mm) — Klik sebelah mana untuk offset:`);
      }
    } else {
      applyOffset(cmd.data.target, cmd.data.dist, pt);
      cmd.data.target = null;
      setPrompt(`OFFSET (${cmd.data.dist} mm) — Pilih objek seterusnya (Esc untuk tamat):`);
    }
  } else if (c === 'TRIM') {
    applyQuickTrim(pt);
  } else if (c === 'ERASE') {
    const hit = hitTestEntity(pt.x, pt.y);
    if (hit) {
      pushUndo();
      doc.entities = doc.entities.filter(e => e.id !== hit.id);
      syncUI();
    }
  } else if (c === 'DIST') {
    if (cmd.pts.length === 0) {
      cmd.pts.push(pt);
      setPrompt('DIST — Klik titik kedua:');
    } else {
      const a = cmd.pts[0];
      const dx = pt.x - a.x, dy = pt.y - a.y;
      const d = Math.hypot(dx, dy);
      const ang = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
      logCmd(`📏 JARAK = ${d.toFixed(1)} mm (${(d / 1000).toFixed(3)} m) | dX=${dx.toFixed(1)}, dY=${dy.toFixed(1)} | Sudut=${ang.toFixed(1)}°`);
      cancelCommand();
    }
  } else if (c === 'AREA') {
    cmd.pts.push(pt);
    setPrompt(`AREA — Titik #${cmd.pts.length + 1} (Tekan Enter untuk kira luas & perimeter):`);
  } else if (c === 'INSERT_BLOCK') {
    const bName = cmd.data.blockName;
    const bDef = TRAFFIC_BLOCKS[bName];
    const scale = parseFloat(blockScaleInput.value) || 1;
    const rot = cmd.data.rot || 0;
    pushUndo();
    doc.entities.push({
      id: nextId(),
      type: 'block',
      layer: bDef?.defaultLayer || doc.activeLayer,
      name: bName,
      x: pt.x,
      y: pt.y,
      scale,
      rot
    });
    logCmd(`Dipasang: ${bName} pada (${pt.x.toFixed(0)}, ${pt.y.toFixed(0)}) sudut ${rot}°. Klik lagi atau Esc.`);
    syncUI();
  } else if (c === 'CALMAP') {
    cmd.pts.push(pt);
    if (cmd.pts.length === 1) {
      setPrompt('KALIBRASI PETA — Klik titik rujukan kedua pada peta:');
    } else {
      const d = Math.hypot(cmd.pts[1].x - cmd.pts[0].x, cmd.pts[1].y - cmd.pts[0].y);
      cmd.data.measured = d;
      setPrompt(`KALIBRASI PETA — Jarak semasa ${d.toFixed(0)} mm. Taip jarak sebenar (mm, cth. 3500) & Enter:`);
      cmdInput.focus();
    }
  }
  render();
}

function handleCommandEnter(rawText) {
  const txt = rawText.trim();

  // Jika kosong: sahkan arahan semasa atau ulang arahan terakhir (gaya AutoCAD!)
  if (!txt) {
    if (!cmd.name) {
      if (lastCommandName) startCommand(lastCommandName);
      return;
    }
    if (cmd.name === 'PLINE' && cmd.pts.length >= 2) {
      pushUndo();
      doc.entities.push({ id: nextId(), type: 'polyline', layer: doc.activeLayer, pts: [...cmd.pts], closed: false });
      syncUI();
    } else if (cmd.name === 'AREA' && cmd.pts.length >= 3) {
      let area = 0, perim = 0;
      for (let i = 0; i < cmd.pts.length; i++) {
        const a = cmd.pts[i], b = cmd.pts[(i + 1) % cmd.pts.length];
        area += (a.x * b.y - b.x * a.y);
        perim += Math.hypot(b.x - a.x, b.y - a.y);
      }
      area = Math.abs(area) / 2;
      logCmd(`⬡ LUAS = ${(area / 1e6).toFixed(3)} m² (${area.toFixed(0)} mm²) | PERIMETER = ${(perim / 1000).toFixed(3)} m`);
    }
    cancelCommand();
    return;
  }

  // Jika sedang dalam arahan aktif, semak input nilai/koordinat
  if (cmd.name) {
    if (cmd.name === 'TEXT' && cmd.pts.length === 1) {
      pushUndo();
      doc.entities.push({ id: nextId(), type: 'text', layer: 'TEXT', x: cmd.pts[0].x, y: cmd.pts[0].y, h: Math.max(300, 16 / cam.zoom), rot: 0, text: txt });
      syncUI();
      cancelCommand();
      return;
    }
    if (cmd.name === 'PLINE' && txt.toUpperCase() === 'C' && cmd.pts.length >= 3) {
      pushUndo();
      doc.entities.push({ id: nextId(), type: 'polyline', layer: doc.activeLayer, pts: [...cmd.pts], closed: true });
      syncUI();
      cancelCommand();
      return;
    }
    if (cmd.name === 'OFFSET' && !cmd.data.dist && !isNaN(parseFloat(txt))) {
      cmd.data.dist = Math.abs(parseFloat(txt));
      setPrompt(`OFFSET (${cmd.data.dist} mm) — Klik objek (Line/Polyline/Circle) untuk offset:`);
      return;
    }
    if (cmd.name === 'ROTATE' && cmd.pts.length === 1 && !isNaN(parseFloat(txt))) {
      applyRotate(cmd.pts[0], parseFloat(txt));
      cancelCommand();
      return;
    }
    if (cmd.name === 'SCALE' && cmd.pts.length === 1 && !isNaN(parseFloat(txt))) {
      const f = parseFloat(txt);
      if (f > 0) {
        pushUndo();
        const o = cmd.pts[0];
        for (const e of doc.entities) {
          if (selection.has(e.id)) transformEntity(e, (x, y) => ({ x: o.x + (x - o.x) * f, y: o.y + (y - o.y) * f }));
        }
        syncUI();
      }
      cancelCommand();
      return;
    }
    if (cmd.name === 'INSERT_BLOCK' && !isNaN(parseFloat(txt))) {
      cmd.data.rot = parseFloat(txt);
      setPrompt(`INSERT [${cmd.data.blockName}] sudut ${cmd.data.rot}° — Klik lokasi pemasangan:`);
      render();
      return;
    }
    if (cmd.name === 'CALMAP' && cmd.data.measured && !isNaN(parseFloat(txt))) {
      const realDist = parseFloat(txt);
      if (realDist > 0 && doc.underlay) {
        const factor = realDist / cmd.data.measured;
        doc.underlay.width *= factor;
        doc.underlay.height *= factor;
        logCmd(`🗺️ Peta dikalibrasi (faktor ${factor.toFixed(3)}x).`);
      }
      cancelCommand();
      return;
    }

    // Input koordinat: @dist<angle, @dx,dy, X,Y, atau jarak terus sepanjang arah kursor!
    const parsedPt = parseCoordInput(txt, cmd.pts[cmd.pts.length - 1], getEffectivePoint());
    if (parsedPt) {
      handlePointInput(parsedPt);
      return;
    }
  }

  // Jalankan arahan baharu
  const upper = txt.toUpperCase();
  if (ALIASES[upper]) {
    startCommand(upper);
  } else {
    logCmd(`Arahan tidak dikenali: "${txt}". Cuba L, PL, C, REC, O, TR, M, CO, RO, MI, DLI, DI, ZE, BOQ.`);
  }
}

function parseCoordInput(txt, basePt, cursorPt) {
  // @dist<angle
  const polarMatch = txt.match(/^@?(-?\d+(?:\.\d+)?)<(-?\d+(?:\.\d+)?)$/);
  if (polarMatch && basePt) {
    const dist = parseFloat(polarMatch[1]);
    const rad = parseFloat(polarMatch[2]) * Math.PI / 180;
    return { x: basePt.x + Math.cos(rad) * dist, y: basePt.y + Math.sin(rad) * dist };
  }
  // @dx,dy atau X,Y
  const xyMatch = txt.match(/^(@)?(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (xyMatch) {
    const isRel = !!xyMatch[1];
    const x = parseFloat(xyMatch[2]), y = parseFloat(xyMatch[3]);
    if (isRel && basePt) return { x: basePt.x + x, y: basePt.y + y };
    return { x, y };
  }
  // Jarak langsung (Direct Distance Entry gaya AutoCAD!)
  if (/^-?\d+(\.\d+)?$/.test(txt) && basePt) {
    const dist = parseFloat(txt);
    const dx = cursorPt.x - basePt.x;
    const dy = cursorPt.y - basePt.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) return { x: basePt.x + dist, y: basePt.y };
    return { x: basePt.x + (dx / len) * dist, y: basePt.y + (dy / len) * dist };
  }
  return null;
}

function applyRotate(origin, deg) {
  const rad = deg * Math.PI / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  pushUndo();
  for (const e of doc.entities) {
    if (!selection.has(e.id)) continue;
    transformEntity(e, (x, y) => {
      const dx = x - origin.x, dy = y - origin.y;
      return { x: origin.x + dx * cos - dy * sin, y: origin.y + dx * sin + dy * cos };
    });
    if (e.type === 'block' || e.type === 'text') e.rot = ((e.rot || 0) + deg) % 360;
    if (e.type === 'arc') { e.startDeg += deg; e.endDeg += deg; }
  }
  syncUI();
}

function applyMirror(p1, p2) {
  const dx = p2.x - p1.x, dy = p2.y - p1.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-6) return;
  pushUndo();
  const copies = [];
  for (const e of doc.entities) {
    if (!selection.has(e.id)) continue;
    const cl = structuredClone(e);
    cl.id = nextId();
    transformEntity(cl, (x, y) => {
      const t = ((x - p1.x) * dx + (y - p1.y) * dy) / len2;
      const projX = p1.x + t * dx, projY = p1.y + t * dy;
      return { x: 2 * projX - x, y: 2 * projY - y };
    });
    copies.push(cl);
  }
  doc.entities.push(...copies);
  syncUI();
  logCmd(`MIRROR: ${copies.length} objek dicerminkan.`);
}

function applyOffset(target, dist, sidePt) {
  pushUndo();
  if (target.type === 'line') {
    const dx = target.x2 - target.x1, dy = target.y2 - target.y1;
    const len = Math.hypot(dx, dy) || 1;
    let nx = -dy / len, ny = dx / len;
    const cross = (sidePt.x - target.x1) * nx + (sidePt.y - target.y1) * ny;
    if (cross < 0) { nx = -nx; ny = -ny; }
    doc.entities.push({
      id: nextId(), type: 'line', layer: target.layer,
      x1: target.x1 + nx * dist, y1: target.y1 + ny * dist,
      x2: target.x2 + nx * dist, y2: target.y2 + ny * dist
    });
  } else if (target.type === 'circle') {
    const dSide = Math.hypot(sidePt.x - target.cx, sidePt.y - target.cy);
    const newR = dSide >= target.r ? target.r + dist : Math.max(10, target.r - dist);
    doc.entities.push({ id: nextId(), type: 'circle', layer: target.layer, cx: target.cx, cy: target.cy, r: newR });
  } else if (target.type === 'polyline') {
    const segs = entityToSegments(target);
    for (const [a, b] of segs) {
      const dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      let nx = -dy / len, ny = dx / len;
      const cross = (sidePt.x - a.x) * nx + (sidePt.y - a.y) * ny;
      if (cross < 0) { nx = -nx; ny = -ny; }
      doc.entities.push({
        id: nextId(), type: 'line', layer: target.layer,
        x1: a.x + nx * dist, y1: a.y + ny * dist,
        x2: b.x + nx * dist, y2: b.y + ny * dist
      });
    }
  }
  syncUI();
}

function applyQuickTrim(pt) {
  const hit = hitTestEntity(pt.x, pt.y);
  if (!hit || hit.type !== 'line') {
    logCmd('TRIM: Klik terus pada garisan (Line) yang bersilang dengan objek lain.');
    return;
  }
  const a = { x: hit.x1, y: hit.y1 }, b = { x: hit.x2, y: hit.y2 };
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-6) return;
  const clickT = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / len2));

  const ts = [0, 1];
  for (const other of doc.entities) {
    if (other.id === hit.id || !getLayer(other.layer).visible) continue;
    for (const [oa, ob] of entityToSegments(other)) {
      const inter = lineIntersect(a, b, oa, ob);
      if (inter && inter.t > 0.001 && inter.t < 0.999) ts.push(inter.t);
    }
  }
  ts.sort((x, y) => x - y);
  if (ts.length <= 2) {
    logCmd('TRIM: Tiada persilangan ditemui pada garisan ini.');
    return;
  }

  let segIdx = 0;
  for (let i = 0; i < ts.length - 1; i++) {
    if (clickT >= ts[i] && clickT <= ts[i + 1]) { segIdx = i; break; }
  }
  const tStart = ts[segIdx], tEnd = ts[segIdx + 1];
  pushUndo();
  doc.entities = doc.entities.filter(e => e.id !== hit.id);
  if (tStart > 0.001) {
    doc.entities.push({
      id: nextId(), type: 'line', layer: hit.layer,
      x1: a.x, y1: a.y, x2: a.x + dx * tStart, y2: a.y + dy * tStart
    });
  }
  if (tEnd < 0.999) {
    doc.entities.push({
      id: nextId(), type: 'line', layer: hit.layer,
      x1: a.x + dx * tEnd, y1: a.y + dy * tEnd, x2: b.x, y2: b.y
    });
  }
  syncUI();
}

function calcArcFrom3Points(p1, p2, p3) {
  const ax = p1.x, ay = p1.y, bx = p2.x, by = p2.y, cx = p3.x, cy = p3.y;
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-6) return null;
  const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d;
  const uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d;
  const r = Math.hypot(ax - ux, ay - uy);
  const a1 = (Math.atan2(ay - uy, ax - ux) * 180 / Math.PI + 360) % 360;
  const a2 = (Math.atan2(by - uy, bx - ux) * 180 / Math.PI + 360) % 360;
  const a3 = (Math.atan2(cy - uy, cx - ux) * 180 / Math.PI + 360) % 360;
  const ccw13 = (a3 - a1 + 360) % 360;
  const ccw12 = (a2 - a1 + 360) % 360;
  return ccw12 <= ccw13
    ? { cx: ux, cy: uy, r, startDeg: a1, endDeg: a3 }
    : { cx: ux, cy: uy, r, startDeg: a3, endDeg: a1 };
}

// ===== ZOOM EXTENTS =====
function zoomExtents() {
  if (!doc.entities.length && !doc.underlay) {
    cam.x = 0; cam.y = 0; cam.zoom = 0.014;
    render();
    return;
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const e of doc.entities) {
    if (!getLayer(e.layer).visible) continue;
    const bb = getEntityBounds(e);
    if (bb.minX < minX) minX = bb.minX;
    if (bb.minY < minY) minY = bb.minY;
    if (bb.maxX > maxX) maxX = bb.maxX;
    if (bb.maxY > maxY) maxY = bb.maxY;
  }
  if (doc.underlay) {
    minX = Math.min(minX, doc.underlay.x);
    minY = Math.min(minY, doc.underlay.y);
    maxX = Math.max(maxX, doc.underlay.x + doc.underlay.width);
    maxY = Math.max(maxY, doc.underlay.y + doc.underlay.height);
  }
  if (!isFinite(minX)) return;
  const bw = Math.max(1000, maxX - minX);
  const bh = Math.max(1000, maxY - minY);
  cam.x = (minX + maxX) / 2;
  cam.y = (minY + maxY) / 2;
  cam.zoom = Math.min((canvas.clientWidth * 0.84) / bw, (canvas.clientHeight * 0.78) / bh);
  render();
}

// ===== ENJIN RENDER (DENGAN VIEWPORT CULLING) =====
function render() {
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#14171d';
  ctx.fillRect(0, 0, W, H);

  const tl = screenToWorld(0, 0);
  const br = screenToWorld(W, H);
  const viewMinX = tl.x, viewMaxX = br.x, viewMinY = br.y, viewMaxY = tl.y;

  // 1. Grid AutoCAD adaptif
  if (settings.grid) {
    const rawStep = 65 / cam.zoom;
    const pow = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / pow;
    const step = (norm < 2 ? 1 : norm < 5 ? 2 : 5) * pow;

    ctx.lineWidth = 1;
    const startX = Math.floor(viewMinX / step) * step;
    const startY = Math.floor(viewMinY / step) * step;
    for (let x = startX; x <= viewMaxX; x += step) {
      const sx = Math.round(worldToScreen(x, 0).x) + 0.5;
      ctx.strokeStyle = Math.abs(x) < 1e-4 ? 'rgba(34,197,94,0.45)' : Math.abs(x % (step * 5)) < 1e-4 ? 'rgba(148,163,184,0.16)' : 'rgba(148,163,184,0.07)';
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, H); ctx.stroke();
    }
    for (let y = startY; y <= viewMaxY; y += step) {
      const sy = Math.round(worldToScreen(0, y).y) + 0.5;
      ctx.strokeStyle = Math.abs(y) < 1e-4 ? 'rgba(239,68,68,0.45)' : Math.abs(y % (step * 5)) < 1e-4 ? 'rgba(148,163,184,0.16)' : 'rgba(148,163,184,0.07)';
      ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(W, sy); ctx.stroke();
    }
  }

  // 2. Underlay Base Map
  if (doc.underlay && getLayer('BASEMAP').visible) {
    const u = doc.underlay;
    const pTL = worldToScreen(u.x, u.y + u.height);
    const pBR = worldToScreen(u.x + u.width, u.y);
    ctx.save();
    ctx.globalAlpha = u.opacity ?? 0.45;
    ctx.drawImage(u.img, pTL.x, pTL.y, pBR.x - pTL.x, pBR.y - pTL.y);
    ctx.restore();
  }

  // 3. Semua Entiti (Viewport Culling untuk projek besar)
  for (const e of doc.entities) {
    const lay = getLayer(e.layer);
    if (!lay.visible) continue;
    const bb = getEntityBounds(e);
    if (bb.maxX < viewMinX || bb.minX > viewMaxX || bb.maxY < viewMinY || bb.minY > viewMaxY) continue;
    drawEntity(ctx, e, lay, selection.has(e.id));
  }

  // 4. Grips objek dipilih
  for (const e of doc.entities) {
    if (!selection.has(e.id)) continue;
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    for (const g of getEntityGrips(e)) {
      const sp = worldToScreen(g.x, g.y);
      ctx.fillRect(sp.x - 4, sp.y - 4, 8, 8);
      ctx.strokeRect(sp.x - 4, sp.y - 4, 8, 8);
    }
  }

  // 5. Pratonton Arahan Aktif (Rubber-band)
  drawCommandPreview();

  // 6. Kotak Pilihan (Window Biru / Crossing Hijau)
  if (boxSelect) {
    const isCrossing = boxSelect.ex < boxSelect.sx;
    const x = Math.min(boxSelect.sx, boxSelect.ex);
    const y = Math.min(boxSelect.sy, boxSelect.ey);
    const w = Math.abs(boxSelect.ex - boxSelect.sx);
    const h = Math.abs(boxSelect.ey - boxSelect.sy);
    ctx.save();
    ctx.fillStyle = isCrossing ? 'rgba(34, 197, 94, 0.16)' : 'rgba(56, 189, 248, 0.16)';
    ctx.strokeStyle = isCrossing ? '#22c55e' : '#38bdf8';
    ctx.lineWidth = 1;
    if (isCrossing) ctx.setLineDash([5, 4]);
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }

  // 7. Penanda OSNAP
  if (activeSnap) {
    const sp = worldToScreen(activeSnap.x, activeSnap.y);
    ctx.save();
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2;
    if (activeSnap.kind === 'END' || activeSnap.kind === 'INS') {
      ctx.strokeRect(sp.x - 6, sp.y - 6, 12, 12);
    } else if (activeSnap.kind === 'MID') {
      ctx.beginPath(); ctx.moveTo(sp.x, sp.y - 7); ctx.lineTo(sp.x - 7, sp.y + 6); ctx.lineTo(sp.x + 7, sp.y + 6); ctx.closePath(); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(sp.x, sp.y, 6, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // 8. Ikon UCS (X Merah, Y Hijau) di penjuru bawah kiri
  drawUcsIcon(W, H);

  // 9. Kursor Crosshair AutoCAD penuh
  if (mouseScreen.inside) {
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = 1;
    const mx = Math.round(mouseScreen.x) + 0.5;
    const my = Math.round(mouseScreen.y) + 0.5;
    ctx.beginPath();
    ctx.moveTo(mx, 0); ctx.lineTo(mx, H);
    ctx.moveTo(0, my); ctx.lineTo(W, my);
    ctx.stroke();
    if (!cmd.name) ctx.strokeRect(mx - 5, my - 5, 10, 10);
    ctx.restore();
  }
}

function drawEntity(g, e, lay, isSel, transformFn = worldToScreen, zoomVal = cam.zoom) {
  g.save();
  g.strokeStyle = isSel ? '#38bdf8' : (e.color || lay.color || '#ffffff');
  g.fillStyle = g.strokeStyle;
  g.lineWidth = (settings.lwt ? (lay.lw || 1.4) : 1.2) + (isSel ? 0.8 : 0);

  if (lay.ltype === 'DASHED') g.setLineDash([8, 5]);
  else if (lay.ltype === 'DASHDOT') g.setLineDash([10, 4, 2, 4]);
  else if (isSel) g.setLineDash([6, 3]);

  if (e.type === 'line') {
    const a = transformFn(e.x1, e.y1), b = transformFn(e.x2, e.y2);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  } else if (e.type === 'polyline' && e.pts.length >= 2) {
    g.beginPath();
    e.pts.forEach((p, idx) => {
      const sp = transformFn(p.x, p.y);
      if (idx === 0) g.moveTo(sp.x, sp.y);
      else g.lineTo(sp.x, sp.y);
    });
    if (e.closed) g.closePath();
    g.stroke();
  } else if (e.type === 'rect' || e.type === 'hatch') {
    const a = transformFn(e.x, e.y + e.h);
    const b = transformFn(e.x + e.w, e.y);
    if (e.type === 'hatch') {
      g.save();
      g.globalAlpha = 0.22;
      g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
      g.restore();
    }
    g.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  } else if (e.type === 'circle') {
    const c = transformFn(e.cx, e.cy);
    g.beginPath(); g.arc(c.x, c.y, Math.max(1, e.r * zoomVal), 0, Math.PI * 2); g.stroke();
  } else if (e.type === 'arc') {
    const c = transformFn(e.cx, e.cy);
    g.beginPath();
    g.arc(c.x, c.y, Math.max(1, e.r * zoomVal), -e.startDeg * Math.PI / 180, -e.endDeg * Math.PI / 180, true);
    g.stroke();
  } else if (e.type === 'text') {
    const pxH = (e.h || 500) * zoomVal;
    if (pxH >= 4) {
      const sp = transformFn(e.x, e.y);
      g.translate(sp.x, sp.y);
      g.rotate(-(e.rot || 0) * Math.PI / 180);
      g.font = `600 ${Math.min(120, pxH)}px Consolas, sans-serif`;
      g.fillText(e.text || '', 0, 0);
    }
  } else if (e.type === 'block') {
    drawBlockInstance(g, e, transformFn, zoomVal);
  } else if (e.type === 'dim') {
    drawDimension(g, e, transformFn, zoomVal);
  }
  g.restore();
}

function drawBlockInstance(g, e, transformFn, zoomVal) {
  const bDef = TRAFFIC_BLOCKS[e.name];
  if (!bDef) {
    const sp = transformFn(e.x, e.y);
    g.strokeRect(sp.x - 5, sp.y - 5, 10, 10);
    return;
  }
  const s = e.scale || 1;
  const rad = (e.rot || 0) * Math.PI / 180;
  const xf = (lx, ly) => {
    const wx = e.x + (lx * Math.cos(rad) - ly * Math.sin(rad)) * s;
    const wy = e.y + (lx * Math.sin(rad) + ly * Math.cos(rad)) * s;
    return transformFn(wx, wy);
  };

  for (const pr of bDef.primitives) {
    if (pr.kind === 'line') {
      const a = xf(pr.x1, pr.y1), b = xf(pr.x2, pr.y2);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    } else if (pr.kind === 'circle') {
      const c = xf(pr.x, pr.y);
      g.beginPath(); g.arc(c.x, c.y, Math.max(1.2, pr.r * s * zoomVal), 0, Math.PI * 2); g.stroke();
    } else if (pr.kind === 'rect') {
      const pts = [xf(pr.x, pr.y), xf(pr.x + pr.w, pr.y), xf(pr.x + pr.w, pr.y + pr.h), xf(pr.x, pr.y + pr.h)];
      g.beginPath();
      g.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < 4; i++) g.lineTo(pts[i].x, pts[i].y);
      g.closePath();
      g.stroke();
    } else if (pr.kind === 'text') {
      const pxH = pr.h * s * zoomVal;
      if (pxH >= 5) {
        const c = xf(pr.x, pr.y);
        g.font = `700 ${Math.min(48, pxH)}px Consolas, sans-serif`;
        g.textAlign = 'center';
        g.fillText(pr.text, c.x, c.y);
        g.textAlign = 'left';
      }
    }
  }
}

function drawDimension(g, e, transformFn, zoomVal) {
  const p1 = { x: e.x1, y: e.y1 }, p2 = { x: e.x2, y: e.y2 };
  let d1, d2, dist;
  if (e.aligned) {
    const dx = p2.x - p1.x, dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const off = (e.px - p1.x) * nx + (e.py - p1.y) * ny;
    d1 = { x: p1.x + nx * off, y: p1.y + ny * off };
    d2 = { x: p2.x + nx * off, y: p2.y + ny * off };
    dist = len;
  } else {
    const horiz = Math.abs(e.x2 - e.x1) >= Math.abs(e.y2 - e.y1);
    if (horiz) {
      d1 = { x: p1.x, y: e.py }; d2 = { x: p2.x, y: e.py };
      dist = Math.abs(p2.x - p1.x);
    } else {
      d1 = { x: e.px, y: p1.y }; d2 = { x: e.px, y: p2.y };
      dist = Math.abs(p2.y - p1.y);
    }
  }

  const s1 = transformFn(p1.x, p1.y), s2 = transformFn(p2.x, p2.y);
  const sd1 = transformFn(d1.x, d1.y), sd2 = transformFn(d2.x, d2.y);

  g.beginPath();
  g.moveTo(s1.x, s1.y); g.lineTo(sd1.x, sd1.y);
  g.moveTo(s2.x, s2.y); g.lineTo(sd2.x, sd2.y);
  g.moveTo(sd1.x, sd1.y); g.lineTo(sd2.x, sd2.y);
  g.stroke();

  const mx = (sd1.x + sd2.x) / 2;
  const my = (sd1.y + sd2.y) / 2;
  g.font = '700 11px Consolas, sans-serif';
  g.textAlign = 'center';
  g.fillText(`${dist.toFixed(0)} mm`, mx, my - 5);
  g.textAlign = 'left';
}

function drawCommandPreview() {
  if (!cmd.name || !mouseScreen.inside) return;
  const cur = getEffectivePoint();
  const sc = worldToScreen(cur.x, cur.y);

  ctx.save();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([6, 4]);

  if ((cmd.name === 'LINE' || cmd.name === 'PLINE' || cmd.name === 'AREA' || cmd.name === 'DIST' || cmd.name === 'MIRROR' || cmd.name === 'MOVE' || cmd.name === 'COPY') && cmd.pts.length) {
    if (cmd.pts.length > 1) {
      ctx.beginPath();
      cmd.pts.forEach((p, i) => {
        const sp = worldToScreen(p.x, p.y);
        if (i === 0) ctx.moveTo(sp.x, sp.y); else ctx.lineTo(sp.x, sp.y);
      });
      ctx.stroke();
    }
    const last = cmd.pts[cmd.pts.length - 1];
    const sl = worldToScreen(last.x, last.y);
    ctx.beginPath(); ctx.moveTo(sl.x, sl.y); ctx.lineTo(sc.x, sc.y); ctx.stroke();

    const d = Math.hypot(cur.x - last.x, cur.y - last.y);
    const ang = (Math.atan2(cur.y - last.y, cur.x - last.x) * 180 / Math.PI + 360) % 360;
    dynHud.textContent = `${d.toFixed(0)} mm  ∠ ${ang.toFixed(1)}°`;
    dynHud.style.left = `${mouseScreen.x + 16}px`;
    dynHud.style.top = `${mouseScreen.y - 26}px`;
    dynHud.classList.remove('hidden');
  } else if (cmd.name === 'CIRCLE' && cmd.pts.length === 1) {
    const c = worldToScreen(cmd.pts[0].x, cmd.pts[0].y);
    const r = Math.hypot(cur.x - cmd.pts[0].x, cur.y - cmd.pts[0].y);
    ctx.beginPath(); ctx.arc(c.x, c.y, r * cam.zoom, 0, Math.PI * 2); ctx.stroke();
    dynHud.textContent = `R = ${r.toFixed(0)} mm`;
    dynHud.style.left = `${mouseScreen.x + 16}px`;
    dynHud.style.top = `${mouseScreen.y - 26}px`;
    dynHud.classList.remove('hidden');
  } else if ((cmd.name === 'RECT' || cmd.name === 'HATCH') && cmd.pts.length === 1) {
    const a = worldToScreen(cmd.pts[0].x, cmd.pts[0].y);
    ctx.strokeRect(Math.min(a.x, sc.x), Math.min(a.y, sc.y), Math.abs(sc.x - a.x), Math.abs(sc.y - a.y));
    dynHud.textContent = `${Math.abs(cur.x - cmd.pts[0].x).toFixed(0)} × ${Math.abs(cur.y - cmd.pts[0].y).toFixed(0)} mm`;
    dynHud.style.left = `${mouseScreen.x + 16}px`;
    dynHud.style.top = `${mouseScreen.y - 26}px`;
    dynHud.classList.remove('hidden');
  } else if (cmd.name === 'INSERT_BLOCK') {
    const ghost = { type: 'block', name: cmd.data.blockName, x: cur.x, y: cur.y, scale: parseFloat(blockScaleInput.value) || 1, rot: cmd.data.rot || 0 };
    drawBlockInstance(ctx, ghost, worldToScreen, cam.zoom);
    dynHud.classList.add('hidden');
  } else {
    dynHud.classList.add('hidden');
  }
  ctx.restore();
}

function drawUcsIcon(W, H) {
  const ox = 28, oy = H - 84;
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#ef4444';
  ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + 34, oy); ctx.stroke();
  ctx.strokeStyle = '#22c55e';
  ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox, oy - 34); ctx.stroke();
  ctx.fillStyle = '#ef4444'; ctx.font = 'bold 10px Consolas'; ctx.fillText('X', ox + 38, oy + 4);
  ctx.fillStyle = '#22c55e'; ctx.fillText('Y', ox - 3, oy - 39);
  ctx.restore();
}

// ===== INTERAKSI TETIKUS & PAPAN KEKUNCI (1:1 AUTOCAD) =====
canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (cmd.name) handleCommandEnter('');
  else if (lastCommandName) startCommand(lastCommandName);
});

canvas.addEventListener('mousedown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  mouseScreen = { x: sx, y: sy, inside: true };
  mouseWorld = screenToWorld(sx, sy);

  // Klik Tengah = Pan (atau Shift+Drag)
  if (e.button === 1 || (e.button === 0 && e.shiftKey && !cmd.name)) {
    isPanning = true;
    panStart = { sx, sy, cx: cam.x, cy: cam.y };
    return;
  }

  if (e.button !== 0) return;

  if (cmd.name) {
    handlePointInput(getEffectivePoint());
    return;
  }

  // Semak seret grip dahulu
  for (const ent of doc.entities) {
    if (!selection.has(ent.id)) continue;
    for (const g of getEntityGrips(ent)) {
      const sp = worldToScreen(g.x, g.y);
      if (Math.hypot(sx - sp.x, sy - sp.y) <= 8) {
        pushUndo();
        dragGrip = { ent, key: g.key };
        return;
      }
    }
  }

  // Klik objek terus atau mula kotak pilihan
  const hit = hitTestEntity(mouseWorld.x, mouseWorld.y);
  if (hit) {
    if (selection.has(hit.id)) selection.delete(hit.id);
    else selection.add(hit.id);
    updatePropsPanel();
    render();
  } else {
    boxSelect = { sx, sy, ex: sx, ey: sy };
  }
});

canvas.addEventListener('dblclick', (e) => {
  if (e.button === 1) zoomExtents();
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  mouseScreen = { x: sx, y: sy, inside: true };
  mouseWorld = screenToWorld(sx, sy);

  if (isPanning && panStart) {
    cam.x = panStart.cx - (sx - panStart.sx) / cam.zoom;
    cam.y = panStart.cy + (sy - panStart.sy) / cam.zoom;
    render();
    return;
  }

  if (dragGrip) {
    const p = activeSnap || mouseWorld;
    const ent = dragGrip.ent;
    if (ent.type === 'line') {
      if (dragGrip.key === 'p1') { ent.x1 = p.x; ent.y1 = p.y; }
      else { ent.x2 = p.x; ent.y2 = p.y; }
    } else if (ent.type === 'circle') {
      if (dragGrip.key === 'c') { ent.cx = p.x; ent.cy = p.y; }
      else { ent.r = Math.max(10, Math.hypot(p.x - ent.cx, p.y - ent.cy)); }
    } else if (ent.type === 'polyline') {
      const idx = parseInt(dragGrip.key.slice(1), 10);
      if (ent.pts[idx]) { ent.pts[idx].x = p.x; ent.pts[idx].y = p.y; }
    } else if (ent.type === 'block' || ent.type === 'text') {
      ent.x = p.x; ent.y = p.y;
    }
    render();
    return;
  }

  if (boxSelect) {
    boxSelect.ex = sx;
    boxSelect.ey = sy;
    render();
    return;
  }

  activeSnap = findOSnap(mouseWorld.x, mouseWorld.y);
  const eff = getEffectivePoint();
  coordReadout.textContent = `X: ${eff.x.toFixed(1)}   Y: ${eff.y.toFixed(1)}   (mm)`;
  render();
});

window.addEventListener('mouseup', () => {
  if (isPanning) { isPanning = false; panStart = null; }
  if (dragGrip) { dragGrip = null; syncUI(); }
  if (boxSelect) {
    const isCrossing = boxSelect.ex < boxSelect.sx;
    const w1 = screenToWorld(Math.min(boxSelect.sx, boxSelect.ex), Math.max(boxSelect.sy, boxSelect.ey));
    const w2 = screenToWorld(Math.max(boxSelect.sx, boxSelect.ex), Math.min(boxSelect.sy, boxSelect.ey));
    if (Math.abs(boxSelect.ex - boxSelect.sx) > 5 || Math.abs(boxSelect.ey - boxSelect.sy) > 5) {
      for (const e of doc.entities) {
        const lay = getLayer(e.layer);
        if (!lay.visible || lay.locked) continue;
        const bb = getEntityBounds(e);
        const inside = bb.minX >= w1.x && bb.maxX <= w2.x && bb.minY >= w1.y && bb.maxY <= w2.y;
        const overlap = !(bb.maxX < w1.x || bb.minX > w2.x || bb.maxY < w1.y || bb.minY > w2.y);
        if (isCrossing ? overlap : inside) selection.add(e.id);
      }
      updatePropsPanel();
    }
    boxSelect = null;
    render();
  }
});

canvas.addEventListener('mouseleave', () => {
  mouseScreen.inside = false;
  dynHud.classList.add('hidden');
  render();
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  const before = screenToWorld(sx, sy);
  const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
  cam.zoom = Math.max(0.0001, Math.min(20, cam.zoom * factor));
  const after = screenToWorld(sx, sy);
  cam.x += before.x - after.x;
  cam.y += before.y - after.y;
  render();
}, { passive: false });

// Papan Kekunci AutoCAD (F3, F7, F8, F10, Esc, Space, Auto-type Command Line)
window.addEventListener('keydown', (e) => {
  const activeTag = document.activeElement?.tagName;
  const inOtherInput = (activeTag === 'INPUT' || activeTag === 'SELECT') && document.activeElement !== cmdInput;

  if (e.key === 'F3') { e.preventDefault(); toggleSetting('osnap', 'tog-osnap'); return; }
  if (e.key === 'F7') { e.preventDefault(); toggleSetting('grid', 'tog-grid'); return; }
  if (e.key === 'F8') { e.preventDefault(); toggleSetting('ortho', 'tog-ortho'); return; }
  if (e.key === 'F10') { e.preventDefault(); toggleSetting('polar', 'tog-polar'); return; }

  if (e.key === 'Escape') {
    e.preventDefault();
    cmdInput.value = '';
    cancelCommand(true);
    return;
  }

  if (inOtherInput) return;

  if (e.ctrlKey && e.key.toLowerCase() === 'z') { e.preventDefault(); doUndo(); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'y') { e.preventDefault(); doRedo(); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 's') { e.preventDefault(); doSaveNcad(); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'o') { e.preventDefault(); doOpenAnyFile(); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'p') { e.preventDefault(); doPlotPdf(); return; }
  if (e.key === 'Delete' && !cmd.name && selection.size) { e.preventDefault(); startCommand('ERASE'); return; }

  if (e.key === 'Enter' || (e.key === ' ' && cmd.name !== 'TEXT')) {
    e.preventDefault();
    const val = cmdInput.value;
    cmdInput.value = '';
    handleCommandEnter(val);
    return;
  }

  if (e.key.length === 1 && !e.ctrlKey && !e.altKey && document.activeElement !== cmdInput) {
    cmdInput.focus();
  }
});

// ===== PANEL PROPERTIES, LAYERS & AUTO-BOQ =====
function syncUI() {
  statEntities.textContent = `${doc.entities.length} objek`;
  statSelected.textContent = `${selection.size} dipilih`;
  renderLayerUI();
  updatePropsPanel();
  if (document.getElementById('side-boq').classList.contains('active')) updateBoqPanel();
  render();
}

function renderLayerUI() {
  layerSelect.innerHTML = '';
  layersListEl.innerHTML = '';

  for (const l of doc.layers) {
    const opt = document.createElement('option');
    opt.value = l.name;
    opt.textContent = `■ ${l.name} (${l.ltype})`;
    if (l.name === doc.activeLayer) opt.selected = true;
    layerSelect.appendChild(opt);

    const row = document.createElement('div');
    row.className = 'layer-item' + (l.name === doc.activeLayer ? ' current' : '');
    row.innerHTML = `
      <span class="layer-swatch" style="background:${l.color}"></span>
      <span class="layer-name">${l.name}</span>
      <button class="layer-ctl" data-act="vis" title="Sembunyi/Papar">${l.visible ? '👁' : '🚫'}</button>
      <button class="layer-ctl" data-act="lock" title="Kunci">${l.locked ? '🔒' : '🔓'}</button>`;
    row.addEventListener('click', (ev) => {
      if (ev.target.dataset.act === 'vis') { l.visible = !l.visible; syncUI(); return; }
      if (ev.target.dataset.act === 'lock') { l.locked = !l.locked; syncUI(); return; }
      doc.activeLayer = l.name;
      renderLayerUI();
    });
    layersListEl.appendChild(row);
  }
}

function updatePropsPanel() {
  statSelected.textContent = `${selection.size} dipilih`;
  if (selection.size === 0) {
    propsBody.innerHTML = '<p class="muted">Tiada objek dipilih.<br>Klik objek atau seret kotak pilihan:<br>• Kiri → Kanan: <strong>Biru (Window)</strong><br>• Kanan → Kiri: <strong>Hijau (Crossing)</strong></p>';
    return;
  }
  const selEnts = doc.entities.filter(e => selection.has(e.id));
  const first = selEnts[0];
  let extraHtml = '';
  if (selEnts.length === 1) {
    if (first.type === 'line') {
      const len = Math.hypot(first.x2 - first.x1, first.y2 - first.y1);
      extraHtml = `<div class="prop-row"><label>Panjang</label><input readonly value="${len.toFixed(1)} mm (${(len / 1000).toFixed(2)} m)" /></div>`;
    } else if (first.type === 'polyline') {
      let len = 0;
      for (const [a, b] of entityToSegments(first)) len += Math.hypot(b.x - a.x, b.y - a.y);
      extraHtml = `<div class="prop-row"><label>Jumlah Panjang</label><input readonly value="${len.toFixed(1)} mm (${(len / 1000).toFixed(2)} m)" /></div>`;
    } else if (first.type === 'block') {
      extraHtml = `
        <div class="prop-row"><label>Nama Blok</label><input readonly value="${first.name}" /></div>
        <div class="prop-row"><label>Putaran (°)</label><input id="prop-rot" type="number" value="${first.rot || 0}" /></div>
        <div class="prop-row"><label>Skala</label><input id="prop-scale" type="number" step="0.1" value="${first.scale || 1}" /></div>`;
    } else if (first.type === 'text') {
      extraHtml = `
        <div class="prop-row"><label>Teks</label><input id="prop-text" type="text" value="${first.text || ''}" /></div>
        <div class="prop-row"><label>Tinggi (mm)</label><input id="prop-th" type="number" value="${first.h || 500}" /></div>`;
    }
  }

  const layerOpts = doc.layers.map(l => `<option value="${l.name}" ${l.name === first.layer ? 'selected' : ''}>${l.name}</option>`).join('');
  propsBody.innerHTML = `
    <div class="prop-row"><label>Dipilih</label><input readonly value="${selEnts.length} objek (${first.type.toUpperCase()})" /></div>
    <div class="prop-row"><label>Lapisan</label><select id="prop-layer">${layerOpts}</select></div>
    ${extraHtml}`;

  document.getElementById('prop-layer').addEventListener('change', (ev) => {
    pushUndo();
    selEnts.forEach(e => { e.layer = ev.target.value; });
    syncUI();
  });
  document.getElementById('prop-rot')?.addEventListener('change', (ev) => {
    pushUndo(); first.rot = parseFloat(ev.target.value) || 0; render();
  });
  document.getElementById('prop-scale')?.addEventListener('change', (ev) => {
    pushUndo(); first.scale = Math.max(0.1, parseFloat(ev.target.value) || 1); render();
  });
  document.getElementById('prop-text')?.addEventListener('change', (ev) => {
    pushUndo(); first.text = ev.target.value; render();
  });
  document.getElementById('prop-th')?.addEventListener('change', (ev) => {
    pushUndo(); first.h = Math.max(50, parseFloat(ev.target.value) || 500); render();
  });
}

function computeBOQ() {
  const blockCounts = new Map();
  const lengthByLayer = new Map();

  for (const e of doc.entities) {
    if (e.type === 'block') {
      blockCounts.set(e.name, (blockCounts.get(e.name) || 0) + 1);
    } else if (e.type === 'line' || e.type === 'polyline') {
      let sum = 0;
      for (const [a, b] of entityToSegments(e)) sum += Math.hypot(b.x - a.x, b.y - a.y);
      lengthByLayer.set(e.layer, (lengthByLayer.get(e.layer) || 0) + sum);
    }
  }
  return { blockCounts, lengthByLayer };
}

function updateBoqPanel() {
  const { blockCounts, lengthByLayer } = computeBOQ();
  let html = '<div class="boq-sec-title">🚦 Kuantiti Peralatan / Blok</div>';
  if (!blockCounts.size) {
    html += '<p class="muted">Tiada blok peralatan dipasang.</p>';
  } else {
    html += '<table class="boq-table"><tr><th>Kod / Peralatan</th><th>Unit</th></tr>';
    for (const [k, v] of blockCounts) {
      const label = TRAFFIC_BLOCKS[k]?.label || k;
      html += `<tr><td><strong>${k}</strong><br><small style="color:#94a3b8">${label}</small></td><td><strong>${v}</strong></td></tr>`;
    }
    html += '</table>';
  }

  html += '<div class="boq-sec-title">📏 Jumlah Panjang Garisan / Kabel</div>';
  if (!lengthByLayer.size) {
    html += '<p class="muted">Tiada laluan kabel atau garisan.</p>';
  } else {
    html += '<table class="boq-table"><tr><th>Lapisan</th><th>Panjang (m)</th></tr>';
    for (const [k, mm] of lengthByLayer) {
      html += `<tr><td>${k}</td><td><strong>${(mm / 1000).toFixed(2)} m</strong></td></tr>`;
    }
    html += '</table>';
  }
  boqBody.innerHTML = html;
}

// ===== OPERASI FAIL, DXF, UNDERLAY, BOQ CSV & PLOT PDF =====
async function doSaveNcad() {
  const payload = JSON.stringify({ version: APP_VERSION, name: doc.name, layers: doc.layers, entities: doc.entities }, null, 2);
  if (window.NetCadAPI) {
    const res = await window.NetCadAPI.saveFile({
      defaultName: doc.name.endsWith('.ncad') ? doc.name : `${doc.name}.ncad`,
      content: payload,
      filters: [{ name: 'NetCad Project', extensions: ['ncad'] }]
    });
    if (res) { doc.name = res.name; docNameEl.textContent = res.name; logCmd(`Disimpan: ${res.filePath}`); }
  } else {
    downloadBrowserFile(payload, doc.name, 'application/json');
  }
}

async function doExportDxf() {
  const dxfStr = exportDXF(doc);
  const base = doc.name.replace(/\.[^.]+$/, '');
  if (window.NetCadAPI) {
    const res = await window.NetCadAPI.saveFile({
      defaultName: `${base}.dxf`,
      content: dxfStr,
      filters: [{ name: 'AutoCAD DXF', extensions: ['dxf'] }]
    });
    if (res) logCmd(`📐 DXF dieksport (serasi AutoCAD): ${res.filePath}`);
  } else {
    downloadBrowserFile(dxfStr, `${base}.dxf`, 'application/dxf');
  }
}

async function doOpenAnyFile(dxfOnly = false) {
  if (!window.NetCadAPI) { alert('Gunakan aplikasi Windows NetCad.exe untuk buka fail tempatan.'); return; }
  const res = await window.NetCadAPI.openFile(dxfOnly
    ? [{ name: 'AutoCAD DXF', extensions: ['dxf'] }]
    : [{ name: 'NetCad / AutoCAD DXF', extensions: ['ncad', 'dxf'] }]
  );
  if (!res) return;

  pushUndo();
  if (res.ext === '.dxf') {
    const parsed = importDXF(res.content, nextId);
    for (const l of parsed.layers) {
      if (!doc.layers.find(x => x.name === l.name)) doc.layers.push(l);
    }
    doc.entities = parsed.entities;
    doc.name = res.name;
    docNameEl.textContent = res.name;
    logCmd(`📥 Import DXF berjaya: ${parsed.entities.length} objek.`);
  } else {
    const data = JSON.parse(res.content);
    doc.layers = data.layers?.length ? data.layers : structuredClone(DEFAULT_LAYERS);
    doc.entities = data.entities || [];
    idSeq = Math.max(1, ...doc.entities.map(e => e.id || 0)) + 1;
    doc.name = res.name;
    docNameEl.textContent = res.name;
    logCmd(`📂 Dibuka: ${res.name} (${doc.entities.length} objek).`);
  }
  selection.clear();
  syncUI();
  zoomExtents();
}

async function doAttachBaseMap() {
  if (!window.NetCadAPI) return;
  const res = await window.NetCadAPI.openFile([{ name: 'Imej Pelan / Satelit', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]);
  if (!res) return;
  const img = new Image();
  img.onload = () => {
    const wMm = 60000;
    const hMm = wMm * (img.naturalHeight / img.naturalWidth);
    doc.underlay = { img, dataUrl: res.content, x: -wMm / 2, y: -hMm / 2, width: wMm, height: hMm, opacity: 0.45 };
    logCmd(`🗺️ Base Map dimuatkan (${res.name}). Klik "Kalibrasi Skala Peta" untuk tetapkan skala sebenar.`);
    zoomExtents();
  };
  img.src = res.content;
}

async function doExportBoqCsv() {
  const { blockCounts, lengthByLayer } = computeBOQ();
  const rows = [['Kategori', 'Kod / Lapisan', 'Penerangan', 'Kuantiti', 'Unit']];
  for (const [k, v] of blockCounts) {
    rows.push(['Peralatan', k, TRAFFIC_BLOCKS[k]?.label || k, String(v), 'Nos']);
  }
  for (const [k, mm] of lengthByLayer) {
    rows.push(['Panjang Laluan', k, `Jumlah panjang lapisan ${k}`, (mm / 1000).toFixed(2), 'Meter']);
  }
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const base = doc.name.replace(/\.[^.]+$/, '');
  if (window.NetCadAPI) {
    const res = await window.NetCadAPI.saveFile({
      defaultName: `${base}_BOQ.csv`,
      content: csv,
      filters: [{ name: 'Excel CSV', extensions: ['csv'] }]
    });
    if (res) logCmd(`📑 BOQ dieksport ke CSV: ${res.filePath}`);
  } else {
    downloadBrowserFile(csv, `${base}_BOQ.csv`, 'text/csv');
  }
}

async function doPlotPdf() {
  // Jana imej resolusi tinggi pada latar putih (gaya cetakan kejuruteraan)
  const off = document.createElement('canvas');
  off.width = 2400;
  off.height = 1520;
  const g = off.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, off.width, off.height);

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const e of doc.entities) {
    if (!getLayer(e.layer).visible) continue;
    const bb = getEntityBounds(e);
    minX = Math.min(minX, bb.minX); minY = Math.min(minY, bb.minY);
    maxX = Math.max(maxX, bb.maxX); maxY = Math.max(maxY, bb.maxY);
  }
  if (!isFinite(minX)) { minX = -20000; minY = -20000; maxX = 20000; maxY = 20000; }
  const bw = Math.max(1000, maxX - minX);
  const bh = Math.max(1000, maxY - minY);
  const pZoom = Math.min((off.width * 0.9) / bw, (off.height * 0.9) / bh);
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const pXf = (wx, wy) => ({ x: (wx - cx) * pZoom + off.width / 2, y: -(wy - cy) * pZoom + off.height / 2 });

  for (const e of doc.entities) {
    const lay = getLayer(e.layer);
    if (!lay.visible) continue;
    const printLay = { ...lay, color: lay.color === '#ffffff' || lay.color === '#f8fafc' || lay.color === '#e2e8f0' ? '#111827' : lay.color };
    drawEntity(g, e, printLay, false, pXf, pZoom);
  }

  const imgData = off.toDataURL('image/png');
  const proj = document.getElementById('tb-project').value || 'LUKISAN KEJURUTERAAN';
  const dwgNo = document.getElementById('tb-dwgno').value || 'NC-001';
  const author = document.getElementById('tb-author').value || 'NetCad';
  const paper = document.getElementById('tb-paper').value || 'A3';
  const today = new Date().toLocaleDateString('ms-MY');

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body{margin:0;font-family:Arial,sans-serif;background:#fff;color:#111;}
    .sheet{border:2px solid #000;padding:8px;height:96vh;display:flex;flex-direction:column;box-sizing:border-box;}
    .viewport{flex:1;display:flex;align-items:center;justify-content:center;border:1px solid #333;overflow:hidden;}
    .viewport img{max-width:100%;max-height:100%;object-fit:contain;}
    .tb{display:grid;grid-template-columns:2.4fr 1.2fr 1fr 0.8fr;border:1.5px solid #000;margin-top:6px;font-size:11px;}
    .tb div{border-right:1px solid #000;padding:6px 8px;}
    .tb div:last-child{border-right:none;}
    .tb small{display:block;color:#555;font-size:9px;text-transform:uppercase;}
  </style></head><body><div class="sheet">
    <div class="viewport"><img src="${imgData}" /></div>
    <div class="tb">
      <div><small>Tajuk Projek</small><strong>${proj}</strong></div>
      <div><small>No. Lukisan</small><strong>${dwgNo}</strong></div>
      <div><small>Dilukis Oleh</small><strong>${author}</strong></div>
      <div><small>Tarikh / Kertas</small><strong>${today} (${paper})</strong></div>
    </div>
  </div></body></html>`;

  if (window.NetCadAPI) {
    const base = doc.name.replace(/\.[^.]+$/, '');
    const res = await window.NetCadAPI.plotPdf({ html, pageSize: paper, defaultName: `${base}_${paper}.pdf` });
    if (res) logCmd(`🖨️ Plot PDF berjaya disimpan: ${res.filePath}`);
  } else {
    const w = window.open('', '_blank');
    w.document.write(html);
    w.print();
  }
}

function downloadBrowserFile(content, name, mime) {
  const blob = new Blob([content], { type: mime });
  const u = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = u; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(u), 3000);
}

// ===== SEMAKAN KEMASKINI GITHUB =====
async function checkUpdates() {
  showModal('🚀 Kemaskini NetCad', `Versi dipasang: <strong>v${APP_VERSION}</strong><br><br>Menyemak GitHub Releases...`, []);
  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rel = await res.json();
    const tag = rel.tag_name || `v${APP_VERSION}`;
    const exe = (rel.assets || []).find(a => a.name.endsWith('.exe'));
    const url = exe ? exe.browser_download_url : rel.html_url;
    const isNew = tag.replace(/^v/i, '') !== APP_VERSION;
    showModal(
      '🚀 Kemaskini NetCad',
      isNew
        ? `Versi baharu tersedia: <strong>${tag}</strong><br><pre style="white-space:pre-wrap;background:#0d1015;padding:8px;border-radius:4px">${rel.body || ''}</pre>`
        : `✅ NetCad anda sudah versi terkini (<strong>${tag}</strong>).`,
      [{ label: '⬇ Muat Turun Installer (.exe)', cls: 'green', onClick: () => window.NetCadAPI ? window.NetCadAPI.openExternal(url) : window.open(url, '_blank') }]
    );
  } catch (err) {
    showModal('🚀 Kemaskini NetCad', `Gagal menyemak kemaskini (${err.message}).`, []);
  }
}

function showModal(title, html, actions) {
  modalTitle.textContent = title;
  modalBody.innerHTML = html;
  modalActions.innerHTML = '';
  for (const a of actions) {
    const b = document.createElement('button');
    b.className = `mini-btn ${a.cls || ''}`;
    b.textContent = a.label;
    b.addEventListener('click', a.onClick);
    modalActions.appendChild(b);
  }
  modalBox.classList.remove('hidden');
}

// ===== PENDAFTARAN ACARA UI =====
function toggleSetting(key, btnId) {
  settings[key] = !settings[key];
  document.getElementById(btnId).classList.toggle('active', settings[key]);
  logCmd(`${key.toUpperCase()}: ${settings[key] ? 'ON' : 'OFF'}`);
  render();
}

function switchSideTab(name) {
  document.querySelectorAll('.stab').forEach(b => b.classList.toggle('active', b.dataset.side === name));
  document.querySelectorAll('.side-content').forEach(p => p.classList.toggle('active', p.id === `side-${name}`));
  if (name === 'boq') updateBoqPanel();
}

document.querySelectorAll('.rtab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.rtab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.ribbon-pane').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`pane-${btn.dataset.tab}`).classList.add('active');
  });
});

document.querySelectorAll('.stab').forEach(btn => {
  btn.addEventListener('click', () => switchSideTab(btn.dataset.side));
});

document.querySelectorAll('.rbtn[data-cmd]').forEach(btn => {
  btn.addEventListener('click', () => startCommand(btn.dataset.cmd));
});

document.querySelectorAll('.rbtn[data-block]').forEach(btn => {
  btn.addEventListener('click', () => startCommand('INSERT_BLOCK', { blockName: btn.dataset.block, rot: 0 }));
});

layerSelect.addEventListener('change', () => {
  doc.activeLayer = layerSelect.value;
  renderLayerUI();
});

document.getElementById('btn-layer-mgr').addEventListener('click', () => switchSideTab('layers'));
document.getElementById('btn-boq-open').addEventListener('click', () => switchSideTab('boq'));
document.getElementById('btn-refresh-boq').addEventListener('click', updateBoqPanel);
document.getElementById('btn-dl-boq').addEventListener('click', doExportBoqCsv);
document.getElementById('btn-export-boq').addEventListener('click', doExportBoqCsv);
document.getElementById('btn-attach-map').addEventListener('click', doAttachBaseMap);
document.getElementById('btn-cal-map').addEventListener('click', () => {
  if (!doc.underlay) { logCmd('Sila muatkan Base Map dahulu.'); return; }
  startCommand('CALMAP');
});

document.getElementById('btn-draw-fo').addEventListener('click', () => { doc.activeLayer = 'TL-CABLE-FO'; renderLayerUI(); startCommand('PLINE'); });
document.getElementById('btn-draw-pwr').addEventListener('click', () => { doc.activeLayer = 'TL-CABLE-PWR'; renderLayerUI(); startCommand('PLINE'); });
document.getElementById('btn-draw-duct').addEventListener('click', () => { doc.activeLayer = 'TL-DUCT'; renderLayerUI(); startCommand('PLINE'); });

document.getElementById('btn-add-layer').addEventListener('click', () => {
  const n = prompt('Nama lapisan baharu (cth. TL-PHASE-A):');
  if (!n || !n.trim()) return;
  const clean = n.trim().toUpperCase();
  if (!doc.layers.find(l => l.name === clean)) {
    doc.layers.push({ name: clean, color: '#38bdf8', ltype: 'SOLID', lw: 1.5, visible: true, locked: false });
    doc.activeLayer = clean;
    syncUI();
  }
});

document.getElementById('btn-new').addEventListener('click', () => {
  if (!confirm('Mula lukisan kosong baharu?')) return;
  pushUndo();
  doc.entities = [];
  doc.underlay = null;
  doc.name = 'Lukisan_Baru.ncad';
  docNameEl.textContent = doc.name;
  selection.clear();
  syncUI();
  zoomExtents();
});

document.getElementById('btn-demo').addEventListener('click', () => {
  pushUndo();
  doc.entities = createDemoTrafficJunction(nextId);
  doc.name = 'Contoh_Smart_Traffic_4Simpang.ncad';
  docNameEl.textContent = doc.name;
  selection.clear();
  logCmd('🚦 Contoh Persimpangan Smart Traffic Light (4-Simpang) dimuatkan. Semak tab Auto-BOQ untuk kiraan automatik!');
  syncUI();
  zoomExtents();
});

document.getElementById('btn-open').addEventListener('click', () => doOpenAnyFile(false));
document.getElementById('btn-import-dxf').addEventListener('click', () => doOpenAnyFile(true));
document.getElementById('btn-save').addEventListener('click', doSaveNcad);
document.getElementById('btn-export-dxf').addEventListener('click', doExportDxf);
document.getElementById('btn-export-dxf2').addEventListener('click', doExportDxf);
document.getElementById('btn-plot').addEventListener('click', doPlotPdf);
document.getElementById('btn-plot-sheet').addEventListener('click', doPlotPdf);
document.getElementById('btn-undo').addEventListener('click', doUndo);
document.getElementById('btn-redo').addEventListener('click', doRedo);
document.getElementById('btn-update').addEventListener('click', checkUpdates);
document.getElementById('modal-close').addEventListener('click', () => modalBox.classList.add('hidden'));

document.getElementById('tog-grid').addEventListener('click', () => toggleSetting('grid', 'tog-grid'));
document.getElementById('tog-ortho').addEventListener('click', () => toggleSetting('ortho', 'tog-ortho'));
document.getElementById('tog-polar').addEventListener('click', () => toggleSetting('polar', 'tog-polar'));
document.getElementById('tog-osnap').addEventListener('click', () => toggleSetting('osnap', 'tog-osnap'));
document.getElementById('tog-lwt').addEventListener('click', () => toggleSetting('lwt', 'tog-lwt'));

// Mula dengan Contoh Persimpangan Smart Traffic Light supaya terus sedia diuji
doc.entities = createDemoTrafficJunction(nextId);
doc.name = 'Smart_Traffic_4Simpang.ncad';
docNameEl.textContent = doc.name;
resizeCanvas();
syncUI();
zoomExtents();
logCmd(`NetCad Pro v${APP_VERSION} sedia. Taip arahan AutoCAD (L, PL, C, O, TR, M, CO, RO, MI, DLI, DI, ZE, BOQ) atau klik tab Traffic & Infra.`);
