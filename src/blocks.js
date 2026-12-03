export const DEFAULT_LAYERS = [
  { name: '0',             color: '#ffffff', ltype: 'SOLID',   lw: 1,   visible: true, locked: false },
  { name: 'BASEMAP',       color: '#64748b', ltype: 'SOLID',   lw: 1,   visible: true, locked: false },
  { name: 'ROAD-EDGE',     color: '#cbd5e1', ltype: 'SOLID',   lw: 2,   visible: true, locked: false },
  { name: 'ROAD-CL',       color: '#fbbf24', ltype: 'DASHED',  lw: 1,   visible: true, locked: false },
  { name: 'ROAD-MARKING',  color: '#f8fafc', ltype: 'SOLID',   lw: 1.5, visible: true, locked: false },
  { name: 'TL-POLE',       color: '#38bdf8', ltype: 'SOLID',   lw: 2,   visible: true, locked: false },
  { name: 'TL-CONTROLLER', color: '#ef4444', ltype: 'SOLID',   lw: 2,   visible: true, locked: false },
  { name: 'TL-LOOP',       color: '#facc15', ltype: 'SOLID',   lw: 1.8, visible: true, locked: false },
  { name: 'TL-SENSOR-AI',  color: '#e879f9', ltype: 'SOLID',   lw: 1.8, visible: true, locked: false },
  { name: 'TL-CABLE-PWR',  color: '#fb923c', ltype: 'DASHED',  lw: 1.8, visible: true, locked: false },
  { name: 'TL-CABLE-FO',   color: '#4ade80', ltype: 'DASHDOT', lw: 1.8, visible: true, locked: false },
  { name: 'TL-DUCT',       color: '#60a5fa', ltype: 'DASHED',  lw: 2,   visible: true, locked: false },
  { name: 'DIM',           color: '#22d3ee', ltype: 'SOLID',   lw: 1,   visible: true, locked: false },
  { name: 'TEXT',          color: '#e2e8f0', ltype: 'SOLID',   lw: 1,   visible: true, locked: false }
];

// Geometri blok dalam unit mm (pusat 0,0)
export const TRAFFIC_BLOCKS = {
  'TL-PRIMARY': {
    label: 'Tiang Lampu Isyarat Primer',
    defaultLayer: 'TL-POLE',
    primitives: [
      { kind: 'circle', x: 0, y: 0, r: 380 },
      { kind: 'circle', x: 0, y: 0, r: 140 },
      { kind: 'line', x1: -500, y1: 0, x2: 500, y2: 0 },
      { kind: 'line', x1: 0, y1: -500, x2: 0, y2: 500 },
      { kind: 'line', x1: 380, y1: 0, x2: 950, y2: 0 },
      { kind: 'circle', x: 1120, y: 0, r: 170 }
    ]
  },
  'TL-CANTILEVER': {
    label: 'Tiang Cantilever (Mast Arm 6m)',
    defaultLayer: 'TL-POLE',
    primitives: [
      { kind: 'rect', x: -350, y: -350, w: 700, h: 700 },
      { kind: 'circle', x: 0, y: 0, r: 220 },
      { kind: 'line', x1: 0, y1: 0, x2: 5500, y2: 0 },
      { kind: 'rect', x: 2400, y: -260, w: 650, h: 520 },
      { kind: 'rect', x: 4700, y: -260, w: 650, h: 520 }
    ]
  },
  'TL-CONTROLLER': {
    label: 'Kabinet Smart Traffic Controller',
    defaultLayer: 'TL-CONTROLLER',
    primitives: [
      { kind: 'rect', x: -750, y: -500, w: 1500, h: 1000 },
      { kind: 'line', x1: -750, y1: -500, x2: 750, y2: 500 },
      { kind: 'line', x1: -750, y1: 500, x2: 750, y2: -500 },
      { kind: 'text', x: 0, y: 780, text: 'TC', h: 420 }
    ]
  },
  'TL-LOOP': {
    label: 'Inductive Loop Detector (2m x 4m)',
    defaultLayer: 'TL-LOOP',
    primitives: [
      { kind: 'rect', x: -1000, y: -2000, w: 2000, h: 4000 },
      { kind: 'line', x1: -1000, y1: -1400, x2: 1000, y2: -1400 },
      { kind: 'line', x1: -1000, y1: 1400, x2: 1000, y2: 1400 },
      { kind: 'line', x1: 0, y1: -2000, x2: 0, y2: 2000 }
    ]
  },
  'TL-AI-CAM': {
    label: 'Kamera AI / Radar ANPR',
    defaultLayer: 'TL-SENSOR-AI',
    primitives: [
      { kind: 'rect', x: -350, y: -260, w: 700, h: 520 },
      { kind: 'line', x1: 350, y1: 0, x2: 3800, y2: 1600 },
      { kind: 'line', x1: 350, y1: 0, x2: 3800, y2: -1600 },
      { kind: 'line', x1: 3800, y1: -1600, x2: 3800, y2: 1600 }
    ]
  },
  'TL-PED': {
    label: 'Isyarat Pejalan Kaki & Push Button',
    defaultLayer: 'TL-POLE',
    primitives: [
      { kind: 'circle', x: 0, y: 0, r: 300 },
      { kind: 'line', x1: -210, y1: -210, x2: 210, y2: 210 },
      { kind: 'line', x1: -210, y1: 210, x2: 210, y2: -210 },
      { kind: 'text', x: 0, y: 520, text: 'PED', h: 280 }
    ]
  },
  'TL-FEEDER': {
    label: 'Feeder Pillar TNB',
    defaultLayer: 'TL-CONTROLLER',
    primitives: [
      { kind: 'rect', x: -600, y: -400, w: 1200, h: 800 },
      { kind: 'line', x1: -120, y1: 240, x2: 140, y2: 20 },
      { kind: 'line', x1: 140, y1: 20, x2: -80, y2: 20 },
      { kind: 'line', x1: -80, y1: 20, x2: 160, y2: -240 },
      { kind: 'text', x: 0, y: 660, text: 'FP', h: 350 }
    ]
  },
  'TL-MANHOLE': {
    label: 'Manhole / Junction Box (JB)',
    defaultLayer: 'TL-DUCT',
    primitives: [
      { kind: 'rect', x: -450, y: -450, w: 900, h: 900 },
      { kind: 'rect', x: -300, y: -300, w: 600, h: 600 },
      { kind: 'text', x: 0, y: 650, text: 'JB', h: 280 }
    ]
  },
  'ARROW-S': {
    label: 'Anak Panah Terus',
    defaultLayer: 'ROAD-MARKING',
    primitives: [
      { kind: 'line', x1: 0, y1: -1800, x2: 0, y2: 1800 },
      { kind: 'line', x1: 0, y1: 1800, x2: -600, y2: 900 },
      { kind: 'line', x1: 0, y1: 1800, x2: 600, y2: 900 }
    ]
  },
  'ARROW-L': {
    label: 'Anak Panah Belok Kiri',
    defaultLayer: 'ROAD-MARKING',
    primitives: [
      { kind: 'line', x1: 0, y1: -1600, x2: 0, y2: 600 },
      { kind: 'line', x1: 0, y1: 600, x2: -1300, y2: 600 },
      { kind: 'line', x1: -1300, y1: 600, x2: -750, y2: 1100 },
      { kind: 'line', x1: -1300, y1: 600, x2: -750, y2: 100 }
    ]
  },
  'ARROW-R': {
    label: 'Anak Panah Belok Kanan',
    defaultLayer: 'ROAD-MARKING',
    primitives: [
      { kind: 'line', x1: 0, y1: -1600, x2: 0, y2: 600 },
      { kind: 'line', x1: 0, y1: 600, x2: 1300, y2: 600 },
      { kind: 'line', x1: 1300, y1: 600, x2: 750, y2: 1100 },
      { kind: 'line', x1: 1300, y1: 600, x2: 750, y2: 100 }
    ]
  }
};

export function createDemoTrafficJunction(nextId) {
  const ents = [];
  const add = (e) => ents.push({ id: nextId(), ...e });

  // Lebar jalan 14m (2 lorong setiap arah = 7000mm dari pusat)
  const W = 7000;
  const L = 32000;

  // Sempadan jalan 4 simpang
  add({ type: 'line', layer: 'ROAD-EDGE', x1: -L, y1: W, x2: -W, y2: W });
  add({ type: 'line', layer: 'ROAD-EDGE', x1: -W, y1: W, x2: -W, y2: L });
  add({ type: 'line', layer: 'ROAD-EDGE', x1: W, y1: L, x2: W, y2: W });
  add({ type: 'line', layer: 'ROAD-EDGE', x1: W, y1: W, x2: L, y2: W });
  add({ type: 'line', layer: 'ROAD-EDGE', x1: L, y1: -W, x2: W, y2: -W });
  add({ type: 'line', layer: 'ROAD-EDGE', x1: W, y1: -W, x2: W, y2: -L });
  add({ type: 'line', layer: 'ROAD-EDGE', x1: -W, y1: -L, x2: -W, y2: -W });
  add({ type: 'line', layer: 'ROAD-EDGE', x1: -W, y1: -W, x2: -L, y2: -W });

  // Garisan tengah jalan (Centerline)
  add({ type: 'line', layer: 'ROAD-CL', x1: -L, y1: 0, x2: -W - 1500, y2: 0 });
  add({ type: 'line', layer: 'ROAD-CL', x1: W + 1500, y1: 0, x2: L, y2: 0 });
  add({ type: 'line', layer: 'ROAD-CL', x1: 0, y1: W + 1500, x2: 0, y2: L });
  add({ type: 'line', layer: 'ROAD-CL', x1: 0, y1: -L, x2: 0, y2: -W - 1500 });

  // Garisan henti (Stop lines)
  add({ type: 'line', layer: 'ROAD-MARKING', x1: -W - 1500, y1: -W, x2: -W - 1500, y2: 0 });
  add({ type: 'line', layer: 'ROAD-MARKING', x1: W + 1500, y1: 0, x2: W + 1500, y2: W });
  add({ type: 'line', layer: 'ROAD-MARKING', x1: 0, y1: -W - 1500, x2: W, y2: -W - 1500 });
  add({ type: 'line', layer: 'ROAD-MARKING', x1: -W, y1: W + 1500, x2: 0, y2: W + 1500 });

  // Tiang Cantilever & Primer di 4 penjuru
  add({ type: 'block', layer: 'TL-POLE', name: 'TL-CANTILEVER', x: -8500, y: -8500, scale: 1, rot: 90 });
  add({ type: 'block', layer: 'TL-POLE', name: 'TL-CANTILEVER', x: 8500, y: 8500, scale: 1, rot: 270 });
  add({ type: 'block', layer: 'TL-POLE', name: 'TL-CANTILEVER', x: 8500, y: -8500, scale: 1, rot: 180 });
  add({ type: 'block', layer: 'TL-POLE', name: 'TL-CANTILEVER', x: -8500, y: 8500, scale: 1, rot: 0 });

  add({ type: 'block', layer: 'TL-POLE', name: 'TL-PRIMARY', x: -10200, y: 8200, scale: 1, rot: 0 });
  add({ type: 'block', layer: 'TL-POLE', name: 'TL-PRIMARY', x: 10200, y: -8200, scale: 1, rot: 180 });

  // Kabinet Controller & Feeder Pillar TNB
  add({ type: 'block', layer: 'TL-CONTROLLER', name: 'TL-CONTROLLER', x: 11500, y: 11500, scale: 1, rot: 0 });
  add({ type: 'block', layer: 'TL-CONTROLLER', name: 'TL-FEEDER', x: 14800, y: 11500, scale: 1, rot: 0 });

  // Inductive Loop Detectors & AI Smart Cameras
  add({ type: 'block', layer: 'TL-LOOP', name: 'TL-LOOP', x: -12500, y: -3500, scale: 1, rot: 90 });
  add({ type: 'block', layer: 'TL-LOOP', name: 'TL-LOOP', x: 12500, y: 3500, scale: 1, rot: 90 });
  add({ type: 'block', layer: 'TL-LOOP', name: 'TL-LOOP', x: 3500, y: -12500, scale: 1, rot: 0 });
  add({ type: 'block', layer: 'TL-LOOP', name: 'TL-LOOP', x: -3500, y: 12500, scale: 1, rot: 0 });

  add({ type: 'block', layer: 'TL-SENSOR-AI', name: 'TL-AI-CAM', x: -9200, y: -9200, scale: 1, rot: 170 });
  add({ type: 'block', layer: 'TL-SENSOR-AI', name: 'TL-AI-CAM', x: 9200, y: 9200, scale: 1, rot: 350 });

  // Manhole / JB di 4 penjuru
  add({ type: 'block', layer: 'TL-DUCT', name: 'TL-MANHOLE', x: -9600, y: -9600, scale: 1, rot: 0 });
  add({ type: 'block', layer: 'TL-DUCT', name: 'TL-MANHOLE', x: 9600, y: -9600, scale: 1, rot: 0 });
  add({ type: 'block', layer: 'TL-DUCT', name: 'TL-MANHOLE', x: 9600, y: 9600, scale: 1, rot: 0 });
  add({ type: 'block', layer: 'TL-DUCT', name: 'TL-MANHOLE', x: -9600, y: 9600, scale: 1, rot: 0 });

  // Laluan Ducting HDPE & Kabel Fibre Optic sekeliling persimpangan
  add({
    type: 'polyline', layer: 'TL-DUCT', closed: true,
    pts: [{ x: -9600, y: -9600 }, { x: 9600, y: -9600 }, { x: 9600, y: 9600 }, { x: -9600, y: 9600 }]
  });
  add({
    type: 'polyline', layer: 'TL-CABLE-FO', closed: false,
    pts: [{ x: 11500, y: 11500 }, { x: 9600, y: 9600 }, { x: -9600, y: 9600 }, { x: -9600, y: -9600 }]
  });
  add({
    type: 'polyline', layer: 'TL-CABLE-PWR', closed: false,
    pts: [{ x: 14800, y: 11500 }, { x: 11500, y: 11500 }, { x: 9600, y: 9600 }, { x: 9600, y: -9600 }]
  });

  // Anak panah lorong
  add({ type: 'block', layer: 'ROAD-MARKING', name: 'ARROW-S', x: -20000, y: -3500, scale: 1, rot: 270 });
  add({ type: 'block', layer: 'ROAD-MARKING', name: 'ARROW-S', x: 20000, y: 3500, scale: 1, rot: 90 });
  add({ type: 'block', layer: 'ROAD-MARKING', name: 'ARROW-S', x: 3500, y: -20000, scale: 1, rot: 0 });
  add({ type: 'block', layer: 'ROAD-MARKING', name: 'ARROW-S', x: -3500, y: 20000, scale: 1, rot: 180 });

  // Dimensi & Label
  add({ type: 'dim', layer: 'DIM', x1: -W, y1: -26000, x2: W, y2: -26000, px: 0, py: -29000, aligned: false });
  add({ type: 'text', layer: 'TEXT', x: -32000, y: 34200, text: 'PELAN SUSUN ATUR SMART TRAFFIC LIGHT (UNIT: MM)', h: 1100, rot: 0 });
  add({ type: 'text', layer: 'TEXT', x: 11500, y: 14800, text: 'SMART AI CONTROLLER & TNB FEEDER', h: 650, rot: 0 });

  return ents;
}
