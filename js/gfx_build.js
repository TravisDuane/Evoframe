'use strict';
// Hi-res buildings. Built from textured materials (walls, roofs, windows, doors) so every
// building in every style shares the same level of detail.
(function (E) {
  const P = E.spr;
  const { px, H, sh, disc, ellipse, line } = P;
  const SNOW = P.SNOW;
  const DARK = '#24180f';
  const BOX_H = 150;
  P.BOX_H = BOX_H;

  const GFX = {
    timber: { wall: 'wattle', wall3: 'planks', roof: 'thatch', roof3: 'shingle', plaster: '#dccda6', beam: '#5a3a22', wood: '#8a6440', thatch: '#b8954e', shingle: '#7a4a32', cover: ['#6a8a3a', '#4f6e2a', '#8a7a3a'] },
    log: { wall: 'logs', wall3: 'logs', roof: 'turf', roof3: 'turf', wood: '#7a5634', beam: '#4a3220', thatch: '#8a7448', turf: '#5a7a3a', cover: ['#2f5a44', '#24483a', '#3a6a50'] },
    stilt: { wall: 'reed', wall3: 'reed', roof: 'palm', roof3: 'palm', reed: '#c9a66b', wood: '#7a5634', beam: '#5a3a22', thatch: '#d8bf78', cover: ['#c8b070', '#a89050', '#d8c488'] },
    yurt: { wall: 'felt', wall3: 'felt', roof: 'hide', roof3: 'hide', felt: '#e6dcc4', band: '#a33b3b', wood: '#7a5634', beam: '#5a3a22', hide: '#c8a878', thatch: '#c8a878', cover: ['#d8c8a8', '#b8a888', '#e8dcc0'] },
    adobe: { wall: 'mud', wall3: 'mud', roof: 'flat', roof3: 'flat', mud: '#c98a5a', wood: '#6a4a2e', beam: '#5a3a22', thatch: '#b89a60', cover: ['#b89a60', '#9a7c48', '#c8aa70'] },
  };
  P.GFX = GFX;

  // ---------- Materials ----------
  function wall(c, x, y, w, h, mat, g, seed) {
    switch (mat) {
      case 'wattle': {
        px(c, x, y, w, h, g.plaster);
        for (let i = 0; i < w * h / 6; i++) px(c, x + Math.floor(H(i, seed) * w), y + Math.floor(H(i, seed + 1) * h), 1, 1, H(i, seed + 2) < 0.5 ? sh(g.plaster, 0.9) : sh(g.plaster, 1.05));
        const b = g.beam;
        px(c, x, y, 2, h, b); px(c, x + w - 2, y, 2, h, b); px(c, x, y, w, 2, b);
        px(c, x, y + (h >> 1), w, 1, b);
        line(c, x + 2, y + h - 1, x + Math.round(w * 0.3), y + (h >> 1), b, 1);
        line(c, x + w - 3, y + h - 1, x + Math.round(w * 0.7), y + (h >> 1), b, 1);
        if (w > 24) px(c, x + (w >> 1) - 1, y, 2, h, b);
        break;
      }
      case 'planks': {
        for (let i = 0; i < w; i++) {
          const board = Math.floor(i / 3);
          const col = board % 2 ? g.wood : sh(g.wood, 0.9);
          px(c, x + i, y, 1, h, i % 3 === 2 ? sh(g.wood, 0.6) : col);
        }
        for (let i = 0; i < w / 4; i++) px(c, x + Math.floor(H(i, seed) * w), y + Math.floor(H(i, seed + 4) * h), 1, 1, sh(g.wood, 0.65));
        px(c, x, y, w, 1, sh(g.wood, 1.25));
        break;
      }
      case 'logs': {
        for (let r = 0; r * 4 < h; r++) {
          const yy = y + r * 4;
          const rows = Math.min(4, h - r * 4);
          px(c, x, yy, w, rows, g.wood);
          px(c, x, yy, w, 1, sh(g.wood, 1.3));
          if (rows > 3) px(c, x, yy + 3, w, 1, sh(g.wood, 0.6));
          for (let i = 0; i < w / 6; i++) px(c, x + Math.floor(H(i + r * 31, seed) * w), yy + 1 + (i % 2), 2, 1, sh(g.wood, 0.8));
          for (const ex of [x - 2, x + w]) { px(c, ex, yy, 2, Math.min(3, rows), sh(g.wood, 1.1)); px(c, ex, yy + 1, 2, 1, '#b8946a'); }
        }
        break;
      }
      case 'reed': {
        for (let i = 0; i < w; i++) {
          const cane = Math.floor(i / 2) % 2;
          px(c, x + i, y, 1, h, i % 2 ? sh(g.reed, 0.85) : cane ? g.reed : sh(g.reed, 1.1));
        }
        for (let yy = y + 4; yy < y + h; yy += 6) for (let i = 0; i < w; i += 2) px(c, x + i, yy, 2, 1, sh(g.reed, 0.7));
        for (const yy of [y + Math.round(h / 3), y + Math.round(h * 2 / 3)]) px(c, x, yy, w, 1, '#8a6a40');
        break;
      }
      case 'mud': {
        px(c, x, y, w, h, g.mud);
        px(c, x, y, 1, 1, 'rgba(0,0,0,0)');
        for (let i = 0; i < w * h / 5; i++) px(c, x + Math.floor(H(i, seed) * w), y + Math.floor(H(i, seed + 1) * h), 1, 1, H(i, seed + 2) < 0.5 ? sh(g.mud, 0.92) : sh(g.mud, 1.08));
        px(c, x, y, w, 1, sh(g.mud, 1.15));
        px(c, x, y + h - 2, w, 2, sh(g.mud, 0.82));
        line(c, x + Math.round(w * 0.7), y + 2, x + Math.round(w * 0.75), y + 7, sh(g.mud, 0.7));
        line(c, x + Math.round(w * 0.2), y + h - 6, x + Math.round(w * 0.27), y + h - 2, sh(g.mud, 0.7));
        c.clearRect(x, y, 1, 1); c.clearRect(x + w - 1, y, 1, 1);
        break;
      }
      case 'stone': {
        const base = g.stone || '#a8a298';
        for (let r = 0; r * 4 < h; r++) {
          const yy = y + r * 4;
          let xx = x - (r % 2 ? 3 : 0);
          let k = 0;
          while (xx < x + w) {
            const bw = 4 + Math.floor(H(k + r * 17, seed) * 5);
            const x0 = Math.max(x, xx), x1 = Math.min(x + w, xx + bw - 1);
            const col = sh(base, 0.85 + H(k * 3 + r, seed + 7) * 0.3);
            if (x1 > x0) {
              px(c, x0, yy, x1 - x0, Math.min(3, h - r * 4), col);
              px(c, x0, yy, x1 - x0, 1, sh(col, 1.15));
              px(c, x0, yy + 2, x1 - x0, 1, sh(col, 0.85));
            }
            px(c, x1, yy, 1, 4, sh(base, 0.6));
            xx += bw; k++;
          }
          px(c, x, yy + 3, w, 1, sh(base, 0.6));
        }
        break;
      }
      case 'felt': {
        px(c, x, y, w, h, g.felt);
        c.fillStyle = 'rgba(80,60,40,0.18)';
        for (let i = -h; i < w; i += 4) for (let k = 0; k < h; k++) { if (i + k >= 0 && i + k < w) c.fillRect(x + i + k, y + k, 1, 1); if (i + h - k >= 0 && i + h - k < w) c.fillRect(x + i + h - k, y + k, 1, 1); }
        px(c, x, y + 2, w, 2, g.band);
        for (let i = 0; i < w; i += 3) px(c, x + i, y + 2, 1, 1, '#e8c860');
        px(c, x + w - 3, y, 3, h, 'rgba(0,0,0,0.12)');
        break;
      }
    }
    px(c, x + w - 2, y, 2, h, 'rgba(0,0,0,0.12)');
  }
  function roofColor(mat, g, x, r, seed) {
    switch (mat) {
      case 'thatch': case 'palm': {
        const base = mat === 'palm' ? g.thatch : g.thatch;
        const q = H(x * 3 + Math.floor(r / 2) * 17, seed);
        if (r % 4 === 3) return sh(base, 0.75);
        return q < 0.25 ? sh(base, 0.85) : q > 0.8 ? sh(base, 1.18) : base;
      }
      case 'shingle': {
        const row = Math.floor(r / 3);
        const xx = x + (row % 2 ? 2 : 0);
        if (r % 3 === 2) return sh(g.shingle, 0.65);
        if (xx % 5 === 0) return sh(g.shingle, 0.75);
        return sh(g.shingle, 0.92 + H(Math.floor(xx / 5) + row * 13, seed) * 0.2);
      }
      case 'turf': {
        if (r < 4) return H(x + r * 7, seed) < 0.3 ? '#6a9a4a' : r === 0 ? '#7aaa52' : g.turf;
        if (r === 4) return '#4a3a28';
        return sh(g.thatch, 0.8 + H(x + r * 5, seed) * 0.2);
      }
      case 'hide': {
        if ((x + 40) % 9 === 0) return sh(g.hide, 0.75);
        return r % 6 === 5 && x % 2 ? sh(g.hide, 0.8) : sh(g.hide, 0.95 + H(x + r, seed) * 0.1);
      }
      case 'tile': {
        const row = Math.floor(r / 3);
        if (r % 3 === 2) return '#7a3a24';
        return ((x + (row % 2 ? 2 : 0)) % 4 === 0) ? '#9a4a2e' : '#c0603a';
      }
    }
    return '#8a6a45';
  }
  // Gable roof with eaves overhang; left half lit, right half in shade.
  function gable(c, sx, eave, halfW, h, mat, g, seed, snowy) {
    for (let r = 0; r < h; r++) {
      const half = Math.max(1, Math.round((r + 1) / h * halfW));
      const y = eave - h + r;
      for (let x = -half; x < half; x++) {
        let col = roofColor(mat, g, x, r, seed);
        if (x >= 0) col = sh(col, 0.82);
        px(c, sx + x, y, 1, 1, col);
      }
      px(c, sx - half, y, 1, 1, sh(roofColor(mat, g, 0, r, seed), 0.6));
      px(c, sx + half - 1, y, 1, 1, sh(roofColor(mat, g, 0, r, seed), 0.5));
      if (snowy && (r < 2 || (r % 3 === 0 && r < h - 2))) { px(c, sx - half, y, 2, 1, SNOW); if (r < 2) px(c, sx - half, y, half * 2, 1, SNOW); }
    }
    px(c, sx - 1, eave - h - 1, 2, 1, sh(roofColor(mat, g, 0, 0, seed), 0.6));
    if (mat === 'thatch' || mat === 'palm') {
      for (let x = -halfW; x < halfW; x++) if (H(x, seed + 99) < 0.6) px(c, sx + x, eave, 1, mat === 'palm' ? 2 : 1, sh(g.thatch, 0.7));
    } else px(c, sx - halfW, eave, halfW * 2, 1, 'rgba(0,0,0,0.35)');
    if (mat === 'turf') for (let x = -halfW + 2; x < halfW - 2; x += 3) { const r = Math.round((1 - Math.abs(x) / halfW) * h); px(c, sx + x, eave - r - 1, 1, 1, '#7aaa52'); }
  }
  function windowAt(c, x, y, lit, w, h, g) {
    w = w || 4; h = h || 5;
    const frame = sh(g.wood || '#6a4a2e', 0.75);
    px(c, x - 1, y - 1, w + 2, h + 2, frame);
    px(c, x, y, w, h, lit ? '#ffcf6a' : '#28324a');
    if (lit) { px(c, x + 1, y + 1, w - 2, h - 2, '#fff0b0'); }
    else px(c, x, y, 1, 1, '#4a5a7a');
    px(c, x + (w >> 1), y, 1, h, frame);
    px(c, x, y + (h >> 1), w, 1, frame);
    px(c, x - 1, y + h + 1, w + 2, 1, sh(frame, 1.3));
  }
  function door(c, x, y, w, h, g, arch) {
    const wood = sh(g.wood || '#6a4a2e', 0.85);
    px(c, x - 1, y - 1, w + 2, h + 1, sh(wood, 0.6));
    px(c, x, y, w, h, wood);
    for (let i = 1; i < w; i += 2) px(c, x + i, y, 1, h, sh(wood, 0.8));
    px(c, x + w - 2, y + (h >> 1), 1, 1, '#d8b050');
    if (arch) { c.clearRect(x - 1, y - 1, 1, 1); c.clearRect(x + w, y - 1, 1, 1); px(c, x, y - 1, w, 1, sh(wood, 0.6)); }
  }
  function chimney(c, x, y, h) {
    for (let i = 0; i < h; i++) px(c, x, y + i, 4, 1, i % 3 === 2 ? '#6e6a64' : i % 2 ? '#8a847c' : '#9a948a');
    px(c, x - 1, y - 1, 6, 2, '#5e5a54');
  }
  function footing(c, x, gy, w) {
    for (let i = 0; i < w; i += 3) { px(c, x + i, gy - 3, 3, 3, H(i, 5) < 0.5 ? '#8a8680' : '#a09a92'); px(c, x + i + 2, gy - 3, 1, 3, '#6a6660'); }
  }

  // ---------- Homes ----------
  function leanTo(c, sx, gy, w, style, g, o) {
    const [c1, c2, c3] = g.cover;
    const half = (w >> 1) - 1;
    if (style === 'stilt') {
      for (const ox of [-half + 2, half - 3]) px(c, sx + ox, gy - 8, 2, 8, g.wood);
      px(c, sx - half, gy - 9, half * 2, 2, sh(g.wood, 1.1)); px(c, sx - half, gy - 7, half * 2, 1, sh(g.wood, 0.6));
      for (const ox of [-half + 2, half - 3]) px(c, sx + ox, gy - 22, 2, 13, sh(g.wood, 0.9));
      gable(c, sx, gy - 20, half + 3, 11, 'palm', g, 11, o.snowy);
      line(c, sx - half + 4, gy - 14, sx, gy - 11, '#c8a060'); line(c, sx, gy - 11, sx + half - 4, gy - 14, '#c8a060');
      return;
    }
    if (style === 'adobe') {
      px(c, sx - half, gy - 8, half * 2, 8, g.mud);
      wall(c, sx - half, gy - 8, half * 2, 8, 'mud', g, 3);
      for (const ox of [-half, half - 2]) px(c, sx + ox, gy - 18, 2, 18, g.wood);
      for (let x = -half - 3; x < half + 3; x++) { px(c, sx + x, gy - 20, 1, 3, H(x, 4) < 0.5 ? g.thatch : sh(g.thatch, 0.8)); if (H(x, 7) < 0.3) px(c, sx + x, gy - 17, 1, 1, sh(g.thatch, 0.7)); }
      px(c, sx - 3, gy - 4, 4, 4, '#b06a40'); px(c, sx - 3, gy - 5, 4, 1, '#8a4a2a');
      return;
    }
    const h = style === 'yurt' ? 28 : 22;
    for (let r = 0; r < h; r++) {
      const hw = Math.round((r + 1) / h * half);
      const y = gy - h + r;
      for (let x = -hw; x <= hw; x++) {
        const q = H(x * 31 + r * 7, 5);
        let col = q < 0.3 ? c2 : q > 0.85 ? c3 : c1;
        if (style === 'yurt' && (x + 40) % 7 === 0) col = sh(c1, 0.8);
        if (x > 0) col = sh(col, 0.85);
        px(c, sx + x, y, 1, 1, col);
      }
      px(c, sx - hw, y, 1, 1, g.wood); px(c, sx + hw, y, 1, 1, sh(g.wood, 0.7));
      if (o.snowy && r < 6 && r % 2 === 0) { px(c, sx - hw, y, 2, 1, SNOW); }
    }
    if (style === 'yurt') {
      for (let x = -half + 4; x < half - 4; x += 2) px(c, sx + x, gy - 10 + (x % 4 === 0 ? 1 : 0), 1, 1, '#a33b3b');
      px(c, sx - half + 5, gy - 9, half * 2 - 10, 1, '#a33b3b');
    }
    // Door opening with a bedroll inside
    for (let r = 0; r < 12; r++) { const hw = Math.round((r + 1) / 12 * 4); px(c, sx - hw, gy - 12 + r, hw * 2 + 1, 1, '#1c120a'); }
    px(c, sx - 3, gy - 2, 6, 2, '#a04030'); px(c, sx - 3, gy - 2, 6, 1, '#c05a40');
    if (style === 'log') { line(c, sx + 1, gy - 12, sx + 5, gy - 1, '#8a6a4a', 2); }
    for (const d of [-1, 1]) { line(c, sx, gy - h, sx + d * 5, gy - h - 5, g.wood); }
    if (style === 'yurt') { line(c, sx, gy - h, sx - 2, gy - h - 7, g.wood); line(c, sx, gy - h, sx + 2, gy - h - 7, g.wood); }
  }
  function hut(c, sx, gy, w, style, g, o) {
    const x0 = sx - (w >> 1);
    switch (style) {
      case 'timber': {
        footing(c, x0 + 2, gy, w - 4);
        wall(c, x0 + 3, gy - 21, w - 6, 18, 'wattle', g, 21);
        door(c, sx - 3, gy - 14, 6, 11, g);
        windowAt(c, x0 + 7, gy - 16, o.lit, 5, 5, g);
        px(c, x0 + 5, gy - 16, 1, 6, sh(g.wood, 0.8)); px(c, x0 + 13, gy - 16, 1, 6, sh(g.wood, 0.8));
        gable(c, sx, gy - 20, (w >> 1) + 3, 16, 'thatch', g, 7, o.snowy);
        px(c, x0 + w - 4, gy - 6, 6, 3, '#6a4426'); px(c, x0 + w - 3, gy - 8, 4, 2, '#7a5230'); px(c, x0 + w - 4, gy - 6, 1, 1, '#b08a5a');
        break;
      }
      case 'log': {
        wall(c, x0 + 3, gy - 18, w - 6, 18, 'logs', g, 21);
        door(c, sx - 3, gy - 13, 6, 13, g);
        windowAt(c, x0 + 7, gy - 13, o.lit, 4, 4, g);
        gable(c, sx, gy - 17, (w >> 1) + 4, 15, 'turf', g, 9, o.snowy);
        px(c, sx - 1, gy - 34, 2, 4, '#5a3a22');
        break;
      }
      case 'stilt': {
        for (const ox of [3, (w >> 1) - 1, w - 5]) px(c, x0 + ox, gy - 10, 2, 10, g.wood);
        px(c, x0 + 1, gy - 12, w - 2, 2, sh(g.wood, 1.1)); px(c, x0 + 1, gy - 10, w - 2, 1, sh(g.wood, 0.6));
        for (let y = gy - 10; y < gy; y += 3) px(c, x0 - 2, y, 4, 1, g.wood);
        px(c, x0 - 2, gy - 10, 1, 10, g.wood); px(c, x0 + 1, gy - 10, 1, 10, g.wood);
        wall(c, x0 + 5, gy - 26, w - 10, 14, 'reed', g, 3);
        door(c, sx - 2, gy - 22, 5, 10, g);
        windowAt(c, x0 + 8, gy - 22, o.lit, 4, 4, g);
        gable(c, sx, gy - 25, (w >> 1) + 5, 16, 'palm', g, 5, o.snowy);
        break;
      }
      case 'yurt': {
        const r = (w >> 1) - 1;
        wall(c, sx - r, gy - 13, r * 2, 13, 'felt', g, 3);
        for (let dy = 0; dy < 11; dy++) {
          const half = Math.round(r * Math.sqrt(1 - (dy / 11) * (dy / 11)));
          for (let x = -half; x < half; x++) px(c, sx + x, gy - 14 - dy, 1, 1, x >= 0 ? sh(roofColor('hide', g, x, dy, 3), 0.85) : roofColor('hide', g, x, dy, 3));
          if (o.snowy && dy > 7) px(c, sx - half, gy - 14 - dy, half * 2, 1, SNOW);
        }
        for (let k = -3; k <= 3; k++) line(c, sx, gy - 25, sx + k * Math.round(r / 3), gy - 14, 'rgba(90,60,40,0.35)');
        px(c, sx - 3, gy - 26, 6, 2, g.wood);
        px(c, sx - 3, gy - 11, 6, 11, '#c86a2a'); px(c, sx - 2, gy - 10, 4, 9, '#e08a3a'); px(c, sx - 1, gy - 8, 2, 2, '#f0c050');
        break;
      }
      case 'adobe': {
        wall(c, x0 + 2, gy - 22, w - 4, 22, 'mud', g, 9);
        for (let k = 0; k < 5; k++) { const vx = x0 + 3 + k * Math.round((w - 6) / 4); px(c, vx, gy - 19, 2, 2, '#5a3a22'); px(c, vx + 1, gy - 19, 1, 1, '#8a6a4a'); }
        px(c, x0 + 1, gy - 24, w - 2, 2, sh(g.mud, 0.85));
        door(c, sx - 3, gy - 12, 6, 12, g, true);
        windowAt(c, x0 + 6, gy - 15, o.lit, 4, 4, g);
        for (let y = gy - 30; y < gy - 2; y += 3) px(c, x0 + w - 7, y, 5, 1, g.wood);
        px(c, x0 + w - 7, gy - 30, 1, 28, g.wood); px(c, x0 + w - 3, gy - 30, 1, 28, g.wood);
        for (let i = 0; i < 4; i++) px(c, x0 + 4 + i * 2, gy - 9 + (i % 2), 1, 2, '#c8302a');
        if (o.snowy) px(c, x0 + 1, gy - 25, w - 2, 1, SNOW);
        break;
      }
    }
  }
  function house(c, sx, gy, w, style, g, o) {
    const x0 = sx - (w >> 1);
    switch (style) {
      case 'timber': {
        footing(c, x0 + 1, gy, w - 2);
        wall(c, x0 + 2, gy - 15, w - 4, 12, 'planks', g, 3);
        wall(c, x0, gy - 29, w, 14, 'wattle', g, 5);
        px(c, x0, gy - 16, w, 1, sh(g.beam, 0.8));
        door(c, sx - 3, gy - 13, 6, 10, g);
        windowAt(c, x0 + 5, gy - 12, o.lit, 5, 5, g); windowAt(c, x0 + w - 10, gy - 12, o.lit, 5, 5, g);
        windowAt(c, x0 + 6, gy - 26, o.lit, 5, 5, g); windowAt(c, x0 + w - 11, gy - 26, o.lit, 5, 5, g);
        px(c, x0 + 4, gy - 19, 9, 2, '#6a4a2e');
        for (let i = 0; i < 4; i++) px(c, x0 + 5 + i * 2, gy - 20, 1, 1, i % 2 ? '#e8506a' : '#f0d050');
        chimney(c, x0 + w - 9, gy - 47, 12);
        gable(c, sx, gy - 28, (w >> 1) + 4, 20, 'shingle', g, 13, o.snowy);
        break;
      }
      case 'log': {
        wall(c, x0 + 2, gy - 22, w - 4, 22, 'logs', g, 7);
        door(c, sx - 4, gy - 15, 8, 15, g);
        px(c, sx - 4, gy - 11, 8, 1, '#3a3a3a'); px(c, sx - 4, gy - 5, 8, 1, '#3a3a3a');
        windowAt(c, x0 + 7, gy - 16, o.lit, 4, 4, g); windowAt(c, x0 + w - 11, gy - 16, o.lit, 4, 4, g);
        for (const [ox, col] of [[x0 + 14, '#b84a3a'], [x0 + w - 15, '#3a6ab0']]) { disc(c, ox, gy - 9, 3, col); px(c, ox, gy - 9, 1, 1, '#d8d0c0'); px(c, ox - 3, gy - 9, 7, 1, sh(col, 0.7)); }
        gable(c, sx, gy - 21, (w >> 1) + 5, 18, 'turf', g, 17, o.snowy);
        line(c, sx - 1, gy - 39, sx - 6, gy - 46, '#6a4a2e', 2); line(c, sx, gy - 39, sx + 5, gy - 46, '#6a4a2e', 2);
        px(c, sx - 7, gy - 47, 2, 2, '#6a4a2e'); px(c, sx + 5, gy - 47, 2, 2, '#6a4a2e');
        break;
      }
      case 'stilt': {
        for (const ox of [2, 12, w - 14, w - 4]) px(c, x0 + ox, gy - 12, 2, 12, g.wood);
        px(c, x0, gy - 14, w, 2, sh(g.wood, 1.1)); px(c, x0, gy - 12, w, 1, sh(g.wood, 0.6));
        for (let x = x0; x < x0 + w; x += 4) px(c, x, gy - 19, 1, 5, g.wood);
        px(c, x0, gy - 19, w, 1, g.wood);
        wall(c, x0 + 5, gy - 32, w - 10, 18, 'reed', g, 13);
        door(c, sx - 3, gy - 26, 6, 12, g);
        windowAt(c, x0 + 9, gy - 27, o.lit, 4, 5, g); windowAt(c, x0 + w - 13, gy - 27, o.lit, 4, 5, g);
        gable(c, sx, gy - 31, (w >> 1) + 6, 20, 'palm', g, 19, o.snowy);
        line(c, sx, gy - 52, sx - 4, gy - 57, '#6a4a2e'); line(c, sx, gy - 52, sx + 4, gy - 57, '#6a4a2e');
        if (o.lit) { px(c, x0 + 3, gy - 22, 2, 3, '#ffd27a'); px(c, x0 + w - 5, gy - 22, 2, 3, '#ffd27a'); }
        break;
      }
      case 'yurt': {
        hut(c, sx - 6, gy, w - 10, 'yurt', g, o);
        const r = 7, ax = sx + (w >> 1) - 6;
        wall(c, ax - r, gy - 9, r * 2, 9, 'felt', g, 9);
        for (let dy = 0; dy < 7; dy++) { const half = Math.round(r * Math.sqrt(1 - (dy / 7) * (dy / 7))); px(c, ax - half, gy - 10 - dy, half * 2, 1, roofColor('hide', g, dy, dy, 4)); }
        px(c, ax + 6, gy - 34, 1, 24, g.wood); px(c, ax + 7, gy - 34, 5, 4, g.band); px(c, ax + 7, gy - 33, 5, 1, '#e8c860');
        break;
      }
      case 'adobe': {
        wall(c, x0 + 1, gy - 22, w - 2, 22, 'mud', g, 5);
        wall(c, x0 + 3, gy - 38, Math.round(w * 0.55), 16, 'mud', g, 8);
        for (let k = 0; k < 6; k++) px(c, x0 + 2 + k * Math.round((w - 4) / 5), gy - 19, 2, 2, '#5a3a22');
        for (let k = 0; k < 3; k++) px(c, x0 + 4 + k * 6, gy - 35, 2, 2, '#5a3a22');
        px(c, x0, gy - 24, w, 2, sh(g.mud, 0.85)); px(c, x0 + 2, gy - 40, Math.round(w * 0.55) + 2, 2, sh(g.mud, 0.85));
        door(c, x0 + 6, gy - 12, 6, 12, g, true); door(c, x0 + 8, gy - 32, 5, 9, g, true);
        windowAt(c, x0 + w - 10, gy - 15, o.lit, 4, 4, g); windowAt(c, x0 + 16, gy - 33, o.lit, 3, 4, g);
        for (let y = gy - 44; y < gy - 22; y += 3) px(c, x0 + w - 9, y, 5, 1, g.wood);
        px(c, x0 + w - 9, gy - 44, 1, 22, g.wood); px(c, x0 + w - 5, gy - 44, 1, 22, g.wood);
        for (let dy = 0; dy < 6; dy++) { const half = Math.round(5 * Math.sqrt(1 - (dy / 6) * (dy / 6))); px(c, x0 - 8 - half + 5, gy - 1 - dy, half * 2, 1, sh(g.mud, 0.95)); }
        px(c, x0 - 4, gy - 3, 2, 2, '#2a1a10');
        if (o.snowy) { px(c, x0, gy - 25, w, 1, SNOW); px(c, x0 + 2, gy - 41, Math.round(w * 0.55), 1, SNOW); }
        break;
      }
    }
  }

  // ---------- Fire, farm, workshops ----------
  function fireBase(c, sx, gy, hearth) {
    ellipse(c, sx, gy - 1, hearth ? 11 : 8, 2, '#3a2a24');
    const n = hearth ? 10 : 7, rx = hearth ? 11 : 8;
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i / (n - 1)) * Math.PI;
      const x = Math.round(sx + Math.cos(a) * rx), y = Math.round(gy - 1 + Math.sin(a) * 2);
      const col = H(i, 4) < 0.5 ? '#8a8680' : '#a09a92';
      px(c, x - 1, y - 1, 3, 2, col); px(c, x - 1, y - 1, 3, 1, sh(col, 1.2)); px(c, x + 1, y, 1, 1, sh(col, 0.7));
    }
    if (hearth) { for (const ox of [-12, 10]) { px(c, sx + ox, gy - 5, 3, 5, '#8a8680'); px(c, sx + ox, gy - 5, 3, 1, '#b0aaa2'); } line(c, sx - 9, gy - 18, sx, gy - 24, '#4a3a2e'); line(c, sx + 9, gy - 18, sx, gy - 24, '#4a3a2e'); px(c, sx, gy - 23, 1, 8, '#3a3a3a'); }
    line(c, sx - 6, gy - 2, sx + 5, gy - 5, '#5a3a22', 2); line(c, sx + 6, gy - 2, sx - 5, gy - 5, '#6a4426', 2);
    px(c, sx - 6, gy - 3, 2, 2, '#b08a5a'); px(c, sx + 5, gy - 3, 2, 2, '#b08a5a');
  }
  function field(c, sx, gy, w, crop) {
    const x0 = sx - (w >> 1);
    for (let i = 0; i < w; i++) { px(c, x0 + i, gy - 2, 1, 4, i % 4 < 2 ? '#5a3e26' : '#6e4e30'); px(c, x0 + i, gy - 2, 1, 1, i % 4 < 2 ? '#6e4e30' : '#7e5e3a'); }
    for (const ex of [x0 - 1, x0 + w]) { px(c, ex, gy - 8, 2, 8, '#6a4a2e'); px(c, ex, gy - 8, 2, 1, '#8a6a45'); }
    px(c, x0, gy - 6, w, 1, '#8a6a45'); px(c, x0, gy - 3, w, 1, 'rgba(110,80,50,0.8)');
    if (!crop || crop.stage === 0) return;
    for (let x = x0 + 2; x < x0 + w - 2; x += 4) {
      if (crop.stage === 1) { px(c, x, gy - 3, 1, 1, '#8ac050'); px(c, x + 1, gy - 4, 1, 1, '#6aa040'); continue; }
      if (crop.stage === 2) {
        const h = 2 + Math.round(crop.g * 8);
        px(c, x, gy - 2 - h, 1, h, '#4a8a32');
        for (let k = 2; k < h; k += 3) { px(c, x - 1, gy - 2 - k, 1, 1, '#6ab048'); px(c, x + 1, gy - 3 - k, 1, 1, '#6ab048'); }
        continue;
      }
      px(c, x, gy - 12, 1, 10, '#c8a848'); px(c, x + 1, gy - 9, 1, 7, '#b89838');
      px(c, x - 1, gy - 15, 2, 4, '#e8c860'); px(c, x, gy - 16, 1, 1, '#f8e080'); px(c, x + 2, gy - 12, 1, 3, '#d8b850');
    }
  }
  function pond(c, sx, gy, w, fish, t) {
    const x0 = sx - (w >> 1);
    for (let i = 0; i < w; i += 3) { px(c, x0 + i, gy - 2, 3, 3, H(i, 3) < 0.5 ? '#8a8680' : '#a09a92'); }
    px(c, x0 + 2, gy - 1, w - 4, 4, '#2e5a8e'); px(c, x0 + 2, gy - 1, w - 4, 1, '#6a9ad0');
    px(c, x0 + 4 + Math.round((Math.sin(t) * 0.5 + 0.5) * 4), gy - 1, 3, 1, '#a8d0f0');
    for (let i = 0; i < Math.min(5, Math.floor(fish)); i++) {
      const fx = x0 + 4 + Math.floor((Math.sin(t * 0.6 + i * 2.1) * 0.5 + 0.5) * (w - 10));
      px(c, fx, gy + 1, 3, 1, i % 2 ? '#e08a3a' : '#d8d8d8'); px(c, fx + (Math.cos(t * 0.6 + i * 2.1) > 0 ? -1 : 3), gy + 1, 1, 1, i % 2 ? '#c06a2a' : '#b8b8b8');
    }
    disc(c, x0 + w - 8, gy - 1, 2, '#3a8a3a'); px(c, x0 + w - 8, gy - 2, 1, 1, '#e8a0c0');
    for (let k = 0; k < 4; k++) px(c, x0 + 1 + k, gy - 8 + (k % 2) * 2, 1, 6 - (k % 2) * 2, '#5a8a3a');
    px(c, x0 - 2, gy - 12, 1, 12, '#6a4a2e'); px(c, x0 - 2, gy - 12, 7, 1, '#6a4a2e'); line(c, x0 + 4, gy - 11, x0 + 4, gy - 5, '#d8d0b0');
  }
  function furnace(c, sx, gy, active, t, kiln) {
    const base = kiln ? '#b0704a' : '#a86a48';
    for (let dy = 0; dy < 18; dy++) {
      const half = Math.round(10 * Math.sqrt(1 - (dy / 18) * (dy / 18)));
      for (let x = -half; x < half; x++) px(c, sx + x, gy - 1 - dy, 1, 1, dy % 5 === 0 ? sh(base, 0.82) : x > half * 0.3 ? sh(base, 0.85) : x < -half * 0.5 ? sh(base, 1.12) : base);
    }
    px(c, sx + 2, gy - 26, 4, 9, sh(base, 0.8)); px(c, sx + 1, gy - 27, 6, 2, sh(base, 0.65));
    const glow = active ? (Math.floor(t * 8) % 2 ? '#ffc040' : '#ff7a20') : '#2a1810';
    px(c, sx - 4, gy - 8, 7, 7, '#2a1810'); px(c, sx - 3, gy - 7, 5, 6, glow); if (active) px(c, sx - 2, gy - 5, 3, 3, '#fff0a0');
    if (!kiln) { px(c, sx + 10, gy - 5, 7, 4, '#6a4a2e'); px(c, sx + 10, gy - 6, 7, 1, '#8a6a45'); line(c, sx + 9, gy - 4, sx + 6, gy - 4, '#5a3a22'); }
    else { for (const [ox, col] of [[12, '#c07a48'], [16, '#a86038']]) { px(c, sx + ox, gy - 5, 3, 5, col); px(c, sx + ox, gy - 6, 3, 1, sh(col, 0.7)); } }
  }

  // ---------- Public buildings ----------
  function civic(c, type, sx, gy, w, g, o) {
    const x0 = sx - (w >> 1);
    const t = o.t || 0;
    const stoneG = Object.assign({}, g, { stone: '#a8a298' });
    switch (type) {
      case 'kiln': furnace(c, sx, gy, o.active, t, true); break;
      case 'smelter': furnace(c, sx, gy, o.active, t, false); break;
      case 'granary': {
        for (const ox of [2, 8, w - 10, w - 4]) { px(c, x0 + ox, gy - 6, 3, 6, '#8a8680'); px(c, x0 + ox - 1, gy - 7, 5, 1, '#a09a92'); }
        px(c, x0, gy - 8, w, 2, sh(g.wood, 0.8));
        wall(c, x0 + 1, gy - 24, w - 2, 16, 'planks', g, 4);
        door(c, sx - 2, gy - 19, 5, 8, g);
        for (let y = gy - 8; y < gy; y += 3) px(c, sx - 2, y, 5, 1, g.wood);
        gable(c, sx, gy - 23, (w >> 1) + 3, 12, 'thatch', g, 23, o.snowy);
        break;
      }
      case 'shrine': {
        px(c, sx - 9, gy - 4, 18, 4, '#8a8680'); px(c, sx - 9, gy - 4, 18, 1, '#a8a298'); px(c, sx - 7, gy - 6, 14, 2, '#a09a92');
        px(c, sx - 3, gy - 26, 6, 20, '#a8a298'); px(c, sx + 1, gy - 26, 2, 20, '#8a847c'); px(c, sx - 2, gy - 28, 4, 2, '#a8a298');
        for (const [dy, col] of [[-22, '#d8b040'], [-17, '#c8504a'], [-12, '#4a8ab0']]) { px(c, sx - 1, gy + dy, 2, 2, col); px(c, sx - 2, gy + dy + 1, 4, 1, col); }
        const fl = Math.floor(t * 8) % 2;
        for (const ox of [-8, 7]) { px(c, sx + ox, gy - 9, 2, 3, '#f0e8d0'); px(c, sx + ox, gy - 11 - fl, 2, 2, '#ffc040'); px(c, sx + ox, gy - 11 - fl, 1, 1, '#fff0a0'); }
        px(c, sx + 3, gy - 7, 3, 1, '#c83a3a'); px(c, sx - 6, gy - 7, 2, 1, '#e8c860');
        break;
      }
      case 'temple': {
        const marble = '#e4dccc', m2 = '#bcb4a4', m3 = '#9a9284';
        for (let s = 0; s < 3; s++) px(c, x0 + s * 2, gy - 2 - s * 2, w - s * 4, 2, s % 2 ? m2 : marble);
        const n = 6;
        for (let i = 0; i < n; i++) {
          const cx = x0 + 5 + Math.round(i * (w - 12) / (n - 1));
          px(c, cx, gy - 28, 4, 22, marble); px(c, cx + 2, gy - 28, 1, 22, m2); px(c, cx + 3, gy - 28, 1, 22, m3);
          px(c, cx - 1, gy - 29, 6, 2, m2); px(c, cx - 1, gy - 7, 6, 1, m2);
        }
        px(c, sx - 4, gy - 18, 8, 12, '#2a1c12'); px(c, sx - 3, gy - 15, 6, 1, '#d8b040');
        px(c, x0 + 2, gy - 33, w - 4, 4, m2); px(c, x0 + 2, gy - 33, w - 4, 1, marble);
        for (let r = 0; r < 10; r++) { const half = Math.round((r + 1) * ((w >> 1) - 2) / 10); px(c, sx - half, gy - 43 + r, half * 2, 1, r === 9 ? m3 : marble); }
        disc(c, sx, gy - 37, 2, '#d8b040');
        for (let i = 0; i < w - 8; i += 4) px(c, x0 + 4 + i, gy - 31, 2, 1, '#c0503a');
        if (o.snowy) px(c, sx - 6, gy - 43, 12, 1, SNOW);
        break;
      }
      case 'healer': {
        const r = (w >> 1) - 2;
        for (let dy = 0; dy < 20; dy++) {
          const half = Math.round(r * Math.sqrt(1 - (dy / 20) * (dy / 20)));
          for (let x = -half; x < half; x++) { const q = H(x * 5 + dy * 11, 3); px(c, sx + x, gy - 1 - dy, 1, 1, (q < 0.3 ? g.cover[1] : g.cover[0]) && (x > 0 ? sh(q < 0.3 ? g.cover[1] : g.cover[0], 0.85) : q < 0.3 ? g.cover[1] : g.cover[0])); }
        }
        px(c, sx - 3, gy - 12, 6, 12, '#1c120a'); px(c, sx - 3, gy - 12, 6, 1, sh(g.wood, 0.7));
        px(c, x0 - 6, gy - 16, 2, 16, g.wood); px(c, x0 - 6, gy - 16, 10, 2, g.wood);
        for (const [ox, col] of [[-5, '#6aa040'], [-2, '#a060b0'], [1, '#c8b040']]) { px(c, x0 + ox, gy - 14, 2, 5, col); px(c, x0 + ox, gy - 14, 2, 1, sh(col, 0.7)); }
        disc(c, sx + 7, gy - 20, 3, '#5aa040'); px(c, sx + 7, gy - 24, 1, 2, '#3a7a2a');
        px(c, sx + 9, gy - 4, 4, 4, '#b06a40'); px(c, sx + 10, gy - 6, 2, 2, '#6aa040');
        break;
      }
      case 'well': {
        for (let i = 0; i < 16; i += 3) { px(c, sx - 8 + i, gy - 9, 3, 9, H(i, 2) < 0.5 ? '#8a8680' : '#a09a92'); px(c, sx - 8 + i, gy - 9, 3, 1, '#b8b2aa'); px(c, sx - 6 + i, gy - 9, 1, 9, '#6a6660'); }
        px(c, sx - 7, gy - 10, 14, 1, '#3a5a80');
        px(c, sx - 9, gy - 22, 2, 13, g.wood); px(c, sx + 7, gy - 22, 2, 13, g.wood);
        for (let r = 0; r < 5; r++) px(c, sx - 11 + r, gy - 26 + r, 22 - r * 2, 1, r === 4 ? sh(g.wood, 0.7) : (g.shingle || '#7a4a32'));
        px(c, sx - 7, gy - 19, 14, 2, '#6a4a2e'); px(c, sx - 7, gy - 19, 1, 2, '#3a3a3a');
        line(c, sx, gy - 17, sx, gy - 12, '#c8b890'); px(c, sx - 2, gy - 12, 4, 3, '#6a4a2e'); px(c, sx - 2, gy - 12, 4, 1, '#8a6a45');
        break;
      }
      case 'tower': {
        for (const ox of [-7, 5]) { px(c, sx + ox, gy - 46, 3, 46, g.wood); px(c, sx + ox, gy - 46, 1, 46, sh(g.wood, 1.2)); }
        for (let y = gy - 6; y > gy - 42; y -= 7) { line(c, sx - 6, y, sx + 6, y - 6, sh(g.wood, 0.8)); line(c, sx + 6, y, sx - 6, y - 6, sh(g.wood, 0.8)); }
        for (let y = gy - 3; y > gy - 44; y -= 4) px(c, sx - 2, y, 5, 1, sh(g.wood, 1.1));
        px(c, sx - 11, gy - 48, 23, 3, g.wood); px(c, sx - 11, gy - 48, 23, 1, sh(g.wood, 1.25));
        for (let x = -11; x <= 11; x += 4) px(c, sx + x, gy - 54, 1, 6, g.wood);
        px(c, sx - 11, gy - 54, 23, 1, g.wood);
        for (let r = 0; r < 8; r++) px(c, sx - 2 - r, gy - 63 + r, 5 + r * 2, 1, r % 2 ? (g.thatch) : sh(g.thatch, 0.85));
        px(c, sx + 9, gy - 60, 1, 5, '#5a3a22');
        P.flames(c, sx + 9, gy - 61, 0.25, t, 3);
        break;
      }
      case 'wall': {
        for (let i = 0; i < w; i++) {
          const h = 22 + (i % 3 === 1 ? 3 : 0);
          const col = i % 3 === 0 ? sh(g.wood, 1.15) : i % 3 === 1 ? g.wood : sh(g.wood, 0.75);
          px(c, x0 + i, gy - h, 1, h, col);
          if (i % 3 === 1) { px(c, x0 + i, gy - h - 2, 1, 2, sh(g.wood, 0.6)); }
        }
        px(c, x0 - 1, gy - 15, w + 2, 2, '#5a3a22'); px(c, x0 - 1, gy - 6, w + 2, 2, '#5a3a22');
        if (o.snowy) for (let i = 1; i < w; i += 3) px(c, x0 + i, gy - 27, 1, 2, SNOW);
        break;
      }
      case 'hives': {
        px(c, x0, gy - 6, w, 2, g.wood); px(c, x0 + 1, gy - 4, 2, 4, sh(g.wood, 0.7)); px(c, x0 + w - 3, gy - 4, 2, 4, sh(g.wood, 0.7));
        for (let i = 0; i < 3; i++) {
          const hx = x0 + 3 + i * 6;
          for (let dy = 0; dy < 9; dy++) { const half = Math.round(3 * Math.sqrt(1 - (dy / 9) * (dy / 9)) + 0.4); px(c, hx - half + 1, gy - 7 - dy, half * 2, 1, dy % 3 === 0 ? '#b8902a' : '#d8b048'); }
          px(c, hx, gy - 9, 2, 2, '#3a2a10');
        }
        break;
      }
      case 'pen': {
        for (let x = x0; x <= x0 + w; x += 6) { px(c, x, gy - 11, 2, 11, g.wood); px(c, x, gy - 11, 2, 1, sh(g.wood, 1.25)); }
        px(c, x0, gy - 9, w + 2, 2, sh(g.wood, 1.1)); px(c, x0, gy - 4, w + 2, 2, sh(g.wood, 1.1));
        px(c, x0 + w - 10, gy - 5, 7, 4, '#c8a848'); px(c, x0 + w - 10, gy - 5, 7, 1, '#e8c860');
        px(c, x0 + 4, gy - 3, 6, 3, '#6a4a2e'); px(c, x0 + 5, gy - 3, 4, 1, '#4a7ab0');
        break;
      }
      case 'dock': {
        for (let x = 0; x < w; x++) { px(c, x0 + x, gy - 2, 1, 2, x % 4 === 3 ? sh(g.wood, 0.6) : g.wood); px(c, x0 + x, gy - 2, 1, 1, sh(g.wood, 1.2)); }
        for (let x = x0 + 2; x < x0 + w; x += 7) px(c, x, gy, 2, 14, sh(g.wood, 0.7));
        px(c, x0 + w - 2, gy - 9, 2, 7, sh(g.wood, 0.7)); line(c, x0 + w - 1, gy - 8, x0 + w + 6, gy, '#c8b890');
        px(c, x0 + 3, gy - 6, 6, 4, '#8a6a45'); px(c, x0 + 4, gy - 7, 4, 1, '#a8865a');
        break;
      }
      case 'loom': {
        px(c, x0 + 2, gy - 22, 2, 22, g.wood); px(c, x0 + w - 4, gy - 22, 2, 22, g.wood);
        px(c, x0 + 1, gy - 23, w - 2, 2, sh(g.wood, 1.1)); px(c, x0 + 2, gy - 6, w - 4, 2, g.wood);
        const cols = ['#b84a3a', '#d8b040', '#3a7ab0', '#e8e0d0', '#5a8a3a'];
        for (let x = x0 + 4; x < x0 + w - 4; x++) for (let y = gy - 20; y < gy - 7; y++) px(c, x, y, 1, 1, (y + Math.floor((x - x0) / 2)) % 6 < 3 ? cols[(x - x0) % 5] : sh(cols[(x - x0 + 2) % 5], 0.85));
        px(c, x0 + 3, gy - 12, w - 6, 1, sh(g.wood, 0.8));
        break;
      }
      case 'market': {
        for (const [ox, a1, a2] of [[1, '#c83a3a', '#f0e8d8'], [w - 20, '#3a6ab0', '#f0e8d8']]) {
          const s0 = x0 + ox;
          px(c, s0, gy - 20, 2, 20, g.wood); px(c, s0 + 17, gy - 20, 2, 20, g.wood);
          for (let i = 0; i < 21; i++) { px(c, s0 - 1 + i, gy - 24, 1, 4, Math.floor(i / 3) % 2 ? a1 : a2); px(c, s0 - 1 + i, gy - 20 + (i % 3 === 1 ? 1 : 0), 1, 1, Math.floor(i / 3) % 2 ? sh(a1, 0.7) : sh(a2, 0.8)); }
          px(c, s0, gy - 9, 19, 2, sh(g.wood, 1.1)); px(c, s0 + 1, gy - 7, 17, 7, sh(g.wood, 0.75));
          for (let i = 0; i < 5; i++) { const col = ['#d83a3a', '#e8c860', '#6aa040', '#c07a48', '#a060b0'][(i + ox) % 5]; disc(c, s0 + 3 + i * 3, gy - 11, 1, col); }
        }
        px(c, sx - 2, gy - 6, 5, 6, '#a88a50'); px(c, sx - 2, gy - 7, 5, 1, '#c8a870');
        break;
      }
      case 'smithy': {
        px(c, x0 + 2, gy - 24, 2, 24, g.wood); px(c, x0 + w - 4, gy - 24, 2, 24, g.wood);
        for (let i = -2; i < w + 2; i++) px(c, x0 + i, gy - 26 + Math.floor((i + 2) / 6), 1, 3, roofColor(g.shingle ? 'shingle' : 'thatch', g, i, Math.floor((i + 2) / 6), 3));
        for (let i = 0; i < 12; i += 3) px(c, x0 + 5 + i, gy - 9, 3, 9, H(i, 9) < 0.5 ? '#8a8680' : '#a09a92');
        const glow = o.active ? (Math.floor(t * 8) % 2 ? '#ffc040' : '#ff6020') : '#3a2418';
        px(c, x0 + 7, gy - 11, 8, 2, glow); if (o.active) px(c, x0 + 9, gy - 12, 4, 1, '#fff0a0');
        px(c, x0 + 8, gy - 34, 5, 24, '#8a847c'); px(c, x0 + 8, gy - 34, 1, 24, '#a8a298'); px(c, x0 + 7, gy - 35, 7, 2, '#6e6a64');
        px(c, x0 + w - 13, gy - 6, 8, 2, '#4a4a52'); px(c, x0 + w - 11, gy - 4, 4, 4, '#3a3a40'); px(c, x0 + w - 13, gy - 6, 8, 1, '#6a6a72');
        line(c, x0 + w - 6, gy - 9, x0 + w - 3, gy - 13, '#6a4a2e'); px(c, x0 + w - 4, gy - 14, 3, 2, '#5a5a62');
        break;
      }
      case 'school': {
        footing(c, x0 + 1, gy, w - 2);
        wall(c, x0 + 2, gy - 22, w - 4, 19, g.wall === 'mud' || g.wall === 'felt' ? 'planks' : g.wall, g, 31);
        for (const ox of [5, 12, w - 17, w - 10]) windowAt(c, x0 + ox, gy - 17, o.lit, 4, 5, g);
        door(c, sx - 3, gy - 14, 6, 11, g);
        gable(c, sx, gy - 21, (w >> 1) + 4, 13, g.roof === 'flat' || g.roof === 'hide' ? 'shingle' : g.roof, Object.assign({ shingle: '#7a4a32' }, g), 31, o.snowy);
        px(c, sx - 3, gy - 40, 6, 6, g.wood); px(c, sx - 2, gy - 39, 4, 4, '#2a1c12'); px(c, sx - 1, gy - 38, 2, 3, '#d8b040');
        for (let r = 0; r < 3; r++) px(c, sx - 4 + r, gy - 43 + r, 8 - r * 2, 1, sh(g.wood, 0.8));
        px(c, x0 - 8, gy - 13, 8, 6, '#2e3e2e'); px(c, x0 - 7, gy - 12, 6, 4, '#3e5a3e'); px(c, x0 - 6, gy - 11, 3, 1, '#e8e8e0'); px(c, x0 - 5, gy - 7, 1, 7, g.wood);
        break;
      }
      case 'library': {
        wall(c, x0 + 1, gy - 26, w - 2, 26, 'stone', Object.assign({}, g, { stone: '#bcb4a4' }), 41);
        px(c, x0 - 1, gy - 29, w + 2, 3, '#9a9284'); px(c, x0 - 1, gy - 29, w + 2, 1, '#d8d0c0');
        px(c, x0 + 3, gy - 33, w - 6, 4, '#bcb4a4'); px(c, x0 + 3, gy - 33, w - 6, 1, '#d8d0c0');
        for (const ox of [4, 11, w - 15, w - 8]) {
          px(c, x0 + ox, gy - 22, 4, 14, '#2a2218');
          for (let y = gy - 21, k = 0; y < gy - 9; y += 3, k++) for (let i = 0; i < 4; i++) px(c, x0 + ox + i, y, 1, 2, ['#a84a30', '#3a6aa0', '#6a8a3a', '#c8a040'][(i + k) % 4]);
          px(c, x0 + ox - 1, gy - 23, 6, 1, '#d8d0c0');
        }
        door(c, sx - 4, gy - 16, 8, 16, g, true);
        px(c, sx - 6, gy - 3, 12, 3, '#a8a298');
        if (o.snowy) px(c, x0 + 3, gy - 34, w - 6, 1, SNOW);
        break;
      }
      case 'mineshaft': {
        // Timber headframe with a pulley over the shaft, a spoil heap and a cart
        px(c, sx - 5, gy - 2, 10, 2, '#1a120c');
        line(c, sx - 8, gy, sx - 1, gy - 30, g.wood, 2); line(c, sx + 8, gy, sx + 1, gy - 30, g.wood, 2);
        px(c, sx - 6, gy - 14, 12, 2, sh(g.wood, 0.85)); px(c, sx - 3, gy - 31, 6, 2, sh(g.wood, 0.8));
        disc(c, sx, gy - 29, 2, '#5a5a62'); px(c, sx, gy - 27, 1, 24, '#c8b890');
        px(c, sx - 2, gy - 5 - ((t * 6) | 0) % 6, 4, 3, '#6a4a2e');
        for (let i = 0; i < 10; i++) { const h = Math.round(6 * Math.sqrt(1 - ((i - 5) / 5.5) ** 2)); px(c, x0 + w + 2 + i, gy - h, 1, h, i % 3 ? '#7a746c' : '#8e887e'); }
        px(c, x0 - 8, gy - 5, 7, 3, '#5a3a22'); px(c, x0 - 8, gy - 6, 7, 1, '#7a5a3a'); disc(c, x0 - 7, gy - 1, 1, '#3a3a3a'); disc(c, x0 - 3, gy - 1, 1, '#3a3a3a');
        px(c, x0 - 7, gy - 7, 2, 1, '#9a9a9a'); px(c, x0 - 4, gy - 7, 2, 1, '#3aa088');
        break;
      }
      case 'alehouse': {
        footing(c, x0 + 1, gy, w - 2);
        wall(c, x0 + 2, gy - 18, w - 4, 16, g.wall === 'mud' || g.wall === 'felt' ? 'planks' : g.wall, g, 17);
        windowAt(c, x0 + 5, gy - 13, o.lit, 4, 4, g);
        door(c, sx + 1, gy - 12, 5, 10, g);
        gable(c, sx, gy - 17, (w >> 1) + 3, 11, g.roof === 'flat' || g.roof === 'hide' ? 'thatch' : g.roof, g, 17, o.snowy);
        // Sign and barrels
        px(c, x0 - 2, gy - 22, 1, 10, '#5a3a22'); px(c, x0 - 2, gy - 22, 7, 1, '#5a3a22');
        px(c, x0 + 1, gy - 21, 5, 4, '#c8902a'); px(c, x0 + 2, gy - 20, 3, 2, '#f4f0e0');
        for (const ox of [w - 2, w + 3]) { px(c, x0 + ox, gy - 6, 5, 6, '#7a5230'); px(c, x0 + ox, gy - 5, 5, 1, '#4a4a52'); px(c, x0 + ox, gy - 2, 5, 1, '#4a4a52'); }
        break;
      }
      case 'smokehouse': {
        // Small timber shed with racks of fish and meat and smoke seeping from the eaves
        wall(c, x0 + 1, gy - 16, w - 2, 16, 'planks', g, 21);
        gable(c, sx, gy - 15, (w >> 1) + 2, 8, g.roof === 'flat' || g.roof === 'hide' ? 'thatch' : g.roof, g, 21, o.snowy);
        door(c, sx - 2, gy - 10, 4, 10, g);
        for (let i = 0; i < 3; i++) { px(c, x0 - 4 + i * 2, gy - 12, 1, 6, '#a8483a'); px(c, x0 + w + 1 + i * 2, gy - 11, 1, 5, '#c8b090'); }
        px(c, x0 - 5, gy - 13, 7, 1, sh(g.wood, 0.8)); px(c, x0 + w, gy - 12, 7, 1, sh(g.wood, 0.8));
        break;
      }
      case 'oven': {
        // A domed clay bread oven with a glowing mouth
        for (let dy = 0; dy < 14; dy++) { const half = Math.round(9 * Math.sqrt(1 - (dy / 14) * (dy / 14))); px(c, sx - half, gy - 1 - dy, half * 2, 1, dy % 4 === 0 ? '#a8603a' : '#c07a48'); }
        px(c, sx - 3, gy - 7, 6, 6, '#2a1810'); px(c, sx - 2, gy - 6, 4, 4, Math.floor(t * 6) % 2 ? '#ff9a40' : '#ffc060');
        px(c, sx + 4, gy - 16, 3, 4, '#8a5030');
        px(c, x0 + w + 1, gy - 5, 6, 2, '#d8b080'); px(c, x0 + w + 2, gy - 7, 4, 2, '#e8c890');
        break;
      }
      case 'herbgarden': {
        // Neat raised beds of herbs and flowers inside a little fence
        for (let x = x0; x < x0 + w; x += 4) px(c, x, gy - 5, 1, 5, g.wood);
        px(c, x0, gy - 4, w, 1, g.wood);
        const cols = ['#5a9a3a', '#7ab04a', '#a060b0', '#e8c860', '#4a8a3a', '#d86a8a'];
        for (let i = 2; i < w - 2; i++) { const h = 2 + (i * 7) % 4; px(c, x0 + i, gy - h - 1, 1, h, cols[(i >> 1) % cols.length]); }
        px(c, x0 + 2, gy - 1, w - 4, 1, '#5e4430');
        break;
      }
      case 'stonecircle': {
        for (const [ox, h] of [[-17, 13], [-9, 17], [-1, 11], [7, 16], [15, 12]]) { px(c, sx + ox, gy - h, 5, h, '#9a968e'); px(c, sx + ox, gy - h, 5, 1, '#b8b4ac'); px(c, sx + ox + 4, gy - h, 1, h, '#7a766e'); }
        px(c, sx - 17, gy - 18, 13, 2, '#8a867e');
        disc(c, sx + 1, gy - 2, 2, '#6a5a48');
        break;
      }
      case 'archery': {
        // Straw targets on stands
        for (const ox of [-5, 7]) {
          line(c, sx + ox - 3, gy, sx + ox, gy - 9, '#6a4a2e'); line(c, sx + ox + 3, gy, sx + ox, gy - 9, '#6a4a2e');
          disc(c, sx + ox, gy - 12, 4, '#d8c070'); disc(c, sx + ox, gy - 12, 2, '#c83a3a'); px(c, sx + ox, gy - 12, 1, 1, '#e8e0d0');
        }
        line(c, sx - 4, gy - 13, sx - 1, gy - 11, '#7a5230');
        break;
      }
      case 'stall': {
        // A market stall with a striped awning and goods on the counter
        const a1 = ['#c83a3a', '#3a6ab0', '#3a8a4a', '#c89a2a'][(o.seed || 0) % 4];
        px(c, x0 + 1, gy - 17, 2, 17, g.wood); px(c, x0 + w - 3, gy - 17, 2, 17, g.wood);
        for (let i = 0; i < w + 2; i++) px(c, x0 - 1 + i, gy - 20, 1, 3, Math.floor(i / 3) % 2 ? a1 : '#f0e8d8');
        px(c, x0, gy - 8, w, 2, sh(g.wood, 1.1)); px(c, x0 + 1, gy - 6, w - 2, 6, sh(g.wood, 0.75));
        for (let i = 0; i < 4; i++) disc(c, x0 + 3 + i * 4, gy - 10, 1, ['#d83a3a', '#e8c860', '#c07a48', '#6aa040'][(i + (o.seed || 0)) % 4]);
        break;
      }
      case 'statue': {
        px(c, sx - 7, gy - 8, 14, 8, '#a8a298'); px(c, sx - 7, gy - 8, 14, 1, '#d0cac0'); px(c, sx + 4, gy - 8, 3, 8, '#8a847c');
        px(c, sx - 8, gy - 2, 16, 2, '#8a847c');
        const br = '#5a8a70', b2 = '#46705c', b3 = '#7aa890';
        px(c, sx - 3, gy - 16, 2, 8, b2); px(c, sx + 1, gy - 16, 2, 8, br);
        px(c, sx - 3, gy - 25, 6, 9, br); px(c, sx - 3, gy - 25, 2, 9, b3);
        px(c, sx - 2, gy - 31, 5, 6, br); px(c, sx - 2, gy - 31, 2, 6, b3); px(c, sx - 2, gy - 32, 5, 1, b2);
        px(c, sx + 3, gy - 30, 2, 8, b2); px(c, sx + 4, gy - 36, 1, 7, '#8a6a45'); px(c, sx + 3, gy - 37, 3, 2, b3);
        px(c, sx - 5, gy - 24, 2, 6, b2);
        break;
      }
    }
  }

  // Draw a whole building into a box (BOX_H tall, w+24 wide, ground at BOX_H-1).
  // o: {snowy, lit, dmg, burnt, crop, fish, active, t}
  function building(c, type, style, w, o) {
    const g = GFX[style] || GFX.timber;
    const sx = (w + 24) >> 1, gy = BOX_H - 1;
    if (type === 'shelter') leanTo(c, sx, gy, w, style, g, o);
    else if (type === 'hut') hut(c, sx, gy, w, style, g, o);
    else if (type === 'house') house(c, sx, gy, w, style, g, o);
    else if (type === 'campfire' || type === 'hearth') fireBase(c, sx, gy, type === 'hearth');
    else if (type === 'field') field(c, sx, gy, w, o.crop);
    else if (type === 'fishpond') pond(c, sx, gy, w, o.fish || 0, o.t || 0);
    else if (!(P.ageBuilding && P.ageBuilding(c, type, sx, gy, w, g, o))) civic(c, type, sx, gy, w, g, o);
    if (o.dmg > 0.3) {
      c.save();
      c.globalCompositeOperation = 'source-atop';
      const n = Math.round(o.dmg * 40 * (o.hgt || 36) / 36);
      for (let i = 0; i < n; i++) {
        const x = Math.floor(sx - w / 2 + H(i * 3 + 1, 77) * w);
        const y = Math.floor(gy - 3 - H(i * 3 + 2, 77) * (o.hgt || 36));
        px(c, x, y, 1 + (i % 3 === 0 ? 1 : 0), 1 + (i % 4 === 0 ? 1 : 0), i % 2 ? 'rgba(25,16,10,0.9)' : 'rgba(90,80,70,0.7)');
      }
      c.restore();
    }
    if (o.burnt > 0.05) {
      c.save();
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = `rgba(22,14,10,${Math.min(0.82, 0.2 + o.burnt * 0.7).toFixed(2)})`;
      c.fillRect(0, 0, w + 24, BOX_H);
      for (let i = 0; i < Math.round(10 + o.burnt * 40); i++) px(c, Math.floor(sx - w / 2 + H(i, 91) * w), Math.floor(gy - 4 - H(i, 92) * 34), 2 + (i % 2), 1 + (i % 3 === 0 ? 1 : 0), i % 5 === 0 ? '#3a2010' : '#0e0806');
      c.restore();
    }
  }
  // Where smoke leaves a building (relative to its ground centre), or null
  P.chimney = function (type, style, w) {
    if (type === 'house' && style === 'timber') return { dx: (w >> 1) - 7, dy: -48 };
    if (type === 'house' && style === 'log') return { dx: 0, dy: -40 };
    if (type === 'hut' && style === 'log') return { dx: 0, dy: -34 };
    if (type === 'hut' && (style === 'timber' || style === 'stilt')) return { dx: 0, dy: style === 'stilt' ? -42 : -37 };
    if ((type === 'hut' || type === 'house') && style === 'yurt') return { dx: type === 'house' ? -6 : 0, dy: -27 };
    if (type === 'smithy') return { dx: -(w >> 1) + 10, dy: -36 };
    return null;
  };
  Object.assign(P, { building, wallTex: wall, gable, windowAt, door });
})(window.EVO);
