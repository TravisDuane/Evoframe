'use strict';
// Core helpers shared by every module: RNG, noise, colours, maths.
window.EVO = window.EVO || {};
(function (E) {
  E.VIEW_H = 180;        // internal pixel height (fixed)
  E.VIEW_W = 320;        // internal pixel width (recomputed from screen aspect)
  E.HOUR = 3600;
  E.DAY = 86400;

  // Stateful RNG: the state lives on an object (S.rng) so it survives save/load.
  E.rand = function (o) {
    const a = (o.rng + 0x6D2B79F5) | 0;
    o.rng = a;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  E.seeded = function (seed) {
    const o = { rng: seed | 0 };
    return () => E.rand(o);
  };

  // Stateless hash -> [0,1)
  E.hash = function (n, seed) {
    let h = (Math.imul(n | 0, 374761393) + Math.imul(seed | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  E.noise1 = function (x, seed) {
    const i = Math.floor(x), f = x - i;
    const u = f * f * (3 - 2 * f);
    return E.hash(i, seed) * (1 - u) + E.hash(i + 1, seed) * u;
  };
  E.fbm1 = function (x, seed, oct) {
    let s = 0, a = 0.5, fr = 1, n = 0;
    for (let o = 0; o < (oct || 4); o++) {
      s += a * E.noise1(x * fr, seed + o * 101);
      n += a; a *= 0.5; fr *= 2;
    }
    return s / n;
  };

  E.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  E.lerp = (a, b, t) => a + (b - a) * t;
  E.smooth = function (a, b, x) {
    const t = E.clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  E.pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  E.wpick = function (r, weights) {
    let total = 0;
    for (const k in weights) total += weights[k];
    let x = r() * total;
    for (const k in weights) { x -= weights[k]; if (x <= 0) return k; }
    return Object.keys(weights)[0];
  };

  // Colours: accept '#rrggbb' or [r,g,b]
  const cache = {};
  E.rgbOf = function (h) {
    if (Array.isArray(h)) return h;
    let c = cache[h];
    if (c) return c;
    if (h[0] === 'r') {
      const m = h.match(/[\d.]+/g);
      c = [+m[0], +m[1], +m[2]];
    } else {
      const n = parseInt(h.slice(1), 16);
      c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    cache[h] = c;
    return c;
  };
  E.mix = function (a, b, t) {
    const A = E.rgbOf(a), B = E.rgbOf(b);
    return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
  };
  E.mulc = function (c, m) {
    c = E.rgbOf(c);
    return [c[0] * m[0] / 255, c[1] * m[1] / 255, c[2] * m[2] / 255];
  };
  E.shade = function (c, k) {
    c = E.rgbOf(c);
    return E.css([Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)]);
  };
  E.css = function (c, a) {
    c = E.rgbOf(c);
    return a == null
      ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
      : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  };
})(window.EVO);
