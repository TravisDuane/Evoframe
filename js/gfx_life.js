'use strict';
// Hi-res people, animals, furniture and icons.
(function (E) {
  const P = E.spr;
  const { px, H, sh, disc, ellipse, line } = P;

  // ---------- People ----------
  const TOOL = {
    axe: (c, x, y, a, d) => { const ex = x + Math.cos(a) * 7 * d, ey = y + Math.sin(a) * 7; line(c, x, y, ex, ey, '#7a5230', 1); px(c, Math.round(ex) - 1, Math.round(ey) - 1, 3, 3, '#a8a8b0'); px(c, Math.round(ex) - 1, Math.round(ey) - 1, 1, 3, '#d0d0d8'); },
    pick: (c, x, y, a, d) => { const ex = x + Math.cos(a) * 7 * d, ey = y + Math.sin(a) * 7; line(c, x, y, ex, ey, '#7a5230', 1); line(c, ex - 3, ey + 1, ex + 3, ey - 1, '#9a9aa2', 1); },
    hammer: (c, x, y, a, d) => { const ex = x + Math.cos(a) * 5 * d, ey = y + Math.sin(a) * 5; line(c, x, y, ex, ey, '#7a5230', 1); px(c, Math.round(ex) - 1, Math.round(ey) - 1, 3, 2, '#7a7a82'); },
    hoe: (c, x, y, a, d) => { const ex = x + Math.cos(a) * 10 * d, ey = y + Math.sin(a) * 10; line(c, x - Math.cos(a) * 3 * d, y - Math.sin(a) * 3, ex, ey, '#8a6440', 1); px(c, Math.round(ex), Math.round(ey), 2, 3, '#8a8a92'); },
    knife: (c, x, y, a, d) => { px(c, x + d, y - 1, 2, 1, '#c8c8d0'); },
    spear: (c, x, y, a, d) => { const ex = x + Math.cos(a) * 12 * d, ey = y + Math.sin(a) * 12; line(c, x - Math.cos(a) * 5 * d, y - Math.sin(a) * 5, ex, ey, '#8a6440', 1); px(c, Math.round(ex) - 1, Math.round(ey) - 1, 2, 2, '#b8b8c0'); },
    club: (c, x, y, a, d) => { const ex = x + Math.cos(a) * 7 * d, ey = y + Math.sin(a) * 7; line(c, x, y, ex, ey, '#6a4426', 2); },
    sword: (c, x, y, a, d) => { const ex = x + Math.cos(a) * 9 * d, ey = y + Math.sin(a) * 9; px(c, x - 1, y, 3, 1, '#8a6a30'); line(c, x, y, ex, ey, '#d0d4dc', 1); },
    bow: (c, x, y, a, d) => { for (let i = -5; i <= 5; i++) px(c, x + d * Math.round(2 - (i * i) / 12), y + i, 1, 1, '#7a5230'); line(c, x, y - 5, x, y + 5, 'rgba(230,230,220,0.8)'); },
    gun: (c, x, y, a, d) => { line(c, x - d * 3, y + 1, x + d * 9, y - 1, '#4a3a2a', 2); px(c, x + d * 6, y - 1, d > 0 ? 4 : 4, 1, '#5a5a62'); },
    shovel: (c, x, y, a, d) => { const ex = x + Math.cos(a) * 10 * d, ey = y + Math.sin(a) * 10; line(c, x, y, ex, ey, '#8a6440', 1); px(c, Math.round(ex) - 1, Math.round(ey), 3, 3, '#8a8a92'); },
  };
  P.TOOLS = TOOL;
  function arm(c, sx0, sy0, a, d, len, sleeve, skin) {
    const hx = sx0 + Math.cos(a) * len * d, hy = sy0 + Math.sin(a) * len;
    const mx = sx0 + Math.cos(a) * len * 0.55 * d, my = sy0 + Math.sin(a) * len * 0.55;
    line(c, sx0, sy0, mx, my, sleeve, 2);
    line(c, mx, my, hx, hy, skin, 2);
    return [Math.round(hx), Math.round(hy)];
  }
  // o: {ay, dir, pose, t, id, carry, bucket, hurt, walk, sex, tool, cloak}
  function person(c, sx, gy, L, o) {
    const ay = o.ay, d = o.dir >= 0 ? 1 : -1, t = o.t || 0, id = o.id || 0;
    // Drunk people sway on their feet; the starving look pale
    if (o.drunk && o.pose !== 'sleep') sx += Math.round(Math.sin(t * 2.3 + id) * 1.6);
    const skin = o.gaunt ? E.css(E.mix(L.skin, '#b8b4a0', 0.35)) : L.skin, skinD = sh(skin, 0.8);
    const hair = ay > 55 ? '#d0d0d0' : ay > 45 ? E.css(E.mix(L.hair, '#b0b0b0', 0.5)) : L.hair;
    // Work and weather clothes: a white bee suit, pale linen for the heat
    let shirt0 = L.shirt, pants0 = L.pants;
    if (o.outfit === 'beesuit') { shirt0 = '#ece8dc'; pants0 = '#dcd8cc'; }
    else if (o.outfit === 'linen') shirt0 = E.css(E.mix(L.shirt, '#f4ecd8', 0.6));
    else if (o.outfit === 'robe') { shirt0 = '#e8e0c8'; pants0 = '#d8d0b8'; }
    // Swimwear: bare legs, trunks or a swimsuit in a bright colour
    const suit = ['#d83a4a', '#2a7ad8', '#e8b830', '#2a9a6a', '#9a4ad8'][id % 5];
    if (o.outfit === 'swim') { shirt0 = o.sex === 'M' ? skin : suit; pants0 = skin; }
    const shirt = o.hurt ? '#ff4a4a' : shirt0, shirtD = sh(shirt, 0.72), shirtL = sh(shirt, 1.2);
    const pants = pants0, pantsD = sh(pants, 0.7);
    if (o.pose === 'sleep') {
      const len = ay < 5 ? 10 : ay < 12 ? 14 : 20;
      const x0 = sx - (len >> 1);
      px(c, x0 - 3, gy - 3, 5, 3, '#d8d0c0');
      px(c, x0 + 2, gy - 5, len - 2, 4, o.blanket || '#8a5a3a'); px(c, x0 + 2, gy - 5, len - 2, 1, sh(o.blanket || '#8a5a3a', 1.25));
      for (let i = x0 + 4; i < x0 + len; i += 4) px(c, i, gy - 4, 1, 3, sh(o.blanket || '#8a5a3a', 0.8));
      px(c, x0 - 2, gy - 7, 5, 5, skin); px(c, x0 - 2, gy - 7, 5, 2, hair); px(c, x0 + 1, gy - 5, 1, 1, '#2a1a10');
      return;
    }
    const child = ay < 12, tod = ay < 4;
    const sitting = o.pose === 'sit';
    let legH = tod ? 3 : child ? 5 : 7;
    const bodyH = (tod ? 4 : child ? 6 : 8) + (!child && L.height > 0.65 ? 1 : 0);
    const headH = tod ? 5 : 6, headW = tod ? 5 : 6;
    let bob = 0;
    // Eight-step walk cycle (faster and longer strides when running)
    const run = !!o.run;
    const walkF = o.walk ? Math.floor(t * (run ? 16 : 10) + id) % 8 : -1;
    const STRIDE = [-2, -1, 0, 1, 2, 1, 0, -1];
    if (walkF >= 0 && (walkF === 2 || walkF === 6)) bob = -1;
    if (o.pose === 'dance' || o.pose === 'panic') bob = Math.floor(t * (o.pose === 'panic' ? 12 : 6) + id) % 2 ? -2 : 0;
    if (o.pose === 'drown') bob = Math.floor(t * 5 + id) % 2 ? -2 : 0;
    if (sitting) legH = 3;
    const stoop = ay > 62 ? d : run ? d : o.mood === 'sad' ? d : 0;
    if (o.mood === 'sad' && !o.walk && !sitting) bob += 1; // slumped
    const top = gy - 2 - legH - bodyH - headH + bob;
    const bx = sx - 3;
    const shoulderY = top + headH + 1;
    // Arms: back arm first
    const len = tod ? 3 : child ? 5 : 7;
    let backA = 1.5, frontA = 1.45;
    if (walkF >= 0) { const sw = STRIDE[walkF] * (run ? 0.38 : 0.22); backA = 1.5 - sw; frontA = 1.5 + sw; }
    const tw = Math.floor(t * (o.pose === 'fight' ? 7 : 3.5) + id) % 2;
    let tool = o.tool;
    switch (o.pose) {
      case 'chop': case 'work': case 'fight': frontA = tw ? -2.1 : 0.55; backA = tw ? -1.7 : 0.9; break;
      case 'dig': { const k = (t * 1.6 + id * 0.3) % 1; frontA = k < 0.5 ? 0.3 + k * 1.6 : 1.1 - (k - 0.5) * 1.6; backA = frontA + 0.3; tool = 'shovel'; break; }
      case 'punch': { const k = o.punch != null ? Math.min(1, o.punch * 4) : 1; frontA = k < 1 ? 0.05 : 0.9; backA = -0.6 + (Math.floor(t * 3 + id) % 2) * 0.3; tool = null; break; }
      case 'swim': frontA = (t * 4 + id) % 6.283 - 3.2; backA = frontA + 3.14; tool = null; break;
      case 'drown': frontA = Math.floor(t * 8 + id) % 2 ? -1.9 : -1.2; backA = Math.floor(t * 8 + id) % 2 ? -1.3 : -2; tool = null; break;
      case 'pick': frontA = -1.5 + Math.sin(t * 3 + id) * 0.25; backA = -1.25; tool = null; break;
      case 'eat': frontA = Math.floor(t * 0.8 + id) % 3 === 0 ? -0.9 : 0.6; backA = 1.1; tool = null; break;
      case 'throw': { const k = o.throwK == null ? 1 : o.throwK; frontA = k < 0.3 ? 2.6 : k < 0.6 ? 0.2 : 1.4; tool = null; break; }
      case 'aim': frontA = -0.15; backA = -0.05; break;
      case 'wave': frontA = -1.6 + (Math.floor(t * 4) % 2) * 0.5; break;
      case 'craft': frontA = 0.4 + tw * 0.25; backA = 0.6; break;
      case 'panic': frontA = -1.7 + (Math.floor(t * 12 + id) % 2) * 0.6; backA = -1.4 - (Math.floor(t * 12 + id) % 2) * 0.6; tool = null; break;
      case 'dance': frontA = Math.floor(t * 4 + id) % 2 ? -1.5 : 1.2; backA = Math.floor(t * 4 + id) % 2 ? 1.2 : -1.5; tool = null; break;
      case 'cheer': frontA = -1.4; backA = -1.8; break;
      case 'fish': frontA = 0.15; backA = 0.3; tool = null; break;
      case 'spear': frontA = -0.2; backA = 0.6; tool = 'spear'; break;
      case 'sit': frontA = 0.9; backA = 1.1; break;
    }
    if (o.carry && o.carry !== 'water' && o.carry !== 'body') { frontA = -1.4; backA = -1.4; }
    if (o.carry === 'body') { frontA = -0.9; backA = -1.1; }
    if (o.bucket) frontA = 1.3;
    const sxs = bx + 3 + (d > 0 ? 0 : -1);
    arm(c, sxs - d, shoulderY, backA, d, len, shirtD, skinD);
    // Legs
    if (sitting) {
      px(c, bx + 1, gy - 4, 5, 3, pants); px(c, bx + 1 + (d > 0 ? 4 : -3), gy - 4, 4, 2, pants);
      px(c, bx + (d > 0 ? 8 : -3), gy - 4, 2, 4, pantsD); px(c, bx + (d > 0 ? 8 : -4), gy - 1, 3, 1, '#3a2a1e');
    } else {
      const s = walkF >= 0 ? Math.round(STRIDE[walkF] * (run ? 1.4 : 1)) : 0;
      const ly = gy - 2 - legH + bob;
      // The leg swinging forward lifts its foot a little
      const liftB = walkF >= 0 && s < 0 && walkF < 4 ? 1 : 0, liftF = walkF >= 0 && s > 0 && walkF >= 4 ? 1 : 0;
      px(c, bx + 1 - s, ly, 2, legH - liftB, pantsD); px(c, bx + 3 + s, ly, 2, legH - liftF, pants);
      px(c, bx + 1 - s + (d > 0 ? 0 : -1), gy - 2 - liftB, 3, 2, '#3a2a1e'); px(c, bx + 3 + s + (d > 0 ? 0 : -1), gy - 2 - liftF, 3, 2, '#4a3426');
    }
    // Body
    const by = top + headH;
    px(c, bx, by, 6, bodyH, shirt);
    px(c, d > 0 ? bx : bx + 5, by, 1, bodyH, shirtD);
    px(c, d > 0 ? bx + 4 : bx + 1, by + 1, 1, bodyH - 2, shirtL);
    if (!tod) px(c, bx, by + bodyH - 2, 6, 1, '#5a3a22');
    px(c, bx + 2, by, 2, 1, skinD);
    if (o.outfit === 'swim') px(c, bx, by + bodyH - 2, 6, 3, suit);
    else if (L.dress && !tod && !sitting) { px(c, bx - 1, by + bodyH - 1, 8, 4, shirt); px(c, bx - 1, by + bodyH + 2, 8, 1, shirtD); }
    if (o.fur && !tod) {
      // A fur-lined winter coat, pale trim at the collar and hem
      px(c, bx - 1, by, 8, bodyH + 2, '#7a5a3a'); px(c, d > 0 ? bx - 1 : bx + 6, by, 1, bodyH + 2, '#5a4028');
      px(c, bx - 1, by, 8, 2, '#e8e0d0'); px(c, bx - 1, by + bodyH + 1, 8, 1, '#e8e0d0');
    } else if (o.cloak && !tod) { px(c, d > 0 ? bx - 1 : bx + 4, by, 3, bodyH + 3, '#6a5a48'); px(c, bx, by, 6, 2, '#7a6a56'); }
    if (o.outfit === 'apron' && !tod) { px(c, bx + 1, by + 2, 4, bodyH + 1, '#f0f0e8'); px(c, bx + 1, by + 2, 4, 1, '#d8d8d0'); }
    if (o.outfit === 'leather' && !tod) { px(c, bx + 1, by + 1, 4, bodyH, '#5a3a22'); }
    // Front arm and tool
    const [hx, hy] = arm(c, sxs + d, shoulderY, frontA, d, len, shirt, skin);
    if (tool && TOOL[tool] && !o.carry) TOOL[tool](c, hx, hy, frontA, d);
    if (o.pose === 'fish') { const tx = hx + d * 10, ty = hy - 8; line(c, hx, hy, tx, ty, '#6a4a2e'); line(c, tx, ty, tx + d * 2, gy + 2, 'rgba(230,230,230,0.6)'); }
    if (o.bucket) { px(c, hx - 1, hy + 1, 4, 4, '#4a6a9a'); px(c, hx - 1, hy + 1, 4, 1, '#8ab8e8'); px(c, hx, hy - 1, 2, 1, '#3a3a3a'); }
    // Head
    const hxl = sx - 3 + stoop;
    px(c, hxl, top, headW, headH, skin);
    px(c, d > 0 ? hxl : hxl + headW - 1, top + 1, 1, headH - 1, skinD);
    px(c, d > 0 ? hxl + headW : hxl - 1, top + 2, 1, 2, skin);
    const ex = d > 0 ? hxl + headW - 2 : hxl + 1;
    // Blink every few seconds
    const blink = ((t * 0.7 + id * 0.37) % 4) < 0.1;
    px(c, ex, top + 2, 1, 1, blink ? skinD : '#1a120c');
    if (o.angry) px(c, ex - d, top + 1, 2, 1, '#2a1a10');
    if (!tod) px(c, ex, top + 1, 1, 1, sh(hair, 0.9));
    // Mouth shows how they feel: a smile, a frown, a grimace
    const mx = d > 0 ? hxl + headW - 2 : hxl + 1;
    if (o.mood === 'happy') { px(c, mx - (d > 0 ? 1 : 0), top + headH - 2, 2, 1, sh(skin, 0.6)); px(c, d > 0 ? mx + 1 : mx - 1, top + headH - 3, 1, 1, sh(skin, 0.6)); }
    else if (o.mood === 'sad') { px(c, mx - (d > 0 ? 1 : 0), top + headH - 1, 2, 1, sh(skin, 0.6)); px(c, ex, top + 3, 1, 1, '#6ab0f0'); }
    else if (o.mood === 'angry') { px(c, mx - (d > 0 ? 1 : 0), top + headH - 2, 2, 1, '#5a2a1a'); px(c, ex - d, top + 1, 2, 1, '#2a1a10'); }
    else px(c, mx, top + headH - 2, 1, 1, sh(skin, 0.7));
    // Hair
    px(c, hxl, top - 1, headW, 2, hair);
    px(c, d > 0 ? hxl : hxl + headW - 2, top, 2, 3, hair);
    if (L.hairStyle === 1) px(c, d > 0 ? hxl - 1 : hxl + headW - 1, top, 2, headH + (child ? 1 : 4), hair);
    if (L.hairStyle === 2 && !child) { px(c, d > 0 ? hxl : hxl + headW - 3, top - 3, 3, 2, hair); }
    if (o.hat && P.HATS && P.HATS[o.hat] && !child) P.HATS[o.hat](c, hxl, top, headW, d);
    if (o.sex === 'M' && ay > 22 && id % 3 === 0) { px(c, d > 0 ? hxl + 2 : hxl, top + headH - 2, 4, 3, hair); }
    if (ay > 62 && !sitting) line(c, hx + d, hy, hx + d * 2, gy - 1, '#7a5a3a');
    // Carried load above the head
    if (o.carry) {
      const cy = top - 5;
      if (o.carry === 'body') {
        // A body slung over the shoulders
        const BL = o.bodyLook || L;
        const bc = o.bodyStage === 'bones' ? '#e8e2d0' : o.bodyStage === 'rotten' ? E.css(E.mix(BL.shirt, '#6a7050', 0.5)) : BL.shirt;
        px(c, sx - 7, cy + 2, 14, 4, bc); px(c, sx - 7, cy + 2, 14, 1, sh(bc, 1.2));
        px(c, sx + d * 7 - (d > 0 ? 0 : 3), cy + 1, 4, 4, o.bodyStage === 'bones' ? '#f0ead8' : BL.skin);
        px(c, sx - d * 9 - (d > 0 ? 0 : 2), cy + 3, 3, 3, o.bodyStage === 'bones' ? '#e8e2d0' : BL.pants);
        return;
      }
      if (o.carry === 'animal-deer' || o.carry === 'animal-boar') {
        const col = o.carry === 'animal-deer' ? '#9a6a40' : '#4a3a2e';
        px(c, sx - 8, cy, 16, 4, col); px(c, sx - 8, cy, 16, 1, sh(col, 1.2)); px(c, sx + 6, cy - 2, 3, 3, col);
        px(c, sx - 6, cy + 4, 1, 3, sh(col, 0.7)); px(c, sx + 4, cy + 4, 1, 3, sh(col, 0.7));
      } else if (o.carry.indexOf('animal') === 0) {
        px(c, sx - 4, cy + 1, 8, 3, '#a89a88'); px(c, sx + 3, cy - 1, 1, 3, '#988a78');
      } else if (o.carry === 'wood') {
        for (let i = 0; i < 3; i++) { px(c, sx - 6, cy + i * 2, 12, 2, i % 2 ? '#7a5230' : '#6a4426'); px(c, sx - 6, cy + i * 2, 1, 2, '#b08a5a'); px(c, sx + 5, cy + i * 2, 1, 2, '#b08a5a'); }
      } else if (o.carry === 'water') {
        px(c, hx - 1, hy + 1, 4, 4, '#b06a40'); px(c, hx - 1, hy + 1, 4, 1, '#d08a58');
      } else {
        const col = o.carry === 'food' ? '#c83a3a' : o.carry === 'ore' ? '#3aa088' : o.carry === 'herbs' ? '#6aa040' : '#9a9a9a';
        px(c, sx - 4, cy + 2, 8, 4, '#a88a50'); px(c, sx - 4, cy + 2, 8, 1, '#c8a870');
        for (let i = 0; i < 3; i++) disc(c, sx - 2 + i * 2, cy + 1, 1, col);
      }
    }
  }

  // ---------- Animals ----------
  function animal(c, kind, sx, gy, dir, t, walking, id, graze) {
    const d = dir >= 0 ? 1 : -1;
    const f = walking ? Math.floor(t * 9 + id) % 4 : 0;
    switch (kind) {
      case 'rabbit': {
        const hop = walking && f % 2 ? 3 : 0;
        const y = gy - hop;
        P.shadow(c, sx, gy, 4, 0.18);
        ellipse(c, sx, y - 4, 4, 3, '#a89a88'); px(c, sx - 3, y - 3, 6, 2, '#b8aa98');
        disc(c, sx + d * 4, y - 6, 2, '#a89a88');
        px(c, sx + d * 3, y - 11, 1, 4, '#988a78'); px(c, sx + d * 4, y - 11, 1, 4, '#c8a8a0');
        px(c, sx + d * 5, y - 7, 1, 1, '#1a1a1a'); px(c, sx + d * 6, y - 6, 1, 1, '#d8a0a0');
        disc(c, sx - d * 4, y - 4, 1, '#ffffff');
        px(c, sx + d * 2, y - 1, 2, 1, '#988a78'); px(c, sx - d * 3, y - 1, 3, 1, '#988a78');
        break;
      }
      case 'deer': {
        const body = '#9a6a40', bl = '#b88a5a', bd = '#7a5030';
        P.shadow(c, sx, gy, 9, 0.18);
        ellipse(c, sx, gy - 13, 8, 4, body); px(c, sx - 7, gy - 11, 14, 2, bl); px(c, sx - 6, gy - 16, 12, 1, bd);
        const legs = walking ? [[-6, 4], [-4, -2], [4, 3], [6, -3]].map(([x, k]) => [x, [k, 0, -k, 0][f]]) : [[-6, 0], [-4, 0], [4, 0], [6, 0]];
        for (const [lx, k] of legs) { line(c, sx + lx, gy - 10, sx + lx + Math.round(k * 0.7), gy - 1, bd, 1); px(c, sx + lx + Math.round(k * 0.7), gy - 1, 1, 1, '#2a1a10'); }
        const nx = sx + d * 7;
        if (graze && !walking) {
          // Head down, grazing
          line(c, nx, gy - 13, nx + d * 4, gy - 5, body, 2);
          ellipse(c, nx + d * 6, gy - 4, 3, 2, body); px(c, nx + d * 5, gy - 5, 1, 1, '#1a1a1a'); px(c, nx + d * 3, gy - 8, 2, 2, bd);
          if (Math.floor(t * 2 + id) % 5 === 0) px(c, nx + d * 8, gy - 2, 1, 1, '#4a8a3a');
          disc(c, sx - d * 8, gy - 14, 1, '#f0e8d8');
          break;
        }
        line(c, nx, gy - 14, nx + d * 2, gy - 21, body, 2);
        ellipse(c, nx + d * 4, gy - 22, 3, 2, body); px(c, nx + d * 6, gy - 22, 1, 1, '#2a1a10');
        px(c, nx + d * 4, gy - 23, 1, 1, '#1a1a1a'); px(c, nx + d * 1, gy - 25, 2, 2, bd);
        if (id % 2) { line(c, nx + d * 3, gy - 24, nx + d * 2, gy - 31, '#e0d0b0'); line(c, nx + d * 2, gy - 28, nx - d * 1, gy - 31, '#e0d0b0'); line(c, nx + d * 3, gy - 27, nx + d * 6, gy - 30, '#e0d0b0'); }
        disc(c, sx - d * 8, gy - 14, 1, '#f0e8d8');
        break;
      }
      case 'boar': {
        const b = '#4a3a2e', bl = '#6a5444';
        P.shadow(c, sx, gy, 8, 0.2);
        ellipse(c, sx, gy - 7, 7, 4, b); px(c, sx - 6, gy - 11, 9, 2, '#2e241c');
        for (let i = -5; i < 4; i += 2) px(c, sx + i, gy - 12, 1, 1, '#2e241c');
        px(c, sx - 5, gy - 6, 10, 1, bl);
        const hx = sx + d * 7;
        ellipse(c, hx, gy - 7, 3, 3, b); px(c, hx + d * 3, gy - 7, 2, 2, '#8a6a5a'); px(c, hx + d * 2, gy - 5, 1, 2, '#f0f0e0');
        px(c, hx + d, gy - 9, 1, 1, '#1a1a1a'); px(c, hx - d, gy - 11, 2, 2, '#2e241c');
        for (const lx of [-4, -2, 3, 5]) px(c, sx + lx + (f % 2 && lx > 0 ? d : 0), gy - 3, 2, 3, '#2a2018');
        line(c, sx - d * 7, gy - 8, sx - d * 9, gy - 6, '#2e241c');
        break;
      }
      case 'turtle': {
        P.shadow(c, sx, gy, 6, 0.2);
        ellipse(c, sx, gy - 4, 6, 3, '#4a7a3a'); px(c, sx - 5, gy - 2, 10, 1, '#c8b880');
        for (const [ox, oy] of [[-3, -5], [0, -6], [3, -5], [-2, -3], [2, -3]]) px(c, sx + ox, gy + oy, 2, 1, '#3a5a2a');
        px(c, sx - 2, gy - 6, 4, 1, '#6a9a4a');
        disc(c, sx + d * 7, gy - 3, 1, '#8a9a6a'); px(c, sx + d * 8, gy - 4, 1, 1, '#1a1a1a');
        px(c, sx - 5, gy - 1, 2, 1, '#7a8a5a'); px(c, sx + 4, gy - 1, 2, 1, '#7a8a5a');
        break;
      }
      case 'lizard': {
        px(c, sx - 4, gy - 2, 8, 2, '#8a7a3a'); px(c, sx - 4, gy - 2, 8, 1, '#a89a50');
        px(c, sx + d * 4, gy - 3, 3, 2, '#8a7a3a'); px(c, sx + d * 6, gy - 3, 1, 1, '#1a1a1a');
        line(c, sx - d * 4, gy - 1, sx - d * 9, gy - 2 - (f % 2), '#7a6a30');
        for (const lx of [-2, 2]) px(c, sx + lx + (f % 2 ? 1 : 0), gy - 1, 1, 1, '#6a5a28');
        break;
      }
    }
  }
  // Wolf with a four-frame lope. pose: 'run' | 'stand' | 'howl'
  function wolf(c, sx, gy, dir, t, pose, hurt, id, eyes) {
    const d = dir >= 0 ? 1 : -1;
    const base = hurt ? '#b85a5a' : ['#6e6e78', '#7c766c', '#5c5c64', '#8a8a92'][id % 4];
    const dark = sh(base, 0.68), light = sh(base, 1.28), belly = sh(base, 1.5), paw = sh(base, 0.5);
    // R: a rectangle given in wolf space (ox to the right = forwards), mirrored when facing left
    const R = (ox, oy, w, h, col) => px(c, d > 0 ? sx + ox : sx - ox - w + 1, oy, w, h, col);
    P.shadow(c, sx, gy, 11, 0.22);
    if (pose === 'lie') {
      // Curled up asleep, nose on paws, flank rising and falling
      const br = Math.floor(t * 0.8 + id) % 2;
      R(-10, gy - 6 - br, 18, 5 + br, base); R(-10, gy - 6 - br, 18, 1, dark); R(-8, gy - 2, 14, 1, belly);
      R(6, gy - 6, 6, 5, base); R(10, gy - 4, 4, 2, base); R(13, gy - 4, 1, 1, '#1a1a1a'); R(6, gy - 8, 2, 2, dark);
      R(-13, gy - 3, 6, 2, base); R(-14, gy - 2, 3, 1, light);
      R(9, gy - 5, 1, 1, '#1a1a1a');
      return;
    }
    let f = 0, bob = 0;
    if (pose === 'run') { f = Math.floor(t * 13 + id) % 4; bob = [0, -2, -1, -3][f]; }
    else if (pose === 'walk' || pose === 'stalk') { f = Math.floor(t * (pose === 'stalk' ? 4 : 7) + id) % 4; bob = f % 2 ? -1 : 0; }
    const y = gy + bob + (pose === 'stalk' ? 3 : 0);
    const sitting = pose === 'sit' || pose === 'howl';
    if (sitting) {
      // Haunches on the ground, straight front legs, chest up
      for (let k = 0; k < 9; k++) R(-8 + k, y - 4 - Math.round(k * 1.2), 6, 5 + Math.round(k * 0.4), base);
      R(-8, y - 4, 7, 4, dark); R(-9, y - 2, 4, 2, paw);
      R(-6, y - 7, 5, 3, light);
      R(3, gy - 9, 2, 9, base); R(5, gy - 9, 2, 9, dark); R(3, gy - 1, 3, 1, paw); R(5, gy - 1, 3, 1, paw);
      R(2, y - 16, 6, 7, base); R(4, y - 13, 3, 5, belly); R(1, y - 17, 4, 2, dark);
      // Tail curled round the feet
      R(-12, y - 3, 5, 2, base); R(-13, y - 2, 3, 2, dark); R(-14, y - 1, 2, 1, light);
    } else {
      // Legs: [x offset, phase] for back far, back near, front far, front near
      const swing = pose === 'run' ? [[-3, 2, -2, 3], [0, 0, 0, 0], [3, -2, 2, -3], [1, -1, 1, -1]][f]
        : pose === 'walk' || pose === 'stalk' ? [[-2, 1, 2, -1], [-1, 0, 1, 0], [2, -1, -2, 1], [1, 0, -1, 0]][f] : [0, 0, 0, 0];
      const legs = [[-7, dark], [-5, base], [5, dark], [7, base]];
      legs.forEach(([lx, col], i) => {
        const k = swing[i];
        R(lx, y - 10, 2, 4, col);
        line(c, d > 0 ? sx + lx : sx - lx - 1, y - 6, d > 0 ? sx + lx + k : sx - lx - 1 - k, gy - 2, col, 2);
        R(lx + k, gy - 1, 3, 1, paw);
      });
      // Body: dark saddle on the back, lighter belly
      R(-7, y - 16, 13, 1, dark);
      R(-9, y - 15, 17, 2, dark);
      R(-9, y - 13, 18, 3, base);
      R(-8, y - 10, 16, 1, belly);
      R(-6, y - 9, 11, 1, belly);
      // Neck and chest ruff
      R(6, y - 17, 4, 7, base); R(8, y - 12, 2, 3, belly); R(6, y - 18, 3, 1, dark);
      // Tail: hangs when still, streams out when running
      if (pose === 'run') { R(-14, y - 15, 6, 3, base); R(-16, y - 14, 3, 2, base); R(-17, y - 14, 2, 2, light); R(-14, y - 15, 6, 1, dark); }
      else if (pose === 'walk') { R(-12, y - 14, 4, 3, base); R(-14, y - 12, 3, 3, base); R(-15, y - 10, 2, 3, light); }
      else if (pose === 'stalk') { R(-13, y - 13, 5, 2, base); R(-15, y - 12, 3, 2, light); }
      else { const wag = Math.floor(t * 5 + id) % 2; R(-11, y - 14, 3, 3, base); R(-12 - wag, y - 11, 3, 4, base); R(-12 - wag, y - 8, 2, 3, light); }
    }
    // Head
    let hx, hy;
    if (pose === 'howl') {
      hx = 4; hy = y - 25;
      R(hx, hy, 5, 7, base); R(hx + 1, hy - 4, 3, 4, base); R(hx + 2, hy - 5, 2, 1, '#1a1a1a');
      R(hx - 1, hy + 1, 2, 3, dark); R(hx + 3, hy + 6, 2, 1, dark);
      eyes.push({ x: d > 0 ? sx + hx + 3 : sx - hx - 4, y: hy + 3 });
      return;
    }
    if (pose === 'sniff') { hx = 9; hy = y - 11; }
    else if (pose === 'eat') { hx = 9; hy = y - 9 + (Math.floor(t * 3 + id) % 3 === 0 ? -2 : 0); }
    else if (pose === 'stalk') { hx = 9; hy = y - 17; }
    else if (sitting) { hx = 4; hy = y - 23; }
    else { hx = 8; hy = y - 21; }
    R(hx, hy + 1, 6, 5, base); R(hx, hy + 1, 6, 1, light);
    R(hx + 5, hy + 3, 4, 2, base); R(hx + 5, hy + 5, 3, 1, belly); R(hx + 8, hy + 3, 1, 1, '#1a1a1a');
    R(hx, hy - 2, 2, 3, dark); R(hx + 2, hy - 1, 2, 2, dark); R(hx + 1, hy - 1, 1, 1, sh(base, 1.4));
    R(hx + 3, hy + 2, 1, 1, '#1a1a1a');
    if ((pose === 'run' && f % 2) || pose === 'stalk') R(hx + 6, hy + 6, 2, 1, '#c84a5a');
    if (pose === 'eat') R(hx + 6, hy + 6, 3, 1, '#9a2a2a');
    // Ears flick now and then
    if (Math.floor(t * 0.9 + id * 1.7) % 7 === 0) R(hx, hy - 3, 1, 1, dark);
    eyes.push({ x: d > 0 ? sx + hx + 3 : sx - hx - 4, y: hy + 2 });
  }
  function livestock(c, kind, sx, gy, dir, f) {
    const d = dir >= 0 ? 1 : -1;
    if (kind === 'chicken') {
      const peck = f ? 1 : 0;
      ellipse(c, sx, gy - 5, 3, 2, '#ece4d4'); px(c, sx - d * 3, gy - 8, 2, 3, '#e0d8c8');
      px(c, sx + d * 3, gy - 8 + peck * 2, 2, 3, '#ece4d4'); px(c, sx + d * 3, gy - 9 + peck * 2, 1, 1, '#d83a3a');
      px(c, sx + d * 5, gy - 7 + peck * 2, 1, 1, '#e8a030'); px(c, sx + d * 4, gy - 8 + peck * 2, 1, 1, '#1a1a1a');
      px(c, sx - 1, gy - 2, 1, 2, '#e8a030'); px(c, sx + 1, gy - 2, 1, 2, '#e8a030');
      return;
    }
    const wool = kind === 'sheep';
    const body = wool ? '#ece6da' : '#8a7058';
    P.shadow(c, sx, gy, 6, 0.18);
    if (wool) { for (const [ox, oy] of [[-3, -8], [0, -9], [3, -8], [-4, -6], [4, -6], [0, -6]]) disc(c, sx + ox, gy + oy, 2, ox < 0 ? '#f4eee4' : '#d8d2c6'); }
    else { ellipse(c, sx, gy - 7, 5, 3, body); px(c, sx - 4, gy - 9, 8, 1, sh(body, 1.2)); }
    px(c, sx + d * 5, gy - 11, 3, 4, wool ? '#3a3030' : body); px(c, sx + d * 7, gy - 10, 1, 1, wool ? '#ece6da' : '#1a1a1a');
    if (!wool) { line(c, sx + d * 5, gy - 11, sx + d * 3, gy - 14, '#d8c8a8'); px(c, sx + d * 6, gy - 7, 1, 2, '#d8d0c0'); }
    for (const lx of [-3, -1, 2, 4]) px(c, sx + lx + (f && lx > 0 ? d : 0), gy - 4, 1, 4, '#3a3030');
  }
  function merchant(c, sx, gy, L, dir, t, walk, id) {
    const d = dir >= 0 ? 1 : -1;
    const f = walk ? Math.floor(t * 9) % 4 : 0;
    const dx = sx - d * 16;
    P.shadow(c, dx, gy, 9, 0.2);
    ellipse(c, dx, gy - 11, 8, 4, '#7a6a5a'); px(c, dx - 7, gy - 14, 14, 1, '#8a7a6a');
    for (const [lx, k] of [[-6, 2], [-4, -2], [4, 2], [6, -2]]) line(c, dx + lx, gy - 8, dx + lx + (walk ? [k, 0, -k, 0][f] : 0), gy - 1, '#4a3a2e');
    line(c, dx + d * 7, gy - 12, dx + d * 9, gy - 18, '#7a6a5a', 2); ellipse(c, dx + d * 11, gy - 19, 3, 2, '#7a6a5a');
    px(c, dx + d * 9, gy - 24, 1, 4, '#6a5a4a'); px(c, dx + d * 11, gy - 24, 1, 4, '#6a5a4a'); px(c, dx + d * 12, gy - 20, 1, 1, '#1a1a1a');
    line(c, dx - d * 8, gy - 12, dx - d * 9, gy - 6, '#5a4a3a');
    px(c, dx - 6, gy - 20, 12, 6, '#a84a30'); px(c, dx - 6, gy - 20, 12, 1, '#c86a48'); px(c, dx - 4, gy - 23, 8, 3, '#d8b040'); px(c, dx - 7, gy - 15, 3, 5, '#6a4a2e'); px(c, dx + 4, gy - 15, 3, 5, '#6a4a2e');
    line(c, dx + d * 9, gy - 18, sx - d * 2, gy - 12, '#a89070');
    person(c, sx, gy, L, { ay: 40, dir, pose: 'stand', t, id, walk, sex: 'M', cloak: true });
    px(c, sx - d * 4 - (d > 0 ? 2 : 0), gy - 20, 4, 8, '#6a4a2e'); px(c, sx - d * 4 - (d > 0 ? 2 : 0), gy - 20, 4, 1, '#8a6a45');
  }
  function boat(c, sx, wy, L, t, rower) {
    const bob = Math.floor(t * 2) % 2;
    const y = wy + bob;
    for (let i = -12; i <= 12; i++) {
      const depth = Math.round(3 - Math.abs(i) / 6);
      px(c, sx + i, y - 2, 1, Math.max(1, depth), Math.abs(i) > 10 ? '#5a3a22' : '#7a5230');
    }
    px(c, sx - 12, y - 3, 25, 1, '#9a7048'); px(c, sx - 14, y - 4, 3, 1, '#7a5230'); px(c, sx + 12, y - 4, 3, 1, '#7a5230');
    px(c, sx - 13, y + 1, 26, 1, 'rgba(255,255,255,0.35)');
    if (rower) {
      person(c, sx, y - 2, L, { ay: 30, dir: 1, pose: 'sit', t, id: 1 });
      const oar = Math.floor(t * 3) % 2;
      line(c, sx + 2, y - 9, sx + 10, y + 1 - oar * 3, '#8a6a45');
    }
  }

  // ---------- Bear ----------
  function bear(c, sx, gy, dir, t, walk, rear, hurt, id) {
    const d = dir >= 0 ? 1 : -1;
    const base = hurt ? '#b85a4a' : '#5a3e2a', dark = sh(base, 0.7), light = sh(base, 1.3);
    const R = (ox, oy, w, h, col) => px(c, d > 0 ? sx + ox : sx - ox - w + 1, oy, w, h, col);
    P.shadow(c, sx, gy, 14, 0.25);
    if (rear) {
      // Up on its hind legs, roaring
      R(-6, gy - 30, 12, 26, base); R(-6, gy - 30, 3, 26, dark); R(-3, gy - 24, 7, 10, light);
      R(-5, gy - 4, 4, 4, dark); R(2, gy - 4, 4, 4, dark);
      R(4, gy - 30, 8, 4, base); R(10, gy - 32, 3, 3, base); R(-2, gy - 30, 5, 3, base);
      R(-1, gy - 39, 10, 9, base); R(7, gy - 36, 4, 3, light); R(8, gy - 34, 3, 2, '#c84a4a');
      R(0, gy - 41, 2, 2, dark); R(6, gy - 41, 2, 2, dark); R(6, gy - 37, 1, 1, '#1a1a1a');
      return;
    }
    const f = walk ? Math.floor(t * 5 + id) % 4 : 0;
    const sw = walk ? [[-2, 2], [0, 0], [2, -2], [0, 0]][f] : [0, 0];
    R(-12, gy - 19, 24, 12, base); R(-11, gy - 20, 18, 2, dark); R(-12, gy - 9, 24, 2, dark); R(-4, gy - 22, 8, 3, base);
    for (const [lx, k] of [[-11, sw[0]], [-6, -sw[0]], [5, sw[1]], [9, -sw[1]]]) { R(lx + k, gy - 8, 4, 8, dark); R(lx + k, gy - 1, 5, 1, '#2a1a10'); }
    R(10, gy - 20, 8, 9, base); R(16, gy - 16, 4, 4, light); R(19, gy - 15, 1, 2, '#1a1a1a'); R(11, gy - 22, 2, 2, dark); R(15, gy - 22, 2, 2, dark); R(14, gy - 18, 1, 1, '#1a1a1a');
    R(-14, gy - 17, 3, 3, base);
  }
  // ---------- The dead ----------
  // A person lying where they fell. stage: fresh | rotten | bones
  function corpse(c, sx, gy, L, stage, dir, t, id) {
    const d = dir >= 0 ? 1 : -1;
    if (stage === 'bones') {
      const bone = '#e8e2d0', bd = '#b8b2a0';
      px(c, sx - d * 9 - 2, gy - 4, 5, 4, bone); px(c, sx - d * 9 - 1, gy - 3, 1, 1, '#2a2420'); px(c, sx - d * 9 + 1, gy - 3, 1, 1, '#2a2420');
      px(c, sx - 6, gy - 2, 12, 1, bone);
      for (let i = -4; i <= 2; i += 2) px(c, sx + i, gy - 4, 1, 3, bd);
      px(c, sx + d * 6, gy - 2, 6, 1, bone); px(c, sx + d * 6, gy - 1, 6, 1, bd);
      px(c, sx - 3, gy - 1, 7, 1, sh(L.shirt, 0.5));
      return;
    }
    const rot = stage === 'rotten';
    const tint = (col) => (rot ? E.css(E.mix(col, '#5e6a48', 0.45)) : col);
    const shirt = tint(L.shirt), pants = tint(L.pants), skin = tint(L.skin);
    P.shadow(c, sx, gy, 10, 0.2);
    px(c, sx - d * 9 - 3, gy - 5, 5, 5, skin); px(c, sx - d * 9 - 3, gy - 6, 5, 2, L.hair);
    px(c, sx - d * 9 - 1, gy - 3, 1, 1, '#2a1a10');
    px(c, sx - 5, gy - 5, 9, 5, shirt); px(c, sx - 5, gy - 5, 9, 1, sh(shirt, 1.2));
    px(c, sx + d * 4 - (d > 0 ? 0 : 6), gy - 4, 7, 4, pants);
    px(c, sx + d * 10 - (d > 0 ? 0 : 2), gy - 3, 3, 3, '#3a2a1e');
    px(c, sx - 2, gy - 1, 4, 1, skin);
    if (stage !== 'fresh') {
      // Flies buzzing about
      for (let i = 0; i < 4; i++) px(c, Math.round(sx + Math.sin(t * 7 + i * 2 + id) * 8), Math.round(gy - 8 + Math.cos(t * 9 + i * 3) * 3), 1, 1, '#1a1a1a');
    }
  }
  const CARCASS_COL = { rabbit: '#a89a88', deer: '#9a6a40', boar: '#4a3a2e', lizard: '#8a7a3a', turtle: '#4a7a3a', wolf: '#6e6e78', bear: '#5a3e2a', sheep: '#ece6da', goat: '#8a7058', chicken: '#ece4d4' };
  const CARCASS_W = { rabbit: 4, lizard: 4, chicken: 3, turtle: 5, deer: 10, boar: 8, wolf: 9, bear: 13, sheep: 7, goat: 7 };
  function carcass(c, kind, sx, gy, dir, stage, eaten, t, id) {
    const d = dir >= 0 ? 1 : -1;
    const w = CARCASS_W[kind] || 6;
    const h = Math.max(2, Math.round(w / 2.5));
    if (stage === 'bones') {
      px(c, sx - w, gy - 1, w * 2, 1, '#d8d2c0');
      for (let i = -w + 2; i < w - 2; i += 2) px(c, sx + i, gy - h - 1, 1, h, '#e8e2d0');
      px(c, sx + d * w, gy - 3, 3, 3, '#e8e2d0');
      return;
    }
    const col = stage === 'rotten' ? E.css(E.mix(CARCASS_COL[kind] || '#8a7a6a', '#4a4a30', 0.45)) : CARCASS_COL[kind] || '#8a7a6a';
    P.shadow(c, sx, gy, w, 0.2);
    ellipse(c, sx, gy - h, w, h, col);
    px(c, sx - w + 1, gy - h * 2, w * 2 - 2, 1, sh(col, 1.2));
    px(c, sx + d * w, gy - h - 1, 3, 3, col);
    for (const lx of [-w + 2, -w + 4, w - 4, w - 2]) px(c, sx + lx, gy - 1, 1, 2, sh(col, 0.6));
    if (eaten > 0.2) {
      const n = Math.round(eaten * w);
      px(c, sx - (n >> 1), gy - h - 1, n, h, '#8a2a2a');
      for (let i = 0; i < n; i += 2) px(c, sx - (n >> 1) + i, gy - h - 2, 1, h, '#e8d8c8');
    }
    if (stage === 'rotten') for (let i = 0; i < 3; i++) px(c, Math.round(sx + Math.sin(t * 7 + i * 2 + id) * w), Math.round(gy - h * 2 - 3 + Math.cos(t * 9 + i) * 2), 1, 1, '#1a1a1a');
  }

  // ---------- Furniture and items ----------
  function prop(c, type, sx, gy, o) {
    o = o || {};
    const wood = '#7a5634', woodL = '#9a7048', woodD = '#5a3a22';
    switch (type) {
      case 'logseat': px(c, sx - 5, gy - 4, 11, 4, wood); px(c, sx - 5, gy - 4, 11, 1, woodL); px(c, sx - 5, gy - 1, 11, 1, woodD); px(c, sx + 5, gy - 4, 2, 4, '#b8946a'); px(c, sx + 6, gy - 3, 1, 1, '#8a6440'); break;
      case 'spit':
        for (const ox of [-5, 5]) { line(c, sx + ox, gy, sx + ox, gy - 10, woodD, 1); px(c, sx + ox - 1, gy - 12, 1, 2, woodD); px(c, sx + ox + 1, gy - 12, 1, 2, woodD); }
        px(c, sx - 7, gy - 11, 15, 1, '#8a6a45');
        if (o.cooking) { ellipse(c, sx, gy - 9, 3, 2, '#a84a30'); px(c, sx - 2, gy - 10, 3, 1, '#c86a40'); }
        break;
      case 'dryingrack':
        line(c, sx - 5, gy, sx - 3, gy - 14, woodD); line(c, sx + 5, gy, sx + 3, gy - 14, woodD);
        px(c, sx - 5, gy - 14, 11, 1, '#8a6a45');
        if (o.food > 10) { px(c, sx - 3, gy - 13, 2, 6, '#a8483a'); px(c, sx + 1, gy - 13, 2, 5, '#c8c0b0'); }
        if (o.food > 40) { px(c, sx - 1, gy - 13, 1, 7, '#a8483a'); px(c, sx + 3, gy - 13, 1, 4, '#8a6a3a'); }
        break;
      case 'choppingblock':
        ellipse(c, sx, gy - 4, 4, 1, '#c8a070'); px(c, sx - 4, gy - 4, 8, 4, wood); px(c, sx + 2, gy - 4, 2, 4, woodD);
        line(c, sx + 1, gy - 5, sx + 4, gy - 12, '#6a4a2e'); px(c, sx, gy - 6, 3, 2, '#a8a8b0');
        px(c, sx - 8, gy - 2, 4, 2, '#9a7048'); px(c, sx - 7, gy - 3, 3, 1, '#b8946a');
        break;
      case 'waterjar':
        for (const [ox, h, col] of [[-3, 9, '#b06a40'], [3, 7, '#c07a48']]) { ellipse(c, sx + ox, gy - h / 2, 3, Math.round(h / 2), col); px(c, sx + ox - 1, gy - h - 1, 3, 2, sh(col, 0.75)); px(c, sx + ox - 2, gy - h + 2, 1, 3, sh(col, 1.25)); }
        px(c, sx - 4, gy - 9, 3, 1, '#4a7ab0');
        break;
      case 'pots':
        for (const [ox, h, col] of [[-5, 6, '#a8603a'], [0, 9, '#c89060'], [5, 5, '#8a5030']]) { ellipse(c, sx + ox, gy - Math.round(h / 2), 3, Math.round(h / 2), col); px(c, sx + ox - 1, gy - h, 3, 1, sh(col, 0.7)); px(c, sx + ox - 2, gy - h + 3, 5, 1, sh(col, 0.8)); }
        break;
      case 'workbench':
        px(c, sx - 7, gy - 8, 15, 2, '#8a6a45'); px(c, sx - 7, gy - 8, 15, 1, '#a8865a');
        px(c, sx - 6, gy - 6, 2, 6, woodD); px(c, sx + 5, gy - 6, 2, 6, woodD); px(c, sx - 6, gy - 3, 13, 1, woodD);
        px(c, sx - 3, gy - 10, 4, 2, '#9a9aa2'); px(c, sx + 2, gy - 9, 3, 1, '#c8a060'); px(c, sx - 5, gy - 9, 1, 1, '#e8e0d0');
        break;
      case 'bench': px(c, sx - 7, gy - 6, 15, 2, '#8a6a45'); px(c, sx - 7, gy - 6, 15, 1, '#a8865a'); px(c, sx - 5, gy - 4, 2, 4, woodD); px(c, sx + 4, gy - 4, 2, 4, woodD); break;
      case 'totem': {
        const cols = ['#b84a3a', '#3a7ab0', '#d8b040', '#5a8a3a'];
        px(c, sx - 3, gy - 30, 6, 30, '#7a5a3a'); px(c, sx + 2, gy - 30, 1, 30, woodD);
        for (let i = 0; i < 4; i++) {
          const y = gy - 28 + i * 7;
          px(c, sx - 3, y, 6, 2, cols[i]); px(c, sx - 2, y + 3, 1, 1, '#1a1a1a'); px(c, sx + 1, y + 3, 1, 1, '#1a1a1a'); px(c, sx - 1, y + 5, 2, 1, sh(cols[i], 0.7));
        }
        px(c, sx - 8, gy - 30, 5, 2, cols[0]); px(c, sx + 3, gy - 30, 5, 2, cols[0]); px(c, sx - 8, gy - 28, 2, 1, sh(cols[0], 0.7)); px(c, sx + 6, gy - 28, 2, 1, sh(cols[0], 0.7));
        break;
      }
      case 'anvil': px(c, sx - 5, gy - 7, 11, 2, '#4a4a52'); px(c, sx - 5, gy - 7, 11, 1, '#7a7a82'); px(c, sx + 5, gy - 6, 2, 1, '#4a4a52'); px(c, sx - 2, gy - 5, 5, 3, '#3a3a40'); px(c, sx - 4, gy - 2, 9, 2, '#4a4a52'); break;
      case 'banner': {
        px(c, sx, gy - 30, 2, 30, '#6a4a2e'); px(c, sx - 1, gy - 31, 4, 1, '#d8b040');
        const wave = Math.floor((o.t || 0) * 3) % 3;
        const col = o.color || '#b84a3a';
        for (let i = 0; i < 10; i++) { const off = Math.round(Math.sin((i + wave) * 0.8)); px(c, sx + 2 + i, gy - 29 + off, 1, 9, i % 4 === 0 ? sh(col, 0.8) : col); }
        disc(c, sx + 7, gy - 25, 2, '#f0d070');
        break;
      }
    }
  }
  function stockpile(c, sx, gy, st) {
    const logs = Math.min(12, Math.ceil(st.wood / 4));
    for (let i = 0; i < logs; i++) {
      const row = i < 5 ? 0 : i < 9 ? 1 : 2;
      const col = i < 5 ? i : i < 9 ? i - 5 : i - 9;
      const x = sx + col * 4 + row * 2, y = gy - 3 - row * 3;
      px(c, x, y, 4, 3, i % 2 ? '#7a5230' : '#6a4426'); disc(c, x + 1, y + 1, 1, '#b8946a'); px(c, x + 1, y + 1, 1, 1, '#8a6440');
    }
    const fw = Math.min(5, Math.ceil(st.firewood / 3));
    for (let i = 0; i < fw; i++) { px(c, sx - 7, gy - 2 - i * 2, 5, 2, '#a87850'); px(c, sx - 7, gy - 2 - i * 2, 5, 1, '#c89868'); }
    const baskets = Math.min(5, Math.ceil(st.food / 25));
    for (let i = 0; i < baskets; i++) {
      const bx = sx + 22 + i * 6;
      px(c, bx, gy - 5, 5, 5, '#a88a50'); for (let y = gy - 5; y < gy; y += 2) px(c, bx, y, 5, 1, '#8a6e3a');
      const fc = ['#c83a3a', '#e8c860', '#6aa040', '#a060b0', '#e08a3a'][i];
      disc(c, bx + 2, gy - 6, 2, fc); px(c, bx + 1, gy - 7, 1, 1, sh(fc, 1.4));
    }
  }
  function trap(c, sx, gy, caught) {
    line(c, sx, gy, sx, gy - 7, '#6a4a2e'); line(c, sx, gy - 7, sx + 6, gy - 3, '#a89a70'); ellipse(c, sx + 6, gy - 2, 2, 1, '#a89a70');
    if (caught) { ellipse(c, sx + 7, gy - 2, 3, 2, '#a89a88'); px(c, sx + 10, gy - 4, 1, 3, '#988a78'); }
  }
  function grave(c, sx, gy, style) {
    if (style === 'mound') { ellipse(c, sx, gy, 6, 2, '#5e4430'); px(c, sx - 4, gy - 2, 8, 1, '#6e5440'); return; }
    if (style === 'cairn') {
      for (const [ox, oy, r] of [[-3, -2, 2], [2, -2, 2], [0, -5, 2], [-1, -8, 1]]) { disc(c, sx + ox, gy + oy, r, '#8a8680'); px(c, sx + ox - 1, gy + oy - r, 2, 1, '#aaa49c'); }
    } else if (style === 'wood') {
      px(c, sx, gy - 13, 2, 13, '#6a4a2e'); px(c, sx - 3, gy - 10, 8, 2, '#6a4a2e'); px(c, sx, gy - 13, 1, 13, '#8a6a45');
      ellipse(c, sx + 1, gy, 6, 1, '#5e4430'); px(c, sx - 2, gy - 2, 2, 1, '#d8b040'); px(c, sx + 3, gy - 2, 1, 1, '#e86a8a');
    } else {
      px(c, sx - 3, gy - 11, 7, 11, '#a8a298'); px(c, sx - 2, gy - 12, 5, 1, '#a8a298'); px(c, sx + 3, gy - 11, 1, 11, '#88827a');
      px(c, sx - 2, gy - 9, 5, 1, '#88827a'); px(c, sx - 1, gy - 7, 3, 1, '#88827a');
      ellipse(c, sx, gy, 6, 1, '#5e4430'); px(c, sx - 5, gy - 2, 2, 2, '#e8c860');
    }
  }

  // ---------- Icons above heads ----------
  function icon(c, x, y, kind, t) {
    switch (kind) {
      case 'chat': px(c, x - 6, y - 9, 13, 7, '#f4f4f0'); px(c, x - 7, y - 8, 15, 5, '#f4f4f0'); px(c, x - 3, y - 2, 2, 2, '#f4f4f0'); for (let i = 0; i < 3; i++) px(c, x - 4 + i * 4, y - 6, 2, 2, '#666'); break;
      case '!': px(c, x - 1, y - 11, 3, 7, '#ff4a3a'); px(c, x - 1, y - 3, 3, 2, '#ff4a3a'); px(c, x, y - 11, 1, 6, '#ff8a7a'); break;
      case 'heart': disc(c, x - 2, y - 7, 2, '#e8506a'); disc(c, x + 2, y - 7, 2, '#e8506a'); px(c, x - 4, y - 7, 9, 2, '#e8506a'); px(c, x - 3, y - 5, 7, 1, '#e8506a'); px(c, x - 2, y - 4, 5, 1, '#e8506a'); px(c, x - 1, y - 3, 3, 1, '#e8506a'); px(c, x, y - 2, 1, 1, '#e8506a'); px(c, x - 3, y - 8, 1, 1, '#ffb0c0'); break;
      case '?': px(c, x - 2, y - 11, 4, 1, '#f4f4f0'); px(c, x + 2, y - 10, 1, 3, '#f4f4f0'); px(c, x, y - 7, 2, 1, '#f4f4f0'); px(c, x, y - 6, 1, 2, '#f4f4f0'); px(c, x, y - 3, 1, 1, '#f4f4f0'); px(c, x - 3, y - 10, 1, 1, '#f4f4f0'); break;
      case 'idea': disc(c, x, y - 8, 3, '#ffe060'); px(c, x - 1, y - 5, 3, 2, '#c8c8c8'); px(c, x - 1, y - 9, 1, 1, '#fffbe0'); break;
      case 'smile': disc(c, x, y - 7, 4, '#f4d040'); px(c, x - 2, y - 9, 1, 2, '#5a3a10'); px(c, x + 2, y - 9, 1, 2, '#5a3a10'); px(c, x - 2, y - 6, 1, 1, '#5a3a10'); px(c, x + 2, y - 6, 1, 1, '#5a3a10'); px(c, x - 1, y - 5, 3, 1, '#5a3a10'); break;
      case 'note': px(c, x + 1, y - 11, 1, 8, '#ffe080'); px(c, x + 1, y - 11, 4, 1, '#ffe080'); px(c, x + 4, y - 11, 1, 6, '#ffe080'); disc(c, x, y - 3, 1, '#ffe080'); disc(c, x + 3, y - 5, 1, '#ffe080'); break;
      case 'z': {
        const k = Math.floor(t * 1.5) % 3;
        for (let i = 0; i <= k; i++) { const zx = x + i * 4, zy = y - 4 - i * 5, s = 3 + i; px(c, zx, zy - s, s, 1, '#d0e0ff'); line(c, zx + s - 1, zy - s + 1, zx, zy - 1, '#d0e0ff'); px(c, zx, zy, s, 1, '#d0e0ff'); }
        break;
      }
      case 'fish': ellipse(c, x, y - 5, 3, 2, '#c8d0d8'); px(c, x + 3, y - 7, 2, 4, '#a8b0b8'); px(c, x - 2, y - 6, 1, 1, '#1a1a1a'); break;
      case 'sick': px(c, x - 4, y - 10, 9, 8, '#f4f4f0'); px(c, x - 3, y - 11, 7, 10, '#f4f4f0'); px(c, x - 1, y - 2, 2, 2, '#f4f4f0'); px(c, x - 1, y - 9, 3, 6, '#d83a3a'); px(c, x - 2, y - 8, 5, 3, '#d83a3a'); px(c, x - 3, y - 7, 7, 1, '#d83a3a'); px(c, x - 1, y - 9, 3, 6, '#d83a3a'); break;
      case 'tear': px(c, x, y - 10, 1, 2, '#6ab0f0'); px(c, x - 1, y - 8, 3, 2, '#6ab0f0'); px(c, x - 2, y - 6, 5, 3, '#6ab0f0'); px(c, x - 1, y - 3, 3, 1, '#4a90d0'); px(c, x - 1, y - 7, 1, 1, '#c8e8ff'); break;
      case 'food': px(c, x - 5, y - 10, 11, 8, '#f4f4f0'); px(c, x - 1, y - 2, 2, 2, '#f4f4f0'); disc(c, x - 1, y - 6, 2, '#a8603a'); px(c, x + 1, y - 6, 3, 1, '#e8e0d0'); px(c, x + 3, y - 7, 1, 3, '#e8e0d0'); px(c, x - 3, y - 7, 1, 1, '#c8804a'); break;
      case 'coin': disc(c, x, y - 6, 3, '#d8a830'); disc(c, x, y - 6, 2, '#f0d060'); px(c, x, y - 7, 1, 2, '#a87820'); break;
      case 'star': px(c, x, y - 11, 1, 7, '#e8b0ff'); px(c, x - 3, y - 8, 7, 1, '#e8b0ff'); px(c, x - 1, y - 9, 3, 3, '#ffffff'); break;
      case 'ale': px(c, x - 3, y - 10, 6, 8, '#c8902a'); px(c, x - 3, y - 11, 6, 2, '#f4f0e0'); px(c, x + 3, y - 8, 2, 4, '#8a6a30'); px(c, x - 2, y - 8, 1, 5, '#e8b84a'); break;
      case 'angry': for (const [ox, oy] of [[-3, -9], [2, -9], [-3, -4], [2, -4]]) { px(c, x + ox, y + oy, 2, 1, '#e83a2a'); px(c, x + ox + (ox < 0 ? 1 : 0), y + oy + (oy < -6 ? 1 : -1), 1, 1, '#e83a2a'); } break;
      case 'book': px(c, x - 5, y - 9, 11, 7, '#a84a30'); px(c, x - 4, y - 8, 4, 5, '#f0e8d0'); px(c, x + 1, y - 8, 4, 5, '#f0e8d0'); px(c, x, y - 9, 1, 7, '#6a2a1a'); break;
    }
  }

  Object.assign(P, { person, animal, wolf, livestock, merchant, boat, prop, stockpile, trap, grave, icon, bear, corpse, carcass });
})(window.EVO);
