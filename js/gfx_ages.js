'use strict';
// Buildings, vehicles and effects for the Iron Age through to the Future.
// Same conventions as gfx_build.js: draw into a box BOX_H tall, ground at gy, centred on sx, w wide.
(function (E) {
  const P = E.spr;
  const { px, H, sh, disc, ellipse, line } = P;
  const SNOW = P.SNOW;

  // ---------- Shared pieces ----------
  const STONE = '#b0a898', BRICK = '#a8503a', CONCRETE = '#b8b8b0', GLASS = '#5a7a9a', STEEL = '#8a929c';
  const winLit = (lit) => (lit ? '#ffd98a' : '#2a3448');
  function bricks(c, x, y, w, h, base, seed) {
    px(c, x, y, w, h, base);
    for (let r = 0; r * 3 < h; r++) {
      const yy = y + r * 3;
      px(c, x, yy + 2, w, 1, sh(base, 0.72));
      for (let i = (r % 2 ? 2 : 0); i < w; i += 5) px(c, x + i, yy, 1, 2, sh(base, 0.78));
      for (let i = 0; i < w; i += 7) if (H(i + r * 13, seed) < 0.3) px(c, x + i + 1, yy, 3, 2, sh(base, 0.9 + H(i, r) * 0.25));
    }
    px(c, x + w - 2, y, 2, h, 'rgba(0,0,0,0.14)');
  }
  function stoneWall(c, x, y, w, h, base, seed) { P.wallTex(c, x, y, w, h, 'stone', { stone: base || STONE }, seed || 7); }
  function panel(c, x, y, w, h, base) {
    px(c, x, y, w, h, base);
    px(c, x, y, w, 1, sh(base, 1.15));
    for (let yy = y + 6; yy < y + h; yy += 7) px(c, x, yy, w, 1, sh(base, 0.86));
    px(c, x + w - 2, y, 2, h, 'rgba(0,0,0,0.14)');
  }
  function win(c, x, y, w, h, lit, frame, sash) {
    px(c, x - 1, y - 1, w + 2, h + 2, frame || '#3a2e24');
    px(c, x, y, w, h, winLit(lit));
    if (lit) px(c, x + 1, y + 1, Math.max(1, w - 2), Math.max(1, h - 2), '#fff0c0');
    else px(c, x, y, 1, Math.min(2, h), '#5a6a8a');
    if (sash) px(c, x, y + (h >> 1), w, 1, frame || '#3a2e24');
    if (w >= 4 && !sash) px(c, x + (w >> 1), y, 1, h, frame || '#3a2e24');
  }
  function glassBand(c, x, y, w, h, lit, seed) {
    px(c, x, y, w, h, lit ? '#3a4a5e' : GLASS);
    for (let i = 0; i < w; i += 4) {
      const on = lit && H(i, seed) < 0.55;
      px(c, x + i, y, 3, h, on ? '#ffdf9a' : lit ? '#2a3442' : H(i, seed) < 0.3 ? '#7a9aba' : '#5a7a9a');
      px(c, x + i + 3, y, 1, h, '#3a4a5a');
    }
    if (!lit) for (let i = 0; i < h; i++) px(c, x + (i * 3) % w, y + i, 2, 1, 'rgba(255,255,255,0.25)');
  }
  function flatRoof(c, x, y, w, col) { px(c, x - 1, y - 2, w + 2, 2, col || '#6a6a6a'); px(c, x - 1, y - 2, w + 2, 1, sh(col || '#6a6a6a', 1.2)); }
  function chimneyStack(c, x, y, h, pots) {
    bricks(c, x, y, 6, h, '#9a4a34', 3);
    px(c, x - 1, y, 8, 2, '#6a3424');
    for (let i = 0; i < (pots || 1); i++) px(c, x + 1 + i * 3, y - 3, 2, 3, '#b06040');
  }
  function sign(c, x, y, w, h, col, txtCol) {
    px(c, x, y, w, h, col); px(c, x, y, w, 1, sh(col, 1.3)); px(c, x, y + h - 1, w, 1, sh(col, 0.6));
    for (let i = 2; i < w - 2; i += 2) px(c, x + i, y + (h >> 1), 1, 1, txtCol || '#f0e8d0');
  }
  function columns(c, x, y, w, h, n, col) {
    for (let i = 0; i < n; i++) {
      const cx = x + Math.round((i + 0.5) * w / n) - 1;
      px(c, cx, y, 3, h, col); px(c, cx, y, 1, h, sh(col, 1.15)); px(c, cx + 2, y, 1, h, sh(col, 0.8));
      px(c, cx - 1, y, 5, 1, sh(col, 0.9)); px(c, cx - 1, y + h - 1, 5, 1, sh(col, 0.9));
    }
  }
  function pediment(c, sx, y, halfW, h, col) {
    for (let r = 0; r < h; r++) { const hw = Math.round((r + 1) / h * halfW); px(c, sx - hw, y - h + r, hw * 2, 1, r === h - 1 ? sh(col, 0.8) : col); }
    px(c, sx - halfW - 1, y, halfW * 2 + 2, 2, sh(col, 0.85));
  }
  function crenels(c, x, y, w, col) { for (let i = 0; i < w; i += 4) px(c, x + i, y - 3, 2, 3, col); }
  function flag(c, x, y, col, t) {
    px(c, x, y, 1, 12, '#4a3a2e');
    const f = Math.floor((t || 0) * 4) % 2;
    px(c, x + 1, y, 6, 4, col); px(c, x + 1, y + 4 - f, 4, 1, col); px(c, x + 6, y + f, 1, 3, sh(col, 0.8));
  }
  function wheel(c, cx, cy, r, ang, col, spokes) {
    for (let a = 0; a < 6.283; a += 0.15) px(c, Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1, col);
    for (let i = 0; i < (spokes || 6); i++) { const a = ang + i * 6.283 / (spokes || 6); line(c, cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r, col); }
  }
  const roofMat = (g) => (g.roof === 'flat' || g.roof === 'hide' ? 'tile' : g.roof === 'palm' ? 'thatch' : g.roof);

  // ---------- Homes ----------
  function cottage(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2, ww = w - 4;
    stoneWall(c, x0, gy - 22, ww, 22, g.mud ? '#c8a07a' : STONE, 5);
    win(c, x0 + 5, gy - 16, 5, 6, o.lit, '#4a3a2a'); px(c, x0 + 3, gy - 16, 2, 6, '#5a7a4a'); px(c, x0 + 10, gy - 16, 2, 6, '#5a7a4a');
    win(c, x0 + ww - 11, gy - 16, 5, 6, o.lit, '#4a3a2a');
    px(c, x0 + ww - 12, gy - 9, 7, 2, '#7a5a3a'); for (let i = 0; i < 6; i += 2) px(c, x0 + ww - 12 + i, gy - 10, 1, 1, i % 4 ? '#e85a7a' : '#f0d040');
    P.door(c, sx - 2, gy - 12, 6, 12, g, true);
    P.gable(c, sx, gy - 21, (w >> 1) + 3, 15, roofMat(g), Object.assign({ shingle: '#5a5a62' }, g), 11, o.snowy);
    chimneyStack(c, sx + (w >> 1) - 9, gy - 40, 10, 1);
  }
  function townhouse(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 3, ww = w - 6;
    stoneWall(c, x0, gy - 16, ww, 16, STONE, 9);
    P.door(c, sx - 3, gy - 12, 6, 12, g, true);
    win(c, x0 + 3, gy - 12, 5, 6, o.lit); win(c, x0 + ww - 8, gy - 12, 5, 6, o.lit);
    // Jettied upper floor in timber frame
    P.wallTex(c, x0 - 2, gy - 34, ww + 4, 18, 'wattle', { plaster: '#e8dcc0', beam: '#3a2a1e' }, 21);
    px(c, x0 - 3, gy - 17, ww + 6, 2, '#3a2a1e');
    for (const ox of [4, ww / 2 - 2, ww - 9]) win(c, x0 + Math.round(ox), gy - 30, 4, 6, o.lit, '#3a2a1e');
    P.gable(c, sx, gy - 33, (w >> 1) + 3, 22, g.roof === 'thatch' ? 'tile' : roofMat(g), g, 23, o.snowy);
    // Dormer and chimney
    px(c, sx - 3, gy - 46, 6, 6, '#e8dcc0'); win(c, sx - 2, gy - 45, 4, 4, o.lit, '#3a2a1e'); px(c, sx - 4, gy - 48, 8, 2, '#7a3a24');
    chimneyStack(c, x0 + ww - 6, gy - 58, 14, 2);
  }
  function terrace(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2;
    bricks(c, x0, gy - 40, ww, 40, BRICK, 3);
    px(c, x0, gy - 21, ww, 2, '#d8d0c0');
    const units = 3, uw = ww / units;
    for (let u = 0; u < units; u++) {
      const ux = Math.round(x0 + u * uw);
      P.door(c, ux + 3, gy - 12, 5, 12, { wood: ['#2a3a5a', '#5a1a1a', '#1a4a2a'][u] }, false);
      px(c, ux + 2, gy - 1, 7, 1, '#9a948a');
      win(c, ux + uw - 9, gy - 15, 5, 9, o.lit && H(u, 5) < 0.7, '#e8e0d0', true);
      win(c, ux + 3, gy - 35, 5, 9, o.lit && H(u, 6) < 0.5, '#e8e0d0', true);
      win(c, ux + uw - 9, gy - 35, 5, 9, o.lit && H(u, 7) < 0.5, '#e8e0d0', true);
      if (u > 0) px(c, ux, gy - 40, 1, 40, sh(BRICK, 0.7));
    }
    for (let i = 0; i < ww; i++) px(c, x0 + i, gy - 41, 1, 1, '#4a4a52');
    P.gable(c, sx, gy - 41, (w >> 1) + 1, 9, 'shingle', { shingle: '#4a4e5a' }, 5, o.snowy);
    chimneyStack(c, x0 + 6, gy - 56, 8, 3); chimneyStack(c, x0 + ww - 12, gy - 56, 8, 3);
  }
  function bungalow(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 3, ww = w - 6;
    const cols = ['#d8e0e8', '#e8dcc0', '#c8dcc8', '#e8c8b0', '#f0f0e8'];
    const wc = cols[Math.floor(H(o.seed || 1, 3) * cols.length)];
    for (let y = gy - 20; y < gy - 2; y += 2) { px(c, x0, y, ww, 2, wc); px(c, x0, y + 1, ww, 1, sh(wc, 0.86)); }
    px(c, x0 - 1, gy - 3, ww + 2, 3, '#8a847c');
    win(c, x0 + 4, gy - 16, 8, 7, o.lit, '#f8f8f0'); win(c, x0 + ww - 12, gy - 16, 8, 7, o.lit, '#f8f8f0');
    P.door(c, sx - 3, gy - 14, 6, 11, { wood: '#8a3a2a' });
    // Verandah
    px(c, x0 - 3, gy - 22, ww + 6, 2, '#f0f0e8');
    for (const ox of [-3, ww / 2 - 1, ww + 1]) px(c, x0 + Math.round(ox), gy - 20, 2, 17, '#f0f0e8');
    const roof = g.mud ? '#b06a40' : g.reed ? '#8aa0a8' : '#a04a3a';
    // Hip roof (trapezoid)
    for (let r = 0; r < 10; r++) { const inset = 10 - r; px(c, x0 - 4 + inset, gy - 32 + r, ww + 8 - inset * 2, 1, r % 3 === 2 ? sh(roof, 0.8) : roof); }
    if (o.snowy) px(c, x0 + 6, gy - 32, ww - 12, 2, SNOW);
    // TV aerial and chimney
    line(c, x0 + ww - 8, gy - 32, x0 + ww - 8, gy - 44, '#7a7a7a');
    for (let i = 0; i < 4; i++) px(c, x0 + ww - 12 + i, gy - 42 + i * 2, 8 - i * 2, 1, '#9a9a9a');
    px(c, x0 + 6, gy - 37, 5, 7, '#9a4a34');
    // Picket fence
    for (let i = -6; i < ww + 6; i += 3) px(c, x0 + i, gy - 5, 1, 5, '#f0f0e8');
    px(c, x0 - 6, gy - 4, 6, 1, '#f0f0e8'); px(c, x0 + ww, gy - 4, 6, 1, '#f0f0e8');
  }
  function apartments(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2, floors = 7, fh = 11;
    const top = gy - floors * fh - 4;
    panel(c, x0, top, ww, gy - top, CONCRETE);
    for (let f = 0; f < floors; f++) {
      const y = gy - (f + 1) * fh;
      for (let i = 3; i < ww - 6; i += 8) {
        const lit = o.lit && H(f * 17 + i, 41) < 0.55;
        win(c, x0 + i, y + 2, 5, 6, lit, '#6a6a6a');
      }
      if (f > 0) { px(c, x0 - 2, y + 8, ww + 4, 1, '#8a8a8a'); for (let i = 0; i < ww + 4; i += 3) px(c, x0 - 2 + i, y + 5, 1, 3, '#9a9a9a'); }
      if (f > 0 && H(f, 9) < 0.5) px(c, x0 + ww - 5, y + 4, 4, 3, '#d8d8d8');
    }
    px(c, sx - 4, gy - 10, 8, 10, '#3a4a5a'); px(c, sx - 3, gy - 9, 6, 9, o.lit ? '#ffe0a0' : '#5a7a9a');
    flatRoof(c, x0, top, ww, '#5a5a5a');
    px(c, x0 + 4, top - 8, 10, 6, '#8a8a8a'); px(c, x0 + 5, top - 9, 8, 1, '#aaaaaa');
    line(c, x0 + ww - 6, top - 2, x0 + ww - 6, top - 14, '#9a9a9a');
    if (o.snowy) px(c, x0, top - 3, ww, 1, SNOW);
  }
  function ecotower(c, sx, gy, w, g, o) {
    const tiers = [[w - 2, 22], [w - 8, 22], [w - 14, 22], [w - 20, 20], [w - 26, 16]];
    let y = gy;
    for (let i = 0; i < tiers.length; i++) {
      const [tw, th] = tiers[i];
      const x0 = sx - (tw >> 1);
      px(c, x0, y - th, tw, th, '#eef2f4');
      px(c, x0, y - th, 2, th, '#ffffff'); px(c, x0 + tw - 3, y - th, 3, th, '#c8d4dc');
      glassBand(c, x0 + 3, y - th + 4, tw - 6, th - 10, o.lit, 60 + i);
      // Planted terrace on each step
      for (let k = 0; k < tw; k += 3) {
        const hh = 2 + Math.floor(H(k + i * 9, 7) * 4);
        px(c, x0 + k, y - th - hh, 3, hh, H(k, i) < 0.5 ? '#4a8a3a' : '#5aa048');
        if (H(k, i + 3) < 0.15) px(c, x0 + k + 1, y - th - hh - 1, 1, 1, '#f0a0c0');
      }
      px(c, x0, y - 3, tw, 2, '#40d8e8');
      y -= th + 3;
    }
    // Solar crown and spire
    for (let i = -8; i < 8; i += 3) { px(c, sx + i, y - 3, 3, 2, '#2a3a6a'); px(c, sx + i, y - 3, 3, 1, '#5a7ab8'); }
    px(c, sx - 1, y - 18, 2, 15, '#d8e0e8'); px(c, sx - 1, y - 20, 2, 2, o.lit ? '#60f0ff' : '#a0e0f0');
  }

  // ---------- Iron & Classical ----------
  function bloomery(c, sx, gy, w, g, o) {
    stoneWall(c, sx - 8, gy - 26, 16, 26, '#9a8a7a', 3);
    for (let r = 0; r < 6; r++) px(c, sx - 8 + r, gy - 32 + r, 16 - r * 2, 1, '#8a7a6a');
    px(c, sx - 3, gy - 9, 6, 6, o.active ? '#ff9a3a' : '#2a1a10'); if (o.active) px(c, sx - 2, gy - 8, 4, 3, '#ffe08a');
    // Bellows and charcoal
    px(c, sx + 9, gy - 8, 10, 5, '#6a4a2e'); line(c, sx + 9, gy - 6, sx + 5, gy - 7, '#4a3a2a'); px(c, sx + 12, gy - 11, 4, 3, '#7a5a3a');
    for (let i = 0; i < 10; i++) px(c, sx - 22 + i, gy - 1 - Math.floor((5 - Math.abs(i - 5)) * 0.8), 1, 1 + Math.floor((5 - Math.abs(i - 5)) * 0.8), '#2a2622');
    for (let i = 0; i < 3; i++) px(c, sx - 20 + i * 4, gy - 3, 3, 2, '#5a5a62');
  }
  function mine(c, sx, gy, w, g, o) {
    // Hillside of spoil with a timbered adit
    for (let x = -(w >> 1); x < (w >> 1); x++) {
      const h = Math.round(26 * Math.cos((x / (w / 2)) * 1.2));
      if (h > 0) { px(c, sx + x, gy - h, 1, h, H(x, 3) < 0.5 ? '#7a6a5a' : '#8a7a68'); px(c, sx + x, gy - h, 1, 1, '#6a8a4a'); }
    }
    px(c, sx - 7, gy - 18, 14, 18, '#120c08');
    px(c, sx - 9, gy - 20, 18, 3, '#6a4a2e'); px(c, sx - 9, gy - 18, 3, 18, '#5a3e26'); px(c, sx + 6, gy - 18, 3, 18, '#5a3e26');
    px(c, sx - 1, gy - 15, 1, 4, '#ffcc66');
    // Rails and an ore cart
    px(c, sx - 4, gy - 1, w >> 1, 1, '#5a5a62');
    px(c, sx + 9, gy - 7, 10, 5, '#5a5a62'); px(c, sx + 9, gy - 7, 10, 1, '#7a7a82');
    for (let i = 0; i < 4; i++) disc(c, sx + 11 + i * 2, gy - 8, 1, '#3aa088');
    disc(c, sx + 11, gy - 1, 1, '#2a2a2a'); disc(c, sx + 17, gy - 1, 1, '#2a2a2a');
  }
  function quarry(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1);
    for (let k = 0; k < 4; k++) { const ww = w - k * 8; px(c, x0 + k * 4, gy - 8 - k * 8, ww, 8, sh('#b0a898', 0.85 + k * 0.05)); px(c, x0 + k * 4, gy - 8 - k * 8, ww, 1, '#d0c8b8'); }
    for (let i = 0; i < 4; i++) { px(c, x0 + 4 + i * 7, gy - 5, 6, 5, '#c8c0b0'); px(c, x0 + 4 + i * 7, gy - 5, 6, 1, '#e0d8c8'); }
    // Treadwheel crane
    px(c, sx + 10, gy - 34, 2, 34, '#6a4a2e'); line(c, sx + 11, gy - 34, sx - 6, gy - 30, '#6a4a2e', 1);
    line(c, sx - 6, gy - 30, sx - 6, gy - 14, '#c8b890'); px(c, sx - 8, gy - 14, 5, 4, '#c8c0b0');
    wheel(c, sx + 11, gy - 9, 8, (o.t || 0) * (o.active ? 1 : 0), '#7a5a3a', 8);
  }
  function barracks(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2, ww = w - 4;
    stoneWall(c, x0, gy - 20, ww, 20, '#a09888', 13);
    for (let i = 4; i < ww - 4; i += 8) px(c, x0 + i, gy - 15, 2, 6, '#1a1410');
    P.door(c, sx - 4, gy - 14, 8, 14, g, true);
    P.gable(c, sx, gy - 19, (w >> 1) + 3, 12, 'shingle', { shingle: '#5a4a3e' }, 19, o.snowy);
    flag(c, x0 + 2, gy - 44, '#a33b3b', o.t);
    // Weapon rack and practice dummy
    px(c, x0 - 10, gy - 12, 8, 1, '#6a4a2e'); for (let i = 0; i < 3; i++) line(c, x0 - 9 + i * 3, gy - 1, x0 - 9 + i * 3, gy - 16, '#8a6440');
    px(c, x0 + ww + 4, gy - 16, 2, 16, '#6a4a2e'); px(c, x0 + ww + 2, gy - 14, 6, 6, '#c8a870'); px(c, x0 + ww + 3, gy - 18, 4, 4, '#c8a870');
  }
  function stonewall(c, sx, gy, w, g, o) {
    stoneWall(c, sx - (w >> 1), gy - 28, w, 28, '#a8a090', 17);
    crenels(c, sx - (w >> 1), gy - 28, w, '#a8a090');
    px(c, sx - 2, gy - 22, 2, 5, '#1a1410');
  }
  function stables(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2;
    P.wallTex(c, x0, gy - 18, 22, 18, 'planks', { wood: '#8a5a3a' }, 5);
    px(c, x0 + 5, gy - 14, 12, 14, '#2a1a10'); line(c, x0 + 5, gy - 14, x0 + 16, gy - 1, '#a87a50'); line(c, x0 + 16, gy - 14, x0 + 5, gy - 1, '#a87a50');
    P.gable(c, x0 + 11, gy - 17, 14, 10, 'shingle', { shingle: '#6a3a2a' }, 5, o.snowy);
    // Paddock with two horses
    for (let i = x0 + 24; i < sx + (w >> 1); i += 6) px(c, i, gy - 9, 1, 9, '#6a4a2e');
    px(c, x0 + 24, gy - 8, w - 26, 1, '#8a6440'); px(c, x0 + 24, gy - 4, w - 26, 1, '#8a6440');
    horse(c, x0 + 32, gy, 1, 0, '#7a4a2a', true);
    if (w > 40) horse(c, x0 + 44, gy, -1, 0.3, '#d8c8b0', true);
    for (let i = 0; i < 2; i++) { px(c, x0 - 6 + i * 5, gy - 4, 5, 4, '#d8c060'); px(c, x0 - 6 + i * 5, gy - 4, 5, 1, '#e8d880'); }
  }
  function mint(c, sx, gy, w, g, o) {
    stoneWall(c, sx - (w >> 1) + 1, gy - 20, w - 2, 20, '#c8c0b0', 21);
    pediment(c, sx, gy - 20, (w >> 1) + 1, 6, '#d8d0c0');
    columns(c, sx - (w >> 1) + 2, gy - 19, w - 4, 17, 3, '#e0d8c8');
    disc(c, sx, gy - 24, 2, '#e8c040'); px(c, sx, gy - 25, 1, 1, '#fff0a0');
  }
  function amphitheatre(c, sx, gy, w, g, o) {
    const half = w >> 1;
    for (let k = 0; k < 7; k++) {
      const y = gy - k * 5;
      const x = Math.round(k * half / 9);
      px(c, sx - half + x, y - 5, Math.round(half * 0.6) - x + 4, 5, sh('#c8bca4', 0.85 + (k % 2) * 0.1));
      px(c, sx + half - Math.round(half * 0.6) - 4, y - 5, Math.round(half * 0.6) - x + 4, 5, sh('#c8bca4', 0.8 + (k % 2) * 0.1));
      px(c, sx - half + x, y - 5, Math.round(half * 0.6) - x + 4, 1, '#e0d4bc');
    }
    // Stage and backdrop columns
    px(c, sx - 9, gy - 4, 18, 4, '#a89a84');
    columns(c, sx - 10, gy - 22, 20, 18, 4, '#e0d8c8'); px(c, sx - 11, gy - 23, 22, 2, '#d0c8b8');
    if (o.active) for (let i = 0; i < 2; i++) px(c, sx - 4 + i * 6, gy - 10, 2, 6, ['#c23a3a', '#3a6ac2'][i]);
  }
  function bathhouse(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2, ww = w - 4;
    px(c, x0, gy - 18, ww, 18, '#e0d4bc'); px(c, x0, gy - 18, ww, 1, '#f0e8d8');
    columns(c, x0 + 2, gy - 17, ww - 4, 15, 5, '#f0e8d8');
    px(c, x0, gy - 20, ww, 2, '#c8bca4');
    for (let r = 0; r < 10; r++) { const hw = Math.round(Math.sqrt(1 - (r / 10) ** 2) * 12); px(c, sx - hw, gy - 21 - r, hw * 2, 1, r > 7 ? '#8ab0a0' : '#7aa090'); }
    px(c, sx - 1, gy - 33, 2, 3, '#c8a040');
    if (!o.snowy) for (let i = 0; i < 3; i++) px(c, sx - 8 + i * 8, gy - 36 - i * 2 - Math.floor((o.t || 0) * 2 + i) % 3, 2, 2, 'rgba(240,240,240,0.5)');
  }
  function academy(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2;
    for (let i = 0; i < 3; i++) px(c, x0 - 2 + i * 2, gy - 2 - i * 2, ww + 4 - i * 4, 2, sh('#d8d0c0', 0.9 + i * 0.05));
    px(c, x0 + 2, gy - 28, ww - 4, 22, '#e8e0d0');
    columns(c, x0 + 2, gy - 28, ww - 4, 22, 6, '#f4efe4');
    px(c, x0, gy - 31, ww, 3, '#d8d0c0');
    pediment(c, sx, gy - 31, (ww >> 1) + 1, 9, '#e8e0d0');
    disc(c, sx, gy - 36, 2, '#c8a040');
  }
  function watermill(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2;
    stoneWall(c, x0, gy - 20, 18, 20, STONE, 31);
    P.door(c, x0 + 6, gy - 11, 6, 11, g, true); win(c, x0 + 3, gy - 18, 3, 4, o.lit);
    P.gable(c, x0 + 9, gy - 19, 12, 10, roofMat(g), g, 31, o.snowy);
    const wx = x0 + 23, wy = gy - 10;
    wheel(c, wx, wy, 9, (o.t || 0) * 0.8, '#6a4a2e', 8);
    for (let i = 0; i < 8; i++) { const a = (o.t || 0) * 0.8 + i * 0.785; px(c, Math.round(wx + Math.cos(a) * 9) - 1, Math.round(wy + Math.sin(a) * 9) - 1, 3, 3, '#7a5a3a'); }
    px(c, wx - 1, wy - 1, 3, 3, '#3a2a1e');
  }
  function aqueduct(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1);
    px(c, x0, gy - 34, w, 6, '#c8bca4'); px(c, x0, gy - 34, w, 1, '#e0d4bc'); px(c, x0, gy - 33, w, 2, '#5a8ac0');
    for (let i = 0; i <= w - 8; i += 12) {
      px(c, x0 + i, gy - 28, 4, 28, '#b8ac94'); px(c, x0 + i, gy - 28, 1, 28, '#d0c4ac');
      for (let a = 0; a < 8; a++) { const hy = Math.round(Math.sin((a / 8) * Math.PI) * 5); px(c, x0 + i + 4 + a, gy - 28, 1, 5 - hy, '#b8ac94'); }
    }
    px(c, x0 + w - 4, gy - 28, 4, 28, '#b8ac94');
  }
  function forum(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2;
    px(c, x0, gy - 3, ww, 3, '#c8c0b0');
    columns(c, x0 + 1, gy - 24, ww - 2, 21, 7, '#ece4d4');
    px(c, x0 - 1, gy - 27, ww + 2, 3, '#d8d0c0'); px(c, x0 - 1, gy - 27, ww + 2, 1, '#f0e8d8');
    for (let i = 0; i < 3; i++) { const ax = x0 + 6 + i * ((ww - 14) / 2); px(c, ax, gy - 10, 8, 2, ['#c23a3a', '#3a8a5a', '#d8a030'][i]); px(c, ax + 1, gy - 8, 6, 5, '#8a6440'); }
    px(c, sx - 1, gy - 18, 3, 8, '#8a9aa8'); px(c, sx - 1, gy - 20, 3, 2, '#9aaab8');
  }
  function lighthouse(c, sx, gy, w, g, o) {
    for (let y = 0; y < 66; y++) {
      const hw = Math.round(8 - y * 0.06);
      px(c, sx - hw, gy - y - 1, hw * 2, 1, Math.floor(y / 11) % 2 ? '#c23a3a' : '#f0ece4');
      px(c, sx + hw - 2, gy - y - 1, 2, 1, 'rgba(0,0,0,0.15)');
    }
    px(c, sx - 6, gy - 68, 12, 2, '#3a3a3a');
    px(c, sx - 4, gy - 76, 8, 8, o.lit ? '#fff4a0' : '#8ab0c8'); px(c, sx - 5, gy - 78, 10, 2, '#3a3a3a'); px(c, sx - 1, gy - 80, 2, 2, '#3a3a3a');
    P.door(c, sx - 2, gy - 9, 5, 9, g, true);
  }
  function harbour(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1);
    stoneWall(c, x0, gy - 4, w >> 1, 8, '#9a9488', 29);
    for (let i = w >> 1; i < w; i++) { px(c, x0 + i, gy - 3, 1, 2, i % 4 ? '#8a6a45' : '#6a4a2e'); }
    for (let i = (w >> 1) + 2; i < w; i += 8) px(c, x0 + i, gy - 1, 2, 12, '#5a3e26');
    // Crane and crates
    px(c, x0 + 6, gy - 30, 2, 26, '#6a4a2e'); line(c, x0 + 7, gy - 30, x0 + 20, gy - 26, '#6a4a2e'); line(c, x0 + 20, gy - 26, x0 + 20, gy - 14, '#c8b890');
    for (let i = 0; i < 3; i++) { px(c, x0 + 12 + i * 6, gy - 9, 5, 5, '#a87a4a'); px(c, x0 + 12 + i * 6, gy - 9, 5, 1, '#c89a6a'); }
    px(c, x0 + 15, gy - 14, 5, 5, '#a87a4a');
  }
  function glassworks(c, sx, gy, w, g, o) {
    // Bottle-shaped cone kiln
    for (let y = 0; y < 38; y++) { const hw = Math.round(y < 20 ? 12 - y * 0.2 : 8 - (y - 20) * 0.3); bricks(c, sx - hw, gy - y - 1, hw * 2, 1, '#a85a3e', y); }
    px(c, sx - 3, gy - 10, 6, 10, o.active ? '#ff9a3a' : '#2a1a10'); if (o.active) px(c, sx - 2, gy - 9, 4, 4, '#ffe08a');
    for (let i = 0; i < 4; i++) disc(c, sx + 14 + (i % 2) * 4, gy - 2 - Math.floor(i / 2) * 4, 1, ['#6ac0c8', '#a8e0a0', '#c8a0e0', '#e0e0e0'][i]);
  }

  // ---------- Medieval ----------
  function keep(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2, ww = w - 4;
    stoneWall(c, x0, gy - 64, ww, 64, '#a8a090', 43);
    crenels(c, x0, gy - 64, ww, '#a8a090');
    for (const tx of [x0 - 3, x0 + ww - 7]) { stoneWall(c, tx, gy - 76, 10, 76, '#9a9282', 47); crenels(c, tx, gy - 76, 10, '#9a9282'); }
    for (let y = gy - 56; y < gy - 20; y += 14) for (const ox of [10, ww / 2, ww - 12]) px(c, x0 + Math.round(ox), y, 2, 6, '#1a1410');
    px(c, sx - 6, gy - 18, 12, 18, '#2a1a10'); for (let i = 0; i < 12; i += 3) px(c, sx - 6 + i, gy - 18, 1, 16, '#5a5a62');
    for (let r = 0; r < 3; r++) px(c, sx - 6 + r, gy - 20 - r, 12 - r * 2, 1, '#8a8274');
    flag(c, x0 + 1, gy - 90, '#2a5aa8', o.t); flag(c, x0 + ww - 3, gy - 90, '#a83a3a', o.t + 0.5);
    if (o.lit) { px(c, x0 + 14, gy - 42, 2, 4, '#ffcf6a'); px(c, x0 + ww - 16, gy - 42, 2, 4, '#ffcf6a'); }
  }
  function cathedral(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2, ww = w - 4;
    stoneWall(c, x0 + 12, gy - 34, ww - 12, 34, '#bab2a2', 51);
    P.gable(c, x0 + 12 + (ww - 12) / 2, gy - 33, (ww - 12) / 2 + 2, 16, 'shingle', { shingle: '#4a5a6a' }, 51, o.snowy);
    for (let i = x0 + 16; i < x0 + ww - 4; i += 7) {
      px(c, i, gy - 28, 4, 14, o.lit ? '#ffd27a' : '#3a4a7a');
      px(c, i + 1, gy - 30, 2, 2, o.lit ? '#ffd27a' : '#3a4a7a');
      px(c, i, gy - 24, 4, 1, '#c23a3a'); px(c, i + 1, gy - 20, 2, 1, '#3aa05a');
    }
    for (let i = x0 + 14; i < x0 + ww; i += 7) line(c, i, gy - 1, i - 3, gy - 20, '#8a8274', 2);
    // Bell tower and spire
    stoneWall(c, x0, gy - 60, 14, 60, '#b0a898', 53);
    disc(c, x0 + 7, gy - 46, 4, '#3a4a7a'); disc(c, x0 + 7, gy - 46, 2, o.lit ? '#ffd27a' : '#c23a3a');
    P.door(c, x0 + 4, gy - 16, 6, 16, g, true);
    for (let r = 0; r < 44; r++) { const hw = Math.max(1, Math.round(8 - r * 0.18)); px(c, x0 + 7 - hw, gy - 60 - r, hw * 2, 1, r % 4 === 3 ? '#4a5a6a' : '#5a6a7a'); }
    px(c, x0 + 6, gy - 110, 2, 7, '#c8a040'); px(c, x0 + 4, gy - 107, 6, 1, '#c8a040');
  }
  function windmill(c, sx, gy, w, g, o) {
    for (let y = 0; y < 40; y++) { const hw = Math.round(9 - y * 0.08); px(c, sx - hw, gy - y - 1, hw * 2, 1, y % 4 === 0 ? '#c8bca4' : '#e0d4bc'); px(c, sx + hw - 2, gy - y - 1, 2, 1, '#b8ac94'); }
    P.door(c, sx - 2, gy - 9, 5, 9, g, true); win(c, sx - 1, gy - 26, 3, 4, o.lit);
    for (let r = 0; r < 8; r++) { const hw = Math.round(7 - r * 0.85); px(c, sx - hw, gy - 41 - r, hw * 2, 1, '#7a4a32'); }
    const a0 = (o.t || 0) * 0.6, hx = sx, hy = gy - 42;
    for (let i = 0; i < 4; i++) {
      const a = a0 + i * 1.5708, ex = hx + Math.cos(a) * 26, ey = hy + Math.sin(a) * 26;
      line(c, hx, hy, ex, ey, '#5a3e26', 1);
      for (let k = 6; k < 26; k += 2) { const qx = hx + Math.cos(a) * k, qy = hy + Math.sin(a) * k; const nx = -Math.sin(a) * 3, ny = Math.cos(a) * 3; line(c, qx, qy, qx + nx, qy + ny, '#e8e0d0'); }
    }
    px(c, hx - 1, hy - 1, 3, 3, '#3a2a1e');
  }
  function bakery(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2, ww = w - 4;
    stoneWall(c, x0, gy - 20, ww, 20, '#c8b8a0', 61);
    px(c, x0 - 2, gy - 15, ww + 4, 3, '#c23a3a'); for (let i = 0; i < ww + 4; i += 4) px(c, x0 - 2 + i, gy - 15, 2, 3, '#f0e8d8');
    win(c, x0 + 3, gy - 11, 10, 6, true, '#4a3a2a');
    for (let i = 0; i < 3; i++) ellipse(c, x0 + 5 + i * 3, gy - 7, 1, 1, '#c88a40');
    P.door(c, x0 + ww - 9, gy - 12, 6, 12, g);
    P.gable(c, sx, gy - 19, (w >> 1) + 3, 11, roofMat(g), g, 61, o.snowy);
    chimneyStack(c, x0 + 4, gy - 34, 8, 1);
    px(c, x0 + ww + 1, gy - 22, 6, 5, '#c88a40'); line(c, x0 + ww - 1, gy - 24, x0 + ww + 4, gy - 22, '#3a2a1e');
  }
  function tavern(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2, ww = w - 4;
    stoneWall(c, x0, gy - 15, ww, 15, STONE, 71);
    P.wallTex(c, x0, gy - 31, ww, 16, 'wattle', { plaster: '#f0e4c8', beam: '#4a2e1a' }, 71);
    win(c, x0 + 3, gy - 12, 6, 6, o.lit); win(c, x0 + ww - 10, gy - 12, 6, 6, o.lit);
    for (const ox of [4, ww / 2 - 2, ww - 9]) win(c, x0 + Math.round(ox), gy - 27, 4, 5, o.lit, '#4a2e1a');
    P.door(c, sx - 3, gy - 12, 6, 12, g, true);
    P.gable(c, sx, gy - 30, (w >> 1) + 3, 16, roofMat(g), g, 71, o.snowy);
    // Hanging sign with a mug, barrels
    px(c, x0 - 8, gy - 26, 9, 1, '#3a2a1e'); px(c, x0 - 7, gy - 25, 7, 6, '#8a5a30'); px(c, x0 - 5, gy - 24, 3, 4, '#e8c040'); px(c, x0 - 2, gy - 23, 1, 2, '#e8c040');
    for (let i = 0; i < 2; i++) { ellipse(c, x0 + ww + 4 + i * 6, gy - 4, 3, 4, '#7a5230'); px(c, x0 + ww + 1 + i * 6, gy - 6, 7, 1, '#4a4a4a'); }
    if (o.lit) px(c, x0 - 4, gy - 29, 2, 2, '#ffe08a');
  }
  function guildhall(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2;
    stoneWall(c, x0, gy - 14, ww, 14, '#b8ac98', 81);
    for (let i = x0 + 3; i < x0 + ww - 4; i += 8) { px(c, i, gy - 11, 5, 11, '#2a1e14'); for (let a = 0; a < 5; a++) px(c, i + a, gy - 12 - (a === 0 || a === 4 ? 0 : 1), 1, 1, '#2a1e14'); }
    P.wallTex(c, x0 - 2, gy - 34, ww + 4, 20, 'wattle', { plaster: '#e8d8b0', beam: '#3a2616' }, 81);
    for (let i = 4; i < ww - 4; i += 8) win(c, x0 + i, gy - 30, 4, 7, o.lit, '#3a2616');
    P.gable(c, sx, gy - 33, (w >> 1) + 3, 20, 'tile', g, 81, o.snowy);
    for (let i = 0; i < 3; i++) { px(c, sx - 9 + i * 7, gy - 40, 4, 5, ['#a83a3a', '#2a5aa8', '#d8a030'][i]); px(c, sx - 8 + i * 7, gy - 39, 2, 2, '#f0e8d0'); }
  }
  function printshop(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2, ww = w - 4;
    P.wallTex(c, x0, gy - 24, ww, 24, 'wattle', { plaster: '#e0d0b0', beam: '#3a2616' }, 91);
    win(c, x0 + 3, gy - 18, 12, 9, o.lit, '#3a2616');
    px(c, x0 + 6, gy - 16, 6, 2, '#5a4a3a'); px(c, x0 + 8, gy - 14, 2, 4, '#5a4a3a');
    P.door(c, x0 + ww - 9, gy - 13, 6, 13, g);
    P.gable(c, sx, gy - 23, (w >> 1) + 3, 13, roofMat(g), g, 91, o.snowy);
    px(c, x0 + ww - 1, gy - 22, 7, 6, '#7a2a2a'); px(c, x0 + ww, gy - 21, 5, 4, '#f0e8d8'); px(c, x0 + ww + 2, gy - 21, 1, 4, '#7a2a2a');
  }
  function clocktower(c, sx, gy, w, g, o) {
    stoneWall(c, sx - 8, gy - 70, 16, 70, '#b8b0a0', 101);
    px(c, sx - 9, gy - 72, 18, 2, '#8a8274');
    disc(c, sx, gy - 56, 6, '#f0ece0'); disc(c, sx, gy - 56, 5, '#fffff4');
    const hr = (o.hour == null ? 3 : o.hour) / 12 * 6.283, mn = (o.min == null ? 0 : o.min) / 60 * 6.283;
    line(c, sx, gy - 56, sx + Math.sin(hr) * 3, gy - 56 - Math.cos(hr) * 3, '#1a1a1a');
    line(c, sx, gy - 56, sx + Math.sin(mn) * 5, gy - 56 - Math.cos(mn) * 5, '#3a3a3a');
    px(c, sx - 3, gy - 38, 6, 8, '#1a1410'); px(c, sx - 2, gy - 36, 4, 4, '#c8a040');
    for (let r = 0; r < 18; r++) { const hw = Math.max(1, Math.round(10 - r * 0.55)); px(c, sx - hw, gy - 72 - r, hw * 2, 1, r % 3 === 2 ? '#3a4a5a' : '#4a5a6a'); }
    P.door(c, sx - 3, gy - 12, 6, 12, g, true);
  }
  function sawmill(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2, ww = w - 4;
    for (const ox of [0, ww / 2, ww - 2]) px(c, x0 + Math.round(ox), gy - 20, 2, 20, '#6a4a2e');
    for (let r = 0; r < 6; r++) px(c, x0 - 2 + r, gy - 26 + r, ww + 4 - r * 2, 1, '#7a5a3e');
    px(c, x0 - 3, gy - 21, ww + 6, 2, '#5a3e26');
    px(c, x0 + 4, gy - 8, ww - 8, 2, '#8a6440');
    const a = (o.t || 0) * 3;
    disc(c, sx, gy - 9, 4, '#b8b8c0'); for (let i = 0; i < 8; i++) px(c, Math.round(sx + Math.cos(a + i * 0.785) * 4), Math.round(gy - 9 + Math.sin(a + i * 0.785) * 4), 1, 1, '#7a7a82');
    for (let i = 0; i < 3; i++) { px(c, x0 + ww + 2, gy - 3 - i * 3, 14, 3, '#7a5230'); px(c, x0 + ww + 2, gy - 3 - i * 3, 1, 3, '#c8a070'); }
  }

  // ---------- Industrial ----------
  function coalmine(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1;
    // Headframe with winding wheel
    line(c, x0 + 4, gy, x0 + 12, gy - 50, '#3a3a42', 2); line(c, x0 + 20, gy, x0 + 12, gy - 50, '#3a3a42', 2);
    for (let y = gy - 10; y > gy - 46; y -= 9) line(c, x0 + 5 + (gy - y) * 0.16, y, x0 + 19 - (gy - y) * 0.16, y, '#4a4a52');
    wheel(c, x0 + 12, gy - 50, 6, (o.t || 0) * (o.active ? 2 : 0), '#2a2a32', 6);
    // Engine house and chimney
    bricks(c, x0 + 22, gy - 22, w - 24, 22, '#8a4a34', 31);
    for (let i = x0 + 26; i < x0 + w - 6; i += 7) win(c, i, gy - 17, 3, 7, o.lit, '#3a2a24');
    P.gable(c, x0 + 22 + (w - 24) / 2, gy - 21, (w - 24) / 2 + 2, 8, 'shingle', { shingle: '#3a3e48' }, 31, o.snowy);
    bricks(c, x0 + w - 8, gy - 52, 6, 30, '#7a3a28', 33);
    for (let i = 0; i < 12; i++) px(c, x0 - 10 + i, gy - Math.round((6 - Math.abs(i - 6)) * 1.2), 1, Math.round((6 - Math.abs(i - 6)) * 1.2), '#1a1a1e');
  }
  function factory(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2;
    bricks(c, x0, gy - 28, ww, 28, '#9a4a34', 41);
    for (let i = 3; i < ww - 4; i += 7) win(c, x0 + i, gy - 22, 4, 10, o.lit && o.active, '#3a2a24');
    for (let k = 0; k < ww; k += 12) for (let r = 0; r < 8; r++) { px(c, x0 + k + r, gy - 36 + r, 12 - r, 1, '#4a4e58'); px(c, x0 + k, gy - 36 + r, 1, 8 - r, '#8ab0c8'); }
    for (const cx of [x0 + 6, x0 + ww - 12]) { bricks(c, cx, gy - 70, 6, 34, '#8a3e2a', cx); px(c, cx - 1, gy - 70, 8, 2, '#5a2a1e'); }
    P.door(c, sx - 5, gy - 14, 10, 14, { wood: '#3a4a5a' });
    sign(c, sx - 10, gy - 30, 20, 4, '#2a2a32');
  }
  function steelworks(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2;
    panel(c, x0, gy - 24, ww, 24, '#5a5e68');
    for (const ox of [6, ww - 16]) {
      const bx = x0 + ox;
      px(c, bx, gy - 58, 10, 34, '#6a6e78'); px(c, bx, gy - 58, 2, 34, '#8a8e98'); px(c, bx + 8, gy - 58, 2, 34, '#4a4e58');
      px(c, bx - 1, gy - 60, 12, 2, '#3a3e48');
      if (o.active) { px(c, bx + 3, gy - 30, 4, 4, '#ff8a2a'); px(c, bx + 4, gy - 29, 2, 2, '#ffe08a'); }
    }
    line(c, x0 + 11, gy - 50, x0 + ww - 11, gy - 50, '#7a7e88', 2);
    for (let i = 10; i < ww - 10; i += 9) px(c, x0 + i, gy - 18, 6, 8, o.active ? '#ff9a3a' : '#2a2a32');
  }
  function station(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2;
    bricks(c, x0 + 4, gy - 22, ww - 8, 22, '#b86a4a', 51);
    for (let i = 8; i < ww - 10; i += 8) win(c, x0 + i, gy - 18, 4, 8, o.lit, '#e8e0d0', true);
    px(c, x0 - 2, gy - 25, ww + 4, 3, '#3a4a3a');
    for (let i = 0; i < ww + 4; i += 3) px(c, x0 - 2 + i, gy - 22, 1, 2, '#3a4a3a');
    P.gable(c, sx, gy - 25, (ww >> 1) - 4, 9, 'shingle', { shingle: '#4a4e5a' }, 51, o.snowy);
    disc(c, sx, gy - 30, 3, '#f0ece0'); line(c, sx, gy - 30, sx, gy - 32, '#1a1a1a'); line(c, sx, gy - 30, sx + 2, gy - 30, '#1a1a1a');
    px(c, x0 - 4, gy - 3, ww + 8, 3, '#8a847c'); px(c, x0 - 4, gy - 3, ww + 8, 1, '#a8a29a');
    P.door(c, sx - 4, gy - 14, 8, 14, { wood: '#3a4a3a' });
  }
  function hospital(c, sx, gy, w, g, o, modern) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2;
    const wallC = modern ? '#e8eef2' : '#e8e0d4';
    px(c, x0, gy - 36, ww, 36, wallC); px(c, x0 + ww - 2, gy - 36, 2, 36, 'rgba(0,0,0,0.12)');
    for (let f = 0; f < 3; f++) for (let i = 3; i < ww - 4; i += 7) win(c, x0 + i, gy - 32 + f * 11, 4, 6, o.lit && H(i + f * 9, 3) < 0.6, modern ? '#8a9aa8' : '#6a6a6a', !modern);
    if (modern) glassBand(c, x0 + 4, gy - 14, ww - 8, 10, o.lit, 9);
    px(c, sx - 5, gy - 44, 10, 10, '#ffffff'); px(c, sx - 1, gy - 42, 2, 6, '#d83a3a'); px(c, sx - 3, gy - 40, 6, 2, '#d83a3a');
    flatRoof(c, x0, gy - 36, ww, '#8a8a8a');
    P.door(c, sx - 4, gy - 12, 8, 12, { wood: modern ? '#5a7a9a' : '#3a4a5a' });
  }
  function waterworks(c, sx, gy, w, g, o) {
    for (const ox of [-8, 6]) line(c, sx + ox, gy, sx + ox * 0.6, gy - 40, '#5a5e68', 2);
    line(c, sx - 7, gy - 14, sx + 6, gy - 28, '#5a5e68'); line(c, sx + 6, gy - 14, sx - 7, gy - 28, '#5a5e68');
    ellipse(c, sx, gy - 50, 12, 10, '#7a8a9a'); px(c, sx - 12, gy - 50, 24, 1, '#5a6a7a');
    ellipse(c, sx - 3, gy - 54, 5, 3, '#9aaabb');
    for (let r = 0; r < 5; r++) px(c, sx - 5 + r, gy - 64 + r, 10 - r * 2, 1, '#5a6a7a');
  }
  function newsoffice(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2, ww = w - 4;
    bricks(c, x0, gy - 26, ww, 26, '#8a6a52', 71);
    win(c, x0 + 3, gy - 12, ww - 14, 8, o.lit, '#2a2a2a');
    for (let i = 0; i < ww - 14; i += 3) px(c, x0 + 4 + i, gy - 10, 2, 1, '#e8e8e8');
    P.door(c, x0 + ww - 8, gy - 12, 6, 12, { wood: '#2a2a2a' });
    win(c, x0 + 4, gy - 23, 4, 6, o.lit, '#2a2a2a', true); win(c, x0 + ww - 9, gy - 23, 4, 6, o.lit, '#2a2a2a', true);
    sign(c, x0 + 2, gy - 32, ww - 4, 5, '#1a1a1a');
    flatRoof(c, x0, gy - 26, ww, '#5a4a3e');
  }

  // ---------- Electric ----------
  function powerplant(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2;
    panel(c, x0, gy - 30, ww - 14, 30, '#9a8e80');
    for (let i = 4; i < ww - 20; i += 8) win(c, x0 + i, gy - 26, 4, 14, o.lit, '#4a4a4a');
    // Cooling tower
    for (let y = 0; y < 52; y++) { const k = y / 52; const hw = Math.round(13 - Math.sin(k * Math.PI * 0.85) * 4); px(c, x0 + ww - 13 - hw, gy - y - 1, hw * 2, 1, y % 6 === 0 ? '#c8c4bc' : '#d8d4cc'); px(c, x0 + ww - 13 + hw - 3, gy - y - 1, 3, 1, '#b8b4ac'); }
    for (const cx of [x0 + 4, x0 + 12]) { px(c, cx, gy - 66, 5, 36, '#b8b0a4'); px(c, cx, gy - 62, 5, 2, '#c23a3a'); px(c, cx, gy - 54, 5, 2, '#f0f0f0'); }
    for (let i = 0; i < 10; i++) px(c, x0 - 10 + i, gy - Math.round((5 - Math.abs(i - 5)) * 1.2), 1, Math.round((5 - Math.abs(i - 5)) * 1.2), '#1a1a1e');
  }
  function hydrodam(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1);
    for (let i = 0; i < w; i++) { const h = 30 - Math.abs(i - w / 2) * 0.2; px(c, x0 + i, gy - h, 1, h, i % 6 === 0 ? '#a8a49c' : '#bab6ae'); }
    px(c, x0, gy - 31, w, 2, '#8a8680');
    // Spillway: the foam pattern moves down the face of the dam
    const flow = Math.floor((o.t || 0) * 12) % 12;
    for (let y = gy - 26; y < gy; y++) { const q = ((y - flow) % 12 + 12) % 12; px(c, sx - 3 + (q % 3 === 0 ? 1 : 0), y, 6, 1, q % 4 ? '#8ac0e8' : '#e0f0fc'); }
    for (let i = 0; i < 4; i++) px(c, sx - 5 + ((i * 3 + flow) % 10), gy - 1 - (i % 2), 2, 1, '#e8f4fc');
    panel(c, x0 + 2, gy - 12, 10, 12, '#7a7a7a');
    for (let i = 0; i < 3; i++) px(c, x0 + w - 4, gy - 40 + i * 4, 3, 3, i === 0 ? '#ff4a4a' : '#7a7a7a');
  }
  function cinema(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2, ww = w - 4;
    px(c, x0, gy - 30, ww, 30, '#c8b8a0'); px(c, x0, gy - 30, ww, 2, '#e0d0b8');
    for (let i = 0; i < 3; i++) px(c, x0 + 2 + i * 2, gy - 30 + i, ww - 4 - i * 4, 1, '#a89880');
    px(c, x0 - 2, gy - 18, ww + 4, 5, '#2a2a3a');
    const tt = Math.floor((o.t || 0) * 4);
    for (let i = 0; i < ww + 4; i += 2) px(c, x0 - 2 + i, gy - 18 + ((i / 2 + tt) % 2 ? 0 : 4), 1, 1, (i / 2 + tt) % 3 ? '#ffe070' : '#ff6a6a');
    for (let i = 4; i < ww - 4; i += 4) px(c, x0 + i, gy - 16, 2, 1, '#e8e8e8');
    // Vertical sign
    px(c, sx - 3, gy - 46, 6, 16, '#a83a3a'); for (let k = 0; k < 4; k++) px(c, sx - 1, gy - 44 + k * 4, 2, 2, (tt + k) % 2 ? '#ffe070' : '#fff8d0');
    for (const ox of [3, ww - 9]) { px(c, x0 + ox, gy - 12, 6, 9, '#3a3a5a'); px(c, x0 + ox + 1, gy - 11, 4, 7, ['#d85a3a', '#3a8ad8'][ox > 5 ? 1 : 0]); }
    P.door(c, sx - 4, gy - 11, 8, 11, { wood: '#8a2a2a' });
  }
  function radiotower(c, sx, gy, w, g, o) {
    const hgt = 96;
    for (let y = 0; y < hgt; y += 6) { const hw = Math.max(1, Math.round(7 - y * 0.065)); line(c, sx - hw, gy - y, sx + Math.max(1, Math.round(7 - (y + 6) * 0.065)), gy - y - 6, '#c23a3a'); line(c, sx + hw, gy - y, sx - Math.max(1, Math.round(7 - (y + 6) * 0.065)), gy - y - 6, '#e8e8e8'); }
    line(c, sx - 7, gy, sx, gy - hgt, '#9a9a9a'); line(c, sx + 7, gy, sx, gy - hgt, '#9a9a9a');
    const blink = Math.floor((o.t || 0) * 1.5) % 2;
    px(c, sx - 1, gy - hgt - 2, 2, 2, blink ? '#ff3a3a' : '#7a2a2a'); px(c, sx - 3, gy - 48, 2, 2, blink ? '#7a2a2a' : '#ff3a3a');
    panel(c, sx - 10, gy - 10, 8, 10, '#a8a8a0');
  }
  function carworks(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2;
    panel(c, x0, gy - 30, ww, 30, '#b8a890');
    for (let k = 0; k < ww; k += 14) for (let r = 0; r < 6; r++) { px(c, x0 + k + r, gy - 36 + r, 14 - r, 1, '#6a6e78'); px(c, x0 + k, gy - 36 + r, 1, 6 - r, '#9ab8d0'); }
    for (const ox of [4, ww - 18]) { px(c, x0 + ox, gy - 16, 14, 16, '#5a6068'); for (let y = gy - 16; y < gy; y += 3) px(c, x0 + ox, y, 14, 1, '#4a5058'); }
    sign(c, sx - 12, gy - 28, 24, 5, '#2a3a6a');
    car(c, x0 + ww + 8, gy, -1, '#c23a3a', 6);
  }
  function deptstore(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2;
    px(c, x0, gy - 42, ww, 42, '#d8ccb8'); px(c, x0, gy - 42, ww, 2, '#e8dcc8');
    for (let f = 0; f < 2; f++) for (let i = 3; i < ww - 4; i += 6) win(c, x0 + i, gy - 38 + f * 11, 4, 7, o.lit, '#8a7a6a', true);
    px(c, x0 - 2, gy - 17, ww + 4, 3, '#2a6a4a'); for (let i = 0; i < ww + 4; i += 4) px(c, x0 - 2 + i, gy - 14, 2, 1, '#2a6a4a');
    for (const ox of [2, ww - 12]) { win(c, x0 + ox, gy - 12, 10, 10, true, '#4a3a2a'); px(c, x0 + ox + 3, gy - 8, 2, 6, ['#d84a6a', '#4a8ad8'][ox > 5 ? 1 : 0]); px(c, x0 + ox + 3, gy - 10, 2, 2, '#e8c8a8'); }
    P.door(c, sx - 3, gy - 12, 6, 12, { wood: '#c8a040' });
    sign(c, sx - 10, gy - 47, 20, 5, '#2a6a4a');
  }

  // ---------- Information ----------
  function supermarket(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2;
    panel(c, x0, gy - 22, ww, 22, '#e8e8e0');
    glassBand(c, x0 + 3, gy - 14, ww - 6, 12, o.lit, 31);
    px(c, x0, gy - 22, ww, 6, '#d83a3a'); for (let i = 4; i < ww - 4; i += 3) px(c, x0 + i, gy - 20, 2, 2, '#ffffff');
    flatRoof(c, x0, gy - 22, ww, '#9a9a9a');
    for (let i = 0; i < 3; i++) { px(c, x0 + ww + 2 + i * 3, gy - 4, 3, 3, '#9aa0a8'); px(c, x0 + ww + 2 + i * 3, gy - 1, 1, 1, '#3a3a3a'); }
  }
  function university(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2;
    stoneWall(c, x0, gy - 30, ww, 30, '#c8b89c', 113);
    for (let f = 0; f < 2; f++) for (let i = 4; i < ww - 4; i += 8) win(c, x0 + i, gy - 26 + f * 12, 4, 7, o.lit && H(i + f, 2) < 0.7, '#e8e0d0', true);
    columns(c, sx - 10, gy - 30, 20, 28, 4, '#ece4d4'); pediment(c, sx, gy - 30, 12, 6, '#e0d8c8');
    for (let r = 0; r < 12; r++) { const hw = Math.round(Math.sqrt(1 - (r / 12) ** 2) * 11); px(c, sx - hw, gy - 37 - r, hw * 2, 1, r > 9 ? '#7aa090' : '#6a9080'); }
    px(c, sx - 1, gy - 52, 2, 3, '#c8a040');
    flatRoof(c, x0, gy - 30, ww, '#8a7a68');
  }
  function lab(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2;
    panel(c, x0, gy - 26, ww, 26, '#f0f2f4');
    glassBand(c, x0 + 2, gy - 22, ww - 4, 8, o.lit, 51);
    glassBand(c, x0 + 2, gy - 11, ww - 14, 8, o.lit, 52);
    flatRoof(c, x0, gy - 26, ww, '#7a7e88');
    // Satellite dish
    ellipse(c, x0 + ww - 10, gy - 34, 6, 4, '#e8e8e8'); ellipse(c, x0 + ww - 10, gy - 34, 4, 2, '#c8c8c8'); px(c, x0 + ww - 11, gy - 30, 2, 4, '#9a9a9a');
    line(c, x0 + ww - 10, gy - 34, x0 + ww - 6, gy - 40, '#9a9a9a');
    P.door(c, x0 + ww - 10, gy - 11, 6, 11, { wood: '#6a8aaa' });
  }
  function office(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2, ww = w - 4, floors = 10;
    for (let f = 0; f < floors; f++) {
      const y = gy - (f + 1) * 10;
      px(c, x0, y, ww, 10, '#2a3a4e');
      glassBand(c, x0 + 1, y + 1, ww - 2, 7, o.lit, f * 13 + 7);
      px(c, x0, y + 8, ww, 2, '#8a96a4');
    }
    px(c, x0, gy - floors * 10, 2, floors * 10, '#b8c4d0');
    px(c, x0 + 6, gy - floors * 10 - 8, ww - 12, 8, '#5a6a7a');
    line(c, sx, gy - floors * 10 - 8, sx, gy - floors * 10 - 22, '#9aa4ae');
    px(c, sx - 1, gy - floors * 10 - 23, 2, 2, Math.floor((o.t || 0) * 1.5) % 2 ? '#ff3a3a' : '#7a2a2a');
    px(c, sx - 5, gy - 9, 10, 9, '#3a4a5a'); px(c, sx - 4, gy - 8, 8, 8, o.lit ? '#ffe0a0' : '#7a9aba');
  }
  function stadium(c, sx, gy, w, g, o) {
    const half = w >> 1;
    for (const side of [-1, 1]) {
      for (let k = 0; k < 8; k++) {
        const len = Math.round(half * 0.55) - k * 2;
        const xs = side < 0 ? sx - half + k * 2 : sx + half - k * 2 - len;
        px(c, xs, gy - 4 - k * 4, len, 4, k % 2 ? '#c8ccd4' : '#b8bcc4');
        for (let i = 0; i < len; i += 2) if (H(i + k * 31, side + 5) < (o.active ? 0.7 : 0.15)) px(c, xs + i, gy - 6 - k * 4, 1, 2, ['#d83a3a', '#3a6ad8', '#f0d040', '#f0f0f0'][(i + k) % 4]);
      }
      const tx = side < 0 ? sx - half : sx + half - 2;
      px(c, tx, gy - 60, 2, 60, '#8a8e98');
      px(c, tx - 4, gy - 64, 10, 4, '#5a5e68'); for (let i = 0; i < 4; i++) px(c, tx - 3 + i * 2, gy - 63, 1, 2, o.lit ? '#ffffe0' : '#c8c8c8');
    }
    px(c, sx - half * 0.45, gy - 2, half * 0.9, 2, '#4a9a3a');
    px(c, sx - half + 2, gy - 38, w - 4, 2, '#d8dce4');
  }
  function airfield(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1);
    px(c, x0, gy - 2, w, 2, '#4a4a4e'); for (let i = 0; i < w; i += 8) px(c, x0 + i, gy - 2, 4, 1, '#f0f0f0');
    // Control tower
    px(c, x0 + 6, gy - 34, 4, 32, '#d8d8d0'); px(c, x0 + 2, gy - 42, 12, 8, '#3a4a5e'); glassBand(c, x0 + 3, gy - 41, 10, 5, o.lit, 4); px(c, x0 + 1, gy - 43, 14, 1, '#9a9a9a');
    px(c, x0 + 7, gy - 46, 1, 3, '#9a9a9a'); px(c, x0 + 6, gy - 47, 3, 1, Math.floor((o.t || 0) * 2) % 2 ? '#ff3a3a' : '#5a2a2a');
    // Hangar
    for (let r = 0; r < 16; r++) { const hw = Math.round(Math.sqrt(1 - (r / 16) ** 2) * 18); px(c, x0 + 40 - hw, gy - 2 - r, hw * 2, 1, r % 3 ? '#b8bcc4' : '#a8acb4'); }
    px(c, x0 + 32, gy - 12, 16, 10, '#2a2e34');
    plane(c, x0 + w - 24, gy - 8, -1, 0.7, true);
  }
  function police(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2, ww = w - 4;
    bricks(c, x0, gy - 24, ww, 24, '#8a8a9a', 3);
    for (let i = 3; i < ww - 4; i += 8) win(c, x0 + i, gy - 20, 4, 6, o.lit, '#3a3a4a');
    px(c, x0, gy - 28, ww, 4, '#1a3a7a'); for (let i = 2; i < ww - 2; i += 3) px(c, x0 + i, gy - 26, 2, 1, '#e8e8f0');
    P.door(c, sx - 3, gy - 12, 6, 12, { wood: '#1a3a7a' });
    px(c, sx + 6, gy - 16, 3, 3, Math.floor((o.t || 0) * 2) % 2 ? '#4a7aff' : '#1a3a8a');
  }
  function solarfarm(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1);
    for (let i = 2; i < w - 8; i += 11) {
      px(c, x0 + i + 4, gy - 6, 1, 6, '#8a8a8a');
      for (let r = 0; r < 6; r++) px(c, x0 + i + r, gy - 12 + r, 10, 1, r % 2 ? '#24408a' : '#2a4a9a');
      px(c, x0 + i, gy - 12, 10, 1, '#7a9ad8');
    }
    panel(c, x0 + w - 8, gy - 8, 8, 8, '#d8d8d0');
  }
  function windturbine(c, sx, gy, w, g, o) {
    for (let y = 0; y < 90; y++) { const hw = y < 40 ? 2 : 1; px(c, sx - hw, gy - y - 1, hw * 2, 1, '#eceff2'); }
    px(c, sx - 3, gy - 94, 7, 4, '#e0e4e8');
    const a0 = (o.t || 0) * 1.2;
    for (let i = 0; i < 3; i++) { const a = a0 + i * 2.094; line(c, sx, gy - 92, sx + Math.cos(a) * 30, gy - 92 + Math.sin(a) * 30, '#f4f6f8', 1); line(c, sx + Math.cos(a) * 3, gy - 92 + Math.sin(a) * 3, sx + Math.cos(a + 0.06) * 18, gy - 92 + Math.sin(a + 0.06) * 18, '#d8dce0'); }
    px(c, sx - 1, gy - 93, 2, 2, '#b8bcc0');
  }
  function tvstudio(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2, ww = w - 4;
    panel(c, x0, gy - 22, ww, 22, '#d0d4dc');
    for (let i = 3; i < ww - 4; i += 6) win(c, x0 + i, gy - 18, 3, 5, o.lit, '#6a6a7a');
    ellipse(c, x0 + 8, gy - 28, 7, 5, '#f0f0f0'); px(c, x0 + 7, gy - 24, 2, 3, '#9a9a9a');
    line(c, x0 + ww - 5, gy - 22, x0 + ww - 5, gy - 50, '#9a9aa2'); for (let k = 0; k < 4; k++) px(c, x0 + ww - 8 + k, gy - 46 + k * 6, 7 - k * 2, 1, '#9a9aa2');
    sign(c, x0 + 2, gy - 12, 10, 5, '#d83a3a');
  }

  // ---------- Future ----------
  function fusionplant(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2;
    panel(c, x0, gy - 16, ww, 16, '#e4e8ee');
    for (let r = 0; r < 22; r++) { const hw = Math.round(Math.sqrt(1 - (r / 22) ** 2) * (ww / 2 - 4)); px(c, sx - hw, gy - 16 - r, hw * 2, 1, r % 5 === 4 ? '#c8d0dc' : '#dce2ea'); }
    const pulse = 0.5 + 0.5 * Math.sin((o.t || 0) * 3);
    for (let k = 0; k < 3; k++) { const ry = gy - 20 - k * 6; const hw = Math.round(Math.sqrt(1 - ((k * 6 + 4) / 22) ** 2) * (ww / 2 - 4)); px(c, sx - hw, ry, hw * 2, 1, `rgba(80,${200 + Math.round(55 * pulse)},255,${(0.6 + 0.4 * pulse).toFixed(2)})`); }
    disc(c, sx, gy - 28, 3, `rgb(${Math.round(160 + 90 * pulse)},240,255)`);
    for (let i = 4; i < ww - 4; i += 6) px(c, x0 + i, gy - 10, 3, 4, '#40d8e8');
  }
  function vertfarm(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2, ww = w - 4, floors = 9;
    for (let f = 0; f < floors; f++) {
      const y = gy - (f + 1) * 10;
      px(c, x0, y, ww, 10, '#dce6ea');
      px(c, x0 + 1, y + 1, ww - 2, 7, o.lit ? '#b86ad8' : '#9ad8c8');
      for (let i = 2; i < ww - 2; i += 2) px(c, x0 + i, y + 4 + (i % 4 === 0 ? 0 : 1), 1, 4, H(i + f * 7, 3) < 0.5 ? '#3a9a3a' : '#5ab848');
      px(c, x0, y + 8, ww, 2, '#f0f4f6');
    }
    for (let i = 0; i < ww; i += 3) px(c, x0 + i, gy - floors * 10 - 3, 2, 3, '#4a9a3a');
  }
  function robotworks(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 1, ww = w - 2;
    panel(c, x0, gy - 28, ww, 28, '#dfe4ea');
    for (let r = 0; r < 8; r++) { const inset = Math.round(r * 1.5); px(c, x0 + inset, gy - 28 - r, ww - inset * 2, 1, '#c8d0da'); }
    glassBand(c, x0 + 4, gy - 22, ww - 8, 8, o.lit, 71);
    px(c, x0, gy - 6, ww, 2, '#40d8e8');
    // Robot arm
    const a = Math.sin((o.t || 0) * 1.5) * 0.6;
    const bx = x0 + ww - 6;
    px(c, bx - 2, gy - 4, 6, 4, '#f0a020');
    const ex = bx + Math.cos(-1.9 + a) * 12, ey = gy - 4 + Math.sin(-1.9 + a) * 12;
    line(c, bx, gy - 4, ex, ey, '#f0a020', 2); line(c, ex, ey, ex + 8, ey + 2, '#f0a020', 2); px(c, Math.round(ex + 8), Math.round(ey + 1), 2, 3, '#5a5a62');
  }
  function spaceport(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1);
    px(c, x0, gy - 4, w, 4, '#8a8e98'); px(c, x0, gy - 4, w, 1, '#aab0ba');
    // Launch tower
    const tx = x0 + 6;
    for (let y = 0; y < 86; y += 5) { line(c, tx, gy - 4 - y, tx + 8, gy - 9 - y, '#c23a3a'); line(c, tx + 8, gy - 4 - y, tx, gy - 9 - y, '#c23a3a'); }
    px(c, tx, gy - 92, 1, 88, '#a83030'); px(c, tx + 8, gy - 92, 1, 88, '#a83030');
    if (!o.launched) rocket(c, tx + 18, gy - 4, 0);
    // Control dome
    for (let r = 0; r < 12; r++) { const hw = Math.round(Math.sqrt(1 - (r / 12) ** 2) * 12); px(c, x0 + w - 16 - hw, gy - 4 - r, hw * 2, 1, r % 4 === 3 ? '#c8d0da' : '#e0e6ee'); }
    px(c, x0 + w - 22, gy - 10, 12, 2, o.lit ? '#60f0ff' : '#40a8c8');
  }
  function aicore(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 3, ww = w - 6;
    px(c, x0, gy - 60, ww, 60, '#14161c'); px(c, x0, gy - 60, 2, 60, '#2a2e38'); px(c, x0 + ww - 2, gy - 60, 2, 60, '#0a0c10');
    for (let y = gy - 56; y < gy - 4; y += 4) for (let i = 4; i < ww - 4; i += 3) {
      const on = H(i + y * 3 + Math.floor((o.t || 0) * 3), 9) < 0.35;
      px(c, x0 + i, y, 2, 1, on ? '#40e8ff' : '#1a2a3a');
    }
    for (let r = 0; r < 4; r++) px(c, x0 + r, gy - 61 - r, ww - r * 2, 1, '#2a2e38');
    px(c, sx - 1, gy - 68, 2, 4, '#40e8ff');
  }
  function climatetower(c, sx, gy, w, g, o) {
    for (let y = 0; y < 110; y++) { const hw = Math.max(1, Math.round(6 - y * 0.045)); px(c, sx - hw, gy - y - 1, hw * 2, 1, '#e8eef2'); px(c, sx + hw - 1, gy - y - 1, 1, 1, '#b8c4d0'); }
    for (let k = 0; k < 4; k++) { const y = gy - 30 - k * 20; ellipse(c, sx, y, 10 - k * 2, 2, '#9ad8e8'); ellipse(c, sx, y, 8 - k * 2, 1, '#e8f8ff'); }
    const p = 0.5 + 0.5 * Math.sin((o.t || 0) * 2);
    disc(c, sx, gy - 112, 3, `rgb(${Math.round(120 + 100 * p)},240,255)`);
  }
  function clinic(c, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1) + 2, ww = w - 4;
    for (let r = 0; r < 26; r++) { const hw = Math.round(Math.sqrt(1 - (Math.max(0, r - 10) / 16) ** 2) * (ww / 2)); px(c, sx - hw, gy - r - 1, hw * 2, 1, r % 6 === 5 ? '#d8e2ea' : '#f0f4f8'); }
    glassBand(c, x0 + 4, gy - 16, ww - 8, 8, o.lit, 91);
    px(c, sx - 1, gy - 24, 2, 6, '#3ad87a'); px(c, sx - 3, gy - 22, 6, 2, '#3ad87a');
  }

  // ---------- Vehicles ----------
  function horse(c, sx, gy, dir, t, col, still) {
    const d = dir >= 0 ? 1 : -1;
    const f = Math.floor((t || 0) * 8) % 4;
    const dk = sh(col, 0.72), mane = '#2a1a10';
    for (const [ox, ph] of [[-7, 0], [-4, 2], [5, 1], [8, 3]]) {
      const s2 = still ? 0 : [0, 1, 0, -1][(f + ph) % 4];
      const x = sx + ox * d + s2 - (d < 0 ? 1 : 0);
      px(c, x, gy - 9, 2, 8, ox < 0 ? dk : col); px(c, x, gy - 1, 2, 1, mane);
    }
    px(c, sx - 9, gy - 16, 19, 7, col); px(c, sx - 9, gy - 16, 19, 1, sh(col, 1.2)); px(c, sx - 9, gy - 10, 19, 1, dk);
    for (let i = 0; i < 7; i++) px(c, Math.round(sx + d * (7 + i * 0.7)) - (d < 0 ? 2 : 0), gy - 17 - i, 3, 3, col);
    for (let i = 0; i < 7; i++) px(c, Math.round(sx + d * (6 + i * 0.7)) - (d < 0 ? 0 : 0), gy - 18 - i, 1, 2, mane);
    px(c, sx + d * 11 - (d < 0 ? 5 : 0), gy - 26, 6, 3, col); px(c, sx + d * 15 - (d < 0 ? 1 : 0), gy - 25, 2, 2, sh(col, 0.9));
    px(c, sx + d * 12 - (d < 0 ? 0 : 0), gy - 26, 1, 1, '#1a1a1a'); px(c, sx + d * 10 - (d < 0 ? 0 : 0), gy - 28, 1, 2, col);
    px(c, sx - d * 10 - (d > 0 ? 1 : 0), gy - 16, 2, 9, mane);
  }
  function cart(c, sx, gy, dir, t, era, load) {
    const d = dir >= 0 ? 1 : -1;
    horse(c, sx + d * 14, gy, d, t, '#6a4228');
    px(c, sx - 10, gy - 10, 16, 5, '#8a6440'); px(c, sx - 10, gy - 10, 16, 1, '#a88460');
    if (load) for (let i = 0; i < 4; i++) px(c, sx - 9 + i * 4, gy - 13, 3, 3, ['#c8a050', '#7a5230', '#c83a3a', '#8a8a8a'][i]);
    line(c, sx + d * 6, gy - 8, sx + d * 6 + d * 4, gy - 12, '#5a3e26');
    wheel(c, sx - 2, gy - 4, 4, (t || 0) * 3 * d, '#4a3220', 4);
  }
  function car(c, sx, gy, dir, col, era, t) {
    const d = dir >= 0 ? 1 : -1;
    if (era <= 6) {
      // Vintage: boxy cabin, running boards, spoked wheels
      px(c, sx - 9, gy - 8, 18, 4, col); px(c, sx - 9, gy - 8, 18, 1, sh(col, 1.25));
      px(c, sx - (d > 0 ? 7 : 1), gy - 13, 8, 5, sh(col, 0.85)); px(c, sx - (d > 0 ? 6 : 0), gy - 12, 6, 3, '#b8d0e0');
      px(c, sx + d * 8 - (d < 0 ? 2 : 0), gy - 7, 2, 2, '#ffe8a0');
      px(c, sx - 9, gy - 5, 18, 1, '#2a2a2a');
      for (const ox of [-6, 6]) { disc(c, sx + ox, gy - 3, 3, '#1a1a1a'); px(c, sx + ox, gy - 3, 1, 1, '#c8c8c8'); }
    } else {
      px(c, sx - 11, gy - 9, 22, 6, col); px(c, sx - 11, gy - 9, 22, 1, sh(col, 1.3)); px(c, sx - 11, gy - 4, 22, 1, sh(col, 0.6));
      for (let r = 0; r < 4; r++) { const x0 = sx - 6 + (d > 0 ? 0 : 1) + (3 - r), ww = 11 + r * 1 - (3 - r); px(c, x0, gy - 13 + r, ww, 1, r === 0 ? col : '#a8c8e0'); px(c, x0, gy - 13 + r, 1, 1, col); px(c, x0 + ww - 1, gy - 13 + r, 1, 1, col); px(c, sx, gy - 13 + r, 1, 1, col); }
      px(c, sx + d * 10 - (d < 0 ? 1 : 0), gy - 8, 2, 2, '#fff8d0'); px(c, sx - d * 11 - (d < 0 ? 1 : 0), gy - 8, 1, 2, '#e83a3a');
      for (const ox of [-7, 7]) { disc(c, sx + ox, gy - 3, 3, '#1a1a1a'); disc(c, sx + ox, gy - 3, 1, '#b8b8b8'); }
    }
  }
  function bus(c, sx, gy, dir, col) {
    px(c, sx - 16, gy - 16, 32, 12, col); px(c, sx - 16, gy - 16, 32, 1, sh(col, 1.25));
    for (let i = -14; i < 14; i += 5) px(c, sx + i, gy - 14, 4, 4, '#a8c8e0');
    px(c, sx - 16, gy - 7, 32, 1, '#f0f0f0');
    for (const ox of [-10, 10]) disc(c, sx + ox, gy - 3, 3, '#1a1a1a');
  }
  function hovercar(c, sx, y, dir, col, t) {
    const d = dir >= 0 ? 1 : -1;
    ellipse(c, sx, y, 12, 3, col); px(c, sx - 12, y, 24, 1, sh(col, 1.25)); ellipse(c, sx, y + 2, 10, 1, sh(col, 0.7));
    ellipse(c, sx - d * 2, y - 3, 6, 3, '#bfe8f4'); px(c, sx - d * 2 - 4, y - 5, 5, 1, '#ffffff');
    px(c, sx - d * 11 - (d < 0 ? 0 : 1), y - 4, 2, 4, sh(col, 0.8));
    const g2 = (0.5 + 0.4 * Math.sin((t || 0) * 10)).toFixed(2);
    px(c, sx - 8, y + 4, 4, 1, `rgba(96,240,255,${g2})`); px(c, sx + 4, y + 4, 4, 1, `rgba(96,240,255,${g2})`);
    px(c, sx + d * 11 - (d < 0 ? 1 : 0), y - 1, 2, 1, '#ffffff');
  }
  function plane(c, sx, y, dir, scale, parked) {
    const d = dir >= 0 ? 1 : -1;
    px(c, sx - 12, y - 2, 24, 4, '#f0f2f4'); px(c, sx - 12, y + 1, 24, 1, '#b8c0c8');
    px(c, sx + d * 11 - (d < 0 ? 2 : 0), y - 1, 3, 2, '#3a4a6a');
    for (let r = 0; r < 4; r++) px(c, sx - d * 2 - (d < 0 ? 0 : 6), y + 1 + r, 6, 1, '#d8dce0');
    for (let r = 0; r < 5; r++) px(c, sx - d * (10 + r * 0) - (d < 0 ? 0 : 2), y - 2 - r, 2, 1, '#c23a3a');
    for (let i = -8; i < 8; i += 3) px(c, sx + i, y - 1, 1, 1, '#5a6a8a');
    if (parked) { px(c, sx - 6, y + 2, 1, 4, '#3a3a3a'); px(c, sx + 6, y + 2, 1, 4, '#3a3a3a'); }
  }
  function rocket(c, sx, gy, flame, t) {
    px(c, sx - 3, gy - 46, 6, 40, '#f0f2f4'); px(c, sx - 3, gy - 46, 2, 40, '#ffffff'); px(c, sx + 2, gy - 46, 1, 40, '#c8ccd4');
    for (let r = 0; r < 8; r++) px(c, sx - 3 + Math.floor(r / 3), gy - 54 + r, 6 - Math.floor(r / 3) * 2, 1, '#c23a3a');
    px(c, sx - 3, gy - 30, 6, 2, '#2a2a2a');
    for (const s of [-1, 1]) for (let r = 0; r < 6; r++) px(c, sx + (s < 0 ? -4 - Math.floor(r / 2) : 3), gy - 12 + r, 1 + Math.floor(r / 2), 1, '#8a8e98');
    if (flame > 0) {
      for (let i = 0; i < 18 * flame; i++) {
        const fy = gy - 6 + i, fw = Math.max(1, Math.round(4 - i * 0.2 + Math.sin((t || 0) * 30 + i) * 1.2));
        px(c, sx - fw, fy, fw * 2, 1, i < 4 ? '#ffffe0' : i < 9 ? '#ffd060' : '#ff7a2a');
      }
    }
  }
  function ship(c, sx, wy, dir, kind, t) {
    const d = dir >= 0 ? 1 : -1;
    const bob = Math.round(Math.sin((t || 0) * 1.3) * 1);
    const y = wy + bob;
    if (kind === 'sail') {
      for (let r = 0; r < 6; r++) px(c, sx - 18 + r * 2, y - 6 + r, 36 - r * 4, 1, r === 0 ? '#9a6a40' : '#6a4426');
      px(c, sx - 1, y - 36, 2, 30, '#5a3e26');
      for (let r = 0; r < 22; r++) { const ww = Math.round(4 + r * 0.6); px(c, sx + 1, y - 34 + r, ww, 1, '#f0ece0'); px(c, sx - 1 - Math.round(ww * 0.6), y - 30 + r * 0.8, Math.round(ww * 0.6), 1, '#e8e4d8'); }
      flag(c, sx - 1, y - 44, '#c23a3a', t);
    } else if (kind === 'steam') {
      px(c, sx - 24, y - 7, 48, 7, '#2a2a2e'); px(c, sx - 24, y - 7, 48, 1, '#4a4a4e'); px(c, sx - 24, y - 2, 48, 2, '#8a2a2a');
      px(c, sx - 14, y - 14, 28, 7, '#f0ece0'); for (let i = -12; i < 12; i += 4) px(c, sx + i, y - 12, 2, 2, '#3a4a5a');
      for (const ox of [-6, 4]) { px(c, sx + ox, y - 24, 4, 10, '#c23a3a'); px(c, sx + ox, y - 24, 4, 2, '#1a1a1a'); }
    } else {
      px(c, sx - 40, y - 8, 80, 8, '#2a4a7a'); px(c, sx - 40, y - 2, 80, 2, '#8a2a2a');
      for (let i = -34; i < 22; i += 7) for (let k = 0; k < 2; k++) px(c, sx + i, y - 13 - k * 5, 6, 5, ['#c23a3a', '#2a8a5a', '#d8a030', '#3a6ad8', '#f0f0f0'][(i / 7 + k + 9) % 5 | 0]);
      px(c, sx + d * 28 - 5, y - 22, 10, 14, '#f0f0f0'); for (let i = 0; i < 3; i++) px(c, sx + d * 28 - 4 + i * 3, y - 20, 2, 2, '#3a4a5a');
    }
  }
  function train(c, cars, era, t, dir) {
    // cars: [{x, gy, kind}] already projected to screen
    for (const k of cars) {
      const x = k.x, gy = k.gy;
      c.save();
      // The steam engine is drawn chimney-left, cab-right, so it is mirrored when heading right (chimney leads)
      const steam = k.kind === 'loco' && era <= 5;
      if (steam ? dir > 0 : dir < 0) { c.translate(2 * x, 0); c.scale(-1, 1); }
      if (k.kind === 'loco') {
        if (era <= 5) {
          px(c, x - 14, gy - 14, 22, 10, '#2a2a2e'); px(c, x - 14, gy - 14, 22, 1, '#4a4a4e'); px(c, x - 14, gy - 9, 22, 1, '#8a2a2a');
          px(c, x + 8, gy - 20, 8, 16, '#3a3a3e'); px(c, x + 9, gy - 18, 6, 5, '#ffe0a0');
          px(c, x - 10, gy - 22, 4, 8, '#1a1a1e'); px(c, x - 11, gy - 23, 6, 2, '#3a3a3e');
          px(c, x - 16, gy - 7, 3, 3, '#5a5a5e');
          for (const ox of [-9, -2, 6, 12]) { disc(c, x + ox, gy - 3, 3, '#1a1a1a'); px(c, x + ox, gy - 3, 1, 1, '#c8a040'); }
          line(c, x - 9, gy - 3, x + 6, gy - 3, '#8a8a8a');
        } else {
          px(c, x - 18, gy - 16, 36, 12, era >= 8 ? '#eef2f6' : '#c83a2a'); px(c, x - 18, gy - 16, 36, 2, '#f0f0f0');
          px(c, x + 12, gy - 14, 6, 5, '#1a2a3a'); px(c, x - 16, gy - 8, 32, 1, '#f0d040');
          for (const ox of [-12, -6, 6, 12]) disc(c, x + ox, gy - 3, 2, '#1a1a1a');
        }
      } else {
        const col = era >= 8 ? '#eef2f6' : era >= 6 ? '#2a5a3a' : '#5a2a1e';
        px(c, x - 16, gy - 15, 32, 11, col); px(c, x - 16, gy - 15, 32, 1, sh(col, 1.3));
        for (let i = -13; i < 13; i += 6) px(c, x + i, gy - 13, 4, 4, '#ffe8b0');
        for (const ox of [-11, 11]) disc(c, x + ox, gy - 3, 2, '#1a1a1a');
      }
      c.restore();
    }
  }
  function robot(c, sx, gy, dir, t, walk, id) {
    const d = dir >= 0 ? 1 : -1;
    const f = walk ? Math.floor((t || 0) * 8 + (id || 0)) % 2 : 0;
    px(c, sx - 2, gy - 6, 2, 6 - f, '#9aa4ae'); px(c, sx + 1, gy - 6, 2, 5 + f, '#8a949e');
    px(c, sx - 4, gy - 16, 8, 10, '#e0e6ec'); px(c, sx - 4, gy - 16, 8, 1, '#ffffff'); px(c, sx - 2, gy - 12, 4, 2, '#40d8e8');
    px(c, sx - 3, gy - 22, 6, 5, '#e8eef4'); px(c, sx + (d > 0 ? 0 : -3), gy - 20, 3, 1, '#40e8ff');
    line(c, sx, gy - 22, sx, gy - 25, '#9aa4ae'); px(c, sx, gy - 26, 1, 1, '#ff4a4a');
    px(c, sx + d * 4 - (d < 0 ? 1 : 0), gy - 15, 1, 7, '#b8c0c8');
  }
  function drone(c, x, y, t) {
    px(c, x - 3, y, 6, 2, '#3a3e48');
    const f = Math.floor((t || 0) * 20) % 2;
    px(c, x - 6, y - 1, 3 + f, 1, '#9aa4ae'); px(c, x + 3 - f, y - 1, 3 + f, 1, '#9aa4ae');
    px(c, x, y + 2, 1, 1, Math.floor((t || 0) * 2) % 2 ? '#ff3a3a' : '#40e8ff');
  }
  function streetlamp(c, sx, gy, era, lit) {
    if (era >= 8) { px(c, sx, gy - 20, 1, 20, '#d8e0e8'); px(c, sx - 3, gy - 21, 7, 1, lit ? '#a0f8ff' : '#b8c8d0'); return; }
    px(c, sx, gy - 22, 1, 22, '#3a3e44'); px(c, sx - 1, gy - 2, 3, 2, '#3a3e44');
    line(c, sx, gy - 22, sx + 4, gy - 24, '#3a3e44');
    px(c, sx + 3, gy - 24, 3, 2, lit ? '#fff0b0' : '#c8c8b8');
  }
  function powerpole(c, sx, gy, era) {
    px(c, sx, gy - 30, 2, 30, era >= 8 ? '#d8e0e8' : '#6a4a32');
    px(c, sx - 4, gy - 28, 10, 1, era >= 8 ? '#b8c0c8' : '#5a3e26');
    for (const ox of [-4, 0, 5]) px(c, sx + ox, gy - 29, 1, 1, '#d8d8d0');
  }
  function raiderLook(era, id) {
    const pal = era >= 7 ? ['#2a2a2e', '#3a3a42'] : era >= 5 ? ['#3a3228', '#4a3e30'] : ['#4a3a2a', '#3a2e22'];
    return { skin: ['#c99467', '#a8714a', '#e3b994', '#7d4c2f'][id % 4], hair: '#1a1410', shirt: pal[0], pants: pal[1], hairStyle: 0, dress: false, height: 0.7 };
  }
  // ---------- Hats for people of later ages ----------
  P.HATS = {
    hood: (c, x, top, hw, d) => { px(c, x - 1, top - 2, hw + 2, 3, '#5a4a3a'); px(c, d > 0 ? x - 1 : x + hw - 1, top, 2, 5, '#5a4a3a'); },
    cap: (c, x, top, hw, d) => { px(c, x - 1, top - 2, hw + 2, 2, '#4a4a52'); px(c, d > 0 ? x + hw - 1 : x - 2, top - 1, 3, 1, '#3a3a42'); },
    tophat: (c, x, top, hw, d) => { px(c, x - 1, top - 1, hw + 2, 1, '#1a1a1e'); px(c, x, top - 6, hw, 5, '#1a1a1e'); px(c, x, top - 3, hw, 1, '#5a2a2a'); },
    fedora: (c, x, top, hw, d) => { px(c, x - 2, top - 1, hw + 4, 1, '#3a3228'); px(c, x, top - 4, hw, 3, '#4a4036'); px(c, x, top - 2, hw, 1, '#1a1a1a'); },
    helmet: (c, x, top, hw, d) => { px(c, x - 1, top - 2, hw + 2, 3, '#8a8e98'); px(c, x - 1, top - 2, hw + 2, 1, '#b8bcc4'); },
    visor: (c, x, top, hw, d) => { px(c, d > 0 ? x + 2 : x, top + 1, 4, 2, '#40d8e8'); },
    // Work clothes
    straw: (c, x, top, hw, d) => { px(c, x - 3, top - 1, hw + 6, 1, '#d8c070'); px(c, x, top - 3, hw, 2, '#e8d080'); px(c, x, top - 2, hw, 1, '#a8402a'); },
    hunter: (c, x, top, hw, d) => { px(c, x - 1, top - 2, hw + 2, 2, '#6a4a2a'); px(c, d > 0 ? x - 1 : x + hw, top - 5, 1, 4, '#c84a3a'); px(c, d > 0 ? x - 2 : x + hw + 1, top - 6, 1, 2, '#e8e0d0'); },
    miner: (c, x, top, hw, d) => { px(c, x - 1, top - 2, hw + 2, 3, '#c8a030'); px(c, x - 1, top - 2, hw + 2, 1, '#e8c860'); px(c, d > 0 ? x + hw - 1 : x - 1, top - 1, 2, 2, '#fff4b0'); },
    chef: (c, x, top, hw, d) => { px(c, x, top - 5, hw, 4, '#f4f4f0'); px(c, x - 1, top - 6, hw + 2, 2, '#ffffff'); px(c, x, top - 1, hw, 1, '#d8d8d0'); },
    healer: (c, x, top, hw, d) => { px(c, x - 1, top - 2, hw + 2, 2, '#f0f0ec'); px(c, x + (hw >> 1) - 1, top - 2, 2, 2, '#d83a3a'); },
    priest: (c, x, top, hw, d) => { px(c, x - 1, top - 2, hw + 2, 3, '#e8e0c8'); px(c, d > 0 ? x - 1 : x + hw - 1, top, 2, 6, '#e8e0c8'); px(c, x + (hw >> 1), top - 4, 1, 2, '#d8b040'); },
    fisher: (c, x, top, hw, d) => { px(c, x - 2, top - 1, hw + 4, 1, '#3a5a7a'); px(c, x, top - 3, hw, 2, '#4a6a8a'); },
    beesuit: (c, x, top, hw, d) => { px(c, x - 3, top - 2, hw + 6, 1, '#e8e4d8'); px(c, x - 1, top - 4, hw + 2, 2, '#f4f0e4'); px(c, x - 1, top - 1, hw + 2, 7, 'rgba(40,40,40,0.55)'); },
    smith: (c, x, top, hw, d) => { px(c, x - 1, top - 1, hw + 2, 1, '#3a3a3a'); },
    builder: (c, x, top, hw, d) => { px(c, x - 1, top - 2, hw + 2, 2, '#c87a30'); px(c, x - 1, top - 2, hw + 2, 1, '#e89a50'); },
  };
  // Clothing styles by age: returns a look and hat to wear over the villager's own colours
  const ERA_LOOK = new Map();
  P.eraLook = function (L, era, id, sex) {
    if (era < 3) return [L, null];
    const key = id + ':' + era;
    let r = ERA_LOOK.get(key);
    if (r) return r;
    if (ERA_LOOK.size > 600) ERA_LOOK.clear();
    const q = H(id, 77), q2 = H(id, 78);
    const L2 = Object.assign({}, L);
    let hat = null;
    if (era === 3) { if (q < 0.4) { L2.shirt = '#ece6d8'; L2.dress = true; } }
    else if (era === 4) { if (q < 0.25) hat = 'hood'; L2.shirt = E.css(E.mix(L.shirt, '#6a5a44', 0.4)); }
    else if (era === 5) { L2.pants = '#2a2a30'; if (sex === 'M') { L2.shirt = q < 0.5 ? '#3a3a42' : '#5a4a3a'; hat = q2 < 0.35 ? 'cap' : q2 < 0.5 ? 'tophat' : null; } else L2.dress = true; }
    else if (era === 6) { if (sex === 'M') { L2.shirt = ['#3a4252', '#5a4a3e', '#2a2a30'][Math.floor(q * 3)]; L2.pants = L2.shirt; hat = q2 < 0.45 ? 'fedora' : null; } }
    else if (era === 7) { L2.pants = q < 0.6 ? '#3a5a8a' : '#2a2a30'; L2.shirt = ['#d83a3a', '#f0f0f0', '#3a8ad8', '#2a2a2a', '#f0c040', '#5ab878'][Math.floor(q2 * 6)]; L2.dress = sex === 'F' && q < 0.2; }
    else { L2.shirt = q < 0.5 ? '#e8eef2' : '#c8d0dc'; L2.pants = q2 < 0.5 ? '#9aa4b0' : '#e0e6ec'; L2.dress = false; hat = q2 < 0.15 ? 'visor' : null; }
    r = [L2, hat];
    ERA_LOOK.set(key, r);
    return r;
  };

  const DRAW = {
    cottage, townhouse, terrace, bungalow, apartments, ecotower,
    bloomery, mine, quarry, barracks, stonewall, stables, mint,
    amphitheatre, bathhouse, academy, watermill, aqueduct, forum, lighthouse, harbour, glassworks,
    keep, cathedral, windmill, bakery, tavern, guildhall, printshop, clocktower, sawmill,
    coalmine, factory, steelworks, station, hospital: (c, sx, gy, w, g, o) => hospital(c, sx, gy, w, g, o, false), waterworks, newsoffice,
    powerplant, hydrodam, cinema, radiotower, carworks, deptstore,
    supermarket, university, lab, office, stadium, airfield, police, solarfarm, windturbine, tvstudio,
    medcentre: (c, sx, gy, w, g, o) => hospital(c, sx, gy, w, g, o, true),
    fusionplant, vertfarm, robotworks, spaceport, aicore, climatetower, clinic,
  };
  // Buildings redrawn every frame because they move
  P.ANIM_TYPES = { watermill: 1, windmill: 1, windturbine: 1, radiotower: 1, cinema: 1, fusionplant: 1, robotworks: 1, coalmine: 1, sawmill: 1, quarry: 1, hydrodam: 1, office: 1, police: 1, airfield: 1, aicore: 1, climatetower: 1, clocktower: 1, bathhouse: 1, lighthouse: 1, stadium: 1, keep: 1, barracks: 1 };
  P.ageBuilding = function (c, type, sx, gy, w, g, o) {
    const f = DRAW[type];
    if (!f) return false;
    f(c, sx, gy, w, g, o);
    return true;
  };
  Object.assign(P, { horse, cart, car, bus, hovercar, plane, rocket, ship, train, robot, drone, streetlamp, powerpole, raiderLook });

  // Smoke vents for later buildings (relative to ground centre)
  const oldChim = P.chimney;
  P.chimney = function (type, style, w) {
    const h = { cottage: { dx: (w >> 1) - 7, dy: -42 }, townhouse: { dx: (w >> 1) - 7, dy: -60 }, terrace: { dx: -(w >> 1) + 9, dy: -60 },
      bloomery: { dx: 0, dy: -34 }, bakery: { dx: -(w >> 1) + 8, dy: -36 }, glassworks: { dx: 0, dy: -40 },
      coalmine: { dx: (w >> 1) - 6, dy: -54 }, factory: { dx: -(w >> 1) + 9, dy: -72 }, steelworks: { dx: -(w >> 1) + 12, dy: -62 },
      powerplant: { dx: -(w >> 1) + 7, dy: -68 }, bungalow: { dx: -(w >> 1) + 11, dy: -38 } }[type];
    return h || oldChim(type, style, w);
  };
  P.SMOKY = { factory: 'dark', steelworks: 'dark', powerplant: 'dark', coalmine: 'dark', bloomery: 'dark', glassworks: 'light', bakery: 'light' };
})(window.EVO);
