export function applyV121Fixes(api) {
  if (typeof api.renderPaperSpaceLayout === 'function') {
    api.setRenderPaperSpaceLayout((W, H) => {
      const t = api.curTab();
      const ctx = api.ctx;
      ctx.fillStyle = '#252a34';
      ctx.fillRect(0, 0, W, H);

      const margin = 36;
      const sheetH = Math.max(240, H - 125);
      const sheetW = Math.min(W - margin * 2, sheetH * 1.414);
      const sx = (W - sheetW) / 2;
      const sy = 20;

      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(sx + 6, sy + 6, sheetW, sheetH);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, sy, sheetW, sheetH);

      const pad = 14;
      const tbH = 46;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + pad, sy + pad, sheetW - pad * 2, sheetH - pad * 2);

      const vpX = sx + pad + 6, vpY = sy + pad + 6;
      const vpW = sheetW - (pad + 6) * 2, vpH = sheetH - (pad + 6) * 2 - tbH - 6;
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#475569';
      ctx.strokeRect(vpX, vpY, vpW, vpH);

      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const e of t.entities) {
        if (!api.getLayer(e.layer).visible) continue;
        const bb = api.getEntityBounds(e);
        minX = Math.min(minX, bb.minX); minY = Math.min(minY, bb.minY);
        maxX = Math.max(maxX, bb.maxX); maxY = Math.max(maxY, bb.maxY);
      }
      if (!isFinite(minX)) { minX = -20000; minY = -20000; maxX = 20000; maxY = 20000; }
      const bw = Math.max(1000, maxX - minX);
      const bh = Math.max(1000, maxY - minY);
      const pZoom = Math.min((vpW * 0.9) / bw, (vpH * 0.9) / bh);
      const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
      const pXf = (wx, wy) => ({ x: (wx - cx) * pZoom + vpX + vpW / 2, y: -(wy - cy) * pZoom + vpY + vpH / 2 });

      ctx.save();
      ctx.beginPath(); ctx.rect(vpX, vpY, vpW, vpH); ctx.clip();
      for (const e of t.entities) {
        const lay = api.getLayer(e.layer);
        if (!lay.visible) continue;
        const printLay = { ...lay, color: ['#ffffff', '#f8fafc', '#e2e8f0'].includes(lay.color) ? '#0f172a' : lay.color };
        api.drawEntity(ctx, e, printLay, false, pXf, pZoom);
      }
      ctx.restore();

      const tbY = vpY + vpH + 6;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(vpX, tbY, vpW, tbH);
      const c1 = vpX + vpW * 0.48;
      const c2 = vpX + vpW * 0.76;
      ctx.beginPath();
      ctx.moveTo(c1, tbY); ctx.lineTo(c1, tbY + tbH);
      ctx.moveTo(c2, tbY); ctx.lineTo(c2, tbY + tbH);
      ctx.stroke();

      const proj = (document.getElementById('tb-project')?.value || 'LUKISAN KEJURUTERAAN').trim();
      const dwgNo = (document.getElementById('tb-dwgno')?.value || 'NC-001').trim();
      const paper = (document.getElementById('tb-paper')?.value || 'A3').trim();
      const dateStr = `${paper} • ${new Date().toLocaleDateString('ms-MY')}`;

      const drawClippedCell = (text, x, y, maxW, font) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 4, y, Math.max(10, maxW - 8), tbH);
        ctx.clip();
        ctx.fillStyle = '#0f172a';
        ctx.font = font;
        ctx.fillText(text, x + 7, y + 32);
        ctx.restore();
      };

      ctx.fillStyle = '#475569';
      ctx.font = 'bold 8.5px Arial';
      ctx.fillText('TAJUK PROJEK', vpX + 7, tbY + 13);
      ctx.fillText('NO. LUKISAN', c1 + 7, tbY + 13);
      ctx.fillText('KERTAS / TARIKH', c2 + 7, tbY + 13);

      drawClippedCell(proj, vpX, tbY, c1 - vpX, 'bold 10px Arial');
      drawClippedCell(dwgNo, c1, tbY, c2 - c1, 'bold 9.5px Arial');
      drawClippedCell(dateStr, c2, tbY, (vpX + vpW) - c2, 'bold 9.5px Arial');
    });
  }

  const bindOnce = (el, fn) => {
    if (!el) return;
    el.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); fn(ev); };
  };

  bindOnce(document.getElementById('vc-top-btn'), () => api.zoomExtents());
  bindOnce(document.getElementById('nav-ze'), () => api.zoomExtents());
  bindOnce(document.getElementById('nav-zin'), () => {
    const t = api.curTab();
    t.space = 'model';
    t.cam.zoom = Math.min(20, t.cam.zoom * 1.25);
    api.syncUI();
  });
  bindOnce(document.getElementById('nav-zout'), () => {
    const t = api.curTab();
    t.space = 'model';
    t.cam.zoom = Math.max(0.0001, t.cam.zoom / 1.25);
    api.syncUI();
  });

  document.querySelectorAll('.vc-dir').forEach(el => {
    bindOnce(el, () => {
      const t = api.curTab();
      t.space = 'model';
      const step = 12000 / Math.max(0.2, t.cam.zoom / 0.014);
      const dir = el.dataset.vc;
      if (dir === 'N') t.cam.y += step;
      if (dir === 'S') t.cam.y -= step;
      if (dir === 'E') t.cam.x += step;
      if (dir === 'W') t.cam.x -= step;
      api.syncUI();
    });
  });

  document.querySelectorAll('.sp-tab').forEach(btn => {
    bindOnce(btn, () => {
      api.curTab().space = btn.dataset.space;
      document.querySelectorAll('.sp-tab').forEach(b => b.classList.toggle('active', b === btn));
      api.render();
    });
  });

  document.querySelectorAll('.rbtn[data-cmd]').forEach(btn => {
    bindOnce(btn, () => {
      api.curTab().space = 'model';
      api.startCommand(btn.dataset.cmd);
    });
  });

  document.querySelectorAll('.rbtn[data-block]').forEach(btn => {
    bindOnce(btn, () => {
      api.curTab().space = 'model';
      api.startCommand('INSERT_BLOCK', { blockName: btn.dataset.block, rot: 0 });
    });
  });

  ['tb-project', 'tb-dwgno', 'tb-paper'].forEach(id => {
    const inp = document.getElementById(id);
    if (inp) inp.addEventListener('input', () => api.render());
  });
}
