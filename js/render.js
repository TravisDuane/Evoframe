'use strict';
// Scene renderer at 2 screen pixels per world unit (640x360 for a 320-unit view).
// The browser scales the canvas up with crisp pixels. Debug text goes on a hi-res overlay.
(function (E) {
  const Z = 2;
  const H = E.VIEW_H * Z;
  const P = E.spr;
  const px = P.px;
  let W = 644;
  let cv, g, ov, og, scene, sg, mask, mg, light, lg;
  let terrain = null, terrainKey = '', terrainVer = -1, terrainAt = 0;
  const sprites = new Map();
  const fx = { rain: [], snow: [], smoke: [], splash: [], jumps: [], birds: [], flies: [], meteors: [], flash: 0, bolt: null, t: 0,
    bubbles: [], bolts: [], arrows: [], skips: [], debris: [], rings: [], falls: {}, hail: [], embers: [], rainbow: 0, wasRain: false };
  const seenSplash = {};
  let stars = null;
  const beams = [];

  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const ctx2 = (c) => { const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return x; };
  function sprite(key, w, h, fn) {
    let c = sprites.get(key);
    if (!c) {
      if (sprites.size > 900) sprites.clear();
      c = mk(w, h); fn(ctx2(c)); sprites.set(key, c);
    }
    return c;
  }
  const tops = new WeakMap();
  function spriteTop(c) {
    let t = tops.get(c);
    if (t != null) return t;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    t = c.height;
    for (let y = 0; y < c.height && t === c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 0) { t = y; break; }
    tops.set(c, t);
    return t;
  }
  const gyAt = (S, x) => S.world.ground[E.clamp(Math.round(x), 0, S.world.W - 1)] * Z;

  // ---------- Sky tables (by sun altitude in degrees) ----------
  const SKY = [[-90, '#04060d', '#0a0f20', '#0c1428'], [-18, '#060a18', '#0f1730', '#141c3a'], [-10, '#0f1636', '#232a52', '#3a3460'],
    [-4, '#1c2a60', '#4a3a70', '#c0645a'], [0, '#34508e', '#8a6a90', '#f4945a'], [4, '#4676bc', '#8aa8d8', '#f8c48a'],
    [12, '#3f86d4', '#7ab4e8', '#c4e0f4'], [90, '#2f74cc', '#6aaae8', '#cae8fa']];
  const AMB = [[-90, [56, 66, 118]], [-10, [62, 74, 128]], [-4, [118, 106, 158]], [0, [222, 158, 136]], [5, [255, 214, 178]], [14, [255, 255, 255]], [90, [255, 255, 255]]];
  function interp(table, alt, idx) {
    for (let i = 1; i < table.length; i++) {
      if (alt <= table[i][0]) {
        const a = table[i - 1], b = table[i];
        return E.mix(a[idx], b[idx], (alt - a[0]) / (b[0] - a[0]));
      }
    }
    return E.rgbOf(table[table.length - 1][idx]);
  }

  // ---------- Terrain: per-pixel, rebuilt when the land or the season changes ----------
  function buildTerrain(S, env) {
    const w = S.world, B = E.BIOMES[w.biome], Pal = B.pal;
    const TW = w.W * Z;
    const c = mk(TW, H), x2 = c.getContext('2d');
    const img = x2.createImageData(TW, H);
    const buf = new Uint32Array(img.data.buffer);
    const si = env.seasonIdx;
    const tint = S.drought ? '#b8a060' : [null, '#c8b85a', '#b0843a', '#8a7f60'][si];
    let amt = S.drought ? 0.6 : [0, 0.15, 0.4, 0.5][si];
    if (w.biome === 'arid') amt *= 0.3;
    if (w.biome === 'coastal') amt *= 0.2;
    const tinted = (col) => (tint ? E.mix(col, tint, amt) : E.rgbOf(col));
    const grass = tinted(Pal.grass), grass2 = tinted(Pal.grass2);
    const grassHi = E.mix(grass, [255, 255, 220], 0.18), grassDk = E.mix(grass2, [0, 0, 0], 0.25);
    const dirt = E.rgbOf(Pal.dirt), dirt2 = E.rgbOf(Pal.dirt2), rockC = E.mix(Pal.dirt, '#7a7470', 0.6);
    const sand = E.rgbOf('#d4bc84'), sand2 = E.rgbOf('#bca46c'), mud = E.rgbOf('#5e4e38');
    const path = E.mix(Pal.dirt, '#d8c8a0', 0.35), path2 = E.mix(Pal.dirt, '#d8c8a0', 0.15);
    const flowers = [[232, 216, 74], [232, 106, 138], [250, 250, 250], [138, 176, 255], [200, 120, 220]];
    const pack = (c3, a) => ((a == null ? 255 : a) << 24) | ((c3[2] | 0) << 16) | ((c3[1] | 0) << 8) | (c3[0] | 0);
    const shadeC = (c3, k) => [Math.min(255, c3[0] * k), Math.min(255, c3[1] * k), Math.min(255, c3[2] * k)];
    for (let X = 0; X < TW; X++) {
      const xw = X / Z, xi = Math.floor(xw), fr = xw - xi;
      const g0 = w.ground[xi], g1 = w.ground[Math.min(w.W - 1, xi + 1)];
      const top = Math.round((g0 + (g1 - g0) * fr) * Z);
      const nearWater = w.water[xi] || w.water[xi - 2] || w.water[xi + 2];
      const beachK = B.sea ? E.clamp((xi - (w.landMax - 85)) / 45, 0, 1) : 0;
      const beach = beachK >= 1;
      const wear = w.wear ? w.wear[xi] : 0;
      const isPath = wear > 1.5 && !beach && !nearWater;
      const burnt = w.scorch ? w.scorch[xi] || 0 : 0;
      // Grass blades and flowers stick up above the surface
      if (!beach && !nearWater && !isPath && burnt < 2) {
        const hb = E.hash(X, w.seed + 11);
        const bh = hb < 0.45 ? 1 : hb < 0.7 ? 2 : hb < 0.8 ? 3 : 0;
        for (let k = 1; k <= bh; k++) buf[(top - k) * TW + X] = pack(k === bh ? grassHi : grass);
        if (si <= 1 && E.hash(X, w.seed + 13) > 0.985) { const fc = flowers[Math.floor(E.hash(X, 3) * 5)]; buf[(top - 3) * TW + X] = pack(fc); buf[(top - 2) * TW + X] = pack(grassDk); }
      }
      for (let y = Math.max(0, top); y < H; y++) {
        const d = y - top;
        let col;
        if (beachK > 0 && beachK < 1 && E.hash(X * 7 + (y >> 1), w.seed + 29) < beachK * (0.6 + 0.4 * (y - top < 6 ? 1 : 0.6))) {
          col = E.hash(X, y) < 0.15 ? sand2 : sand;
          buf[y * TW + X] = pack(shadeC(col, d < 10 ? 1 : d < 30 ? 1 - (d - 10) * 0.008 : 0.84 - Math.min(0.3, (d - 30) * 0.004)));
          continue;
        }
        const n = E.hash((X >> 1) * 7919 + (y >> 1), w.seed);
        if (beach) col = d === 0 ? E.mix(sand, [255, 250, 230], 0.3) : n < 0.15 ? sand2 : sand;
        else if (nearWater && d < 5) col = d === 0 ? shadeC(mud, 1.2) : mud;
        else if (isPath && d < 4) col = d === 0 ? path : n < 0.2 ? path2 : E.mix(path, dirt, d / 4);
        else if (d < 4 && !isPath) {
          const fringe = E.hash(X, w.seed + 17) * 3;
          col = d === 0 ? grassHi : d < 2 ? grass : d < 2 + fringe ? grass2 : dirt;
        } else {
          // Soil with noise, buried stones and a rocky layer deeper down
          const v = E.noise1(X / 9 + y * 0.37, w.seed + (y >> 3)) * 0.18 + 0.91;
          col = shadeC(n < 0.12 ? dirt2 : dirt, v);
          const strata = E.fbm1(X / 60, w.seed + 31, 2) * 18 + 34;
          if (d > strata && d < strata + 10) col = E.mix(col, rockC, 0.6 + (n < 0.3 ? 0.2 : 0));
          if (E.hash((X >> 2) * 131 + (y >> 2), w.seed + 5) > 0.992) col = [138, 132, 124];
          if (wear > 0.8 && d < 6) col = E.mix(col, path, 0.25);
        }
        if (burnt > 0 && d < 5) col = E.mix(col, d === 0 ? [40, 36, 34] : [58, 48, 40], Math.min(1, burnt / 4));
        // Depth darkening
        const k = d < 10 ? 1 : d < 30 ? 1 - (d - 10) * 0.008 : 0.84 - Math.min(0.3, (d - 30) * 0.004);
        buf[y * TW + X] = pack(shadeC(col, k));
      }
    }
    x2.putImageData(img, 0, 0);
    return c;
  }

  // ---------- Buildings ----------
  function bSprite(S, b, type, env) {
    const def = E.BUILD[type];
    const w = def.w * Z;
    const dmg = 1 - b.hp / b.maxHp;
    const burnt = Math.round((b.burnt || 0) * 4) / 4;
    const o = {
      snowy: S.snow > 0.25, lit: litAt(S, b, type, env),
      dmg: dmg > 0.55 ? 0.7 : dmg > 0.3 ? 0.45 : 0, crop: b.crop, burnt, seed: b.id,
    };
    const key = `B|${type}|${b.style}|${o.snowy}|${o.lit}|${o.dmg}|${burnt}|${b.crop ? b.crop.stage + ':' + Math.round(b.crop.g * 4) : ''}|${type === 'bungalow' ? b.id % 5 : ''}`;
    return sprite(key, w + 24, P.BOX_H, (c) => P.building(c, type, b.style, w, o));
  }
  function litAt(S, b, type, env) {
    if (!env.isNight) return false;
    const d = E.BUILD[type];
    if (d.kind === 'home') return (b.occupants && b.occupants.length > 0) && (!(d.power < 0) || !S.power || S.power.ratio > 0.5 || E.hash(b.id, 4) < S.power.ratio);
    if (type === 'school' || type === 'library') return true;
    if (d.era) return E.sim.powered(b) && (!(d.power < 0) || !S.power || S.power.ratio > 0.3);
    return false;
  }
  function scaffold(c, x0, w, gy, h) {
    for (const ox of [-2, w]) { px(c, x0 + ox, gy - h, 2, h, '#8a6a45'); px(c, x0 + ox, gy - h, 1, h, '#a8865a'); }
    for (let y = gy - 6; y > gy - h; y -= 7) { px(c, x0 - 3, y, w + 6, 2, '#9a7a52'); px(c, x0 - 3, y + 1, w + 6, 1, '#6a4a2e'); }
    P.line(c, x0 - 1, gy - 2, x0 + (w >> 1), gy - h + 2, '#7a5a3a');
  }
  const ANIM = { pond: 1, smelter: 1, kiln: 1, smithy: 1, shrine: 1, tower: 1, mineshaft: 1, oven: 1 };
  function drawBuilding(S, b, sx, gy, env, lights) {
    const W2 = S.world;
    const def = E.BUILD[b.type];
    const kind = def.kind;
    const w = b.w * Z, x0 = sx - (w >> 1);
    // Foundation where the ground falls away
    for (let i = 0; i < w; i++) {
      const gx = E.clamp(Math.floor(b.x - b.w / 2 + i / Z), 0, W2.W - 1);
      const gg = W2.ground[gx] * Z;
      if (gg > gy) { px(sg, x0 + i, gy, 1, gg - gy, i % 6 < 3 ? '#7a746c' : '#8a847c'); px(sg, x0 + i, gy, 1, 1, '#a09a92'); }
    }
    if (b.ruin) {
      for (let i = 0; i < w; i += 3) { const h2 = 1 + Math.floor(E.hash(b.id + i, 4) * 4); px(sg, x0 + i, gy - h2, 3, h2, E.hash(i, b.id) < 0.5 ? '#2a201a' : '#3a3028'); }
      px(sg, x0 + 4, gy - 12, 2, 12, '#1a1410'); px(sg, x0 + w - 6, gy - 9, 2, 9, '#1a1410'); P.line(sg, x0 + 5, gy - 12, x0 + 12, gy - 6, '#1a1410');
      if (S.elapsed - b.ruinAt < 6 * 3600 && Math.random() < 0.08 && fx.smoke.length < 120) fx.smoke.push({ x: b.x, y: gy - 6, vx: 4, life: 0, max: 5, dark: true, s: 1 });
      return;
    }
    if (kind !== 'field' && kind !== 'bridge' && kind !== 'dock') P.shadow(sg, sx, gy, (w >> 1) + 2, 0.25);
    const bw = w + 24, dx = sx - (bw >> 1), dy = gy - P.BOX_H + 1;
    if (!b.done) {
      if (b.type === 'bridge') { drawBridge(S, b, sx, x0, w, def); return; }
      if (!b.levelled) {
        for (let i = 0; i < 3; i++) { P.ellipse(sg, x0 + 6 + i * (w / 3), gy - 1, 4, 2, '#6e4b2f'); px(sg, x0 + 5 + i * (w / 3), gy - 3, 2, 1, '#8a6a4a'); }
        for (const ex of [x0, x0 + w - 1]) { px(sg, ex, gy - 7, 1, 7, '#a8865a'); px(sg, ex, gy - 7, 3, 1, '#e8e0d0'); }
        return;
      }
      const p = E.clamp(b.progress / def.work, 0, 1);
      if (kind === 'fire') { const s2 = bSprite(S, b, 'campfire', env); sg.drawImage(s2, sx - (s2.width >> 1), dy); return; }
      const spr = bSprite(S, b, b.type, env);
      const full = P.BOX_H - spriteTop(spr);
      const reveal = Math.round(full * E.clamp((p - 0.1) / 0.9, 0, 1));
      if (reveal > 0) sg.drawImage(spr, 0, P.BOX_H - reveal, bw, reveal, dx, dy + P.BOX_H - reveal, bw, reveal);
      if (kind !== 'field' && kind !== 'dock' && kind !== 'wall') scaffold(sg, x0, w, gy, Math.round(8 + Math.max(26, full * 0.8) * Math.min(1, p * 1.3)));
      if (p < 0.85) { for (let i = 0; i < 3; i++) { px(sg, x0 - 14, gy - 3 - i * 3, 10, 3, i % 2 ? '#7a5230' : '#6a4426'); px(sg, x0 - 14, gy - 3 - i * 3, 1, 3, '#b8946a'); } }
      return;
    }
    if (b.type === 'bridge') { drawBridge(S, b, sx, x0, w, def); return; }
    if (b.dismantle && kind !== 'fire') {
      // Coming down from the top, with scaffolding and a pile of salvaged timber
      const p = E.clamp(b.dismantle.p / b.dismantle.work, 0, 1);
      const spr = bSprite(S, b, b.type, env);
      const full = P.BOX_H - spriteTop(spr);
      const reveal = Math.round(full * (1 - p * 0.9));
      if (reveal > 0) sg.drawImage(spr, 0, P.BOX_H - reveal, bw, reveal, dx, dy + P.BOX_H - reveal, bw, reveal);
      if (kind !== 'field') scaffold(sg, x0, w, gy, Math.max(10, reveal + 4));
      for (let i = 0; i < Math.round(p * 4); i++) { px(sg, x0 + w + 4, gy - 3 - i * 3, 10, 3, i % 2 ? '#7a5230' : '#6a4426'); px(sg, x0 + w + 4, gy - 3 - i * 3, 1, 3, '#b8946a'); }
      return;
    }
    if (kind === 'fire') {
      const spr = bSprite(S, b, b.type, env);
      sg.drawImage(spr, dx, dy);
      if (b.upgrading) { const p = E.clamp(b.progress / E.BUILD[b.upgrading].work, 0, 1); for (let i = 0; i < Math.round(p * 10); i++) px(sg, sx - 12 + i * 2, gy - 4, 2, 2, '#8a8680'); }
      if (b.fuel > 0) {
        const k = Math.min(1.3, 0.35 + b.fuel / 60) * (b.type === 'hearth' ? 1.15 : 1);
        P.flames(sg, sx, gy - 4, k, fx.t, b.id);
        lights.push({ x: sx, y: gy - 8, r: ((b.type === 'hearth' ? 48 : 38) + k * 24 + Math.sin(fx.t * 3) * 1.5) * Z, c: [255, 165, 85], a: 0.95, glow: true });
        if (Math.random() < 0.08 && fx.smoke.length < 120) fx.smoke.push({ x: b.x + Math.random() * 2 - 1, y: gy - 14 - k * 10, vx: Math.random() * 3 - 1, life: 0, max: 6 + Math.random() * 3 });
      } else if (b.outAt != null && Math.random() < 0.03 && fx.smoke.length < 120) fx.smoke.push({ x: b.x, y: gy - 6, vx: 1, life: 0, max: 4 });
      return;
    }
    if (ANIM[kind] || P.ANIM_TYPES[b.type]) {
      const active = b.activeUntil && S.elapsed < b.activeUntil;
      const dmg = 1 - b.hp / b.maxHp;
      const tmp = sprite('anim-scratch-' + bw, bw, P.BOX_H, () => {});
      const tc = tmp.getContext('2d');
      tc.clearRect(0, 0, bw, P.BOX_H);
      const dt0 = new Date(env.ms);
      const spin = (b.type === 'windmill' || b.type === 'windturbine') ? (S.weather.type === 'storm' ? 2.5 : 1) * (b.type === 'windturbine' && S.power && S.power.ratio <= 0 ? 0 : 1) : 1;
      P.building(tc, b.type, b.style, w, { fish: b.fish, active: active || b.type === 'stadium' && env.isNight, t: fx.t * spin, dmg: dmg > 0.3 ? dmg : 0, burnt: b.burnt || 0, snowy: S.snow > 0.25,
        lit: litAt(S, b, b.type, env), hour: dt0.getHours() % 12 + dt0.getMinutes() / 60, min: dt0.getMinutes(), launched: !!traffic.rocket, seed: b.id });
      sg.drawImage(tmp, dx, dy);
      if (b.type === 'lighthouse' && env.isNight) {
        const ang = fx.t * 0.8;
        lights.push({ x: sx, y: gy - 72, r: 50, c: [255, 240, 180], a: 0.9, glow: true });
        beams.push({ x: sx, y: gy - 72, a: ang });
      }
      if (b.type === 'stadium' && env.isNight) for (const s2 of [-1, 1]) lights.push({ x: sx + s2 * (w >> 1), y: gy - 62, r: 120, c: [240, 250, 255], a: 0.8, glow: true });
      if (active && (kind === 'smelter' || kind === 'kiln' || kind === 'smithy')) {
        const lx = kind === 'smithy' ? x0 + 11 : sx - 1;
        lights.push({ x: lx, y: gy - 6, r: 26 * Z, c: [255, 140, 60], a: 0.8, glow: true });
        if (Math.random() < 0.15 && fx.smoke.length < 120) fx.smoke.push({ x: b.x + (kind === 'smithy' ? -b.w / 2 + 5 : 2), y: gy - (kind === 'smithy' ? 36 : 28), vx: 2, life: 0, max: 6, dark: true });
      }
      if (env.isNight && kind === 'tower') lights.push({ x: sx + 9, y: gy - 62, r: 22 * Z, c: [255, 170, 90], a: 0.8, glow: true });
      if (env.isNight && b.type === 'shrine') lights.push({ x: sx, y: gy - 10, r: 14 * Z, c: [255, 190, 110], a: 0.6 });
    } else {
      sg.drawImage(bSprite(S, b, b.type, env), dx, dy);
      if (b.type === 'field' && S.blight && b.crop && b.crop.stage > 0) { sg.fillStyle = 'rgba(110,100,80,0.75)'; for (let i = 0; i < w; i += 2) sg.fillRect(x0 + i, gy - 8 - ((i * 7) % 4), 1, 6); }
    }
    if (b.type === 'pen' && b.stock) {
      for (let i = 0; i < b.stock; i++) {
        const kind2 = b.kinds ? b.kinds[i % b.kinds.length] : 'goat';
        const ph = fx.t * 0.25 + i * 1.7 + b.id;
        const ax = x0 + 8 + Math.round((Math.sin(ph) * 0.5 + 0.5) * (w - 16));
        P.livestock(sg, kind2, ax, gy, Math.cos(ph) >= 0 ? 1 : -1, Math.floor(fx.t * 4 + i) % 2 && Math.abs(Math.cos(ph)) > 0.3);
      }
    }
    if (b.type === 'hives' && env.alt > 3 && env.seasonIdx <= 1 && !env.precip) {
      for (let i = 0; i < 8; i++) px(sg, Math.round(sx + Math.sin(fx.t * 3 + i * 2) * 14), Math.round(gy - 16 + Math.cos(fx.t * 4 + i) * 6), 1, 1, i % 2 ? '#2a2010' : '#e8c040');
    }
    if (b.type === 'dock' && !S.villagers.some((v) => v.boat)) P.boat(sg, sx + (w >> 1) + 16, S.world.seaY * Z, null, fx.t, false);
    if (b.upgrading) {
      const p = E.clamp(b.progress / E.BUILD[b.upgrading].work, 0, 1);
      const nw = E.BUILD[b.upgrading].w * Z, nbw = nw + 24, ndx = sx - (nbw >> 1);
      const spr = bSprite(S, b, b.upgrading, env);
      const reveal = Math.round((P.BOX_H - spriteTop(spr)) * p);
      if (reveal > 0) sg.drawImage(spr, 0, P.BOX_H - reveal, nbw, reveal, ndx, dy + P.BOX_H - reveal, nbw, reveal);
      scaffold(sg, sx - (nw >> 1), nw, gy, Math.max(36, Math.round((P.BOX_H - spriteTop(spr)) * Math.min(1, p + 0.3))));
    }
    // Lit windows glow at night, and lamps by the door
    if (env.isNight && b.occupants && b.occupants.length && kind === 'home') {
      lights.push({ x: sx - 6, y: gy - 16, r: 18 * Z, c: [255, 190, 110], a: 0.5 });
      if (E.sim.itemRatio('lamps') > 0.3) { px(sg, sx + (w >> 1) - 2, gy - 12, 2, 3, '#ffd27a'); lights.push({ x: sx + (w >> 1) - 1, y: gy - 11, r: 10 * Z, c: [255, 200, 120], a: 0.6 }); }
    }
    if ((kind === 'school' || kind === 'library') && env.isNight) lights.push({ x: sx, y: gy - 16, r: 16 * Z, c: [255, 190, 110], a: 0.4 });
    if (E.BUILD[b.type].era && litAt(S, b, b.type, env)) lights.push({ x: sx, y: gy - 22, r: Math.min(90, 20 + w * 0.7), c: E.BUILD[b.type].era === 'future' ? [170, 230, 255] : [255, 210, 150], a: 0.45 });
    if (P.SMOKY[b.type] && (b.activeUntil > S.elapsed || b.type === 'powerplant' && b.output > 0) && Math.random() < 0.18 && fx.smoke.length < 160) {
      const ch2 = P.chimney(b.type, b.style, w);
      if (ch2) fx.smoke.push({ x: b.x + ch2.dx / Z, y: gy + ch2.dy, vx: 3 + Math.random() * 3, life: 0, max: 8 + Math.random() * 4, dark: P.SMOKY[b.type] === 'dark', s: 1 });
    }
    // Chimney smoke: morning, evening, night and cold days
    const ch = P.chimney(b.type, b.style, w);
    if (ch && !P.SMOKY[b.type] && (E.BUILD[b.type].tier || 0) < 7 && (kind === 'home' ? b.occupants && b.occupants.length && (env.isNight || env.alt < 15 || env.temp < 10) : b.activeUntil > S.elapsed) && Math.random() < 0.06 && fx.smoke.length < 120) {
      fx.smoke.push({ x: b.x + ch.dx / Z, y: gy + ch.dy, vx: 2 + Math.random() * 2, life: 0, max: 7 + Math.random() * 3, s: 1 });
    }
    if (!(b.fire > 0) && b.burnt > 0.15 && Math.random() < 0.08 * b.burnt && fx.smoke.length < 120) fx.smoke.push({ x: b.x + (Math.random() - 0.5) * b.w, y: gy - 20, vx: 2, life: 0, max: 5, dark: true });
    if (b.fire > 0) {
      const n = 3 + Math.round(b.fire * 2);
      for (let i = 0; i < n; i++) {
        const fxp = x0 + Math.round((i + 0.5) / n * w);
        P.flames(sg, fxp, gy - 10 - Math.round(E.hash(b.id + i, 8) * 16), 0.5 + b.fire * 0.4, fx.t + i * 0.37, b.id * 7 + i);
      }
      lights.push({ x: sx, y: gy - 20, r: (30 + b.fire * 14) * Z, c: [255, 140, 60], a: 0.9, glow: true });
      if (Math.random() < 0.4 && fx.smoke.length < 150) fx.smoke.push({ x: b.x + (Math.random() - 0.5) * b.w, y: gy - 34, vx: Math.random() * 4 - 1, life: 0, max: 7 + Math.random() * 4, dark: true, s: 1 });
    }
  }
  function drawBridge(S, b, sx, x0, w, def) {
    const by = (S.world.creekY - 2) * Z;
    const len = b.done ? w : Math.round(w * E.clamp(b.progress / def.work, 0, 1));
    for (let i = 0; i < len; i++) { px(sg, x0 + i, by, 1, 2, i % 6 === 5 ? '#5a3a22' : i % 2 ? '#8a6a45' : '#9a7a52'); px(sg, x0 + i, by + 2, 1, 1, '#4a2e1a'); }
    for (let i = 0; i < len; i += 10) {
      const gx = E.clamp(Math.floor(b.x - b.w / 2 + i / Z), 0, S.world.W - 1);
      px(sg, x0 + i, by + 3, 2, Math.max(0, S.world.ground[gx] * Z - by), '#4a2e1a');
      px(sg, x0 + i, by - 9, 2, 9, '#6a4a2e');
    }
    if (len > 2) { px(sg, x0, by - 9, len, 2, '#7a5a3a'); px(sg, x0, by - 9, len, 1, '#9a7a52'); px(sg, x0, by - 5, len, 1, '#6a4a2e'); }
  }

  // ---------- People ----------
  const weaponLook = (v) => { const g = v.gear && v.gear.weapon; const G = g && E.GEAR[g.k]; return G ? G.look : null; };
  function poseOf(S, v) {
    const t = v.task;
    if (v.swimming) return [v.swimming === 2 ? 'drown' : 'swim'];
    // Waving to a friend who is actually there
    if (v.greet && v.greet.until > S.elapsed && !v.walk && S.villagers.some((o) => o.id === v.greet.id && Math.abs(o.x - v.x) < 16)) return ['wave'];
    if (!t) return ['stand'];
    const p1 = t.phase === 1, p2 = t.phase === 2;
    switch (t.type) {
      case 'sleep': return [p1 ? 'sleep' : 'stand'];
      case 'rest': return [p1 ? 'sleep' : 'stand'];
      case 'ko': return ['sleep'];
      case 'nap': return [p2 ? 'sleep' : 'stand'];
      case 'gather': return p1 ? (t.res === 'food' || t.hand ? ['craft'] : t.res === 'wood' ? ['chop', 'axe'] : ['chop', 'pick']) : ['stand'];
      case 'fibre': return [p2 ? 'craft' : 'stand', 'knife'];
      case 'fruit': return [p2 ? (t.snack ? 'eat' : 'pick') : 'stand'];
      case 'meal': return [p2 ? 'eat' : 'stand'];
      case 'gear': return [p2 ? 'craft' : 'stand', 'hammer'];
      case 'firestart': return [p2 ? 'craft' : 'stand'];
      case 'lookabout': return ['stand'];
      case 'bury': return [t.phase === 3 ? 'dig' : t.phase === 1 ? 'craft' : 'stand'];
      case 'butcher': return [p1 ? 'craft' : 'stand', 'knife'];
      case 'dismantle': return p1 ? ['work', 'hammer'] : ['stand'];
      case 'brawl': return ['punch'];
      case 'cheer': return [Math.floor(fx.t * 3 + v.id) % 2 ? 'cheer' : 'stand'];
      case 'swim': return [p2 && v.swimPlay ? ((v.swim || 0) >= 0.5 ? 'swim' : 'stand') : 'stand'];
      case 'skip': return [p2 ? 'throw' : 'stand'];
      case 'search': return [Math.floor(fx.t + v.id) % 5 === 0 ? 'wave' : 'stand'];
      case 'lost': return [Math.floor(fx.t * 0.5 + v.id) % 3 === 0 ? 'sit' : 'stand'];
      case 'dig': case 'clearmine': return [t.phase === 3 ? 'chop' : 'stand', 'pick'];
      case 'trapped': return ['sit'];
      case 'stroll': return ['stand'];
      case 'build': case 'repair': return p1 ? ['work', 'hammer'] : ['stand'];
      case 'fight': {
        // Weapon, else the axe or pick they carry, else fists
        const wl = weaponLook(v) || (v.gear && v.gear.axe ? 'axe' : v.gear && v.gear.pick ? 'pick' : null);
        if (!wl) return ['punch'];
        return [wl === 'bow' || wl === 'gun' ? 'aim' : 'fight', wl];
      }
      case 'shoo': return [Math.floor(fx.t * 4 + v.id) % 2 ? 'wave' : 'cheer'];
      case 'ritual': return [Math.floor(fx.t * 2 + v.id) % 3 ? 'dance' : 'cheer'];
      case 'panic': return ['panic'];
      case 'evening': return [p1 ? (S.festivalUntil > S.elapsed ? 'dance' : 'sit') : 'stand'];
      case 'idle': return [t.mode === 'sit' && p2 ? 'sit' : 'stand'];
      case 'story': case 'watch': case 'school': case 'worship': return [p1 ? 'sit' : 'stand'];
      case 'recess': return [Math.floor(fx.t * 2 + v.id) % 9 === 0 ? 'cheer' : 'stand'];
      case 'duty': return [p1 ? (t.pose === 'cheer' ? (Math.floor(fx.t + v.id) % 3 ? 'stand' : 'cheer') : t.pose || 'stand') : 'stand', t.pose === 'craft' ? 'knife' : null];
      case 'study': return [p1 ? 'sit' : 'stand'];
      case 'listen': return ['sit'];
      case 'goods': return [p2 ? 'sit' : 'stand'];
      case 'warm': return [p1 ? 'sit' : 'stand'];
      case 'cook': case 'smelt': case 'pond': case 'pen': case 'honey': return [p1 ? 'craft' : 'stand'];
      case 'chop': return [p1 ? 'chop' : 'stand', 'axe'];
      case 'landscape': return [p2 ? 'work' : 'stand', 'hoe'];
      case 'field': return [p2 ? 'work' : 'stand', 'hoe'];
      case 'plant': return [p2 ? 'work' : 'stand', 'hoe'];
      case 'fish': return [p2 ? 'fish' : 'stand'];
      case 'hunt': { const wl = weaponLook(v); return [(t.phase === 2 || t.phase === 3) ? (wl === 'spear' ? 'spear' : wl === 'bow' || wl === 'gun' ? 'aim' : 'fight') : 'stand', (t.phase === 2 || t.phase === 3) ? wl : null]; }
      case 'craft': case 'settrap': case 'checktrap': case 'herbs': return [p2 ? 'craft' : 'stand', 'knife'];
      case 'heal': return [p2 ? 'craft' : 'stand'];
      case 'teach': return [p1 && Math.floor(fx.t + v.id) % 4 === 0 ? 'cheer' : 'stand'];
      case 'mourn': return ['stand'];
      case 'rampage': return ['fight', 'knife'];
      case 'work': {
        const b = S.buildings.find((q) => q.id === t.b);
        const ty = b ? b.type : '';
        if (!p1) return ['stand'];
        if (ty === 'mine' || ty === 'quarry' || ty === 'coalmine') return ['chop', 'pick'];
        if (ty === 'sawmill') return ['chop', 'axe'];
        if (ty === 'bloomery' || ty === 'steelworks') return ['work', 'hammer'];
        return ['craft', 'knife'];
      }
      case 'outing': return [p1 ? (Math.floor(fx.t * 2 + v.id) % 5 === 0 ? 'cheer' : 'sit') : 'stand'];
      case 'shelter': return ['stand'];
      case 'chat': case 'trade': return [p2 && Math.floor(fx.t * 2 + v.id) % 7 === 0 ? 'cheer' : 'stand'];
    }
    return ['stand'];
  }
  const INDOOR = { factory: 1, steelworks: 1, office: 1, lab: 1, carworks: 1, robotworks: 1, guildhall: 1, printshop: 1, mint: 1, newsoffice: 1, bakery: 1, aicore: 1, university: 1, academy: 1,
    school: 1, temple: 1, cathedral: 1, healer: 1, station: 1, keep: 1, barracks: 1, granary: 0,
    cinema: 1, tavern: 1, deptstore: 1, supermarket: 1, hospital: 1, medcentre: 1, clinic: 1, tvstudio: 1, police: 1, vertfarm: 1, bathhouse: 1, library: 1, glassworks: 1 };
  function inside(S, v) {
    const t = v.task;
    if (!t || t.phase !== 1 || (t.type !== 'work' && t.type !== 'study' && t.type !== 'outing' && t.type !== 'school' && t.type !== 'teach' && t.type !== 'duty')) return false;
    const b = S.buildings.find((q) => q.id === t.b);
    return !!(b && b.done && !b.ruin && INDOOR[b.type] && Math.abs(b.x - v.x) <= b.w / 2 + 2);
  }
  function indoors(S, v) {
    // Asleep, sick in bed or sheltering inside their own home or one they're bunking in
    return E.sim.sleepsIn(v);
  }
  function walkY(S, x) {
    const w = S.world, br = w.bridge;
    const gq = w.ground[E.clamp(Math.round(x), 0, w.W - 1)];
    return (br && x >= br.a && x <= br.b ? Math.min(gq, br.y) : gq) * Z;
  }
  // Work clothes: [hat, outfit] for someone's job (or what they're doing right now)
  function jobLook(S, v) {
    const t = v.task, k = v.role ? v.role.k : null;
    if (t && (t.type === 'dig' || t.type === 'clearmine')) return ['miner', null];
    if (t && t.type === 'honey') return S.techs.apiary ? ['beesuit', 'beesuit'] : [null, null];
    switch (k) {
      case 'farmer': return ['straw', null];
      case 'hunter': return ['hunter', 'leather'];
      case 'quarrier': return ['miner', null];
      case 'cook': return ['chef', 'apron'];
      case 'healer': return ['healer', null];
      case 'priest': return ['priest', 'robe'];
      case 'fisher': return ['fisher', null];
      case 'beekeeper': return S.techs.apiary ? ['beesuit', 'beesuit'] : ['straw', null];
      case 'builder': return ['builder', null];
      case 'guard': return ['helmet', null];
      case 'shopkeep': case 'trader': return [null, 'apron'];
      case 'worker': {
        const b = S.buildings.find((q) => q.id === v.role.b);
        const ty = b ? b.type : '';
        return ty === 'mine' || ty === 'coalmine' || ty === 'quarry' ? ['miner', null] : ty === 'bakery' ? ['chef', 'apron'] : ty === 'bloomery' || ty === 'steelworks' ? ['smith', 'leather'] : [null, null];
      }
    }
    return [null, null];
  }
  // Two passes: people in water are drawn first (pass 'water') so the water itself is painted over them,
  // then everyone else (pass 'land'), plus ripples on top for the swimmers.
  // A light carried after dark: a burning torch, an oil lantern, a globe torch, then an LED torch
  function drawHandLight(S, v, sx, gy, ay, kind, lights) {
    const d = v.dir >= 0 ? 1 : -1;
    const hx = sx + d * (ay < 12 ? 4 : 5), hy = gy - (ay < 12 ? 11 : 15);
    if (kind === 'torch') {
      px(sg, hx, hy - 6, 1, 7, '#6a4426'); px(sg, hx, hy - 7, 1, 1, '#3a2a1e');
      P.flames(sg, hx, hy - 7, 0.28, fx.t, v.id);
      lights.push({ x: hx, y: hy - 9, r: 32 * Z, c: [255, 160, 70], a: 0.85, glow: true });
    } else if (kind === 'lantern') {
      px(sg, hx - 1, hy, 3, 1, '#3a3a3a'); px(sg, hx - 1, hy + 1, 3, 4, '#ffd27a'); px(sg, hx - 1, hy + 1, 1, 4, '#5a4a3a'); px(sg, hx + 1, hy + 1, 1, 4, '#5a4a3a'); px(sg, hx - 1, hy + 5, 3, 1, '#3a3a3a');
      lights.push({ x: hx, y: hy + 3, r: 26 * Z, c: [255, 200, 120], a: 0.8, glow: true });
    } else {
      // Torch body in the hand, and a cone of light down the path ahead
      const led = kind === 'led';
      px(sg, hx - (d > 0 ? 1 : 3), hy - 1, 4, 2, led ? '#2a2e34' : '#8a2a22'); px(sg, hx + (d > 0 ? 3 : -4), hy - 1, 1, 2, led ? '#e8f4ff' : '#ffe8a0');
      const col = led ? [235, 245, 255] : [255, 225, 150];
      lights.push({ x: hx + d * 6, y: hy, r: 12 * Z, c: col, a: 0.6 });
      lights.push({ x: hx + d * 34, y: gy - 3, r: 24 * Z, c: col, a: led ? 0.85 : 0.7 });
      torchBeams.push({ x: hx + d * 4, y: hy, d, led, gy });
    }
  }
  const torchBeams = [];
  function drawPeople(S, cx, env, pass, lights) {
    const w = S.world;
    const cold = env.temp < 6;
    for (const v of S.villagers) {
      const sx = Math.round(v.x * Z) - cx;
      if (sx < -30 || sx > W + 30) continue;
      if (indoors(S, v) || inside(S, v) || v.under) continue;
      if (v.boat) { if (pass === 'land') P.boat(sg, sx, w.seaY * Z, v.look, fx.t, true); continue; }
      let gy = walkY(S, v.x);
      const ay = E.sim.age(v);
      let [pose, tool] = poseOf(S, v);
      // Water here? (creek, pond, sea edge or flood; not when crossing on the bridge)
      let waterTop = null, inWater = false;
      {
        const F = S.flood, xi = Math.round(v.x), br = w.bridge;
        let wl = w.water[xi] || 999;
        if (F && F.a != null && xi >= F.a && xi <= F.b) wl = Math.min(wl, Math.round(F.y));
        const onBridge = br && v.x >= br.a && v.x <= br.b && !v.swimming; // nobody swims under the bridge, they walk over it
        if (wl < 999 && !onBridge && w.ground[xi] > wl) {
          waterTop = wl * Z;
          const depth = w.ground[xi] - wl, ht = ay < 4 ? 6 : ay < 12 ? 8.5 : 11.5;
          if (depth > ht * 0.6) {
            // Deep: float at the surface and swim (or flail, for a non-swimmer in a flood)
            inWater = true;
            if (pose !== 'drown') pose = 'swim';
            gy = waterTop + (ay < 4 ? 9 : ay < 12 ? 13 : 18) + (pose === 'drown' ? Math.floor(fx.t * 3 + v.id) % 2 : 0);
          }
        }
      }
      const wet = waterTop != null && waterTop < gy;
      if ((pass === 'water') !== wet) {
        if (wet) {
          // Ripples on the surface around a swimmer, splashes for someone struggling
          const k = Math.floor(fx.t * 4 + v.id) % 4;
          px(sg, sx - 5 - k, waterTop, 3, 1, 'rgba(235,248,255,0.9)'); px(sg, sx + 3 + k, waterTop, 3, 1, 'rgba(235,248,255,0.9)');
          if (pose === 'drown' && Math.random() < 0.3) fx.splash.push({ x: v.x + (Math.random() - 0.5) * 4, y: waterTop, vx: (Math.random() - 0.5) * 30, vy: -30 - Math.random() * 20, life: 0.2 });
          if (pose === 'drown' && Math.random() < 0.05) fx.bubbles.push({ x: v.x, y: waterTop, life: 0 });
        }
        continue;
      }
      let carry = null;
      if (v.carry) carry = v.carry.animal ? 'animal-' + v.carry.animal : v.carry.res;
      else if (v.task && v.task.type === 'fuel' && v.task.phase === 1) carry = 'wood';
      let bodyLook = null, bodyStage = null;
      if (v.task && v.task.carrying && v.task.c) {
        const c = S.corpses.find((q) => q.id === v.task.c);
        if (c && c.kind === 'person') { carry = 'body'; bodyLook = c.look; bodyStage = E.sim.corpseStage(c); }
        else if (c) carry = 'animal-' + (c.akind === 'deer' || c.akind === 'boar' ? c.akind : 'rabbit');
      }
      // While still gathering, the haul sits in a pile at their feet and they keep working
      if (v.task && v.task.type === 'gather' && v.task.phase === 1 && v.carry) {
        const pile = sx - v.dir * 9, res = v.carry.res;
        for (let i = 0; i < Math.min(4, v.carry.n); i++) {
          const ox = pile + (i % 2) * 3 - 3, oy = gy - 2 - Math.floor(i / 2) * 2;
          if (res === 'wood') { px(sg, ox, oy, 6, 2, '#7a5230'); px(sg, ox, oy, 1, 2, '#c8a070'); px(sg, ox + 5, oy, 1, 2, '#c8a070'); }
          else if (res === 'food') { px(sg, ox + 1, oy, 2, 2, '#c83a3a'); px(sg, ox + 3, oy, 2, 2, '#a02a5a'); }
          else { px(sg, ox, oy, 4, 2, res === 'ore' ? '#3aa088' : '#9a9a9a'); px(sg, ox, oy, 4, 1, res === 'ore' ? '#6ad0b0' : '#bababa'); }
        }
        carry = null;
      }
      if (pose !== 'sleep' && !inWater) P.shadow(sg, sx, gy, ay < 12 ? 3 : 4, 0.25);
      const [look, hat] = P.eraLook(v.look, S.eraIdx, v.id, v.sex);
      const tt = v.task;
      const run = v.walk && tt && ['flee', 'panic', 'rescue', 'tag', 'search', 'bucket', 'fight', 'shoo'].indexOf(tt.type) >= 0;
      const punch = tt && tt.type === 'brawl' && tt.punch ? S.elapsed - tt.punch : tt && tt.type === 'fight' && tt.swing ? S.elapsed - tt.swing : null;
      // Cult members wear robes and hoods to their rituals
      const robed = tt && tt.type === 'ritual' && S.cult;
      const look2 = robed ? Object.assign({}, look, { shirt: S.cult.col, pants: S.cult.col, dress: true }) : look;
      const throwK = tt && tt.type === 'skip' && tt.throwAt ? Math.min(1, (S.elapsed - tt.throwAt) / 1.2) : null;
      // Dressed for the job (by day) and for the weather
      let [jobHat, outfit] = ay >= 14 && !env.isNight ? jobLook(S, v) : [null, null];
      const fur = env.temp < 6 && E.sim.itemRatio('furs') > 0.25 && ay >= 4;
      if (!outfit && env.temp > 27 && E.sim.itemRatio('linens') > 0.25) outfit = 'linen';
      const swimwear = tt && tt.type === 'swim';
      if (swimwear) outfit = 'swim';
      // The lookout stands up on the tower platform
      if (tt && tt.type === 'lookout' && tt.phase === 1) gy -= 47;
      P.person(sg, sx, gy, look2, { ay, dir: v.dir, pose, tool, t: fx.t, id: v.id, carry, bucket: v.bucket, hurt: v.hurtT > 0, walk: v.walk, sex: v.sex, cloak: cold && S.eraIdx < 5 && !swimwear, hat: swimwear ? null : robed ? 'hood' : jobHat || hat,
        run, drunk: v.drunk > 40, gaunt: v.hunger < 12, angry: tt && (tt.type === 'brawl' || (tt.type === 'chat' && tt.row)), punch, throwK, bodyLook, bodyStage,
        outfit: robed ? null : outfit, fur: fur && !swimwear, mood: E.sim.emotion(v) });
      if (!inWater && pose !== 'sleep' && lights) { const lk = E.sim.lightOf(v); if (lk) drawHandLight(S, v, sx, gy, ay, lk, lights); }
      if (v.splashAt && seenSplash[v.id] !== v.splashAt) {
        seenSplash[v.id] = v.splashAt;
        for (let i = 0; i < 12; i++) fx.splash.push({ x: v.x + v.dir * 4, y: gy - 12, vx: v.dir * (15 + Math.random() * 30), vy: -30 - Math.random() * 30, life: 0 });
      }
    }
  }
  function drawIcons(S, cx) {
    const zHomes = {};
    for (const v of S.villagers) {
      const h = indoors(S, v);
      if (h) { if (!zHomes[h.id]) zHomes[h.id] = { h, sick: false }; if (v.sick) zHomes[h.id].sick = true; continue; }
      if (!v.say || inside(S, v) || v.under) continue;
      const sx = Math.round(v.x * Z) - cx;
      if (sx < -20 || sx > W + 20) continue;
      const gy = walkY(S, v.x);
      const ay = E.sim.age(v);
      const sleeping = v.task && v.task.type === 'sleep' && v.task.phase === 1;
      const top = sleeping ? gy - 8 : gy - (ay < 4 ? 14 : ay < 12 ? 20 : 26);
      P.icon(g, sx + (sleeping ? -6 : 2), top - 2, v.say.i, fx.t);
    }
    for (const id in zHomes) {
      const { h, sick } = zHomes[id];
      const sx = h.x * Z - cx;
      if (sx < -20 || sx > W + 20) continue;
      const tier = E.BUILD[h.type].tier;
      const top = gyAt(S, h.x) - (tier >= 3 ? 50 : tier === 2 ? 40 : 28);
      P.icon(g, sx + 6, top, sick ? 'sick' : 'z', fx.t + h.id);
    }
  }

  // ---------- Sky ----------
  function drawSky(S, env, top, mid, bot, sunPos) {
    const grd = g.createLinearGradient(0, 0, 0, H * 0.72);
    grd.addColorStop(0, E.css(top)); grd.addColorStop(0.55, E.css(mid)); grd.addColorStop(1, E.css(bot));
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    // Warm glow around a low sun
    if (sunPos && env.alt > -8 && env.alt < 14) {
      const k = (1 - Math.abs(env.alt - 2) / 12) * (1 - env.cloud * 0.6);
      if (k > 0) {
        const r = 180;
        const gr = g.createRadialGradient(sunPos[0], sunPos[1], 0, sunPos[0], sunPos[1], r);
        gr.addColorStop(0, `rgba(255,170,90,${(0.45 * k).toFixed(3)})`);
        gr.addColorStop(1, 'rgba(255,140,80,0)');
        g.fillStyle = gr;
        g.fillRect(sunPos[0] - r, sunPos[1] - r, r * 2, r * 2);
      }
    }
  }
  function drawStars(S, env, cx) {
    if (!stars) {
      stars = [];
      const r = E.seeded(1234);
      for (let i = 0; i < 260; i++) {
        const band = i < 90;
        const x = r() * W;
        const y = band ? (x * 0.35 + 10 + (r() - 0.5) * 50) : r() * 230;
        stars.push({ x, y, b: r(), c: r() < 0.08 ? (r() < 0.5 ? '255,210,170' : '180,200,255') : '255,255,245', s: r() < 0.06 ? 2 : 1 });
      }
    }
    const a = (1 - E.smooth(-16, -4, env.alt)) * (1 - env.cloud);
    if (a < 0.02) return;
    for (const s of stars) {
      const tw = 0.55 + 0.45 * Math.sin(fx.t * (1.5 + s.b * 2) + s.b * 40);
      g.fillStyle = `rgba(${s.c},${(a * tw * (0.25 + s.b * 0.75)).toFixed(3)})`;
      g.fillRect(s.x | 0, s.y | 0, s.s, s.s);
    }
    // Shooting stars
    if (Math.random() < 0.003 && fx.meteors.length < 1) fx.meteors.push({ x: Math.random() * W, y: Math.random() * 100, life: 0 });
    for (let i = fx.meteors.length - 1; i >= 0; i--) {
      const m = fx.meteors[i];
      m.life += 0.016;
      if (m.life > 0.8) { fx.meteors.splice(i, 1); continue; }
      for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(255,255,240,${(a * (1 - k / 14) * (1 - m.life / 0.8)).toFixed(3)})`; g.fillRect(Math.round(m.x + m.life * 300 - k * 2), Math.round(m.y + m.life * 120 - k * 0.8), 1, 1); }
    }
  }
  function drawAurora(S, env) {
    if (S.world.biome !== 'boreal' && !(S.world.biome === 'steppe' && env.seasonIdx === 3)) return;
    const a = (1 - E.smooth(-16, -8, env.alt)) * (1 - env.cloud) * 0.55;
    if (a < 0.03) return;
    for (let x = 0; x < W; x += 2) {
      const y0 = 40 + Math.sin(x / 70 + fx.t * 0.15) * 18 + Math.sin(x / 23 + fx.t * 0.4) * 6;
      const hgt = 40 + Math.sin(x / 40 + fx.t * 0.25) * 18;
      const k = (0.5 + 0.5 * Math.sin(x / 31 + fx.t * 0.6)) * a;
      const gr = g.createLinearGradient(0, y0, 0, y0 + hgt);
      gr.addColorStop(0, 'rgba(160,80,200,0)');
      gr.addColorStop(0.4, `rgba(120,90,200,${(k * 0.5).toFixed(3)})`);
      gr.addColorStop(0.75, `rgba(80,240,150,${k.toFixed(3)})`);
      gr.addColorStop(1, 'rgba(80,240,150,0)');
      g.fillStyle = gr;
      g.fillRect(x, y0, 2, hgt);
    }
  }
  function sunScreen(env) {
    if (env.alt <= -6) return null;
    const t = env.rise && env.set ? (env.ms - env.rise) / (env.set - env.rise) : 0.5 + (env.ms - env.noon) / 86400000;
    const x = Math.round(28 + E.clamp(t, -0.05, 1.05) * (W - 56));
    const y = Math.round(256 - (env.alt / Math.max(15, env.noonAlt)) * 200);
    if (!isFinite(x) || !isFinite(y)) return null;
    return [x, y];
  }
  function drawSunMoon(env, skyTop, sunPos) {
    if (sunPos) {
      const [x, y] = sunPos;
      const warm = E.smooth(14, 0, env.alt);
      const vis = 1 - env.cloud * 0.75;
      const gr = g.createRadialGradient(x, y, 4, x, y, 46);
      gr.addColorStop(0, E.css(E.mix('#fff6c0', '#ffa060', warm), 0.55 * vis));
      gr.addColorStop(1, 'rgba(255,220,160,0)');
      g.fillStyle = gr;
      g.fillRect(x - 46, y - 46, 92, 92);
      g.globalAlpha = vis;
      P.disc(g, x, y, 8, E.css(E.mix('#fff4c0', '#ff9a50', warm)));
      P.disc(g, x - 1, y - 1, 6, E.css(E.mix('#fffbe8', '#ffb070', warm)));
      g.globalAlpha = 1;
    }
    if (env.alt < 2) {
      let tn = 0.5;
      if (env.rise && env.set) {
        const day = 86400000;
        let s = env.set, r = env.rise + day;
        if (env.ms < env.rise) { s = env.set - day; r = env.rise; }
        tn = E.clamp((env.ms - s) / (r - s), 0, 1);
      }
      const x = Math.round(28 + tn * (W - 56));
      const y = Math.round(56 + (1 - Math.sin(Math.PI * tn)) * 140);
      const a = (1 - E.smooth(-6, 2, env.alt)) * (1 - env.cloud * 0.8);
      if (a > 0.05) {
        const gr = g.createRadialGradient(x, y, 6, x, y, 34);
        gr.addColorStop(0, `rgba(220,230,255,${(0.25 * a).toFixed(3)})`);
        gr.addColorStop(1, 'rgba(220,230,255,0)');
        g.fillStyle = gr; g.fillRect(x - 34, y - 34, 68, 68);
        const k = env.moon, f = (1 - Math.cos(2 * Math.PI * k)) / 2;
        const off = Math.round((k < 0.5 ? -1 : 1) * f * 18);
        const moon = sprite('moon|' + off, 20, 20, (c) => {
          P.disc(c, 10, 10, 8, '#ecead8');
          for (const [ox, oy, r] of [[-3, -2, 2], [2, 3, 1], [3, -3, 1], [-1, 4, 1]]) P.disc(c, 10 + ox, 10 + oy, r, '#c8c6b4');
          c.globalCompositeOperation = 'destination-out';
          P.disc(c, 10 + off, 10, 9, '#000');
          c.globalCompositeOperation = 'source-over';
        });
        g.globalAlpha = a;
        g.drawImage(moon, x - 10, y - 10);
        g.globalAlpha = 1;
      }
    }
  }
  function cloudSprite(i, ambQ, storm) {
    return sprite(`cl|${i}|${ambQ.join(',')}|${storm}`, 150, 52, (c) => {
      const r = E.seeded(i * 97 + 5);
      const base = storm ? E.mix('#ffffff', '#5a6270', storm * 0.85) : E.rgbOf('#ffffff');
      const lit = E.css(E.mulc(base, ambQ));
      const mid = E.css(E.mulc(E.mix(base, '#b4bccc', 0.35), ambQ));
      const shade = E.css(E.mulc(E.mix(base, '#7e889c', 0.55), ambQ));
      const hi = E.css(E.mulc(E.mix(base, '#fffef6', 0.6), ambQ));
      const floor = 40;
      const blobs = [];
      const n = 5 + Math.floor(r() * 5), span = 60 + r() * 60, x0 = 75 - span / 2;
      for (let k = 0; k < n; k++) {
        const t = k / (n - 1);
        const rad = 7 + (1 - Math.abs(t - 0.5) * 1.6) * (8 + r() * 8);
        blobs.push([x0 + t * span + (r() - 0.5) * 8, floor - rad * 0.7 - r() * 4, rad]);
      }
      const draw = (col, dx, dy, k) => { for (const [x, y, rad] of blobs) P.ellipse(c, Math.round(x + dx), Math.round(y + dy), Math.max(1, Math.round(rad * k)), Math.max(1, Math.round(rad * k * 0.8)), col); };
      draw(shade, 0, 2, 1);
      draw(mid, -1, 0, 0.92);
      draw(lit, -2, -2, 0.78);
      draw(hi, -3, -4, 0.4);
      // Flat underside
      c.clearRect(0, floor + 2, 150, 20);
      c.fillStyle = shade; c.fillRect(Math.round(x0) - 2, floor, Math.round(span) + 4, 2);
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = shade; c.fillRect(0, floor - 2, 150, 4);
      c.globalCompositeOperation = 'source-over';
    });
  }
  function drawClouds(S, env, cx, amb, layer) {
    const cover = env.cloud;
    const ambQ = amb.map((v) => Math.round(v / 16) * 16);
    const storm = Math.round(Math.max(0, cover - 0.5) * 2 * 4) / 4;
    const drift = (S.clockMs / 1000) * (layer ? 0.9 : 0.45);
    const span = W + 280;
    const n = layer ? 10 : 12;
    for (let i = 0; i < n; i++) {
      const id = i + layer * 50;
      if (E.hash(id, 911) > cover + 0.12) continue;
      const x = (((E.hash(id, 912) * 9000 - cx * (layer ? 0.18 : 0.08) - drift * (0.5 + E.hash(id, 913))) % span) + span) % span - 140;
      const y = (layer ? 50 : 14) + E.hash(id, 914) * (layer ? 70 : 60);
      g.globalAlpha = layer ? 0.95 : 0.8;
      g.drawImage(cloudSprite(id % 16, ambQ, storm), Math.round(x), Math.round(y) - 20);
    }
    g.globalAlpha = 1;
  }
  function drawGodRays(env, sunPos) {
    if (!sunPos || env.alt < 1 || env.alt > 25 || env.cloud < 0.3 || env.cloud > 0.9) return;
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const ang = 1.2 + i * 0.12 + Math.sin(fx.t * 0.05 + i) * 0.02;
      const a = 0.035 * (1 - Math.abs(env.alt - 10) / 15);
      g.fillStyle = `rgba(255,230,170,${Math.max(0, a).toFixed(3)})`;
      g.beginPath();
      g.moveTo(sunPos[0], sunPos[1]);
      g.lineTo(sunPos[0] + Math.cos(ang) * 600 * (sunPos[0] < W / 2 ? 1 : -1), sunPos[1] + Math.sin(ang) * 600);
      g.lineTo(sunPos[0] + Math.cos(ang + 0.05) * 600 * (sunPos[0] < W / 2 ? 1 : -1), sunPos[1] + Math.sin(ang + 0.05) * 600);
      g.closePath();
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  }
  let pxCache = null, pxKey = '';
  function drawParallax(S, cx, amb, skyBot, env) {
    const key = [cx, S.world.seed, env.seasonIdx, amb.map((v) => v >> 3).join(), E.rgbOf(skyBot).map((v) => v >> 3).join(), W].join('|');
    if (!pxCache || pxCache.width !== W) pxCache = mk(W, H);
    if (key !== pxKey) {
      pxKey = key;
      const c2 = ctx2(pxCache);
      c2.clearRect(0, 0, W, H);
      const keep = g; g = c2;
      try { drawParallaxRaw(S, cx, amb, skyBot, env); } finally { g = keep; }
    }
    g.drawImage(pxCache, 0, 0);
  }
  function drawParallaxRaw(S, cx, amb, skyBot, env) {
    const w = S.world, B = E.BIOMES[w.biome], Pal = B.pal;
    const camX = cx / Z;
    const haze = (col, k) => E.css(E.mix(E.mulc(col, amb), skyBot, k));
    const far = haze(Pal.far, 0.42), farL = haze(E.shade(Pal.far, 1.15), 0.35), cap = haze('#eef2f8', 0.3);
    const mesa = w.biome === 'arid';
    const lift = (w.biome === 'coastal' ? 22 : w.biome === 'steppe' ? 14 : 0) * Z;
    const snowcaps = w.biome === 'boreal' || w.biome === 'temperate' || (w.biome === 'steppe' && env.seasonIdx === 3);
    // Mountains are built from overlapping peaks (seeded per cell), so ridges are clean lines rather than
    // per-column noise. The face away from the light is shaded below a ridge line running down from each peak.
    const range = (wx, seed, cell, hMin, hMax) => {
      const k0 = Math.floor(wx / cell);
      let best = -1e9, bp = 0, bh = 0, b2 = -1e9, p2 = 0;
      for (let k = k0 - 3; k <= k0 + 3; k++) {
        const pxk = (k + 0.2 + E.hash(k, seed) * 0.6) * cell;
        const h = hMin + E.hash(k, seed + 1) * (hMax - hMin);
        const sl = 0.55 + E.hash(k, seed + 2) * 0.45;
        const v = h - Math.abs(wx - pxk) * sl;
        if (v > best) { b2 = best; p2 = bp; best = v; bp = pxk; bh = h; } else if (v > b2) { b2 = v; p2 = pxk; }
      }
      // A little roughness on the ridge, never more than a couple of units
      const rough = (E.fbm1(wx / 9, seed + 3, 2) - 0.5) * 3;
      return { h: best + rough, p: bp, top: bh, h2: b2 + rough, p2 };
    };
    // Very distant range: pale and faint, for depth
    const farthest = haze(Pal.far, 0.62), farthestD = haze(E.shade(Pal.far, 0.9), 0.58);
    for (let X = 0; X < W; X++) {
      const wx = camX * 0.05 + X / Z;
      const R = range(wx, w.seed + 250, 70, 30, 62);
      const y = Math.round((124 - R.h) * Z + lift);
      g.fillStyle = farthest; g.fillRect(X, y, 1, H - y);
      if (wx > R.p) { const d = Math.round((124 - R.top + (wx - R.p) * 1.6) * Z + lift); if (d > y) { g.fillStyle = farthestD; g.fillRect(X, y, 1, d - y); } }
    }
    // A band of haze along the foot of the distant range
    const hazeBand = (yTop, hgt, k) => {
      const gr = g.createLinearGradient(0, yTop, 0, yTop + hgt);
      const [r0, g0, b0] = E.rgbOf(skyBot);
      gr.addColorStop(0, `rgba(${r0},${g0},${b0},0)`); gr.addColorStop(1, `rgba(${r0},${g0},${b0},${k})`);
      g.fillStyle = gr; g.fillRect(0, yTop, W, hgt);
    };
    hazeBand(96 * Z + lift, 28 * Z, 0.55);
    // Main far range. Deserts get flat-topped mesas and buttes with bands of rock; elsewhere, peaked mountains
    // with a lit face and a shaded face, and snow on the tallest tops.
    const farD = haze(E.shade(Pal.far, 0.82), 0.4), strata = haze(E.shade(Pal.far, 0.92), 0.38);
    const capD = haze('#c8d2e0', 0.32);
    const mesaAt = (wx) => {
      const n = E.fbm1(wx / 85, w.seed + 300, 4);
      const butte = E.smooth(0.5, 0.56, n), tall = E.smooth(0.62, 0.66, n);
      const base = E.fbm1(wx / 40, w.seed + 310, 2) * 10;
      return 112 * Z + lift - (base + butte * 34 + tall * 16) * Z;
    };
    let prevY = mesa ? mesaAt(camX * 0.12 - 1 / Z) : 0;
    for (let X = 0; X < W; X++) {
      const wx = camX * 0.12 + X / Z;
      if (mesa) {
        const y = Math.round(mesaAt(wx));
        g.fillStyle = far; g.fillRect(X, y, 1, H - y);
        const slope = y - prevY;
        // Strata: faint horizontal bands; the cliff faces darker; a bright lip along the flat tops
        for (let yy = y + 4; yy < y + 70; yy += 7) { g.fillStyle = strata; g.fillRect(X, yy, 1, 2); }
        if (Math.abs(slope) > 2) { g.fillStyle = farD; g.fillRect(X, y, 1, Math.min(60, Math.abs(slope) * 6)); }
        else { g.fillStyle = farL; g.fillRect(X, y, 1, 2); }
        prevY = y;
        continue;
      }
      const R = range(wx, w.seed + 300, 48, 22, 58);
      const base = 128;
      const y = Math.round((base - R.h) * Z + lift);
      const topY = (base - R.top) * Z + lift;
      g.fillStyle = far; g.fillRect(X, y, 1, H - y);
      const shade = wx > R.p;
      // Shaded face: from the ridge down to a line that runs from the peak down and away from it
      if (shade) {
        const jag = (E.hash(Math.floor(wx / 2), w.seed + 333) - 0.5) * 2;
        let d = Math.round(topY + ((wx - R.p) * 1.4 + jag) * Z);
        // Where the next peak's lit slope rises in front, the shade stops along the valley crease
        if (wx < R.p2) d = Math.min(d, Math.round((base - R.h2) * Z + lift));
        if (d > y) { g.fillStyle = farD; g.fillRect(X, y, 1, d - y); }
      } else {
        // A thin bright edge along the lit ridge
        g.fillStyle = farL; g.fillRect(X, y, 1, Z);
      }
      if (snowcaps && R.top > 44) {
        const depth = (R.top - 40) * 0.55 + (E.hash(Math.floor(wx / 1.5), w.seed + 344) - 0.3) * 3;
        const sEnd = Math.round(topY + depth * Z);
        if (sEnd > y) { g.fillStyle = shade ? capD : cap; g.fillRect(X, y, 1, sEnd - y); }
      }
    }
    hazeBand(104 * Z + lift, 26 * Z, 0.4);
    void E.rgbOf;
    // Hills with tree silhouettes
    const midC = haze(Pal.mid, 0.22), midD = haze(E.shade(Pal.mid, 0.82), 0.18);
    const spiky = w.biome === 'boreal' || (w.biome === 'temperate' && E.hash(w.seed, 1) < 0.5);
    const round = w.biome !== 'arid' && w.biome !== 'steppe';
    for (let X = 0; X < W; X++) {
      const wx = camX * 0.35 + X / Z;
      let y = 112 * Z + E.fbm1(wx / 45, w.seed + 400, 4) * 28 * Z;
      const k = Math.floor(wx / 6), cxk = k * 6 + 3 + (E.hash(k, w.seed + 9) - 0.5) * 2;
      if (E.hash(k, w.seed + 500) < B.treeD * 0.9) {
        const dx = Math.abs(wx - cxk);
        const th = spiky ? Math.max(0, 9 - dx * 2.6) : round ? Math.max(0, 5 * Math.sqrt(Math.max(0, 1 - (dx / 3.4) ** 2))) + (dx < 0.6 ? 2 : 0) : Math.max(0, 2 - dx);
        y -= th * Z;
      }
      y = Math.round(y);
      g.fillStyle = midC; g.fillRect(X, y, 1, H - y);
      g.fillStyle = midD; g.fillRect(X, y + 6, 1, H - y);
    }
    // Near hills, darker and closer
    const near = E.css(E.mix(E.mulc(E.shade(Pal.mid, 0.75), amb), skyBot, 0.08));
    for (let X = 0; X < W; X++) {
      const wx = camX * 0.6 + X / Z;
      let y = 128 * Z + E.fbm1(wx / 35, w.seed + 600, 3) * 24 * Z;
      if (round && E.hash(Math.floor(wx / 4), w.seed + 700) < B.treeD * 0.5) y -= 3 * Z * Math.max(0, 1 - Math.abs((wx % 4) - 2) / 2);
      y = Math.round(y);
      g.fillStyle = near; g.fillRect(X, y, 1, H - y);
    }
  }
  // Birds fly in the world (with a little parallax, as they are some way off), so panning moves past them
  const BIRD_K = 0.6;
  function drawBirds(env, rdt, cx) {
    if (env.alt < 2 || env.precip) { fx.birds.length = 0; return; }
    if (fx.birds.length === 0 && Math.random() < rdt * 0.03) {
      const n = 3 + Math.floor(Math.random() * 6), dir = Math.random() < 0.5 ? 1 : -1;
      const y = 40 + Math.random() * 100;
      for (let i = 0; i < n; i++) fx.birds.push({ x: cx * BIRD_K + (dir > 0 ? -20 - i * 8 : W + 20 + i * 8), y: y + Math.abs(i - n / 2) * 4, dir, ph: Math.random() * 6 });
    }
    g.fillStyle = 'rgba(40,40,50,0.8)';
    for (let i = fx.birds.length - 1; i >= 0; i--) {
      const b = fx.birds[i];
      b.x += b.dir * 30 * rdt; b.y += Math.sin(fx.t + b.ph) * 4 * rdt;
      const bx = b.x - cx * BIRD_K;
      if (bx < -400 || bx > W + 400) { fx.birds.splice(i, 1); continue; }
      const up = Math.floor(fx.t * 6 + b.ph) % 2;
      const x = Math.round(bx), y = Math.round(b.y);
      g.fillRect(x, y, 1, 1);
      g.fillRect(x - 2, y - (up ? 1 : -1), 2, 1); g.fillRect(x + 1, y - (up ? 1 : -1), 2, 1);
      g.fillRect(x - 3, y - (up ? 2 : 0), 1, 1); g.fillRect(x + 3, y - (up ? 2 : 0), 1, 1);
    }
  }

  // ---------- Water, snow, fog, particles ----------
  function drawWater(S, env, cx, rdt, skyBot) {
    const w = S.world, F = S.flood;
    const frozen = env.temp < -3;
    const flow = Math.floor(fx.t * 8);
    const refl = E.mix(skyBot, '#2a5a90', 0.55), deep = E.mix('#1a3a68', skyBot, 0.15);
    const cRefl = E.css(refl, 0.86), cMid = E.css(E.mix(refl, deep, 0.5), 0.89), cDeep = E.css(deep, 0.92);
    for (let X = 0; X < W; X++) {
      const x = Math.floor((cx + X) / Z);
      if (x < 0 || x >= w.W) continue;
      let wy = w.water[x] || 999;
      if (S.drought && wy !== 999 && x < w.landMax) wy += 3;
      if (x > w.landMax && S.disaster && S.disaster.type === 'tsunami' && wy !== 999) wy += S.disaster.drop;
      if (F && F.a != null && x >= F.a && x <= F.b) wy = Math.min(wy, Math.round(F.y));
      if (wy === 999) continue;
      const gy = w.ground[x];
      if (wy >= gy) continue;
      const sea = x > w.landMax;
      const wyp = wy * Z, gyp = gy * Z;
      const ice = frozen && !F && !sea;
      if (ice) { sg.fillStyle = 'rgba(210,230,244,0.95)'; sg.fillRect(X, wyp, 1, gyp - wyp); sg.fillStyle = '#ffffff'; sg.fillRect(X, wyp, 1, 1); continue; }
      const dpt = gyp - wyp;
      sg.fillStyle = cRefl; sg.fillRect(X, wyp, 1, Math.min(dpt, 4));
      if (dpt > 4) { sg.fillStyle = cMid; sg.fillRect(X, wyp + 4, 1, Math.min(dpt - 4, 6)); }
      if (dpt > 10) { sg.fillStyle = cDeep; sg.fillRect(X, wyp + 10, 1, dpt - 10); }
      const phase = sea ? Math.floor(X / 10 + fx.t * 1.2) : X - flow;
      const wave = sea ? Math.round(Math.sin(X / 9 + fx.t * 1.6)) : 0;
      sg.fillStyle = E.hash(phase, 17) < 0.25 ? '#e0f0fc' : 'rgba(150,195,235,0.95)';
      sg.fillRect(X, wyp + wave, 1, 1);
      if (gyp - wyp > 4 && E.hash(phase + 5, 19) < 0.1) { sg.fillStyle = 'rgba(180,215,245,0.6)'; sg.fillRect(X, wyp + 3, 2, 1); }
      // Foam where the sea meets the shore
      if (sea && x <= w.landMax + 6) { sg.fillStyle = `rgba(255,255,255,${(0.5 + 0.4 * Math.sin(fx.t * 2 + X)).toFixed(2)})`; sg.fillRect(X, wyp - 1 + wave, 1, 2); }
    }
    if (!frozen && Math.random() < rdt * 0.3 && fx.jumps.length < 2) {
      const cols = [];
      for (let X = 4; X < W - 4; X += 6) { const x = Math.floor((cx + X) / Z); if (w.water[x] && w.ground[x] - w.water[x] > 2) cols.push(x); }
      if (cols.length) { const x = cols[Math.floor(Math.random() * cols.length)]; fx.jumps.push({ x, y0: w.water[x] * Z, life: 0, dir: Math.random() < 0.5 ? -1 : 1 }); }
    }
    for (let i = fx.jumps.length - 1; i >= 0; i--) {
      const j = fx.jumps[i];
      j.life += rdt;
      if (j.life > 0.9) { fx.jumps.splice(i, 1); continue; }
      const k = j.life / 0.9;
      const jx = Math.round(j.x * Z - cx + j.dir * k * 12), jy = Math.round(j.y0 - Math.sin(k * Math.PI) * 12);
      px(sg, jx, jy, 4, 2, '#c8d0d8'); px(sg, jx + (j.dir > 0 ? -1 : 4), jy, 1, 2, '#a8b0b8');
      if (k > 0.85) px(sg, jx - 2, j.y0 - 1, 8, 1, 'rgba(255,255,255,0.7)');
    }
  }
  function drawSnowCover(S, cx) {
    if (S.snow < 0.03) return;
    const w = S.world;
    const depth = 1 + Math.round(S.snow * 5);
    sg.globalAlpha = Math.min(1, S.snow * 1.5);
    for (let X = 0; X < W; X++) {
      const xw = (cx + X) / Z, x = Math.floor(xw);
      if (x < 0 || x >= w.W - 1 || w.water[x]) continue;
      const fr = xw - x;
      const top = Math.round((w.ground[x] + (w.ground[x + 1] - w.ground[x]) * fr) * Z);
      const d = depth + (E.hash(cx + X, 3) < 0.3 ? 1 : 0);
      sg.fillStyle = '#eef4fb'; sg.fillRect(X, top - Math.round(d / 2), 1, d);
      sg.fillStyle = '#c8d6e8'; sg.fillRect(X, top - Math.round(d / 2) + d - 1, 1, 1);
    }
    sg.globalAlpha = 1;
  }
  function drawFog(S, env, cx, amb) {
    let k = 0;
    if (env.rise && Math.abs(env.ms - env.rise) < 2.5 * 3600000) k = 1 - Math.abs(env.ms - env.rise) / (2.5 * 3600000);
    if (env.precip === 'rain') k = Math.max(k, 0.35);
    k *= E.BIOMES[S.world.biome].wet * 1.6;
    if (k < 0.05) return;
    const col = E.mulc('#e1e6ec', amb);
    for (let i = 0; i < 3; i++) {
      const y = 220 + i * 28;
      const gr = g.createLinearGradient(0, y, 0, y + 44);
      gr.addColorStop(0, E.css(col, 0)); gr.addColorStop(0.5, E.css(col, 1)); gr.addColorStop(1, E.css(col, 0));
      g.fillStyle = gr;
      for (let X = 0; X < W; X += 4) {
        const n = E.noise1((X + cx * (0.5 + i * 0.15)) / 90 + fx.t * 0.02 * (i + 1), 77 + i);
        const a = Math.max(0, n - 0.35) * k * 0.3;
        if (a < 0.01) continue;
        g.globalAlpha = a;
        g.fillRect(X, y, 4, 44);
      }
    }
    g.globalAlpha = 1;
  }
  function drawGrassFront(S, env, cx) {
    const w = S.world;
    const wind = S.weather.type === 'storm' ? 2 : env.precip ? 1.2 : 0.6;
    const si = env.seasonIdx;
    if (S.snow > 0.5 || w.biome === 'arid') return;
    const col = E.BIOMES[w.biome].pal.grass;
    const tint = [null, '#c8b85a', '#b0843a', '#8a7f60'][si];
    const gc = tint ? E.css(E.mix(col, tint, [0, 0.15, 0.4, 0.5][si])) : col;
    sg.fillStyle = gc;
    for (let X = 0; X < W; X += 3) {
      const x = Math.floor((cx + X) / Z);
      if (x < 0 || x >= w.W || w.water[x] || (w.wear && w.wear[x] > 1)) continue;
      const hb = E.hash(cx + X, 41);
      if (hb > 0.35) continue;
      const top = w.ground[x] * Z;
      const ws = S.wind ? S.wind.str : 0.5, wd = S.wind ? S.wind.dir : 1;
      const sway = Math.round(E.clamp(wd * ws * 1.5 + Math.sin(fx.t * (1.6 + ws) + (cx + X) * 0.21) * (0.4 + ws * 0.8), -3, 3));
      void wind;
      const h = 3 + Math.floor(hb * 9);
      sg.fillRect(X, top - h + 1, 1, h - 2);
      sg.fillRect(X + sway, top - h, 1, 2);
    }
  }
  function drawParticles(S, cx, rdt) {
    const wind = S.wind ? S.wind.dir * (0.5 + S.wind.str * 4) : 1;
    for (let i = fx.smoke.length - 1; i >= 0; i--) {
      const p = fx.smoke[i];
      p.life += rdt;
      p.y -= 10 * rdt;
      p.x += (p.vx * 0.5 + wind) * rdt;
      if (p.life > p.max) { fx.smoke.splice(i, 1); continue; }
      const q = p.life / p.max;
      const a = 0.42 * (1 - q);
      sg.fillStyle = p.dark ? `rgba(36,32,30,${a.toFixed(3)})` : `rgba(170,170,176,${a.toFixed(3)})`;
      const s = 1 + Math.floor(q * 4);
      sg.fillRect(Math.round(p.x * Z - cx), Math.round(p.y), s, s);
    }
    for (let i = fx.splash.length - 1; i >= 0; i--) {
      const p = fx.splash[i];
      p.life += rdt;
      p.vy += 160 * rdt;
      p.x += p.vx * rdt / Z; p.y += p.vy * rdt;
      if (p.life > 0.6) { fx.splash.splice(i, 1); continue; }
      sg.fillStyle = 'rgba(150,200,240,0.9)';
      sg.fillRect(Math.round(p.x * Z - cx), Math.round(p.y), 1, 1);
    }
  }
  function drawFireflies(S, env, cx, rdt) {
    if (!(env.isNight && env.seasonIdx === 1 && !env.precip && S.world.biome !== 'arid')) { fx.flies.length = 0; return; }
    // Fireflies live in world space; ones that drift off screen come back somewhere in view
    for (const f of fx.flies) if (f.x - cx < -40 || f.x - cx > W + 40) f.x = cx + Math.random() * W;
    while (fx.flies.length < 18) fx.flies.push({ x: cx + Math.random() * W, y: 230 + Math.random() * 60, ph: Math.random() * 6, vx: 0, vy: 0 });
    g.globalCompositeOperation = 'lighter';
    for (const f of fx.flies) {
      f.vx += (Math.random() - 0.5) * 30 * rdt; f.vy += (Math.random() - 0.5) * 30 * rdt;
      f.vx *= 0.96; f.vy *= 0.96;
      f.x += f.vx * rdt; f.y = E.clamp(f.y + f.vy * rdt, 200, 320);
      const a = Math.max(0, Math.sin(fx.t * 2 + f.ph));
      if (a < 0.1) continue;
      const fxp = Math.round(f.x - cx);
      g.fillStyle = `rgba(200,255,120,${(a * 0.9).toFixed(3)})`;
      g.fillRect(fxp, Math.round(f.y), 1, 1);
      g.fillStyle = `rgba(160,255,90,${(a * 0.25).toFixed(3)})`;
      g.fillRect(fxp - 1, Math.round(f.y) - 1, 3, 3);
    }
    g.globalCompositeOperation = 'source-over';
  }
  function drawWeather(S, env, rdt, amb, paused, cx) {
    const sp = paused ? 0 : 1;
    const storm = S.weather.type === 'storm';
    if (env.precip !== 'rain') fx.rain.length = 0;
    if (env.precip !== 'snow') fx.snow.length = 0;
    const arr = env.precip === 'snow' ? fx.snow : fx.rain;
    const cyc = S.disaster && S.disaster.type === 'cyclone';
    const want = env.precip === 'rain' ? (cyc ? 900 : storm ? 520 : 260) : env.precip === 'snow' ? 300 : 0;
    while (arr.length < want) arr.push({ x: Math.random() * W, y: Math.random() * H, v: 0.6 + Math.random() * 0.6, s: Math.random() < 0.25 ? 2 : 1 });
    if (arr.length > want) arr.length = want;
    // Rain and snow blow with the wind (positive wind blows to the right)
    const wd = S.wind ? S.wind.dir : -1, ws = S.wind ? S.wind.str : (storm ? 1.2 : 0.3);
    const wind = wd * (cyc ? 300 + Math.sin(fx.t * 0.7) * 80 : 15 + ws * 75);
    if (env.precip === 'rain') {
      // Streaks slanted along the wind, so heavy rain reads as rain rather than snow
      const fall = cyc ? 520 : 340;
      g.strokeStyle = E.css(E.mulc('#b0c8e8', amb), cyc ? 0.55 : 0.5);
      g.lineWidth = 1;
      g.beginPath();
      for (const p of arr) {
        p.y += fall * p.v * rdt * sp; p.x += wind * rdt * sp;
        if (p.y > H) {
          const gx = Math.floor((cx + p.x) / Z);
          if (gx > 0 && gx < S.world.W && Math.random() < 0.3) fx.splash.push({ x: gx, y: S.world.ground[gx] * Z - 1, vx: (Math.random() - 0.5) * 20, vy: -20, life: 0.35 });
          p.y = -6; p.x = Math.random() * (W + 120);
        }
        if (p.x < -60) p.x += W + 120;
        if (p.x > W + 60) p.x -= W + 120;
        const len = (cyc ? 16 : storm ? 8 : 5) * p.v;
        g.moveTo(p.x | 0, p.y | 0);
        g.lineTo((p.x - wind / fall * len) | 0, (p.y - len) | 0);
      }
      g.stroke();
      if (cyc) {
        // A dark, driving downpour: gloom, slanting curtains of rain gusting through, leaves and twigs flying past
        g.fillStyle = 'rgba(30,40,55,0.28)'; g.fillRect(0, 0, W, H);
        g.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const base = (((fx.t * (220 + i * 40) * wd) + i * 230) % (W + 400) + W + 400) % (W + 400) - 200;
          g.strokeStyle = `rgba(150,165,185,${(0.1 + 0.08 * (0.5 + 0.5 * Math.sin(fx.t * 1.3 + i * 2))).toFixed(3)})`;
          g.beginPath();
          for (let k = 0; k < 16; k++) { const x0 = base + k * 5 + E.hash(k + i * 31, 7) * 9; g.moveTo(x0, E.hash(k, i) * 40); g.lineTo(x0 - wd * H * 0.6, H); }
          g.stroke();
        }
        g.lineWidth = 1;
        for (let i = 0; i < 40; i++) {
          const sp2 = 260 + (i % 5) * 60;
          let lx = ((fx.t * sp2 * wd + i * 97) % (W + 40) + W + 40) % (W + 40) - 20;
          const ly = 100 + ((i * 53) % 220) + Math.sin(fx.t * 4 + i) * 12;
          g.fillStyle = i % 3 ? 'rgba(70,110,50,0.9)' : 'rgba(110,80,50,0.9)';
          g.fillRect(lx | 0, ly | 0, 2 + (i % 2), 1);
        }
      }
    } else if (env.precip === 'snow') {
      g.fillStyle = E.css(E.mulc('#ffffff', amb), 0.92);
      for (const p of arr) {
        p.y += 30 * p.v * rdt * sp;
        p.x += (Math.sin(fx.t * 1.5 + p.v * 10) * 14 + wind * 0.3) * rdt * sp;
        if (p.y > H) { p.y = -2; p.x = Math.random() * W; }
        if (p.x < 0) p.x += W;
        if (p.x > W) p.x -= W;
        g.fillRect(p.x | 0, p.y | 0, p.s, p.s);
      }
    }
    if (storm && !paused && Math.random() < rdt * 0.06) {
      fx.flash = 0.25;
      const pts = [[Math.random() * W, 0]];
      for (let i = 0; i < 10; i++) { const [x, y] = pts[pts.length - 1]; pts.push([x + (Math.random() - 0.5) * 30, y + 22 + Math.random() * 10]); }
      fx.bolt = { pts, life: 0.2 };
    }
    if (fx.bolt) {
      g.strokeStyle = 'rgba(240,245,255,0.95)'; g.lineWidth = 2; g.beginPath();
      fx.bolt.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
      fx.bolt.life -= rdt;
      if (fx.bolt.life <= 0) fx.bolt = null;
    }
    if (fx.flash > 0) {
      g.fillStyle = `rgba(255,255,255,${(fx.flash * 1.6).toFixed(3)})`;
      g.fillRect(0, 0, W, H);
      fx.flash -= rdt;
    }
  }
  function applyLight(amb, lights) {
    lg.globalCompositeOperation = 'source-over';
    lg.fillStyle = E.css(amb);
    lg.fillRect(0, 0, W, H);
    lg.globalCompositeOperation = 'lighter';
    for (const L of lights) {
      const gr = lg.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r);
      const [r, gg, b] = L.c;
      gr.addColorStop(0, `rgba(${r},${gg},${b},${L.a})`);
      gr.addColorStop(0.45, `rgba(${r},${gg},${b},${L.a * 0.35})`);
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      lg.fillStyle = gr;
      lg.fillRect(L.x - L.r, L.y - L.r, L.r * 2, L.r * 2);
    }
    lg.globalCompositeOperation = 'source-over';
    mg.clearRect(0, 0, W, H);
    mg.drawImage(scene, 0, 0);
    sg.globalCompositeOperation = 'multiply';
    sg.drawImage(light, 0, 0);
    sg.globalCompositeOperation = 'destination-in';
    sg.drawImage(mask, 0, 0);
    sg.globalCompositeOperation = 'source-over';
  }

  // ---------- Debug overlay (hi-res) ----------
  function drawOverlay(S, env, cx, app, selected) {
    const s = ov.width / W;
    og.setTransform(1, 0, 0, 1, 0, 0);
    og.clearRect(0, 0, ov.width, ov.height);
    og.setTransform(s, 0, 0, s, 0, 0);
    const o = app.opts;
    const label = (text, x, y, col) => {
      og.font = `${11 / s}px ui-monospace, Consolas, monospace`;
      og.textAlign = 'center';
      og.lineWidth = 3 / s;
      og.strokeStyle = 'rgba(0,0,0,0.8)';
      og.strokeText(text, x, y);
      og.fillStyle = col || '#fff';
      og.fillText(text, x, y);
    };
    if (selected) {
      const list = { villager: S.villagers, wolf: S.wolves, animal: S.animals, building: S.buildings, prop: S.props, grave: S.graves || [], merchant: S.merchant ? [S.merchant] : [],
        corpse: S.corpses || [], visitor: S.visitor ? [S.visitor] : [] }[selected.kind] || [];
      const e = list.find((q) => q.id === selected.id);
      if (e) {
        const gy = gyAt(S, e.x);
        const sx = Math.round(e.x * Z) - cx;
        const w = e.w ? e.w * Z : selected.kind === 'prop' ? E.PROPS[e.type].w * Z : 0;
        const hw = w ? w / 2 + 4 : 8, hh = selected.kind === 'building' ? 54 : selected.kind === 'prop' ? 32 : 30;
        og.strokeStyle = '#ffe066';
        og.lineWidth = 1.5 / s;
        og.strokeRect(sx - hw, gy - hh, hw * 2, hh + 4);
      }
    }
    if (o.labels || o.needs) {
      const used = [];
      for (const v of S.villagers.slice().sort((a, b) => a.x - b.x)) {
        const sx = Math.round(v.x * Z) - cx;
        if (sx < -40 || sx > W + 40) continue;
        const gy = gyAt(S, v.x);
        if (o.labels) {
          let ly = gy - 34;
          while (used.some((u) => Math.abs(u.x - sx) < 80 && Math.abs(u.y - ly) < 9)) ly -= 9;
          used.push({ x: sx, y: ly });
          label(`${v.name}: ${E.sim.describe(v)}`, sx, ly);
        }
        if (o.needs) {
          const bars = [[v.health, '#e05050'], [v.hunger, '#e0a040'], [v.thirst, '#4ab0e0'], [v.energy, '#5070e0'], [v.warmth, '#e07030']];
          bars.forEach(([val, col], i) => {
            og.fillStyle = 'rgba(0,0,0,0.6)'; og.fillRect(sx - 8, gy - 44 + i * 2.4, 16, 2);
            og.fillStyle = col; og.fillRect(sx - 8, gy - 44 + i * 2.4, 16 * val / 100, 2);
          });
        }
      }
      if (o.labels) {
        for (const p of S.packs) label(`pack: ${p.state}`, Math.round(p.x * Z) - cx, gyAt(S, p.x) - 28, '#ff9a8a');
        for (const a of S.animals) { const sx = Math.round(a.x * Z) - cx; if (sx > -20 && sx < W + 20) label(a.kind + (a.hunter ? ' (hunted)' : ''), sx, gyAt(S, a.x) - 24, '#cfe'); }
      }
    }
    if (o.nodes) {
      for (const n of S.world.nodes) {
        const sx = n.x * Z - cx;
        if (sx < -20 || sx > W + 20) continue;
        label(`${n.amt}${n.claim ? '*' : ''}`, sx, gyAt(S, n.x) + 16, n.type === 'tree' ? '#9f9' : n.type === 'bush' ? '#f99' : '#ccc');
      }
      for (const b of S.buildings) {
        const d = E.BUILD[b.type];
        label(`${b.type}${b.upgrading ? '>' + b.upgrading : ''} ${Math.round(b.hp / b.maxHp * 100)}%${d.kind === 'fire' ? ' fuel' + Math.round(b.fuel) : ''}`, b.x * Z - cx, gyAt(S, b.x) + 28, '#fd8');
      }
      for (const t of S.traps) label(t.caught ? 'trap!' : 'trap', t.x * Z - cx, gyAt(S, t.x) + 16, '#dca');
    }
    if (o.hitbox) {
      og.strokeStyle = 'rgba(0,255,255,0.7)';
      og.lineWidth = 1 / s;
      for (const v of S.villagers) og.strokeRect(Math.round(v.x * Z) - cx - 12, gyAt(S, v.x) - 32, 24, 38);
      if (S.flood && S.flood.a != null) { og.strokeStyle = 'rgba(80,160,255,0.9)'; og.strokeRect(S.flood.a * Z - cx, S.flood.y * Z, (S.flood.b - S.flood.a) * Z, 6); }
    }
  }

  // ---------- Later ages: roads, rails, wires, lamps and traffic ----------
  let spanCache = null;
  function span(S) {
    if (spanCache && spanCache.n === S.buildings.length && spanCache.t === S.lastHour) return spanCache.v;
    const bs = S.buildings.filter((b) => !b.ruin && E.BUILD[b.type].kind !== 'field' && E.BUILD[b.type].kind !== 'wall');
    const c = S.world.centerX;
    const v = bs.length ? [Math.min(...bs.map((b) => b.x - b.w / 2)), Math.max(...bs.map((b) => b.x + b.w / 2))] : [c - 40, c + 40];
    spanCache = { n: S.buildings.length, t: S.lastHour, v };
    return v;
  }
  const hasType = (S, t) => S.buildings.some((b) => b.type === t && b.done && !b.ruin);
  function surfY(w, xw) {
    const xi = Math.floor(xw);
    if (xi < 0 || xi >= w.W - 1) return w.ground[E.clamp(xi, 0, w.W - 1)] * Z;
    return Math.round((w.ground[xi] + (w.ground[xi + 1] - w.ground[xi]) * (xw - xi)) * Z);
  }
  function railY(w, xw) {
    const xi = E.clamp(Math.floor(xw), 0, w.W - 1);
    if (w.water[xi] && xi < w.landMax) return (w.creekY - 3) * Z;
    return surfY(w, xw);
  }
  function roadEnds(S) {
    const w = S.world, [lo, hi] = span(S);
    return S.eraIdx >= 7 ? [w.landMin + 4, w.landMax - 4] : [Math.max(w.landMin + 4, lo - 40), Math.min(w.landMax - 4, hi + 40)];
  }
  function drawInfra(S, cx, env, lights) {
    const w = S.world, era = S.eraIdx;
    const [lo, hi] = span(S);
    if (S.techs.roads) {
      const [rA, rB] = roadEnds(S);
      const surf = era >= 6 ? ['#5a5a60', '#3e3e44', '#76767c'] : era >= 4 ? ['#8e887c', '#6e6a62', '#a8a294'] : ['#b09a74', '#94805e', '#c8b28a'];
      for (let X = 0; X < W; X++) {
        const xw = (cx + X) / Z, xi = Math.floor(xw);
        if (xw < rA || xw > rB || xi < 0 || xi >= w.W - 1 || w.water[xi]) continue;
        const top = surfY(w, xw);
        sg.fillStyle = surf[2]; sg.fillRect(X, top - 1, 1, 1);
        sg.fillStyle = surf[0]; sg.fillRect(X, top, 1, 2);
        sg.fillStyle = surf[1]; sg.fillRect(X, top + 2, 1, 1);
        if (era >= 4 && era < 6 && (cx + X) % 4 === 0) { sg.fillStyle = 'rgba(0,0,0,0.25)'; sg.fillRect(X, top - 1, 1, 3); }
        if (era < 4 && E.hash(cx + X, 3) < 0.15) { sg.fillStyle = surf[1]; sg.fillRect(X, top, 1, 1); }
      }
    }
    if (S.techs.railways && hasType(S, 'station')) {
      for (let X = 0; X < W; X++) {
        const xw = (cx + X) / Z, xi = Math.floor(xw);
        if (xi < w.landMin || xi > w.landMax - 2) continue;
        const y = railY(w, xw) - 3;
        const gx = (cx + X) % 7;
        if (gx < 4) { sg.fillStyle = era >= 7 ? '#8a8680' : '#4a3a2e'; sg.fillRect(X, y + 1, 1, 2); }
        sg.fillStyle = '#9aa0a8'; sg.fillRect(X, y, 1, 1);
        sg.fillStyle = '#6a7078'; sg.fillRect(X, y + 1, 1, 1);
        if (w.water[xi] && (cx + X) % 12 === 0) { sg.fillStyle = '#4a3a2e'; sg.fillRect(X, y + 3, 2, Math.max(0, w.ground[xi] * Z - y)); }
        if (w.water[xi]) { sg.fillStyle = '#5a4a3a'; sg.fillRect(X, y + 3, 1, 1); }
      }
    }
    if (S.techs.electricity && hasType(S, 'powerplant') + hasType(S, 'hydrodam') + hasType(S, 'solarfarm') + hasType(S, 'windturbine') + hasType(S, 'fusionplant')) {
      const step = 36;
      const k0 = Math.floor((lo - 30) / step), k1 = Math.ceil((hi + 30) / step);
      let prev = null;
      for (let k = k0; k <= k1; k++) {
        const xw = k * step + 9;
        const sx = Math.round(xw * Z) - cx;
        const xi = Math.round(xw);
        const ok = !w.water[xi] && xw > w.landMin && xw < w.landMax;
        const gy = ok ? surfY(w, xw) : null;
        if (ok && sx > -100 && sx < W + 100) P.powerpole(sg, sx, gy, era);
        if (ok && prev && (sx > -10 || prev.sx < W + 10) && prev.sx < W + 100 && sx > -100) {
          for (const off of [-4, 5]) {
            const x0 = prev.sx + off, y0 = prev.gy - 29, x1 = sx + off, y1 = gy - 29;
            sg.fillStyle = 'rgba(30,30,34,0.85)';
            for (let i = 0; i <= 40; i++) {
              const q = i / 40;
              sg.fillRect(Math.round(x0 + (x1 - x0) * q), Math.round(y0 + (y1 - y0) * q + Math.sin(q * Math.PI) * 6), 1, 1);
            }
          }
        }
        prev = ok ? { sx, gy } : null;
      }
    }
    if (S.techs.lightbulb) {
      const lit = env.isNight && (!S.power || S.power.ratio > 0.5);
      for (let xw = Math.ceil((lo - 30) / 26) * 26; xw < hi + 30; xw += 26) {
        const sx = Math.round(xw * Z) - cx;
        if (sx < -10 || sx > W + 10 || w.water[Math.round(xw)]) continue;
        const gy = surfY(w, xw);
        P.streetlamp(sg, sx, gy, era, lit);
        if (lit) lights.push({ x: sx + 4, y: gy - 23, r: 56, c: era >= 8 ? [150, 240, 255] : [255, 220, 150], a: 0.85, glow: true });
      }
    }
  }
  const TRAFFIC_CARS = false, TRAFFIC_PLANES = false;
  const traffic = { road: [], train: null, plane: null, rocket: null, ship: null, robots: [], drones: [], seq: 0 };
  const CAR_COLS = ['#c23a3a', '#2a5aa8', '#e8e8e8', '#2a2a2e', '#d8a030', '#3a8a5a', '#8a8e98', '#6a2a6a'];
  function drawTraffic(S, env, cx, rdt, lights) {
    const w = S.world, era = S.eraIdx;
    const camW = cx / Z, camE = camW + W / Z;
    const [rA, rB] = roadEnds(S);
    let want = 0, kinds = [];
    if (S.techs.roads && era >= 2 && era <= 5) { want = era >= 4 ? 2 : 1; kinds = ['cart', 'rider', 'cart']; }
    // Cars, buses and hover cars are switched off for now (TRAFFIC_CARS)
    if (TRAFFIC_CARS && S.techs.automobiles) { want = era >= 7 ? 6 : 3; kinds = ['car', 'car', 'car', era >= 7 ? 'bus' : 'car']; }
    if (TRAFFIC_CARS && S.techs.antigravity) { want = 7; kinds = ['hover', 'hover', 'hover', 'car', 'bus']; }
    if (env.isNight) want = Math.ceil(want * 0.4);
    const R = traffic.road;
    if (R.length < want && rB > rA && Math.random() < rdt * 0.4) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const x = dir > 0 ? Math.max(rA, camW - 30 - Math.random() * 60) : Math.min(rB, camE + 30 + Math.random() * 60);
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const sp = kind === 'cart' ? 5 : kind === 'rider' ? 9 : kind === 'bus' ? 14 : kind === 'hover' ? 26 : 18 + Math.random() * 8;
      R.push({ kind, x, dir, sp, col: CAR_COLS[Math.floor(Math.random() * CAR_COLS.length)], id: traffic.seq++, alt: 14 + Math.random() * 30, load: Math.random() < 0.6, look: { skin: '#c99467', hair: '#3a2a1e', shirt: CAR_COLS[Math.floor(Math.random() * 8)], pants: '#3a3a3a', hairStyle: 0 } });
    }
    for (let i = R.length - 1; i >= 0; i--) {
      const v = R[i];
      v.x += v.dir * v.sp * rdt;
      if (v.x < rA - 20 || v.x > rB + 20 || v.x < camW - 200 || v.x > camE + 200) { R.splice(i, 1); continue; }
      const sx = Math.round(v.x * Z) - cx;
      if (sx < -40 || sx > W + 40) continue;
      const gy = surfY(w, v.x);
      if (v.kind === 'cart') P.cart(sg, sx, gy, v.dir, fx.t, era, v.load);
      else if (v.kind === 'rider') { P.horse(sg, sx, gy, v.dir, fx.t, '#5a3a22'); P.person(sg, sx - v.dir * 2, gy - 13, v.look, { ay: 30, dir: v.dir, pose: 'sit', t: fx.t, id: v.id, sex: 'M', hat: era >= 4 ? 'hood' : null }); }
      else if (v.kind === 'bus') P.bus(sg, sx, gy, v.dir, era >= 8 ? '#e8eef2' : '#d8a030');
      else if (v.kind === 'hover') P.hovercar(sg, sx, gy - Math.round(v.alt), v.dir, v.col, fx.t);
      else P.car(sg, sx, gy, v.dir, v.col, era);
      if (env.isNight && v.kind !== 'cart' && v.kind !== 'rider') lights.push({ x: sx + v.dir * 12, y: gy - (v.kind === 'hover' ? Math.round(v.alt) : 6), r: 30, c: [255, 240, 200], a: 0.6 });
    }
    // Train
    if (S.techs.railways && hasType(S, 'station')) {
      let T = traffic.train;
      if (!T && Math.random() < rdt / 20) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        traffic.train = T = { dir, x: dir > 0 ? camW - 120 : camE + 120, n: 3 + Math.floor(Math.random() * 3), sp: era >= 8 ? 60 : era >= 6 ? 34 : 22 };
      }
      if (T) {
        T.x += T.dir * T.sp * rdt;
        const cars = [];
        for (let k = 0; k <= T.n; k++) {
          const xw = T.x - T.dir * k * 19;
          if (xw < w.landMin || xw > w.landMax - 4) continue;
          cars.push({ x: Math.round(xw * Z) - cx, gy: railY(w, xw) - 3, kind: k === 0 ? 'loco' : 'car' });
        }
        P.train(sg, cars, era, fx.t, T.dir);
        if (era <= 5 && Math.random() < 0.3 && fx.smoke.length < 150) fx.smoke.push({ x: T.x + T.dir * 5, y: railY(w, T.x) - 28, vx: -T.dir * 6, life: 0, max: 4, s: 1 });
        if (env.isNight) lights.push({ x: Math.round(T.x * Z) - cx + T.dir * 18, y: railY(w, T.x) - 14, r: 40, c: [255, 230, 170], a: 0.7 });
        if (T.x < camW - 400 || T.x > camE + 400 || T.x < w.landMin - 100 || T.x > w.landMax + 100) traffic.train = null;
      }
    } else traffic.train = null;
    // Robots on foot
    if (S.techs.robotics) {
      const [lo, hi] = span(S);
      while (traffic.robots.length < 4) traffic.robots.push({ x: lo + Math.random() * (hi - lo), tx: 0, dir: 1, id: traffic.seq++, pause: 0 });
      for (const r of traffic.robots) {
        if (r.pause > 0) { r.pause -= rdt; } else {
          if (!r.tx || Math.abs(r.tx - r.x) < 1) { r.tx = lo + Math.random() * (hi - lo); r.pause = Math.random() * 4; }
          r.dir = Math.sign(r.tx - r.x) || 1;
          r.x += r.dir * 7 * rdt;
        }
        const sx = Math.round(r.x * Z) - cx;
        if (sx > -10 && sx < W + 10 && !w.water[Math.round(r.x)]) P.robot(sg, sx, gyAt(S, r.x), r.dir, fx.t, r.pause <= 0, r.id);
      }
    } else traffic.robots.length = 0;
  }
  function drawSkyTraffic(S, env, cx, rdt) {
    const era = S.eraIdx;
    if (TRAFFIC_PLANES && S.techs.aviation && env.alt > -2) {
      let Pl = traffic.plane;
      if (!Pl && Math.random() < rdt / 35) { const dir = Math.random() < 0.5 ? 1 : -1; traffic.plane = Pl = { dir, x: dir > 0 ? -40 : W + 40, y: 30 + Math.random() * 70, trail: [] }; }
      if (Pl) {
        Pl.x += Pl.dir * 26 * rdt;
        g.fillStyle = 'rgba(255,255,255,0.5)';
        for (let i = 4; i < 120; i += 2) g.fillRect(Math.round(Pl.x - Pl.dir * i), Math.round(Pl.y + 1), 2, 1 + (i > 60 ? 1 : 0));
        P.plane(g, Math.round(Pl.x), Math.round(Pl.y), Pl.dir);
        if (Pl.x < -200 || Pl.x > W + 200) traffic.plane = null;
      }
    } else traffic.plane = null;
    if (S.techs.robotics) {
      // Drones fly over the town in world space
      const [lo, hi] = span(S);
      while (traffic.drones.length < 3) traffic.drones.push({ x: lo + Math.random() * (hi - lo), y: 120 + Math.random() * 90, vx: (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 10) });
      for (const d of traffic.drones) {
        d.x += d.vx * rdt;
        if ((d.x < lo && d.vx < 0) || (d.x > hi && d.vx > 0)) d.vx = -d.vx;
        const sx = Math.round(d.x * Z) - cx;
        if (sx > -20 && sx < W + 20) P.drone(g, sx, Math.round(d.y + Math.sin(fx.t * 2 + d.x) * 3), fx.t);
      }
    } else traffic.drones.length = 0;
  }
  function drawShips(S, env, cx, rdt) {
    const w = S.world;
    if (!E.BIOMES[w.biome].sea || S.eraIdx < 2) return;
    let sh2 = traffic.ship;
    if (!sh2) traffic.ship = sh2 = { x: w.landMax + 60 + Math.random() * 150, dir: 1 };
    sh2.x += sh2.dir * 2.5 * rdt;
    if (sh2.x > w.W - 40) sh2.dir = -1;
    if (sh2.x < w.landMax + 40) sh2.dir = 1;
    const sx = Math.round(sh2.x * Z) - cx;
    if (sx < -100 || sx > W + 100) return;
    const kind = S.eraIdx < 5 ? 'sail' : S.eraIdx < 7 ? 'steam' : 'container';
    const D = S.disaster;
    const drop = D && D.type === 'tsunami' ? Math.round(D.drop * Z) : 0;
    P.ship(sg, sx, w.seaY * Z + drop, sh2.dir, kind, fx.t);
    if (kind === 'steam' && Math.random() < 0.2 && fx.smoke.length < 150) fx.smoke.push({ x: sh2.x, y: w.seaY * Z - 26, vx: -sh2.dir * 3, life: 0, max: 5, dark: true, s: 1 });
  }
  function rocketLaunch(S, env, cx, rdt, lights) {
    const port = S.buildings.find((b) => b.type === 'spaceport' && b.done && !b.ruin);
    if (!port) { traffic.rocket = null; return; }
    let R = traffic.rocket;
    if (!R && Math.random() < rdt / 180) traffic.rocket = R = { t: 0, x: port.x - port.w / 2 + 12 };
    if (!R) return;
    R.t += rdt;
    const k = Math.max(0, R.t - 3);
    const sx = Math.round(R.x * Z) - cx, gy = gyAt(S, port.x) - 4 - Math.round(k * k * 6);
    if (R.t < 40) {
      P.rocket(sg, sx, gy, R.t > 1 ? 1 : 0.4, fx.t);
      lights.push({ x: sx, y: gy + 10, r: 90, c: [255, 200, 120], a: 0.9, glow: true });
      if (fx.smoke.length < 200) for (let i = 0; i < 3; i++) fx.smoke.push({ x: R.x + (Math.random() - 0.5) * 6, y: gy + 6, vx: (Math.random() - 0.5) * 30, life: 0, max: 6 + Math.random() * 4, s: 1 });
    }
    if (R.t > 60) traffic.rocket = null;
  }
  function drawRaiders(S, cx, env, lights) {
    if (!S.raiders || !S.raiders.length) return;
    for (const r of S.raiders) {
      const sx = Math.round(r.x * Z) - cx;
      if (sx < -30 || sx > W + 30) continue;
      const gy = walkY(S, r.x);
      const era = S.raid ? S.raid.era : S.eraIdx;
      P.shadow(sg, sx, gy, 4, 0.25);
      P.person(sg, sx, gy, P.raiderLook(era, r.id), { ay: 30, dir: r.dir, pose: raiderPose(S, r), walk: r.walk, run: !!(r.job && r.job.run && r.walk), t: fx.t, id: r.id, hurt: r.hurtT > 0, sex: 'M', tool: r.state === 'loot' ? null : 'club', carry: r.loot > 0 ? 'goods' : null, hat: era >= 7 ? 'cap' : 'hood' });
      if (r.torch) {
        px(sg, sx + r.dir * 4, gy - 22, 1, 6, '#6a4426');
        P.flames(sg, sx + r.dir * 4, gy - 22, 0.35, fx.t, r.id);
        lights.push({ x: sx + r.dir * 4, y: gy - 24, r: 50, c: [255, 160, 70], a: 0.85, glow: true });
      }
    }
  }
  function raiderPose(S, r) {
    const J = r.job;
    if (r.walk) return S.elapsed - (r.shout || -9) < 1.2 ? 'cheer' : 'stand';
    if (!J) return 'stand';
    return J.k === 'smash' || J.k === 'props' || J.k === 'pen' ? 'work' : J.k === 'loot' ? 'craft' : J.k === 'chase' ? 'fight' : 'stand';
  }
  function drawDisasters(S, env, cx, rdt, lights) {
    const D = S.disaster, w = S.world;
    if (D && D.type === 'wildfire') {
      const fxw = D.x;
      // A hotter fire (strong wind) has a longer, taller front
      const heat = D.heat || 1;
      const nf = Math.round(12 + heat * 8);
      for (let k = 0; k < nf; k++) {
        const xw = fxw - D.dir * k * 2.2;
        const sx = Math.round(xw * Z) - cx;
        if (sx < -20 || sx > W + 20) continue;
        const gy = gyAt(S, xw);
        const tall = (w.nodes.some((n) => n.type === 'tree' && Math.abs(n.x - xw) < 3) ? 1.6 : 0.8) * (0.7 + heat * 0.4);
        P.flames(sg, sx, gy - 2, tall * (1 - k / (nf * 1.4)), fx.t * (0.8 + heat * 0.4) + k * 0.3, k * 7 + 3);
      }
      const sx = Math.round(fxw * Z) - cx;
      if (sx > -200 && sx < W + 200) {
        lights.push({ x: sx, y: gyAt(S, fxw) - 20, r: 180, c: [255, 130, 50], a: 0.95, glow: true });
        if (fx.smoke.length < 220) for (let i = 0; i < 3; i++) fx.smoke.push({ x: fxw - D.dir * Math.random() * 30, y: gyAt(S, fxw) - 20, vx: 2 + Math.random() * 6, life: 0, max: 8 + Math.random() * 6, dark: true, s: 1 });
      }
    }
    if (D && D.type === 'tsunami' && D.phase !== 'recede') {
      const seaYp = w.seaY * Z;
      for (let X = 0; X < W; X++) {
        const xw = (cx + X) / Z, xi = Math.floor(xw);
        if (xi < 0 || xi >= w.W) continue;
        if (D.phase === 'wave') {
          if (xw < D.front || xw > w.landMax + 4) continue;
          const dist = xw - D.front;
          const hgt = Math.max(0, 34 - dist * 0.12) * Z * 0.5 + 6;
          const top = Math.min(seaYp, w.ground[xi] * Z) - Math.round(hgt);
          const gyp = w.ground[xi] * Z;
          sg.fillStyle = 'rgba(40,90,150,0.9)'; sg.fillRect(X, top, 1, gyp - top);
          sg.fillStyle = dist < 6 ? '#ffffff' : 'rgba(200,230,250,0.9)'; sg.fillRect(X, top, 1, dist < 6 ? 4 : 2);
        } else {
          if (xw < D.reach || xw > w.landMax) continue;
          const k = 1 - D.t / (3 * 3600);
          const gyp = w.ground[xi] * Z;
          const d = Math.round(6 * k * Math.max(0, Math.min(1, (xw - D.reach) / 40)));
          if (d > 0) { sg.fillStyle = 'rgba(90,120,110,0.75)'; sg.fillRect(X, gyp - d, 1, d); sg.fillStyle = 'rgba(200,220,230,0.6)'; sg.fillRect(X, gyp - d, 1, 1); }
        }
      }
    }
  }
  function drawEventSky(S, env, cx, rdt, lights) {
    const D = S.disaster, C = S.crisis, w = S.world;
    if (D && D.type === 'tornado') {
      const sx = Math.round(D.x * Z) - cx;
      if (sx > -200 && sx < W + 200) {
        const gy = gyAt(S, D.x), top = 40;
        for (let y = top; y < gy; y++) {
          const k = (y - top) / (gy - top);
          const hw = Math.round(46 * (1 - k) * (1 - k) + 5 + Math.sin(y * 0.3 + fx.t * 9) * 2);
          const off = Math.round(Math.sin(y * 0.05 + fx.t * 2) * 10 * (1 - k));
          g.fillStyle = `rgba(${90 + Math.round(30 * k)},${88 + Math.round(20 * k)},${86},${(0.55 + 0.3 * k).toFixed(2)})`;
          g.fillRect(sx + off - hw, y, hw * 2, 1);
          if (y % 5 === 0) { g.fillStyle = 'rgba(200,200,200,0.35)'; g.fillRect(sx + off - hw + ((y * 7 + Math.floor(fx.t * 40)) % (hw * 2 + 1)), y, 3, 1); }
        }
        g.fillStyle = 'rgba(90,70,50,0.8)';
        for (let i = 0; i < 40; i++) {
          const a = fx.t * 5 + i * 1.3, rr = 10 + (i % 7) * 6;
          g.fillRect(Math.round(sx + Math.cos(a) * rr), Math.round(gy - 8 - (i % 9) * 5 + Math.sin(a) * 3), 2, 2);
        }
      }
    }
    if (C && C.type === 'locusts') {
      // The cloud swirls; low and dense over a field it is eating, high and spread out when on the move
      const sx = Math.round(C.x * Z) - cx;
      if (sx > -260 && sx < W + 260) {
        const gy = gyAt(S, C.x);
        fx.locLow = fx.locLow == null ? 0 : fx.locLow + ((C.low ? 1 : 0) - fx.locLow) * Math.min(1, rdt * 0.8);
        const k = fx.locLow;
        const cyy = gy - 55 + k * 42, rxx = 130 - k * 70, ryy = 40 - k * 26;
        for (let i = 0; i < 320; i++) {
          const a = E.hash(i, 3) * 6.283 + fx.t * (0.6 + E.hash(i, 4) * 1.4) * (i % 2 ? 1 : -1);
          const rr = Math.sqrt(E.hash(i, 5));
          const wob = Math.sin(fx.t * 3 + i) * 3;
          const x = Math.round(sx + Math.cos(a) * rxx * rr + wob), y = Math.round(cyy + Math.sin(a * 1.3) * ryy * rr + Math.cos(fx.t * 5 + i) * 2);
          g.fillStyle = i % 7 === 0 ? 'rgba(90,80,30,0.9)' : 'rgba(40,36,20,0.85)';
          g.fillRect(x, y, (i + Math.floor(fx.t * 10)) % 3 ? 1 : 2, 1);
        }
      }
    }
    if (D && D.type === 'sandstorm') {
      g.fillStyle = 'rgba(190,140,80,0.42)'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(220,180,120,0.6)';
      for (let i = 0; i < 160; i++) { const y = (i * 37) % H, x = ((i * 97 + fx.t * 400) % (W + 40)) - 20; g.fillRect(Math.round(x), y, 6 + (i % 4) * 3, 1); }
    }
    if (D && D.type === 'wildfire') { g.fillStyle = 'rgba(255,120,40,0.1)'; g.fillRect(0, 0, W, H); }
  }

  // Fruit dots placed on the leafy part of the tree sprite (found once per sprite)
  const canopyPts = new WeakMap();
  function drawFruit(c, spr, n, sx, gy) {
    let pts = canopyPts.get(spr);
    if (!pts) {
      pts = [];
      const d = spr.getContext('2d').getImageData(0, 0, spr.width, spr.height).data;
      for (let y = 2; y < spr.height - 14; y += 2) for (let x = 2; x < spr.width - 2; x += 2) {
        const i = (y * spr.width + x) * 4;
        if (d[i + 3] > 0 && d[i + 1] > d[i] && d[i + 1] > 60) pts.push([x, y]);
      }
      canopyPts.set(spr, pts);
    }
    if (!pts.length) return;
    const F = E.FRUIT[E.sim.state.world.biome];
    const col = F ? F.col : '#d83a3a';
    const k = Math.min(pts.length, n.fr * 3);
    for (let i = 0; i < k; i++) {
      const [x, y] = pts[Math.floor(E.hash(n.id * 17 + i, 9) * pts.length)];
      px(c, sx - 24 + x, gy - 66 + y, 2, 2, col); px(c, sx - 24 + x, gy - 66 + y, 1, 1, '#ffffffa0');
    }
    // Windfall on the ground under a heavily laden tree
    if (n.fr >= 5) for (let i = 0; i < 3; i++) px(c, sx - 8 + Math.round(E.hash(n.id + i, 5) * 16), gy - 1, 2, 1, col);
  }
  // ---------- Mine shafts: a cutaway of the shaft and tunnels under the ground ----------
  function drawMines(S, cx, lights) {
    for (const b of S.buildings) {
      if (b.type !== 'mineshaft' || !b.done || b.ruin || !b.tunnel) continue;
      const T = b.tunnel;
      const x0w = b.x - T.l, x1w = b.x + T.r;
      const sx0 = Math.round(x0w * Z) - cx, sx1 = Math.round(x1w * Z) - cx;
      if (sx1 < -20 || sx0 > W + 20) continue;
      const ty = T.y * Z, th = 12;
      const gy = gyAt(S, b.x);
      // Shaft with ladder
      const shx = Math.round(b.x * Z) - cx;
      sg.fillStyle = '#1c140e'; sg.fillRect(shx - 5, gy, 10, ty - gy);
      sg.fillStyle = '#2a1e14'; sg.fillRect(shx - 5, gy, 2, ty - gy);
      for (let y = gy + 2; y < ty; y += 4) px(sg, shx - 3, y, 6, 1, '#7a5a3a');
      px(sg, shx - 3, gy, 1, ty - gy, '#6a4a2e'); px(sg, shx + 2, gy, 1, ty - gy, '#6a4a2e');
      // Tunnel
      sg.fillStyle = '#1c140e'; sg.fillRect(sx0, ty - th, sx1 - sx0, th);
      sg.fillStyle = '#2e2218'; sg.fillRect(sx0, ty - th, sx1 - sx0, 2);
      sg.fillStyle = '#3a2c20'; sg.fillRect(sx0, ty - 1, sx1 - sx0, 1);
      // Rough rock faces at each end, ore glinting in the walls
      for (const [ex, s] of [[sx0, -1], [sx1, 1]]) for (let y = ty - th; y < ty; y += 2) px(sg, ex + (s > 0 ? -1 : 0) + ((y * 7) % 3) * s * -1, y, 2, 2, '#4a3a2c');
      for (let xw = Math.ceil(x0w / 3) * 3; xw < x1w; xw += 3) if (E.hash(Math.round(xw), 21) < 0.2) px(sg, Math.round(xw * Z) - cx, ty - th - 2 + Math.round(E.hash(Math.round(xw), 22) * 3), 2, 1, E.hash(Math.round(xw), 23) < 0.5 ? '#3aa088' : '#c8a040');
      // Timber props and lanterns
      for (let xw = b.x - Math.floor(T.l / 10) * 10; xw <= x1w; xw += 10) {
        const px0 = Math.round(xw * Z) - cx;
        px(sg, px0 - 1, ty - th, 2, th, '#6a4a2e'); px(sg, px0 - 4, ty - th, 8, 2, '#7a5a3a');
        if (Math.round(xw) % 20 === 0) { px(sg, px0 + 2, ty - th + 3, 2, 2, '#ffd27a'); lights.push({ x: px0 + 3, y: ty - th + 4, r: 22, c: [255, 200, 120], a: 0.7 }); sg.fillStyle = 'rgba(255,200,120,0.08)'; sg.fillRect(px0 - 10, ty - th, 20, th); }
      }
      // Cave-in rubble
      if (T.collapsed) {
        const cxp = Math.round((b.x + T.collapsed.side * T.collapsed.at) * Z) - cx;
        for (let i = 0; i < 10; i++) px(sg, cxp - 5 + (i * 3) % 10, ty - 2 - ((i * 5) % th), 3, 3, i % 2 ? '#6a5a4a' : '#8a7a6a');
      }
      // Miners underground
      for (const v of S.villagers) {
        if (!v.under || !v.task || v.task.b !== b.id) continue;
        const vx = Math.round(v.x * Z) - cx;
        const onLadder = Math.abs(v.x - b.x) < 2 && (v.uy == null || v.uy < 1);
        const vy = onLadder ? Math.round(gy + (ty - gy) * (v.uy || 0)) : ty;
        const [look, hat] = P.eraLook(v.look, S.eraIdx, v.id, v.sex);
        const pose = v.task.type === 'trapped' ? 'sit' : v.task.phase === 3 ? 'chop' : 'stand';
        P.person(sg, vx, vy, look, { ay: E.sim.age(v), dir: v.dir, pose, tool: 'pick', t: fx.t, id: v.id, walk: v.walk, sex: v.sex, hat, carry: v.carry && v.task.phase > 3 ? v.carry.res : null });
        px(sg, vx + v.dir * 4, vy - 14, 2, 2, '#ffd27a');
        lights.push({ x: vx, y: vy - 10, r: 26, c: [255, 200, 120], a: 0.8 });
        sg.fillStyle = 'rgba(255,210,140,0.1)'; sg.fillRect(vx - 12, ty - th, 24, th);
      }
    }
  }
  // ---------- Bodies ----------
  function drawCorpses(S, cx) {
    for (const c of S.corpses || []) {
      if (c.claim && S.villagers.some((v) => v.id === c.claim && v.task && v.task.carrying)) continue;
      const sx = Math.round(c.x * Z) - cx;
      if (sx < -30 || sx > W + 30) continue;
      const gy = walkY(S, c.x);
      const st = E.sim.corpseStage(c);
      if (c.kind === 'person') {
        const [look] = P.eraLook(c.look, c.era || 0, c.vid, c.sex);
        P.corpse(sg, sx, gy, look, st, c.dir, fx.t, c.id);
      } else P.carcass(sg, c.akind, sx, gy, c.dir, st, c.eaten || 0, fx.t, c.id);
    }
  }
  // ---------- One-off effects sent from the simulation ----------
  function takeSimFx(S, cx) {
    const list = S._fx;
    if (!list || !list.length) return;
    for (const e of list) {
      if (e.type === 'bolt') { fx.bolts.push({ x: e.x, h: e.h, life: 0.45 }); fx.flash = Math.max(fx.flash, 0.3); }
      else if (e.type === 'arrow' || e.type === 'shot' || e.type === 'spear') fx.arrows.push({ x0: e.x0, x1: e.x1, life: 0, gun: e.type === 'shot', spear: e.type === 'spear' });
      else if (e.type === 'fell') fx.falls[e.n] = { t0: fx.t, dir: e.dir };
      else if (e.type === 'skip') fx.skips.push({ x: e.x, dir: e.dir, y: e.y, life: 0 });
      else if (e.type === 'impact') meteorImpact(S, e.x);
      else if (e.type === 'puff' && fx.smoke.length < 150) fx.smoke.push({ x: e.x, y: gyAt(S, e.x) - 4, vx: (Math.random() - 0.5) * 3, life: 0, max: 1.5 + Math.random(), s: 0.5 });
      else if (e.type === 'blast') {
        fx.flash = Math.max(fx.flash, 0.6);
        fx.rings.push({ x: e.x, life: 0.8 });
        const gy = gyAt(S, e.x);
        for (let i = 0; i < 40; i++) { const a = -Math.PI * (0.1 + Math.random() * 0.8), sp2 = 50 + Math.random() * 160; fx.debris.push({ x: e.x * Z, y: gy - 10, vx: Math.cos(a) * sp2, vy: Math.sin(a) * sp2, life: 0, max: 1 + Math.random() * 1.5, hot: Math.random() < 0.5, s: Math.random() < 0.3 ? 2 : 1 }); }
        for (let i = 0; i < 40; i++) fx.smoke.push({ x: e.x + (Math.random() - 0.5) * 20, y: gy - 10 - Math.random() * 30, vx: (Math.random() - 0.5) * 10, life: 0, max: 8 + Math.random() * 8, dark: true, s: 1 });
      }
      else if (e.type === 'collapse') for (let i = 0; i < 20; i++) fx.smoke.push({ x: e.x + (Math.random() - 0.5) * 6, y: gyAt(S, e.x) - 2, vx: (Math.random() - 0.5) * 8, life: 0, max: 3 + Math.random() * 3, s: 1 });
    }
    list.length = 0;
  }
  function meteorImpact(S, x) {
    fx.flash = 1.2;
    fx.rings.push({ x, life: 0 });
    const gy = gyAt(S, x);
    for (let i = 0; i < 70; i++) {
      const a = -Math.PI * (0.1 + Math.random() * 0.8);
      const sp = 60 + Math.random() * 220;
      fx.debris.push({ x: x * Z, y: gy - 4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 1.5 + Math.random() * 2, hot: Math.random() < 0.6, s: Math.random() < 0.3 ? 2 : 1 });
    }
    for (let i = 0; i < 60; i++) fx.smoke.push({ x: x + (Math.random() - 0.5) * 40, y: gy - Math.random() * 30, vx: (Math.random() - 0.5) * 20, life: 0, max: 10 + Math.random() * 10, dark: true, s: 1 });
    for (let i = 0; i < 30; i++) fx.embers.push({ x: x + (Math.random() - 0.5) * 120, life: 0, max: 30 + Math.random() * 60 });
  }
  function drawSimFx(S, cx, env, rdt, lights) {
    takeSimFx(S, cx);
    // Lightning bolts that hit the ground (or a tree or roof)
    for (let i = fx.bolts.length - 1; i >= 0; i--) {
      const b = fx.bolts[i];
      b.life -= rdt;
      if (b.life <= 0) { fx.bolts.splice(i, 1); continue; }
      const bx = Math.round(b.x * Z) - cx, by = gyAt(S, b.x) - b.h * Z;
      if (!b.pts) { b.pts = [[bx + (Math.random() - 0.5) * 80, 0]]; const n = 9; for (let k = 1; k <= n; k++) b.pts.push([k === n ? bx : bx + (Math.random() - 0.5) * 30 * (1 - k / n), by * k / n]); }
      g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 2; g.beginPath();
      b.pts.forEach(([x, y], k) => (k ? g.lineTo(x + (bx - b.pts[b.pts.length - 1][0]), y) : g.moveTo(x, y)));
      g.stroke();
      g.strokeStyle = 'rgba(180,200,255,0.5)'; g.lineWidth = 5; g.stroke();
      if (b.life > 0.3) lights.push({ x: bx, y: by, r: 120, c: [220, 230, 255], a: 1, glow: true });
    }
    // Arrows and musket shots
    for (let i = fx.arrows.length - 1; i >= 0; i--) {
      const a = fx.arrows[i];
      a.life += rdt;
      const k = a.life / (a.gun ? 0.15 : a.spear ? 0.75 : 0.5);
      const d = Math.sign(a.x1 - a.x0) || 1;
      if (k >= 1) {
        // Spears and arrows stick in the ground for a moment where they land
        if (!a.gun) { if (!fx.stuck) fx.stuck = []; fx.stuck.push({ x: a.x1, d, spear: a.spear, life: 0 }); }
        fx.arrows.splice(i, 1); continue;
      }
      const xw = a.x0 + (a.x1 - a.x0) * k;
      const arc = a.gun ? 0 : a.spear ? 18 : 10;
      const sx = Math.round(xw * Z) - cx, y = gyAt(S, xw) - 16 - Math.sin(k * Math.PI) * arc;
      if (a.spear) {
        // A spear flies point-first, tipping over as it falls
        const ang = (0.5 - k) * 1.2;
        const ex = Math.cos(ang) * 8 * d, ey = -Math.sin(ang) * 8;
        P.line(sg, sx - ex, y - ey, sx + ex, y + ey, '#8a6440');
        px(sg, Math.round(sx + ex), Math.round(y + ey), 2, 1, '#b8b8c0');
      } else if (a.gun) { px(sg, sx, y + 2, 2, 1, '#ffe080'); if (k < 0.2) fx.smoke.push({ x: a.x0 + d * 4, y: y + 2, vx: d * 4, life: 0, max: 1.5, s: 1 }); }
      else { px(sg, sx - (d > 0 ? 5 : 0), y, 6, 1, '#7a5230'); px(sg, sx + (d > 0 ? 1 : -1), y, 1, 1, '#c8c8d0'); }
    }
    if (fx.stuck) for (let i = fx.stuck.length - 1; i >= 0; i--) {
      const q = fx.stuck[i];
      q.life += rdt;
      if (q.life > (q.spear ? 4 : 2.5)) { fx.stuck.splice(i, 1); continue; }
      const sx = Math.round(q.x * Z) - cx, gy = gyAt(S, q.x);
      const L = q.spear ? 9 : 5;
      P.line(sg, sx, gy - 1, sx - q.d * Math.round(L * 0.5), gy - L, '#8a6440');
    }
    // Skimming stones
    for (let i = fx.skips.length - 1; i >= 0; i--) {
      const s = fx.skips[i];
      s.life += rdt;
      if (s.life > 1.6) { fx.skips.splice(i, 1); continue; }
      const xw = s.x + s.dir * s.life * 22;
      const hop = Math.abs(Math.sin(s.life * 9)) * 6 * (1 - s.life / 1.6);
      const sx = Math.round(xw * Z) - cx, y = s.y * Z - Math.round(hop);
      px(sg, sx, y - 1, 2, 1, '#8a8a8a');
      if (hop < 0.6) { px(sg, sx - 2, s.y * Z, 6, 1, 'rgba(255,255,255,0.8)'); }
    }
    // Meteor shockwave, debris and embers
    for (let i = fx.rings.length - 1; i >= 0; i--) {
      const r = fx.rings[i];
      r.life += rdt;
      if (r.life > 2.2) { fx.rings.splice(i, 1); continue; }
      const sx = Math.round(r.x * Z) - cx, gy = gyAt(S, r.x);
      const rad = r.life * 260;
      g.strokeStyle = `rgba(255,240,210,${(0.8 * (1 - r.life / 2.2)).toFixed(2)})`;
      g.lineWidth = 3;
      g.beginPath(); g.ellipse(sx, gy, rad, rad * 0.35, 0, Math.PI, 2 * Math.PI); g.stroke();
      lights.push({ x: sx, y: gy - 10, r: 240 * (1 - r.life / 2.2) + 40, c: [255, 180, 90], a: 1, glow: true });
    }
    for (let i = fx.debris.length - 1; i >= 0; i--) {
      const p = fx.debris[i];
      p.life += rdt;
      p.vy += 160 * rdt;
      p.x += p.vx * rdt; p.y += p.vy * rdt;
      if (p.life > p.max || p.y > H) { fx.debris.splice(i, 1); continue; }
      sg.fillStyle = p.hot ? (p.life < 0.8 ? '#ffd27a' : '#e86a2a') : '#4a3a2e';
      sg.fillRect(Math.round(p.x - cx), Math.round(p.y), p.s, p.s);
      if (p.hot && Math.random() < 0.2 && fx.smoke.length < 220) fx.smoke.push({ x: p.x / Z, y: p.y, vx: 0, life: 0, max: 1.5, dark: true });
    }
    for (let i = fx.embers.length - 1; i >= 0; i--) {
      const e = fx.embers[i];
      e.life += rdt;
      if (e.life > e.max) { fx.embers.splice(i, 1); continue; }
      const sx = Math.round(e.x * Z) - cx;
      if (sx < -10 || sx > W + 10) continue;
      P.flames(sg, sx, gyAt(S, e.x), 0.3 * (1 - e.life / e.max) + 0.15, fx.t + i, i * 13);
      lights.push({ x: sx, y: gyAt(S, e.x) - 4, r: 24, c: [255, 140, 60], a: 0.7, glow: true });
    }
    // An angry bee swarm
    if (S.swarm) {
      const sx0 = Math.round(S.swarm.x * Z) - cx, gy = gyAt(S, S.swarm.x);
      if (sx0 > -80 && sx0 < W + 80) for (let i = 0; i < 70; i++) {
        const a = E.hash(i, 3) * 6.283 + fx.t * (2 + E.hash(i, 4) * 3) * (i % 2 ? 1 : -1);
        const r = 6 + 30 * E.hash(i, 5);
        px(sg, Math.round(sx0 + Math.cos(a) * r), Math.round(gy - 18 + Math.sin(a * 1.4) * r * 0.5), 1, 1, i % 3 ? '#2a2010' : '#e8c040');
      }
    }
    for (let i = fx.bubbles.length - 1; i >= 0; i--) {
      const b = fx.bubbles[i];
      b.life += rdt;
      if (b.life > 0.8) { fx.bubbles.splice(i, 1); continue; }
      px(sg, Math.round(b.x * Z) - cx + Math.round(Math.sin(b.life * 12) * 2), Math.round(b.y - b.life * 8), 1, 1, 'rgba(230,245,255,0.9)');
    }
  }
  // A big meteor: the sky reddens as it nears, then a fireball with a long burning trail
  function drawMeteor(S, env, cx, lights) {
    const D = S.disaster;
    if (!D || D.type !== 'meteor') return;
    const tx = Math.round(D.x * Z) - cx, ty = gyAt(S, D.x);
    if (D.phase === 'warn') {
      const k = Math.min(1, D.t / 30);
      g.fillStyle = `rgba(255,90,40,${(0.15 * k).toFixed(3)})`; g.fillRect(0, 0, W, H);
      const x = tx + 900, y = -60 + k * 40;
      P.disc(g, Math.round(Math.min(W - 10, x * 0.4 + W * 0.5)), Math.round(30 + y * 0.2), 2 + Math.round(k * 2), '#fff0c0');
      return;
    }
    if (D.phase === 'fall') {
      const k = Math.min(1, D.t / 12);
      const e = k * k;
      const x = tx + (1 - e) * 700, y = -40 + e * (ty + 40);
      g.fillStyle = `rgba(255,110,40,${(0.15 + 0.25 * k).toFixed(3)})`; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 110; i++) {
        const q = i / 110;
        const r = Math.round((1 - q) * 6 + 1);
        g.fillStyle = `rgba(255,${Math.round(240 - q * 180)},${Math.round(160 - q * 150)},${(1 - q).toFixed(2)})`;
        g.fillRect(Math.round(x + i * 6 - r / 2), Math.round(y - i * 6 * (ty + 40) / 700 - r / 2 + Math.sin(i + fx.t * 20) * 1.5), r, r);
      }
      P.disc(g, Math.round(x), Math.round(y), 7, '#fff8e0'); P.disc(g, Math.round(x), Math.round(y), 4, '#ffffff');
      lights.push({ x, y, r: 260, c: [255, 200, 140], a: 1, glow: true });
      if (Math.random() < 0.6) fx.debris.push({ x: (x + cx), y, vx: 40 + Math.random() * 60, vy: -20 + Math.random() * 40, life: 0, max: 0.8, hot: true, s: 1 });
      return;
    }
    if (D.phase === 'hit' && S.elapsed - D.start < 3 * 3600) {
      if (tx > -60 && tx < W + 60) {
        lights.push({ x: tx, y: ty, r: 80, c: [255, 120, 40], a: 0.7, glow: true });
        if (Math.random() < 0.3 && fx.smoke.length < 200) fx.smoke.push({ x: D.x + (Math.random() - 0.5) * 30, y: ty - 4, vx: 2, life: 0, max: 8, dark: true, s: 1 });
      }
    }
  }
  // Rainbow after a daytime shower
  // Timed in game time (so fast-forward doesn't leave one up), only after a real shower, and not every time
  function drawRainbow(S, env, rdt) {
    const raining = env.precip === 'rain';
    if (raining && !fx.wasRain) fx.rainStart = S.elapsed;
    if (fx.wasRain && !raining && env.alt > 8 && S.elapsed - (fx.rainStart || S.elapsed) > 1800 && S.world.biome !== 'arid' && Math.random() < 0.35) fx.rainbowAt = S.elapsed;
    fx.wasRain = raining;
    if (fx.rainbowAt == null || env.alt < 3) return;
    const age = S.elapsed - fx.rainbowAt, LIFE = 2400;
    if (age < 0 || age > LIFE) { fx.rainbowAt = null; return; }
    const a = Math.min(1, age / 300, (LIFE - age) / 600) * 0.28;
    const cols = ['255,60,60', '255,160,40', '255,240,80', '80,220,80', '70,140,255', '140,80,220'];
    g.lineWidth = 3;
    cols.forEach((c, i) => { g.strokeStyle = `rgba(${c},${a.toFixed(3)})`; g.beginPath(); g.arc(W * 0.6, H * 0.95, 200 - i * 3, Math.PI, 2 * Math.PI); g.stroke(); });
  }
  function drawHail(S, rdt, paused) {
    if (!S.weather.hail) { fx.hail.length = 0; return; }
    while (fx.hail.length < 160) fx.hail.push({ x: Math.random() * W, y: Math.random() * H, v: 0.7 + Math.random() * 0.6 });
    g.fillStyle = 'rgba(235,245,255,0.95)';
    for (const p of fx.hail) {
      if (!paused) { p.y += 420 * p.v * rdt; p.x -= 40 * rdt; }
      if (p.y > H) { p.y = -4; p.x = Math.random() * (W + 40); }
      if (p.x < 0) p.x += W;
      g.fillRect(p.x | 0, p.y | 0, 2, 2);
    }
  }
  function drawVisitor(S, cx, env, lights) {
    const M = S.visitor;
    if (!M) return;
    const sx = Math.round(M.x * Z) - cx;
    if (sx < -30 || sx > W + 30) return;
    const gy = walkY(S, M.x);
    P.shadow(sg, sx, gy, 4, 0.25);
    P.person(sg, sx, gy, M.look, { ay: 30, dir: M.playing ? -1 : M.dir, pose: M.playing ? 'sit' : M.state === 'sleep' ? 'sleep' : 'stand', t: fx.t, id: M.id, walk: M.walk, sex: 'M', cloak: true, hat: 'hood' });
    // Lute
    if (M.state !== 'sleep') { px(sg, sx - 5, gy - 13, 5, 4, '#a8743a'); px(sg, sx - 9, gy - 13, 5, 1, '#6a4a2e'); }
    if (M.playing && Math.floor(fx.t * 2) % 3 === 0) P.icon(g, sx + 2, gy - 28, 'note', fx.t);
  }

  // ---------- Frame ----------
  function draw(S, cam, app, rdt) {
    fx.t += rdt;
    const env = S._env || E.clock.compute(S);
    const w = S.world;
    const cx = Math.floor(cam.x * Z);
    const tkey = w.seed + ':' + env.seasonIdx + ':' + !!S.drought;
    const now = performance.now();
    // Rebuilt at most every 2.5 s normally; quickly while the debug terrain tool is in use
    if (tkey !== terrainKey || (w.ver !== terrainVer && now - terrainAt > (E.render.editing ? 250 : 2500))) {
      if (tkey !== terrainKey) sprites.clear();
      terrain = buildTerrain(S, env); terrainKey = tkey; terrainVer = w.ver; terrainAt = now;
    }

    let top = interp(SKY, env.alt, 1), mid = interp(SKY, env.alt, 2), bot = interp(SKY, env.alt, 3);
    const grey = E.mulc('#7a8290', interp(AMB, env.alt, 1));
    top = E.mix(top, grey, env.cloud * 0.55); mid = E.mix(mid, grey, env.cloud * 0.55); bot = E.mix(bot, grey, env.cloud * 0.5);
    const amb = app.opts.nolight ? [255, 255, 255] : (() => { const a = interp(AMB, env.alt, 1), k = 1 - env.cloud * 0.22; return [a[0] * k, a[1] * k, a[2] * k]; })();
    const sunPos = sunScreen(env);

    drawSky(S, env, top, mid, bot, sunPos);
    drawStars(S, env, cx);
    drawAurora(S, env);
    drawSunMoon(env, top, sunPos);
    drawClouds(S, env, cx, amb, 0);
    drawSkyTraffic(S, env, cx, app.paused ? 0 : rdt);
    drawGodRays(env, sunPos);
    drawBirds(env, app.paused ? 0 : rdt, cx);
    drawRainbow(S, env, app.paused ? 0 : rdt);
    drawParallax(S, cx, amb, bot, env);
    drawClouds(S, env, cx, amb, 1);

    sg.clearRect(0, 0, W, H);
    sg.drawImage(terrain, cx, 0, W, H, 0, 0, W, H);
    drawSnowCover(S, cx);
    const snowy = S.snow > 0.3;
    beams.length = 0;
    const si = env.seasonIdx;
    const wind = S.weather.type === 'storm' ? 1 : env.precip ? 0.7 : 0.35;
    const windStr = S.wind ? S.wind.str : wind, windDir = S.wind ? S.wind.dir : 1;
    void wind;
    const lights = [];
    drawInfra(S, cx, env, lights);
    drawMines(S, cx, lights);
    for (const b of S.buildings) {
      if (b.type !== 'field') continue;
      const sx = b.x * Z - cx;
      if (sx > -80 && sx < W + 80) drawBuilding(S, b, sx, gyAt(S, b.x), env, lights);
    }
    for (const gr of S.graves || []) { const sx = gr.x * Z - cx; if (sx > -12 && sx < W + 12) P.grave(sg, sx, gyAt(S, gr.x), gr.style); }
    if (S.cult) {
      // The cult's stone circle, with a fire in the middle when they gather
      const C = S.cult, sx = Math.round(C.x * Z) - cx;
      if (sx > -60 && sx < W + 60) {
        const gy = gyAt(S, C.x);
        for (const [ox, h] of [[-26, 12], [-15, 16], [-4, 10], [8, 15], [19, 13], [28, 9]]) { px(sg, sx + ox, gy - h, 5, h, '#8a8680'); px(sg, sx + ox, gy - h, 5, 1, '#aaa49c'); px(sg, sx + ox + 4, gy - h, 1, h, '#6a6660'); px(sg, sx + ox + 1, gy - h + 4, 2, 2, C.col); }
        if (S.villagers.some((v) => v.task && v.task.type === 'ritual' && v.task.phase === 1)) {
          P.flames(sg, sx, gy - 2, 0.6, fx.t, C.id);
          lights.push({ x: sx, y: gy - 8, r: 70, c: [200, 120, 255], a: 0.9, glow: true });
        }
      }
    }
    for (const n of w.nodes) {
      const sx = n.x * Z - cx;
      if (sx < -30 || sx > W + 30) continue;
      const gy = gyAt(S, n.x);
      if (n.type === 'tree') {
        const stage = n.grow >= 1 && n.amt > 0 ? 2 : n.grow >= 0.35 ? 1 : 0;
        const vb = Math.round(n.v * 6);
        // Trees lean with the wind and rock about that lean; the stronger the wind, the more
        const sway = stage === 2 ? Math.round(E.clamp(windDir * windStr * 1.8 + Math.sin(fx.t * (0.9 + windStr) + n.x * 0.13) * (0.4 + windStr * 1.1), -5, 5)) : 0;
        P.shadow(sg, sx, gy, stage === 2 ? 10 : 4, 0.18);
        if (n.burnt && stage === 0) { px(sg, sx - 2, gy - 14, 4, 14, '#1e1814'); px(sg, sx - 1, gy - 20, 2, 6, '#2a221c'); P.line(sg, sx, gy - 12, sx + 6, gy - 18, '#1e1814'); P.line(sg, sx, gy - 9, sx - 5, gy - 14, '#1e1814'); continue; }
        const tspr = sprite(`t|${n.kind}|${vb}|${si}|${n.felled ? 2 : stage}|${snowy}|${n.felled ? 0 : sway}`, P.TREE_W, P.TREE_H, (c) => P.tree(c, n.kind, vb / 6, si, n.felled ? 2 : stage, snowy, n.felled ? 0 : sway));
        if (n.felled) {
          // Falling (tips over in about a second), then lying on the ground, shrinking as it's cut up
          const fr = fx.falls[n.id];
          const k = fr ? Math.min(1, (fx.t - fr.t0) / 1.1) : 1;
          const ang = (k * k) * Math.PI / 2 * n.felled.dir;
          const stump = sprite(`t|${n.kind}|0|${si}|0|${snowy}|0`, P.TREE_W, P.TREE_H, (c) => P.tree(c, n.kind, 0, si, 0, snowy, 0));
          sg.drawImage(stump, sx - 24, gy - 66);
          sg.save();
          sg.translate(sx, gy - 2);
          sg.rotate(ang);
          const left = n.amt / Math.max(1, n.max);
          const keep = Math.max(10, Math.round(P.TREE_H * (k < 1 ? 1 : 0.35 + 0.65 * left)));
          sg.drawImage(tspr, 0, P.TREE_H - keep, P.TREE_W, keep, -24, -66 + (P.TREE_H - keep), P.TREE_W, keep);
          sg.restore();
          if (k >= 1 && fr && !fr.dust) { fr.dust = true; for (let i = 0; i < 14; i++) fx.smoke.push({ x: n.x + n.felled.dir * (8 + Math.random() * 25), y: gy - 2, vx: (Math.random() - 0.5) * 10, life: 0, max: 2 + Math.random() * 2, s: 1 }); }
          continue;
        }
        sg.drawImage(tspr, sx - 24, gy - 66);
        if (n.fruit && n.fr > 0 && stage === 2) drawFruit(sg, tspr, n, sx, gy);
        if (n.fire > 0) {
          for (let i = 0; i < 5; i++) P.flames(sg, sx - 10 + Math.round(E.hash(n.id + i, 3) * 20), gy - 20 - Math.round(E.hash(n.id + i, 4) * 26), 0.6, fx.t + i * 0.3, n.id * 5 + i);
          lights.push({ x: sx, y: gy - 30, r: 90, c: [255, 140, 60], a: 0.9, glow: true });
          if (Math.random() < 0.3 && fx.smoke.length < 220) fx.smoke.push({ x: n.x + (Math.random() - 0.5) * 8, y: gy - 50, vx: 3, life: 0, max: 7, dark: true, s: 1 });
        }
      } else if (n.type === 'bush') {
        if (n.burnt) { for (let i = -6; i < 6; i += 2) px(sg, sx + i, gy - 3 - (i & 2), 1, 3 + (i & 2), '#2a221c'); continue; }
        sg.drawImage(sprite(`b|${n.id}|${n.amt}|${si}|${snowy}`, 32, 18, (c) => P.bush(c, n.kind, n.amt, n.id, si, snowy)), sx - 16, gy - 16);
      } else {
        const ore = !!S.techs.mining;
        const fb = Math.round(n.amt / n.max * 4);
        const mossy = E.hash(n.id, 3) < 0.5 && !n.meteorite;
        if (n.meteorite) { P.ellipse(sg, sx, gy - 6, 12, 7, '#2a2420'); P.ellipse(sg, sx - 2, gy - 8, 7, 4, '#4a3e36'); for (let i = 0; i < 6; i++) px(sg, sx - 8 + i * 3, gy - 6 - (i % 3), 1, 1, '#8a6ac8'); continue; }
        sg.drawImage(sprite(`r|${fb}|${w.biome === 'arid'}|${ore}|${mossy}`, 32, 22, (c) => P.rock(c, fb / 4, w.biome === 'arid', ore, mossy)), sx - 16, gy - 20);
      }
    }
    for (const b of S.buildings) {
      if (b.type === 'field') continue;
      const sx = b.x * Z - cx;
      if (sx < -90 || sx > W + 90) continue;
      drawBuilding(S, b, sx, gyAt(S, b.x), env, lights);
    }
    const cooking = S.villagers.some((v) => v.task && v.task.type === 'cook' && v.task.phase === 1);
    for (const p of S.props) {
      const sx = p.x * Z - cx;
      if (sx < -20 || sx > W + 20) continue;
      P.prop(sg, p.type, sx, gyAt(S, p.x), { food: S.stock.food, cooking, t: fx.t, color: E.BIOMES[w.biome].clothes[0] });
    }
    const camp = S.buildings.find((b) => E.BUILD[b.type].kind === 'fire' && !b.ruin);
    if (camp) { const x = camp.x + 10; P.stockpile(sg, x * Z - cx, gyAt(S, x), S.stock); }
    for (const t of S.traps) { const sx = t.x * Z - cx; if (sx > -12 && sx < W + 12) P.trap(sg, sx, gyAt(S, t.x), t.caught); }
    drawCorpses(S, cx);
    drawPeople(S, cx, env, 'water', lights);
    drawWater(S, env, cx, app.paused ? 0 : rdt, bot);
    drawShips(S, env, cx, app.paused ? 0 : rdt);
    drawDisasters(S, env, cx, rdt, lights);
    rocketLaunch(S, env, cx, app.paused ? 0 : rdt, lights);
    for (const a of S.animals) {
      const sx = Math.round(a.x * Z) - cx;
      if (sx < -20 || sx > W + 20) continue;
      if (a.kind === 'bear') { P.bear(sg, sx, walkY(S, a.x), a.dir, fx.t, a.walk, a.rear && S.elapsed - a.rear < 1.2, a.hurtT > 0, a.id); continue; }
      P.animal(sg, a.kind, sx, walkY(S, a.x), a.dir, fx.t, a.walk, a.id, a.graze && !a.flee);
    }
    drawTraffic(S, env, cx, app.paused ? 0 : rdt, lights);
    drawPeople(S, cx, env, 'land', lights);
    drawRaiders(S, cx, env, lights);
    if (S.merchant) {
      const M = S.merchant, sx = Math.round(M.x * Z) - cx;
      if (sx > -40 && sx < W + 40) P.merchant(sg, sx, walkY(S, M.x), M.look, M.dir, fx.t, M.walk, M.id);
    }
    drawVisitor(S, cx, env, lights);
    const eyes = [];
    for (const wf of S.wolves) {
      const sx = Math.round(wf.x * Z) - cx;
      if (sx < -20 || sx > W + 20) continue;
      const sp = Math.abs(wf.vx);
      const lunge = wf.lunge && S.elapsed - wf.lunge < 0.35;
      const pose = wf.howlT > 0 ? 'howl' : lunge ? 'run' : wf.act === 'stalk' && sp > 0.5 ? 'stalk' : sp > 14 ? 'run' : sp > 1.5 ? 'walk' :
        wf.act === 'sit' ? 'sit' : wf.act === 'sniff' ? 'sniff' : wf.act === 'eat' ? 'eat' : wf.act === 'lie' ? 'lie' : 'stand';
      P.wolf(sg, sx, walkY(S, wf.x) - (lunge ? 4 : 0), wf.dir, fx.t, pose, wf.hurtT > 0, wf.id, pose === 'lie' ? [] : eyes);
    }
    drawGrassFront(S, env, cx);
    drawSimFx(S, cx, env, app.paused ? 0 : rdt, lights);
    drawParticles(S, cx, app.paused ? 0 : rdt);
    if (!app.opts.nolight) applyLight(amb, lights);
    let shx = 0, shy = 0;
    if (S.quake && !app.paused) { const m = S.quake.mag * 4; shx = Math.round((Math.random() - 0.5) * m); shy = Math.round((Math.random() - 0.5) * m * 0.6); }
    g.drawImage(scene, shx, shy);
    drawMeteor(S, env, cx, lights);
    if (beams.length && env.isNight) {
      g.globalCompositeOperation = 'lighter';
      for (const bm of beams) {
        const dir = Math.cos(bm.a) >= 0 ? 1 : -1, k = Math.abs(Math.cos(bm.a));
        const gr = g.createLinearGradient(bm.x, bm.y, bm.x + dir * 300 * k, bm.y);
        gr.addColorStop(0, 'rgba(255,245,200,0.35)'); gr.addColorStop(1, 'rgba(255,245,200,0)');
        g.fillStyle = gr;
        g.beginPath(); g.moveTo(bm.x, bm.y); g.lineTo(bm.x + dir * 300 * k, bm.y - 16); g.lineTo(bm.x + dir * 300 * k, bm.y + 16); g.closePath(); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    }

    if (torchBeams.length && env.light < 0.35) {
      g.globalCompositeOperation = 'lighter';
      for (const bm of torchBeams) {
        const len = 80, a = bm.led ? 0.3 : 0.22;
        const gr = g.createLinearGradient(bm.x, bm.y, bm.x + bm.d * len, bm.y);
        const c = bm.led ? '225,240,255' : '255,225,150';
        gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = gr;
        g.beginPath(); g.moveTo(bm.x, bm.y); g.lineTo(bm.x + bm.d * len, bm.gy - 1); g.lineTo(bm.x + bm.d * len, bm.y - 12); g.closePath(); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    }
    torchBeams.length = 0;
    const dark = 1 - env.light;
    if (dark > 0.05 && !app.opts.nolight) {
      g.globalCompositeOperation = 'lighter';
      for (const L of lights) {
        if (!L.glow) continue;
        const r = L.r * 0.5;
        const gr = g.createRadialGradient(L.x, L.y, 0, L.x, L.y, r);
        gr.addColorStop(0, `rgba(255,150,70,${(0.22 * dark).toFixed(3)})`);
        gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr;
        g.fillRect(L.x - r, L.y - r, r * 2, r * 2);
      }
      g.globalCompositeOperation = 'source-over';
    }
    g.fillStyle = env.light < 0.5 ? '#ffe060' : '#1a1a1a';
    for (const e of eyes) g.fillRect(e.x, e.y, 1, 1);
    drawFireflies(S, env, cx, app.paused ? 0 : rdt);
    drawEventSky(S, env, cx, rdt, lights);
    drawFog(S, env, cx, amb);
    drawIcons(S, cx);
    drawWeather(S, env, rdt, amb, app.paused, cx);
    drawHail(S, rdt, app.paused);
    drawOverlay(S, env, cx, app, E.ui.selected());
  }

  E.render = {
    Z,
    init(canvas, overlay) { cv = canvas; ov = overlay; og = ov.getContext('2d'); },
    resize(w) {
      W = w;
      cv.width = W; cv.height = H;
      g = ctx2(cv);
      scene = mk(W, H); sg = ctx2(scene);
      mask = mk(W, H); mg = ctx2(mask);
      light = mk(W, H); lg = ctx2(light);
      stars = null;
    },
    reset() {
      terrain = null; terrainKey = ''; terrainVer = -1; sprites.clear(); stars = null;
      for (const k of ['rain', 'snow', 'smoke', 'splash', 'jumps', 'birds', 'flies', 'meteors', 'bubbles', 'bolts', 'arrows', 'skips', 'debris', 'rings', 'hail', 'embers']) fx[k].length = 0;
      fx.falls = {}; fx.rainbow = 0;
      traffic.road.length = 0; traffic.train = null; traffic.plane = null; traffic.rocket = null; traffic.ship = null; traffic.robots.length = 0; traffic.drones.length = 0;
      spanCache = null;
    },
    draw,
  };
})(window.EVO);
