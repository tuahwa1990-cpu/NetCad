import { TRAFFIC_BLOCKS } from './blocks.js';

const ACI_MAP = {
  1: '#ef4444', 2: '#facc15', 3: '#4ade80', 4: '#38bdf8',
  5: '#3b82f6', 6: '#e879f9', 7: '#ffffff', 8: '#64748b',
  30: '#fb923c'
};

function hexToAci(hex) {
  const h = (hex || '#ffffff').toLowerCase();
  if (h.includes('ef44') || h.includes('dc26')) return 1;
  if (h.includes('facc') || h.includes('fbbf')) return 2;
  if (h.includes('4ade') || h.includes('10b9')) return 3;
  if (h.includes('38bd') || h.includes('22d3')) return 4;
  if (h.includes('60a5') || h.includes('3b82')) return 5;
  if (h.includes('e879') || h.includes('c084')) return 6;
  if (h.includes('fb92') || h.includes('f973')) return 30;
  if (h.includes('6474')) return 8;
  return 7;
}

export function exportDXF(doc) {
  const out = [];
  const p = (code, val) => { out.push(String(code), String(val)); };

  p(0, 'SECTION'); p(2, 'HEADER');
  p(9, '$ACADVER'); p(1, 'AC1009');
  p(9, '$INSUNITS'); p(70, 4); // mm
  p(0, 'ENDSEC');

  // TABLES (Linetypes + Layers)
  p(0, 'SECTION'); p(2, 'TABLES');
  p(0, 'TABLE'); p(2, 'LTYPE'); p(70, 3);
  p(0, 'LTYPE'); p(2, 'CONTINUOUS'); p(70, 0); p(3, 'Solid line'); p(72, 65); p(73, 0); p(40, 0);
  p(0, 'LTYPE'); p(2, 'DASHED'); p(70, 0); p(3, 'Dashed __ __'); p(72, 65); p(73, 2); p(40, 600); p(49, 400); p(49, -200);
  p(0, 'LTYPE'); p(2, 'DASHDOT'); p(70, 0); p(3, 'Dash dot __ . __'); p(72, 65); p(73, 4); p(40, 800); p(49, 400); p(49, -150); p(49, 50); p(49, -200);
  p(0, 'ENDTAB');

  p(0, 'TABLE'); p(2, 'LAYER'); p(70, doc.layers.length);
  for (const l of doc.layers) {
    p(0, 'LAYER');
    p(2, l.name);
    p(70, l.locked ? 4 : 0);
    p(62, (l.visible ? 1 : -1) * hexToAci(l.color));
    p(6, l.ltype === 'SOLID' ? 'CONTINUOUS' : l.ltype);
  }
  p(0, 'ENDTAB');
  p(0, 'ENDSEC');

  // BLOCKS
  p(0, 'SECTION'); p(2, 'BLOCKS');
  for (const [bName, bDef] of Object.entries(TRAFFIC_BLOCKS)) {
    p(0, 'BLOCK'); p(8, '0'); p(2, bName); p(70, 0); p(10, 0); p(20, 0); p(30, 0);
    for (const pr of bDef.primitives) {
      if (pr.kind === 'line') {
        p(0, 'LINE'); p(8, '0'); p(10, pr.x1); p(20, pr.y1); p(11, pr.x2); p(21, pr.y2);
      } else if (pr.kind === 'circle') {
        p(0, 'CIRCLE'); p(8, '0'); p(10, pr.x); p(20, pr.y); p(40, pr.r);
      } else if (pr.kind === 'rect') {
        const pts = [
          [pr.x, pr.y], [pr.x + pr.w, pr.y],
          [pr.x + pr.w, pr.y + pr.h], [pr.x, pr.y + pr.h]
        ];
        for (let i = 0; i < 4; i++) {
          const a = pts[i], b = pts[(i + 1) % 4];
          p(0, 'LINE'); p(8, '0'); p(10, a[0]); p(20, a[1]); p(11, b[0]); p(21, b[1]);
        }
      } else if (pr.kind === 'text') {
        p(0, 'TEXT'); p(8, '0'); p(10, pr.x); p(20, pr.y); p(40, pr.h); p(1, pr.text);
      }
    }
    p(0, 'ENDBLK');
  }
  p(0, 'ENDSEC');

  // ENTITIES
  p(0, 'SECTION'); p(2, 'ENTITIES');
  for (const e of doc.entities) {
    if (e.type === 'line') {
      p(0, 'LINE'); p(8, e.layer);
      p(10, e.x1.toFixed(3)); p(20, e.y1.toFixed(3));
      p(11, e.x2.toFixed(3)); p(21, e.y2.toFixed(3));
    } else if (e.type === 'polyline' && e.pts?.length >= 2) {
      p(0, 'POLYLINE'); p(8, e.layer); p(66, 1); p(70, e.closed ? 1 : 0);
      for (const pt of e.pts) {
        p(0, 'VERTEX'); p(8, e.layer); p(10, pt.x.toFixed(3)); p(20, pt.y.toFixed(3));
      }
      p(0, 'SEQEND');
    } else if (e.type === 'rect') {
      p(0, 'POLYLINE'); p(8, e.layer); p(66, 1); p(70, 1);
      const pts = [[e.x, e.y], [e.x + e.w, e.y], [e.x + e.w, e.y + e.h], [e.x, e.y + e.h]];
      for (const pt of pts) {
        p(0, 'VERTEX'); p(8, e.layer); p(10, pt[0].toFixed(3)); p(20, pt[1].toFixed(3));
      }
      p(0, 'SEQEND');
    } else if (e.type === 'circle') {
      p(0, 'CIRCLE'); p(8, e.layer);
      p(10, e.cx.toFixed(3)); p(20, e.cy.toFixed(3)); p(40, e.r.toFixed(3));
    } else if (e.type === 'arc') {
      p(0, 'ARC'); p(8, e.layer);
      p(10, e.cx.toFixed(3)); p(20, e.cy.toFixed(3)); p(40, e.r.toFixed(3));
      p(50, (e.startDeg).toFixed(3)); p(51, (e.endDeg).toFixed(3));
    } else if (e.type === 'text') {
      p(0, 'TEXT'); p(8, e.layer);
      p(10, e.x.toFixed(3)); p(20, e.y.toFixed(3));
      p(40, (e.h || 500).toFixed(2)); p(50, (e.rot || 0).toFixed(2));
      p(1, e.text || '');
    } else if (e.type === 'block') {
      p(0, 'INSERT'); p(8, e.layer); p(2, e.name);
      p(10, e.x.toFixed(3)); p(20, e.y.toFixed(3));
      p(41, (e.scale || 1).toFixed(3)); p(42, (e.scale || 1).toFixed(3));
      p(50, (e.rot || 0).toFixed(3));
    } else if (e.type === 'dim') {
      const dist = Math.hypot(e.x2 - e.x1, e.y2 - e.y1);
      const mx = (e.x1 + e.x2) / 2;
      const my = (e.y1 + e.y2) / 2;
      p(0, 'LINE'); p(8, e.layer); p(10, e.x1); p(20, e.y1); p(11, e.x1); p(21, e.py);
      p(0, 'LINE'); p(8, e.layer); p(10, e.x2); p(20, e.y2); p(11, e.x2); p(21, e.py);
      p(0, 'LINE'); p(8, e.layer); p(10, e.x1); p(20, e.py); p(11, e.x2); p(21, e.py);
      p(0, 'TEXT'); p(8, e.layer); p(10, mx); p(20, e.py + 250); p(40, 450); p(1, `${dist.toFixed(0)}`);
    }
  }
  p(0, 'ENDSEC');
  p(0, 'EOF');

  return out.join('\r\n');
}

export function importDXF(dxfText, nextId) {
  const lines = dxfText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const pairs = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    pairs.push([parseInt(lines[i].trim(), 10), lines[i + 1].trim()]);
  }

  const layersMap = new Map();
  const entities = [];
  let section = '';
  let i = 0;

  while (i < pairs.length) {
    const [code, val] = pairs[i];
    if (code === 0 && val === 'SECTION') {
      i++;
      if (i < pairs.length && pairs[i][0] === 2) section = pairs[i][1].toUpperCase();
      i++;
      continue;
    }
    if (code === 0 && val === 'ENDSEC') {
      section = '';
      i++;
      continue;
    }

    if (section === 'TABLES' && code === 0 && val === 'LAYER') {
      let name = '0', color = '#ffffff', ltype = 'SOLID', visible = true, locked = false;
      i++;
      while (i < pairs.length && pairs[i][0] !== 0) {
        const [c, v] = pairs[i];
        if (c === 2) name = v;
        else if (c === 62) {
          const aci = parseInt(v, 10);
          if (aci < 0) visible = false;
          color = ACI_MAP[Math.abs(aci)] || '#ffffff';
        } else if (c === 6) {
          const u = v.toUpperCase();
          if (u.includes('DASH') && u.includes('DOT')) ltype = 'DASHDOT';
          else if (u.includes('DASH') || u.includes('HIDDEN')) ltype = 'DASHED';
        } else if (c === 70) {
          if (parseInt(v, 10) & 4) locked = true;
        }
        i++;
      }
      layersMap.set(name, { name, color, ltype, lw: 1.5, visible, locked });
      continue;
    }

    if (section === 'ENTITIES' && code === 0) {
      const etype = val.toUpperCase();
      i++;
      if (etype === 'LINE') {
        const e = { id: nextId(), type: 'line', layer: '0', x1: 0, y1: 0, x2: 0, y2: 0 };
        while (i < pairs.length && pairs[i][0] !== 0) {
          const [c, v] = pairs[i];
          if (c === 8) e.layer = v;
          else if (c === 10) e.x1 = parseFloat(v);
          else if (c === 20) e.y1 = parseFloat(v);
          else if (c === 11) e.x2 = parseFloat(v);
          else if (c === 21) e.y2 = parseFloat(v);
          i++;
        }
        entities.push(e);
        continue;
      } else if (etype === 'CIRCLE') {
        const e = { id: nextId(), type: 'circle', layer: '0', cx: 0, cy: 0, r: 100 };
        while (i < pairs.length && pairs[i][0] !== 0) {
          const [c, v] = pairs[i];
          if (c === 8) e.layer = v;
          else if (c === 10) e.cx = parseFloat(v);
          else if (c === 20) e.cy = parseFloat(v);
          else if (c === 40) e.r = parseFloat(v);
          i++;
        }
        entities.push(e);
        continue;
      } else if (etype === 'ARC') {
        const e = { id: nextId(), type: 'arc', layer: '0', cx: 0, cy: 0, r: 100, startDeg: 0, endDeg: 90 };
        while (i < pairs.length && pairs[i][0] !== 0) {
          const [c, v] = pairs[i];
          if (c === 8) e.layer = v;
          else if (c === 10) e.cx = parseFloat(v);
          else if (c === 20) e.cy = parseFloat(v);
          else if (c === 40) e.r = parseFloat(v);
          else if (c === 50) e.startDeg = parseFloat(v);
          else if (c === 51) e.endDeg = parseFloat(v);
          i++;
        }
        entities.push(e);
        continue;
      } else if (etype === 'LWPOLYLINE') {
        const e = { id: nextId(), type: 'polyline', layer: '0', pts: [], closed: false };
        let curPt = null;
        while (i < pairs.length && pairs[i][0] !== 0) {
          const [c, v] = pairs[i];
          if (c === 8) e.layer = v;
          else if (c === 70) e.closed = (parseInt(v, 10) & 1) === 1;
          else if (c === 10) { curPt = { x: parseFloat(v), y: 0 }; e.pts.push(curPt); }
          else if (c === 20 && curPt) curPt.y = parseFloat(v);
          i++;
        }
        if (e.pts.length >= 2) entities.push(e);
        continue;
      } else if (etype === 'POLYLINE') {
        const e = { id: nextId(), type: 'polyline', layer: '0', pts: [], closed: false };
        while (i < pairs.length && pairs[i][0] !== 0) {
          const [c, v] = pairs[i];
          if (c === 8) e.layer = v;
          else if (c === 70) e.closed = (parseInt(v, 10) & 1) === 1;
          i++;
        }
        while (i < pairs.length) {
          if (pairs[i][0] === 0 && pairs[i][1].toUpperCase() === 'VERTEX') {
            i++;
            const pt = { x: 0, y: 0 };
            while (i < pairs.length && pairs[i][0] !== 0) {
              if (pairs[i][0] === 10) pt.x = parseFloat(pairs[i][1]);
              else if (pairs[i][0] === 20) pt.y = parseFloat(pairs[i][1]);
              i++;
            }
            e.pts.push(pt);
          } else if (pairs[i][0] === 0 && pairs[i][1].toUpperCase() === 'SEQEND') {
            i++;
            break;
          } else {
            i++;
          }
        }
        if (e.pts.length >= 2) entities.push(e);
        continue;
      } else if (etype === 'TEXT' || etype === 'MTEXT') {
        const e = { id: nextId(), type: 'text', layer: '0', x: 0, y: 0, h: 400, rot: 0, text: '' };
        while (i < pairs.length && pairs[i][0] !== 0) {
          const [c, v] = pairs[i];
          if (c === 8) e.layer = v;
          else if (c === 10) e.x = parseFloat(v);
          else if (c === 20) e.y = parseFloat(v);
          else if (c === 40) e.h = parseFloat(v) || 400;
          else if (c === 50) e.rot = parseFloat(v) || 0;
          else if (c === 1 || c === 3) e.text += v.replace(/\\P/g, ' ');
          i++;
        }
        if (e.text) entities.push(e);
        continue;
      } else if (etype === 'INSERT') {
        const e = { id: nextId(), type: 'block', layer: '0', name: 'TL-PRIMARY', x: 0, y: 0, scale: 1, rot: 0 };
        while (i < pairs.length && pairs[i][0] !== 0) {
          const [c, v] = pairs[i];
          if (c === 8) e.layer = v;
          else if (c === 2) e.name = v;
          else if (c === 10) e.x = parseFloat(v);
          else if (c === 20) e.y = parseFloat(v);
          else if (c === 41) e.scale = parseFloat(v) || 1;
          else if (c === 50) e.rot = parseFloat(v) || 0;
          i++;
        }
        entities.push(e);
        continue;
      }
    }
    i++;
  }

  return { layers: Array.from(layersMap.values()), entities };
}
