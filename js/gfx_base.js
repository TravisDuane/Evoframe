'use strict';
// Hi-res sprite toolkit (2 screen pixels per world unit) plus plants, rocks and fire.
// Everything draws in screen pixels at a ground point (sx, gy).
(function (E) {
  const P = (E.spr = E.spr || {});
  const px = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  const H = (n, s) => E.hash(n | 0, s | 0);
  const sh = (col, k) => E.shade(col, k);
  function disc(c, cx, cy, r, col) {
    c.fillStyle = col;
    for (let dy = -r; dy <= r; dy++) {
      const hw = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)));
      c.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1);
    }
  }
  function ellipse(c, cx, cy, rx, ry, col) {
    c.fillStyle = col;
    for (let dy = -ry; dy <= ry; dy++) {
      const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
      c.fillRect(cx - hw, cy + dy, hw * 2 + 1, 1);
    }
  }
  function line(c, x0, y0, x1, y1, col, w) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    c.fillStyle = col;
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let i = 0; i < 400; i++) {
      c.fillRect(x0, y0, w || 1, w || 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  // Soft contact shadow on the ground
  function shadow(c, cx, gy, rx, a) {
    c.fillStyle = `rgba(0,0,0,${a || 0.22})`;
    c.fillRect(cx - rx + 1, gy, rx * 2 - 2, 1);
    c.fillStyle = `rgba(0,0,0,${(a || 0.22) * 0.55})`;
    c.fillRect(cx - rx, gy - 1, rx * 2, 1);
    c.fillRect(cx - rx + 2, gy + 1, rx * 2 - 4, 1);
  }
  const SNOW = '#f2f6fb', SNOW2 = '#d4e0ee';

  // Leafy canopy built from shaded blobs with leaf speckle
  function canopy(c, cx, cy, r, base, seed, snowy, flat) {
    const dark = sh(base, 0.62), mid = base, light = sh(base, 1.2), hi = sh(base, 1.4);
    const yk = flat ? 0.6 : 1;
    const blobs = [[0, 0, 1], [-0.72, 0.28, 0.72], [0.72, 0.32, 0.7], [-0.36, -0.58 * yk, 0.66], [0.4, -0.5 * yk, 0.6], [0, 0.55, 0.6]];
    for (const [ox, oy, k] of blobs) ellipse(c, Math.round(cx + ox * r), Math.round(cy + oy * r + 1), Math.round(r * k), Math.round(r * k * yk), dark);
    for (const [ox, oy, k] of blobs) ellipse(c, Math.round(cx + ox * r - 1), Math.round(cy + oy * r), Math.round(r * k * 0.86), Math.round(r * k * 0.86 * yk), mid);
    for (const [ox, oy, k] of blobs) ellipse(c, Math.round(cx + ox * r - r * k * 0.3), Math.round(cy + oy * r - r * k * 0.3 * yk), Math.max(1, Math.round(r * k * 0.42)), Math.max(1, Math.round(r * k * 0.42 * yk)), light);
    const n = Math.round(r * r * 0.9);
    for (let i = 0; i < n; i++) {
      const a = H(i, seed) * 6.283, d = Math.sqrt(H(i, seed + 1)) * r * 1.15;
      const x = Math.round(cx + Math.cos(a) * d * 1.25), y = Math.round(cy + Math.sin(a) * d * yk);
      const q = H(i, seed + 2);
      px(c, x, y, 1, 1, q < 0.4 ? dark : q < 0.8 ? light : hi);
    }
    if (snowy) {
      for (const [ox, oy, k] of blobs) {
        if (oy > 0.3) continue;
        const bx = Math.round(cx + ox * r - 1), top = Math.round(cy + oy * r - r * k * 0.86 * yk);
        const hw = Math.round(r * k * 0.6);
        px(c, bx - hw, top + 1, hw * 2, 1, SNOW2);
        px(c, bx - hw + 1, top, hw * 2 - 2, 1, SNOW);
      }
    }
  }
  function trunk(c, x, by, w, h, col) {
    const lit = sh(col, 1.25), dk = sh(col, 0.7);
    px(c, x - (w >> 1), by - h, w, h, col);
    px(c, x - (w >> 1), by - h, 1, h, lit);
    px(c, x + (w >> 1) - 1, by - h, 1, h, dk);
    for (let y = by - h + 2; y < by; y += 3) px(c, x - (w >> 1) + 1 + (y % 2), y, 1, 1, dk);
    px(c, x - (w >> 1) - 1, by - 2, w + 2, 2, col);
    px(c, x - (w >> 1) - 2, by - 1, 1, 1, dk); px(c, x + (w >> 1) + 1, by - 1, 1, 1, dk);
  }

  // ---------- Trees: drawn into a 48x68 box, base at (24, 67) ----------
  const LEAF = {
    oak: ['#5fa845', '#3f8a35', '#c8782a', null], birch: ['#8ac850', '#6aaa40', '#e0c040', null],
    pine: ['#2f6f3e', '#2a643a', '#2a5e38', '#2a5a3a'], spruce: ['#245a44', '#22543f', '#21503c', '#204c3a'],
    palm: ['#4a9a3a', '#3f8a35', '#5a8a30', '#4a8a35'], acacia: ['#7a9a3a', '#6a8a35', '#9a8a3a', '#7a7a3a'],
    cactus: ['#4f8a4a', '#4a8245', '#4a8245', '#4a7a45'],
  };
  P.TREE_W = 48; P.TREE_H = 68;
  function tree(c, kind, v, si, stage, snowy, sway) {
    const bx = 24, by = 67;
    const seed = Math.round(v * 1000) + kind.length * 7;
    if (stage === 0) {
      ellipse(c, bx, by - 3, 5, 2, '#6a4a2e');
      ellipse(c, bx, by - 4, 4, 1, '#b08a5a');
      px(c, bx - 2, by - 4, 4, 1, '#8a6a42'); px(c, bx - 1, by - 4, 1, 1, '#6a4a2e');
      px(c, bx - 5, by - 2, 10, 2, '#5a3a22');
      return;
    }
    const sc = stage === 1 ? 0.45 : 1;
    const lc = (LEAF[kind] || LEAF.oak)[si];
    const sw = sway || 0;
    switch (kind) {
      case 'pine':
      case 'spruce': {
        const th = Math.max(2, Math.round(6 * sc));
        trunk(c, bx, by, 4, th + 2, '#5a3a22');
        const total = Math.round((28 + v * 18) * sc);
        const layers = Math.max(2, Math.round((v > 0.5 ? 5 : 4) * (sc < 1 ? 0.7 : 1)));
        const lh = total / layers;
        const dark = sh(lc, 0.65), light = sh(lc, 1.22);
        for (let L = 0; L < layers; L++) {
          const baseW = ((layers - L) * 3.2 + 4) * sc;
          const y0 = by - th - Math.round(L * lh * 0.78);
          const off = Math.round(sw * (L / layers));
          for (let r = 0; r < lh * 1.15; r++) {
            const q = r / (lh * 1.15);
            const half = Math.max(0, Math.round(baseW * (1 - q) + (r < 2 ? 1 : 0)));
            const yy = Math.round(y0 - r);
            px(c, bx - half + off, yy, half + 1, 1, lc);
            px(c, bx + 1 + off, yy, half, 1, dark);
            if (r === 0) { px(c, bx - half - 1 + off, yy, 1, 1, dark); px(c, bx + half + 1 + off, yy + 1, 1, 1, dark); }
            if (H(r * 13 + L, seed) < 0.35) px(c, bx - Math.round(half * 0.6) + off, yy, 1, 1, light);
          }
          if (snowy) { px(c, bx - Math.round(baseW * 0.8) + off, y0 - 1, Math.round(baseW * 1.6), 1, SNOW); px(c, bx - Math.round(baseW * 0.5) + off, y0 - 2, Math.round(baseW), 1, SNOW); }
        }
        if (snowy) px(c, bx - 1 + Math.round(sw), by - th - Math.round(total * 0.8) - 3, 3, 2, SNOW);
        break;
      }
      case 'palm': {
        const h = Math.round((30 + v * 12) * sc);
        const lean = v < 0.5 ? -1 : 1;
        let tx = bx, ty = by - h;
        for (let i = 0; i < h; i++) {
          const x = bx + Math.round(lean * (i * i) / (h * h) * 8 + (i / h) * sw);
          const ring = i % 4 === 0;
          px(c, x - 1, by - i, 3, 1, ring ? '#6a4a28' : '#9a7a4a');
          px(c, x - 1, by - i, 1, 1, ring ? '#5a3a20' : '#b8945a');
          tx = x; ty = by - i;
        }
        const len = Math.round(15 * sc);
        const dark = sh(lc, 0.7), light = sh(lc, 1.2);
        for (const a of [-2.9, -2.4, -1.85, -1.3, -0.75, -0.25]) {
          let lx = tx, ly = ty;
          for (let k = 1; k <= len; k++) {
            const fx = tx + Math.round(Math.cos(a) * k + sw * 0.3);
            const fy = ty + Math.round(Math.sin(a) * k * 0.55 + k * k * 0.035);
            px(c, fx, fy, 1, 1, k > len - 3 ? dark : lc);
            if (k % 2 === 0 && k > 2) { px(c, fx, fy + 1, 1, 1, dark); if (k < len - 2) px(c, fx, fy - 1, 1, 1, light); }
            lx = fx; ly = fy;
          }
        }
        disc(c, tx - 1, ty + 2, 1, '#5a4020'); disc(c, tx + 2, ty + 2, 1, '#6a4a24'); px(c, tx, ty + 3, 1, 1, '#7a5a30');
        break;
      }
      case 'acacia': {
        const th = Math.round((16 + v * 6) * sc);
        trunk(c, bx, by, 3, th, '#5a3a22');
        line(c, bx, by - th, bx - 6 * sc, by - th - 5 * sc, '#5a3a22', 2);
        line(c, bx, by - th, bx + 7 * sc, by - th - 4 * sc, '#5a3a22', 2);
        const cw = Math.round((32 + v * 8) * sc);
        const cy = by - th - Math.round(6 * sc);
        const dark = sh(lc, 0.65), light = sh(lc, 1.2);
        for (let r = 0; r < 6 * sc; r++) {
          const half = Math.round(cw / 2 * (r < 1 ? 0.75 : r > 4 * sc ? 0.85 : 1));
          for (let x = -half; x <= half; x++) {
            const q = H(x * 7 + r, seed);
            px(c, bx + x + Math.round(sw * 0.5), cy - r, 1, 1, r === 0 ? dark : q < 0.2 ? dark : q > 0.82 ? light : lc);
          }
        }
        if (snowy) px(c, bx - (cw >> 1) + 2, cy - Math.round(6 * sc), cw - 4, 1, SNOW);
        break;
      }
      case 'cactus': {
        const h = Math.round((20 + v * 12) * sc);
        const dark = sh(lc, 0.7), light = sh(lc, 1.25);
        px(c, bx - 3, by - h + 1, 6, h - 1, lc); px(c, bx - 2, by - h, 4, 1, lc);
        px(c, bx - 3, by - h + 1, 1, h - 1, light); px(c, bx + 2, by - h + 1, 1, h - 1, dark);
        px(c, bx, by - h + 1, 1, h - 1, dark);
        for (let y = by - h + 3; y < by; y += 3) { px(c, bx - 4, y, 1, 1, '#e8e0c0'); px(c, bx + 3, y + 1, 1, 1, '#e8e0c0'); }
        if (stage === 2) {
          const ay = by - Math.round(h * 0.5);
          px(c, bx - 8, ay, 5, 3, lc); px(c, bx - 8, ay - 8, 3, 9, lc); px(c, bx - 8, ay - 8, 1, 9, light); px(c, bx - 7, ay - 9, 1, 1, lc);
          if (v > 0.4) { px(c, bx + 3, ay + 4, 5, 3, lc); px(c, bx + 5, ay - 2, 3, 7, lc); px(c, bx + 7, ay - 2, 1, 7, dark); }
          if (v > 0.6) { disc(c, bx, by - h - 1, 1, '#e86a8a'); px(c, bx, by - h - 1, 1, 1, '#f8d060'); }
        }
        break;
      }
      case 'birch': {
        const th = Math.round((22 + v * 10) * sc);
        px(c, bx - 1, by - th, 3, th, '#ece8dc'); px(c, bx + 1, by - th, 1, th, '#c8c4b8');
        for (let i = 3; i < th; i += 4) px(c, bx - 1 + (i % 3 ? 0 : 1), by - i, 2, 1, '#2a2a2a');
        if (lc) {
          canopy(c, bx + Math.round(sw), by - th - Math.round(4 * sc), Math.max(3, Math.round(8 * sc)), lc, seed, snowy);
        } else {
          line(c, bx, by - th + 4, bx - 6, by - th - 4, '#8a7a6a'); line(c, bx, by - th + 1, bx + 6, by - th - 6, '#8a7a6a');
          line(c, bx, by - th, bx, by - th - 8, '#8a7a6a');
          if (snowy) { px(c, bx - 6, by - th - 5, 3, 1, SNOW); px(c, bx + 4, by - th - 7, 3, 1, SNOW); }
        }
        break;
      }
      default: {
        const th = Math.round((14 + v * 10) * sc);
        trunk(c, bx, by, Math.max(2, Math.round(5 * sc)), th, '#5a3a22');
        if (lc) {
          line(c, bx, by - th + 3, bx - Math.round(6 * sc), by - th - Math.round(3 * sc), '#4a2e1a', Math.max(1, Math.round(2 * sc)));
          line(c, bx, by - th + 2, bx + Math.round(6 * sc), by - th - Math.round(2 * sc), '#4a2e1a', Math.max(1, Math.round(2 * sc)));
          const r = Math.max(3, Math.round((11 + v * 4) * sc));
          canopy(c, bx + Math.round(sw), by - th - Math.round(r * 0.6), r, lc, seed, snowy);
        } else {
          const ty = by - th;
          const br = (x0, y0, a, len, d) => {
            const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;
            line(c, x0, y0, x1, y1, '#4a2e1a', d > 1 ? 2 : 1);
            if (snowy && d === 0) px(c, Math.round(x1) - 1, Math.round(y1) - 1, 2, 1, SNOW);
            if (d > 0) { br(x1, y1, a - 0.45, len * 0.65, d - 1); br(x1, y1, a + 0.4, len * 0.6, d - 1); }
          };
          br(bx, ty, -1.57, 9 * sc, 2); br(bx, ty + 2, -2.3, 7 * sc, 1); br(bx, ty + 2, -0.8, 7 * sc, 1);
        }
      }
    }
  }

  // ---------- Bushes (32x18, base 16,17) and rocks (32x22, base 16,21) ----------
  function bush(c, kind, amt, id, si, snowy) {
    const scrub = kind === 'scrub';
    const base = scrub ? '#8a8a4a' : ['#4f8a3a', '#3f7a35', '#8a7a35', '#6a5a3a'][si];
    const dark = sh(base, 0.65), light = sh(base, 1.25);
    ellipse(c, 16, 13, 10, 4, dark);
    for (const [x, y, r] of [[10, 12, 5], [16, 10, 6], [22, 12, 5]]) { disc(c, x, y + 1, r, dark); disc(c, x - 1, y, r - 1, base); disc(c, x - 2, y - 2, Math.max(1, r - 3), light); }
    for (let i = 0; i < 24; i++) px(c, 6 + Math.floor(H(i, id) * 20), 6 + Math.floor(H(i, id + 3) * 10), 1, 1, H(i, id + 5) < 0.5 ? dark : light);
    const berry = scrub ? '#e0a840' : si === 2 ? '#7a3a8a' : '#d0383a';
    for (let i = 0; i < Math.min(8, amt * 1.5); i++) {
      const bx = 7 + Math.floor(H(id * 7 + i, 1) * 18), by = 6 + Math.floor(H(id * 7 + i, 2) * 8);
      px(c, bx, by, 2, 2, berry); px(c, bx, by, 1, 1, sh(berry, 1.4));
    }
    if (snowy) { px(c, 10, 5, 12, 1, SNOW); px(c, 8, 7, 4, 1, SNOW); px(c, 20, 7, 4, 1, SNOW); }
  }
  function rock(c, frac, arid, ore, mossy) {
    const s = Math.max(4, Math.round(5 + 7 * frac));
    const col = arid ? '#a8704c' : '#8a8a86';
    const light = sh(col, 1.25), dark = sh(col, 0.68), mid2 = sh(col, 0.85);
    for (let dy = 0; dy < s; dy++) {
      const q = dy / s;
      const half = Math.round((s * 1.4 + 1) * Math.sqrt(1 - q * q * 0.95));
      px(c, 16 - half, 21 - dy, half * 2, 1, col);
      px(c, 16 + Math.round(half * 0.2), 21 - dy, Math.round(half * 0.8), 1, dy > s * 0.7 ? col : mid2);
      px(c, 16 + half - 2, 21 - dy, 2, 1, dark);
      if (dy > s * 0.45) px(c, 16 - half + 1, 21 - dy, Math.round(half * 0.8), 1, light);
    }
    line(c, 13, 21 - s + 3, 16, 21 - 2, dark);
    px(c, 18, 21 - s + 2, 3, 1, light);
    if (ore) { px(c, 12, 18, 2, 1, '#3aa088'); px(c, 19, 16, 2, 2, '#c87a3a'); px(c, 15, 14, 1, 1, '#d8a050'); }
    if (mossy && !arid) { px(c, 16 - s, 21 - s + 2, s, 1, '#5a8a3a'); px(c, 16 - s + 2, 21 - s + 1, s - 3, 1, '#6a9a4a'); }
  }

  // ---------- Fire (frame-locked at 10 fps) ----------
  function flames(c, x, baseY, k, t, seed) {
    const f = Math.floor(t * 10);
    const w = Math.max(2, Math.round(2 + k * 3));
    const top = 4 + k * 11;
    for (let i = -w; i <= w; i++) {
      const fall = 1 - Math.abs(i) / (w + 1);
      const h = Math.max(1, Math.round(top * fall * (0.6 + 0.6 * H(i * 7 + f * 13, seed))));
      for (let y = 0; y < h; y++) {
        const q = y / h;
        const col = q < 0.25 ? '#fff6c8' : q < 0.5 ? '#ffd050' : q < 0.75 ? '#ff8a28' : q < 0.92 ? '#e8501a' : '#9a2a10';
        px(c, x + i + (q > 0.6 ? Math.round((H(f + i, seed + 9) - 0.5) * 2) : 0), baseY - y, 1, 1, col);
      }
    }
    for (let i = 0; i < 3; i++) {
      if (H(f * 3 + i, seed + 3) < 0.55) {
        const ex = x + Math.round((H(f * 5 + i, seed + 4) - 0.5) * w * 3);
        const ey = baseY - top - 2 - Math.floor(H(f + i, seed + 5) * 8);
        px(c, ex, ey, 1, 1, H(i, f) < 0.5 ? '#ffc040' : '#ff8030');
      }
    }
  }

  Object.assign(P, { px, H, sh, disc, ellipse, line, shadow, canopy, trunk, tree, bush, rock, flames, SNOW, SNOW2 });
})(window.EVO);
