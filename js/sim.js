'use strict';
// The simulation. All state lives in one plain object (S) so it can be saved
// as JSON. Time unit is game seconds. Nothing in here touches the DOM.
(function (E) {
  const HOUR = E.HOUR, DAY = E.DAY;
  // Children under GATHER_AGE only play and go to school; hunting, snares and butchering wait until HUNT_AGE
  const GATHER_AGE = 10, HUNT_AGE = 16;
  const BUILD = E.BUILD, TECH = E.TECH, PROPS = E.PROPS, ANIMALS = E.ANIMALS;
  let S = null;
  const rnd = () => E.rand(S);
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const chance = (p) => rnd() < p;

  const RES = {
    wood: { node: 'tree', unit: 150, cap: 3, skill: 'wood' },
    food: { node: 'bush', unit: 240, cap: 4, skill: 'forage' },
    stone: { node: 'rock', unit: 200, cap: 2, skill: 'build' },
    ore: { node: 'rock', unit: 300, cap: 2, skill: 'build' },
  };
  const TRAITS = ['brave', 'timid', 'hardworking', 'lazy', 'curious', 'strong', 'quick', 'hardy', 'cheerful', 'gentle'];
  const OPPOSITE = { brave: 'timid', timid: 'brave', hardworking: 'lazy', lazy: 'hardworking' };
  const SKIN = ['#f1d2b6', '#e3b994', '#c99467', '#a8714a', '#7d4c2f', '#5a3520'];
  const HAIR = ['#2a1d14', '#4a2f1d', '#6e4424', '#a8743a', '#d8c07a', '#1a1a1a', '#8a3a1e'];
  const PROP_SLOTS = [-12, -19, 19, -26, 26, -33, 33, -40, 40, -47, 47, -54, 54, -61, 61, -68, 68, -75, 75, -82, 82, -90, 90];

  // ---------- Small helpers ----------
  let ysKey = null, ysVal = 0;
  const yearSec = () => {
    const k = S.settings.seasonMode + S.settings.daysPerSeason;
    if (k !== ysKey) { ysKey = k; ysVal = S.settings.seasonMode === 'real' ? 365 * DAY : Math.max(1, S.settings.daysPerSeason) * 4 * DAY; }
    return ysVal;
  };
  const daysPerYear = () => yearSec() / DAY;
  const age = (v) => (S.elapsed - v.born) / yearSec();
  const has = (v, t) => v.traits.indexOf(t) >= 0;
  const byId = (list, id) => list.find((q) => q.id === id) || null;
  // Lookups are cached per step; the caches drop whenever the lists change length
  let vMap = null, bMap = null, campC, fireAny = false, rampAny = false;
  function vById(id) {
    if (!vMap || vMap.n !== S.villagers.length || vMap.S !== S) { vMap = new Map(S.villagers.map((v) => [v.id, v])); vMap.n = S.villagers.length; vMap.S = S; }
    return vMap.get(id) || null;
  }
  function bById(id) {
    if (!bMap || bMap.n !== S.buildings.length || bMap.S !== S) { bMap = new Map(S.buildings.map((b) => [b.id, b])); bMap.n = S.buildings.length; bMap.S = S; }
    return bMap.get(id) || null;
  }
  const nById = (id) => byId(S.world.nodes, id);
  const wById = (id) => byId(S.wolves, id);
  const aById = (id) => byId(S.animals, id);
  const groundY = (x) => S.world.ground[E.clamp(Math.round(x), 0, S.world.W - 1)];
  const clampLand = (x) => E.clamp(x, S.world.landMin + 2, S.world.landMax - 2);
  const biome = () => E.BIOMES[S.world.biome];
  const camp = () => {
    if (campC === undefined || (campC && campC.ruin)) campC = S.buildings.find((b) => BUILD[b.type].kind === 'fire' && !b.ruin) || null;
    return campC;
  };
  const litFire = () => { const c = camp(); return c && c.done && c.fuel > 0 ? c : null; };
  const stockX = () => { const c = camp(); return c ? c.x + 10 : S.world.centerX; };
  const jitter = (v) => ((v.id * 13) % 8) - 4;
  const fireSpot = (v, f) => f.x + (v.id % 2 ? 1 : -1) * (7 + ((v.id * 7) % 12));
  const isSite = (b) => !b.ruin && (!b.done || !!b.upgrading);
  const capacity = () => S.buildings.reduce((s, b) => s + (b.done && !b.ruin ? (BUILD[b.type].cap || 0) : 0), 0);
  const anyoneDoing = (type) => S.villagers.some((o) => o.task && o.task.type === type);
  const workersOn = (type, id) => S.villagers.filter((o) => o.task && o.task.type === type && o.task.b === id).length;
  const hasProp = (type) => S.props.some((p) => p.type === type);
  const getB = (type) => S.buildings.find((b) => b.type === type && b.done && !b.ruin) || null;
  const hasB = (type) => !!getB(type);
  function hasLine(type) {
    return S.buildings.some((b) => {
      if (!b.done || b.ruin) return false;
      for (let k = b.type, i = 0; k && i < 6; k = BUILD[k].from, i++) if (k === type) return true;
      return false;
    });
  }
  const an = (w) => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
  const waterCap = () => 8 + (hasProp('waterjar') ? 24 : 0) + (hasB('well') ? 20 : 0) + fx('water');
  const foodCap = () => 30 + S.villagers.length * (10 + (S.techs.refrigeration ? 10 : 0)) + (hasProp('pots') ? 40 : 0) + (hasB('granary') ? 140 : 0) + fx('store');
  // How well stocked a craftable item is, 0..1 (1 = enough for everyone)
  function itemRatio(k) {
    let c = S._irc;
    if (!c || c.h !== S.lastHour) c = S._irc = { h: S.lastHour };
    let r = c[k];
    if (r == null) r = c[k] = Math.min(1, (S.items[k] || 0) / Math.max(1, E.ITEMS[k].per * S.villagers.length));
    return r;
  }
  const scarce = () => S.stock.food + S.stock.cooked < S.villagers.length * 1.5;
  const tierOf = (b) => (b ? BUILD[b.type].tier || 0 : 0);
  const affordable = (cost) => Object.keys(cost).every((k) => (S.stock[k] || 0) >= cost[k]);
  const pay = (cost) => { for (const k in cost) S.stock[k] -= cost[k]; };
  const scaled = (cost, k) => { const o = {}; for (const r in cost) o[r] = Math.ceil(cost[r] * k); return o; };
  const def = (want, have) => (want > 0 ? Math.max(0, want - have) / want : 0);
  // Events for the renderer (lightning bolts, arrows, falling trees). Never saved.
  const fxEvent = (o) => { if (!S._fx) S._fx = []; if (S._fx.length < 40) S._fx.push(Object.assign({ t: S.elapsed }, o)); };

  // ---------- Know-how ----------
  // What each person knows (0 to 1). Learnt by doing things, and passed between people when they talk.
  const KNOW = E.KNOW;
  const FIRE_SKILL = 0.6;
  const know = (v, k) => (v.know && v.know[k]) || 0;
  const knowsFire = (v) => know(v, 'fire') >= FIRE_SKILL;
  const anyFireMaker = () => S.villagers.some((o) => knowsFire(o) && age(o) >= 10);
  // How much know-how helps: someone who knows nothing works at 70%, an expert at 130%
  const kmul = (v, k) => 0.7 + 0.6 * know(v, k);
  const knowOn = (k) => !KNOW[k].tech || !!S.techs[KNOW[k].tech];
  function learn(v, k, amt) {
    if (!knowOn(k)) return;
    if (!v.know) v.know = {};
    const was = v.know[k] || 0;
    const ay = age(v);
    const k2 = amt * (has(v, 'curious') ? 1.35 : 1) * (ay < 18 ? 1.3 : ay > 55 ? 0.7 : 1) * (1 - was * 0.5);
    v.know[k] = Math.min(1, was + k2);
    if (k === 'fire' && was < FIRE_SKILL && v.know[k] >= FIRE_SKILL && ay >= 10) {
      if (!S.firstFire) { S.firstFire = S.elapsed; log(`${v.name} has worked out how to make fire!`, 'good'); }
      else logMinor(`${v.name} can make fire now.`, 'good');
      say(v, 'idea', 6);
    }
  }
  // Starting know-how. Babies know nothing; wanderers know a little; newcomers from elsewhere bring more,
  // including how to make fire, which the first band have to work out for themselves.
  function startKnow(ageYears, founder) {
    const o = {};
    if (!ageYears) return o;
    const k = Math.min(1, ageYears / 30);
    for (const key in KNOW) {
      if (!knowOn(key)) continue;
      o[key] = Math.round(rnd() * (0.25 + 0.15 * k + 0.04 * S.eraIdx) * 100) / 100;
    }
    o.fire = founder ? Math.round(rnd() * 0.45 * 100) / 100 : 0.5 + rnd() * 0.5;
    return o;
  }
  // Which know-how a task exercises
  function knowFor(t) {
    switch (t.type) {
      case 'gather': return t.res === 'food' ? 'plants' : t.res === 'wood' ? 'woodcraft' : 'stonework';
      case 'fruit': case 'forage': case 'fibre': return 'plants';
      case 'herbs': case 'heal': return 'healing';
      case 'hunt': case 'settrap': case 'checktrap': case 'butcher': return 'tracking';
      case 'fish': case 'boat': case 'pond': return 'fishing';
      case 'build': case 'repair': case 'dismantle': case 'chop': case 'plant': return 'woodcraft';
      case 'gear': case 'dig': case 'craft': return 'stonework';
      case 'cook': return 'cooking';
      case 'fuel': return 'fire';
      case 'bucket': return 'firesafety';
      case 'field': return 'farming';
      case 'pen': case 'honey': return 'animals';
      case 'fight': return t.wolf != null ? 'wolves' : null;
      case 'explore': case 'lookabout': return 'weather';
    }
    return null;
  }
  // One person teaches another the thing they know best that the other doesn't
  function teach(from, to, rate) {
    let best = null, gap = 0.12;
    for (const k in KNOW) {
      const g = know(from, k) - know(to, k);
      if (g > gap && knowOn(k)) { gap = g; best = k; }
    }
    if (!best) return null;
    learn(to, best, gap * rate);
    return best;
  }

  // ---------- Personal gear ----------
  // Each villager carries their own axe, pick, weapon and fishing rod, and makes them from town materials.
  const GEAR = E.GEAR;
  const gearOf = (v, slot) => (v.gear && v.gear[slot]) || null;
  const gearDef = (v, slot) => { const g = gearOf(v, slot); return g ? GEAR[g.k] : null; };
  const forgeB = (G) => (G.at ? S.buildings.find((b) => isOn(b) && G.at.indexOf(b.type) >= 0) || null : null);
  const gearOk = (k, v) => { const G = GEAR[k]; return (!G.tech || !!S.techs[G.tech]) && (!G.at || !!forgeB(G)) && (!G.fire || !v || knowsFire(v)); };
  function equip(v, g) {
    if (!v.gear) v.gear = {};
    const slot = GEAR[g.k].slot;
    const old = v.gear[slot];
    if (old && old.d > 4 && S.spare.length < 24) S.spare.push(old);
    v.gear[slot] = g;
  }
  function useGear(v, slot, n) {
    const g = gearOf(v, slot);
    if (!g) return;
    g.d -= n || 1;
    if (g.d <= 0) {
      v.gear[slot] = null;
      if (slot !== 'light') say(v, '!', 4);
    }
  }
  // Weapons are judged differently by hunters (reach and aim) and everyone else (fighting)
  const gearScore = (k, v) => { const G = GEAR[k]; return G.slot === 'weapon' && v.role && v.role.k === 'hunter' ? G.hunt * 10 + G.reach * 0.05 : G.tier; };
  // What piece of gear this villager wants to make next, and whether the town has the materials.
  function gearWish(v) {
    if (age(v) < 12 || age(v) > 75) return null;
    const r = v.role ? v.role.k : null;
    const slots = [];
    if (r === 'hunter' || r === 'guard') slots.push('weapon');
    if (r === 'quarrier' || (r === 'worker' && (() => { const b = bById(v.role.b); return b && (b.type === 'mine' || b.type === 'quarry' || b.type === 'coalmine'); })()) || v.miner) slots.push('pick');
    if (r === 'fisher') slots.push('rod');
    slots.push('axe');
    if (slots.indexOf('weapon') < 0 && S.villagers.length > 3 && age(v) >= HUNT_AGE) slots.push('weapon');
    slots.push('light');
    for (const slot of slots) {
      const cur = gearOf(v, slot);
      const cs = cur ? gearScore(cur.k, v) : -1;
      let best = null, bs = cs, cheap = null;
      for (const k in GEAR) {
        const G = GEAR[k];
        if (G.slot !== slot || !gearOk(k, v)) continue;
        const sc = gearScore(k, v);
        if (sc <= cs) continue;
        if (!cheap || G.tier < GEAR[cheap].tier) cheap = k;
        if (sc > bs && (affordable(G.need) || S.spare.some((g) => g.k === k))) { bs = sc; best = k; }
      }
      if (best) return { slot, k: best, ready: true, upgrade: !!cur };
      if (!cur && cheap) {
        const G = GEAR[cheap];
        const miss = Object.keys(G.need).find((m) => (S.stock[m] || 0) < G.need[m]);
        return { slot, k: cheap, ready: false, missing: miss };
      }
    }
    return null;
  }
  // A task that gathers a missing material for gear (fibre, stone or wood)
  function gatherFor(v, res) {
    if (res === 'fibre') return { type: 'fibre' };
    if (res === 'stone' && findNode('rock', v.x, v.id)) return { type: 'gather', res: 'stone' };
    if (res === 'wood' && findNode('tree', v.x, v.id)) return { type: 'gather', res: 'wood' };
    return null;
  }

  // ---------- Quirks ----------
  // Small oddities on top of the main traits. Each one changes behaviour a little.
  const QUIRKS = {
    superstitious: 'Superstitious', nightowl: 'Night owl', earlybird: 'Early riser', glutton: 'Glutton', clumsy: 'Clumsy',
    gossip: 'Gossip', loner: 'Loner', stargazer: 'Stargazer', rainlover: 'Loves the rain', darkfear: 'Afraid of the dark',
    hummer: 'Always humming', collector: 'Collects shiny stones', sleepwalker: 'Sleepwalks', hothead: 'Hot-headed',
    worrier: 'Worrier', jolly: 'Jolly', greenthumb: 'Green thumb', animals: 'Talks to animals',
  };
  const hasQ = (v, q) => !!(v.quirks && v.quirks.indexOf(q) >= 0);
  function randQuirks() {
    const keys = Object.keys(QUIRKS), out = [];
    const n = chance(0.25) ? 2 : chance(0.75) ? 1 : 0;
    while (out.length < n) { const q = pick(keys); if (out.indexOf(q) < 0 && !(q === 'nightowl' && out.indexOf('earlybird') >= 0) && !(q === 'earlybird' && out.indexOf('nightowl') >= 0)) out.push(q); }
    return out;
  }
  // How someone's mood shows in their work: miserable people are slow, happy ones a little quicker
  const moodK = (v) => (v.mood < 30 ? 0.8 : v.mood < 45 ? 0.92 : v.mood > 75 ? 1.08 : 1);
  // The face they wear: angry, sad, happy or neutral
  function emotion(v) {
    const t = v.task;
    if (t && (t.type === 'brawl' || t.type === 'rampage' || (t.type === 'chat' && t.row) || t.type === 'fight')) return 'angry';
    if (v.mood < 35 || v.griefUntil > S.elapsed || (v.lonely || 0) >= 2 || (t && t.type === 'mourn')) return 'sad';
    if (v.mood > 72 || (t && (t.type === 'swim' || t.type === 'stroll' || t.type === 'outing' || t.type === 'evening'))) return 'happy';
    return '';
  }

  // ---------- Friendship ----------
  const relOf = (a, b) => (a.rel && a.rel[b.id]) || 0;
  function addRel(a, b, n) {
    if (!a.rel) a.rel = {};
    a.rel[b.id] = E.clamp((a.rel[b.id] || 0) + n, -100, 100);
    const keys = Object.keys(a.rel);
    if (keys.length > 30) { keys.sort((p, q) => Math.abs(a.rel[p]) - Math.abs(a.rel[q])); delete a.rel[keys[0]]; }
  }
  // How well two people get on: shared traits help, opposite ones grate
  function compat(a, b) {
    let c = 0;
    for (const t of a.traits) { if (b.traits.indexOf(t) >= 0) c += 1; if (OPPOSITE[t] && b.traits.indexOf(OPPOSITE[t]) >= 0) c -= 1.5; }
    if (has(a, 'cheerful')) c += 0.5;
    if (has(b, 'cheerful')) c += 0.5;
    if (Math.abs(age(a) - age(b)) > 25) c -= 0.4;
    if (a.mood < 35) c -= 0.5;
    return c + (((a.id * 7 + b.id * 13) % 10) - 4.5) / 10;
  }
  const isKin = (a, b) => a.partner === b.id || related(a, b) || a.children.indexOf(b.id) >= 0 || b.children.indexOf(a.id) >= 0;

  // ---------- Later ages: building effects, power and workplaces ----------
  const isOn = (b) => b.done && !b.ruin;
  function powered(b) {
    const d = BUILD[b.type];
    if (!(d.power < 0) || !S.techs.electricity || !S.power) return true;
    return S.power.ratio >= 0.999 || ((b.id * 37) % 100) / 100 < S.power.ratio;
  }
  // Sum of a passive effect from standing buildings and well-stocked items (cached per game hour)
  function fx(key) {
    let c = S._fxc;
    if (!c || c.h !== S.lastHour || c.n !== S.buildings.length) {
      const v = {};
      for (const b of S.buildings) {
        if (!isOn(b)) continue;
        const f = BUILD[b.type].fx;
        if (!f || !powered(b)) continue;
        for (const k in f) v[k] = (v[k] || 0) + f[k];
      }
      for (const k in E.ITEMS) {
        const f = E.ITEMS[k].fx;
        if (!f) continue;
        const r = itemRatio(k);
        if (r > 0) for (const q in f) v[q] = (v[q] || 0) + f[q] * r;
      }
      c = S._fxc = { h: S.lastHour, n: S.buildings.length, v };
    }
    return c.v[key] || 0;
  }
  const workMul = () => 1 + fx('gather') + (S.techs.irontools ? 0.15 : 0) + (S.techs.steel ? 0.15 : 0) + (S.techs.robotics ? 0.3 : 0);
  const fieldMul = () => (S.techs.plough ? 1.3 : 1) * (S.techs.croprotation ? 1.3 : 1) * (S.techs.tractors ? 1.6 : 1);
  const allowed = (d) => (d.per ? Math.min(d.max || 1, 1 + Math.floor(S.villagers.length / d.per)) : d.max || 1);
  // Can the town make this resource at all right now?
  function canMake(res) {
    if (res === 'iron') return hasB('bloomery') || hasB('steelworks');
    if (res === 'coal') return hasB('coalmine');
    if (res === 'bronze') return hasB('smelter');
    if (res === 'goods') return true;
    return true;
  }
  const makeable = (cost) => Object.keys(cost).every((k) => (S.stock[k] || 0) >= cost[k] || canMake(k));
  function bestHome() {
    let best = 'shelter';
    for (const k in BUILD) {
      const d = BUILD[k];
      if (d.kind === 'home' && S.techs[d.tech] && d.tier > BUILD[best].tier && makeable(d.cost)) best = k;
    }
    return best;
  }
  function updatePower(env) {
    let sup = 0, dem = 0;
    const on = !!S.techs.electricity;
    for (const b of S.buildings) {
      if (!isOn(b)) continue;
      const d = BUILD[b.type];
      if (!d.power) continue;
      if (d.power < 0) { if (on) dem -= d.power; continue; }
      let out = d.power;
      if (d.fuel) {
        for (const r in d.fuel) {
          const need = d.fuel[r] / 24;
          if ((S.stock[r] || 0) >= need) S.stock[r] -= need; else out = 0;
        }
      }
      if (d.sunny) out *= env.alt > 0 ? 0.25 + 0.75 * Math.min(1, env.alt / 30) * (1 - env.cloud * 0.6) : 0.25;
      if (b.type === 'windturbine') out *= S.weather.type === 'storm' ? 1.4 : S.weather.type === 'clear' ? 0.7 : 1;
      if (b.type === 'hydrodam' && S.drought) out *= 0.3;
      b.output = out;
      sup += out;
    }
    if (on && S.techs.lightbulb) dem += Math.ceil(S.villagers.length / 20);
    const was = S.power && S.power.ratio;
    S.power = { sup: Math.round(sup * 10) / 10, dem, ratio: dem > 0 ? Math.min(1, sup / dem) : 1 };
    if (was >= 0.999 && S.power.ratio < 0.8) log(`The lights flicker. ${S.townName} needs more power.`, 'bad');
  }
  function roulette(opts) {
    let tot = 0;
    for (const o of opts) tot += o[1];
    if (tot <= 0) return null;
    let r = rnd() * tot;
    for (const o of opts) { r -= o[1]; if (r <= 0) return o[0]; }
    return opts[opts.length - 1][0];
  }
  function say(v, icon, dur) { v.say = { i: icon, until: S.elapsed + (dur || 6) }; }
  // Small happenings: shown on screen early on, kept quiet once the town is big or past the Bronze Age
  const lateGame = () => S.villagers.length >= 14 || S.eraIdx >= 2;
  function logMinor(text, kind) { log(text, lateGame() ? 'info' : kind); }
  function log(text, kind) {
    const entry = { t: S.elapsed, ms: S.clockMs, text, kind: kind || 'info', late: lateGame() };
    S.chronicle.push(entry);
    // Keep a long history for the chronicle panel
    if (S.chronicle.length > 3000) S.chronicle.splice(0, S.chronicle.length - 3000);
    if (E.onLog) E.onLog(entry);
  }

  // ---------- Villagers ----------
  function randTraits() {
    const out = [];
    const n = chance(0.4) ? 2 : 1;
    while (out.length < n) {
      const t = pick(TRAITS);
      if (out.indexOf(t) < 0 && out.indexOf(OPPOSITE[t]) < 0) out.push(t);
    }
    return out;
  }
  function makeLook(parents) {
    const B = biome();
    const base = parents && parents.length ? pick(parents).look : null;
    return {
      skin: base && chance(0.85) ? base.skin : pick(SKIN),
      hair: base && chance(0.7) ? base.hair : pick(HAIR),
      shirt: pick(B.clothes), pants: E.shade(pick(B.clothes), 0.6),
      hairStyle: ri(0, 2), dress: false, height: rnd(),
    };
  }
  function makeVillager(o) {
    const sex = o.sex || (chance(0.5) ? 'M' : 'F');
    const culture = S.world.culture;
    const look = o.look || makeLook(o.parentObjs);
    if (sex === 'F' && chance(0.5)) look.dress = true;
    const v = {
      id: S.nextId++,
      name: o.first || E.names.first(rnd, culture, sex),
      surname: o.surname || E.names.surname(rnd, culture, null, sex),
      sex, born: S.elapsed - (o.ageYears || 0) * yearSec(), x: o.x, dir: chance(0.5) ? 1 : -1,
      health: 100, hunger: 60 + rnd() * 30, thirst: 70 + rnd() * 30, energy: 70 + rnd() * 30, warmth: 85, mood: 70,
      traits: o.traits || randTraits(),
      skills: { wood: 0.8 + rnd() * 0.5, forage: 0.8 + rnd() * 0.5, build: 0.8 + rnd() * 0.5, fight: 0.8 + rnd() * 0.5 },
      task: null, carry: null, partner: null, parents: o.parents || [], children: [], home: null,
      gen: o.gen || 1, look, alive: true, pregnantUntil: null, babyFather: null, lastBirth: -1e12,
      think: 0, adultLogged: (o.ageYears || 0) >= 16, kills: 0, hunts: 0, hurtT: 0, walk: false,
      bed: 0.5 + rnd() * 2.5, say: null, fireRole: null, sick: null, edu: 0,
      gear: {}, rel: {}, social: 60 + rnd() * 30, breath: 100, drunk: 0, quirks: randQuirks(), faith: null, coins: 2, lonely: 0,
      // Some people can swim; coastal folk mostly can. Children learn by swimming in summer.
      swim: S.world.biome === 'coastal' ? (chance(0.75) ? 0.6 + rnd() * 0.4 : rnd() * 0.4) : chance(0.3) ? 0.5 + rnd() * 0.5 : rnd() * 0.45,
      know: o.know || startKnow(o.ageYears || 0, S.elapsed < HOUR),
      // Everyone is a little different: walking pace, nerve and stamina
      pace: Math.round((0.82 + rnd() * 0.36) * 100) / 100,
      nerve: Math.round(rnd() * 100) / 100,
      stamina: Math.round((0.85 + rnd() * 0.3) * 100) / 100,
    };
    // Skills drift further apart than before: some people are naturals, some are hopeless
    for (const k in v.skills) v.skills[k] = Math.round((0.6 + rnd() * 0.9) * 100) / 100;
    if (hasQ(v, 'nightowl')) v.bed += 2.5;
    if (hasQ(v, 'earlybird')) v.bed = Math.max(0.2, v.bed - 1.5);
    S.villagers.push(v);
    return v;
  }

  function die(v, cause) {
    if (!v.alive) return;
    const ay = Math.floor(age(v));
    v.alive = false;
    endTask(v);
    const p = v.partner && vById(v.partner);
    if (p) p.partner = null;
    const i = S.villagers.indexOf(v);
    if (i >= 0) S.villagers.splice(i, 1);
    S.dead.push({ id: v.id, name: v.name, surname: v.surname, sex: v.sex, born: v.born, died: S.elapsed, cause, gen: v.gen, parents: v.parents, look: v.look, traits: v.traits });
    if (S.dead.length > 300) S.dead.shift();
    S.stats.deaths++;
    // The body stays where they fell until someone carries it to the graveyard
    const nearTown = Math.abs(v.x - stockX()) < 320;
    S.corpses.push({
      id: S.nextId++, kind: 'person', x: v.x, died: S.elapsed, vid: v.id, name: v.name, surname: v.surname, sex: v.sex,
      ay, look: v.look, era: S.eraIdx, dir: v.dir, cause, found: nearTown, claim: null, gear: v.gear || {},
      friends: [v.partner].concat(S.villagers.filter((o) => relOf(o, v) >= 40 || isKin(o, v)).map((o) => o.id)).filter(Boolean),
      // Someone the town didn't much like (or a killer, or an arsonist) gets an unmarked grave out past the town
      disliked: !!v.mad || (v.arson || 0) > 0 || (S.villagers.length > 2 && S.villagers.reduce((a, o) => a + relOf(o, v), 0) / S.villagers.length < -6),
    });
    if (S.corpses.length > 60) S.corpses.shift();
    // Friends and family grieve
    for (const o of S.villagers) {
      if (o.rel) delete o.rel[v.id];
      if (isKin(o, v) || relOf(o, v) >= 40) { o.griefUntil = S.elapsed + 2 * DAY; say(o, 'tear', 8); }
      if (o.court === v.id) o.court = null;
    }
    const how = cause === 'wolves' ? 'was killed by wolves' : cause === 'boar' ? 'was gored by a boar' : cause === 'murder' ? 'was murdered' :
      cause === 'a bear' ? 'was mauled by a bear' : cause === 'lightning' ? 'was struck by lightning' : cause === 'drowning' ? 'drowned in the flood' :
      cause === 'a falling tree' ? 'was crushed by a falling tree' : /explosion$/.test(cause) || cause === 'an accident' ? `died in ${cause}` : cause === 'despair' ? 'was lost to despair' : cause === 'a tavern brawl' ? 'died after a brawl at the alehouse' :
      cause === 'the struggle to stop them' ? 'died in the struggle to stop them' : /^(the earthquake|the tornado|the cyclone|the tsunami|the great wave|the falling star|falling rubble|the fire|complications|the mine)/.test(cause) ? `died in ${cause}` : `died of ${cause}`;
    log(`${v.name} ${v.surname} ${how}, aged ${ay}.`, 'bad');
    if (E.onDeath) E.onDeath(v);
    if (S.villagers.length === 0) {
      log(`The last of ${S.townName || 'the wanderers'} has perished.`, 'big');
      S.collapseAt = S.elapsed + DAY / 2;
    }
  }

  function setTask(v, t) {
    endTask(v);
    t.phase = t.phase || 0;
    t.timer = 0;
    v.task = t;
  }
  function endTask(v) {
    const t = v.task;
    if (t && t.node) { const n = nById(t.node); if (n && n.claim === v.id) n.claim = null; }
    if (t && t.target) { const a = aById(t.target); if (a && a.hunter === v.id) a.hunter = null; }
    if (t && t.trap) { const tr = byId(S.traps, t.trap); if (tr && tr.claim === v.id) tr.claim = null; }
    if (t && t.fn) { const n = nById(t.fn); if (n && n.fclaim === v.id) n.fclaim = null; }
    if (t && t.c) { const c = byId(S.corpses, t.c); if (c && c.claim === v.id) { c.claim = null; if (t.carrying) c.x = v.x; } }
    if (t && t.type === 'brawl' && S.brawl && (S.brawl.a === v.id || S.brawl.b === v.id)) S.brawl = null;
    v.under = false;
    v.bucket = false;
    v.task = null;
  }
  const INTERRUPT = { stalk: 0, shelter: 1, outing: 1, duty: 1, recess: 1, school: 1, teach: 1, idle: 1, play: 1, chat: 1, story: 1, listen: 1, plant: 1, landscape: 1,
    explore: 1, tag: 1, worship: 1, study: 1, swim: 1, nap: 1, skip: 1, stroll: 1, cheer: 1, fibre: 0 };
  const interruptible = (t) => INTERRUPT[t.type] || ((t.type === 'gather' || t.type === 'hunt' || t.type === 'fish' || t.type === 'settrap' || t.type === 'fibre' || t.type === 'fruit' || t.type === 'gear') && t.phase === 0);

  // Tasks that chase a moving target (and so never "arrive") or are meant to take a long walk
  // Unhurried tasks, where people may dawdle on the way
  const CALM = { idle: 1, gather: 1, fruit: 1, fibre: 1, fetchwater: 1, plant: 1, chat: 1, story: 1, worship: 1, shop: 1, outing: 1, herbs: 1, explore: 1, stroll: 1, skip: 1, swim: 1, play: 1, lookabout: 1, deposit: 1, landscape: 1, craft: 1, goods: 1, study: 1 };
  const FREE_ROAM = { rampage: 1, stalk: 1, lost: 1, search: 1, stroll: 1, swim: 1, rescue: 1, escape: 1, tag: 1, recess: 1, play: 1, cheer: 1, brawl: 1, fight: 1, flee: 1, panic: 1, hunt: 1, explore: 1, ritual: 1, shoo: 1 };
  function moveTo(v, tx, dt, mult) {
    tx = clampLand(tx);
    const dx = tx - v.x;
    const t = v.task;
    if (Math.abs(dx) < 0.5) { v.x = tx; if (t) { t.mv = 0; t.blockT = 0; } return true; }
    if (t && !FREE_ROAM[t.type]) {
      // Don't wade into floodwater on purpose: give up and find something else to do
      if (S.flood && !v.swimming && !v.wade && floodDepth(v.x + Math.sign(dx) * 3) > 3) {
        t.blockT = (t.blockT || 0) + dt;
        if (t.blockT > 4) { endTask(v); v.think = 0; v.floodAvoid = S.elapsed + HOUR; }
        return false;
      }
      // Watchdog: nobody should spend five minutes on one leg of a walk
      t.mv = (t.mv || 0) + dt;
      if (t.mv > 300) { endTask(v); v.think = 0; return false; }
    }
    const ay = age(v);
    let sp = 13 * (mult || 1) * (has(v, 'quick') ? 1.2 : 1) * (ay < 5 ? 0.55 : ay < 12 ? 0.9 : ay > 60 ? 0.7 : 1);
    if (v.health < 30) sp *= 0.6;
    const br = S.world.bridge;
    if (floodDepth(v.x) > 0 || (S.world.water[Math.round(v.x)] && !(br && v.x >= br.a && v.x <= br.b))) sp *= 0.5;
    if (v.hunger < 15 || v.sick) sp *= 0.75;
    if (v.hangover > S.elapsed) sp *= 0.85;
    if (v.drunk > 50) sp *= 0.75;
    if (v.task && v.task.carrying) sp *= 0.7;
    sp *= 1 + 0.08 * itemRatio('shoes') + fx('speed') + (S.techs.roads ? 0.08 : 0);
    if (S.snow > 0.5) sp *= 0.85;
    // People who know about fire won't walk into it: they stop and find something else to do
    if (t && anyFlames() && t.type !== 'flee' && t.type !== 'rescue' && (S._n + v.id) % 3 === 0) {
      const k = know(v, 'firesafety');
      if (k > 0.25) {
        const ahead = heatAt(v.x + Math.sign(dx) * 4, 3 + 6 * k);
        if (ahead && !heatAt(v.x, 0)) {
          t.blockT = (t.blockT || 0) + dt * 3;
          if (t.blockT > 3) { endTask(v); v.think = 0; }
          return false;
        }
      }
    }
    // Stopping to wave to someone
    if (t && v.greet && v.greet.until > S.elapsed && CALM[t.type]) { const g = vById(v.greet.id); if (g) v.dir = Math.sign(g.x - v.x) || v.dir; return false; }
    // People don't march in straight lines: now and then they stop, glance about, and carry on
    if (t && CALM[t.type] && Math.abs(dx) > 20) {
      if (v.pauseT > 0) { v.pauseT -= dt; if (chance(dt / 1.5)) v.dir = -v.dir; return false; }
      if (chance(dt / 45)) v.pauseT = 1 + rnd() * 4;
    }
    sp *= v.pace || 1;
    const st = sp * dt;
    v.dir = Math.sign(dx);
    const xi = Math.round(v.x);
    if (!v.under) S.world.wear[xi] = Math.min(6, S.world.wear[xi] + dt * 0.012);
    if (Math.abs(dx) <= st) { v.x = tx; return true; }
    v.x += v.dir * st;
    v.walk = true;
    return false;
  }

  const avail = (n) => n.amt >= 1 && (n.type !== 'tree' || n.grow >= 1) && !(n.fire > 0);
  function findNode(type, x, vid, maxD) {
    let best = null, bd = maxD || 900;
    for (const n of S.world.nodes) {
      if (n.type !== type || !avail(n)) continue;
      if (n.claim && n.claim !== vid) continue;
      let d = Math.abs(n.x - x);
      // Finish trees already on the ground first, and spare the fruit trees
      if (type === 'tree') {
        if (n.felled) d -= 150;
        else if (n.fruit) { if (S.stock.wood > 25) continue; d += n.fr > 0 ? 300 : 120; } // fruit trees only when wood is really short
      }
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }
  function findFruit(x, vid, maxD) {
    let best = null, bd = maxD || 500;
    for (const n of S.world.nodes) {
      if (!n.fruit || n.fr < 1 || n.grow < 1 || n.felled || n.fire > 0) continue;
      if (n.fclaim && n.fclaim !== vid) continue;
      const d = Math.abs(n.x - x);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }
  function claim(v, t, type) {
    const n = findNode(type, v.x, v.id);
    if (n) { n.claim = v.id; t.node = n.id; }
    return n;
  }
  function sleepSpot(v, t) {
    const home = v.home && bById(v.home);
    const env = S._env;
    const tooCold = home && env && BUILD[home.type].tier === 1 && env.temp < 2 && litFire();
    if (t) t.in = null;
    if (home && home.done && !home.ruin && !tooCold && tierOf(home) >= 2 && !(home.fire > 0)) {
      const slot = Math.max(0, home.occupants.indexOf(v.id));
      return home.x - 2 + (slot % 3) * 2;
    }
    // Nights are safest indoors: without a proper house of their own, people bunk in with family,
    // friends or anyone with a bit of room rather than sleep out in the open
    const bunk = bunkFor(v);
    if (bunk) { if (t) t.in = bunk.id; return bunk.x - 3 + (v.id % 4) * 2; }
    if (home && home.done && !home.ruin && !tooCold && !(home.fire > 0)) {
      const slot = Math.max(0, home.occupants.indexOf(v.id));
      return home.x - 2 + (slot % 3) * 2;
    }
    const c = camp();
    const base = c ? c.x : S.world.centerX;
    let off = ((v.id * 37) % 28) - 14;
    if (Math.abs(off) < 6) off += off < 0 ? -6 : 6;
    return base + off;
  }
  function bunkFor(v) {
    let best = null, bs = -1e9;
    for (const b of S.buildings) {
      if (BUILD[b.type].kind !== 'home' || !b.done || b.ruin || b.fire > 0 || tierOf(b) < 2) continue;
      const room = (BUILD[b.type].cap || 4) + 2 - (b.occupants ? b.occupants.length : 0);
      const kin = (b.occupants || []).some((id) => { const o = vById(id); return o && (isKin(v, o) || relOf(v, o) > 30); });
      if (room <= 0 && !kin) continue;
      const sc = (kin ? 400 : 0) + room * 20 - Math.abs(b.x - v.x) * 0.3;
      if (sc > bs) { bs = sc; best = b; }
    }
    return best;
  }
  // The building someone is sleeping (or sheltering) inside right now, if any
  function sleepsIn(v) {
    const t = v.task;
    if (!t || t.phase !== 1 || (t.type !== 'sleep' && t.type !== 'rest' && t.type !== 'shelter')) return null;
    const b = bById(t.in || v.home);
    return b && b.done && !b.ruin && Math.abs(b.x - v.x) < b.w / 2 + 2 ? b : null;
  }
  // Out and about after dark: people carry a light. Burning torches, then lanterns, then a globe torch, then LED
  function lightOf(v) {
    const env = S._env;
    if (!env || env.light > 0.3 || !v.alive || v.boat || v.under || v.swimming || age(v) < 8) return null;
    const t = v.task;
    if (t && t.phase >= 1 && ['sleep', 'rest', 'shelter', 'work', 'study', 'outing', 'school', 'teach', 'duty', 'swim', 'lookout', 'ko'].indexOf(t.type) >= 0) return null;
    if (t && (t.type === 'evening' || t.type === 'watch' || t.type === 'warm' || t.type === 'meal')) return null;
    const f = litFire();
    if (f && Math.abs(f.x - v.x) < 34) return null;
    const G = gearDef(v, 'light');
    return G ? G.look : null;
  }
  // Somewhere to wander to: the edge of town, the creek, a tree, a field, or just a bit of open ground
  function wanderSpot(v) {
    const [lo, hi] = townSpan();
    const opts = [() => lo - 20 - rnd() * 120, () => hi + 20 + rnd() * 120, () => S.world.creekX + (rnd() - 0.5) * 60, () => v.x + (rnd() - 0.5) * 260];
    const tr = S.world.nodes.filter((n) => n.type === 'tree' && Math.abs(n.x - v.x) < 300);
    if (tr.length) opts.push(() => pick(tr).x + (rnd() - 0.5) * 8);
    const fields = S.buildings.filter((b) => b.type === 'field' && b.done);
    if (fields.length) opts.push(() => pick(fields).x);
    return pick(opts)();
  }
  // Where a small child should be: beside a parent who is in town, or else whichever grown-up is nearest in town,
  // or at home. Toddlers never follow a parent off into the wilds on their own.
  function carerX(v) {
    const [lo, hi] = townSpan();
    const inTown = (o) => o.x > lo - 40 && o.x < hi + 40 && !o.under && !o.boat;
    for (const id of v.parents) { const p = vById(id); if (p && inTown(p)) return p.x; }
    let best = null, bd = 1e9;
    for (const o of S.villagers) { if (o === v || age(o) < 14 || !inTown(o)) continue; const d = Math.abs(o.x - v.x); if (d < bd) { bd = d; best = o; } }
    if (best) return best.x;
    const h = v.home && bById(v.home);
    return h ? h.x : stockX();
  }
  function parentX(v) {
    for (const id of v.parents) { const p = vById(id); if (p) return p.x; }
    return stockX();
  }
  function nearestWater(x) {
    const well = getB('well');
    const spots = well ? S.world.waterSpots.concat([well.x + 5]) : S.world.waterSpots;
    let best = spots[0];
    for (const s of spots) if (Math.abs(s - x) < Math.abs(best - x)) best = s;
    return best;
  }
  function fishSpot(v) {
    const frozen = S._env && S._env.temp < -3;
    const br = S.world.bridge;
    const spots = S.world.fishSpots.filter((x) => Math.abs(x - v.x) < 600 && !(frozen && x < S.world.landMax - 3) && !(br && x > br.a + 2 && x < br.b - 2));
    return spots.length ? pick(spots) : nearestWater(v.x);
  }
  function freeLandX(min, max) {
    const W = S.world, base = stockX();
    for (let k = 0; k < 20; k++) {
      const x = Math.round(clampLand(base + (chance(0.5) ? -1 : 1) * (min + rnd() * (max - min))));
      if (W.water[x] || floodDepth(x) > 0) continue;
      if (S.buildings.some((b) => !b.ruin && Math.abs(b.x - x) < b.w / 2 + 3)) continue;
      return x;
    }
    return null;
  }

  // ---------- Noticing each other ----------
  // People keep an eye on who's around them. A friend or family member passing close by gets a wave (and waves back);
  // anyone else gets a glance. Nobody waves at thin air.
  const BUSY = { flee: 1, fight: 1, escape: 1, rescue: 1, bucket: 1, panic: 1, brawl: 1, ko: 1, rampage: 1, stalk: 1, sleep: 1, rest: 1, shelter: 1, trapped: 1, lost: 1, swim: 1 };
  const awakeOutside = (o) => o.alive && !o.under && !o.boat && !o.swimming && !(o.task && BUSY[o.task.type]) && !sleepsIn(o);
  function senseOthers(v, ay) {
    if (ay < 3 || !awakeOutside(v) || (v.greet && v.greet.until > S.elapsed)) return;
    if (S.elapsed - (v.greetT || -1e9) < 1200) return;
    let o = null, bd = 12;
    for (const q of S.villagers) {
      if (q === v || !awakeOutside(q)) continue;
      const d = Math.abs(q.x - v.x);
      if (d < bd) { bd = d; o = q; }
    }
    if (!o) return;
    v.greetT = S.elapsed;
    const known = isKin(v, o) || relOf(v, o) >= 15;
    v.dir = Math.sign(o.x - v.x) || v.dir;
    if (!known || relOf(v, o) < -20) return; // just a glance
    if (v.greetId === o.id && S.elapsed - (v.greetAt || -1e9) < 3 * HOUR) return; // already said hello today
    v.greet = { id: o.id, until: S.elapsed + 2.5 }; v.greetId = o.id; v.greetAt = S.elapsed;
    if (!(o.greet && o.greet.until > S.elapsed)) { o.greet = { id: v.id, until: S.elapsed + 2.5 }; o.dir = Math.sign(v.x - o.x) || o.dir; o.greetT = S.elapsed; o.greetId = v.id; o.greetAt = S.elapsed; }
    addRel(v, o, 0.5); addRel(o, v, 0.5);
  }

  // ---------- Needs & per-step update ----------
  function updateVillager(v, env, dt) {
    const ay = age(v);
    const t = v.task;
    if (t && t.phase >= 1 && (S._n + v.id) % 4 === 0) { const kk = knowFor(t); if (kk) learn(v, kk, dt * 4 / HOUR * 0.025); }
    if ((S._n + v.id) % 10 === 0 && gearOf(v, 'light') && lightOf(v)) useGear(v, 'light', dt * 10 / HOUR);
    if ((S._n + v.id) % 6 === 0) senseOthers(v, ay);
    const sleeping = t && t.type === 'sleep' && t.phase === 1;
    v.walk = false;
    if (v.hurtT > 0) v.hurtT = Math.max(0, v.hurtT - dt);
    if (v.say && S.elapsed > v.say.until) v.say = null;

    // Smoke and shouting wake sleepers near a fire; those inside a burning home get hurt
    if ((sleeping || (t && t.type === 'rest' && t.phase === 1)) && fireAny) {
      const burn = S.buildings.find((b) => b.fire > 0 && !b.ruin && (b.id === v.home || b.id === t.in || Math.abs(b.x - v.x) < 160));
      if (burn) {
        const inside = (burn.id === v.home || burn.id === t.in) && Math.abs(burn.x - v.x) <= burn.w / 2 + 2;
        const near = Math.abs(burn.x - v.x) < 90;
        if (inside || near || chance(dt / 40)) {
          if (inside) {
            v.health -= 4 + burn.fire * 8 * rnd();
            v.hurtT = 0.5;
            log(`${v.name} woke to smoke and fled the burning ${BUILD[burn.type].label.toLowerCase()}!`, 'bad');
            learn(v, 'firesafety', 0.2);
            if (v.health <= 0) { fireDeathLesson(v); die(v, 'the fire'); return; }
            setTask(v, { type: 'flee', from: -1, x: fireEscape(v, burn.x) });
          } else endTask(v);
          say(v, '!', 5);
          v.think = 0;
        }
      }
    }
    const working = t && t.phase === 1 && (t.type === 'gather' || t.type === 'build' || t.type === 'repair' || t.type === 'dig' || t.type === 'dismantle');
    // About a day and a half from full to empty: three meals a day keeps people fed, missing them shows
    v.hunger = Math.max(0, v.hunger - dt * (100 / (0.75 * DAY)) * (ay < 12 ? 0.75 : 1) * (sleeping ? 0.6 : 1) * (working ? 1.2 : 1));
    if (!sleeping) v.social = Math.max(0, (v.social == null ? 60 : v.social) - dt * 100 / (1.4 * DAY));
    if (working) v.workT = (v.workT || 0) + dt; else if (sleeping) v.workT = 0;
    if (hasQ(v, 'loner') && !sleeping) v.social = Math.min(100, v.social + dt * 60 / (1.4 * DAY));
    if (hasQ(v, 'hummer') && !v.say && !sleeping && chance(dt / 150)) say(v, 'note', 3);
    // Notice things on the way past: a body by the path, a friend's body most of all
    if ((S._n + v.id) % 8 === 0 && S.corpses.length && !sleeping && !v.under) {
      for (const c of S.corpses) {
        if (c.found || Math.abs(c.x - v.x) > 30) continue;
        c.found = true;
        if (c.kind === 'person') {
          log(`${v.name} came across the body of ${c.name} ${c.surname}.`, 'bad');
          say(v, 'tear', 8);
          if (c.friends && c.friends.indexOf(v.id) >= 0 && ay >= 14 && !(v.task && FIRE_OK[v.task.type])) { endTask(v); v.think = 0; }
        }
      }
    }
    if (v.drunk > 0) v.drunk = Math.max(0, v.drunk - dt * 22 / HOUR);
    // Hunger shows: a rumbling stomach, then a gaunt, slow walk
    if (!v.say && !sleeping && v.hunger < 30 && chance(dt / (v.hunger < 12 ? 25 : 70))) say(v, 'food', 4);
    if (floodCheck(v, env, dt, ay)) return;
    if ((fireAny || (S.burning && S.burning.length) || (S.disaster && S.disaster.type === 'wildfire')) && burnCheck(v, dt)) return;
    v.thirst = Math.max(0, v.thirst - dt * (100 / (0.8 * DAY)) * (env.temp > 26 ? 1.45 - 0.35 * itemRatio('linens') : 1) * (sleeping ? 0.5 : 1));
    if (sleeping) v.energy = Math.min(100, v.energy + dt * 100 / (7 * HOUR));
    else v.energy = Math.max(0, v.energy - dt * 100 / (17 * HOUR) * (working ? 1.4 : 1) * (has(v, 'lazy') ? 1.1 : 1) / (v.stamina || 1));

    const fire = litFire();
    const nearFire = fire && Math.abs(fire.x - v.x) < (fire.type === 'hearth' ? 40 : 32);
    const home = sleepsIn(v);
    const inHome = !!home;
    const shelterK = inHome ? (BUILD[home.type].tier >= 6 ? 0.03 : BUILD[home.type].tier >= 4 ? 0.08 : BUILD[home.type].tier >= 2 ? 0.15 : 0.3) : 1;
    const dressed = Math.max(0.15, 1 - 0.3 * Math.max(itemRatio('clothes'), itemRatio('cloth')) - 0.35 * itemRatio('furs') - 0.5 * fx('warm'));
    const blanket = sleeping ? 1 - 0.35 * itemRatio('blankets') : 1;
    const savvy = 1 - 0.25 * know(v, 'weather');
    let dW = env.temp >= 16 ? 25 : -(16 - env.temp) * 1.3 * shelterK * (has(v, 'hardy') ? 0.7 : 1) * dressed * blanket * savvy;
    if (env.precip && !inHome) dW -= 4;
    if (nearFire) dW = Math.max(dW + 45, 30);
    // No fire: people huddle together for warmth
    else if (dW < 0 && !fire && S.villagers.length < 30 && S.villagers.filter((o) => o !== v && Math.abs(o.x - v.x) < 8).length >= 2) dW *= 0.6;
    v.warmth = E.clamp(v.warmth + dW * dt / HOUR, 0, 100);

    let dH = 0;
    if (v.hunger <= 0) dH -= 6;
    if (v.thirst <= 0) dH -= 8;
    if (v.warmth <= 0) dH -= 9;
    if (v.sick) dH -= v.sick.sev * 1.1 * (0.6 + 0.4 * dif('illness'));
    // Some illnesses just pass after a while (food poisoning, bee stings)
    if (v.sick && v.sick.until && S.elapsed > v.sick.until) { logMinor(`${v.name} has got over ${v.sick.name}.`, 'good'); v.sick = null; }
    else if (v.hunger > 25 && v.warmth > 25 && v.thirst > 20) dH += sleeping ? 5 : 2;
    v.health = E.clamp(v.health + dH * dt / HOUR, 0, 100);
    if (v.health <= 0) {
      die(v, v.thirst <= 0 ? 'thirst' : v.hunger <= 0 ? 'starvation' : v.warmth <= 0 ? 'the cold' : v.sick ? v.sick.name : 'their injuries');
      return;
    }
if ((S._n + v.id) % 4 === 0) {
        const mt = (v.hunger + v.warmth + v.energy + v.health + v.thirst) / 5 + (has(v, 'cheerful') ? 10 : 0) +
      (v.partner ? 5 : 0) + (S.townName ? 5 : 0) + Math.min(10, S.props.length) + (v.happyUntil > S.elapsed ? 15 : 0) +
      10 * itemRatio('jewellery') + (age(v) < 12 ? 10 * itemRatio('toys') : 0) + 3 * (itemRatio('mirrors') + itemRatio('combs') + itemRatio('ale')) +
      (S.festivalUntil > S.elapsed ? 6 * (itemRatio('flutes') + itemRatio('masks')) : 0) - (v.sick ? 20 : 0) - (scarce() ? 10 : 0) +
      Math.min(20, fx('mood')) - (S.power && S.power.ratio < 0.8 ? 6 : 0) - (S.crisis ? 8 : 0) - (S.griefUntil > S.elapsed ? 15 : 0) -
      (v.griefUntil > S.elapsed ? 12 : 0) - (v.hangover > S.elapsed ? 8 : 0) - Math.min(12, (S._stench || 0) * 4) +
      ((v.social || 0) < 25 ? -8 : (v.social || 0) > 70 ? 4 : 0) + (S.favId === v.id ? 6 : 0) + (v.drunk > 20 ? 6 : 0) - (v.hunger < 30 ? 8 : 0) +
      (hasQ(v, 'jolly') ? 8 : 0) - (hasQ(v, 'worrier') ? 8 : 0) - ((v.lonely || 0) >= 2 ? 12 : 0) + (hasQ(v, 'rainlover') && env.precip === 'rain' ? 8 : 0) +
      (v.faith && S.buildings.some((b) => BUILD[b.type].kind === 'shrine' && isOn(b)) ? 4 : 0) - (env.temp > 30 && itemRatio('linens') < 0.4 ? 6 : 0);
    v.mood += (E.clamp(mt, 0, 100) - v.mood) * Math.min(1, dt * 4 / (2 * HOUR));
    }

    if (rampAny && !v.mad && madDanger(v, ay)) { /* reacting to an attacker */ }
    else checkDanger(v, fire, ay, inHome && tierOf(home) >= 2);
    // Fire! Drop whatever you are doing (every few seconds, people check)
    if ((fireAny || (S.burning && S.burning.length) || (S.disaster && S.disaster.type === 'wildfire')) && ay >= 12 && (S._n + v.id) % 15 === 0 && v.task && !FIRE_OK[v.task.type] && !v.under) {
      const near = S.buildings.some((b) => b.fire > 0 && !b.ruin && Math.abs(b.x - v.x) < 320) || (burningNear() && Math.abs(burningNear().x - v.x) < 280) ||
        (S.disaster && S.disaster.type === 'wildfire' && Math.abs(S.disaster.x - v.x) < 450);
      if (near && !(v.task.type === 'sleep' && v.task.phase === 1 && chance(0.6))) { endTask(v); v.think = 0; }
    }

    v.think -= dt;
    // Jobs that fix the cold aren't interrupted by it: lighting the campfire, fetching wood for it, feeding it
    const tk = v.task;
    const urgentOk = URGENT_OK[tk && tk.type] || (tk && tk.type === 'fuel') ||
      (tk && tk.type === 'build' && v.thirst > 8 && v.hunger > 5 && (() => { const b = bById(tk.b); return b && b.type === 'campfire'; })()) ||
      (tk && tk.type === 'gather' && tk.res === 'wood' && !fire && v.thirst > 8 && v.hunger > 5);
    if (v.task && (v.warmth < 22 || v.thirst < 12 || v.hunger < 10) && !urgentOk && v.think > 3) v.think = 0;
    if (v.task && (v.warmth < 22 || v.thirst < 12 || v.hunger < 10) && v.think <= 0 && !urgentOk) endTask(v);
    if (!v.task || (v.think <= 0 && (interruptible(v.task) || (v.mad && v.task.type !== 'stalk' && v.task.type !== 'rampage')))) {
      const nt = think(v, env, ay, fire);
      if (nt && (!v.task || nt.type !== v.task.type || nt.res !== v.task.res)) setTask(v, nt);
      v.think = 20 + rnd() * 15;
    }
    if (v.task && runTask(v, v.task, env, dt, ay) && v.task && v.alive) {
      if (LEARN[v.task.type]) S.knowledge += 0.75 * LEARN[v.task.type] * (has(v, 'curious') ? 1.5 : 1);
      const quick = (v.task.timer || 0) < 2 && !v.task.phase;
      endTask(v);
      if (quick) v.think = Math.min(v.think, 2);
    }
  }
  const FIRE_OK = { bucket: 1, panic: 1, flee: 1, fight: 1, escape: 1, rescue: 1, brawl: 1, ko: 1, trapped: 1, lost: 1, rest: 1, rampage: 1, stalk: 1, shelter: 1 };
  const URGENT_OK = { warm: 1, eat: 1, meal: 1, drink: 1, sleep: 1, rest: 1, flee: 1, fight: 1, shelter: 1, forage: 1, bucket: 1, rampage: 1, stalk: 1,
    escape: 1, rescue: 1, brawl: 1, ko: 1, fruit: 1, lost: 1, search: 1, trapped: 1, clearmine: 1, firestart: 1 };
  // Learning by doing: knowledge gained when a task is finished
  const LEARN = { gather: 0.1, hunt: 0.3, fish: 0.2, build: 0.3, craft: 0.5, goods: 0.04, cook: 0.1, settrap: 0.2, checktrap: 0.1,
    field: 0.2, smelt: 0.5, explore: 1, plant: 0.1, repair: 0.1, gear: 0.6, dig: 0.3, fibre: 0.05, bury: 0.1 };

  // ---------- Floods: wading, swimming and drowning ----------
  const bodyH = (ay) => (ay < 4 ? 6 : ay < 12 ? 8.5 : 11.5);
  function waterDepthAt(x) {
    let d = floodDepth(x);
    const D = S.disaster;
    if (D && D.type === 'tsunami' && D.phase === 'drain' && x > D.reach) d = Math.max(d, 8 * (1 - D.t / (3 * HOUR)) * Math.min(1, (x - D.reach) / 40));
    return d;
  }
  // Returns true if the villager died
  function floodCheck(v, env, dt, ay) {
    if (v.boat || v.under) { v.swimming = 0; return false; }
    let d = (S.flood || S.disaster) ? waterDepthAt(v.x) : 0;
    // On the bridge the water has to come up over the deck before it matters
    const br = S.world.bridge;
    if (d > 0 && br && v.x >= br.a && v.x <= br.b) d = Math.max(0, d - (S.world.ground[Math.round(v.x)] - br.y));
    v.wade = d > 1 ? d : 0;
    const ht = bodyH(ay);
    if (d > ht * 0.75) {
      const swimmer = (v.swim || 0) >= 0.5 && v.health > 25 && ay >= 6;
      v.swimming = swimmer ? 1 : 2;
      v.breath = Math.max(0, (v.breath == null ? 100 : v.breath) - dt * (swimmer ? 100 / 900 : 100 / 70));
      if (v.breath <= 0) {
        v.health -= dt * 1.2;
        if (v.health <= 0) { die(v, 'drowning'); return true; }
      }
      if (v.floodLog !== (S.flood ? S.flood.id : 1)) {
        v.floodLog = S.flood ? S.flood.id : 1;
        log(swimmer ? `${v.name} is swimming for it through the floodwater.` : `${v.name} is caught in the floodwater and can't swim!`, swimmer ? 'info' : 'bad');
      }
      if (!v.task || (v.task.type !== 'escape' && v.task.type !== 'rescue')) { setTask(v, { type: 'escape' }); v.think = 5; }
      if (!v.say && chance(dt / (swimmer ? 8 : 2))) say(v, swimmer ? 'chat' : '!', 2);
      // Someone brave who can swim goes in after a non-swimmer
      if (!swimmer && !S.villagers.some((o) => o.task && o.task.type === 'rescue' && o.task.who === v.id) && chance(dt / 4)) {
        let best = null, bd = 160;
        for (const o of S.villagers) {
          if (o === v || age(o) < 15 || age(o) > 60 || o.health < 50 || (o.swim || 0) < 0.5 || o.swimming || has(o, 'timid')) continue;
          if (o.task && ['escape', 'rescue', 'fight', 'flee', 'sleep'].indexOf(o.task.type) >= 0) continue;
          const dd = Math.abs(o.x - v.x) - (isKin(o, v) ? 60 : 0) - (has(o, 'brave') ? 40 : 0);
          if (dd < bd) { bd = dd; best = o; }
        }
        if (best) { setTask(best, { type: 'rescue', who: v.id }); say(best, '!', 4); }
      }
      return false;
    }
    v.swimming = 0;
    // Wading in rising water: get out while you still can
    if (d > 1.5 && S.flood && (!v.task || ['escape', 'rescue', 'flee', 'fight'].indexOf(v.task.type) < 0)) { setTask(v, { type: 'escape' }); v.think = 5; }
    if (v.breath < 100) v.breath = Math.min(100, (v.breath == null ? 100 : v.breath) + dt * 4);
    return false;
  }
  // How close x is to flames (0 = none nearby, 1 = in them), with an extra safety margin in world units
  function heatAt(x, margin) {
    let hot = 0, src = x;
    const D = S.disaster;
    if (D && D.type === 'wildfire' && Math.abs(x - D.x) < 4 + (D.heat || 1) * 3 + margin) { hot = 1.5 * (D.heat || 1); src = D.x; }
    if (S.burning) for (const id of S.burning) {
      const n = nById(id);
      if (n && n.fire > 0 && Math.abs(n.x - x) < (n.type === 'tree' ? 5 : 3) + margin) { hot = Math.max(hot, 1); src = n.x; }
    }
    if (fireAny) for (const b of S.buildings) if (b.fire > 0 && !b.ruin && Math.abs(b.x - x) < b.w / 2 - 2 + margin) { hot = Math.max(hot, 0.5 + b.fire * 0.5); src = b.x; }
    return hot ? { hot, x: src } : null;
  }
  // Somewhere to run to that is actually clear of fire, without running through flames to get there.
  // Tries the side away from the fire first. Fire-wise people pick a spot with more room to spare.
  function fireEscape(v, src) {
    const margin = 6 + 10 * know(v, 'firesafety');
    const away = Math.sign(v.x - src) || 1;
    let best = null;
    for (const side of [away, -away]) {
      let left = false;
      for (let d = 2; d < 400; d += 2) {
        const x = v.x + side * d;
        if (x < S.world.landMin + 2 || x > S.world.landMax - 2) break;
        const hot = heatAt(x, 0);
        if (!hot) left = true;
        else if (left) break; // more fire further on: don't run through it
        if (left && !heatAt(x, margin)) { if (!best || d < best.d) best = { x: x + side * 4, d }; break; }
      }
    }
    return best ? clampLand(best.x) : clampLand(v.x + away * 60);
  }
  const anyFlames = () => fireAny || (S.burning && S.burning.length) || (S.disaster && S.disaster.type === 'wildfire');
  // Someone died in a fire: everyone who saw it learns to fear the flames
  function fireDeathLesson(v) {
    for (const o of S.villagers) if (o !== v && Math.abs(o.x - v.x) < 220) learn(o, 'firesafety', 0.3);
    if (!S.fireLesson) { S.fireLesson = S.elapsed; log(`After losing ${v.name} to the flames, the people of ${S.townName || 'the camp'} have learnt to keep their distance from fire.`, 'big'); }
  }
  // Standing in flames: burns, and a dash away from them. Returns true if it killed them.
  function burnCheck(v, dt) {
    if (v.under || v.boat) return false;
    // Firefighters keep their distance; they only get burned if they end up right in the flames
    const bucket = v.task && v.task.type === 'bucket';
    let hot = 0, fx0 = v.x;
    if (bucket) {
      const D0 = S.disaster;
      if (D0 && D0.type === 'wildfire' && Math.abs(v.x - D0.x) < 3) hot = 1;
      if (S.burning) for (const id of S.burning) { const n = nById(id); if (n && n.fire > 0 && Math.abs(n.x - v.x) < 2) hot = 1; }
      if (!hot) return false;
    }
    const D = S.disaster;
    if (D && D.type === 'wildfire' && Math.abs(v.x - D.x) < 4 + (D.heat || 1) * 3) { hot = 1.5 * (D.heat || 1); fx0 = D.x; }
    if (S.burning) for (const id of S.burning) {
      const n = nById(id);
      if (n && n.fire > 0 && Math.abs(n.x - v.x) < (n.type === 'tree' ? 5 : 3)) { hot = Math.max(hot, 1); fx0 = n.x; }
    }
    if (fireAny) for (const b of S.buildings) if (b.fire > 0 && !b.ruin && Math.abs(b.x - v.x) < b.w / 2 - 2) { hot = Math.max(hot, 0.5 + b.fire * 0.5); fx0 = b.x; }
    if (!hot) return false;
    // Those who know about fire get out quickly and cover up; everyone learns the hard way
    const safe = know(v, 'firesafety');
    v.health -= dt * 2.5 * hot * (1 - 0.6 * safe);
    v.hurtT = 0.3;
    if (!v.say) say(v, '!', 2);
    if (chance(dt / 2)) learn(v, 'firesafety', 0.05);
    if (v.health <= 0) { fireDeathLesson(v); die(v, 'the fire'); return true; }
    // Running, but not into more fire: re-plan if the spot they're running to is burning too
    const tk = v.task;
    // (also anyone running from wolves or raiders who has ended up in flames, and anyone escaping a flood)
    const replan = tk && ((tk.type === 'flee' && (!tk.fire || tk.x == null || heatAt(tk.x, 2))) || tk.type === 'escape');
    if (!tk || replan || ['flee', 'escape', 'rescue', 'rampage'].indexOf(tk.type) < 0) setTask(v, { type: 'flee', from: -1, fire: true, x: fireEscape(v, fx0) });
    return false;
  }
  // Nearest dry ground from x (or null)
  function dryLand(x, ht) {
    for (let k = 2; k < 600; k += 2) {
      for (const s of [-1, 1]) {
        const xx = Math.round(x + s * k);
        if (xx < S.world.landMin || xx > S.world.landMax) continue;
        if (waterDepthAt(xx) < ht * 0.3 && !S.world.water[xx]) return xx;
      }
    }
    return null;
  }

  // What someone fights with: their weapon, else an axe or pick, else bare fists
  function fightGear(v) {
    const w = gearDef(v, 'weapon');
    if (w) return { slot: 'weapon', fight: w.fight, reach: Math.min(w.reach, 30), look: w.look, ranged: w.reach > 20, thrown: !!w.thrown };
    const a = gearDef(v, 'axe');
    if (a) return { slot: 'axe', fight: 5 + a.tier * 2, reach: 5, look: 'axe' };
    const p = gearDef(v, 'pick');
    if (p) return { slot: 'pick', fight: 4 + p.tier * 2, reach: 5, look: 'pick' };
    return { slot: null, fight: 2.5, reach: 3, look: null };
  }
  // Somewhere safe to run to: the fire, a proper house, or the crowd, rather than just "away"
  function safePlace(v, from) {
    const f = litFire();
    // A proper house first (their own or one they can bunk in), then the fire where everyone else is
    const own = v.home && bById(v.home);
    const h = own && tierOf(own) >= 2 ? own : bunkFor(v);
    if (h && Math.abs(h.x - v.x) < 320 && Math.sign(h.x - v.x) !== Math.sign(from - v.x)) return h.x;
    if (f && Math.abs(f.x - v.x) < 260 && Math.sign(f.x - v.x) !== Math.sign(from - v.x)) return f.x + (rnd() * 16 - 8);
    if (f && Math.abs(f.x - v.x) < 200) return f.x + (rnd() * 16 - 8);
    return v.x + (v.x < from ? -110 : 110);
  }
  // Fight only with a decent chance: enough armed friends nearby, or a good weapon and some nerve
  // Nerve: how likely someone is to stand and fight. Their own nature, how tough they are, and (for wolves) what they know of them.
  function courage(v, wolves) {
    return (v.nerve == null ? 0.5 : v.nerve) + (has(v, 'brave') ? 0.35 : 0) - (has(v, 'timid') ? 0.45 : 0) + (v.skills.fight - 1) * 0.5 +
      (wolves ? 0.3 * know(v, 'wolves') : 0) + (has(v, 'strong') ? 0.1 : 0);
  }
  function willFight(v, ay, foes, x, wolves) {
    if (ay < 16 || ay >= 60 || v.health < 45) return false;
    const c = courage(v, wolves);
    if (c < 0.15) return false;
    const me = fightGear(v);
    let side = me.fight * v.skills.fight;
    for (const o of S.villagers) if (o !== v && Math.abs(o.x - x) < 90 && o.task && (o.task.type === 'fight' || o.task.type === 'muster')) side += fightGear(o).fight;
    const odds = side / (foes * 8);
    // The braver they are, the worse the odds they'll take on
    return odds >= 1.35 - c;
  }
  function checkDanger(v, fire, ay, inHome) {
    if (S.raiders.length && !inHome && !(v.task && (v.task.type === 'flee' || v.task.type === 'fight'))) {
      const r = raiderNear(v, 70);
      const alarm = S.alarm && S.elapsed < S.alarm.until;
      const rr = r || (alarm ? raiderNear(v, 220) : null);
      if (rr) {
        const foes = S.raiders.filter((q) => q.state !== 'escape' && Math.abs(q.x - rr.x) < 60).length;
        if (willFight(v, ay, foes * 0.8, rr.x) || (hasB('barracks') && v.role && v.role.k === 'guard')) { setTask(v, { type: 'fight', raider: rr.id, x0: v.x }); say(v, '!', 4); return; }
        if (r) { setTask(v, { type: 'flee', from: -1, x: safePlace(v, r.x) }); say(v, '!', 5); return; }
      }
    }
    if (inHome || v.under) return;
    if (v.task && (v.task.type === 'flee' || v.task.type === 'fight' || v.task.type === 'escape')) return;
    const armed = gearDef(v, 'weapon');
    // A bear close by: the well armed and brave stand their ground, everyone else runs
    if (S._bear) {
      for (const a of S.animals) {
        if (a.kind !== 'bear' || a.calm > S.elapsed || Math.abs(a.x - v.x) > (a.angry > S.elapsed ? 80 : 45)) continue;
        if (armed && armed.tier >= 2 && willFight(v, ay, 3, a.x)) { setTask(v, { type: 'fight', bear: a.id, x0: v.x }); say(v, '!', 4); }
        else { setTask(v, { type: 'flee', from: -1, x: safePlace(v, a.x) }); say(v, '!', 5); }
        return;
      }
    }
    if (!S.wolves.length) return;
    let w = null, best = 1e9;
    for (const wf of S.wolves) {
      const p = byId(S.packs, wf.pack);
      if (p && p.state === 'flee') continue;
      const d = Math.abs(wf.x - v.x);
      if (d < best) { best = d; w = wf; }
    }
    if (!w) return;
    const alarm = S.alarm && S.elapsed < S.alarm.until && Math.abs(S.alarm.x - v.x) < 110;
    if (best > 55 && !alarm) return;
    // The fire doesn't keep wolves off any more: only being indoors does
    // Only wolves that are actually coming for people are worth a fight; others are best left alone
    const p = byId(S.packs, w.pack);
    const hostile = p && p.prey && p.prey.k === 'v' && (p.state === 'chase' || p.state === 'stalk');
    const foes = S.wolves.filter((q) => q.pack === w.pack && Math.abs(q.x - w.x) < 50).length;
    // Standing ready at the muster point: hold the line unless the wolves come on
    if (v.task && v.task.type === 'muster' && !hostile && best > 15) return;
    if ((hostile || best < 15) && willFight(v, ay, foes, w.x, true)) { setTask(v, { type: 'fight', wolf: w.id, x0: v.x }); say(v, '!', 4); }
    else if (best <= 55) {
      setTask(v, { type: 'flee', from: w.id, x: safePlace(v, w.x) });
      say(v, '!', 5);
    }
  }

  // ---------- Jobs ----------
  // Every adult holds one job. In working hours (weekdays, daytime) they go to their
  // workplace and do it; outside those hours they do chores, rest and socialise.
  const ROLE_LABEL = {
    teacher: 'Teacher', healer: 'Healer', priest: 'Priest', scholar: 'Scholar', farmer: 'Farmer', herder: 'Herder',
    beekeeper: 'Beekeeper', fisher: 'Fisher', hunter: 'Hunter', woodcutter: 'Woodcutter', quarrier: 'Stonecutter',
    builder: 'Builder', cook: 'Cook', crafter: 'Craftsperson', guard: 'Guard', trader: 'Shopkeeper', forager: 'Forager',
    worker: 'Worker', labourer: 'Labourer', shopkeep: 'Stallholder',
  };
  const WORKER_LABEL = {
    bloomery: 'Ironworker', mine: 'Miner', quarry: 'Quarry worker', stables: 'Stable hand', mint: 'Coin maker', watermill: 'Miller',
    glassworks: 'Glassblower', windmill: 'Miller', bakery: 'Baker', guildhall: 'Guild artisan', sawmill: 'Sawyer', coalmine: 'Coal miner',
    factory: 'Factory hand', steelworks: 'Steelworker', carworks: 'Car maker', lab: 'Scientist', office: 'Office worker', robotworks: 'Robot engineer',
  };
  const typesOf = (list) => S.buildings.filter((b) => isOn(b) && list.indexOf(b.type) >= 0);
  const SCHOOLS = ['school', 'academy', 'university'], HEALS = ['healer', 'hospital', 'medcentre', 'clinic'], SHRINES = ['shrine', 'temple', 'cathedral'];
  const STUDIES = ['library', 'academy', 'university', 'printshop', 'aicore', 'newsoffice', 'tvstudio'];
  const GUARDS = ['tower', 'barracks', 'keep', 'police'], SHOPS = ['market', 'forum', 'deptstore', 'supermarket'];
  function localTime(env) { const d = new Date(env.ms); return { h: d.getHours() + d.getMinutes() / 60, wd: d.getDay() }; }
  const restDay = (env) => { const w = localTime(env).wd; return w === 0 || w === 6; };
  function workTime(env) { const { h } = localTime(env); return !restDay(env) && !env.isNight && h >= 8 && h < 17; }
  function schoolTime(env) { const { h } = localTime(env); return !restDay(env) && h >= 9 && h < 15; }
  function recess(env) { const { h } = localTime(env); return (h >= 10.5 && h < 10.85) || (h >= 12.5 && h < 13.25); }
  function roleLabel(v) {
    if (!v.role) return age(v) < 5 ? 'Toddler' : age(v) < 16 ? (typesOf(SCHOOLS).length ? 'Pupil' : 'Child') : age(v) >= 65 ? 'Retired' : 'No job yet';
    if (v.role.k === 'worker') { const b = bById(v.role.b); return b ? WORKER_LABEL[b.type] || 'Worker' : 'Worker'; }
    return ROLE_LABEL[v.role.k] || v.role.k;
  }
  function assignRoles() {
    const adults = S.villagers.filter((v) => { const a = age(v); return a >= 16 && a < 65; });
    const kids = S.villagers.filter((v) => age(v) >= 5 && age(v) < 16).length;
    const pop = S.villagers.length;
    const fields = S.buildings.filter((b) => b.type === 'field' && isOn(b)).length;
    const want = [];
    const need = (k, n, b) => { for (let i = 0; i < n; i++) want.push({ k, b }); };
    const sch = typesOf(SCHOOLS);
    if (sch.length && kids) need('teacher', Math.min(3, 1 + Math.floor(kids / 12)));
    need('woodcutter', 1 + Math.floor(pop / 18));
    if (!fields || S.eraIdx < 2) need('forager', fields ? 1 : 1 + Math.floor(pop / 10));
    if (S.eraIdx < 5) need('hunter', 1 + Math.floor(pop / 14));
    need('farmer', Math.min(fields, Math.ceil(fields * 0.8)));
    need('builder', 1 + Math.floor(pop / 14));
    if (typesOf(HEALS).length || S.techs.herbalism) need('healer', 1 + (pop > 40 ? 1 : 0));
    for (const b of S.buildings) { const J = isOn(b) && BUILD[b.type].job; if (J) need('worker', J.slots, b.id); }
    if (S.techs.fishing) need('fisher', 1 + (biome().sea ? 1 : 0));
    if (pop >= 8) need('cook', 1 + Math.floor(pop / 40));
    if (S.techs.masonry || hasB('mineshaft')) need('quarrier', hasB('mineshaft') ? 1 + Math.floor(pop / 20) : 1);
    for (const b of S.buildings) if (b.type === 'pen' && isOn(b)) need('herder', 1);
    if (S.buildings.some((b) => b.type === 'hives' && isOn(b))) need('beekeeper', 1);
    if (typesOf(SHRINES).length && believers().length >= 3) need('priest', 1);
    if (pop >= 10) need('scholar', Math.min(4, typesOf(STUDIES).length));
    if (typesOf(GUARDS).length) need('guard', Math.min(3, typesOf(GUARDS).length));
    if (typesOf(SHOPS).length) need('trader', 1);
    for (const b of S.buildings) if (b.type === 'stall' && isOn(b)) need('shopkeep', 1, b.id);
    need('crafter', 1 + Math.floor(pop / 16));
    // Fill jobs in priority order. Someone already doing a job keeps it; otherwise the best suited person takes it.
    const free = adults.slice();
    const fit = (v, k) => (k === 'woodcutter' ? v.skills.wood : k === 'hunter' || k === 'guard' ? v.skills.fight : k === 'builder' || k === 'quarrier' || k === 'worker' ? v.skills.build :
      k === 'forager' || k === 'farmer' || k === 'herder' ? v.skills.forage : k === 'teacher' || k === 'scholar' || k === 'priest' ? (has(v, 'curious') ? 1.4 : 1) + age(v) / 100 : 1) * (has(v, 'hardworking') ? 1.1 : 1);
    for (const o of want) {
      if (!free.length) break;
      let i = free.findIndex((v) => v.role && v.role.k === o.k && (v.role.b || 0) === (o.b || 0));
      if (i < 0) {
        // Prefer people without a job, or whose job is no longer wanted
        let best = -1, bs = -1e9;
        free.forEach((v, j) => {
          const keeps = v.role && want.some((w2) => w2 !== o && w2.k === v.role.k);
          const sc = fit(v, o.k) - (keeps ? 0.6 : 0);
          if (sc > bs) { bs = sc; best = j; }
        });
        i = best;
      }
      const v = free.splice(i, 1)[0];
      const old = v.role ? roleLabel(v) : null;
      v.role = { k: o.k, b: o.b || 0 };
      if (S.townName && old !== roleLabel(v) && (o.k === 'teacher' || o.k === 'healer' || o.k === 'priest')) log(`${v.name} is now ${S.townName}'s ${roleLabel(v).toLowerCase()}.`);
    }
    for (const v of free) v.role = { k: 'labourer', b: 0 };
    for (const v of S.villagers) if (age(v) < 16 || age(v) >= 65) v.role = null;
  }
  // What someone does at work. Returns a task, or null to fall back on general jobs.
  function roleTask(v, env, ay) {
    const r = v.role;
    if (!r) return null;
    const st = S.stock;
    // Bitter cold keeps most outdoor workers by the fire
    if (env.temp < -6 && ['woodcutter', 'forager', 'hunter', 'fisher', 'farmer', 'quarrier', 'herder', 'beekeeper'].indexOf(r.k) >= 0 && chance(0.7)) return null;
    const one = (list) => { const bs = typesOf(list); return bs.length ? bs[v.id % bs.length] : null; };
    const duty = (b, verb, pose) => (b ? { type: 'duty', b: b.id, verb, pose: pose || 'stand' } : null);
    switch (r.k) {
      case 'teacher': { const b = one(SCHOOLS); return b && schoolTime(env) ? { type: 'teach', b: b.id } : b ? duty(b, 'Marking lessons', 'sit') : null; }
      case 'healer': {
        if (S.villagers.some((o) => o.sick && !o.sick.tended) && !anyoneDoing('heal')) return { type: 'heal' };
        if (S.techs.herbalism && (st.herbs || 0) < 8 && !S.techs.antibiotics) return { type: 'herbs' };
        return duty(one(HEALS), 'Seeing patients', 'craft');
      }
      case 'priest': return duty(one(SHRINES), 'Leading the prayers', 'cheer');
      case 'scholar': { const b = one(STUDIES); return b ? { type: 'study', b: b.id } : null; }
      case 'farmer': {
        const f = S.buildings.find((b) => b.type === 'field' && isOn(b) && fieldNeedsWork(b, env) && workersOn('field', b.id) < 2);
        if (f) return { type: 'field', b: f.id };
        if (env.seasonIdx !== 3 && treesNear(260) < 10) return { type: 'plant' };
        return landscapeSpot() != null ? { type: 'landscape' } : null;
      }
      case 'herder': {
        const p = S.buildings.find((b) => b.type === 'pen' && isOn(b) && (b.produce || 0) >= 2 && workersOn('pen', b.id) === 0);
        if (p) return { type: 'pen', b: p.id };
        const pen = S.buildings.filter((b) => b.type === 'pen' && isOn(b))[v.id % Math.max(1, S.buildings.filter((b) => b.type === 'pen' && isOn(b)).length)];
        return duty(pen, 'Watching over the flock');
      }
      case 'beekeeper': {
        const h = S.buildings.find((b) => b.type === 'hives' && isOn(b));
        return h && (h.honey || 0) >= 2 ? { type: 'honey', b: h.id } : duty(h, 'Checking the hives', 'craft');
      }
      case 'fisher': {
        const dock = S.buildings.find((b) => BUILD[b.type].kind === 'dock' && isOn(b));
        if (dock && !anyoneDoing('boat') && env.alt > 5 && st.food + st.cooked < foodCap()) return { type: 'boat', b: dock.id };
        const pond = S.buildings.find((b) => b.type === 'fishpond' && isOn(b) && b.fish >= 2 && workersOn('pond', b.id) === 0);
        return pond ? { type: 'pond', b: pond.id } : { type: 'fish' };
      }
      case 'hunter': {
        const ripe = S.traps.find((tr) => !tr.claim && (tr.caught || S.elapsed - tr.set > DAY));
        if (ripe) return { type: 'checktrap', trap: ripe.id };
        if (S.techs.traps && S.traps.length < 2 + Math.floor(S.villagers.length / 4) && chance(0.3)) return { type: 'settrap' };
        const carcass = S.corpses.find((c) => c.kind !== 'person' && !c.claim && S.elapsed - c.died < 0.8 * DAY && (c.eaten || 0) < 0.8 && Math.abs(c.x - v.x) < 600);
        if (carcass) return { type: 'butcher', c: carcass.id };
        return gearOf(v, 'weapon') && S.animals.some((a) => !a.hunter && Math.abs(a.x - v.x) < 500 && (a.kind !== 'bear' || gearDef(v, 'weapon').reach >= 14)) ? { type: 'hunt' } : null;
      }
      case 'woodcutter':
        if (hasProp('choppingblock') && st.wood >= 3 && st.firewood < 10 && !anyoneDoing('chop') && chance(0.3)) return { type: 'chop' };
        if (st.wood > 120 + S.villagers.length * 3) return env.seasonIdx !== 3 && treesNear(260) < 14 ? { type: 'plant' } : null;
        return findNode('tree', v.x, v.id) ? { type: 'gather', res: 'wood' } : null;
      case 'forager': return st.food + st.cooked < foodCap() * 0.8 && findNode('bush', v.x, v.id) ? { type: 'gather', res: 'food' } : null;
      case 'quarrier': {
        const q = S.buildings.find((b) => (b.type === 'quarry' || b.type === 'mine') && isOn(b) && workersOn('work', b.id) < BUILD[b.type].job.slots &&
          Object.keys(BUILD[b.type].job.cap).every((k) => (st[k] || 0) < BUILD[b.type].job.cap[k]));
        if (q) return { type: 'work', b: q.id };
        const ms = S.buildings.find((b) => b.type === 'mineshaft' && isOn(b) && b.tunnel && workersOn('dig', b.id) < 3);
        if (ms && gearOf(v, 'pick') && (st.stone < 160 || st.ore < 30)) return { type: 'dig', b: ms.id };
        if (S.techs.mining && st.ore < 12 && gearOf(v, 'pick') && chance(0.4)) return { type: 'gather', res: 'ore' };
        return st.stone < 100 + S.villagers.length * 2 && findNode('rock', v.x, v.id) ? { type: 'gather', res: 'stone' } : null;
      }
      case 'builder': {
        const site = S.buildings.find((b) => isSite(b) && workersOn('build', b.id) < (b.type === 'field' ? 2 : 4));
        if (site) return { type: 'build', b: site.id };
        const worn = S.buildings.find((b) => b.done && !b.ruin && !b.dismantle && !(b.fire > 0) && !b.upgrading && b.hp < b.maxHp * 0.85 && workersOn('repair', b.id) < 2);
        if (worn && (st.wood >= 1 || st.stone >= 1)) return { type: 'repair', b: worn.id };
        const old = S.buildings.find((b) => b.dismantle && workersOn('dismantle', b.id) < 3);
        if (old) return { type: 'dismantle', b: old.id };
        return landscapeSpot() != null ? { type: 'landscape' } : null;
      }
      case 'cook':
        if (litFire() && st.food >= 3 && st.cooked < S.villagers.length * 2 && !anyoneDoing('cook')) return { type: 'cook' };
        if (st.water < waterCap()) return { type: 'fetchwater' };
        return null;
      case 'crafter':
        if (S.propPlan && affordable(PROPS[S.propPlan].cost) && !anyoneDoing('craft')) return { type: 'craft' };
        return litFire() || S.eraIdx >= 2 ? { type: 'goods' } : null;
      case 'shopkeep': { const b = bById(r.b); return b && isOn(b) ? { type: 'duty', b: b.id, verb: `Selling ${b.what || 'wares'}`, pose: 'craft' } : null; }
      case 'guard': return S.lookoutId === v.id && lookoutTower() ? { type: 'lookout' } : duty(one(GUARDS), 'Standing guard');
      case 'trader':
        if (S.merchant && S.merchant.state === 'trade' && S.merchant.deals < 8 && st.goods >= 1) return { type: 'trade', b: 0 };
        return duty(one(SHOPS), 'Minding the shop', 'craft');
      case 'worker': {
        const b = bById(r.b);
        if (!b || !isOn(b)) return null;
        const J = BUILD[b.type].job;
        return J && affordable(J.in) ? { type: 'work', b: b.id } : duty(b, 'Waiting for materials');
      }
    }
    return null;
  }

  // ---------- Difficulty ----------
  const DIFF = {
    // food: how much each harvest, hunt and catch yields. wolves / raids: how often and how many.
    easy: { births: 1.2, migrants: 1.3, illness: 0.7, events: 0.6, death: 0.5, wear: 0.7, spoil: 0.8, crime: 0.3, food: 1.25, wolves: 0.6, raids: 0.6 },
    normal: { births: 1, migrants: 1, illness: 1, events: 1, death: 1, wear: 1, spoil: 1, crime: 0.7, food: 1, wolves: 1, raids: 1 },
    hard: { births: 0.5, migrants: 0.4, illness: 2, events: 2.2, death: 2.5, wear: 1.6, spoil: 1.7, crime: 1, food: 0.72, wolves: 1.8, raids: 1.7 },
  };
  const dif = (k) => (DIFF[S.settings.difficulty] || DIFF.hard)[k];

  // ---------- Madness and murder ----------
  // Rarely someone snaps. A quiet killer strikes at night and may strike again until caught;
  // a rampage happens in broad daylight and the town has to stop it.
  function madness(env) {
    const pop = S.villagers.length;
    if (!S.townName || pop < 8 || S.villagers.some((v) => v.mad)) return;
    const avgMood = S.villagers.reduce((a, v) => a + v.mood, 0) / pop;
    const p = (1 / 140) * dif('crime') * (pop / 25) * (avgMood < 45 ? 2.5 : avgMood < 60 ? 1.4 : 1) * (S.eraIdx >= 7 ? 0.6 : 1);
    if (!chance(Math.min(0.08, p))) return;
    const adults = S.villagers.filter((v) => age(v) >= 17 && age(v) < 70 && !v.sick);
    if (!adults.length) return;
    const v = roulette(adults.map((o) => [o, Math.max(5, 100 - o.mood) * (has(o, 'gentle') ? 0.3 : 1) * (has(o, 'brave') ? 1.3 : 1)]));
    startMadness(v, chance(0.35) ? 'rampage' : 'killer');
  }
  function startMadness(v, kind) {
    v.mad = { kind, victims: 0, since: S.elapsed, known: kind === 'rampage', next: S.elapsed + (kind === 'killer' ? ri(1, 3) * DAY : 0) };
    if (kind === 'rampage') {
      setTask(v, { type: 'rampage' });
      say(v, '!', 10);
      log(`${v.name} ${v.surname} has snapped and is attacking people!`, 'big');
      S.alarm = { x: v.x, until: S.elapsed + 1800 };
    }
  }
  function arrest(v, how) {
    const m = v.mad;
    if (!m) return;
    const police = hasLine('barracks') || hasB('keep') || hasB('police');
    if (how === 'killed') { die(v, 'the struggle to stop them'); }
    else {
      if (how !== 'fled') log(`${v.name} ${v.surname} was caught${m.victims ? ` after killing ${m.victims} ${m.victims === 1 ? 'person' : 'people'}` : ''} and ${police && S.eraIdx >= 4 ? 'locked away for good' : 'driven out of town'}.`, 'big');
      v.alive = false;
      endTask(v);
      const p = v.partner && vById(v.partner);
      if (p) p.partner = null;
      S.villagers.splice(S.villagers.indexOf(v), 1);
    }
    S.griefUntil = S.elapsed + 3 * DAY;
  }
  function murder(killer, victim) {
    killer.mad.victims++;
    S.stats.murders = (S.stats.murders || 0) + 1;
    die(victim, 'murder');
    S.griefUntil = S.elapsed + 3 * DAY;
  }
  function madDaily(env) {
    for (const v of S.villagers.slice()) {
      const m = v.mad;
      if (!m || m.kind !== 'killer' || !m.victims) continue;
      // Each morning there is a chance the killer is found out
      const watch = (hasB('tower') ? 0.15 : 0) + (hasLine('barracks') || hasB('keep') ? 0.2 : 0) + (hasB('police') ? 0.45 : 0);
      if (chance(0.2 + watch + m.victims * 0.08)) {
        m.known = true;
        log(`The town has worked out who the killer is: ${v.name} ${v.surname}!`, 'big');
        if (chance(0.3)) { setTask(v, { type: 'rampage' }); m.kind = 'rampage'; log(`Cornered, ${v.name} lashes out!`, 'bad'); }
        else arrest(v, 'caught');
      }
    }
  }
  function runRampage(v, t, env, dt) {
    const m = v.mad;
    if (!m) return true;
    t.hit = (t.hit || 0) - dt;
    // Go for whoever is nearest (switching if someone else gets closer), and lash out at anyone in reach
    let best = null, bd = 400;
    for (const o of S.villagers) { if (o === v || age(o) < 10 || o.under) continue; const d = Math.abs(o.x - v.x); if (d < bd) { bd = d; best = o; } }
    // Nobody left to go for: the fury drains away and they run off into the wilds
    if (!best) { log(`${v.name} stares at what they've done, then runs off into the wilds and is never seen again.`, 'big'); arrest(v, 'fled'); return true; }
    const cur = t.target && vById(t.target);
    if (!cur || Math.abs(cur.x - v.x) > bd + 25) t.target = best.id;
    const tg = vById(t.target);
    moveTo(v, tg.x, dt, 2.1);
    if (!v.say) say(v, 'angry', 3);
    if (bd < 4 && t.hit <= 0) {
      t.hit = 1.4;
      t.swing = S.elapsed;
      const G = fightGear(v);
      best.health -= (10 + rnd() * 10 + G.fight) * (S.eraIdx >= 6 ? 1.4 : 1);
      best.hurtT = 0.6;
      say(best, '!', 4);
      if (best.health <= 0) { murder(v, best); t.target = null; }
      else if (!best.task || (best.task.type !== 'fight' && best.task.type !== 'flee')) setTask(best, { type: 'flee', from: -1, x: safePlace(best, v.x) });
    }
    S.alarm = { x: v.x, until: S.elapsed + 300 };
    // Rampages burn out: the killer flees or collapses
    const cap = Math.max(1, Math.min(3 + (v.id % 4), Math.ceil(S.villagers.length * 0.3)));
    if (t.timer > HOUR || m.victims >= cap) { log(`${v.name} runs off into the wilds and is never seen again.`, 'big'); arrest(v, 'fled'); return true; }
    return false;
  }
  function runStalk(v, t, env, dt) {
    const m = v.mad;
    if (!m || !env.isNight) return true;
    if (!t.victim) {
      // Pick someone alone: asleep in a lean-to or out after dark
      const cands = S.villagers.filter((o) => o !== v && age(o) >= 16 && Math.abs(o.x - v.x) < 500 && !S.villagers.some((q) => q !== o && q !== v && Math.abs(q.x - o.x) < 15 && !(q.task && q.task.type === 'sleep')));
      if (!cands.length) return true;
      t.victim = pick(cands).id;
    }
    const tg = vById(t.victim);
    if (!tg) return true;
    if (moveTo(v, tg.x, dt, 0.8)) {
      murder(v, tg);
      log(`A body is found at dawn. Someone in ${S.townName} is a murderer.`, 'bad');
      m.next = S.elapsed + ri(2, 6) * DAY;
      return true;
    }
    return t.timer > 2 * HOUR;
  }
  // Townsfolk spot a rampaging killer and either run or tackle them
  function madDanger(v, ay) {
    const k = S.villagers.find((o) => o.mad && o.mad.kind === 'rampage' && o !== v && Math.abs(o.x - v.x) < 90);
    if (!k || (v.task && (v.task.type === 'fight' || v.task.type === 'flee'))) return false;
    const fighter = ay >= 16 && ay < 60 && v.health > 50 && !has(v, 'timid') && (has(v, 'brave') || (v.role && v.role.k === 'guard') || (v.sex === 'M' && chance(0.4)));
    if (fighter) setTask(v, { type: 'fight', villain: k.id });
    else setTask(v, { type: 'flee', from: -1, x: v.x + (v.x < k.x ? -110 : 110) });
    say(v, '!', 5);
    return true;
  }

  // ---------- Decisions ----------
  function think(v, env, ay, fire) {
    if (v.mad && v.mad.kind === 'rampage') return { type: 'rampage' };
    if (v.mad && v.mad.kind === 'killer' && env.isNight && S.elapsed > v.mad.next && env.sinceSet > 2) return { type: 'stalk' };
    const c = camp();
    const st = S.stock;
    const adult = ay >= 14;
    const night = env.isNight;

    // The first morning: everyone has a good look around their new home before getting to work
    if (S.elapsed < 3 * HOUR && !v.looked && ay >= 4) { v.looked = true; return { type: 'lookabout', n: 5 + Math.floor(rnd() * 4) }; }
    // Fire first: nobody rests until there's a fire
    if (adult && !c && st.wood < 5 && v.energy > 12) return { type: 'gather', res: 'wood' };
    const fm = knowsFire(v);
    // The campfire needs wood before it can be lit
    if (adult && c && !c.done && st.wood < (BUILD.campfire.cost.wood || 5) && v.energy > 12 && workersOn('gather', undefined) < 2) return { type: 'gather', res: 'wood' };
    if (adult && c && !c.done && fm && workersOn('build', c.id) < 3) return { type: 'build', b: c.id };
    // Nobody can make fire yet (or the last one who could has died): a few of them try to work it out
    if (adult && (!c || !c.done || c.fuel <= 0) && !anyFireMaker() && v.energy > 15 && v.thirst > 25 && v.hunger > 15 && S.villagers.filter((o) => o.task && o.task.type === 'firestart').length < 3) return { type: 'firestart' };
    if (ay >= 12 && c && c.done && c.fuel < (night ? 45 : 25) && (c.fuel > 0 || fm) && (st.wood + st.firewood) >= 1 && !anyoneDoing('fuel')) return { type: 'fuel' };
    if (adult && c && c.done && c.fuel <= 0 && night && st.wood + st.firewood < 1 && v.energy > 15 && !anyoneDoing('gather')) return { type: 'gather', res: 'wood' };

    // Fire in a building: some fight it, some panic
    const burning = S.buildings.find((b) => b.fire > 0 && !b.ruin);
    if (burning && Math.abs(burning.x - v.x) < 320 && ay >= 4) {
      if (!v.fireRole || v.fireRole.b !== burning.id) {
        v.fireRole = { b: burning.id, role: ay < 12 || has(v, 'timid') || chance(0.15) ? 'panic' : 'bucket', n: 0 };
      }
      if (v.fireRole.role === 'panic') {
        v.fireRole.n++;
        if (v.fireRole.n > 2 && ay >= 12 && chance(0.5)) v.fireRole.role = 'bucket';
        else return { type: 'panic', b: burning.id };
      }
      return { type: 'bucket', b: burning.id };
    }
    // The alarm has been rung: fighters to the muster point, everyone else indoors
    if (S.muster && S.muster.until > S.elapsed) {
      if (ay >= 16 && ay < 56 && v.health > 50 && !has(v, 'timid') && fightGear(v).fight >= 5 && S.lookoutId !== v.id) {
        const [lo, hi] = townSpan();
        return { type: 'muster', x: clampLand((S.muster.x < stockX() ? lo - 10 : hi + 10) + (rnd() - 0.5) * 20) };
      }
      if (v.home && S.lookoutId !== v.id) return { type: 'shelter', alarm: true };
    }
    // A bushfire reaching town: form a bucket line at the fire front
    const WF = S.disaster && S.disaster.type === 'wildfire' ? S.disaster : null;
    if (WF && ay >= 14 && !has(v, 'timid') && Math.abs(WF.x - v.x) < 450 && S.buildings.some((b) => !b.ruin && Math.abs(b.x - WF.x) < b.w / 2 + 160)) return { type: 'bucket', wf: true };
    // Locusts on a field: run out and try to drive them off
    const LC = S.crisis && S.crisis.type === 'locusts' ? S.crisis : null;
    if (LC && LC.on && !env.isNight && ay >= 10 && Math.abs(LC.x - v.x) < 400 && S.villagers.filter((o) => o.task && o.task.type === 'shoo').length < 5 &&
      (v.role && (v.role.k === 'farmer' || v.role.k === 'forager') || chance(0.4))) return { type: 'shoo' };
    // A burning tree near town: put it out before it spreads
    const bt = burningNear();
    if (bt && ay >= 12 && Math.abs(bt.x - v.x) < 280 && !has(v, 'timid') && S.villagers.filter((o) => o.task && o.task.type === 'bucket' && o.task.n === bt.id).length < 4) return { type: 'bucket', n: bt.id };

    if (v.thirst < 20) return { type: 'drink' };
    // When food runs short, children eat first and adults hold back
    const lean = scarce();
    const food = st.food + st.cooked >= 1;
    // Meals: the town eats together round the fire three times a day. When food is short adults only eat at dinner.
    const meal = mealNow(env);
    if (meal && ay >= 2 && v.lastMeal !== meal.key && v.hunger < 88 && food && !v.sick && (!lean || ay < 12 || meal.k === 'dinner')) { v.lastMeal = meal.key; return { type: 'meal', k: meal.k }; }
    const eatAt = (lean ? (ay < 12 ? 35 : 15) : 26) + (hasQ(v, 'glutton') ? 15 : 0);
    // Someone who loves the rain goes out and dances in it
    if (hasQ(v, 'rainlover') && env.precip === 'rain' && !night && ay >= 5 && chance(0.25) && !S.disaster) return { type: 'raindance' };
    if (v.hunger < Math.min(20, eatAt) && food) return { type: 'eat' };
    if (v.sick) return { type: 'rest' };
    if ((S.disaster && S.disaster.shelter) || S.weather.hail) return { type: 'shelter' };
    if (v.warmth < 30 && env.temp < 8 && !fire && v.home) return { type: 'shelter', cold: true };
    if (v.warmth < (S.tempShift < 0 ? 60 : 35) && fire && env.temp < 16) return { type: 'warm' };
    if (night && S.watchId === v.id && fire) return { type: 'watch' };
    if (night && S.lookoutId === v.id && lookoutTower()) return { type: 'lookout' };
    if (night) {
      const wolvesNear = S.packs.some((p) => p.state !== 'flee' && Math.abs(p.x - v.x) < 350);
      const bedtime = env.sinceSet < 0 || env.sinceSet > v.bed || v.energy < 25 || ay < 8 || wolvesNear;
      if (!bedtime && !(v.hunger < 30 && food)) {
        const fun = S.buildings.filter((b) => isOn(b) && BUILD[b.type].kind === 'fun' && powered(b));
        const pub = fun.find((b) => b.type === 'alehouse' || b.type === 'tavern');
        const drinker = has(v, 'cheerful') || has(v, 'lazy') || v.mood < 45 ? 1.4 : has(v, 'gentle') ? 0.6 : 1;
        if (pub && ay >= 16 && chance(0.4 * drinker)) return { type: 'outing', b: pub.id };
        if (fun.length && ay >= 14 && chance(0.35)) return { type: 'outing', b: pick(fun).id };
        // Cult members slip out to the stone circle
        if (v.cult && S.cult && v.cult === S.cult.id && chance(0.55)) return { type: 'ritual' };
        if (hasQ(v, 'stargazer') && !env.precip && env.cloud < 0.5 && chance(0.4)) return { type: 'stargaze' };
        // Someone lonely and miserable may drink alone
        if ((v.lonely || 0) >= 3 && (S.items.ale || 0) >= 0.3 && chance(0.3)) return { type: 'drinkalone' };
        // Couples and sweethearts go for a walk together
        const sw = v.court ? vById(v.court) : v.partner ? vById(v.partner) : null;
        if (sw && ay >= 16 && chance(v.court ? 0.35 : 0.12) && Math.abs(sw.x - v.x) < 200 && !(sw.task && sw.task.type === 'sleep')) return { type: 'stroll', with: sw.id };
        if (fire) return { type: 'evening' };
      }
      if (bedtime && !(v.hunger < 20 && food) && !(v.thirst < 20)) return { type: 'sleep' };
    }
    if (v.energy < 10) return { type: 'sleep' };
    if (v.carry) return { type: 'deposit' };
    if (v.thirst < 40) return { type: 'drink' };
    if (v.hunger < eatAt && food) return { type: 'eat' };
    if (v.hunger < 25 && ay >= GATHER_AGE) return findFruit(v.x, v.id, 300) ? { type: 'fruit', snack: true } : { type: 'forage' };
    if (v.warmth < 45 && fire && env.temp < 16) return { type: 'warm' };
    // The dead are carried to the graveyard. Family and friends see to it first.
    if (adult && ay < 70 && !night && v.health > 40 && !S.disaster) { const cp = corpseFor(v); if (cp) return { type: 'bury', c: cp.id }; }
    // People trapped in the mine: dig them out
    if (adult && ay < 60 && v.health > 40) {
      const mb = S.buildings.find((b) => b.tunnel && b.tunnel.collapsed && S.villagers.some((o) => o.trapped === b.id));
      if (mb && S.villagers.filter((o) => o.task && o.task.type === 'clearmine').length < 3) return { type: 'clearmine', b: mb.id };
    }
    if (S.funeral && S.elapsed < S.funeral.until && ay >= 6 && !v.mourned && chance(0.7)) { v.mourned = S.funeral.until; return { type: 'mourn' }; }
    if (ay < 5) return { type: 'play' };
    if (ay < 12) return childJob(v, env, ay);
    // Everyone makes their own tools and weapons, and upgrades them as the town learns more
    if (!night) {
      const wish = gearWish(v);
      if (wish && wish.ready && (!wish.upgrade || chance(0.35))) return { type: 'gear', k: wish.k };
      if (wish && !wish.ready && wish.missing && chance(0.7)) { const g = gatherFor(v, wish.missing); if (g) return g; }
    }
    const atWork = workTime(env) && v.role && v.role.k !== 'labourer';
    if (atWork) { const rt = roleTask(v, env, ay); if (rt) return rt; }
    const site = S.buildings.find((b) => isSite(b) && workersOn('build', b.id) < (b.type === 'field' ? 2 : 3) && (b.type !== 'campfire' || knowsFire(v)));
    const helpBuild = !atWork || !S.villagers.some((o) => o.role && o.role.k === 'builder');
    if (site && helpBuild && !(has(v, 'lazy') && chance(0.4)) && !(night && site.type !== 'campfire')) return { type: 'build', b: site.id };
    const worn = S.buildings.find((b) => b.done && !b.ruin && !b.dismantle && !(b.fire > 0) && !b.upgrading && (b.hp < b.maxHp * 0.7 || b.burnt > 0.05) && workersOn('repair', b.id) < 2);
    if (worn && (st.wood >= 1 || st.stone >= 1) && (worn.burnt > 0.05 || chance(0.6))) return { type: 'repair', b: worn.id };
    const old = !night && S.buildings.find((b) => b.dismantle && workersOn('dismantle', b.id) < 3);
    if (old && helpBuild && chance(0.6)) return { type: 'dismantle', b: old.id };
    return chooseJob(v, env, ay);
  }
  // Meal times by the local clock
  function mealNow(env) {
    const { h } = localTime(env);
    const k = h >= 6.75 && h < 8.25 ? 'breakfast' : h >= 12 && h < 13.25 ? 'lunch' : h >= 17.75 && h < 19.5 ? 'dinner' : null;
    return k ? { k, key: new Date(env.ms).getDate() + k } : null;
  }
  // A body that needs burying. Kin and friends go at once; others wait a while.
  function corpseFor(v) {
    let best = null, bd = 1e9;
    for (const c of S.corpses) {
      if (c.kind !== 'person' || !c.found || c.claim) continue;
      const kin = c.friends && c.friends.indexOf(v.id) >= 0;
      const d = Math.abs(c.x - v.x) - (kin ? 500 : 0);
      if (Math.abs(c.x - v.x) > 1000 || d >= bd) continue;
      bd = d; best = c;
    }
    if (!best) return null;
    const kin = best.friends && best.friends.indexOf(v.id) >= 0;
    if (best.disliked && !kin) return S.elapsed - best.died > DAY && chance(0.3) ? best : null;
    return kin || S.elapsed - best.died > 4 * HOUR || chance(0.15) ? best : null;
  }
  function burningNear() {
    if (!S.burning || !S.burning.length) return null;
    const sx = stockX();
    for (const id of S.burning) {
      const n = nById(id);
      if (!n || !(n.fire > 0)) continue;
      if (Math.abs(n.x - sx) < 200 || S.buildings.some((b) => !b.ruin && Math.abs(b.x - n.x) < b.w / 2 + 40)) return n;
    }
    return null;
  }

  // Children under GATHER_AGE only play (and go to school); hunting waits until HUNT_AGE
  function childJob(v, env, ay) {
    if (ay >= 4 && chance(0.15)) { const p = v.parents.map(vById).find((q) => q && Math.abs(q.x - v.x) < 40); if (p) teach(p, v, 0.1); }
    const sch = typesOf(SCHOOLS);
    const school = sch.length ? sch.sort((a, b) => SCHOOLS.indexOf(a.type) - SCHOOLS.indexOf(b.type))[ay >= 12 && sch.length > 1 ? sch.length - 1 : 0] : null;
    const teacher = school && S.villagers.some((o) => o.role && o.role.k === 'teacher');
    if (school && teacher && ay >= 5 && schoolTime(env)) return recess(env) ? { type: 'recess', b: school.id } : { type: 'school', b: school.id };
    const opts = [[{ type: 'play' }, 0.5 + 0.3 * itemRatio('toys')]];
    const kids = S.villagers.filter((o) => o !== v && age(o) >= 4 && age(o) < 12);
    if (kids.length) opts.push([{ type: 'tag', other: pick(kids).id }, 0.35]);
    const story = S.villagers.find((o) => o.task && o.task.type === 'story' && o.task.phase === 1);
    if (story) opts.push([{ type: 'listen', teller: story.id }, 1.5]);
    // Only older children help out with gathering; the little ones just play
    if (ay >= GATHER_AGE) {
      if (S.stock.water < waterCap()) opts.push([{ type: 'fetchwater' }, 0.2]);
      if (findNode('bush', v.x, v.id, 220)) opts.push([{ type: 'gather', res: 'food' }, 0.2]);
      if (findFruit(v.x, v.id, 260)) opts.push([{ type: 'fruit' }, 0.35]);
    }
    if (ay >= 6 && swimWeather(env) && swamLately(v)) opts.push([{ type: 'swim' }, 0.1]);
    if (ay >= 6 && !env.isNight && Math.abs(v.x - S.world.creekX) < 300) opts.push([{ type: 'skip' }, 0.15]);
    return roulette(opts);
  }
  const swimWeather = (env) => !env.isNight && !env.precip && env.temp > 24 && !S.flood && !S.disaster && env.seasonIdx <= 2 && townSwim() != null;
  // At most one swim every couple of days each
  const swamLately = (v) => S.elapsed - (v.swimPlay || -1e12) > 2 * DAY;
  const townSwim = () => { const c = S._swimC; if (c && c.h === S.lastHour && c.v === S.world.ver) return c.x; S._swimC = { h: S.lastHour, v: S.world.ver, x: swimSpot(stockX()) }; return S._swimC.x; };
  // Somewhere deep enough to swim that isn't under the bridge (creek, a pond, or the sea shallows)
  function swimSpot(x) {
    const W = S.world, br = W.bridge;
    let best = null, bd = 900;
    for (let xx = Math.max(2, Math.round(x) - 900); xx < Math.min(W.W - 2, Math.round(x) + 900); xx += 2) {
      if (!W.water[xx] || W.ground[xx] - W.water[xx] < 6) continue;
      if (br && xx >= br.a - 2 && xx <= br.b + 2) continue;
      if (xx > W.landMax + 40) continue;
      const d = Math.abs(xx - x);
      if (d < bd) { bd = d; best = xx; }
    }
    return best;
  }

  function chooseJob(v, env, ay) {
    const male = v.sex === 'M';
    const far = male ? 1.5 : 0.8, near = male ? 0.8 : 1.3;
    const pop = S.villagers.length, si = env.seasonIdx, st = S.stock;
    const plan = S.plan ? (S.plan.up ? scaled(BUILD[S.plan.type].cost, 0.75) : BUILD[S.plan.type].cost) : {};
    const prop = S.propPlan ? PROPS[S.propPlan].cost : {};
    const smelter = S.buildings.find((b) => b.type === 'smelter' && b.done && !b.ruin);
    const wantFood = pop * (si === 2 ? 12 : si === 3 ? 6 : 5) + 4;
    const foodDef = def(wantFood, st.food + st.cooked);
    const wantWood = (plan.wood || 0) + (prop.wood || 0) + 8 + (si >= 2 ? 6 : 2);
    const wantStone = (plan.stone || 0) + (prop.stone || 0) + (S.techs.masonry ? 6 : 0);
    const wantBronze = (plan.bronze || 0) + (prop.bronze || 0);
    const opts = [];
    // Crowding: the more people already doing something, the less attractive it is.
    // Variety: people get bored doing the same thing over and over.
    const recent = v.recent || [];
    const add = (t, w) => {
      if (!(w > 0.001)) return;
      const key = t.type + (t.res || '');
      const n = (S._crowd && S._crowd[key]) || 0;
      w /= 1 + 0.55 * n;
      const rep = recent.filter((k) => k === key).length;
      if (rep) w *= Math.pow(0.6, rep);
      opts.push([t, w]);
    };
    // Hunting (and snares and butchering) is for grown-ups only
    const grown = ay >= HUNT_AGE;
    const armed = grown && gearDef(v, 'weapon');
    const { h: hourNow } = localTime(env);
    const dusk = !env.isNight && hourNow > 16 && env.alt < 8;
    const tired = (v.workT || 0) > 2 * HOUR;
    const farK = dusk || (S.packs.length && S.packs.some((p) => p.state !== 'flee')) ? 0.25 : 1;

    // Stockpiles have soft limits: above them nobody bothers gathering more
    // Gentle caps: stores rot or wear out daily, so steady work never piles up forever
    const foodRoom = st.food + st.cooked < wantFood * 2 ? 1 : 0;
    const woodRoom = st.wood < wantWood * 4 ? 1 : 0;
    // food
    if (findNode('bush', v.x, v.id)) add({ type: 'gather', res: 'food' }, (0.3 * foodRoom + foodDef * 1.5) * near * v.skills.forage);
    if (findFruit(v.x, v.id)) add({ type: 'fruit' }, (0.3 * foodRoom + foodDef * 1.4) * near);
    if (armed && S.animals.some((a) => !a.hunter && a.kind !== 'bear')) add({ type: 'hunt' }, (0.3 * foodRoom + foodDef) * far * farK * v.skills.fight * (0.6 + armed.hunt));
    if (workersOn('fish', undefined) < Math.max(1, Math.floor(pop / 5))) add({ type: 'fish' }, (0.12 * foodRoom + foodDef * 0.6) * far * farK * (S.techs.fishing ? 1.3 : 1) * (gearOf(v, 'rod') ? 1.6 : 1));
    if (armed && S.animals.some((a) => !a.hunter && a.kind !== 'bear')) add({ type: 'hunt' }, (st.hides < 8 ? 0.15 : 0.07) * far * farK);
    if (grown && S.techs.traps && S.traps.length < 2 + Math.floor(pop / 4)) add({ type: 'settrap' }, 0.2 * far * farK);
    const ripe = S.traps.find((tr) => !tr.claim && (tr.caught || S.elapsed - tr.set > DAY));
    if (ripe && grown) add({ type: 'checktrap', trap: ripe.id }, 0.9 * far);
    // Carcasses: butcher fresh ones, drag rotten ones away from town
    const carcass = S.corpses.find((c) => c.kind !== 'person' && !c.claim && !c.hauled && Math.abs(c.x - v.x) < 450);
    if (carcass && grown) {
      const fresh = S.elapsed - carcass.died < 0.8 * DAY && (carcass.eaten || 0) < 0.8;
      if (fresh) add({ type: 'butcher', c: carcass.id }, 0.5 + foodDef);
      else if (Math.abs(carcass.x - stockX()) < 230) add({ type: 'haul', c: carcass.id }, 0.45);
    }
    // materials
    if (findNode('tree', v.x, v.id)) add({ type: 'gather', res: 'wood' }, (0.25 * woodRoom + def(wantWood, st.wood) * 1.5) * v.skills.wood * far * (gearOf(v, 'axe') ? 1 : 0.5));
    if (findNode('rock', v.x, v.id) && st.stone < 40) add({ type: 'gather', res: 'stone' }, 0.08 * far + def(wantStone, st.stone) * 1.5);
    if (S.techs.mining && smelter && st.ore < 6 && gearOf(v, 'pick') && findNode('rock', v.x, v.id)) add({ type: 'gather', res: 'ore' }, 0.45 * far);
    if ((st.fibre || 0) < 10) add({ type: 'fibre' }, 0.1 + def(10, st.fibre || 0) * 0.4);
    const shaft = S.buildings.find((b) => b.type === 'mineshaft' && isOn(b) && b.tunnel && workersOn('dig', b.id) < 3);
    if (shaft && gearOf(v, 'pick') && (st.stone < 120 || st.ore < 30)) add({ type: 'dig', b: shaft.id }, (0.25 + def(wantStone + 20, st.stone) + (smelter && st.ore < 10 ? 0.4 : 0)) * far);
    // Old buildings being taken down
    const old = S.buildings.find((b) => b.dismantle && workersOn('dismantle', b.id) < 3);
    if (old) add({ type: 'dismantle', b: old.id }, 0.4);
    // Leisure: a swim on a hot day, skimming stones, a nap in the shade. More likely after a long stint of work.
    const rest = tired ? 4 : 1;
    if (swimWeather(env) && ay < 50 && swamLately(v)) add({ type: 'swim' }, 0.012 * rest * (ay < 25 ? 1.5 : 1));
    if (Math.abs(v.x - S.world.creekX) < 400 && !env.isNight && !S.flood) add({ type: 'skip' }, 0.015 * rest);
    if (hourNow >= 13 && hourNow < 16 && v.energy < 70 && !env.precip) add({ type: 'nap' }, 0.06 * rest * (has(v, 'lazy') ? 3 : 1) * (ay > 50 ? 2 : 1));
    if (smelter && st.ore >= 2 && st.wood >= 2 && st.bronze < 6 + wantBronze && workersOn('smelt', smelter.id) === 0) add({ type: 'smelt', b: smelter.id }, 0.6);
    // camp chores
    const wcap = waterCap();
    if (st.water < wcap) add({ type: 'fetchwater' }, (0.08 + def(wcap, st.water)) * near);
    if (litFire() && st.food >= 3 && st.cooked < pop * 2 && !anyoneDoing('cook')) add({ type: 'cook' }, 0.4 * near);
    if (hasProp('choppingblock') && st.wood >= 3 && st.firewood < 10 && !anyoneDoing('chop')) add({ type: 'chop' }, 0.3 * far);
    if (S.propPlan && affordable(PROPS[S.propPlan].cost) && !anyoneDoing('craft')) add({ type: 'craft' }, 0.6 * near);
    // farms & ponds
    for (const b of S.buildings) {
      if (b.ruin || !b.done) continue;
      if (b.type === 'field' && fieldNeedsWork(b, env) && workersOn('field', b.id) < 2) add({ type: 'field', b: b.id }, 0.7);
      if (b.type === 'fishpond' && b.fish >= 2 && workersOn('pond', b.id) === 0) add({ type: 'pond', b: b.id }, 0.4 * near);
    }
    // land care
    if (si !== 3 && treesNear(260) < 10) add({ type: 'plant' }, 0.15);
    if (landscapeSpot() != null) add({ type: 'landscape' }, (S._land && S._land.list.length > 10 ? 0.25 : 0.1) * far);
    if (S.elapsed - (S.lastExplore || -1e12) > 3 * DAY && !anyoneDoing('explore')) add({ type: 'explore' }, 0.05 * far);
    // Crafting: things the town is short of get made first; otherwise trade goods
    const cn = craftNeed();
    // Trade goods only when the town is short of them; useful items when anything is running low
    if (litFire() && (cn > 0.15 || (st.goods || 0) < 20 + pop * 2)) add({ type: 'goods' }, (cn > 0.15 ? 0.06 + 0.2 * cn : 0.03) * near);
    // Herbs, livestock, bees, boats
    if (S.techs.herbalism && (st.herbs || 0) < 6) add({ type: 'herbs' }, 0.12 * near);
    for (const b of S.buildings) {
      if (!b.done || b.ruin) continue;
      if (b.type === 'pen' && (b.produce || 0) >= 2 && workersOn('pen', b.id) === 0) add({ type: 'pen', b: b.id }, 0.5);
      if (b.type === 'hives' && (b.honey || 0) >= 2 && workersOn('honey', b.id) === 0) add({ type: 'honey', b: b.id }, 0.4);
      if (b.type === 'dock' && !anyoneDoing('boat') && env.alt > 5) add({ type: 'boat', b: b.id }, (0.15 + foodDef) * far);
    }
    // Healing the sick
    const healer = getB('healer');
    if (S.villagers.some((o) => o.sick && !o.sick.tended) && !anyoneDoing('heal')) add({ type: 'heal' }, (healer ? 2 : 0.6) * near);
    // Learning, teaching, faith
    const school = getB('school');

    const studies = S.buildings.filter((b) => isOn(b) && (b.type === 'library' || BUILD[b.type].kind === 'study') && powered(b));
    if (studies.length) add({ type: 'study', b: pick(studies).id }, (has(v, 'curious') ? 0.3 : 0.1) * (ay > 40 ? 1.5 : 1) * (1 + studies.length * 0.3));
    // Workplaces of the later ages
    for (const b of S.buildings) {
      if (!isOn(b)) continue;
      const J = BUILD[b.type].job;
      if (!J || !affordable(J.in) || workersOn('work', b.id) >= J.slots) continue;
      if (J.cap && Object.keys(J.cap).some((r) => (st[r] || 0) >= Math.max(J.cap[r], (plan[r] || 0) + 10))) continue;
      const wantIt = J.out.cooked ? 0.3 + foodDef * 1.5 : J.out.iron ? 0.4 + def(20 + (plan.iron || 0), st.iron || 0) : J.out.coal ? 0.5 : 0.5;
      add({ type: 'work', b: b.id }, wantIt * (env.isNight ? 0.15 : 1) * (powered(b) ? 1 : 0.4));
    }
    const shrine = S.buildings.find((b) => BUILD[b.type].kind === 'shrine' && b.done && !b.ruin);
    if (shrine && v.faith) add({ type: 'worship', b: shrine.id }, 0.03 * (v.piety || 0.5) * 2);
    if (S.elapsed - (S.lastExplore || -1e12) > DAY && !anyoneDoing('explore')) add({ type: 'explore' }, 0.04 * far * farK);
    if (S.merchant && S.merchant.state === 'trade' && S.merchant.deals < 8 && (st.goods >= 1 || (S.items.jewellery || 0) >= 1) && workersOn('trade', 0) < 2) add({ type: 'trade', b: 0 }, 0.8);
    // social: lonely people go looking for company
    add({ type: 'chat' }, (0.04 + def(65, v.social || 0) * 0.4) * rest * (hasQ(v, 'gossip') ? 2 : hasQ(v, 'loner') ? 0.3 : 1));
    // A bit of shopping with the coins they've earned
    if ((v.coins || 0) >= 3 && !env.isNight) { const sh = shopAt(v); if (sh) add({ type: 'shop', b: sh.id }, 0.05 + Math.min(0.2, (v.coins || 0) * 0.015)); }
    // Kind souls go and keep a lonely neighbour company
    const lonely = S.villagers.find((o) => o !== v && (o.lonely || 0) >= 2 && age(o) >= 12 && Math.abs(o.x - v.x) < 500);
    if (lonely && (has(v, 'gentle') || has(v, 'cheerful') || relOf(v, lonely) > 30)) add({ type: 'chat', target: lonely.id }, 0.5);
    if (ay > 40 && S.villagers.some((o) => age(o) >= 4 && age(o) < 12) && !anyoneDoing('story')) add({ type: 'story' }, 0.6);
    add({ type: 'idle' }, 0.09 * (has(v, 'lazy') ? 3 : 1) * rest * (has(v, 'curious') ? 1.5 : 1));
    const choice = roulette(opts) || { type: 'idle' };
    const key = choice.type + (choice.res || '');
    v.recent = recent.concat([key]).slice(-4);
    if (LEISURE[choice.type]) v.workT = 0;
    return choice;
  }
  const LEISURE = { swim: 1, skip: 1, nap: 1, chat: 1, idle: 1, story: 1, stroll: 1 };

  function fieldNeedsWork(b, env) {
    const c = b.crop;
    if (c.stage === 3) return true;
    if (c.stage === 0) return env.seasonIdx <= 1;
    return !c.tended;
  }
  function treesNear(r) {
    const x = stockX();
    return S.world.nodes.filter((n) => n.type === 'tree' && Math.abs(n.x - x) < r).length;
  }
  // Rough ground in and around town: sharp steps and holes (craters, dips), worst first.
  // Cached for a game hour because it scans a lot of ground.
  function landscapeSpot() {
    const c = S._land;
    if (c && c.h === S.lastHour && c.ver === S.world.ver) {
      while (c.list.length && S.villagers.some((o) => o.task && o.task.type === 'landscape' && Math.abs(o.task.x - c.list[0].x) < 6)) c.list.shift();
      return c.list.length ? c.list[0].x : null;
    }
    const W = S.world, g = W.ground;
    const [lo, hi] = townSpan();
    const list = [];
    for (let x = Math.max(4, Math.round(lo) - 300); x < Math.min(W.W - 5, Math.round(hi) + 300); x++) {
      if (W.water[x] || W.water[x - 1] || W.water[x + 1] || Math.abs(x - W.creekX) < 70) continue;
      if (S.buildings.some((b) => !b.ruin && Math.abs(b.x - x) < b.w / 2 + 1)) continue;
      const step = Math.max(Math.abs(g[x] - g[x - 1]), Math.abs(g[x] - g[x + 1]));
      // A hole sits lower than the ground on both sides
      let hole = 0;
      for (const k of [4, 12, 24]) if (x - k > 0 && x + k < W.W) hole = Math.max(hole, g[x] - Math.max(g[x - k], g[x + k]));
      // Lumpy ground: well off the smooth line through its neighbours
      let sum = 0;
      for (let k = -6; k <= 6; k++) sum += g[E.clamp(x + k, 0, W.W - 1)];
      const rough = Math.abs(g[x] - sum / 13);
      const score = (step >= 2 ? step : 0) + (hole >= 2 ? hole * 1.5 : 0) + (rough >= 1.5 ? rough : 0);
      if (score > 0) list.push({ x, score });
    }
    list.sort((p, q) => q.score - p.score);
    S._land = { h: S.lastHour, ver: W.ver, list: list.slice(0, 40) };
    return list.length ? list[0].x : null;
  }

  // ---------- Tasks: return true when finished ----------
  function deposit(v) {
    const c = v.carry;
    if (!c) return;
    S.stock[c.res] = (S.stock[c.res] || 0) + c.n * (c.res === 'food' ? dif('food') : 1);
    if (c.res !== 'water') v.coins = (v.coins || 0) + 1; // a day's work earns a little
    if (c.hide) S.stock.hides += c.hide;
    v.carry = null;
  }
  function eatFrom(v, ay) {
    if (S.stock.cooked >= 1) { S.stock.cooked -= 1; v.hunger = Math.min(100, v.hunger + (ay < 12 ? 50 : 40)); v.mood = Math.min(100, v.mood + 2); return true; }
    if (S.stock.food >= 1) { S.stock.food -= 1; v.hunger = Math.min(100, v.hunger + (ay < 12 ? 36 : 28)); return true; }
    return false;
  }

  function runTask(v, t, env, dt, ay) {
    t.timer += dt;
    const W = S.world;
    switch (t.type) {
      case 'sleep': {
        if (t.phase === 0) {
          if (t.x == null) t.x = sleepSpot(v, t);
          if (moveTo(v, t.x, dt)) { t.phase = 1; t.timer = 0; }
          return false;
        }
        if ((v.hunger < 12 && S.stock.food + S.stock.cooked >= 1) || v.thirst < 12) return true;
        const lf = litFire();
        if (v.warmth < 20 && lf && Math.abs(lf.x - v.x) > 30) return true;
        const c = camp();
        if (c && c.done && c.fuel <= 0 && S.stock.wood + S.stock.firewood >= 1 && v.warmth < 55 && env.temp < 16 && ay >= 14 && !anyoneDoing('fuel')) { say(v, '!', 4); return true; }
        if (!env.isNight && (v.energy >= 60 || t.timer > 11 * HOUR)) {
          if ((v.peakDrunk || 0) > 55) { v.hangover = S.elapsed + 5 * HOUR; say(v, 'sick', 8); }
          v.peakDrunk = 0;
          return true;
        }
        if (S.elapsed - (t.zz || 0) > 40) { t.zz = S.elapsed; say(v, 'z', 20); }
        return false;
      }
      case 'evening': {
        const f = litFire();
        if (!f || env.sinceSet > v.bed || !env.isNight) return true;
        const fest = S.festivalUntil && S.elapsed < S.festivalUntil;
        if (t.phase === 0) { if (moveTo(v, fireSpot(v, f), dt)) { t.phase = 1; t.timer = 0; } return false; }
        if (fest) {
          const ph = v.id * 1.7 + S.elapsed / 6;
          moveTo(v, f.x + Math.sin(ph) * 18, dt, 0.8);
          if (!v.say) say(v, 'note', 8);
        } else if (!v.say && chance(dt / 40)) say(v, chance(0.7) ? 'chat' : 'smile', 6);
        // Evenings by the fire are where friendships are made
        if (chance(dt / 300)) {
          let o = null, bd = 24;
          for (const q of S.villagers) if (q !== v && q.task && q.task.type === 'evening' && Math.abs(q.x - v.x) < bd) { bd = Math.abs(q.x - v.x); o = q; }
          if (o) { const k = compat(v, o) > -0.5 ? 2 : -1; addRel(v, o, k); addRel(o, v, k); v.social = Math.min(100, v.social + 10); o.social = Math.min(100, o.social + 10); teach(o, v, 0.12); }
        }
        S.knowledge += dt / HOUR * (0.1 + 0.15 * itemRatio('lamps'));
        return t.timer > 4 * HOUR;
      }
      case 'watch': {
        const c = camp();
        if (!c || !env.isNight || env.sinceSet > env.nightLen * 0.55) { S.watchId = null; return true; }
        if (t.phase === 0) { if (moveTo(v, c.x - 8, dt)) { t.phase = 1; t.timer = 0; } return false; }
        t.chk = (t.chk || 0) + dt;
        if (t.chk > 30) {
          t.chk = 0;
          if (c.fuel < 50) {
            const add = S.stock.firewood >= 1 ? 30 : S.stock.wood >= 1 ? 22 : 0;
            if (add) {
              if (S.stock.firewood >= 1) S.stock.firewood -= 1; else S.stock.wood -= 1;
              if (c.fuel <= 0) log(`${v.name}, on night watch, relit the fire.`);
              c.fuel = Math.min(100, c.fuel + add);
              c.outAt = null;
            }
          }
        }
        return false;
      }
      case 'eat': {
        if (t.phase === 0) { if (moveTo(v, stockX() + jitter(v), dt)) { t.phase = 1; t.timer = 0; } return false; }
        if (t.timer < 30) return false;
        if (!eatFrom(v, ay)) return true;
        t.timer = 0;
        return v.hunger >= 75;
      }
      case 'drink': {
        if (t.phase === 0) {
          t.src = S.stock.water >= 1 ? 'stock' : 'creek';
          t.x = t.src === 'stock' ? stockX() + jitter(v) : nearestWater(v.x);
          t.phase = 1;
        }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; } return false; }
        if (t.timer < 8) return false;
        if (t.src === 'stock') { if (S.stock.water < 1) return true; S.stock.water -= 1; v.thirst = Math.min(100, v.thirst + 60); }
        else v.thirst = 100;
        return true;
      }
      case 'forage': {
        if (t.phase === 0) {
          const n = t.node ? nById(t.node) : claim(v, t, 'bush');
          if (!n) return true;
          if (moveTo(v, n.x, dt)) { t.phase = 1; t.timer = 0; }
          return false;
        }
        const n = nById(t.node);
        if (!n || n.amt < 1) return true;
        if (t.timer < 20) return false;
        n.amt -= 1;
        v.hunger = Math.min(100, v.hunger + 30);
        t.timer = 0;
        // Not knowing your plants: the odd bad berry. You learn from it.
        if (!v.sick && chance(0.05 * (1 - know(v, 'plants') * 1.6))) {
          v.sick = { name: 'a bad stomach', sev: 1, tended: false, med: false, until: S.elapsed + (4 + rnd() * 8) * HOUR };
          learn(v, 'plants', 0.12);
          logMinor(`${v.name} ate the wrong berries and feels awful.`);
        }
        return v.hunger > 60 || n.amt < 1;
      }
      case 'warm': {
        const f = litFire();
        if (!f) return true;
        if (t.phase === 0) { if (moveTo(v, fireSpot(v, f), dt)) { t.phase = 1; t.timer = 0; } return false; }
        return v.warmth >= 92 || t.timer > 1800;
      }
      case 'gather': {
        const cfg = RES[t.res];
        if (t.phase === 0) {
          if (t.res === 'ore' && !gearOf(v, 'pick')) return true;
          const n = t.node ? nById(t.node) : claim(v, t, cfg.node);
          if (!n || !avail(n)) return true;
          // Without an axe all you can do is pick up fallen branches; without a pick, loose stones
          t.hand = (t.res === 'wood' && !gearOf(v, 'axe')) || (t.res === 'stone' && !gearOf(v, 'pick'));
          if (moveTo(v, n.x + (v.id % 2 ? 2 : -2) * (t.hand && t.res === 'wood' ? 3 : 1), dt)) { t.phase = 1; t.timer = 0; }
          return false;
        }
        if (t.phase === 1) {
          const n = nById(t.node);
          const darkStop = env.isNight && litFire();
          if (!n || !avail(n) || darkStop) { t.phase = 2; return false; }
          const slot = t.res === 'wood' ? 'axe' : t.res === 'food' ? null : 'pick';
          const G = slot && gearDef(v, slot);
          if (slot && !t.hand && !G) { t.phase = 2; if (n.claim === v.id) n.claim = null; return false; } // the tool broke
          const tools = (t.res === 'food' ? 1 + 0.2 * itemRatio('baskets') : t.hand ? 0.55 : G.mult * (S.techs.stonetools ? 1.15 : 1)) * workMul();
          const sp = moodK(v) * v.skills[cfg.skill] * tools * (has(v, 'strong') ? 1.2 : 1) * (has(v, 'hardworking') ? 1.15 : 1) *
            (ay < 14 ? 0.6 : 1) * (ay > 60 ? 0.7 : 1) * kmul(v, t.res === 'food' ? 'plants' : t.res === 'wood' ? 'woodcraft' : 'stonework');
          // Felling: chop the standing tree until it comes down, then cut it into logs
          if (t.res === 'wood' && !t.hand && !n.felled) {
            if (t.timer * sp < 80 + n.max * 22) return false;
            fellTree(v, n);
            t.timer = 0;
            return false;
          }
          const unit = cfg.unit * (n.felled ? 0.6 : 1) * (t.hand ? 1.3 : 1);
          if (t.timer * sp >= unit) {
            t.timer = 0;
            if (!(t.hand && t.res === 'wood')) n.amt -= 1;
            if (slot && !t.hand) useGear(v, slot, 1);
            v.carry = v.carry && v.carry.res === t.res ? v.carry : { res: t.res, n: 0 };
            v.carry.n += 1;
            if (n.amt <= 0 && n.type === 'tree') { n.grow = 0; n.felled = null; n.fr = 0; }
            const cap = t.hand ? 2 : ay < 14 ? 2 : cfg.cap + (itemRatio('baskets') > 0.5 ? 1 : 0) + (t.res === 'wood' && itemRatio('sledges') > 0.5 ? 1 : 0);
            if (v.carry.n >= cap || n.amt <= 0) {
              t.phase = 2;
              if (n.claim === v.id) n.claim = null;
            }
          }
          return false;
        }
        if (!v.carry) return true;
        if (moveTo(v, stockX() + jitter(v), dt)) { deposit(v); return true; }
        return false;
      }
      case 'deposit': {
        if (!v.carry) return true;
        if (moveTo(v, stockX() + jitter(v), dt)) { deposit(v); return true; }
        return false;
      }
      case 'fetchwater': {
        if (t.phase === 0) { if (moveTo(v, nearestWater(v.x), dt)) { t.phase = 1; t.timer = 0; } return false; }
        if (t.phase === 1) { if (t.timer > 25) { v.carry = { res: 'water', n: hasProp('waterjar') ? 5 : 3 }; t.phase = 2; } return false; }
        if (moveTo(v, stockX() + jitter(v), dt)) { deposit(v); S.stock.water = Math.min(waterCap(), S.stock.water); return true; }
        return false;
      }
      case 'cook': {
        const f = litFire();
        if (!f || S.stock.food < 1) return true;
        if (t.phase === 0) { if (moveTo(v, f.x + 5, dt)) { t.phase = 1; t.timer = 0; t.n = Math.min(3, Math.floor(S.stock.food)); S.stock.food -= t.n; } return false; }
        if (t.timer < 200) return false;
        S.stock.cooked += t.n + (itemRatio('bronzepots') > 0.5 ? 1 : 0) + (chance(know(v, 'cooking') * 0.5) ? 1 : 0);
        return true;
      }
      case 'chop': {
        const p = S.props.find((q) => q.type === 'choppingblock');
        if (!p || S.stock.wood < 2) return true;
        if (t.phase === 0) { if (moveTo(v, p.x + 2, dt)) { t.phase = 1; t.timer = 0; S.stock.wood -= 2; } return false; }
        if (t.timer < 160) return false;
        S.stock.firewood += 3;
        return true;
      }
      case 'craft': {
        const type = S.propPlan;
        if (t.phase === 0) {
          if (!type || !affordable(PROPS[type].cost)) return true;
          pay(PROPS[type].cost);
          t.prop = type;
          S.propPlan = null;
          const wb = S.props.find((q) => q.type === 'workbench');
          t.x = wb ? wb.x + 4 : stockX() - 2;
          t.phase = 1;
        }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; } return false; }
        if (t.phase === 2) {
          if (t.timer < (hasProp('workbench') ? 300 : 450)) return false;
          t.slot = propSlot(PROPS[t.prop].w);
          if (t.slot == null) return true;
          t.phase = 3;
        }
        if (moveTo(v, t.slot, dt)) {
          S.props.push({ id: S.nextId++, type: t.prop, x: t.slot });
          log(`${v.name} made a ${PROPS[t.prop].label.toLowerCase()} for the camp.`);
          return true;
        }
        return false;
      }
      case 'goods': {
        if (t.phase === 0) {
          t.what = pickCraft();
          t.verb = pick(['Carving trinkets to trade', 'Weaving reed mats', 'Stringing shell necklaces', 'Making pottery to trade', 'Tanning a hide', 'Whittling bowls']);
          const I = E.ITEMS[t.what];
          if (I) pay(I.need);
          const at = I && I.at ? getB(I.at) : null;
          const wb = S.props.find((q) => q.type === 'workbench');
          const f = litFire();
          t.x = at ? at.x + (v.id % 2 ? 4 : -4) : wb && chance(0.6) ? wb.x + (v.id % 2 ? 4 : -4) : f ? fireSpot(v, f) : stockX();
          if (at) at.activeUntil = S.elapsed + 600;
          t.phase = 1;
        }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; } return false; }
        const at = E.ITEMS[t.what] && E.ITEMS[t.what].at ? getB(E.ITEMS[t.what].at) : null;
        if (at) at.activeUntil = S.elapsed + 30;
        if (t.timer < 400) return false;
        if (E.ITEMS[t.what]) S.items[t.what] = (S.items[t.what] || 0) + 1;
        else S.stock.goods = (S.stock.goods || 0) + 0.25;
        return true;
      }
      case 'repair': {
        const b = bById(t.b);
        if (!b || b.ruin || b.hp >= b.maxHp) return true;
        if (t.phase === 0) { if (moveTo(v, b.x + (v.id % 2 ? -3 : 3), dt)) { t.phase = 1; t.timer = 0; } return false; }
        if (t.timer < 30) return false;
        t.timer = 0;
        let res = ['hearth', 'smelter', 'well', 'library', 'statue', 'temple'].indexOf(b.type) >= 0 ? 'stone' : 'wood';
        if (S.stock[res] < 1) res = res === 'stone' ? 'wood' : 'stone';
        if (S.stock[res] < 1) return true;
        S.stock[res] -= 1;
        b.hp = Math.min(b.maxHp, b.hp + 25 * v.skills.build);
        b.burnt = Math.max(0, (b.burnt || 0) - 0.12);
        return b.hp >= b.maxHp && !(b.burnt > 0);
      }
      case 'build': {
        const b = bById(t.b);
        if (!b || !isSite(b)) return true;
        if (t.phase === 0) {
          if (moveTo(v, b.x + (v.id % 2 ? -1 : 1) * Math.max(3, b.w / 2 - 2 - (v.id % 4)), dt)) { t.phase = 1; t.timer = 0; }
          return false;
        }
        if (env.isNight && b.type !== 'campfire') return true;
        if (!b.levelled) { levelStep(b, t, dt); return false; }
        const tools = (S.techs.bronzetools ? 1.45 : S.techs.stonetools ? 1.2 : 1) * (1 + 0.15 * itemRatio('rope')) * workMul() * (1 + 0.3 * Math.max(0, S.eraIdx - 1));
        b.progress += dt * moodK(v) * v.skills.build * kmul(v, 'woodcraft') * (has(v, 'strong') ? 1.2 : 1) * (has(v, 'hardworking') ? 1.15 : 1) * tools;
        const work = BUILD[b.upgrading || b.type].work;
        if (b.progress >= work) { completeBuilding(b); return true; }
        return t.timer > 1200;
      }
      case 'fuel': {
        const c = camp();
        if (!c || !c.done) return true;
        if (t.phase === 0) {
          if (S.stock.wood + S.stock.firewood < 1) return true;
          if (moveTo(v, stockX(), dt)) {
            const n = Math.min(env.isNight ? 4 : 2, Math.floor(S.stock.firewood));
            t.fw = n;
            S.stock.firewood -= n;
            t.n = Math.min((env.isNight ? 4 : 2) - n, Math.floor(S.stock.wood));
            S.stock.wood -= t.n;
            t.phase = 1;
          }
          return false;
        }
        if (t.phase === 1) { if (moveTo(v, c.x + 3, dt)) { t.phase = 2; t.timer = 0; } return false; }
        if (t.timer < 6) return false;
        if (c.fuel <= 0 && !knowsFire(v)) { S.stock.wood += t.n || 0; S.stock.firewood += t.fw || 0; return true; }
        if (c.fuel <= 0 && c.outAt != null && S.elapsed - c.outAt > 2 * HOUR) log(`${v.name} relit the fire.`);
        c.fuel = Math.min(100, c.fuel + 22 * t.n + 30 * (t.fw || 0));
        c.outAt = null;
        return true;
      }
      case 'bucket': {
        // A building or a burning tree
        const D0 = S.disaster;
        const b = t.wf ? (D0 && D0.type === 'wildfire' ? { x: D0.x, w: 12 + (D0.heat || 1) * 6, fire: 1, wf: D0, type: 'bushfire' } : null)
          : t.n ? (() => { const n = nById(t.n); return n && n.fire > 0 ? { x: n.x, w: 14, fire: 1, node: n, type: 'tree' } : null; })() : bById(t.b);
        if (!b || !(b.fire > 0) || b.ruin) return true;
        if (b.wf && t.phase === 4) {
          if (t.timer < 3) return false;
          v.bucket = false; v.splashAt = S.elapsed;
          b.wf.hp = (b.wf.hp == null ? 30 : b.wf.hp) - 1;
          if (b.wf.hp <= 0) { endDisaster(`The townsfolk beat back the flames and put the bushfire out!`); return true; }
          t.phase = 0;
          return false;
        }
        if (b.node && t.phase === 4) {
          if (t.timer < 3) return false;
          v.bucket = false; v.splashAt = S.elapsed;
          b.node.fire -= 500;
          if (b.node.fire <= 0) { b.node.fire = 0; b.node.burnt = true; b.node.amt = 0; b.node.grow = 0; logMinor(`${v.name} put out the burning tree.`, 'good'); return true; }
          t.phase = 0;
          return false;
        }
        if (t.phase === 0) {
          t.src = S.stock.water >= 1 && Math.abs(stockX() - b.x) < Math.abs(nearestWater(b.x) - b.x) + 40 ? 'stock' : 'creek';
          t.x = t.src === 'stock' ? stockX() + jitter(v) : nearestWater(b.x);
          t.phase = 1;
        }
        if (t.phase === 1) { if (moveTo(v, t.x, dt, 1.5)) { t.phase = 2; t.timer = 0; } return false; }
        if (t.phase === 2) {
          if (t.timer < (t.src === 'stock' ? 12 : 20)) return false;
          if (t.src === 'stock') { if (S.stock.water < 1) { t.phase = 0; t.src = 'creek'; return false; } S.stock.water -= 1; }
          v.bucket = true;
          // Throw from this side of the fire, never by walking through it; the fire-wise stand further back
          t.px = b.x + (Math.sign(v.x - b.x) || 1) * (b.w / 2 + 2 + 5 * know(v, 'firesafety'));
          t.phase = 3;
          return false;
        }
        if (t.phase === 3) { if (moveTo(v, t.px, dt, 1.5)) { t.phase = 4; t.timer = 0; } return false; }
        if (t.timer < 3) return false;
        v.bucket = false;
        v.splashAt = S.elapsed;
        b.fire = Math.max(0, b.fire - 0.06 / (1 + b.fire * 0.4));
        if (b.fire <= 0) { logMinor(`${v.name} threw the last bucket and the fire at the ${BUILD[b.type].label.toLowerCase()} is out.`, 'good'); return true; }
        t.phase = 0;
        return false;
      }
      case 'panic': {
        const b = bById(t.b);
        if (!b || !(b.fire > 0)) return true;
        if (t.x == null || Math.abs(v.x - t.x) < 1) t.x = b.x + (rnd() * 2 - 1) * 45;
        moveTo(v, t.x, dt, 1.6);
        if (!v.say) say(v, '!', 3);
        return t.timer > 40 + (v.id % 5) * 12;
      }
      case 'flee': {
        moveTo(v, t.x, dt, 1.7);
        const w = wById(t.from);
        const f = litFire();
        if (t.timer > 15 && (!w || Math.abs(w.x - v.x) > 70)) return true;
        if (t.timer > 15 && f && Math.abs(f.x - v.x) < 20) return true;
        return t.timer > 60;
      }
      case 'rampage': return runRampage(v, t, env, dt);
      case 'stalk': return runStalk(v, t, env, dt);
      case 'fight': {
        // Find who or what we're fighting
        let foe = null, kind = null;
        if (t.villain) { foe = vById(t.villain); kind = 'villain'; if (foe && !foe.mad) foe = null; }
        else if (t.raider) { foe = S.raiders.find((q) => q.id === t.raider); kind = 'raider'; if (foe && foe.state === 'escape') foe = null; }
        else if (t.bear) { foe = aById(t.bear); kind = 'bear'; if (foe && foe.fleeing) foe = null; }
        else { foe = wById(t.wolf); kind = 'wolf'; const pk = foe && byId(S.packs, foe.pack); if (pk && pk.state === 'flee') foe = null; }
        if (!foe || v.health < (kind === 'bear' ? 35 : 30)) return true;
        // Don't chase things across the countryside
        if (t.x0 == null) t.x0 = v.x;
        if (Math.abs(foe.x - t.x0) > (kind === 'villain' ? 200 : 80)) return true;
        const FG = fightGear(v);
        if (Math.abs(foe.x - v.x) > Math.max(3, FG.reach)) { moveTo(v, foe.x, dt, 1.35); return false; }
        v.dir = Math.sign(foe.x - v.x) || v.dir;
        t.hit = (t.hit || 0) + dt;
        if (t.hit >= (FG.slot ? 2 : 1.3)) {
          t.hit = 0;
          t.swing = S.elapsed;
          if (FG.slot) useGear(v, FG.slot, 1);
          if (FG.ranged) fxEvent({ type: FG.look === 'gun' ? 'shot' : FG.thrown ? 'spear' : 'arrow', x0: v.x, x1: foe.x });
          const dmg = FG.fight * v.skills.fight * (has(v, 'strong') ? 1.3 : 1) * (0.8 + rnd() * 0.4);
          if (kind === 'villain') {
            foe.health -= dmg * (v.role && v.role.k === 'guard' ? 1.6 : 1); foe.hurtT = 0.4;
            if (foe.health <= 0) { log(`${v.name} stopped ${foe.name}, but ${foe.name} did not survive.`, 'big'); arrest(foe, 'killed'); return true; }
            if (foe.health < 25 && chance(0.5)) { log(`${v.name} wrestled ${foe.name} to the ground.`, 'big'); arrest(foe, 'caught'); return true; }
          } else if (kind === 'raider') {
            foe.hp -= dmg * (hasB('barracks') ? 1.4 : 1) * (S.techs.militia ? 1.2 : 1); foe.hurtT = 0.3;
            if (S.raid) S.raid.hurt += 0.5;
            if (foe.hp <= 0) { v.kills++; log(`${v.name} brought down one of the ${raiderName()}!`, 'good'); return true; }
            if (foe.hp < 15 && chance(0.5)) foe.state = 'escape';
          } else if (kind === 'bear') {
            foe.hp -= dmg; foe.hurtT = 0.3; foe.angry = S.elapsed + 120;
            if (foe.hp <= 0) { killAnimal(foe, null); v.kills++; log(`${v.name} brought down the bear!`, 'big'); return true; }
            if (foe.hp < 22 && !foe.fleeing) { foe.fleeing = true; log(`The wounded bear lumbers off into the wild.`, 'good'); return true; }
          } else {
            foe.hp -= dmg; foe.hurtT = 0.3;
            const p = byId(S.packs, foe.pack);
            if (p) p.hurt = (p.hurt || 0) + 1;
            if (foe.hp <= 0) { killWolf(foe, v); return true; }
          }
        }
        return t.timer > (kind === 'villain' ? 300 : 120);
      }      case 'hunt': return runHunt(v, t, env, dt);
      case 'rest': {
        if (!v.sick) return true;
        // In the cold, the sick are laid by the fire rather than left in a draughty lean-to
        const lf = litFire();
        const h = v.home && bById(v.home);
        if (t.x == null) t.x = lf && env.temp < 10 && (!h || tierOf(h) <= 1) ? fireSpot(v, lf) : sleepSpot(v, t);
        if (t.phase === 0) { if (moveTo(v, t.x, dt, 0.7)) { t.phase = 1; t.timer = 0; } return false; }
        v.energy = Math.min(100, v.energy + dt * 100 / (10 * HOUR));
        if (S.elapsed - (t.zz || 0) > 60) { t.zz = S.elapsed; say(v, 'sick', 25); }
        return (v.thirst < 15 || (v.hunger < 15 && S.stock.food + S.stock.cooked >= 1)) && t.timer > 60;
      }
      case 'mourn': {
        const F = S.funeral;
        if (!F) return true;
        if (t.phase === 0) { t.x = F.x + ((v.id * 5) % 16) - 8; t.phase = 1; }
        if (t.phase === 1) { if (moveTo(v, t.x, dt, 0.7)) { t.phase = 2; t.timer = 0; } return false; }
        if (!v.say) say(v, 'tear', 10);
        return t.timer > 900 || S.elapsed > F.until;
      }
      case 'school': {
        const b = bById(t.b);
        if (!b || b.ruin || !schoolTime(env) || recess(env)) return true;
        if (t.phase === 0) { if (moveTo(v, b.x - b.w / 2 + 4 + ((v.id * 5) % Math.max(4, b.w - 8)), dt)) { t.phase = 1; t.timer = 0; } return false; }
        v.edu = Math.min(1, (v.edu || 0) + dt / HOUR * 0.01);
        if (chance(dt / 300)) { const tch = S.villagers.find((o) => o.task && o.task.type === 'teach' && o.task.phase === 1); if (tch) teach(tch, v, 0.15); }
        S.knowledge += dt / HOUR * 0.15 * (S.villagers.some((o) => o.task && o.task.type === 'teach' && o.task.phase === 1) ? 1 : 0.3);
        return false;
      }
      case 'recess': {
        const b = bById(t.b);
        if (!b || b.ruin || !recess(env)) return true;
        if (t.x == null || Math.abs(v.x - t.x) < 1) { t.x = clampLand(b.x + (rnd() - 0.5) * (b.w + 50)); t.wait = rnd() * 6; }
        if (t.wait > 0) { t.wait -= dt; return false; }
        moveTo(v, t.x, dt, 1.3);
        if (!v.say && chance(dt / 25)) say(v, chance(0.5) ? 'note' : 'smile', 3);
        return false;
      }
      case 'duty': {
        const b = bById(t.b);
        if (!b || !isOn(b)) return true;
        if (t.phase === 0) { if (moveTo(v, b.x - b.w / 2 + 3 + ((v.id * 7) % Math.max(4, b.w - 6)), dt)) { t.phase = 1; t.timer = 0; } return false; }
        b.activeUntil = S.elapsed + 30;
        if (!v.say && chance(dt / 120)) say(v, 'chat', 4);
        return t.timer > HOUR || !workTime(env);
      }
      case 'teach': {
        const b = bById(t.b);
        if (!b || b.ruin) return true;
        if (t.phase === 0) { if (moveTo(v, b.x - b.w / 2 + 2, dt)) { t.phase = 1; t.timer = 0; } return false; }
        v.dir = 1;
        if (!v.say && chance(dt / 30)) say(v, 'chat', 5);
        return !schoolTime(env);
      }
      case 'study': {
        const b = bById(t.b);
        if (!b || b.ruin) return true;
        if (t.phase === 0) { if (moveTo(v, b.x + (v.id % 2 ? 5 : -5), dt)) { t.phase = 1; t.timer = 0; } return false; }
        if (!v.say && chance(dt / 60)) say(v, 'book', 8);
        S.knowledge += dt / HOUR * (0.8 + 0.8 * itemRatio('scrolls')) * (has(v, 'curious') ? 1.5 : 1);
        return t.timer > 1.5 * HOUR;
      }
      case 'worship': {
        const b = bById(t.b);
        if (!b || b.ruin) return true;
        if (t.phase === 0) { if (moveTo(v, b.x + ((v.id * 3) % 10) - 5, dt)) { t.phase = 1; t.timer = 0; } return false; }
        if (!v.say && chance(dt / 40)) say(v, 'note', 6);
        if (t.timer > 600) { v.happyUntil = S.elapsed + DAY * (1 + itemRatio('figurines')); return true; }
        return false;
      }
      case 'heal': {
        if (t.phase === 0) {
          const pt = S.villagers.filter((o) => o.sick && !o.sick.tended && o !== v).sort((a, b) => Math.abs(a.x - v.x) - Math.abs(b.x - v.x))[0];
          if (!pt) return true;
          t.pt = pt.id; t.phase = 1;
        }
        const pt = vById(t.pt);
        if (!pt || !pt.sick) return true;
        if (t.phase === 1) { if (moveTo(v, pt.x + 3, dt)) { t.phase = 2; t.timer = 0; } return false; }
        if (t.timer < 150 / kmul(v, 'healing')) return false;
        pt.sick.tended = true;
        if ((S.items.medicine || 0) >= 1) { S.items.medicine -= 1; pt.sick.med = true; }
        say(pt, 'heart', 6);
        return true;
      }
      case 'herbs': {
        if (t.phase === 0) { t.x = freeLandX(80, 320); if (t.x == null) return true; t.phase = 1; }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; } return false; }
        if (t.phase === 2) { if (t.timer < 220) return false; v.carry = { res: 'herbs', n: 2 }; t.phase = 3; }
        if (moveTo(v, stockX() + jitter(v), dt)) { deposit(v); return true; }
        return false;
      }
      case 'pen':
      case 'honey': {
        const b = bById(t.b);
        if (!b || b.ruin) return true;
        if (t.phase === 0) { if (moveTo(v, b.x + (v.id % 2 ? 4 : -4), dt)) { t.phase = 1; t.timer = 0; } return false; }
        if (t.phase === 1) {
          if (t.timer < 150) return false;
          if (t.type === 'pen') { v.carry = { res: 'food', n: Math.floor(b.produce || 0) }; b.produce = 0; S.stock.wool = (S.stock.wool || 0) + Math.floor(b.wool || 0); b.wool = (b.wool || 0) % 1; }
          else {
            // Without a smoker and a bee suit the bees fight back: stings, and sometimes the whole hive swarms
            const safe = S.techs.apiary && itemRatio('beesuits') > 0.3;
            if (!safe && chance(0.35)) { sting(v, 4 + rnd() * 8); logMinor(`${v.name} was badly stung collecting honey.`, 'bad'); }
            if (!safe && chance(0.2)) {
              S.swarm = { x: b.x, until: S.elapsed + 600 };
              b.honey = 0;
              log(`The bees at the hives swarm! ${v.name} runs for it.`, 'bad');
              setTask(v, { type: 'flee', from: -1, x: safePlace(v, b.x) });
              return false;
            }
            v.carry = { res: 'food', n: Math.floor(b.honey || 0) }; b.honey = 0; S.stock.wax = (S.stock.wax || 0) + 1;
          }
          t.phase = 2;
        }
        if (moveTo(v, stockX() + jitter(v), dt)) { deposit(v); return true; }
        return false;
      }
      case 'boat': {
        const b = bById(t.b);
        const W = S.world;
        if (t.phase === 0) { if (!b || b.ruin) return true; if (moveTo(v, b.x, dt)) { t.phase = 1; t.out = W.landMax + 50 + (v.id % 5) * 18; v.boat = true; } return false; }
        const sail = (tx) => { const dx = tx - v.x; if (Math.abs(dx) < 1) return true; v.dir = Math.sign(dx); v.x += v.dir * Math.min(Math.abs(dx), 9 * dt); return false; };
        if (t.phase === 1) { if (sail(t.out)) { t.phase = 2; t.timer = 0; } return false; }
        if (t.phase === 2) {
          if (t.timer < 2400 && !env.isNight) return false;
          const n = ri(2, 5) + Math.round(2 * itemRatio('nets'));
          v.carry = { res: 'food', n };
          say(v, 'fish', 8);
          t.phase = 3;
        }
        if (t.phase === 3) { if (sail(b ? b.x : W.landMax - 3)) { t.phase = 4; v.boat = false; } return false; }
        if (moveTo(v, stockX() + jitter(v), dt)) { deposit(v); return true; }
        return false;
      }
      case 'trade': {
        const M = S.merchant;
        if (!M || M.state !== 'trade' || M.deals >= 8) return true;
        if (t.phase === 0) { if (moveTo(v, M.x + (v.id % 2 ? 5 : -5), dt)) { t.phase = 1; t.timer = 0; } return false; }
        if (!v.say && chance(dt / 10)) say(v, 'chat', 4);
        if (t.timer < 90) return false;
        if (S.stock.goods >= 1) S.stock.goods -= 1; else if ((S.items.jewellery || 0) >= 1) S.items.jewellery -= 1; else return true;
        const g = pick([['bronze', 1], ['ore', 3], ['food', 10], ['hides', 2], ['wool', 2], ['herbs', 3], ['stone', 6]]);
        S.stock[g[0]] = (S.stock[g[0]] || 0) + g[1];
        M.deals++;
        if (chance(0.12)) { S.knowledge += 40; log(`${M.name} shares tales and ideas from faraway lands.`); }
        return true;
      }
      case 'fish': {
        if (t.phase === 0) { t.x = fishSpot(v); t.phase = 1; }
        if (t.phase === 1) {
          if (moveTo(v, t.x, dt)) {
            t.phase = 2; t.timer = 0;
            // Face the water
            for (let k = 1; k < 30; k++) { if (S.world.water[Math.round(v.x) + k]) { t.face = 1; break; } if (S.world.water[Math.round(v.x) - k]) { t.face = -1; break; } }
          }
          return false;
        }
        if (t.phase === 2) {
          if (t.face) v.dir = t.face;
          if (env.isNight) { t.phase = 3; return false; }
          if (t.timer < (S.techs.fishing ? 550 : 700)) return false;
          t.timer = 0;
          t.tries = (t.tries || 0) + 1;
          const rod = gearDef(v, 'rod');
          if (rod) useGear(v, 'rod', 1);
          if (chance(((S.techs.fishing ? 0.42 : 0.25) + (rod ? rod.catch : 0) + 0.15 * itemRatio('nets')) * (env.seasonIdx === 3 ? 0.5 : 1) * kmul(v, 'fishing'))) {
            if (!v.carry || v.carry.res !== 'food') v.carry = { res: 'food', n: 0 };
            v.carry.n += S.techs.fishing && chance(0.3) ? 2 : 1;
            say(v, 'fish', 5);
          }
          if (t.tries >= 2) t.phase = 3;
          return false;
        }
        if (moveTo(v, stockX() + jitter(v), dt)) { deposit(v); return true; }
        return false;
      }
      case 'settrap': {
        if (t.phase === 0) { t.x = freeLandX(140, 380); if (t.x == null) return true; t.phase = 1; }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; } return false; }
        if (t.phase === 2) {
          if (t.timer < 120) return false;
          S.traps.push({ id: S.nextId++, x: Math.round(v.x), set: S.elapsed, caught: null, claim: null });
          t.phase = 3;
        }
        return moveTo(v, stockX() + jitter(v), dt);
      }
      case 'checktrap': {
        const tr = byId(S.traps, t.trap);
        if (t.phase === 0) { if (!tr || (tr.claim && tr.claim !== v.id)) return true; tr.claim = v.id; t.phase = 1; }
        if (t.phase === 1) { if (!tr) return true; if (moveTo(v, tr.x + 2, dt)) { t.phase = 2; t.timer = 0; } return false; }
        if (t.phase === 2) {
          if (t.timer < 20) return false;
          if (tr) {
            if (tr.caught) { v.carry = { res: 'food', n: ANIMALS.rabbit.food + 1, animal: 'rabbit' }; say(v, 'smile', 5); }
            tr.caught = null; tr.set = S.elapsed; tr.claim = null;
            if (chance(0.15)) S.traps.splice(S.traps.indexOf(tr), 1);
          }
          t.phase = 3;
        }
        if (moveTo(v, stockX() + jitter(v), dt)) { deposit(v); return true; }
        return false;
      }
      case 'field': {
        const b = bById(t.b);
        if (!b || b.ruin) return true;
        if (t.phase === 0) { t.x = b.x - b.w / 2 + 3 + rnd() * (b.w - 6); t.phase = 1; }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; } return false; }
        if (env.isNight) return true;
        const c = b.crop;
        const need = (c.stage === 3 ? 400 : c.stage === 0 ? 400 : 250) / (S.techs.tractors ? 2 : 1);
        if (t.timer < need) { if (t.timer > (t.moved || 0) + 25) { t.moved = t.timer; t.x = b.x - b.w / 2 + 3 + rnd() * (b.w - 6); t.phase = 1; } return false; }
        if (c.stage === 3) {
          const n = Math.round((14 + 6 * v.skills.forage) * fieldMul());
          v.carry = { res: 'food', n };
          c.stage = 0; c.g = 0;
          logMinor(`${v.name} brought in the harvest.`, 'good');
          t.phase = 3;
          return false;
        }
        if (c.stage === 0) { c.stage = 1; c.g = 0; c.tended = true; return true; }
        c.tended = true;
        if (c.stage === 1) c.stage = 2;
        return true;
      }
      case 'pond': {
        const b = bById(t.b);
        if (!b || b.ruin) return true;
        if (t.phase === 0) { if (moveTo(v, b.x, dt)) { t.phase = 1; t.timer = 0; } return false; }
        if (t.phase === 1) { if (t.timer < 180) return false; v.carry = { res: 'food', n: Math.floor(b.fish) }; b.fish = 0; t.phase = 2; }
        if (moveTo(v, stockX() + jitter(v), dt)) { deposit(v); return true; }
        return false;
      }
      case 'smelt': {
        const b = bById(t.b);
        if (!b || b.ruin) return true;
        if (t.phase === 0) {
          if (S.stock.ore < 2 || S.stock.wood < 2) return true;
          if (moveTo(v, b.x + 7, dt)) { S.stock.ore -= 2; S.stock.wood -= 2; t.phase = 1; t.timer = 0; }
          return false;
        }
        b.activeUntil = S.elapsed + 30;
        if (t.timer < 500) return false;
        S.stock.bronze += 1;
        if (!S.stats.firstBronze) { S.stats.firstBronze = true; log(`${v.name} poured the first bronze in ${S.townName}.`, 'big'); }
        return true;
      }
      case 'work': {
        const b = bById(t.b);
        if (!b || !isOn(b)) return true;
        const J = BUILD[b.type].job;
        if (!J) return true;
        if (t.phase === 0) {
          if (!affordable(J.in)) return true;
          const span = Math.max(4, b.w - 8);
          if (moveTo(v, b.x - span / 2 + ((v.id * 7) % span), dt)) { pay(J.in); t.phase = 1; t.timer = 0; }
          return false;
        }
        b.activeUntil = S.elapsed + 30;
        if (!v.say && chance(dt / 300)) say(v, 'chat', 4);
        if (t.timer * workMul() * (powered(b) ? 1 : 0.5) < J.time) return false;
        for (const r in J.out) {
          if (r === 'know') S.knowledge += J.out[r];
          else S.stock[r] = (S.stock[r] || 0) + J.out[r];
        }
        b.made = (b.made || 0) + 1;
        return true;
      }
      case 'outing': {
        const b = bById(t.b);
        if (!b || !isOn(b) || !env.isNight || env.sinceSet > v.bed + 1) return true;
        if (t.phase === 0) { if (moveTo(v, b.x + ((v.id * 5) % Math.max(4, b.w - 6)) - (b.w - 6) / 2, dt)) { t.phase = 1; t.timer = 0; } return false; }
        b.activeUntil = S.elapsed + 30;
        const pub = b.type === 'tavern' || b.type === 'alehouse';
        if (pub) {
          // A drink every so often while the ale lasts. Some people don't know when to stop.
          t.sip = (t.sip || 0) + dt;
          const limit = has(v, 'gentle') || has(v, 'timid') ? 2 : has(v, 'lazy') || has(v, 'cheerful') || v.mood < 40 ? 6 : 4;
          if (t.sip > 900 && (S.items.ale || 0) >= 0.25 && (t.drinks || 0) < limit) {
            t.sip = 0; t.drinks = (t.drinks || 0) + 1;
            S.items.ale -= 0.25;
            v.drunk = Math.min(100, (v.drunk || 0) + 20);
            v.peakDrunk = Math.max(v.peakDrunk || 0, v.drunk);
            say(v, 'ale', 4);
          }
          // Good company at the bar
          if (chance(dt / 240)) {
            const o = S.villagers.find((q) => q !== v && q.task && q.task.type === 'outing' && q.task.b === b.id && Math.abs(q.x - v.x) < 16);
            if (o) { addRel(v, o, 2); addRel(o, v, 2); v.social = Math.min(100, v.social + 8); }
          }
          if (v.drunk > 55 && !S.brawl && chance(dt / 500 * temper(v))) startBrawl(v, b);
          if (!v.say && chance(dt / 50)) say(v, v.drunk > 40 ? 'note' : chance(0.5) ? 'chat' : 'smile', 5);
        } else if (!v.say && chance(dt / 50)) say(v, chance(0.5) ? 'smile' : 'chat', 6);
        if (t.timer > 2.5 * HOUR) { v.happyUntil = S.elapsed + DAY * 0.5; return true; }
        return false;
      }
      case 'shelter': {
        if (!(S.disaster && S.disaster.shelter) && !S.weather.hail && !(t.cold && v.warmth < 60 && !litFire()) && !(t.alarm && S.muster && S.muster.until > S.elapsed)) return true;
        if (t.x == null) t.x = sleepSpot(v, t);
        if (moveTo(v, t.x, dt, 1.2)) { t.phase = 1; }
        return false;
      }
      case 'plant': {
        if (t.phase === 0) {
          t.x = freeLandX(70, 260);
          if (t.x == null || S.world.nodes.some((n) => Math.abs(n.x - t.x) < 8)) return true;
          t.phase = 1;
        }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; } return false; }
        if (t.timer < 120) return false;
        const B = biome();
        W.nodes.push({ id: W.nextNodeId++, type: 'tree', kind: E.wpick(rnd, B.trees), x: Math.round(v.x), max: 5 + ri(0, 4), amt: 0, grow: 0.36, v: rnd(), claim: null });
        return true;
      }
      case 'landscape': {
        if (t.phase === 0) { t.x = landscapeSpot(); if (t.x == null) return true; t.phase = 1; t.reps = 0; }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; } return false; }
        const pace = S.eraIdx >= 6 ? 15 : S.eraIdx >= 5 ? 25 : S.techs.irontools ? 35 : 45;
        if (t.timer < pace) return false;
        t.timer = 0;
        const g = W.ground, x = t.x;
        const reach = S.eraIdx >= 5 ? 5 : 3;
        let changed = false;
        // Work along the patch, nudging each column towards a smooth curve through its neighbours
        const smooth = (xx) => { let s = 0, n = 0; for (let k = -5; k <= 5; k++) { const q = E.clamp(xx + k, 0, W.W - 1); if (!W.water[q]) { s += g[q] * (k === 0 ? 2 : 1); n += k === 0 ? 2 : 1; } } return Math.round(s / n); };
        for (let xx = x - reach; xx <= x + reach; xx++) {
          if (xx < 2 || xx > W.W - 3 || W.water[xx] || W.water[xx - 1] || W.water[xx + 1]) continue;
          if (S.buildings.some((b) => !b.ruin && Math.abs(b.x - xx) < b.w / 2 + 1)) continue;
          // Fill dips up to their neighbours and shave down sharp steps
          const target = smooth(xx);
          let hole = 0;
          for (const k of [4, 12, 24]) if (xx - k > 0 && xx + k < W.W) hole = Math.max(hole, g[xx] - Math.max(g[xx - k], g[xx + k]));
          let goal = target;
          if (hole >= 1) goal = Math.min(goal, g[xx] - 1);
          if (goal !== g[xx]) { g[xx] += Math.sign(goal - g[xx]); changed = true; }
        }
        if (changed) { W.ver++; if (W.scorch) for (let xx = x - reach; xx <= x + reach; xx++) if (W.scorch[xx] > 0) W.scorch[xx]--; }
        t.reps++;
        if (!v.say && chance(0.1)) say(v, 'chat', 3);
        return (!changed && t.reps > 2) || t.reps >= 16;
      }
      case 'explore': {
        if (t.phase === 0) { t.left = chance(0.5); t.x = t.left ? W.landMin + 8 : W.landMax - 8; t.phase = 1; S.lastExplore = S.elapsed; }
        if (t.phase === 1) {
          if (env.isNight) { t.phase = 3; return false; }
          if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; }
          return false;
        }
        if (t.phase === 2) {
          if (t.timer < 60) return false;
          const dirn = t.left ? 'west' : 'east';
          const roll = rnd();
          if (roll < 0.3) { spawnAnimals('deer', 3, v.x); log(`${v.name} scouted the ${dirn} and spotted a herd of deer.`); }
          else if (roll < 0.5) {
            W.nodes.push({ id: W.nextNodeId++, type: 'rock', kind: 'rock', x: Math.round(clampLand(v.x + (t.left ? 12 : -12))), max: 16, amt: 16, grow: 1, v: rnd(), claim: null });
            log(`${v.name} found a rich stone outcrop to the ${dirn}.`);
          } else log(`${v.name} returned from scouting the ${dirn}.`);
          t.phase = 3;
        }
        return moveTo(v, stockX() + jitter(v), dt);
      }
      case 'chat': {
        if (t.phase === 0) {
          // Friends are sought out; people you can't stand are avoided
          const others = S.villagers.filter((o) => o !== v && age(o) >= 12 && (!o.task || interruptible(o.task)) && !o.swimming && Math.abs(o.x - v.x) < (o.id === t.target ? 500 : 220));
          if (!others.length) return true;
          const tgt = t.target && vById(t.target);
          const o = tgt && others.indexOf(tgt) >= 0 ? tgt : roulette(others.map((q) => [q, Math.max(0.05, 1 + relOf(v, q) / 40 - Math.abs(q.x - v.x) / 300 + (v.court === q.id ? 2 : 0))]));
          if (tgt && o === tgt) { tgt.lonely = Math.max(0, (tgt.lonely || 0) - 1); }
          const mid = (v.x + o.x) / 2;
          t.x = mid + (v.x < o.x ? -3 : 3);
          t.with = o.id;
          t.dur = 25 + rnd() * 50;
          // A chat between people who don't get on can turn into a row
          t.row = compat(v, o) + relOf(v, o) / 30 < -0.6 && chance(0.4);
          setTask(o, { type: 'chat', phase: 1, x: mid + (v.x < o.x ? 3 : -3), with: v.id, dur: t.dur, row: t.row, follower: true });
          t.phase = 1;
        }
        if (t.phase === 1) { if (moveTo(v, t.x, dt, 0.8)) { t.phase = 2; t.timer = 0; } return false; }
        const o = vById(t.with);
        if (!o) return true;
        v.dir = Math.sign(o.x - v.x) || v.dir;
        if (!v.say && chance(dt / 7)) say(v, t.row ? (chance(0.6) ? '!' : 'angry') : v.court === o.id ? 'heart' : chance(0.85) ? 'chat' : chance(0.5) ? 'smile' : 'note', 4);
        // Talking things over: people pick up what the other knows best (not much in a row)
        if (!t.row && chance(dt / 30)) { const k = teach(o, v, 0.18 * (relOf(v, o) > 30 ? 1.3 : 1)); if (k && !v.say) say(v, 'idea', 3); }
        if (t.timer > t.dur) {
          if (!t.follower) {
            const k = t.row ? -8 - rnd() * 6 : 3 + Math.max(-2, compat(v, o)) * 2 + rnd() * 3;
            addRel(v, o, k); addRel(o, v, k * (0.8 + rnd() * 0.4));
            if (t.row && relOf(v, o) < -40 && chance(0.25)) log(`${v.name} and ${o.name} had a shouting match. There's no love lost between them.`);
          }
          v.social = Math.min(100, (v.social || 0) + (t.row ? 5 : 30));
          return true;
        }
        return false;
      }
      case 'story': {
        const f = litFire();
        if (t.phase === 0) { t.x = f ? f.x - 14 : stockX() - 14; if (moveTo(v, t.x, dt)) { t.phase = 1; t.timer = 0; } return false; }
        if (!v.say) say(v, 'chat', 5);
        const kids = S.villagers.filter((o) => o.task && o.task.type === 'listen' && o.task.teller === v.id).length;
        S.knowledge += dt / HOUR * (0.4 + kids * 0.3);
        return t.timer > 900;
      }
      case 'listen': {
        const tl = vById(t.teller);
        if (!tl || !tl.task || tl.task.type !== 'story') return true;
        // Stories carry the old knowledge: wolves, weather, which plants are safe
        if (chance(dt / 120)) { const k = pick(['wolves', 'weather', 'plants', 'tracking', 'fire', 'healing', 'firesafety']); if (know(tl, k) > know(v, k)) learn(v, k, (know(tl, k) - know(v, k)) * 0.12); }
        if (t.x == null) t.x = tl.x + 5 + (v.id % 5) * 3;
        moveTo(v, t.x, dt);
        v.dir = Math.sign(tl.x - v.x) || -1;
        return t.timer > 900;
      }
      case 'tag': {
        const o = vById(t.other);
        if (!o || t.timer > 80) return true;
        if (t.it == null) t.it = chance(0.5);
        if (t.it) {
          if (moveTo(v, o.x, dt, 1.4) || Math.abs(o.x - v.x) < 2) { t.it = false; t.x = null; say(v, 'smile', 2); }
        } else {
          if (t.x == null || Math.abs(t.x - v.x) < 1) t.x = clampLand(carerX(v) + (rnd() * 2 - 1) * 40);
          moveTo(v, t.x, dt, 1.2);
          if (t.timer > 25 && chance(dt / 15)) t.it = true;
        }
        return false;
      }
      case 'firestart': {
        // Rubbing sticks together, or striking flints, until a spark catches
        if (anyFireMaker() && !knowsFire(v)) return t.timer > 30;
        if (v.thirst < 15 || v.hunger < 10) return true; // go and drink or eat first
        if (t.phase === 0) { const c = camp(); t.x = clampLand((c ? c.x : S.world.centerX) + (rnd() - 0.5) * 20); t.phase = 1; }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; } return false; }
        // Slow going: most tries come to nothing, now and then a wisp of smoke
        learn(v, 'fire', dt / HOUR * (0.02 + 0.06 * rnd()) * (has(v, 'hardworking') ? 1.3 : 1));
        // Every so often it just clicks
        if (chance(dt / (4 * HOUR))) learn(v, 'fire', 0.25);
        // Anyone watching picks up a little too
        if (chance(dt / 120)) for (const o of S.villagers) if (o !== v && Math.abs(o.x - v.x) < 14 && age(o) >= 6 && !(o.task && o.task.type === 'firestart')) learn(o, 'fire', 0.003);
        if (!v.say && chance(dt / 15)) say(v, chance(0.6) ? '?' : '!', 3);
        if (chance(dt / 8)) fxEvent({ type: 'puff', x: v.x + v.dir * 4 });
        if (knowsFire(v)) return true;
        v.energy = Math.max(0, v.energy - dt / HOUR * 4);
        return t.timer > 45 * 60;
      }
      case 'lookabout': {
        // Wander from spot to spot, stopping to take in the view
        if (t.phase === 0) { t.x = clampLand(S.world.centerX + (rnd() - 0.5) * 600); t.phase = 1; t.wait = 60 + rnd() * 240; }
        if (t.phase === 1) { if (moveTo(v, t.x, dt, 0.5)) { t.phase = 2; t.timer = 0; } return false; }
        if (!v.say && chance(dt / 12)) say(v, chance(0.5) ? '?' : 'chat', 3);
        if (chance(dt / 6)) v.dir = -v.dir;
        if (t.timer < t.wait) return false;
        t.n--;
        if (t.n <= 0) return true;
        t.phase = 0;
        return false;
      }
      case 'idle': {
        if (t.phase === 0) {
          const f = litFire();
          if (f && chance(0.4)) { t.mode = 'sit'; t.x = fireSpot(v, f); }
          else { t.mode = 'wander'; t.x = clampLand(wanderSpot(v)); }
          t.dur = 60 + rnd() * 120;
          t.phase = 1;
          return false;
        }
        if (t.phase === 1) { if (moveTo(v, t.x, dt, t.mode === 'wander' ? 0.6 : 1)) { t.phase = 2; t.timer = 0; } return false; }
        if (t.mode === 'sit') S.knowledge += dt / HOUR * 0.3 * (has(v, 'curious') ? 2 : 1) * (age(v) > 40 ? 1.5 : 1);
        return t.timer > t.dur;
      }
      case 'play': {
        if (t.phase === 0) { t.x = clampLand((ay < 5 ? carerX(v) : parentX(v)) + rnd() * (ay < 5 ? 16 : 44) - (ay < 5 ? 8 : 22)); t.phase = 1; t.hops = (t.hops || 0) + 1; }
        if (t.phase === 1) { if (moveTo(v, t.x, dt, ay < 5 ? 0.7 : 1.1)) { t.phase = 2; t.wait = 4 + rnd() * 15; t.w = 0; } return false; }
        t.w += dt;
        if (t.w > t.wait) { if (t.hops >= 5) return true; t.phase = 0; }
        return false;
      }
    }
    return runExtra(v, t, env, dt, ay);
  }

  // ---------- Newer tasks ----------
  function runExtra(v, t, env, dt, ay) {
    const W = S.world;
    switch (t.type) {
      case 'gear': {
        const G = GEAR[t.k];
        if (!G) return true;
        if (t.phase === 0) {
          // Hand-me-downs first: gear left behind by the dead
          const i = S.spare.findIndex((g) => g.k === t.k);
          if (i >= 0) { t.spare = S.spare.splice(i, 1)[0]; t.x = stockX() + jitter(v); }
          else {
            if (!gearOk(t.k) || !affordable(G.need)) return true;
            pay(G.need);
            t.paid = true;
            const at = forgeB(G);
            const wb = S.props.find((q) => q.type === 'workbench');
            const f = litFire();
            t.x = at ? at.x + (v.id % 2 ? 4 : -4) : wb && chance(0.5) ? wb.x + (v.id % 2 ? 4 : -4) : f ? fireSpot(v, f) : stockX() - 6;
          }
          t.phase = 1;
        }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; } return false; }
        if (t.spare) { if (t.timer < 10) return false; equip(v, t.spare); t.spare = null; say(v, 'smile', 3); return true; }
        const at = forgeB(G);
        if (at) at.activeUntil = S.elapsed + 30;
        if (t.timer < (G.at ? 420 : 240) * (has(v, 'hardworking') ? 0.85 : 1)) return false;
        equip(v, { k: t.k, d: Math.round(G.dur * (S.techs.stonetools && !G.at ? 1.3 : 1)) });
        say(v, 'smile', 4);
        S.stats.gear = S.stats.gear || {};
        if (!S.stats.gear[t.k]) { S.stats.gear[t.k] = 1; logMinor(`${v.name} made the first ${G.label.toLowerCase()}${S.townName ? ' in ' + S.townName : ''}.`, 'good'); }
        return true;
      }
      case 'fibre': {
        if (t.phase === 0) { t.x = freeLandX(30, 180); if (t.x == null) return true; t.phase = 1; }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; } return false; }
        if (t.phase === 2) {
          if (t.timer < (env.seasonIdx === 3 ? 120 : 60)) return false;
          t.timer = 0;
          v.carry = v.carry && v.carry.res === 'fibre' ? v.carry : { res: 'fibre', n: 0 };
          v.carry.n++;
          if (v.carry.n >= 4) t.phase = 3;
          else t.x = clampLand(v.x + (rnd() - 0.5) * 10), t.phase = 1;
          return false;
        }
        if (moveTo(v, stockX() + jitter(v), dt)) { deposit(v); return true; }
        return false;
      }
      case 'fruit': {
        if (t.phase === 0) {
          const n = findFruit(v.x, v.id, t.snack ? 300 : 600);
          if (!n) return true;
          n.fclaim = v.id; t.fn = n.id; t.phase = 1;
        }
        const n = nById(t.fn);
        if (t.phase === 1) { if (!n || n.fr < 1) return true; if (moveTo(v, n.x + (v.id % 2 ? 3 : -3), dt)) { t.phase = 2; t.timer = 0; } return false; }
        if (t.phase === 2) {
          if (!n || n.fr < 1 || n.felled) { t.phase = 3; return false; }
          if (t.timer < (ay < 12 ? 30 : 22)) return false;
          t.timer = 0;
          n.fr -= 1;
          if (t.snack) { v.hunger = Math.min(100, v.hunger + 25); if (v.hunger > 60) return true; return false; }
          v.carry = v.carry && v.carry.res === 'food' ? v.carry : { res: 'food', n: 0, fruit: n.fruit };
          v.carry.n++;
          if (v.carry.n >= (ay < 14 ? 2 : 4) || n.fr < 1) t.phase = 3;
          return false;
        }
        if (!v.carry) return true;
        if (moveTo(v, stockX() + jitter(v), dt)) { deposit(v); return true; }
        return false;
      }
      case 'meal': {
        const f = litFire();
        if (t.phase === 0) { t.x = f ? fireSpot(v, f) : stockX() + jitter(v) * 2; t.phase = 1; }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; t.n = 0; t.sat = 0; } return false; }
        // A proper sit-down meal: a portion every minute and a half, then a natter until about a quarter hour has passed
        t.sat += dt;
        if (t.timer < 90) return false;
        t.timer = 0;
        if (t.n >= (ay < 12 ? 2 : 3) || v.hunger >= 88) { if (!v.say && chance(0.5)) say(v, 'chat', 5); return t.sat > 900; }
        if (!eatFrom(v, ay)) { say(v, 'food', 4); return true; }
        t.n++;
        // Mealtimes are sociable
        if (chance(0.4)) {
          const o = S.villagers.find((q) => q !== v && q.task && q.task.type === 'meal' && Math.abs(q.x - v.x) < 20);
          if (o) { addRel(v, o, 1); v.social = Math.min(100, v.social + 6); if (!v.say) say(v, 'chat', 4); }
        }
        return false;
      }
      case 'bury': {
        const c = byId(S.corpses, t.c);
        if (!c) return true;
        if (c.claim && c.claim !== v.id) return true;
        c.claim = v.id;
        if (t.phase === 0) { if (moveTo(v, c.x + (v.x < c.x ? -3 : 3), dt)) { t.phase = 1; t.timer = 0; } return false; }
        if (t.phase === 1) {
          if (t.timer < 15) return false;
          t.carrying = true; t.phase = 2;
          t.slot = c.disliked ? outskirtSlot() : graveSlot();
          if (!v.say) say(v, 'tear', 6);
          return false;
        }
        if (t.phase === 2) { c.x = v.x; if (moveTo(v, t.slot + 3, dt)) { t.phase = 3; t.timer = 0; t.carrying = false; c.x = t.slot; } return false; }
        // Dig the grave and lay them to rest
        if (t.timer < 150) return false;
        buryCorpse(c, v);
        return true;
      }
      case 'butcher':
      case 'haul': {
        const c = byId(S.corpses, t.c);
        if (!c || (c.claim && c.claim !== v.id)) return true;
        c.claim = v.id;
        if (t.phase === 0) { if (moveTo(v, c.x + (v.x < c.x ? -3 : 3), dt)) { t.phase = 1; t.timer = 0; } return false; }
        if (t.type === 'butcher') {
          if (t.phase === 1) {
            if (t.timer < 90) return false;
            const D = CARCASS[c.akind] || { food: 3, hide: 0 };
            const n = Math.max(1, Math.round(D.food * 0.7 * (1 - (c.eaten || 0))));
            v.carry = { res: 'food', n, hide: D.hide || 0, animal: c.akind };
            S.corpses.splice(S.corpses.indexOf(c), 1);
            t.c = null;
            t.phase = 2;
          }
          if (moveTo(v, stockX() + jitter(v), dt)) { deposit(v); return true; }
          return false;
        }
        // Drag a rotten carcass well away from town
        if (t.phase === 1) {
          if (t.timer < 10) return false;
          const [lo, hi] = townSpan();
          t.dump = Math.round(clampLand(c.x < stockX() ? lo - 220 : hi + 220));
          t.carrying = true; t.phase = 2;
        }
        c.x = v.x;
        if (moveTo(v, t.dump, dt)) { c.hauled = true; c.claim = null; t.carrying = false; t.c = null; return true; }
        return false;
      }
      case 'escape': {
        // Get out of the floodwater
        if (!v.swimming && !v.wade) return true;
        if (t.x == null || chance(dt / 10)) t.x = dryLand(v.x, bodyH(ay));
        if (t.x == null) return t.timer > 120;
        moveTo(v, t.x, dt, v.swimming === 2 ? 0.6 : 1.3);
        return Math.abs(v.x - t.x) < 1;
      }
      case 'rescue': {
        const o = vById(t.who);
        if (!o || !o.swimming || v.health < 30) return true;
        if (Math.abs(o.x - v.x) > 3) { moveTo(v, o.x, dt, 1.2); return t.timer > 240; }
        // Got them: hold them up and swim for dry land together
        o.breath = Math.max(o.breath, 70);
        const fid = S.flood ? S.flood.id : 1;
        if (!t.saved) { t.saved = true; if (o.grabbed !== fid) { o.grabbed = fid; logMinor(`${v.name} swims out and grabs ${o.name}!`, 'good'); addRel(o, v, 30); addRel(v, o, 10); } }
        if (t.x == null) t.x = dryLand(v.x, bodyH(ay));
        if (t.x == null) return true;
        moveTo(v, t.x, dt, 0.6);
        o.x = v.x;
        if (Math.abs(v.x - t.x) < 1) {
          // Carry them a little further up the bank so they're properly out of the water
          o.x = clampLand(t.x + Math.sign(t.x - (S.world.creekX)) * 6);
          if (o.saved !== fid) { o.saved = fid; logMinor(`${v.name} pulled ${o.name} out of the flood.`, 'good'); }
          return true;
        }
        return false;
      }
      case 'brawl': {
        const o = vById(t.o);
        const B = S.brawl;
        if (!o || !B || v.health < 30) return true;
        if (Math.abs(o.x - v.x) > 4) { moveTo(v, o.x + (v.x < o.x ? -3 : 3), dt, 1.2); return false; }
        v.dir = Math.sign(o.x - v.x) || v.dir;
        t.hit = (t.hit || 0) + dt;
        if (t.hit > 1.1 + (v.id % 5) * 0.15) {
          t.hit = 0;
          t.punch = S.elapsed;
          const dmg = (2 + rnd() * 4) * (has(v, 'strong') ? 1.4 : 1) * (v.drunk > 60 ? 0.8 : 1);
          o.health -= dmg; o.hurtT = 0.3;
          if (!o.say) say(o, '!', 2);
          if (o.health < 35) {
            log(`${v.name} knocks ${o.name} out cold.`, 'bad');
            if (chance(0.03 * dif('death'))) { die(o, 'a tavern brawl'); }
            else setTask(o, { type: 'ko' });
            endBrawl(v, o);
            return true;
          }
        }
        if (t.timer > 90) { log(`${v.name} and ${o.name} run out of steam and stagger apart.`); endBrawl(v, o); return true; }
        return false;
      }
      case 'ko': {
        if (t.timer > 90) { say(v, 'sick', 5); return true; }
        return false;
      }
      case 'cheer': {
        if (!S.brawl) return true;
        if (t.x == null) t.x = clampLand(S.brawl.x + (v.x < S.brawl.x ? -1 : 1) * (8 + rnd() * 12));
        if (moveTo(v, t.x, dt)) v.dir = Math.sign(S.brawl.x - v.x) || v.dir;
        if (!v.say && chance(dt / 4)) say(v, chance(0.5) ? '!' : 'note', 2);
        // A friend or a guard steps in and pulls them apart
        if (t.timer > 15 && (t.peace || ((has(v, 'brave') || v.role && v.role.k === 'guard') && !has(v, 'timid') && chance(dt / 30)))) {
          t.peace = true;
          const a = vById(S.brawl.a), b = vById(S.brawl.b);
          if (!a || !b) return true;
          if (moveTo(v, S.brawl.x, dt, 1.2)) {
            log(`${v.name} pulls ${a.name} and ${b.name} apart.`, 'good');
            endBrawl(a, b);
            return true;
          }
        }
        return t.timer > 150;
      }
      case 'stroll': {
        const o = vById(t.with);
        if (!o || t.timer > 50 * 60 || (env.isNight && env.sinceSet > v.bed + 1)) return true;
        if (t.x == null || Math.abs(v.x - t.x) < 1) { t.x = clampLand(stockX() + (rnd() - 0.5) * 220); t.wait = 4 + rnd() * 10; }
        if (t.wait > 0) { t.wait -= dt; return false; }
        moveTo(v, t.x, dt, 0.55);
        if (!o.task || o.task.type !== 'stroll' || o.task.with !== v.id) setTask(o, { type: 'stroll', with: v.id, follow: true });
        if (o.task.follow) { o.task.x = v.x + (v.dir > 0 ? -3 : 3); }
        if (!v.say && chance(dt / 25)) say(v, 'heart', 4);
        if (chance(dt / 120)) { addRel(v, o, 2); addRel(o, v, 2); }
        return false;
      }
      case 'swim': {
        if (!swimWeather(env)) return true;
        if (t.phase === 0) { t.x = swimSpot(v.x); if (t.x == null) return true; t.c0 = t.x; t.dur = 300 + rnd() * 500; t.phase = 1; }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; } return false; }
        v.swimPlay = S.elapsed;
        // Paddle about nearby, staying in deep water and out from under the bridge
        if (t.tx == null || Math.abs(v.x - t.tx) < 1) { const c = t.c0 + Math.round((rnd() - 0.5) * 16); const br = W.bridge; t.tx = W.water[c] && W.ground[c] - W.water[c] >= 6 && !(br && c >= br.a - 2 && c <= br.b + 2) ? c : t.c0; }
        moveTo(v, t.tx, dt, 0.4);
        if (!v.say && chance(dt / 20)) say(v, chance(0.6) ? 'note' : 'smile', 3);
        v.swim = Math.min(1, (v.swim || 0) + dt / HOUR * 0.08);
        v.warmth = Math.max(40, v.warmth - dt / HOUR * 10);
        if (t.timer > t.dur) { v.happyUntil = Math.max(v.happyUntil || 0, S.elapsed + 6 * HOUR); return true; }
        return false;
      }
      case 'skip': {
        if (t.phase === 0) { t.x = chance(0.5) ? W.creekA - 3 : W.creekB + 3; t.phase = 1; }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; } return false; }
        v.dir = t.x < W.creekX ? 1 : -1;
        t.th = (t.th || 0) + dt;
        if (t.th > 7) { t.th = 0; t.throwAt = S.elapsed; fxEvent({ type: 'skip', x: v.x, dir: v.dir, y: W.creekY }); }
        return t.timer > 240 + (v.id % 4) * 60;
      }
      case 'nap': {
        if (t.phase === 0) {
          const n = S.world.nodes.find((q) => q.type === 'tree' && q.grow >= 1 && !q.felled && !q.fire && Math.abs(q.x - v.x) < 200 && !S.villagers.some((o) => o !== v && o.task && o.task.type === 'nap' && Math.abs(o.x - q.x) < 6));
          t.x = n ? n.x + (v.id % 2 ? 4 : -4) : clampLand(v.x + 10);
          t.phase = 1;
        }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; } return false; }
        v.energy = Math.min(100, v.energy + dt * 100 / (6 * HOUR));
        if (S.elapsed - (t.zz || 0) > 40) { t.zz = S.elapsed; say(v, 'z', 20); }
        return t.timer > 1500 + (v.id % 5) * 300;
      }
      case 'dig': return runDig(v, t, env, dt, ay);
      case 'shop': {
        const b = bById(t.b);
        if (!b || !isOn(b)) return true;
        if (t.phase === 0) { if (moveTo(v, b.x + (v.id % 2 ? 6 : -6), dt)) { t.phase = 1; t.timer = 0; } return false; }
        const keeper = S.villagers.find((o) => o.role && o.role.k === 'shopkeep' && o.role.b === b.id && Math.abs(o.x - b.x) < 12);
        v.dir = Math.sign(b.x - v.x) || v.dir;
        if (!v.say && chance(dt / 8)) say(v, chance(0.6) ? 'chat' : 'coin', 3);
        if (t.timer < 60 + (v.id % 4) * 20) return false;
        if (!keeper) return true; // nobody minding the stall today
        const price = Math.min(v.coins, ri(2, 4));
        v.coins -= price; keeper.coins = (keeper.coins || 0) + price;
        v.happyUntil = Math.max(v.happyUntil || 0, S.elapsed + DAY / 2);
        if (b.sells === 'bakery' || b.sells === 'sweets' || b.sells === 'fish') v.hunger = Math.min(100, v.hunger + 20);
        addRel(v, keeper, 2); addRel(keeper, v, 2);
        say(v, 'smile', 3);
        return true;
      }
      case 'lookout': {
        const tw = lookoutTower();
        if (!tw || S.lookoutId !== v.id || (!env.isNight && !(v.role && v.role.k === 'guard' && workTime(env)))) return true;
        if (t.phase === 0) { if (moveTo(v, tw.x, dt)) { t.phase = 1; t.timer = 0; } return false; }
        // Up on the platform, turning to look one way then the other
        if (chance(dt / 20)) v.dir = -v.dir;
        return t.timer > 6 * HOUR;
      }
      case 'muster': {
        if (!S.muster || S.muster.until < S.elapsed) return true;
        if (moveTo(v, t.x, dt, 1.3)) v.dir = Math.sign(S.muster.x - v.x) || v.dir;
        if (!v.say && chance(dt / 15)) say(v, '!', 3);
        return false;
      }
      case 'stargaze': {
        if (!env.isNight || env.sinceSet > v.bed + 2 || env.precip) return true;
        if (t.phase === 0) { t.x = clampLand(stockX() + (v.id % 2 ? 1 : -1) * (40 + (v.id % 5) * 6)); t.phase = 1; }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; } return false; }
        if (!v.say && chance(dt / 40)) say(v, 'star', 5);
        return t.timer > 1.5 * HOUR;
      }
      case 'raindance': {
        if (env.precip !== 'rain' || env.isNight) return true;
        if (t.x == null || Math.abs(v.x - t.x) < 1) t.x = clampLand(v.x + (rnd() - 0.5) * 20);
        moveTo(v, t.x, dt, 0.6);
        if (!v.say && chance(dt / 10)) say(v, 'note', 3);
        v.happyUntil = Math.max(v.happyUntil || 0, S.elapsed + 3 * HOUR);
        return t.timer > 900;
      }
      case 'drinkalone': {
        if (!env.isNight) return true;
        if (t.phase === 0) { const h = v.home && bById(v.home); t.x = h ? h.x + 4 : clampLand(v.x + 20); t.phase = 1; }
        if (t.phase === 1) { if (moveTo(v, t.x, dt)) { t.phase = 2; t.timer = 0; } return false; }
        t.sip = (t.sip || 0) + dt;
        if (t.sip > 700 && (S.items.ale || 0) >= 0.25) { t.sip = 0; S.items.ale -= 0.25; v.drunk = Math.min(100, (v.drunk || 0) + 25); v.peakDrunk = Math.max(v.peakDrunk || 0, v.drunk); say(v, 'ale', 4); }
        // Drunk, miserable and with a grudge: someone else's building gets torched
        if (v.drunk > 60 && !t.done && chance(dt / 1800 * (hasQ(v, 'hothead') ? 2 : 1) * (v.mood < 20 ? 2 : 1))) { t.done = true; despairArson(v); }
        return t.timer > 2 * HOUR || (v.drunk > 85 && t.timer > 1800);
      }
      case 'ritual': {
        const C = S.cult;
        if (!C || v.cult !== C.id || !env.isNight || env.sinceSet > v.bed + 1.5) return true;
        if (t.phase === 0) { if (moveTo(v, C.x + ((v.id * 7) % 20) - 10, dt)) { t.phase = 1; t.timer = 0; } return false; }
        // Circling the stones, chanting
        const ph = v.id * 1.3 + S.elapsed / 8;
        moveTo(v, C.x + Math.sin(ph) * 12, dt, 0.5);
        if (!v.say && chance(dt / 10)) say(v, chance(0.7) ? 'note' : 'star', 4);
        if (chance(dt / 300)) {
          for (const o of S.villagers) if (o !== v && o.task && o.task.type === 'ritual' && chance(0.5)) addRel(v, o, 2);
          v.social = Math.min(100, (v.social || 0) + 8);
        }
        v.happyUntil = Math.max(v.happyUntil || 0, S.elapsed + 4 * HOUR);
        return t.timer > 2 * HOUR;
      }
      case 'shoo': {
        const C = S.crisis && S.crisis.type === 'locusts' ? S.crisis : null;
        if (!C || !C.on || env.isNight) return true;
        if (t.x == null || Math.abs(v.x - t.x) < 1) t.x = clampLand(C.x + (rnd() - 0.5) * 30);
        moveTo(v, t.x, dt, 1.2);
        if (!v.say && chance(dt / 6)) say(v, '!', 2);
        // Enough people flapping about and the swarm gives up on this field
        const n = S.villagers.filter((o) => o.task && o.task.type === 'shoo').length;
        if (chance(dt / 900 * n)) {
          const f = bById(C.on);
          C.on = null; C.eat = 0; C.tx = clampLand(C.x + (C.x < stockX() ? -1 : 1) * (200 + rnd() * 200));
          log(`${v.name} and the others drive the locusts off the ${f ? 'field' : 'crops'}!`, 'good');
          return true;
        }
        return t.timer > HOUR;
      }
      case 'lost': {
        if (!v.lost) return true;
        if (t.wx == null || Math.abs(v.x - t.wx) < 1) { t.wx = clampLand(t.x + (rnd() - 0.5) * 120); t.wait = 5 + rnd() * 30; }
        if (t.wait > 0) { t.wait -= dt; if (!v.say && chance(dt / 20)) say(v, 'tear', 4); return false; }
        moveTo(v, t.wx, dt, 0.7);
        if (S.elapsed - v.lost.since > DAY) { log(`${v.name} found their own way home, tired and hungry.`, 'good'); v.lost = null; return true; }
        return false;
      }
      case 'search': {
        const c = vById(t.who);
        if (!c || !c.lost) return true;
        if (t.phase === 0) { if (moveTo(v, t.x, dt, 1.1)) { t.phase = 1; t.timer = 0; } }
        else {
          if (t.sx == null || Math.abs(v.x - t.sx) < 1) t.sx = clampLand(t.x + (rnd() - 0.5) * 220);
          moveTo(v, t.sx, dt);
        }
        if (!v.say && chance(dt / 15)) say(v, '!', 3);
        if (Math.abs(c.x - v.x) < 16) {
          log(`${v.name} found ${c.name}! Everyone is relieved.`, 'good');
          c.lost = null;
          endTask(c);
          setTask(c, { type: 'stroll', with: v.id, follow: true });
          say(c, 'heart', 8); say(v, 'heart', 8);
          addRel(c, v, 25); v.happyUntil = S.elapsed + DAY;
          return true;
        }
        return t.timer > 6 * HOUR || (env.isNight && env.sinceSet > 3);
      }
      case 'trapped': {
        const b = bById(t.b);
        v.under = true; v.uy = 1;
        if (!b || !b.tunnel || !b.tunnel.collapsed) { v.trapped = null; return t.phase === 9 || true; }
        v.health -= dt * 3 / HOUR;
        if (v.health <= 0) { die(v, 'the mine collapse'); return true; }
        if (!v.say && chance(dt / 30)) say(v, '!', 3);
        return false;
      }
      case 'clearmine': {
        const b = bById(t.b);
        if (!b || !b.tunnel || !b.tunnel.collapsed) return true;
        const T = b.tunnel, C = T.collapsed;
        if (t.phase === 0) { if (moveTo(v, b.x, dt)) { t.phase = 1; t.timer = 0; } return false; }
        v.under = true;
        if (t.phase === 1) { v.uy = Math.min(1, t.timer / 6); if (t.timer < 6) return false; t.phase = 2; }
        v.uy = 1;
        if (t.phase === 2) { if (moveTo(v, b.x + C.side * (C.at - 2), dt, 0.8)) { t.phase = 3; t.timer = 0; } return false; }
        const G = gearDef(v, 'pick') || gearDef(v, 'axe');
        C.left -= dt * (G ? G.mult : 0.5) * v.skills.build;
        if (C.left <= 0) {
          T.collapsed = null;
          const freed = S.villagers.filter((o) => o.trapped === b.id);
          for (const o of freed) { o.trapped = null; endTask(o); say(o, 'heart', 8); addRel(o, v, 30); }
          log(freed.length ? `${v.name} broke through the rubble! ${freed.map((o) => o.name).join(' and ')} ${freed.length > 1 ? 'are' : 'is'} free.` : 'The rubble in the mine has been cleared.', 'good');
          return true;
        }
        return t.timer > 2 * HOUR;
      }
      case 'dismantle': {
        const b = bById(t.b);
        if (!b || !b.dismantle) return true;
        if (t.phase === 0) { if (moveTo(v, b.x + (v.id % 2 ? -1 : 1) * Math.max(3, b.w / 2 - 2 - (v.id % 4)), dt)) { t.phase = 1; t.timer = 0; } return false; }
        if (env.isNight) return true;
        b.dismantle.p += dt * v.skills.build * (has(v, 'strong') ? 1.2 : 1) * workMul();
        if (b.dismantle.p >= b.dismantle.work) { finishDismantle(b, v); return true; }
        return t.timer > 1200;
      }
    }
    return true;
  }
  // Carcasses: food value when butchered fresh
  const CARCASS = Object.assign({}, ...Object.keys(ANIMALS).map((k) => ({ [k]: ANIMALS[k] })), {
    wolf: { food: 3, hide: 1, label: 'Wolf' }, sheep: { food: 6, hide: 1, label: 'Sheep' }, goat: { food: 5, hide: 1, label: 'Goat' }, chicken: { food: 1, hide: 0, label: 'Chicken' },
  });
  function graveSlot() {
    if (S.burialX == null) {
      const x = findSpot(14, 120);
      S.burialX = x != null ? x : Math.round(clampLand(stockX() - 130));
    }
    const n = S.graves.length;
    return Math.round(clampLand(S.burialX + ((n % 7) - 3) * 4));
  }
  // Out past the edge of town, away from the proper graveyard
  function outskirtSlot() {
    const [lo, hi] = townSpan();
    if (S.outskirtX == null) S.outskirtX = Math.round(clampLand(S.burialX != null && S.burialX < (lo + hi) / 2 ? hi + 140 : lo - 140));
    return Math.round(clampLand(S.outskirtX + (rnd() - 0.5) * 30));
  }
  function buryCorpse(c, v) {
    if (c.disliked) {
      S.corpses.splice(S.corpses.indexOf(c), 1);
      S.graves.push({ id: S.nextId++, x: Math.round(c.x), name: `${c.name} ${c.surname}`, age: c.ay, died: c.died, cause: c.cause, style: 'mound' });
      log(`${v.name} buried ${c.name} ${c.surname} out past the edge of town, with no marker and no mourners.`, 'bad');
      for (const slot in c.gear || {}) { const gg = c.gear[slot]; if (gg && gg.d > 4 && S.spare.length < 24) S.spare.push(gg); }
      return;
    }
    S.corpses.splice(S.corpses.indexOf(c), 1);
    const g = addGrave(c);
    S.funeral = { x: g.x, until: S.elapsed + 4 * HOUR, name: c.name };
    for (const o of S.villagers) o.mourned = 0;
    const st = corpseStage(c);
    log(st === 'bones' ? `${v.name} gathered up the bones of ${c.name} ${c.surname} and buried them.` : st === 'rotten' ? `${v.name} finally buried what was left of ${c.name} ${c.surname}.` : `${v.name} buried ${c.name} ${c.surname}. The town gathers to mourn.`, st === 'fresh' ? 'info' : 'bad');
    for (const slot in c.gear || {}) { const gg = c.gear[slot]; if (gg && gg.d > 4 && S.spare.length < 24) S.spare.push(gg); }
  }
  const corpseStage = (c) => { const a = S.elapsed - c.died; return a < 1.5 * DAY ? 'fresh' : a < 5 * DAY ? 'rotten' : 'bones'; };
  function killAnimal(a, cause) {
    const i = S.animals.indexOf(a);
    if (i >= 0) S.animals.splice(i, 1);
    S.corpses.push({ id: S.nextId++, kind: 'animal', akind: a.kind, x: a.x, died: S.elapsed, dir: a.dir, eaten: 0, claim: null, found: true, cause });
    if (S.corpses.length > 60) S.corpses.splice(S.corpses.findIndex((c) => c.kind !== 'person'), 1);
  }
  // Brawls
  function temper(v) {
    return Math.max(0.1, 1 + (has(v, 'brave') ? 0.6 : 0) + (has(v, 'strong') ? 0.5 : 0) - (has(v, 'gentle') ? 0.7 : 0) - (has(v, 'timid') ? 0.7 : 0) + (v.mood < 40 ? 0.6 : 0));
  }
  function startBrawl(v, b) {
    const foes = S.villagers.filter((o) => o !== v && age(o) >= 16 && o.task && o.task.type === 'outing' && o.task.b === b.id && Math.abs(o.x - v.x) < 26 && ((o.drunk || 0) > 30 || relOf(v, o) < 0));
    if (!foes.length) return;
    const o = foes.sort((p, q) => relOf(v, p) - relOf(v, q))[0];
    S.brawl = { a: v.id, b: o.id, x: (v.x + o.x) / 2, start: S.elapsed };
    setTask(v, { type: 'brawl', o: o.id });
    setTask(o, { type: 'brawl', o: v.id });
    say(v, 'angry', 4); say(o, '!', 4);
    log(`A brawl breaks out at the ${BUILD[b.type].label.toLowerCase()} between ${v.name} and ${o.name}!`, 'bad');
    for (const q of S.villagers) {
      if (q === v || q === o || age(q) < 12 || Math.abs(q.x - v.x) > 60) continue;
      if (q.task && ['sleep', 'brawl', 'fight', 'flee', 'escape'].indexOf(q.task.type) >= 0) continue;
      setTask(q, { type: 'cheer' });
    }
  }
  function endBrawl(a, b) {
    addRel(a, b, -30); addRel(b, a, -30);
    S.brawl = null;
    for (const v of [a, b]) if (v.task && v.task.type === 'brawl') { v.task = null; v.think = 0; }
  }
  // Taking down an old building gives back half of what it cost (less for ruins)
  function finishDismantle(b, v) {
    const d = BUILD[b.type];
    const back = b.ruin ? 0.15 : 0.5;
    const got = [];
    for (const r in d.cost) { const n = Math.floor(d.cost[r] * back); if (n > 0) { S.stock[r] = (S.stock[r] || 0) + n; got.push(`${n} ${r}`); } }
    log(`${b.ruin ? 'The ruins of the' : 'The old'} ${d.label.toLowerCase()} ${b.ruin ? 'were' : 'was'} cleared away${got.length ? ', saving ' + got.join(' and ') : ''}.`);
    if (b.type === 'bridge') S.world.bridge = null;
    const i = S.buildings.indexOf(b);
    if (i >= 0) S.buildings.splice(i, 1);
    for (const o of S.villagers) if (o.task && o.task.b === b.id) endTask(o);
    S._fxc = null; campC = undefined; S.rolesDirty = true;
    assignHomes();
  }
  function markDismantle(b, why) {
    if (b.dismantle) return;
    b.dismantle = { p: 0, work: Math.max(600, BUILD[b.type].work * (b.ruin ? 0.08 : 0.2)) };
    if (why) log(why);
  }

  // ---------- The mine shaft ----------
  // A shaft goes straight down, then tunnels run left and right. Miners climb down, walk to the rock face,
  // dig, and haul stone and ore back up. Tunnels need solid rock above them.
  const TUNNEL_COVER = 7, TUNNEL_MAX = 110;
  function tunnelOk(b, x) {
    const W = S.world, T = b.tunnel;
    const xi = Math.round(x);
    if (xi < W.landMin + 4 || xi > W.landMax - 4) return false;
    if (W.water[xi] || Math.abs(xi - W.creekX) < 40) return false;
    // Not under other buildings
    if (S.buildings.some((o) => o !== b && !o.ruin && Math.abs(o.x - x) < o.w / 2 + 4)) return false;
    return W.ground[xi] <= T.y - 6 - TUNNEL_COVER && T.y < E.VIEW_H - 2;
  }
  function runDig(v, t, env, dt, ay) {
    const b = bById(t.b);
    if (!b || !isOn(b) || !b.tunnel) return true;
    const T = b.tunnel;
    if (!gearOf(v, 'pick') && t.phase < 4) t.phase = 4;
    if (t.phase === 0) { if (moveTo(v, b.x, dt)) { t.phase = 1; t.timer = 0; } return false; }
    if (t.phase === 1) {
      // Climb down the ladder
      v.under = true; v.uy = Math.min(1, t.timer / 6);
      if (t.timer < 6) return false;
      t.side = T.l <= T.r ? -1 : 1;
      if (!tunnelOk(b, b.x + t.side * (t.side < 0 ? T.l + 2 : T.r + 2)) || (t.side < 0 ? T.l : T.r) >= TUNNEL_MAX) t.side = -t.side;
      if (T.collapsed) t.side = -T.collapsed.side;
      t.phase = 2;
    }
    if (t.phase >= 2 && t.phase <= 4) { v.under = true; v.uy = 1; }
    if (t.phase === 2) {
      const face = b.x + t.side * ((t.side < 0 ? T.l : T.r) - 1 - (v.id % 3) * 2);
      if (moveTo(v, face, dt, 0.8)) { t.phase = 3; t.timer = 0; t.n = 0; }
      return false;
    }
    if (t.phase === 3) {
      const G = gearDef(v, 'pick');
      if (!G) { t.phase = 4; return false; }
      if (t.timer * G.mult * v.skills.build * (has(v, 'strong') ? 1.2 : 1) * workMul() < 110) return false;
      t.timer = 0;
      useGear(v, 'pick', 1);
      const len = t.side < 0 ? T.l : T.r;
      const nx = b.x + t.side * (len + 1.5);
      if (len < TUNNEL_MAX && tunnelOk(b, nx)) { if (t.side < 0) T.l += 1.5; else T.r += 1.5; T.dug = (T.dug || 0) + 1.5; }
      v.carry = v.carry || { res: 'stone', n: 0 };
      // Deeper and further from the shaft, the richer the ore
      if (S.techs.mining && chance(0.25 + Math.min(0.35, len / 200))) { if (v.carry.res !== 'ore' && v.carry.n === 0) v.carry.res = 'ore'; if (v.carry.res === 'ore') v.carry.n += 1; else S.stock.ore = (S.stock.ore || 0) + 1; }
      else { if (v.carry.res === 'stone') v.carry.n += 2; else S.stock.stone += 2; }
      if (!v.say && chance(0.2)) say(v, 'chat', 2);
      if (++t.n >= 3) t.phase = 4;
      return false;
    }
    if (t.phase === 4) { if (moveTo(v, b.x, dt, 0.8)) { t.phase = 5; t.timer = 0; } return false; }
    if (t.phase === 5) { v.under = true; v.uy = 1 - Math.min(1, t.timer / 6); if (t.timer < 6) return false; v.under = false; v.uy = 0; t.phase = 6; }
    if (!v.carry) return true;
    if (moveTo(v, stockX() + jitter(v), dt)) { deposit(v); return true; }
    return false;
  }
  // Mines go well out of town, where the tunnels won't run under anyone's house
  function mineSpot(w) {
    const W = S.world;
    const [lo, hi] = townSpan();
    for (let k = 0; k < 40; k++) {
      const x = findSpot(w, 260 + k * 16);
      if (x == null) continue;
      const y = W.ground[x] + 16;
      if (x > lo - 150 && x < hi + 150) continue;
      if (S.buildings.some((b) => !b.ruin && Math.abs(b.x - x) < b.w / 2 + 120)) continue;
      if (y < E.VIEW_H - 4 && Math.abs(x - W.creekX) > 90) return x;
    }
    return null;
  }

  function fellTree(v, n) {
    const dir = Math.sign(n.x - v.x) || (v.dir >= 0 ? 1 : -1);
    n.felled = { dir, at: S.elapsed };
    useGear(v, 'axe', 2);
    say(v, '!', 3);
    fxEvent({ type: 'fell', n: n.id, dir });
    if (!S.stats.firstFell) { S.stats.firstFell = true; logMinor(`Timber! ${v.name} brings down a tree with a stone axe.`, 'good'); }
    if (n.fruit) log(`${v.name} cut down ${an(E.FRUIT[S.world.biome].label)} tree for timber.`);
    // Anyone standing where it lands may be hurt
    for (const o of S.villagers.slice()) {
      if (o === v || age(o) < 4 || o.under || sleepsIn(o) || (o.task && o.task.phase >= 1 && ['work', 'study', 'school', 'outing', 'teach'].indexOf(o.task.type) >= 0)) continue;
      const dx = (o.x - n.x) * dir;
      // A shout of "Timber!": most people get clear, and those who know about felling trees nearly always do
      if (dx > 2 && dx < 26 && chance(0.07 * (1 - 0.8 * know(o, 'woodcraft')))) { logMinor(`A falling tree crashes down on ${o.name}!`, 'bad'); hurt(o, 12 + rnd() * 25, 'a falling tree'); }
    }
  }
  function runHunt(v, t, env, dt) {
    const W0 = gearDef(v, 'weapon');
    if (!W0) return true;
    const reach = W0.reach;
    if (env.isNight && t.phase < 4) { t.phase = 4; }
    if (t.phase === 0) {
      let best = null, bd = 520;
      for (const a of S.animals) {
        if (a.hunter && a.hunter !== v.id) continue;
        // Only the well armed take on a bear, and only when nothing easier is about
        if (a.kind === 'bear' && (W0.tier < 3 || a.calm > S.elapsed)) continue;
        const d = Math.abs(a.x - v.x) + (a.kind === 'bear' ? 250 : 0);
        if (d < bd) { bd = d; best = a; }
      }
      if (!best) return true;
      best.hunter = v.id;
      t.target = best.id;
      t.phase = 1;
    }
    const a = aById(t.target);
    if (t.phase <= 3 && !a) { t.phase = 4; }
    if (t.phase === 1) {
      if (moveTo(v, a.x + (v.x < a.x ? -40 : 40), dt) || Math.abs(a.x - v.x) < 42) { t.phase = 2; t.timer = 0; }
      return false;
    }
    if (t.phase === 2) {
      moveTo(v, a.x, dt, 0.45);
      if (Math.abs(a.x - v.x) <= reach) { t.phase = 3; t.timer = 0; }
      else if (Math.abs(a.x - v.x) > 130 || t.timer > 240) { t.tries = (t.tries || 0) + 1; t.phase = t.tries > 2 ? 4 : 1; }
      return false;
    }
    if (t.phase === 3) {
      if (t.timer < 1.5) return false;
      const D = ANIMALS[a.kind];
      const G = gearDef(v, 'weapon');
      if (!G) { t.phase = 4; return false; }
      // Spears are thrown, arrows loosed, guns fired. Thrown spears have to be fetched afterwards.
      const ranged = G.reach > 20;
      if (ranged) fxEvent({ type: G.look === 'gun' ? 'shot' : G.thrown ? 'spear' : 'arrow', x0: v.x, x1: a.x + (rnd() - 0.5) * 4 });
      t.fx = a.x; t.thrown = !!G.thrown;
      useGear(v, 'weapon', 1);
      const p = a.kind === 'turtle' ? 0.95 : (G.hunt + (S.techs.spears ? 0.08 : 0)) * v.skills.fight * kmul(v, 'tracking') * (a.kind === 'bear' ? 0.45 : 1);
      if (chance(p) && (a.kind !== 'bear' || (a.hp -= G.fight * 1.5) <= 0)) {
        S.animals.splice(S.animals.indexOf(a), 1);
        v.carry = { res: 'food', n: D.food, hide: D.hide, animal: a.kind };
        v.hunts++;
        say(v, 'smile', 5);
        if (a.kind === 'deer' || a.kind === 'boar') logMinor(`${v.name} brought down a ${D.label.toLowerCase()}.`, 'good');
        if (a.kind === 'bear') { log(`${v.name} killed the bear! There will be a feast tonight.`, 'big'); festival(null); }
        // Walk over to the kill (and the spear or arrow) before heading home
        t.phase = ranged ? 5 : 4; t.after = 4;
      } else {
        a.flee = a.kind === 'bear' ? 0 : Math.sign(a.x - v.x) || 1;
        a.t = 6;
        if (a.kind === 'bear') { a.angry = S.elapsed + 120; }
        else if (D.fight && (!D.stag || a.id % 2) && chance(a.kind === 'boar' ? 0.35 : 0.12)) {
          hurt(v, D.fight * 1.5, a.kind === 'boar' ? 'boar' : 'their injuries');
          if (!v.alive) return true;
        }
        t.tries = (t.tries || 0) + 1;
        t.phase = t.tries > 2 ? 4 : 1;
        // A thrown spear that missed has to be picked up first
        if (t.thrown) { t.after = t.phase; t.phase = 5; }
      }
      return false;
    }
    if (t.phase === 5) {
      if (t.fx == null || moveTo(v, t.fx, dt, 1.1)) { t.phase = t.after || 4; t.fx = null; t.timer = 0; }
      return false;
    }
    if (moveTo(v, stockX() + jitter(v), dt)) { deposit(v); return true; }
    return false;
  }

  function levelStep(b, t, dt) {
    const W = S.world;
    t.lv = (t.lv || 0) + dt;
    if (t.lv < 6) return;
    t.lv = 0;
    const x0 = Math.round(b.x - b.w / 2), x1 = Math.round(b.x + b.w / 2);
    let changed = 0;
    for (let x = x0; x <= x1 && changed < 3; x++) {
      if (W.water[x]) continue;
      if (W.ground[x] !== b.baseY) { W.ground[x] += Math.sign(b.baseY - W.ground[x]); changed++; }
    }
    if (!changed) {
      for (let i = 1; i <= 4; i++) {
        for (const x of [x0 - i, x1 + i]) {
          if (x < 0 || x >= W.W || W.water[x]) continue;
          W.ground[x] = Math.round(E.lerp(b.baseY, W.ground[x], i / 5));
        }
      }
      b.levelled = true;
    }
    W.ver++;
  }

  // ---------- Buildings ----------
  function addBuilding(type, x) {
    const d = BUILD[type];
    const W = S.world;
    const x0 = Math.round(x - d.w / 2), x1 = Math.round(x + d.w / 2);
    const gs = [];
    for (let xx = x0; xx <= x1; xx++) if (!W.water[xx]) gs.push(W.ground[xx]);
    gs.sort((a, b) => a - b);
    const b = {
      id: S.nextId++, type, x: Math.round(x), w: d.w, done: false, progress: 0, hp: d.hp, maxHp: d.hp,
      fire: 0, fuel: 0, ruin: false, ruinAt: 0, style: S.world.style, occupants: [], upgrading: null,
      baseY: gs.length ? gs[gs.length >> 1] : W.ground[Math.round(x)], levelled: ['campfire', 'fishpond', 'bridge', 'dock'].indexOf(type) >= 0,
    };
    if (type === 'field') b.crop = { stage: 0, g: 0, tended: false };
    if (type === 'fishpond') b.fish = 0;
    if (type !== 'campfire') W.nodes = W.nodes.filter((n) => Math.abs(n.x - x) > d.w / 2 + 2);
    S.buildings.push(b);
    campC = undefined;
    return b;
  }
  function completeBuilding(b) {
    S._fxc = null;
    campC = undefined;
    S.rolesDirty = true;
    const town = S.townName || 'the camp';
    if (b.upgrading) {
      const from = BUILD[b.type].label.toLowerCase();
      b.type = b.upgrading;
      b.upgrading = null;
      const d = BUILD[b.type];
      b.w = d.w; b.maxHp = d.hp; b.hp = d.hp; b.progress = d.work;
      if (d.kind === 'fire') b.fuel = Math.max(b.fuel, 60);
      log(`The ${from} in ${town} has been rebuilt as ${an(d.label.toLowerCase())}.`, 'good');
      if (d.tier === 3 && !S.stats.firstLonghouse) { S.stats.firstLonghouse = true; festival('the first longhouse'); }
      S._fxc = null;
      assignHomes();
      return;
    }
    b.done = true;
    b.built = S.elapsed;
    b.progress = BUILD[b.type].work;
    const label = BUILD[b.type].label.toLowerCase();
    if (b.type === 'bridge') S.world.bridge = { a: b.x - b.w / 2, b: b.x + b.w / 2, y: S.world.creekY - 2 };
    if (b.type === 'pen') { b.stock = 2; b.kinds = E.LIVESTOCK[S.world.biome]; }
    if (b.type === 'stall') setupStall(b);
    if (b.type === 'mineshaft') { b.tunnel = { y: S.world.ground[b.x] + 16, l: 2, r: 2 }; log(`A mine shaft has been sunk into the rock near ${town}. The miners head underground.`, 'good'); }
    if (b.type === 'statue') {
      const founder = S.dead.length ? S.dead[0] : S.villagers.slice().sort((p, q) => p.born - q.born)[0];
      b.of = founder ? `${founder.name} ${founder.surname}` : 'the founders';
      log(`A statue of ${b.of} now stands in ${town}.`, 'big');
    }
    if (['school', 'library', 'market', 'shrine', 'amphitheatre', 'keep', 'cathedral', 'station', 'stadium', 'university', 'spaceport', 'fusionplant'].indexOf(b.type) >= 0) festival(`the opening of the ${label}`);
    if (b.type === 'powerplant' || b.type === 'hydrodam') { if (!S.stats.firstPower) { S.stats.firstPower = true; log(`The lights come on in ${town} for the first time!`, 'big'); } }
    if (b.type === 'campfire') {
      b.fuel = 70;
      if (!S.townName) { log('The first campfire crackles to life.', 'big'); nameTown(); festival(null); }
      else log(`The campfire of ${S.townName} burns again.`, 'good');
    } else {
      log(`A new ${BUILD[b.type].label.toLowerCase()} stands in ${town}.`, 'good');
    }
    assignHomes();
  }
  function destroy(b, how) {
    S._fxc = null;
    if (/s$/.test(BUILD[b.type].label) && !/ss$/.test(BUILD[b.type].label)) how = how.replace(/^was /, 'were ');
    b.ruin = true;
    b.fire = 0;
    if (b.type === 'bridge') S.world.bridge = null;
    b.upgrading = null;
    b.ruinAt = S.elapsed;
    for (const v of S.villagers) if (v.home === b.id) v.home = null;
    log(`The ${BUILD[b.type].label.toLowerCase()} ${how}.`, 'bad');
    assignHomes();
  }
  function ignite(b, reason) {
    b.fire = 0.8;
    log(`${reason} set the ${BUILD[b.type].label.toLowerCase()} alight!`, 'bad');
  }
  function nameTown() {
    const adults = S.villagers.slice().sort((a, b) => a.born - b.born);
    const namer = adults[0];
    const name = E.names.town(rnd, S.world.culture, S.world.biome, namer ? namer.name : null);
    S.townName = name;
    S.stats.founded = S.elapsed;
    log(namer ? `${namer.name} ${namer.surname} names the settlement "${name}".` : `The settlement is named "${name}".`, 'big');
  }
  function festival(reason) {
    S.festivalUntil = S.elapsed + 18 * HOUR;
    if (reason) log(`${S.townName || 'The camp'} celebrates ${reason} with dancing round the fire.`, 'big');
  }
  function assignHomes() {
    const homes = S.buildings.filter((b) => b.done && !b.ruin && (BUILD[b.type].cap || 0) > 0);
    for (const b of S.buildings) b.occupants = [];
    for (const v of S.villagers) v.home = null;
    const free = (b) => BUILD[b.type].cap - b.occupants.length;
    const order = S.villagers.slice().sort((a, b) => (b.partner ? 1 : 0) - (a.partner ? 1 : 0));
    for (const v of order) {
      if (v.home) continue;
      const group = [v];
      const p = v.partner && vById(v.partner);
      if (p && !p.home) group.push(p);
      for (const id of v.children) { const c = vById(id); if (c && !c.home && age(c) < 16 && group.indexOf(c) < 0) group.push(c); }
      let h = homes.find((b) => free(b) >= group.length);
      if (!h) { h = homes.find((b) => free(b) >= 1); group.length = 1; }
      if (!h) continue;
      for (const m of group) { if (free(h) < 1) break; m.home = h.id; h.occupants.push(m.id); }
    }
  }
  function findSpot(w, startDist) {
    const c = camp();
    const base = c ? c.x : S.world.centerX;
    const W = S.world;
    // Layout style: compact (tight, both sides), spread (roomy), lopsided (mostly one side), strung (a long line out one way)
    const L = S.culture || { layout: 'compact', side: 1 };
    const gap = L.layout === 'spread' ? 26 : L.layout === 'strung' ? 14 : 10;
    for (let k = 0; k < 260; k++) {
      let side = k % 2 ? 1 : -1;
      if (L.layout === 'lopsided') side = k % 4 === 3 ? -L.side : L.side;
      if (L.layout === 'strung') side = k % 6 === 5 ? -L.side : L.side;
      const x = Math.round(base + side * ((startDist || 80) + Math.floor(k / (L.layout === 'compact' || L.layout === 'spread' ? 2 : 1.2)) * 10));
      if (x - w / 2 < W.landMin + 10 || x + w / 2 > W.landMax - 10) continue;
      let ok = true;
      for (const b of S.buildings) {
        const bw = Math.max(b.w, BUILD[b.type].kind === 'home' ? 26 : b.type === 'shrine' ? 24 : 0, b.upgrading ? BUILD[b.upgrading].w : 0);
        if (!b.ruin && Math.abs(b.x - x) < (bw + w) / 2 + gap) { ok = false; break; }
      }
      if (ok && S.cult && Math.abs(S.cult.x - x) < w / 2 + 40) ok = false;
      for (let xx = Math.floor(x - w / 2) - 2; ok && xx <= x + w / 2 + 2; xx++) if (W.water[xx]) ok = false;
      if (!ok) continue;
      if (Math.abs(W.ground[Math.floor(x - w / 2)] - W.ground[Math.floor(x + w / 2)]) > 8) continue;
      if (Math.abs(x - W.creekX) < 140 && W.ground[x] > W.creekY - 10) continue; // flood-prone creek flats
      if (S.burialX != null && Math.abs(x - S.burialX) < w / 2 + 18) continue;
      return x;
    }
    return null;
  }
  function propSlot(w) {
    const c = camp();
    if (!c) return null;
    for (const off of PROP_SLOTS) {
      const x = c.x + off;
      if (S.props.some((p) => Math.abs(p.x - x) < (PROPS[p.type].w + w) / 2 + 1)) continue;
      if (S.buildings.some((b) => b !== c && !b.ruin && Math.abs(b.x - x) < b.w / 2 + w / 2 + 1)) continue;
      return x;
    }
    return null;
  }
  function nextProp() {
    const counts = {};
    for (const p of S.props) counts[p.type] = (counts[p.type] || 0) + 1;
    for (const v of S.villagers) if (v.task && v.task.type === 'craft' && v.task.prop) counts[v.task.prop] = (counts[v.task.prop] || 0) + 1;
    const seen = {};
    for (const type of E.PROP_ORDER) {
      seen[type] = (seen[type] || 0) + 1;
      const P = PROPS[type];
      if (P.tech && !S.techs[P.tech]) continue;
      if ((counts[type] || 0) < seen[type]) return type;
    }
    return null;
  }

  function planner() {
    const c = camp();
    const sites = S.buildings.filter(isSite).length;
    const pop = S.villagers.length;
    const maxSites = pop >= 60 ? 4 : pop >= 30 ? 3 : pop >= 10 ? 2 : 1;
    if (!c) {
      if (!S.plan || S.plan.type !== 'campfire') S.plan = { type: 'campfire', x: S.world.centerX };
    } else if (!S.plan && sites < maxSites) {
      const homes = S.buildings.filter((b) => b.done && !b.ruin && BUILD[b.type].kind === 'home' && !b.upgrading && !b.dismantle);
      const nextTier = (b) => Object.keys(BUILD).find((k) => BUILD[k].from === b.type && S.techs[BUILD[k].tech] && makeable(BUILD[k].cost));
      const upgradable = homes.filter(nextTier).sort((a, b) => BUILD[a.type].tier - BUILD[b.type].tier);
      const newType = bestHome();
      const count = (type) => S.buildings.filter((b) => b.type === type && !b.ruin).length;
      // Candidate projects in priority order; the first one that fits becomes the plan
      const cands = [];
      const homeSites = S.buildings.filter((b) => isSite(b) && BUILD[b.upgrading || b.type].kind === 'home').length;
      if (S.techs.shelter && capacity() < pop + (pop >= 2 ? 1 : 0) && (homeSites === 0 || (homeSites < 2 && capacity() < pop - 2))) {
        if (upgradable.length && (homes.length >= 3 || chance(0.5))) cands.push(() => ({ type: nextTier(upgradable[0]), up: upgradable[0].id }));
        cands.push(() => { const x = findSpot(BUILD[newType].w); return x != null ? { type: newType, x } : null; });
      }
      if (S.techs.masonry && c.type === 'campfire' && c.done) cands.push(() => ({ type: 'hearth', up: c.id }));
      if (S.techs.smelting && !count('smelter')) cands.push(() => { const x = findSpot(BUILD.smelter.w, 70); return x != null ? { type: 'smelter', x } : null; });
      if (S.techs.fishponds && !count('fishpond')) cands.push(() => {
        const W = S.world, side = W.creekX < c.x ? 1 : -1;
        const x = Math.round((side > 0 ? W.creekB : W.creekA) + side * 14);
        return S.buildings.some((b) => !b.ruin && Math.abs(b.x - x) < 24) ? null : { type: 'fishpond', x };
      });
      if (S.techs.farming && count('field') < Math.min(14, Math.ceil(pop / 5))) cands.push(() => { const x = findSpot(BUILD.field.w, 100); return x != null ? { type: 'field', x } : null; });
      if (upgradable.length) cands.push(() => {
        const type = nextTier(upgradable[0]);
        const cost = scaled(BUILD[type].cost, 0.75);
        return Object.keys(cost).every((k) => (S.stock[k] || 0) >= cost[k] * 1.4) ? { type, up: upgradable[0].id } : null;
      });
      if (S.techs.electricity && S.power && S.power.dem > S.power.sup * 0.95) cands.push(() => powerPlan());
      cands.push(() => civicPlan(c));
      for (const f of cands) {
        const p = f();
        if (p && makeable(BUILD[p.type].cost)) { p.since = S.elapsed; S.plan = p; break; }
      }
    }
    // Give up on a plan that has waited too long for materials
    if (S.plan && S.plan.since != null && S.elapsed - S.plan.since > 2.5 * DAY && !affordable(S.plan.up ? scaled(BUILD[S.plan.type].cost, 0.75) : BUILD[S.plan.type].cost)) S.plan = null;
    if (S.plan && sites < maxSites) {
      const cost = S.plan.up ? scaled(BUILD[S.plan.type].cost, 0.75) : BUILD[S.plan.type].cost;
      if (affordable(cost)) {
        pay(cost);
        if (S.plan.up) {
          const b = bById(S.plan.up);
          if (b && !b.ruin) {
            b.upgrading = S.plan.type;
            b.progress = 0;
            log(`Work begins turning the ${BUILD[b.type].label.toLowerCase()} into ${an(BUILD[S.plan.type].label.toLowerCase())}.`);
          }
        } else {
          const b = addBuilding(S.plan.type, S.plan.x);
          if (S.plan.w) b.w = S.plan.w;
          log(`Work begins on ${an(BUILD[b.type].label.toLowerCase())}.`);
        }
        S.plan = null;
      }
    }
    if (!S.propPlan && c && c.done) S.propPlan = nextProp();
  }

  function updateBuildings(env, dt) {
    for (let i = S.buildings.length - 1; i >= 0; i--) {
      const b = S.buildings[i];
      if (b.ruin) { if (S.elapsed > b.ruinAt + 8 * DAY) S.buildings.splice(i, 1); continue; }
      const kind = BUILD[b.type].kind;
      if (kind === 'fire' && b.done && b.fuel > 0) {
        const burn = (b.type === 'hearth' ? 4 : 6) * (env.precip === 'rain' ? 1.5 : 1) * (S.weather.type === 'storm' ? 2 : 1);
        b.fuel = Math.max(0, b.fuel - burn * dt / HOUR);
        if (b.fuel <= 0) b.outAt = S.elapsed;
      }
      if (b.fire > 0) {
        b.fire = Math.min(3, b.fire + 0.0015 * dt);
        if (env.precip) b.fire = Math.max(0, b.fire - 0.0012 * dt);
        b.hp -= b.fire * dt * 0.25;
        b.burnt = Math.min(1, (b.burnt || 0) + b.fire * dt * 0.002);
        b.spreadT = (b.spreadT || 0) + dt;
        if (b.spreadT > 60) {
          b.spreadT = 0;
          for (const o of S.buildings) {
            if (o === b || o.ruin || BUILD[o.type].kind === 'fire' || o.fire > 0) continue;
            if (Math.abs(o.x - b.x) < (o.w + b.w) / 2 + 12 && chance(0.045 * b.fire * (env.precip ? 0.4 : 1))) {
              o.fire = 0.3;
              log(`The flames spread to a ${BUILD[o.type].label.toLowerCase()}!`, 'bad');
            }
          }
          // Sparks catch nearby trees and bushes too
          for (const n of S.world.nodes) {
            if ((n.type === 'tree' || n.type === 'bush') && !n.burnt && !(n.fire > 0) && Math.abs(n.x - b.x) < b.w / 2 + 10 && chance(0.08 * b.fire * (env.precip ? 0.3 : 1))) igniteTree(n, 600 + rnd() * 900);
          }
        }
        if (b.hp <= 0) {
          for (const v of S.villagers.slice()) {
            const tt = v.task;
            if ((v.home === b.id || tt && tt.in === b.id) && tt && (tt.type === 'sleep' || tt.type === 'rest') && tt.phase === 1 && Math.abs(b.x - v.x) <= b.w / 2 + 2) { fireDeathLesson(v); die(v, 'the fire'); }
          }
          destroy(b, 'burned to the ground');
          continue;
        }
      }
      if (S.flood && b.done) {
        const d = floodDepth(b.x);
        if (kind === 'fire') { if (d > 0 && b.fuel > 0) { b.fuel = 0; b.outAt = S.elapsed; if (!S.flood.doused) { S.flood.doused = true; log('The flood douses the fire.', 'bad'); } } continue; }
        if (d > 1 && kind !== 'pond') {
          b.hp -= d * dt * 0.002 * (kind === 'bridge' || kind === 'dock' ? 0.4 : 1);
          if (b.hp <= 0) destroy(b, 'was washed away by the flood');
        }
      }
    }
  }

  // ---------- Wildlife ----------
  function spawnAnimals(kind, n, nearX) {
    const W = S.world, D = ANIMALS[kind];
    const c = stockX();
    let x;
    if (D.beach) x = W.landMax - 4 - rnd() * 50;
    else if (nearX != null) x = nearX;
    else {
      for (let k = 0; k < 10; k++) {
        x = W.landMin + 10 + rnd() * (W.landMax - W.landMin - 20);
        if (Math.abs(x - c) > 160 && !W.water[Math.round(x)]) break;
      }
    }
    for (let i = 0; i < n; i++) {
      const ax = clampLand(x + (i - n / 2) * 6);
      S.animals.push({ id: S.nextId++, kind, x: ax, home: ax, tx: ax, t: rnd() * 5, flee: 0, graze: true, dir: chance(0.5) ? 1 : -1, walk: false, hunter: null, hp: D.hp });
    }
  }
  function bearStep(a, D, dt, i) {
    const W = S.world;
    a.walk = false;
    if (a.hurtT > 0) a.hurtT = Math.max(0, a.hurtT - dt);
    a.swipe = (a.swipe || 0) - dt;
    if (a.fleeing || S.elapsed > (a.leaveAt || 0)) {
      const ex = a.x < W.W / 2 ? W.landMin - 20 : W.landMax + 20;
      a.dir = Math.sign(ex - a.x); a.x += a.dir * D.speed * 1.1 * dt; a.walk = true;
      if (a.x < W.landMin + 2 || a.x > W.landMax - 2) S.animals.splice(i, 1);
      return;
    }
    // Anyone who comes too close gets charged; anyone who hurt it gets chased a short way.
    // After a mauling it has made its point and lumbers off.
    let tg = null, bd = a.angry > S.elapsed ? 60 : 18;
    if (a.calm > S.elapsed) bd = 0;
    for (const v of S.villagers) { if (v.under || v.boat) continue; const d = Math.abs(v.x - a.x); if (d < bd) { bd = d; tg = v; } }
    if (tg) {
      a.dir = Math.sign(tg.x - a.x) || a.dir;
      if (bd > 4) { a.x += a.dir * D.speed * 1.1 * dt; a.walk = true; }
      else if (a.swipe <= 0) {
        a.swipe = 3; a.rear = S.elapsed;
        hurt(tg, 8 + rnd() * 8, 'a bear');
        if (tg.alive && !(tg.task && tg.task.type === 'fight')) setTask(tg, { type: 'flee', from: -1, x: safePlace(tg, a.x) });
        S.alarm = { x: a.x, until: S.elapsed + 300 };
        a.mauls = (a.mauls || 0) + 1;
        if (a.mauls >= 2 || !tg.alive) { a.angry = 0; a.calm = S.elapsed + 2 * HOUR; a.tx = clampLand(a.x + (a.x < stockX() ? -150 : 150)); a.home = a.tx; a.mauls = 0; }
      }
      return;
    }
    // Wolves that get in its way get swatted
    for (const w of S.wolves) if (Math.abs(w.x - a.x) < 6 && a.swipe <= 0) { a.swipe = 2.5; a.rear = S.elapsed; w.hp -= D.fight; w.hurtT = 0.4; if (w.hp <= 0) killWolf(w, null); }
    a.t -= dt;
    if (a.t <= 0) { a.t = 8 + rnd() * 20; a.graze = chance(0.5); a.tx = clampLand(a.home + rnd() * 200 - 100); }
    if (a.graze) return;
    const dx = a.tx - a.x;
    if (Math.abs(dx) > 0.5) { a.dir = Math.sign(dx); a.x += a.dir * Math.min(Math.abs(dx), D.speed * 0.3 * dt); a.walk = true; }
  }
  function updateAnimals(env, dt) {
    const W = S.world;
    for (let i = S.animals.length - 1; i >= 0; i--) {
      const a = S.animals[i], D = ANIMALS[a.kind];
      if (a.hp == null) a.hp = D.hp;
      if (a.kind === 'bear') { bearStep(a, D, dt, i); continue; }
      a.walk = false;
      a.t -= dt;
      if (a.hurtT > 0) a.hurtT = Math.max(0, a.hurtT - dt);
      // Caught in a flood: animals that can't swim drown
      if (S.flood && !D.swims && floodDepth(a.x) > D.h * 0.8) {
        a.drown = (a.drown || 0) + dt;
        if (a.drown > 50) { killAnimal(a, 'drowning'); continue; }
        if (!a.flee) { a.flee = a.x < W.creekX ? -1 : 1; a.t = 20; }
      } else a.drown = 0;
      let nearD = 1e9, nv = null;
      if ((S._n + a.id) % 3 === 0 || a.hunter) for (const v of S.villagers) { const d = Math.abs(v.x - a.x); if (d < nearD) { nearD = d; nv = v; } }
      const stalked = nv && nv.task && nv.task.type === 'hunt' && nv.task.target === a.id && nv.task.phase === 2;
      const scare = D.scare * (stalked ? 0.35 : 1);
      if (scare && nearD < scare && !a.flee) { a.flee = Math.sign(a.x - nv.x) || 1; a.t = 4 + rnd() * 4; }
      // Wolves: most animals bolt, boars and stags turn and fight when cornered
      if (S.wolves.length && (S._n + a.id) % 2 === 0) {
        let wd = 1e9, wn = null;
        for (const w of S.wolves) { const d = Math.abs(w.x - a.x); if (d < wd) { wd = d; wn = w; } }
        const fighter = D.fight && (!D.stag || a.id % 2);
        if (wn && fighter && wd < 10) { a.stand = S.elapsed + 4; a.dir = Math.sign(wn.x - a.x) || a.dir; }
        else if (wn && wd < Math.max(40, D.scare * 1.6) && (!a.flee || a.t < 1)) { a.flee = Math.sign(a.x - wn.x) || 1; a.t = 5 + rnd() * 4; a.chased = true; }
      }
      if (a.stand > S.elapsed) {
        a.swipe = (a.swipe || 0) - dt;
        const w = S.wolves.find((q) => Math.abs(q.x - a.x) < 7);
        if (w && a.swipe <= 0) { a.swipe = 2; a.butt = S.elapsed; w.hp -= D.fight * (0.6 + rnd() * 0.6); w.hurtT = 0.4; if (w.hp <= 0) { killWolf(w, null); log(`A ${D.label.toLowerCase()} turned on the wolves and killed one!`); } }
        continue;
      }
      // Herds on the move cross the whole land, then leave
      if (a.migrate != null && !a.flee) {
        a.tx = a.migrate; a.graze = false;
        if (Math.abs(a.x - a.migrate) < 6) { S.animals.splice(i, 1); continue; }
      }
      let target = a.tx, m = a.migrate != null ? 0.55 : 0.35;
      if (a.flee && a.t > 0) { target = a.x + a.flee * 40; m = a.chased ? 1.15 : 1; }
      else {
        if (a.flee) { a.flee = 0; a.chased = false; a.home = a.x; }
        if (a.t <= 0 && a.migrate == null) {
          a.t = 4 + rnd() * 10;
          a.graze = chance(0.5);
          a.tx = D.beach ? W.landMax - 4 - rnd() * 50 : clampLand(a.home + rnd() * 120 - 60);
        }
        if (a.graze && a.migrate == null) continue;
      }
      const dx = target - a.x;
      const step = D.speed * m * dt * (a.kind === 'rabbit' && (Math.floor(S.elapsed * 2 + a.id) % 2) ? 0.3 : 1);
      if (Math.abs(dx) > 0.5) {
        a.dir = Math.sign(dx);
        const nx = a.x + a.dir * Math.min(step, Math.abs(dx));
        if (!W.water[Math.round(nx)] || D.beach) { a.x = nx; a.walk = true; }
        else { a.flee = -a.flee; a.tx = a.x - a.dir * 20; }
      }
      if (a.x < W.landMin || a.x > W.landMax) { S.animals.splice(i, 1); continue; }
    }
  }

  // ---------- Wolf packs ----------
  // A tiny band is left alone more: fire no longer keeps wolves off, so give a new camp a chance to grow
  const wolfEase = () => { const n = S.villagers.length; return (S.elapsed < 3 * DAY ? 0.25 : 1) * (n < 6 ? 0.35 : n < 10 ? 0.65 : 1); };
  function spawnPack(force) {
    const W = S.world;
    const left = chance(0.5);
    const n = ri(3, 5) + (dif('wolves') > 1.2 ? ri(0, 2) : 0);
    const x = left ? W.landMin + 4 : W.landMax - 4;
    const pack = { id: S.nextId++, x, state: 'roam', t: 0, target: null, n0: n, hurt: 0, side: left ? -1 : 1, leaveAt: S.elapsed + (force ? 4 * HOUR : 0), howl: S.elapsed,
      hunger: 50 + rnd() * 40, goal: null, prey: null };
    S.packs.push(pack);
    for (let i = 0; i < n; i++) {
      S.wolves.push({ id: S.nextId++, pack: pack.id, off: (i - (n - 1) / 2) * 11 + rnd() * 4, ph: rnd() * 6, x: x + (i - n / 2) * 5, vx: 0, hp: 30, dir: left ? 1 : -1, bite: 0, hurtT: 0, howlT: 0 });
    }
    logMinor(`A pack of ${n} wolves howls in the darkness${S.townName ? ' outside ' + S.townName : ''}...`, 'bad');
  }
  function killWolf(w, v) {
    S.wolves.splice(S.wolves.indexOf(w), 1);
    S.corpses.push({ id: S.nextId++, kind: 'animal', akind: 'wolf', x: w.x, died: S.elapsed, dir: w.dir, eaten: 0, claim: null, found: true });
    if (!v) return;
    S.stats.wolvesKilled++;
    v.kills++;
    logMinor(`${v.name} slew a wolf!`, 'good');
    const p = byId(S.packs, w.pack);
    if (p && chance(0.5)) { p.state = 'flee'; }
  }
  function updatePacks(env, dt) {
    const steps = Math.max(1, Math.ceil(dt / 0.25));
    const h = dt / steps;
    for (let s = 0; s < steps; s++) packStep(env, h);
  }
  // Wolf packs hunt. They roam the land looking for prey (deer, rabbits, boar, livestock in pens and,
  // at night, anyone caught alone outside the firelight), stalk it, chase it down, then feed and rest.
  // Fire and walls keep them back; by day they slink off.
  function packStep(env, dt) {
    const f = litFire();
    const W = S.world;
    const ws = S.buildings.filter((b) => BUILD[b.type].kind === 'wall' && b.done && !b.ruin).map((b) => b.x).sort((a, b) => a - b);
    const walls = ws.length >= 2 ? [ws[0] + 3, ws[ws.length - 1] - 3] : null;
    const inWalls = (x) => walls && x > walls[0] && x < walls[1];
    for (let pi = S.packs.length - 1; pi >= 0; pi--) {
      const p = S.packs[pi];
      const members = S.wolves.filter((w) => w.pack === p.id);
      if (!members.length) { S.packs.splice(pi, 1); continue; }
      p.t += dt;
      if (p.hunger == null) p.hunger = 70;
      p.hunger = Math.min(100, p.hunger + dt / HOUR * 5);
      const winter = env.seasonIdx === 3;
      if (p.state !== 'flee' && p.state !== 'feed' && ((env.light > 0.3 && !(winter && p.hunger > 60)) || members.length <= p.n0 / 2 || p.hurt >= 6)) {
        p.state = 'flee';
        log(members.length <= p.n0 / 2 || p.hurt >= 6 ? 'The beaten wolves limp back into the wild.' : 'The wolves slink back into the wild.');
      }
      const tower = getB('tower');
      if (tower && !p.spotted && p.state !== 'flee' && Math.abs(p.x - tower.x) < 220) {
        p.spotted = true;
        const g = S.villagers.find((v) => v.id === S.watchId);
        log(`${g ? g.name : 'The lookout'} spots wolves from the watchtower and raises the alarm!`, 'bad');
        S.alarm = { x: p.x, until: S.elapsed + 900 };
      }
      // Prey: the best meal within reach
      const preyOf = () => {
        let best = null, bs = 0;
        for (const a of S.animals) {
          if (a.kind === 'bear' || a.kind === 'turtle') continue;
          const d = Math.abs(a.x - p.x);
          if (d > 300 || inWalls(a.x)) continue;
          const D = ANIMALS[a.kind];
          const sc = (D.food + 2) / (d + 40) * (D.fight && (!D.stag || a.id % 2) ? 0.5 : 1);
          if (sc > bs) { bs = sc; best = { k: 'a', id: a.id }; }
        }
        // Hungry wolves go for people, by night or, when starving, even by day
        if (env.isNight || p.hunger > 70) {
          for (const v of S.villagers) {
            if (inWalls(v.x) || v.boat || v.under) continue;
            if (tierOf(sleepsIn(v)) >= 2) continue;
            const d = Math.abs(v.x - p.x);
            if (d > 180) continue;
            const alone = !S.villagers.some((o) => o !== v && Math.abs(o.x - v.x) < 25);
            // A crowd is harder work than someone on their own
            const sc = (alone ? 6 : 2.5) / (d + 40) * (p.hunger / 70) * (age(v) < 12 ? 1.5 : 1) * dif('wolves');
            if (sc > bs) { bs = sc; best = { k: 'v', id: v.id }; }
          }
          for (const b of S.buildings) {
            if (b.type !== 'pen' || !isOn(b) || !(b.stock > 0) || inWalls(b.x)) continue;
            const d = Math.abs(b.x - p.x);
            if (d > 260 || S.villagers.some((v) => Math.abs(v.x - b.x) < 40 && !(v.task && v.task.type === 'sleep'))) continue;
            const sc = 7 / (d + 40);
            if (sc > bs) { bs = sc; best = { k: 'p', id: b.id }; }
          }
        }
        return best;
      };
      const preyX = (q) => { if (!q) return null; const e = q.k === 'a' ? aById(q.id) : q.k === 'v' ? vById(q.id) : bById(q.id); return e ? e.x : null; };
      let speed = 13, goal = p.x;
      if (p.state === 'roam' || p.state === 'circle') {
        if (p.goal == null || Math.abs(p.x - p.goal) < 10) {
          // Wander the land, drifting towards the smell of the town now and then
          const c = f ? f.x : stockX();
          p.goal = chance(0.35) ? clampLand(c + (chance(0.5) ? -1 : 1) * (90 + rnd() * 120)) : clampLand(W.landMin + 20 + rnd() * (W.landMax - W.landMin - 40));
          // Never aim for somewhere behind the palisade: sniff along the outside of it instead
          if (walls && p.goal > walls[0] - 20 && p.goal < walls[1] + 20) p.goal = p.x < (walls[0] + walls[1]) / 2 ? walls[0] - 30 - rnd() * 80 : walls[1] + 30 + rnd() * 80;
        }
        // Pressed up against a wall for a while? Give up and go elsewhere
        if (walls && (Math.abs(p.x - walls[0]) < 4 || Math.abs(p.x - walls[1]) < 4)) { p.wallT = (p.wallT || 0) + dt; if (p.wallT > 30) { p.wallT = 0; p.goal = clampLand(p.x + (p.x < walls[0] + 5 ? -1 : 1) * (150 + rnd() * 200)); } }
        else p.wallT = 0;
        goal = p.goal;
        p.scan = (p.scan || 0) - dt;
        if (p.scan <= 0 && p.hunger > 30) {
          p.scan = 2;
          const q = preyOf();
          if (q) { p.prey = q; p.state = 'stalk'; p.t = 0; }
        }
        if (S.elapsed - p.howl > 2 * HOUR && chance(dt / 900)) { p.howl = S.elapsed; for (const w of members) w.howlT = 3; }
      } else if (p.state === 'stalk' || p.state === 'chase') {
        const px2 = preyX(p.prey);
        if (px2 == null || inWalls(px2) || p.t > (p.state === 'stalk' ? 120 : 45) || Math.abs(px2 - p.x) > 320) {
          p.state = 'roam'; p.prey = null; p.goal = null; p.hunger = Math.min(100, p.hunger + 5);
        } else {
          goal = px2;
          if (p.state === 'stalk') { speed = 8; if (Math.abs(px2 - p.x) < 45) { p.state = 'chase'; p.t = 0; if (p.prey.k === 'v') S.alarm = { x: px2, until: S.elapsed + 90 }; } }
          else speed = p.prey.k === 'v' ? 26 : 32;
          if (p.prey.k === 'p' && Math.abs(px2 - p.x) < 6) {
            const b = bById(p.prey.id);
            const kind = b.kinds ? pick(b.kinds) : 'sheep';
            b.stock = Math.max(0, b.stock - 1);
            S.corpses.push({ id: S.nextId++, kind: 'animal', akind: kind, x: b.x + (rnd() - 0.5) * b.w * 0.6, died: S.elapsed, dir: 1, eaten: 0, claim: null, found: true });
            log(`Wolves broke into the animal pen and killed a ${kind}!`, 'bad');
            S.alarm = { x: b.x, until: S.elapsed + 300 };
            p.state = 'feed'; p.carcass = S.corpses[S.corpses.length - 1].id; p.t = 0;
          }
        }
      } else if (p.state === 'feed') {
        const c = byId(S.corpses, p.carcass);
        // People with weapons or torches drive them off a kill
        const threat = S.villagers.some((v) => c && Math.abs(v.x - c.x) < 30 && (gearOf(v, 'weapon') || v.task && v.task.type === 'fight'));
        if (!c || inWalls(c.x) || (c.eaten || 0) >= 0.95 || p.t > 1.5 * HOUR || threat || (env.light > 0.5 && p.t > 1200)) {
          p.state = p.hunger < 30 ? (env.light > 0.3 ? 'flee' : 'rest') : 'roam'; p.t = 0; p.goal = null; p.carcass = null;
        } else {
          goal = c.x;
          speed = 10;
          if (Math.abs(c.x - p.x) < 10) { c.eaten = Math.min(1, (c.eaten || 0) + dt / HOUR * 0.5 * members.length / 4); p.hunger = Math.max(0, p.hunger - dt / HOUR * 45); }
        }
      } else if (p.state === 'rest') {
        if (p.t > HOUR + (p.id % 3) * 1200 || env.light > 0.3) { p.state = env.light > 0.3 ? 'flee' : 'roam'; p.t = 0; }
      } else {
        goal = p.x < W.W / 2 ? -40 : W.W + 40;
        speed = 30;
      }
      // Prowling wolves wake anyone asleep out in the open: they hurry indoors, or to the fire if they have no house
      if (p.state !== 'flee' && p.state !== 'rest') {
        const howling = members.some((w) => w.howlT > 0);
        for (const v of S.villagers) {
          const t = v.task;
          if (!t || (t.type !== 'sleep' && t.type !== 'nap') || t.phase < 1 || tierOf(sleepsIn(v)) >= 2) continue;
          const d = Math.abs(v.x - p.x);
          if (d > (howling ? 260 : 130)) continue;
          endTask(v);
          v.think = 0;
          say(v, '!', 5);
          v.wolfWoke = S.elapsed;
          const bunk = bunkFor(v);
          if (bunk || tierOf(bById(v.home)) >= 2) setTask(v, { type: 'sleep', wolf: true });
          else if (f) setTask(v, { type: 'flee', from: -1, x: safePlace(v, p.x) });
          else setTask(v, { type: 'flee', from: -1, x: v.x + (v.x < p.x ? -90 : 90) });
          if (!S._wolfWake || S.elapsed - S._wolfWake > HOUR) { S._wolfWake = S.elapsed; logMinor(`Wolves prowling close by wake ${v.name}, who hurries ${bunk || tierOf(bById(v.home)) >= 2 ? 'indoors' : 'to the others'}.`, 'bad'); }
        }
      }
      const dg = goal - p.x;
      p.x += Math.sign(dg) * Math.min(Math.abs(dg), speed * dt);
      if (walls && p.x > walls[0] && p.x < walls[1] && p.state !== 'flee') p.x = Math.abs(p.x - walls[0]) < Math.abs(p.x - walls[1]) ? walls[0] - 2 : walls[1] + 2;
      if (p.state === 'flee' && (p.x < -30 || p.x > W.W + 30)) {
        S.wolves = S.wolves.filter((w) => w.pack !== p.id);
        S.packs.splice(pi, 1);
        continue;
      }
      // Each wolf
      const chasing = p.state === 'chase';
      const px3 = chasing ? preyX(p.prey) : null;
      const order = chasing && px3 != null ? members.slice().sort((a, b) => Math.abs(a.x - px3) - Math.abs(b.x - px3)) : members;
      for (const w of members) {
        w.bite -= dt;
        if (w.hurtT > 0) w.hurtT = Math.max(0, w.hurtT - dt);
        if (w.howlT > 0) w.howlT = Math.max(0, w.howlT - dt);
        let desired = p.x + w.off * (chasing ? 0.4 : 1) + Math.sin(S.elapsed / 2.5 + w.ph) * 4;
        let maxV = p.state === 'flee' ? 34 : chasing ? 36 : p.state === 'stalk' ? 9 : 15;
        const biter = chasing && px3 != null && order.indexOf(w) < 3;
        if (biter && Math.abs(w.x - px3) < 40) desired = px3 + (w.x < px3 ? -2 : 2);
        w.act = p.state === 'stalk' ? 'stalk' : null;
        if (p.state === 'feed') {
          const c = byId(S.corpses, p.carcass);
          if (c) { desired = c.x + w.off * 0.35; if (Math.abs(w.x - desired) < 3) w.act = (Math.floor(S.elapsed / 7 + w.ph) % 3) ? 'eat' : 'sit'; }
          maxV = 10;
        } else if (p.state === 'rest') {
          desired = p.x + w.off * 0.6; w.act = 'lie'; maxV = 6;
        } else if (p.state === 'roam' && Math.abs(p.x - p.goal) < 14) {
          // A pause on the trail: sniff about, sit, howl
          w.actT = (w.actT || 0) - dt;
          if (w.actT <= 0) {
            w.act2 = roulette([['sniff', 2], ['sit', 1.5], ['pace', 2], ['howl', S.elapsed - (w.lastHowl || -1e9) > 900 ? 0.4 : 0]]);
            w.actT = 3 + rnd() * 8;
            if (w.act2 === 'howl') { w.howlT = 3 + rnd() * 2; w.lastHowl = S.elapsed; w.act2 = 'sit'; }
          }
          w.act = w.act2;
        }
        let acc = (desired - w.x) * 3 - w.vx * 2.2;
        w.vx = E.clamp(w.vx + acc * dt, -maxV, maxV);
        w.x += w.vx * dt;
        if (walls && w.x > walls[0] && w.x < walls[1]) { w.x = Math.abs(w.x - walls[0]) < Math.abs(w.x - walls[1]) ? walls[0] : walls[1]; w.vx = 0; }
        if (Math.abs(w.vx) > 1.5) w.dir = Math.sign(w.vx);
        if (!biter || Math.abs(px3 - w.x) > 4 || w.bite > 0) continue;
        // Bite
        w.bite = 1.6;
        w.lunge = S.elapsed;
        if (p.prey.k === 'a') {
          const a = aById(p.prey.id);
          if (!a) continue;
          a.hp -= 5 + rnd() * 5; a.hurtT = 0.3;
          if (a.hp <= 0) {
            killAnimal(a, 'wolves');
            p.state = 'feed'; p.carcass = S.corpses[S.corpses.length - 1].id; p.t = 0; p.prey = null;
            if (Math.abs(a.x - stockX()) < 500 && (a.kind === 'deer' || a.kind === 'boar')) logMinor(`The wolves bring down a ${ANIMALS[a.kind].label.toLowerCase()} near ${S.townName || 'the camp'}.`, 'bad');
            break;
          }
        } else if (p.prey.k === 'v') {
          const tgt = vById(p.prey.id);
          if (!tgt || !tgt.alive) continue;
          tgt.health -= 5 + rnd() * 4;
          const f2 = litFire();
          if (!tgt.task || (tgt.task.type !== 'fight' && tgt.task.type !== 'flee')) setTask(tgt, { type: 'flee', from: w.id, x: f2 ? f2.x : tgt.x + (tgt.x < w.x ? -90 : 90) });
          tgt.hurtT = 0.4;
          say(tgt, '!', 3);
          S.alarm = { x: tgt.x, until: S.elapsed + 90 };
          if (tgt.health <= 0) { die(tgt, 'wolves'); p.state = 'flee'; break; }
        }
      }
    }
  }

  // ---------- Weather, floods ----------
  function nextWeather(env) {
    const B = biome();
    const si = env.seasonIdx;
    let wet = B.wet * (si === 2 ? 1.3 : si === 3 ? 1.2 : si === 1 ? 0.8 : 1);
    // Dry spells feed themselves: the longer it has gone without rain in the warm months, the less likely rain gets
    if (si <= 2) wet *= Math.max(0.25, 1 - (S.heat || 0) * 0.07);
    if (S.world.biome === 'coastal' && si === 1) wet *= 1.8;
    const r = rnd();
    let type;
    if (r < wet * 0.18) type = 'storm';
    else if (r < wet) type = 'rain';
    else if (r < wet + 0.25) type = 'cloudy';
    else type = 'clear';
    if ((S.drought || (S.disaster && S.disaster.type === 'wildfire' && S.elapsed - S.disaster.start < 12 * HOUR)) && (type === 'rain' || type === 'storm')) type = 'cloudy';
    if (S.crisis && S.crisis.type === 'longwinter' && type === 'clear' && chance(0.5)) type = 'rain';
    if (S.disaster && (S.disaster.type === 'cyclone' || S.disaster.type === 'sandstorm')) return;
    // After a long hot dry spell, storms can come without rain: just thunder and lightning
    if (type === 'cloudy' && (S.heat || 0) >= 4 && si <= 2 && chance(0.25)) type = 'storm';
    S.weather = { type, until: S.elapsed + (2 + rnd() * 8) * HOUR, forceSnow: false };
    // The wind usually keeps its direction; storms blow hard
    const wd = S.wind && chance(0.7) ? S.wind.dir : chance(0.5) ? 1 : -1;
    S.wind = { dir: wd, str: type === 'storm' ? 1.1 + rnd() * 0.6 : type === 'rain' ? 0.5 + rnd() * 0.4 : type === 'cloudy' ? 0.3 + rnd() * 0.5 : 0.1 + rnd() * 0.5 };
    if (type === 'storm' && (S.heat || 0) >= 4 && si <= 2 && chance(0.6)) { S.weather.dry = true; log('Dry thunder rumbles over the parched land. Not a drop of rain.', 'bad'); }
    else if (type === 'storm' && si <= 2 && env.temp > 6 && chance(0.18)) { S.weather.hail = true; S.weather.until = S.elapsed + (1 + rnd()) * HOUR; log('Hail hammers down! Everyone runs for cover.', 'bad'); }
    else if (type === 'storm') logMinor('A storm rolls in.');
  }
  function hailHour() {
    for (const b of S.buildings) {
      if (b.type === 'field' && b.crop && b.crop.stage > 0 && b.crop.stage < 3 && chance(0.35)) { b.crop.g = Math.max(0, b.crop.g - 0.3); }
      else if (b.done && !b.ruin && BUILD[b.type].kind === 'home' && tierOf(b) <= 1) b.hp -= b.maxHp * 0.03;
    }
    for (const v of S.villagers) if (!(v.task && (v.task.type === 'shelter' || v.task.type === 'sleep')) && chance(0.3)) hurt(v, 3 + rnd() * 4, 'their injuries');
    for (const n of S.world.nodes) if (n.fruit && n.fr > 0 && chance(0.5)) n.fr--;
  }
  // ---------- Lightning and burning trees ----------
  function bHeight(b) {
    const d = BUILD[b.type];
    if (d.kind === 'tower' || b.type === 'clocktower' || b.type === 'radiotower' || b.type === 'lighthouse') return 60;
    return d.kind === 'home' ? 14 + (d.tier || 1) * 7 : 28;
  }
  function lightning(xForce) {
    const W = S.world, [lo, hi] = townSpan();
    let x = xForce != null ? xForce : chance(0.4) ? lo - 250 + rnd() * (hi - lo + 500) : W.landMin + rnd() * (W.landMax - W.landMin);
    x = clampLand(x);
    let hit = null, best = 0;
    for (const b of S.buildings) {
      if (b.ruin || !b.done || BUILD[b.type].kind === 'field' || BUILD[b.type].kind === 'fire' || Math.abs(b.x - x) > b.w / 2 + 10) continue;
      const h = bHeight(b);
      if (h > best) { best = h; hit = { b, x: b.x, h }; }
    }
    for (const n of W.nodes) {
      if (n.type !== 'tree' || n.grow < 1 || n.felled || n.burnt || n.fire > 0 || Math.abs(n.x - x) > 12) continue;
      if (34 > best) { best = 34; hit = { n, x: n.x, h: 34 }; }
    }
    if (!hit && chance(0.25)) for (const v of S.villagers) if (Math.abs(v.x - x) < 6 && !v.under && !(v.task && ['sleep', 'rest', 'shelter', 'work', 'study', 'outing', 'school', 'teach'].indexOf(v.task.type) >= 0 && v.task.phase >= 1)) { hit = { v, x: v.x, h: 12 }; break; }
    if (!hit) for (const a of S.animals) if (Math.abs(a.x - x) < 8) { hit = { a, x: a.x, h: 6 }; break; }
    const tx = hit ? hit.x : x;
    fxEvent({ type: 'bolt', x: tx, h: hit ? hit.h : 0 });
    const wet = !!S._env && !!S._env.precip;
    const near = Math.abs(tx - stockX()) < 600;
    if (hit && hit.b) {
      const b = hit.b;
      logMinor(`Lightning strikes the ${BUILD[b.type].label.toLowerCase()}!`, 'bad');
      if (!damage(b, 0.08 + rnd() * 0.17, 'was destroyed by lightning') && chance(wet ? 0.45 : 0.85)) b.fire = Math.max(b.fire || 0, 0.6);
    } else if (hit && hit.n) {
      igniteTree(hit.n, wet ? 500 : 1800);
      if (near && S.elapsed - (S._boltLog || -1e9) > HOUR) { S._boltLog = S.elapsed; logMinor(`Lightning sets a tree ablaze near ${S.townName || 'the camp'}!`, 'bad'); }
    } else if (hit && hit.v) {
      const v = hit.v;
      hurt(v, 30 + rnd() * 50, 'lightning');
      if (v.alive) log(`${v.name} was struck by lightning and somehow survived!`, 'bad');
    } else if (hit && hit.a) {
      killAnimal(hit.a, 'lightning');
    }
    if (!W.scorch) W.scorch = new Array(W.W).fill(0);
    for (let k = -2; k <= 2; k++) { const q = E.clamp(Math.round(tx) + k, 0, W.W - 1); W.scorch[q] = Math.max(W.scorch[q], 4); }
    W.ver++;
  }
  function igniteTree(n, dur) {
    if (!n || n.burnt || n.fire > 0) return;
    n.fire = dur;
    if (!S.burning) S.burning = [];
    S.burning.push(n.id);
  }
  function updateTreeFires(env, dt) {
    if (!S.burning || !S.burning.length) return;
    const dry = !env.precip ? (1 + Math.min(2, (S.heat || 0) * 0.15)) * (env.seasonIdx === 1 || env.seasonIdx === 2 ? 1.3 : 0.7) : 0.15;
    for (let i = S.burning.length - 1; i >= 0; i--) {
      const n = nById(S.burning[i]);
      if (!n || !(n.fire > 0)) { S.burning.splice(i, 1); if (n) { n.fire = 0; } continue; }
      n.fire -= dt * (env.precip ? 4 : 1);
      n.spT = (n.spT || 0) + dt;
      if (n.spT > 25) {
        n.spT = 0;
        for (const o of S.world.nodes) {
          // Sparks carry downwind: further and likelier that way, hardly at all upwind
          const wnd = S.wind || { dir: 1, str: 0.4 };
          const down = (o.x - n.x) * wnd.dir > 0;
          if (o === n || o.burnt || o.fire > 0 || o.type === 'rock' || Math.abs(o.x - n.x) > (down ? 11 + wnd.str * 8 : 8)) continue;
          if (o.type === 'tree' && o.grow < 0.3) continue;
          if (chance(0.12 * dry * (down ? 1 + wnd.str : 0.5 / (1 + wnd.str)))) igniteTree(o, o.type === 'bush' ? 400 : 1000 + rnd() * 1400);
        }
        for (const b of S.buildings) {
          if (b.ruin || b.fire > 0 || BUILD[b.type].kind === 'fire' || BUILD[b.type].kind === 'field' || Math.abs(b.x - n.x) > b.w / 2 + 6) continue;
          if (chance(0.2 * dry)) { b.fire = 0.5; log(`Flames from a burning tree catch the ${BUILD[b.type].label.toLowerCase()}!`, 'bad'); }
        }
        for (const v of S.villagers) if (Math.abs(v.x - n.x) < 10 && !(v.task && v.task.type === 'bucket')) scatter(v, n.x, 40);
        for (const a of S.animals) if (Math.abs(a.x - n.x) < 40 && a.kind !== 'turtle') { a.flee = Math.sign(a.x - n.x) || 1; a.t = 8; }
      }
      if (n.fire <= 0) {
        n.fire = 0; n.burnt = true; n.amt = 0; n.fr = 0; n.felled = null;
        if (n.type === 'tree') n.grow = 0;
        S.burning.splice(i, 1);
      }
    }
    // Enough trees alight in dry weather and it becomes a bushfire
    if (S.burning.length >= 8 && !env.precip && !S.disaster && NATURAL.wildfire.ok(env)) {
      const n = nById(S.burning[S.burning.length - 1]);
      if (n) startDisaster('wildfire', env, { x: n.x });
    }
  }
  function startFlood(big) {
    // Most floods spill over the creek flats; now and then (after the first fortnight) a great one reaches further
    if (big == null) big = S.elapsed > 14 * DAY && chance(0.12);
    const peak = big ? 15 + rnd() * 6 : 6 + rnd() * 6;
    S.flood = { id: S.nextId++, rise: 0, peak, phase: 'rise', t: 0, spanT: 0, a: null, b: null, y: S.world.creekY };
    S.lastFlood = S.elapsed;
    log(peak > 18 ? 'A wall of brown water roars down the creek. A great flood!' : 'The creek bursts its banks!', 'bad');
    S.alarm = { x: S.world.creekX, until: S.elapsed + HOUR };
  }
  function computeFloodSpan() {
    const W = S.world, F = S.flood;
    const y = W.creekY - F.rise;
    let a = W.creekX, b = W.creekX;
    while (a > Math.max(0, W.creekX - 450) && W.ground[a - 1] > y) a--;
    while (b < Math.min(W.W - 1, W.creekX + 450) && W.ground[b + 1] > y) b++;
    // If the water would spill out past the edge of the valley, it can't rise that high: it drains away instead
    if (W.ground[a - 1] > y || W.ground[b + 1] > y) {
      let lo = 0, hi = F.rise;
      for (let k = 0; k < 12; k++) {
        const mid = (lo + hi) / 2, yy = W.creekY - mid;
        let aa = W.creekX, bb = W.creekX;
        while (aa > Math.max(0, W.creekX - 450) && W.ground[aa - 1] > yy) aa--;
        while (bb < Math.min(W.W - 1, W.creekX + 450) && W.ground[bb + 1] > yy) bb++;
        if (W.ground[aa - 1] > yy || W.ground[bb + 1] > yy) hi = mid; else lo = mid;
      }
      F.rise = Math.min(F.rise, lo); F.peak = Math.min(F.peak, Math.max(lo, 1));
      const y2 = W.creekY - F.rise;
      a = W.creekX; b = W.creekX;
      while (a > 0 && W.ground[a - 1] > y2) a--;
      while (b < W.W - 1 && W.ground[b + 1] > y2) b++;
      F.a = a; F.b = b; F.y = y2;
      return;
    }
    F.a = a; F.b = b; F.y = y;
  }
  function floodDepth(x) {
    const F = S.flood;
    if (!F || F.a == null) return 0;
    x = Math.round(x);
    return x >= F.a && x <= F.b ? Math.max(0, S.world.ground[x] - F.y) : 0;
  }
  function updateFlood(dt) {
    const F = S.flood;
    if (!F) return;
    F.t += dt;
    if (F.phase === 'rise') {
      F.rise = Math.min(F.peak, F.rise + dt * F.peak / (2 * HOUR));
      if (F.rise >= F.peak) { F.phase = 'hold'; F.t = 0; }
    } else if (F.phase === 'hold') {
      if (F.t > 6 * HOUR) F.phase = 'fall';
    } else {
      F.rise -= dt * F.peak / (10 * HOUR);
      if (F.rise <= 0) { S.flood = null; log('The floodwaters recede.'); return; }
    }
    F.spanT -= dt;
    if (F.spanT <= 0) { F.spanT = 30; computeFloodSpan(); }
  }

  // ---------- Pace ----------
  // Every age costs roughly the same knowledge (the raw costs in data.js climb steeply), and KNOW_PACE speeds the
  // whole climb up, so a town can go from the Stone Age to the Future Age in roughly 60 to 100 days.
  const KNOW_PACE = 2.8;
  const ERA_COST = { stone: 1, bronze: 0.9, iron: 0.5, classical: 0.34, medieval: 0.24, industrial: 0.15, electric: 0.1, modern: 0.07, future: 0.055 };
  const techCost = (t) => Math.max(20, Math.round(t.cost * (ERA_COST[t.era] || 1) / KNOW_PACE));
  // Strain: the longer a town lasts, the more often trouble finds it (disasters, crises, raids, illness) and the
  // more it hurts. Nothing changes for the first 25 days; by day 60 it's over three times as bad, by day 90 five times.
  const strain = () => 1 + Math.max(0, dayNo() - 25) / 16;

  // ---------- Periodic ----------
  function learnTech() {
    for (const k in TECH) {
      if (S.techs[k]) continue;
      const t = TECH[k];
      if (!t.req.every((r) => S.techs[r])) continue;
      const eraIdx = E.ERAS.findIndex((e) => e.id === t.era);
      const gate = E.ERAS[eraIdx].gate === k;
      if (eraIdx > S.eraIdx && !gate) continue;
      if (S.knowledge >= techCost(t)) {
        S.knowledge -= techCost(t);
        S.techs[k] = true;
        log(`The people of ${S.townName || 'the camp'} discovered ${t.label.toLowerCase()}.`, 'big');
        if (gate) {
          S.eraIdx = eraIdx;
          log(`${S.townName || 'The people'} enters the ${E.ERAS[eraIdx].label}!`, 'big');
          festival(`the dawn of the ${E.ERAS[eraIdx].label}`);
        }
      }
      break;
    }
  }

  function hourly(env) {
    const W = S.world, B = biome();
    let trees = 0;
    for (const n of W.nodes) {
      if (n.type === 'tree') {
        trees++;
        if (n.grow < 1) { n.grow = Math.min(1, n.grow + 1 / 36); if (n.grow >= 1) { n.amt = n.max; n.burnt = false; } }
      } else if (n.type === 'rock' && n.amt < n.max && !n.meteorite && chance(0.012)) { n.amt++;
      } else if (n.type === 'bush' && env.seasonIdx !== 3 && n.amt < n.max && chance((env.seasonIdx === 1 ? 0.08 : 0.045) * (S.drought ? 0.15 : 1) * (S.blight ? 0.5 : 1))) { n.amt++; n.burnt = false; }
      // Fruit ripens from spring to autumn and is gone by winter
      if (n.fruit) {
        if (env.seasonIdx === 3 || n.grow < 1 || n.felled || n.burnt) n.fr = 0;
        else if ((n.fr || 0) < 6 && chance(env.seasonIdx === 1 ? 0.1 : env.seasonIdx === 2 ? 0.08 : 0.03) * (S.drought ? 0.3 : 1)) n.fr = (n.fr || 0) + 1;
      }
    }
    // Bodies: found by passers-by, and they start to smell
    let stench = 0;
    const sx0 = stockX();
    for (const c of S.corpses) {
      if (!c.found) {
        const f = S.villagers.find((v) => Math.abs(v.x - c.x) < 60);
        if (f) { c.found = true; if (c.kind === 'person') { log(`${f.name} found the body of ${c.name} ${c.surname}.`, 'bad'); say(f, 'tear', 8); } }
      }
      const cs = corpseStage(c);
      if (cs !== 'fresh' && !c.hauled && Math.abs(c.x - sx0) < 260) stench += cs === 'rotten' ? (c.kind === 'person' ? 1.5 : 1) : 0.3;
    }
    S._stench = stench;
    spreadIllness();
    hourlyIncident(env);
    industrialAccidents();
    if (S.weather.hail) hailHour();
    // Forest spreads by itself
    if (env.seasonIdx <= 1 && trees < (W.treeTarget || 999)) {
      const mature = W.nodes.filter((n) => n.type === 'tree' && n.grow >= 1);
      if (mature.length && chance(0.25)) {
        const m = pick(mature);
        const x = Math.round(clampLand(m.x + (chance(0.5) ? -1 : 1) * (8 + rnd() * 14)));
        const clear = !W.water[x] && !W.nodes.some((n) => Math.abs(n.x - x) < 6) && !S.buildings.some((b) => !b.ruin && Math.abs(b.x - x) < b.w / 2 + 4) && Math.abs(x - stockX()) > 60;
        if (clear) W.nodes.push({ id: W.nextNodeId++, type: 'tree', kind: E.wpick(rnd, B.trees), x, max: 5 + ri(0, 4), amt: 0, grow: 0.36, v: rnd(), claim: null });
      }
    }
    // Wildlife
    for (const k in ANIMALS) {
      const D = ANIMALS[k];
      if (D.biomes.indexOf(W.biome) < 0) continue;
      const n = S.animals.filter((a) => a.kind === k).length;
      const max = env.seasonIdx === 3 ? Math.ceil(D.max / 2) : D.max;
      if (n < max && chance(env.seasonIdx === 3 ? 0.06 : 0.25)) spawnAnimals(k, D.herd ? Math.min(max - n, ri(2, 3)) : 1);
    }
    for (const b of S.buildings) {
      if (!b.done || b.ruin) continue;
      if (b.type === 'pen') {
        b.produce = Math.min(14, (b.produce || 0) + (b.stock || 0) * 0.03);
        if (b.kinds && b.kinds.indexOf('sheep') >= 0) b.wool = Math.min(6, (b.wool || 0) + (b.stock || 0) * 0.012);
      }
      if (b.type === 'hives' && env.seasonIdx <= 1) b.honey = Math.min(10, (b.honey || 0) + 0.1);
    }
    for (const tr of S.traps) if (!tr.caught && chance(0.05)) tr.caught = 'rabbit';
    // Wear and tear
    for (const b of S.buildings) {
      if (!b.done || b.ruin) continue;
      if (b.built == null) b.built = S.elapsed;
      const yrs = (S.elapsed - b.built) / yearSec();
      b.hp -= b.maxHp * (0.02 / 24) * (env.precip ? 1.6 : 1) * (S.snow > 0.5 ? 1.3 : 1) * dif('wear') * (1 + Math.min(2, yrs * 0.15)) * (BUILD[b.type].kind === 'field' ? 0.5 : 1);
      if (b.hp <= 0) destroy(b, 'collapsed from neglect');
      if (b.type === 'fishpond') b.fish = Math.min(8, (b.fish || 0) + 0.25);
    }
    // Paths
    let paths = 0;
    for (let x = 0; x < W.W; x++) { W.wear[x] *= 0.985; if (W.wear[x] > 1.5) paths++; }
    if (paths !== W.paths) { W.paths = paths; W.ver++; }

    updatePower(env);
    const adults = S.villagers.filter((v) => age(v) >= 14).length;
    // Small towns get a leg up so they don't stall in the middle ages: they count as if they had closer to 10 grown-ups
    const thinkers = adults + Math.max(0, 10 - adults) * 0.7;
    S.knowledge += thinkers * (0.03 + 0.012 * S.eraIdx) * 1.6 * (1 + fx('know'));
    learnTech();
    if (S.elapsed >= S.weather.until) nextWeather(env);
    if ((env.isNight || (env.seasonIdx === 3 && env.light < 0.6)) && S.packs.length === 0 && S.villagers.length && chance(0.02 * dif('wolves') * B.wolves * (env.seasonIdx === 3 ? 2 : 1) * Math.max(0, 1 - S.eraIdx * 0.16) * wolfEase())) spawnPack(false);
    if (env.seasonIdx === 1 && !env.precip) {
      const f = litFire();
      if (f) {
        for (const b of S.buildings) {
          if (b !== f && b.done && !b.ruin && BUILD[b.type].kind === 'home' && !(b.fire > 0) && Math.abs(b.x - f.x) < 70 && chance(0.0015)) {
            ignite(b, 'Sparks from the campfire');
            break;
          }
        }
      }
    }
    // Floods: storms, long rain and spring snowmelt
    // At most one flood every few days, and none in the first days
    if (!S.flood && !S.drought && S.elapsed > 4 * DAY && S.elapsed - (S.lastFlood || -1e12) > 5 * DAY) {
      const dam = hasB('hydrodam') ? 0.3 : 1;
      const p = S.weather.type === 'storm' && env.precip ? 0.025 : env.precip === 'rain' ? 0.002 : S.snow > 0.4 && env.temp > 5 ? 0.015 : 0;
      if (p && chance(p * B.floods * dam)) startFlood();
    }
    S.stats.peakPop = Math.max(S.stats.peakPop, S.villagers.length);
  }

  // ---------- Town character ----------
  // Each town values different things. That decides what it builds first, what it never bothers with, and
  // how it lays itself out, so no two towns grow alike.
  const CULT_CAT = {
    shrine: 'faith', temple: 'faith', cathedral: 'faith', stonecircle: 'faith',
    market: 'trade', forum: 'trade', mint: 'trade', stall: 'trade', deptstore: 'trade',
    tower: 'war', wall: 'war', barracks: 'war', keep: 'war', archery: 'war', stonewall: 'war',
    school: 'learning', library: 'learning', academy: 'learning', university: 'learning', printshop: 'learning',
    alehouse: 'comfort', tavern: 'comfort', bathhouse: 'comfort', amphitheatre: 'comfort', oven: 'comfort', statue: 'comfort',
    hives: 'nature', pen: 'nature', fishpond: 'nature', herbgarden: 'nature', smokehouse: 'nature',
  };
  const ESSENTIAL = { well: 1, granary: 1, healer: 1, kiln: 1, smelter: 1, bridge: 1, mineshaft: 1, smithy: 1, bloomery: 1 };
  function makeCulture() {
    const r = () => 0.15 + rnd() * 0.85;
    const C = { faith: r(), trade: r(), war: r(), learning: r(), comfort: r(), nature: r(), layout: pick(['compact', 'spread', 'lopsided', 'strung']), side: chance(0.5) ? 1 : -1, skip: {} };
    // Things this town will simply never build
    for (const k in CULT_CAT) if (!ESSENTIAL[k] && chance((1 - C[CULT_CAT[k]]) * 0.55)) C.skip[k] = 1;
    return C;
  }
  const cval = (k) => { const C = S.culture; return C && CULT_CAT[k] ? C[CULT_CAT[k]] : 0.5; };

  // ---------- Religion ----------
  // Faith is personal. Someone founds a faith around a god of their own invention; others convert or don't.
  // Shrines and temples only go up where enough people believe.
  const GOD_NAMES = ['Ama', 'Tolu', 'Seren', 'Okko', 'Vashti', 'Bram', 'Ilu', 'Nerra', 'Kaito', 'Mora', 'Ush', 'Hale', 'Quen', 'Ysolde', 'Tarn', 'Pell'];
  const GOD_OF = ['the Harvest', 'the Sun', 'the Moon', 'the River', 'the Hunt', 'the Storm', 'the Deep Earth', 'the Grey Wolf', 'the Ancestors',
    'the Great Tree', 'the Hearth Fire', 'the Sky Whale', 'the Bees', 'the Twin Stars', 'the Rain', 'the Turtle Beneath the World', 'Lost Things', 'the Long Night'];
  const FAITH_COLS = ['#d8b040', '#4a8ab0', '#b84a3a', '#5a8a3a', '#8a4ab0', '#e8e0d0'];
  const believers = (fid) => S.villagers.filter((v) => v.faith && (!fid || v.faith === fid));
  function foundFaith(v, why) {
    const god = pick(GOD_NAMES), of = pick(GOD_OF);
    const F = { id: S.nextId++, god, of, name: `the faith of ${god}`, col: FAITH_COLS[S.faiths.length % FAITH_COLS.length], founder: v.id, since: S.elapsed };
    S.faiths.push(F);
    v.faith = F.id; v.piety = 0.9;
    log(`${v.name} ${v.surname} ${why} and now preaches the worship of ${god}, god of ${of}.`, 'big');
    return F;
  }
  function faithDaily() {
    const adults = S.villagers.filter((v) => age(v) >= 12);
    if (!adults.length) return;
    const C = S.culture || { faith: 0.5 };
    S.faiths = S.faiths.filter((F) => S.villagers.some((v) => v.faith === F.id));
    // A first faith once the idea of spirits is known (likelier in a devout town); rarely, a second one splits off
    if (S.techs.spirits && !S.faiths.length && chance(0.15 + C.faith * 0.5)) {
      const f = roulette(adults.map((v) => [v, (has(v, 'curious') ? 2 : 1) * (hasQ(v, 'superstitious') ? 3 : 1)]));
      if (f) foundFaith(f, pick(['saw a strange light over the hills', 'dreamt of a voice in the fire', 'survived a fall without a scratch', 'found a perfectly round stone']));
    } else if (S.faiths.length && believers().length >= 6 && chance(0.01 + (S.faiths.length < 2 ? 0.01 : 0))) {
      const f = pick(believers());
      const old = S.faiths.find((F) => F.id === f.faith);
      const nf = foundFaith(f, `fell out with the followers of ${old ? old.god : 'the old ways'}`);
      for (const o of believers()) if (o !== f && relOf(o, f) > 30 && chance(0.5)) o.faith = nf.id;
    }
    if (!S.faiths.length) return;
    // Conversion and lapsing
    for (const v of adults) {
      if (v.faith) { if (chance(0.006 * (1.5 - C.faith))) { v.faith = null; } continue; }
      // Children mostly take their parents' faith
      const par = v.parents.map(vById).find((p) => p && p.faith);
      if (age(v) < 16 && par) { v.faith = par.faith; continue; }
      const share = believers().length / Math.max(1, S.villagers.length);
      const friend = S.villagers.find((o) => o.faith && relOf(v, o) > 40);
      if (chance((0.01 + share * 0.08 + (friend ? 0.05 : 0)) * (0.4 + C.faith) * (hasQ(v, 'superstitious') ? 2 : 1) * (has(v, 'curious') ? 0.7 : 1))) {
        v.faith = friend ? friend.faith : pick(S.faiths).id;
        const F = S.faiths.find((q) => q.id === v.faith);
        if (F) logMinor(`${v.name} has started praying to ${F.god}.`, 'good');
      }
    }
    // Different faiths don't always get along
    if (S.faiths.length > 1) for (const v of adults) for (const o of adults) if (v.faith && o.faith && v.faith !== o.faith && chance(0.02)) addRel(v, o, -2);
  }
  const faithOf = (v) => (v && v.faith ? S.faiths.find((F) => F.id === v.faith) || null : null);
  const devout = () => { const n = believers().length; return n >= 2 && n >= S.villagers.length * 0.25; };

  // ---------- Cults ----------
  // Every so often someone has a strange experience and starts a cult. Followers meet at night at a stone circle
  // out of town, chant and dance, recruit friends, and annoy everyone else. Cults fizzle out sooner or later.
  const CULT_WHY = [
    ['saw a turnip shaped exactly like their late grandmother', 'the Holy Turnip'],
    ['heard a crow speak their name three times', 'the Speaking Crow'],
    ['dreamt the moon was a great round cheese', 'the Cheese Moon'],
    ['found a stone with a hole straight through it', 'the Seeing Stone'],
    ['was certain a cloud winked at them', 'the Winking Cloud'],
    ['decided the creek was whispering secrets', 'the Whispering Water'],
    ['saw a goat walk backwards at dawn', 'the Backwards Goat'],
    ['ate some very odd mushrooms', 'the Glowing Mushroom'],
    ['counted exactly one hundred stars and took it as a sign', 'the Hundredth Star'],
    ['believes the bees are trying to tell everyone something', 'the Humming Hive'],
    ['was struck by an idea while hit on the head by an apple', 'the Falling Fruit'],
    ['noticed their shadow was slightly taller than usual', 'the Long Shadow'],
  ];
  function cultDaily(env) {
    const C = S.cult;
    const adults = S.villagers.filter((v) => age(v) >= 16);
    if (!C) {
      if (!S.townName || adults.length < 7 || S.elapsed - (S.lastCult || -1e12) < 25 * DAY) return;
      const avgMood = S.villagers.reduce((a, v) => a + v.mood, 0) / S.villagers.length;
      if (!chance((1 / 45) * (avgMood < 50 ? 2 : 1) * (S.disaster || S.crisis ? 2 : 1))) return;
      const f = roulette(adults.map((v) => [v, (has(v, 'curious') ? 3 : 1) * (has(v, 'lazy') ? 1.5 : 1) * (v.mood < 50 ? 2 : 1) * (S.favId === v.id ? 1.5 : 1)]));
      if (!f) return;
      const [why, of] = pick(CULT_WHY);
      const [lo, hi] = townSpan();
      const side = chance(0.5) ? -1 : 1;
      const x = Math.round(clampLand(side < 0 ? lo - 90 - rnd() * 60 : hi + 90 + rnd() * 60));
      S.cult = { id: S.nextId++, name: `the Children of ${of.replace(/^the /, 'the ')}`, of, founder: f.id, members: [f.id], x, since: S.elapsed, col: pick(['#6a2a7a', '#2a2a6a', '#7a2a2a', '#2a5a3a']) };
      f.cult = S.cult.id;
      S.lastCult = S.elapsed;
      log(`${f.name} ${f.surname} ${why}, and has founded a cult: ${S.cult.name.replace(/^the/, 'The')}.`, 'big');
      return;
    }
    const founder = vById(C.founder);
    C.members = C.members.filter((id) => vById(id));
    // Cults fall apart when the founder goes, when nobody follows, or just over time
    if (!founder || C.members.length < 2 && S.elapsed - C.since > 4 * DAY || chance(S.elapsed - C.since > 20 * DAY ? 0.12 : 0.02)) {
      log(`${C.name.replace(/^the/, 'The')} ${founder ? 'quietly falls apart. Its followers drift back to ordinary life.' : 'falls apart without its founder.'}`, 'good');
      for (const v of S.villagers) if (v.cult === C.id) v.cult = null;
      S.cult = null;
      return;
    }
    // Recruiting: friends of members, the unhappy and the curious are most likely to join
    for (const v of adults) {
      if (v.cult === C.id) continue;
      const pull = C.members.reduce((a, id) => { const m = vById(id); return a + (m ? Math.max(0, relOf(v, m)) / 100 : 0); }, 0);
      if (chance(Math.min(0.3, 0.02 + pull * 0.15 + (v.mood < 45 ? 0.06 : 0) + (has(v, 'curious') ? 0.04 : 0) - (has(v, 'gentle') ? 0 : 0)))) {
        v.cult = C.id; C.members.push(v.id);
        log(`${v.name} has joined ${C.name}.`);
        if (C.members.length === 4) log(`${C.name.replace(/^the/, 'The')} is growing. Some in ${S.townName} are starting to worry.`, 'bad');
      }
    }
    // The rest of the town thinks they're odd
    for (const m of C.members.map(vById).filter(Boolean)) for (const o of adults) if (o.cult !== C.id && chance(0.2)) addRel(o, m, -3);
    if (chance(0.25)) log(pick([
      `${C.name.replace(/^the/, 'The')} were heard chanting in the dark again.`,
      `${founder.name} has been preaching about ${C.of} to anyone who will listen.`,
      `${C.name.replace(/^the/, 'The')} left a strange offering by the stone circle.`,
      `Someone painted ${C.of.replace(/^the /, 'a ')} on the side of a hut. Nobody owns up to it.`,
    ]), 'info');
  }

  // ---------- The watchtower ----------
  // Someone keeps lookout from the tower. When they see wolves, raiders or a bear coming they ring the alarm:
  // the able-bodied grab their weapons and gather on that side of town, everyone else gets indoors.
  const lookoutTower = () => S.buildings.find((b) => isOn(b) && (b.type === 'tower' || b.type === 'keep' || b.type === 'police')) || null;
  function lookoutStep(env) {
    const tw = lookoutTower();
    if (!tw) { S.lookoutId = null; return; }
    // Pick a lookout: a guard if there is one, otherwise a steady adult
    let lk = S.lookoutId && vById(S.lookoutId);
    if (!lk || lk.sick || lk.health < 40) {
      const c = S.villagers.filter((v) => age(v) >= 16 && age(v) < 60 && !v.sick && v.health > 50).sort((a, b) => ((b.role && b.role.k === 'guard') - (a.role && a.role.k === 'guard')) || b.energy - a.energy);
      lk = c[0] || null;
      S.lookoutId = lk ? lk.id : null;
    }
    // At night the lookout goes up the tower (and is woken for it if they'd nodded off in bed)
    if (lk && env.isNight && (!lk.task || (lk.task.type !== 'lookout' && !FIRE_OK[lk.task.type] && lk.task.type !== 'muster'))) { setTask(lk, { type: 'lookout' }); lk.energy = Math.max(lk.energy, 60); }
    if (!lk || !lk.task || lk.task.type !== 'lookout' || lk.task.phase !== 1) return;
    if (S.muster && S.muster.until > S.elapsed) return;
    // Look out for trouble
    let threat = null;
    for (const p of S.packs) if (p.state !== 'flee' && Math.abs(p.x - tw.x) < 380) { threat = { x: p.x, what: `${S.wolves.filter((w) => w.pack === p.id).length} wolves` }; break; }
    if (!threat) for (const r of S.raiders) if (r.state !== 'escape' && Math.abs(r.x - tw.x) < 420) { threat = { x: r.x, what: raiderName() }; break; }
    if (!threat) for (const a of S.animals) if (a.kind === 'bear' && !a.calm && Math.abs(a.x - tw.x) < 300) { threat = { x: a.x, what: 'a bear' }; break; }
    if (!threat) return;
    const side = threat.x < stockX() ? 'west' : 'east';
    S.muster = { x: threat.x, until: S.elapsed + 900 };
    S.alarm = { x: threat.x, until: S.elapsed + 900 };
    if (S.elapsed - (S._lkLog || -1e9) > 2 * HOUR) { S._lkLog = S.elapsed; log(`${lk.name} rings the alarm from the watchtower: ${threat.what} coming from the ${side}!`, 'bad'); }
    const [lo, hi] = townSpan();
    const edge = threat.x < stockX() ? lo - 10 : hi + 10;
    for (const v of S.villagers) {
      if (v === lk || v.under || (v.task && ['fight', 'flee', 'escape', 'trapped', 'brawl'].indexOf(v.task.type) >= 0)) continue;
      const a = age(v);
      if (a >= 16 && a < 56 && v.health > 50 && !has(v, 'timid') && fightGear(v).fight >= 5) setTask(v, { type: 'muster', x: clampLand(edge + (rnd() - 0.5) * 20) });
      else if (v.home) setTask(v, { type: 'shelter', alarm: true });
    }
  }

  // Stings hurt, but on their own they won't kill a grown adult (the very young and old are another matter)
  function sting(v, n) {
    const floor = age(v) < 6 || age(v) > 65 ? 0 : 10;
    v.health = Math.max(Math.min(v.health, floor), v.health - n);
    v.hurtT = 0.4; say(v, '!', 3);
    if (v.health <= 0) die(v, 'bee stings');
  }
  // ---------- Shops and coins ----------
  // Villagers earn a coin or two for their work and spend them at each other's market stalls.
  const STALL_GOODS = [['pottery', 'pots and bowls'], ['bakery', 'flatbread and cakes'], ['trinkets', 'trinkets'], ['fish', 'smoked fish'],
    ['herbs', 'herbs and remedies'], ['furs', 'furs and leather'], ['toys', 'toys'], ['sweets', 'honey sweets'], ['ale', 'ale by the cup']];
  function setupStall(b) {
    const [k, what] = pick(STALL_GOODS);
    b.sells = k; b.what = what;
  }
  function economyDaily() {
    // A stall keeper's takings let them live a little better
    for (const b of S.buildings) if (b.type === 'stall' && isOn(b) && !b.sells) setupStall(b);
  }
  function shopAt(v) {
    const ss = S.buildings.filter((b) => b.type === 'stall' && isOn(b) && b.sells && Math.abs(b.x - v.x) < 500);
    return ss.length ? pick(ss) : null;
  }
  // ---------- Accidents and mishaps ----------
  function hourlyIncident(env) {
    if (!S.villagers.length || !chance(0.035 * dif('events'))) return;
    const cand = S.villagers.filter((v) => v.task && !v.under);
    if (!cand.length) return;
    const v = roulette(cand.map((o) => [o, hasQ(o, 'clumsy') ? 3 : 1]));
    const t = v.task, ay = age(v);
    let what = null, dmg = 0;
    if ((t.type === 'build' || t.type === 'repair' || t.type === 'dismantle') && t.phase === 1) { what = `${v.name} fell from the scaffolding`; dmg = 15 + rnd() * 25; }
    else if (t.type === 'gather' && t.res === 'wood' && t.phase === 1) { what = `${v.name}'s axe glanced off a knot and cut deep`; dmg = 10 + rnd() * 20; }
    else if (t.type === 'cook' || t.type === 'fuel') { what = `${v.name} was burned at the fire`; dmg = 5 + rnd() * 12; }
    else if (t.type === 'hunt' && t.phase >= 1) { what = `${v.name} fell down a gully while hunting`; dmg = 10 + rnd() * 25; }
    else if (t.type === 'pen') { what = `${v.name} was kicked by one of the animals`; dmg = 6 + rnd() * 14; }
    else if (t.type === 'play' || t.type === 'tag') { what = `${v.name} fell out of a tree`; dmg = 8 + rnd() * 14; }
    else if ((t.type === 'work' || t.type === 'gear') && t.phase >= 1) { what = `${v.name} had an accident at work`; dmg = 8 + rnd() * 18; }
    else if (t.carrying || v.carry) { what = `${v.name} slipped and twisted an ankle`; dmg = 4 + rnd() * 6; }
    if (!what) return;
    if (ay < 12) dmg *= 0.7;
    hurt(v, dmg, 'an accident');
    if (v.alive) logMinor(`${what}.`, 'bad'); else log(`${what} and did not survive.`, 'bad');
  }
  // Industrial accidents: power stations and works can blow up, mines can collapse
  const RISKY = { powerplant: 0.0006, coalmine: 0.0005, steelworks: 0.0003, factory: 0.0003, carworks: 0.0002, fusionplant: 0.00015, bloomery: 0.0002 };
  function industrialAccidents() {
    for (const b of S.buildings.slice()) {
      if (!isOn(b) || !RISKY[b.type] || !chance(RISKY[b.type] * dif('events'))) continue;
      const label = BUILD[b.type].label.toLowerCase();
      log(b.type === 'coalmine' ? `The ${label} has collapsed in a blast of firedamp!` : `An explosion tears through the ${label}!`, 'big');
      fxEvent({ type: 'blast', x: b.x });
      S.quake = { until: S.elapsed + 4, mag: 1.2 };
      for (const o of S.villagers.slice()) {
        const d = Math.abs(o.x - b.x);
        if (d < b.w / 2 + 6) hurt(o, 50 + rnd() * 60, `the ${label} explosion`);
        else if (d < 70) { hurt(o, 30 * (1 - d / 70), `the ${label} explosion`); scatter(o, b.x, 70); }
      }
      for (const o of S.buildings) if (o !== b && !o.ruin && Math.abs(o.x - b.x) < (o.w + b.w) / 2 + 30 && BUILD[o.type].kind !== 'field' && chance(0.5)) o.fire = Math.max(o.fire || 0, 0.7);
      damage(b, 5, 'was destroyed in the blast');
      break;
    }
  }
  // Food going bad: rats, damp, and the odd bad batch that makes people sick
  function spoilageDaily(env) {
    const food = S.stock.food + S.stock.cooked;
    if (food < 10) return;
    const granary = hasB('granary') || hasLine('granary');
    if (chance(0.05 * (granary ? 0.4 : 1) * dif('spoil'))) {
      const k = 0.4 + rnd() * 0.25;
      S.stock.food *= 1 - k; S.stock.cooked *= 1 - k;
      log(`Rats got into the food stores! About ${Math.round(k * 100)}% of the food is spoiled.`, 'bad');
    } else if (S.rainedToday && !granary && chance(0.12 * dif('spoil'))) {
      S.stock.food *= 0.75;
      log('Days of damp weather have turned a quarter of the stored food mouldy.', 'bad');
    } else if (chance(0.025 * dif('illness'))) {
      const vs = S.villagers.filter((v) => !v.sick).sort(() => rnd() - 0.5).slice(0, ri(1, 3));
      for (const v of vs) v.sick = { name: 'food poisoning', sev: 1, tended: false, med: false, until: S.elapsed + (8 + rnd() * 14) * HOUR };
      if (vs.length) log(`Some bad food went round: ${vs.map((v) => v.name).join(', ')} ${vs.length > 1 ? 'are' : 'is'} sick with food poisoning.`, 'bad');
    }
  }
  function incidentsDaily(env) { spoilageDaily(env); }
  // ---------- History, for the graphs and the end-of-run summary ----------
  function recordHistory() {
    if (!S.history) S.history = [];
    const vs = S.villagers;
    S.history.push({
      d: Math.floor(S.elapsed / DAY), pop: vs.length, deaths: S.stats.deaths, births: S.stats.births,
      food: Math.round(S.stock.food + S.stock.cooked), wood: Math.round(S.stock.wood), stone: Math.round(S.stock.stone),
      know: Math.round(S.knowledge), techs: Object.keys(S.techs).length, era: S.eraIdx,
      mood: vs.length ? Math.round(vs.reduce((a, v) => a + v.mood, 0) / vs.length) : 0,
      coins: vs.reduce((a, v) => a + (v.coins || 0), 0), sick: vs.filter((v) => v.sick).length,
      buildings: S.buildings.filter((b) => isOn(b)).length, believers: vs.filter((v) => v.faith).length,
    });
    if (S.history.length > 1500) S.history.splice(0, S.history.length - 1500);
  }

  // ---------- Loneliness ----------
  // Someone who goes days without company, or lives alone, sinks into gloom: sad, slower, quicker to fall ill,
  // drinking alone. At its worst they may set fire to someone else's building, and very rarely the despair wins.
  function lonelyDaily() {
    for (const v of S.villagers.slice()) {
      if (age(v) < 14) continue;
      const home = v.home && bById(v.home);
      const alone = !v.partner && (!home || home.occupants.length <= 1);
      const low = (v.social || 0) < 25 || (alone && (v.social || 0) < 45 && !hasQ(v, 'loner'));
      v.lonely = low ? (v.lonely || 0) + 1 : Math.max(0, (v.lonely || 0) - 1);
      if (v.lonely === 3) log(`${v.name} has hardly spoken to anyone in days and seems to be sinking into gloom.`, 'bad');
      if (v.lonely >= 3 && !(S.items.ale >= 0.3) && chance(0.15) && v.mood < 25) despairArson(v);
      if (v.lonely >= 8 && v.mood < 15 && chance(0.03 * dif('death'))) die(v, 'despair');
    }
  }
  function despairArson(v) {
    const bs = S.buildings.filter((b) => isOn(b) && b.id !== v.home && !(b.fire > 0) && BUILD[b.type].kind !== 'field' && BUILD[b.type].kind !== 'fire' && Math.abs(b.x - v.x) < 300);
    if (!bs.length) return;
    // Their own home is safe; whoever they like least is not
    const b = bs.sort((p, q) => {
      const owner = (x) => Math.min(0, ...x.occupants.map((id) => { const o = vById(id); return o ? relOf(v, o) : 0; }));
      return owner(p) - owner(q);
    })[0];
    b.fire = 0.7;
    log(`${v.name}, drunk and miserable, set fire to the ${BUILD[b.type].label.toLowerCase()}!`, 'big');
    for (const o of S.villagers) if (o !== v) addRel(o, v, -20);
    v.arson = (v.arson || 0) + 1;
  }

  // The town favourite is whoever most people like
  function socialDaily() {
    let best = null, bs = 2.5;
    for (const v of S.villagers) {
      if (age(v) < 14) { v.fame = 0; continue; }
      let sc = 0;
      for (const o of S.villagers) { if (o === v) continue; const r = relOf(o, v); if (r >= 35) sc += 1; else if (r <= -35) sc -= 0.7; }
      sc += Math.min(2, (v.kills || 0) * 0.3 + (v.hunts || 0) * 0.05);
      v.fame = sc;
      if (sc > bs) { bs = sc; best = v; }
    }
    if (best && best.id !== S.favId) {
      S.favId = best.id;
      if (S.townName) log(`${best.name} ${best.surname} has become ${S.townName}'s favourite. Everyone seems to like ${best.sex === 'F' ? 'her' : 'him'}.`, 'good');
    }
  }
  function corpsesDaily() {
    for (let i = S.corpses.length - 1; i >= 0; i--) {
      const c = S.corpses[i], a = S.elapsed - c.died;
      if ((c.kind !== 'person' && a > 12 * DAY) || (c.hauled && a > 5 * DAY) || a > 45 * DAY) S.corpses.splice(i, 1);
    }
    // Hot dry days build up; rain washes it away
    const env = S._env;
    const hot = env.seasonIdx === 1 || env.temp > 27 || (S.crisis && S.crisis.type === 'heatwave');
    const was = S.heat || 0;
    if (hot) S.heat = S.rainedToday ? Math.max(0, was - 3) : was + 1 + (S.drought ? 1 : 0);
    else S.heat = Math.max(0, was - (S.rainedToday ? 3 : 0.5));
    if (was < 6 && S.heat >= 6) log('A long dry spell. The grass crackles underfoot and the scrub is like tinder.', 'bad');
    S.rainedToday = false;
  }

  function related(a, b) {
    if (a.parents.indexOf(b.id) >= 0 || b.parents.indexOf(a.id) >= 0) return true;
    return a.parents.some((p) => b.parents.indexOf(p) >= 0);
  }

  function giveBirth(f) {
    const father = vById(f.babyFather) || S.dead.find((d) => d.id === f.babyFather) || null;
    const sex = chance(0.5) ? 'M' : 'F';
    const fatherName = father ? father.name : null;
    const surname = E.names.surname(rnd, S.world.culture, fatherName, sex, father ? father.surname : f.surname);
    const parentObjs = [f].concat(father && father.look ? [father] : []);
    const c = makeVillager({
      sex, ageYears: 0, x: f.x, surname, parents: [f.id].concat(father ? [father.id] : []),
      gen: Math.max(f.gen, father ? father.gen : 0) + 1, parentObjs,
    });
    const pt = [].concat(...parentObjs.map((p) => p.traits || []));
    if (pt.length && chance(0.5)) {
      const t = pick(pt);
      if (c.traits.indexOf(t) < 0 && c.traits.indexOf(OPPOSITE[t]) < 0) c.traits[0] = t;
    }
    f.pregnantUntil = null;
    f.lastBirth = S.elapsed;
    f.children.push(c.id);
    if (father && father.children) father.children.push(c.id);
    S.stats.births++;
    log(`${f.name}${fatherName ? ' and ' + fatherName : ''} welcomed a ${sex === 'M' ? 'son' : 'daughter'}, ${c.name}.`, 'good');
    return c;
  }

  function arriveMigrants(n) {
    const W = S.world;
    const left = chance(0.5);
    const edge = left ? W.landMin + 3 : W.landMax - 3;
    const names = [];
    for (let i = 0; i < n; i++) names.push(makeVillager({ ageYears: ri(16, 35), x: edge }).name);
    log(`${names.join(' and ')} wandered in from the ${left ? 'west' : 'east'} and joined the band.`, 'good');
  }

  function daily(env) {
    if (env.seasonIdx !== S.lastSeason) {
      S.lastSeason = env.seasonIdx;
      const msg = ['Spring arrives. The land wakes.', 'Summer arrives.', 'Autumn arrives. Time to store food.', 'Winter arrives.'][env.seasonIdx];
      log(msg, 'big');
      if (env.seasonIdx === 3) {
        for (const n of S.world.nodes) if (n.type === 'bush' && n.kind === 'berry') n.amt = 0;
        for (const b of S.buildings) if (b.type === 'field' && b.crop.stage !== 3) { b.crop.stage = 0; b.crop.g = 0; }
      }
      if ((env.seasonIdx === 0 || env.seasonIdx === 2) && S.villagers.length >= 4 && S.townName) {
        festival(env.seasonIdx === 0 ? 'the coming of spring' : 'the harvest');
      }
    }
    if (env.year !== S.lastYear) {
      S.lastYear = env.year;
      log(`Year ${env.year} begins${S.townName ? ' in ' + S.townName : ''}. ${S.villagers.length} souls.`, 'big');
    }
    let keep = hasB('granary') ? 0.975 : (hasProp('pots') || itemRatio('pots') > 0.5) ? 0.96 : hasProp('dryingrack') ? 0.95 : 0.93;
    keep = 1 - (1 - keep) * E.clamp(1 + fx('spoil'), 0.2, 1) * dif('spoil');
    const fresh = fx('food');
    if (fresh > 0) {
      S.stock.food += fresh;
      if (hasB('supermarket')) S.stock.goods = Math.max(0, (S.stock.goods || 0) - 2);
    }
    S.stock.food = Math.max(0, S.stock.food * keep);
    const fc = foodCap();
    if (S.stock.food > fc) S.stock.food = fc + (S.stock.food - fc) * 0.4; // surplus rots
    S.stock.cooked = Math.max(0, S.stock.cooked * 0.93);
    S.stock.wood *= 0.99;
    S.stock.goods *= 0.95;
    const gCap = 60 + S.villagers.length * 4 + (S.eraIdx >= 5 ? 200 : 0);
    if (S.stock.goods > gCap) S.stock.goods = gCap + (S.stock.goods - gCap) * 0.5;
    for (const k of ['iron', 'coal', 'stone', 'wood', 'ore']) if (S.stock[k] > 300) S.stock[k] = 300 + (S.stock[k] - 300) * 0.8;
    S.stock.hides *= 0.995;
    for (const b of S.buildings) {
      if (b.type !== 'field' || !b.done || b.ruin) continue;
      const c = b.crop;
      if (c.stage === 1 || c.stage === 2) {
        c.g += (1 / Math.max(2, S.settings.daysPerSeason * 1.2)) * (c.tended ? 1.5 : 1) * (S.drought ? (hasB('aqueduct') || hasB('waterworks') ? 0.7 : 0.3) : 1);
        if (c.g >= 1 && !S.blight) c.stage = 3;
      }
      c.tended = false;
    }

    const dpy = daysPerYear();
    for (const v of S.villagers.slice()) {
      const ay = age(v);
      if (!v.adultLogged && ay >= 16) { v.adultLogged = true; log(`${v.name} has come of age.`); }
      // Children grow up half as fast again as adults age
      if (ay < 14) v.born -= 0.5 * DAY;
      const old = 55 + S.eraIdx * 3.5;
      if (ay > old && chance((ay - old) * 0.07 / dpy)) die(v, 'old age');
    }
    for (const v of S.villagers.slice()) {
      if (!v.pregnantUntil || S.elapsed < v.pregnantUntil) continue;
      giveBirth(v);
      if (chance(0.01 * dif('death') * (S.eraIdx >= 6 ? 0.2 : 1))) die(v, 'complications in childbirth');
    }
    for (const v of S.villagers.slice()) if (age(v) < 5 && chance(0.0025 * dif('death') * (S.eraIdx >= 6 ? 0.15 : S.eraIdx >= 4 ? 0.6 : 1) * (v.hunger < 30 ? 3 : 1))) die(v, 'a childhood fever');

    const pop = S.villagers.length;
    const cap = capacity();
    for (const f of S.villagers) {
      if (f.sex !== 'F' || !f.partner || f.pregnantUntil) continue;
      const m = vById(f.partner);
      if (!m) continue;
      const af = age(f);
      if (af < 18 || af > 42 || age(m) < 18 || f.health < 60 || m.health < 60) continue;
      if (S.elapsed - f.lastBirth < yearSec() * 0.5) continue;
      if (cap < pop || S.stock.food + S.stock.cooked < pop * 2) continue;
      if (chance(5.2 / dpy * (1 + 0.3 * itemRatio('cradles')) * dif('births'))) {
        f.pregnantUntil = S.elapsed + yearSec() * 0.2;
        f.babyFather = m.id;
        logMinor(`${f.name} and ${m.name} are expecting a child.`, 'good');
      }
    }
    // Courting and marriage grow out of friendship. In a tiny band there is less choice, so it happens faster.
    const singles = S.villagers.filter((v) => !v.partner && age(v) >= 17);
    const marry = (f, m) => {
      f.partner = m.id; m.partner = f.id; f.court = m.court = null;
      log(`${f.name} and ${m.name} were married by the fire.`, 'good');
      S.festivalUntil = Math.max(S.festivalUntil || 0, S.elapsed + 12 * HOUR);
      f.happyUntil = m.happyUntil = S.elapsed + 3 * DAY;
    };
    for (const f of singles) {
      if (f.sex !== 'F' || f.partner) continue;
      const cands = singles.filter((m) => m.sex === 'M' && !m.partner && Math.abs(age(m) - age(f)) < 15 && !related(m, f));
      if (!cands.length) continue;
      const sweet = f.court && vById(f.court);
      if (sweet && !sweet.partner) {
        const love = Math.min(relOf(f, sweet), relOf(sweet, f));
        if (love >= 55 && chance(0.4)) marry(f, sweet);
        else if (love < 10 && chance(0.3)) { log(`${f.name} and ${sweet.name} have gone their separate ways.`); f.court = sweet.court = null; addRel(f, sweet, -10); }
        continue;
      }
      const best = cands.filter((m) => !m.court).sort((p, q) => (relOf(f, q) + relOf(q, f)) - (relOf(f, p) + relOf(p, f)))[0];
      const small = pop < 8 ? 25 : pop < 16 ? 10 : 0;
      if (best && relOf(f, best) >= 34 - small && relOf(best, f) >= 34 - small && chance(0.45)) {
        f.court = best.id; best.court = f.id;
        logMinor(`${f.name} and ${best.name} have started courting.`, 'good');
        say(f, 'heart', 10); say(best, 'heart', 10);
      } else if (pop < 10 && cands.length && chance(4 / dpy)) marry(f, pick(cands));
    }
    // Lonely hearts: when grown-ups have nobody to pair up with, now and then someone of the right sort wanders in
    const lonelyF = singles.filter((q) => q.sex === 'F' && !q.partner && age(q) >= 18 && age(q) <= 40 && !singles.some((m) => m.sex === 'M' && !m.partner && Math.abs(age(m) - age(q)) < 15 && !related(m, q)));
    const lonelyM = singles.filter((q) => q.sex === 'M' && !q.partner && age(q) >= 18 && age(q) <= 40 && !singles.some((m) => m.sex === 'F' && !m.partner && Math.abs(age(m) - age(q)) < 15 && !related(m, q)));
    const lone = lonelyF.length > lonelyM.length ? lonelyF : lonelyM;
    if (lone.length && pop < 40 && S.townName && chance(Math.min(3, lone.length) * 1.2 / dpy)) {
      const q = pick(lone);
      const W = S.world, left = chance(0.5);
      const n = makeVillager({ sex: q.sex === 'F' ? 'M' : 'F', ageYears: E.clamp(Math.round(age(q) + (rnd() - 0.5) * 8), 18, 40), x: left ? W.landMin + 3 : W.landMax - 3 });
      log(`${n.name}, a lone traveller, wanders into ${S.townName} and decides to stay.`, 'good');
    }
    if (pop > 0 && pop < 4 && chance(0.12)) arriveMigrants(ri(1, 2));
    else if (fx('migrants') > 0 && cap > pop + 3 && S.stock.food + S.stock.cooked > pop * 4 && chance(0.04 * fx('migrants') * dif('migrants'))) {
      log(hasB('station') ? `A train pulls in with newcomers for ${S.townName}.` : `Newcomers arrive in ${S.townName}.`, 'good');
      arriveMigrants(ri(2, 4));
    }
    else if (pop >= 4 && cap > pop + 1 && S.stock.food + S.stock.cooked > pop * 6 && chance((0.05 + 0.025 * S.eraIdx) * dif('migrants'))) {
      log(`Word of ${S.townName}'s plenty has spread.`);
      arriveMigrants(ri(1, 3));
    }
    sicknessDaily(env);
    if ((S.items.fishtraps || 0) >= 1) S.stock.food += Math.min(8, Math.floor(S.items.fishtraps * 1.5));
    if ((S.items.ale || 0) >= 1) S.items.ale = Math.max(0, S.items.ale - S.villagers.length * 0.05);
    if (!S.merchant && env.seasonIdx !== 3 && S.townName && chance(hasB('market') ? 0.2 : S.techs.trade ? 0.08 : 0.02)) merchantArrives();
    for (const b of S.buildings) if (b.type === 'pen' && b.done && !b.ruin && (b.stock || 0) < 6 && chance(0.25)) b.stock = (b.stock || 0) + 1;
    for (const k in S.items) S.items[k] *= 0.992;
    const W = S.world;
    if (W.scorch) {
      let ch = false;
      for (let x = 0; x < W.W; x++) if (W.scorch[x] > 0 && chance(0.35)) { W.scorch[x]--; ch = true; }
      if (ch) W.ver++;
    }
    eventsDaily(env);
    madness(env);
    madDaily(env);
    assignRoles();
    // Old workshops are taken down once something better stands (builders get some materials back)
    for (const b of S.buildings) {
      const by = OBSOLETE[b.type];
      if (!by || !b.done || b.ruin || b.dismantle || !hasLine(by)) continue;
      markDismantle(b, `The old ${BUILD[b.type].label.toLowerCase()} is to be taken down. The ${BUILD[by].label.toLowerCase()} does its work now.`);
      break;
    }
    // Empty homes take up room: when there are plenty of beds the worst empty one comes down
    if (capacity() > pop + 6) {
      const empty = S.buildings.filter((b) => isOn(b) && BUILD[b.type].kind === 'home' && !b.upgrading && !b.dismantle && !b.occupants.length && S.elapsed - (b.built || 0) > 3 * DAY)
        .sort((p, q) => tierOf(p) - tierOf(q) || p.hp / p.maxHp - q.hp / q.maxHp)[0];
      if (empty && capacity() - BUILD[empty.type].cap >= pop + 3) markDismantle(empty, `Nobody lives in the old ${BUILD[empty.type].label.toLowerCase()} any more. It is to be taken down for its timber.`);
    }
    // Ruins near town get cleared and salvaged
    const ruin = S.buildings.find((b) => b.ruin && !b.dismantle && S.elapsed - b.ruinAt > DAY / 2 && Math.abs(b.x - stockX()) < 500);
    if (ruin) markDismantle(ruin, null);
    socialDaily();
    corpsesDaily();
    cultDaily(env);
    faithDaily();
    lonelyDaily();
    economyDaily();
    incidentsDaily(env);
    recordHistory();
    assignHomes();
  }

  // ---------- Crafting, burials, public buildings, illness, merchants ----------
  function craftable(k) {
    const I = E.ITEMS[k];
    return (!I.tech || S.techs[I.tech]) && affordable(I.need) && (!I.kids || S.villagers.some((o) => age(o) < 12)) &&
      (!I.late || !I.at || hasB(I.at) || (OBSOLETE[I.at] && hasLine(OBSOLETE[I.at])) || S.buildings.some((b) => isOn(b) && BUILD[b.type].from === I.at));
  }
  function craftNeed() {
    let m = 0;
    for (const k in E.ITEMS) if (craftable(k)) m = Math.max(m, 1 - itemRatio(k));
    return m;
  }
  function pickCraft() {
    const opts = [];
    const si = S._env ? S._env.seasonIdx : 0;
    for (const k in E.ITEMS) if (craftable(k)) { const n = 1 - itemRatio(k); const sea = E.ITEMS[k].season; const boost = sea === 'cold' ? (si >= 2 ? 3 : 0.4) : sea === 'hot' ? (si <= 1 ? 3 : 0.3) : 1; if (n > 0) opts.push([k, (n * n + 0.02) * boost]); }
    return roulette(opts) || 'trade';
  }
  function addGrave(c) {
    const x = graveSlot();
    const style = S.eraIdx >= 1 ? 'stone' : S.techs.carpentry ? 'wood' : 'cairn';
    const g = { id: S.nextId++, x, name: `${c.name} ${c.surname}`, age: c.ay, died: c.died, cause: c.cause, style };
    S.graves.push(g);
    if (S.graves.length > 40) S.graves.shift();
    return g;
  }
  function civicPlan(c) {
    const W = S.world;
    let fallback = null;
    const rootOf = (t) => { let k = t; for (let i = 0; i < 6 && BUILD[k].from && BUILD[k].kind !== 'home'; i++) k = BUILD[k].from; return k; };
    const count = (type) => S.buildings.filter((b) => !b.ruin && (b.type === type || rootOf(b.type) === type || (b.upgrading && rootOf(b.upgrading) === type))).length;
    const town = ['home', 'fire', 'store', 'shrine', 'healer', 'school', 'library', 'market', 'smithy', 'kiln', 'loom', 'well', 'statue', 'smelter', 'tower'];
    // Each town works through its own priorities: things it values come sooner, some never come at all
    const order = E.CIVIC_ORDER.map((k, i) => [k, i - cval(k) * 9 + E.hash(i, S.seed | 0) * 3]).sort((a, b) => a[1] - b[1]).map((q) => q[0]);
    for (const key of order) {
      const d = BUILD[key];
      if (!S.techs[d.tech] || (d.only && d.only !== W.biome) || count(key) >= allowed(d) || !makeable(d.cost)) continue;
      if (d.kind === 'wall') continue; // palisades and town walls are no longer built
      if (S.culture && S.culture.skip[key]) continue;
      if (CULT_CAT[key] === 'faith' && !devout()) continue;
      if (OBSOLETE[key] && hasLine(OBSOLETE[key])) continue;
      if (d.power < 0 && S.techs.electricity && S.power && S.power.sup - S.power.dem < -d.power) continue;
      let x = null, w = null;
      if (key === 'bridge') {
        if (Math.abs(W.creekX - c.x) > 420) continue;
        x = Math.round((W.creekA + W.creekB) / 2);
        w = W.creekB - W.creekA + 8;
      } else if (key === 'dock') {
        x = W.landMax - 3;
      } else if (key === 'wall') {
        const bs = S.buildings.filter((b) => !b.ruin && town.indexOf(BUILD[b.type].kind) >= 0);
        if (bs.length < 4) continue;
        const lo = Math.round(Math.min(...bs.map((b) => b.x - b.w / 2)) - 14);
        const hi = Math.round(Math.max(...bs.map((b) => b.x + b.w / 2)) + 14);
        const existing = S.buildings.find((b) => b.type === 'wall' && !b.ruin);
        x = existing ? (existing.x < c.x ? hi : lo) : lo;
        if (W.water[x] || x < W.landMin + 5 || x > W.landMax - 5) continue;
      } else if (key === 'tower') {
        const xs = S.buildings.filter((b) => !b.ruin && BUILD[b.type].kind === 'home').map((b) => Math.abs(b.x - c.x));
        if (!xs.length) continue;
        x = findSpot(d.w, Math.max(...xs) + 16);
      } else if (key === 'mineshaft') {
        x = mineSpot(d.w);
      } else if (d.near === 'creek') {
        x = creekSpot(d.w);
      } else if (d.near === 'coast') {
        x = W.landMax - Math.ceil(d.w / 2) - 8;
        if (S.buildings.some((b) => !b.ruin && Math.abs(b.x - x) < (b.w + d.w) / 2 + 2)) x = findSpot(d.w, d.dist || 200);
      } else x = findSpot(d.w, d.dist || 64);
      if (x == null) continue;
      // Prefer something the town can pay for now; otherwise remember the first idea
      if (affordable(d.cost)) return { type: key, x, w };
      if (!fallback) fallback = { type: key, x, w };
    }
    if (fallback) return fallback;
    for (const key of E.UPGRADES) {
      const d = BUILD[key];
      if (!S.techs[d.tech] || !makeable(d.cost)) continue;
      if (S.culture && S.culture.skip[key]) continue;
      if (CULT_CAT[key] === 'faith' && !devout()) continue;
      const old = S.buildings.find((b) => b.type === d.from && isOn(b) && !b.upgrading);
      if (old) return { type: key, up: old.id };
    }
    const shrine = S.buildings.find((b) => b.type === 'shrine' && b.done && !b.ruin && !b.upgrading);
    if (shrine && S.techs.priesthood && !count('temple') && devout() && !(S.culture && S.culture.skip.temple)) return { type: 'temple', up: shrine.id };
    return null;
  }
  function creekSpot(w) {
    const W = S.world, c = camp();
    const sides = c && c.x < W.creekX ? [W.creekA - w / 2 - 6, W.creekB + w / 2 + 6] : [W.creekB + w / 2 + 6, W.creekA - w / 2 - 6];
    for (const x0 of sides) {
      const x = Math.round(x0);
      if (x - w / 2 < W.landMin + 4 || x + w / 2 > W.landMax - 4) continue;
      if (S.buildings.some((b) => !b.ruin && Math.abs(b.x - x) < (b.w + w) / 2 + 3)) continue;
      let wet = false;
      for (let xx = Math.floor(x - w / 2); xx <= x + w / 2; xx++) if (W.water[xx]) wet = true;
      if (!wet) return x;
    }
    return findSpot(w, 120);
  }
  function powerPlan() {
    const opts = ['fusionplant', 'hydrodam', 'windturbine', 'solarfarm', 'powerplant'];
    const count = (type) => S.buildings.filter((b) => b.type === type && !b.ruin).length;
    for (const key of opts) {
      const d = BUILD[key];
      if (!S.techs[d.tech] || count(key) >= allowed(d) || !makeable(d.cost)) continue;
      if (d.fuel && (S.stock.coal || 0) < 20 && !S.buildings.some((b) => b.type === 'coalmine' && !b.ruin)) continue;
      const x = d.near === 'creek' ? creekSpot(d.w) : findSpot(d.w, d.dist || 200);
      if (x != null) return { type: key, x };
    }
    return null;
  }
  const ILLNESS = ['a fever', 'a bad cough', 'the flux', 'a chill', 'spotted fever', 'marsh sickness', 'the flu', 'the flu'];
  const CATCHING = { 'a fever': 1, 'a bad cough': 1, 'spotted fever': 1.3, 'the flu': 1.6, 'the plague': 2.2 };
  // Catching illnesses pass between people who spend time close together: sharing a home, a meal, a chat
  function spreadIllness() {
    const healer = hasB('healer') || hasLine('healer');
    // Bigger towns mean more comings and goings, so things get passed round more easily
    const crowd = 1 + Math.min(1, Math.max(0, S.villagers.length - 15) / 40);
    for (const v of S.villagers) {
      if (!v.sick || !CATCHING[v.sick.name]) continue;
      for (const o of S.villagers) {
        if (o === v || o.sick || Math.abs(o.x - v.x) > 14) continue;
        const close = (o.home && o.home === v.home ? 2 : 1) * (o.task && ['chat', 'meal', 'evening', 'outing', 'heal'].indexOf(o.task.type) >= 0 ? 1.5 : 1);
        const p = 0.035 * CATCHING[v.sick.name] * close * crowd * dif('illness') * (healer ? 0.7 : 1) * E.clamp(1 + fx('sick'), 0.1, 1.5) * (o.hunger < 30 || o.warmth < 30 ? 1.6 : 1);
        if (chance(p)) {
          o.sick = { name: v.sick.name, sev: Math.max(1, v.sick.sev - (chance(0.5) ? 1 : 0)), tended: false, med: false };
          logMinor(`${o.name} caught ${v.sick.name} from ${v.name}.`, 'bad');
        }
      }
    }
  }
  function sicknessDaily(env) {
    const pop = S.villagers.length, cap = capacity();
    const sickN = S.villagers.filter((o) => o.sick).length;
    // An outbreak: the same catching illness in three or more people
    const byIll = {};
    for (const o of S.villagers) if (o.sick && CATCHING[o.sick.name]) byIll[o.sick.name] = (byIll[o.sick.name] || 0) + 1;
    for (const k in byIll) if (byIll[k] >= 3 && S.elapsed - (S.lastOutbreak || -1e12) > 3 * DAY) {
      S.lastOutbreak = S.elapsed;
      log(`${k[0].toUpperCase() + k.slice(1)} is going round ${S.townName || 'the camp'}: ${byIll[k]} people are down with it.`, 'bad');
    }
    const healer = hasB('healer');
    for (const v of S.villagers.slice()) {
      const ay = age(v);
      if (v.sick) {
        const p = 0.3 + (v.sick.tended ? 0.2 : 0) + (v.sick.med ? 0.25 : 0) + (healer ? 0.1 : 0) + fx('heal') * 0.04;
        v.sick.tended = false; v.sick.med = false;
        if (chance(p)) { logMinor(`${v.name} has recovered from ${v.sick.name}.`, 'good'); v.sick = null; }
        else if (chance(0.15)) v.sick.sev = Math.min(4, v.sick.sev + 1);
        continue;
      }
      let p = 0.003 + (v.hunger < 30 ? 0.02 : 0) + (v.warmth < 30 ? 0.02 : 0) + (env.seasonIdx === 3 ? 0.004 : 0) + (pop > cap ? 0.006 : 0) + Math.min(0.04, (S._stench || 0) * 0.008);
      p += sickN * 0.008 * (healer ? 0.6 : 1) * (S.plague ? 4 : 1);
      p *= E.clamp(1 + fx('sick'), 0.1, 1.5) * dif('illness') * strain();
      if (ay < 5 || ay > 55) p *= 1.8;
      if (S.elapsed < 4 * DAY) p *= 0.25; // a newly arrived band is mostly healthy
      if (chance(p)) {
        v.sick = { name: pick(ILLNESS), sev: chance(0.2) ? 3 : ri(1, 2), tended: false, med: false };
        logMinor(`${v.name} has fallen ill with ${v.sick.name}.`, 'bad');
      }
    }
  }
  function merchantArrives() {
    const W = S.world;
    const left = chance(0.5);
    const cul = pick(E.names.cultures);
    S.merchant = {
      id: S.nextId++, x: left ? W.landMin + 2 : W.landMax - 2, state: 'arrive', until: 0, deals: 0, dir: left ? 1 : -1, walk: false,
      from: E.names.town(rnd, cul, pick(Object.keys(E.BIOMES))), name: E.names.first(rnd, cul, 'M'), look: makeLook(),
    };
    log(`A merchant called ${S.merchant.name} arrives from distant ${S.merchant.from}.`, 'big');
  }
  function updateMerchant(env, dt) {
    const M = S.merchant;
    if (!M) return;
    const mk = getB('market');
    const spot = mk ? mk.x + 4 : stockX() + 20;
    M.walk = false;
    const go = (tx) => { const dx = tx - M.x; if (Math.abs(dx) < 1) return true; M.dir = Math.sign(dx); M.x += M.dir * Math.min(Math.abs(dx), 10 * dt); M.walk = true; return false; };
    if (M.state === 'arrive') { if (go(spot)) { M.state = 'trade'; M.until = S.elapsed + 10 * HOUR; } }
    else if (M.state === 'trade') {
      if (S.elapsed > M.until) { M.state = 'leave'; log(`${M.name} packs up and heads home after ${M.deals} trade${M.deals === 1 ? '' : 's'}.`); }
    } else {
      const ex = M.x < S.world.W / 2 ? -12 : S.world.W + 12;
      if (go(ex) || M.x < -8 || M.x > S.world.W + 8) S.merchant = null;
    }
  }

  // ---------- Extreme events ----------
  // Rare and destructive: lots of damage and repair work, but few deaths.
  const NATURAL = {
    quake: { label: 'earthquake', w: 1, ok: () => true },
    tornado: { label: 'tornado', w: 1, ok: (env) => ['temperate', 'steppe', 'boreal'].indexOf(S.world.biome) >= 0 && env.seasonIdx <= 2 },
    cyclone: { label: 'cyclone', w: 1.3, ok: (env) => S.world.biome === 'coastal' && env.seasonIdx !== 3 },
    wildfire: { label: 'bushfire', w: 1.3, ok: (env) => S.world.biome !== 'coastal' && (env.seasonIdx === 1 || env.seasonIdx === 2) && !env.precip },
    tsunami: { label: 'tsunami', w: 0.7, ok: () => S.world.biome === 'coastal' },
    sandstorm: { label: 'sandstorm', w: 1.3, ok: () => S.world.biome === 'arid' || S.world.biome === 'steppe' },
    meteor: { label: 'meteor strike', w: 0.25, ok: () => true },
    sinkhole: { label: 'sinkhole', w: 0.2, ok: () => S.buildings.length >= 4 },
  };
  const CRISES = {
    drought: { label: 'drought', w: 1, ok: (env) => env.seasonIdx === 1 || env.seasonIdx === 2 || S.world.biome === 'arid' },
    plague: { label: 'plague', w: 0.8, ok: () => S.villagers.length >= 10 },
    locusts: { label: 'locust swarm', w: 1, ok: (env) => ['arid', 'steppe', 'temperate'].indexOf(S.world.biome) >= 0 && env.seasonIdx >= 1 && env.seasonIdx <= 2 },
    longwinter: { label: 'long winter', w: 1, ok: (env) => env.seasonIdx === 3 && S.world.biome !== 'coastal' && S.world.biome !== 'arid' },
    blight: { label: 'crop blight', w: 1, ok: () => S.buildings.some((b) => b.type === 'field' && isOn(b)) },
    heatwave: { label: 'heatwave', w: 1, ok: (env) => env.seasonIdx === 1 && S.world.biome !== 'boreal' },
  };
  const townX = () => { const c = camp(); return c ? c.x : S.world.centerX; };
  const dayNo = () => S.elapsed / DAY;
  function townSpan() {
    const bs = S.buildings.filter((b) => !b.ruin && BUILD[b.type].kind !== 'field');
    if (!bs.length) return [townX() - 60, townX() + 60];
    return [Math.min(...bs.map((b) => b.x - b.w / 2)), Math.max(...bs.map((b) => b.x + b.w / 2))];
  }
  function hurt(v, n, cause) {
    v.health -= n * (0.8 + 0.5 * dif('death')) * Math.sqrt(strain());
    v.hurtT = 0.6;
    say(v, '!', 5);
    if (v.health <= 0) die(v, cause);
  }
  function scatter(v, from, dist) {
    if (!v.alive || (v.task && (v.task.type === 'fight' || v.task.type === 'flee' || (v.task.type === 'bucket' && chance(0.9))))) return;
    setTask(v, { type: 'flee', from: -1, x: v.x + (v.x < from ? -1 : 1) * (dist || 80) });
    say(v, '!', 5);
  }
  function damage(b, frac, how) {
    if (!b || b.ruin) return false;
    b.hp -= b.maxHp * frac;
    b.cracked = Math.min(1, (b.cracked || 0) + frac);
    if (b.hp <= 0) {
      // People asleep inside are usually pulled out alive
      for (const v of S.villagers.slice()) {
        const t = v.task;
        if (v.home === b.id && t && (t.type === 'sleep' || t.type === 'rest' || t.type === 'shelter') && Math.abs(b.x - v.x) <= b.w / 2 + 2) {
          if (chance(0.35 * dif('death'))) die(v, `the ${S.disaster ? S.disaster.label : 'collapse'}`); else hurt(v, 25 + rnd() * 30, 'their injuries');
        }
      }
      destroy(b, how);
      return true;
    }
    return false;
  }
  const OBSOLETE = { healer: 'hospital', kiln: 'factory', loom: 'factory', granary: 'supermarket', well: 'waterworks', bloomery: 'steelworks',
    hives: 'vertfarm', fishpond: 'vertfarm', tower: 'police', smithy: 'carworks', school: 'university', sawmill: 'factory', mint: 'office', stables: 'station' };
  function eventsDaily(env) {
    const R = S.events || (S.events = {});
    if (!S.townName || S.villagers.length < 5 || S.elapsed < 14 * DAY) return;
    const st = strain();
    const calm = E.clamp(1 - fx('calm'), 0.25, 1) * dif('events') * st;
    const day = dayNo();
    if (!S.disaster && day - (R.natural || 0) > 20 / st && chance(calm / 38)) {
      const k = roulette(Object.keys(NATURAL).filter((q) => NATURAL[q].ok(env)).map((q) => [q, NATURAL[q].w * (q === 'wildfire' ? 1 + (S.heat || 0) * 0.3 : 1)]));
      if (k) startDisaster(k, env);
    }
    // Long hot summers: the longer it goes without rain, the likelier a bushfire
    if (!S.disaster && (S.heat || 0) >= 5 && NATURAL.wildfire.ok(env) && day - (R.fire || 0) > 6 && chance(Math.min(0.3, ((S.heat || 0) - 4) * 0.035) * calm)) {
      R.fire = day;
      startDisaster('wildfire', env);
    }
    smallEvents(env, day, R);
    if (!S.crisis && day - (R.crisis || 0) > 22 / st && chance(calm / 42)) {
      const k = roulette(Object.keys(CRISES).filter((q) => CRISES[q].ok(env)).map((q) => [q, CRISES[q].w]));
      if (k) startCrisis(k, env);
    }
    if (!S.raidPending && !S.raiders.length && S.villagers.length >= 8 && day - (R.raid || 0) > 15 / st) {
      const p = (1 / 22) * dif('raids') * st * Math.max(0.15, 1 - fx('def') * 0.1) * (S.eraIdx >= 7 ? 0.4 : 1);
      if (chance(p)) S.raidPending = true;
    }
  }

  // ----- Smaller everyday events: things worth watching that aren't disasters -----
  function smallEvents(env, day, R) {
    const B = biome();
    const ok = (k, gap) => day - (R[k] || -99) > gap;
    if (ANIMALS.bear.biomes.indexOf(S.world.biome) >= 0 && env.seasonIdx !== 3 && !S.animals.some((a) => a.kind === 'bear') && ok('bear', 8) && chance(1 / 18)) { R.bear = day; spawnBear(); }
    if (ok('herd', 10) && env.seasonIdx <= 2 && ['temperate', 'boreal', 'steppe'].indexOf(S.world.biome) >= 0 && chance(1 / 20)) { R.herd = day; greatHerd(); }
    if (ok('minstrel', 6) && S.villagers.length >= 6 && chance(1 / 14)) { R.minstrel = day; visitor('minstrel'); }
    if (ok('lost', 10) && chance(1 / 22)) { const k = S.villagers.filter((v) => age(v) >= 5 && age(v) < 11); if (k.length) { R.lost = day; loseChild(pick(k)); } }
    if (ok('snake', 4) && ['arid', 'coastal', 'temperate', 'steppe'].indexOf(S.world.biome) >= 0 && env.seasonIdx <= 2 && chance(1 / 12)) {
      const v = S.villagers.find((o) => o.task && (o.task.type === 'gather' || o.task.type === 'fibre' || o.task.type === 'fruit') && o.task.phase >= 1);
      if (v) { R.snake = day; hurt(v, 15 + rnd() * 15, 'a snakebite'); if (v.alive) { v.sick = v.sick || { name: 'snake venom', sev: 2, tended: false, med: false }; log(`${v.name} was bitten by a snake!`, 'bad'); } }
    }
    const shaft = S.buildings.find((b) => b.type === 'mineshaft' && isOn(b) && b.tunnel && !b.tunnel.collapsed);
    if (shaft && ok('collapse', 12) && (shaft.tunnel.l + shaft.tunnel.r) > 40 && chance(1 / 25)) { R.collapse = day; mineCollapse(shaft); }
    void B;
  }
  function spawnBear() {
    const W = S.world, [lo, hi] = townSpan();
    const side = chance(0.5) ? -1 : 1;
    const x = clampLand(side < 0 ? lo - 300 - rnd() * 200 : hi + 300 + rnd() * 200);
    S.animals.push({ id: S.nextId++, kind: 'bear', x, home: x, tx: x, t: 3, flee: 0, graze: false, dir: -side, walk: false, hunter: null, hp: ANIMALS.bear.hp, leaveAt: S.elapsed + DAY * (0.6 + rnd()) });
    log(`A bear has been seen ${side < 0 ? 'west' : 'east'} of ${S.townName || 'the camp'}. People keep their distance.`, 'bad');
    void W;
  }
  function greatHerd() {
    const W = S.world;
    const left = chance(0.5);
    const n = ri(8, 14);
    const x0 = left ? W.landMin + 10 : W.landMax - 10;
    for (let i = 0; i < n; i++) {
      const x = clampLand(x0 + (left ? 1 : -1) * i * 7);
      S.animals.push({ id: S.nextId++, kind: 'deer', x, home: x, tx: x, t: 1, flee: 0, graze: false, dir: left ? 1 : -1, walk: false, hunter: null, hp: ANIMALS.deer.hp, migrate: left ? W.landMax - 4 : W.landMin + 4 });
    }
    log(`A great herd of ${n} deer is crossing the land from the ${left ? 'west' : 'east'}! The hunters grab their weapons.`, 'big');
  }
  // A travelling visitor: the minstrel plays by the fire and everyone comes to listen
  function visitor(kind) {
    if (S.visitor) return;
    const W = S.world, left = chance(0.5);
    const cul = pick(E.names.cultures);
    S.visitor = { id: S.nextId++, kind, x: left ? W.landMin + 2 : W.landMax - 2, dir: left ? 1 : -1, state: 'arrive', walk: false, name: E.names.first(rnd, cul, chance(0.5) ? 'M' : 'F'), look: makeLook(), until: 0 };
    log(`A travelling minstrel called ${S.visitor.name} is on the road to ${S.townName}.`, 'good');
  }
  function updateVisitor(env, dt) {
    const M = S.visitor;
    if (!M) return;
    const f = litFire();
    M.walk = false;
    const go = (tx) => { const dx = tx - M.x; if (Math.abs(dx) < 1) return true; M.dir = Math.sign(dx); M.x += M.dir * Math.min(Math.abs(dx), 10 * dt); M.walk = true; return false; };
    if (M.state === 'arrive') { if (go(f ? f.x + 14 : stockX() + 14)) { M.state = 'wait'; } }
    else if (M.state === 'wait') {
      if (env.isNight && env.sinceSet > 0.3) { M.state = 'play'; M.until = S.elapsed + 4 * HOUR; festival(null); log(`${M.name} plays and sings by the fire. The whole town comes out to listen.`, 'good'); }
    } else if (M.state === 'play') {
      M.playing = true;
      if (S.elapsed > M.until) { M.state = 'sleep'; M.playing = false; }
    } else if (M.state === 'sleep') { if (!env.isNight) { M.state = 'leave'; log(`${M.name} waves goodbye and heads off down the road.`); } }
    else { const ex = M.x < S.world.W / 2 ? -12 : S.world.W + 12; if (go(ex) || M.x < -8 || M.x > S.world.W + 8) S.visitor = null; }
  }
  // A child wanders off; the town forms a search party
  function loseChild(c) {
    const W = S.world, [lo, hi] = townSpan();
    const side = chance(0.5) ? -1 : 1;
    const x = Math.round(clampLand(side < 0 ? lo - 260 - rnd() * 300 : hi + 260 + rnd() * 300));
    setTask(c, { type: 'lost', x });
    c.lost = { since: S.elapsed, x };
    log(`${c.name} has wandered off and can't be found! A search party sets out.`, 'big');
    const searchers = S.villagers.filter((v) => age(v) >= 16 && age(v) < 65 && v.health > 50).sort((p, q) => (isKin(q, c) ? 1 : 0) - (isKin(p, c) ? 1 : 0)).slice(0, 4);
    searchers.forEach((v, i) => setTask(v, { type: 'search', who: c.id, x: clampLand(stockX() + (i % 2 ? -1 : 1) * (200 + rnd() * 450)) }));
    void W;
  }
  function mineCollapse(b) {
    const T = b.tunnel;
    const side = T.l > T.r ? -1 : 1;
    const len = side < 0 ? T.l : T.r;
    const at = Math.max(6, len * (0.3 + rnd() * 0.4));
    const inside = S.villagers.filter((v) => v.under && v.task && v.task.b === b.id && (v.x - b.x) * side > at);
    T.collapsed = { side, at, left: 1800 + rnd() * 1800, start: S.elapsed };
    S.quake = { until: S.elapsed + 3, mag: 0.4 };
    fxEvent({ type: 'collapse', x: b.x + side * at });
    if (inside.length) {
      for (const v of inside) { v.trapped = b.id; hurt(v, 8 + rnd() * 18, 'the mine collapse'); if (v.alive) setTask(v, { type: 'trapped', b: b.id }), v.under = true, v.uy = 1; }
      log(`The tunnel caves in! ${inside.map((v) => v.name).join(' and ')} ${inside.length > 1 ? 'are' : 'is'} trapped underground!`, 'big');
    } else log('Part of the mine tunnel caves in. Luckily nobody was inside.', 'bad');
  }
  function startDisaster(type, env, opts) {
    const N = NATURAL[type];
    if (type === 'wildfire' && opts && opts.x != null) {
      const D = S.disaster = { type, label: N.label, start: S.elapsed, until: S.elapsed + 2 * DAY, t: 0, x: opts.x, dir: Math.sign(townX() - opts.x) || 1, burnt: 0, idle: 0 };
      S.events.fire = dayNo();
      log(`The flames jump from tree to tree. A bushfire is spreading towards ${S.townName || 'the camp'}!`, 'big');
      void D;
      return;
    }
    S.events.natural = dayNo();
    const D = S.disaster = { type, label: N.label, start: S.elapsed, until: S.elapsed + HOUR, t: 0 };
    const town = S.townName;
    const [lo, hi] = townSpan();
    if (type === 'quake') {
      D.mag = 0.6 + rnd() * 0.6;
      D.until = S.elapsed + ri(3, 9) * HOUR;
      D.after = S.elapsed + ri(1, 3) * HOUR;
      log(`The ground heaves! A great earthquake shakes ${town}.`, 'big');
      quakeHit(D.mag);
    } else if (type === 'tornado') {
      const side = chance(0.5) ? -1 : 1;
      D.x = (side < 0 ? lo : hi) + side * (300 + rnd() * 200);
      D.dir = -side;
      D.until = S.elapsed + 5 * HOUR;
      D.hits = {};
      S.weather = { type: 'storm', until: S.elapsed + 4 * HOUR, forceSnow: false };
      log(`A tornado touches down ${side < 0 ? 'west' : 'east'} of ${town}!`, 'big');
      S.alarm = { x: townX(), until: S.elapsed + HOUR };
    } else if (type === 'cyclone') {
      D.until = S.elapsed + ri(20, 30) * HOUR;
      D.shelter = true;
      S.weather = { type: 'storm', until: D.until, forceSnow: false, forceRain: true };
      S.wind = { dir: chance(0.5) ? 1 : -1, str: 2.6 };
      log(`A cyclone roars in off the sea. Everyone in ${town} takes shelter!`, 'big');
      if (!S.flood) startFlood();
    } else if (type === 'wildfire') {
      // It starts upwind and the wind drives it on
      if (!S.wind) S.wind = { dir: 1, str: 0.6 };
      S.wind.str = Math.max(S.wind.str, 0.5 + rnd() * 0.9);
      const side = -S.wind.dir;
      D.x = (side < 0 ? lo : hi) + side * (320 + rnd() * 280);
      D.x = E.clamp(D.x, S.world.landMin + 10, S.world.landMax - 10);
      D.dir = -side;
      D.until = S.elapsed + 2 * DAY;
      D.burnt = 0;
      D.idle = 0;
      S.weather = { type: 'clear', until: S.elapsed + 10 * HOUR, forceSnow: false };
      log(`A ${S.wind.str > 1 ? 'roaring, wind-whipped' : ''} bushfire is racing through the ${side < 0 ? 'western' : 'eastern'} scrub towards ${town}!`.replace('A  ', 'A '), 'big');
    } else if (type === 'tsunami') {
      D.phase = 'recede';
      D.until = S.elapsed + 8 * HOUR;
      D.reach = Math.round(S.world.landMax - 180 - rnd() * 260);
      D.front = S.world.landMax;
      D.drop = 0;
      D.hit = {};
      const tw = getB('tower') || getB('lighthouse');
      log(tw ? `The lookout sees the sea drain away from the shore and shouts a warning!` : `The sea is pulling back from the shore. Strange...`, 'big');
      if (tw || S.eraIdx >= 6) {
        for (const v of S.villagers) if (v.x > D.reach - 30) scatter(v, S.world.landMax, v.x - D.reach + 80);
      }
    } else if (type === 'sandstorm') {
      D.until = S.elapsed + ri(8, 16) * HOUR;
      D.shelter = true;
      S.weather = { type: 'cloudy', until: D.until, forceSnow: false };
      for (const b of S.buildings) if (b.type === 'field' && b.crop) { b.crop.stage = 0; b.crop.g = 0; }
      S.stock.food *= 0.85;
      log(`A wall of sand rolls over ${town}. The fields are buried.`, 'big');
    } else if (type === 'sinkhole') {
      // Anywhere on the map, big, and with hardly any warning: a short deep rumble, then the ground just goes
      const W = S.world;
      // Wide but not deep: a broad bowl of collapsed ground
      D.r = 26 + Math.round(rnd() * 24);
      D.depth = 8 + Math.round(rnd() * 6);
      for (let i = 0; i < 40; i++) {
        D.x = Math.round(W.landMin + 40 + rnd() * (W.landMax - W.landMin - 80));
        let wet = false;
        for (let xx = D.x - D.r - 6; xx <= D.x + D.r + 6; xx++) if (W.water[xx]) { wet = true; break; }
        if (!wet && Math.abs(D.x - W.creekX) > D.r + 20) break;
      }
      D.phase = 'crack';
      D.fallAt = 10 + rnd() * 30;
      D.until = S.elapsed + 3 * HOUR;
      void lo; void hi; void town;
    } else if (type === 'meteor') {
      D.x = Math.round(E.clamp(townX() + (chance(0.5) ? -1 : 1) * (120 + rnd() * 360), S.world.landMin + 40, S.world.landMax - 40));
      if (S.world.water[D.x]) D.x += 60;
      // A long build-up: the sky glows red and the ground hums before it lands
      D.phase = 'warn';
      D.until = S.elapsed + 6 * HOUR;
      log(`A blazing light appears high in the sky above ${town}, growing brighter...`, 'big');
      for (const v of S.villagers) say(v, '!', 20);
    }
  }
  function quakeHit(mag) {
    S.quake = { until: S.elapsed + 30, mag };
    let fallen = 0;
    for (const b of S.buildings.slice()) {
      if (b.ruin || b.type === 'campfire' || b.type === 'field') continue;
      const tall = (BUILD[b.type].tier || 0) >= 5 || ['keep', 'cathedral', 'clocktower', 'tower', 'office', 'apartments'].indexOf(b.type) >= 0 ? 1.2 : 1;
      if (damage(b, (0.12 + rnd() * 0.35) * mag * tall, 'collapsed in the earthquake')) fallen++;
    }
    for (const n of S.world.nodes) if (n.type === 'tree' && n.grow >= 1 && chance(0.12 * mag)) { n.amt = 0; n.grow = 0.3; }
    for (const v of S.villagers.slice()) { if (chance(0.3 * mag) && !v.under) hurt(v, 10 + rnd() * 25, 'falling rubble'); else say(v, '!', 6); }
    const f = litFire();
    if (f && chance(0.4 * mag)) {
      const near = S.buildings.filter((b) => isOn(b) && b !== f && BUILD[b.type].kind === 'home' && Math.abs(b.x - f.x) < 120);
      if (near.length) ignite(pick(near), 'Embers scattered by the quake');
    }
    if (S.eraIdx >= 6 && chance(0.4)) {
      const bs = S.buildings.filter((b) => isOn(b) && BUILD[b.type].kind !== 'field' && !(b.fire > 0));
      if (bs.length) ignite(pick(bs), 'A broken gas line');
    }
    const W = S.world;
    for (let i = 0; i < 2; i++) {
      const x = Math.round(E.clamp(townX() + (chance(0.5) ? -1 : 1) * (100 + rnd() * 400), W.landMin + 10, W.landMax - 10));
      if (!W.water[x] && !S.buildings.some((b) => !b.ruin && Math.abs(b.x - x) < b.w / 2 + 4)) W.nodes.push({ id: W.nextNodeId++, type: 'rock', kind: 'rock', x, max: 12, amt: 12, grow: 1, v: rnd(), claim: null });
    }
    if (fallen) log(`${fallen} building${fallen > 1 ? 's' : ''} came down in the shaking.`, 'bad');
  }
  function endDisaster(msg) {
    const D = S.disaster;
    if (!D) return;
    const town = S.townName;
    const M = {
      quake: `The ground falls still. ${town} begins to clear the rubble.`,
      tornado: `The tornado breaks apart and the sky clears over ${town}.`,
      cyclone: `The cyclone blows itself out. ${town} counts the damage.`,
      wildfire: `The bushfire has burnt itself out.`,
      tsunami: `The sea settles back into its bed. ${town} begins to rebuild.`,
      sandstorm: `The sandstorm passes. ${town} digs itself out.`,
      meteor: `Scholars come to study the fallen star near ${town}.`,
      sinkhole: `The ground settles. A deep pit is all that's left where the land gave way.`,
    };
    log(msg || M[D.type], 'big');
    S.disaster = null;
    S._fxc = null;
  }
  const RUN = {
    quake(D) {
      if (D.after && S.elapsed >= D.after) {
        D.after = null;
        log('An aftershock rattles the town.', 'bad');
        quakeHit(D.mag * 0.35);
      }
    },
    tornado(D, env, dt) {
      D.t += dt;
      D.x += D.dir * (4 + Math.sin(D.t / 15) * 2) * dt;
      for (const b of S.buildings.slice()) {
        if (b.ruin || Math.abs(b.x - D.x) > b.w / 2 + 12) continue;
        if (b.type === 'field') { if (b.crop) { b.crop.stage = 0; b.crop.g = 0; } continue; }
        if (damage(b, (0.025 + rnd() * 0.025) * dt, 'was torn apart by the tornado')) continue;
        if (!D.hits[b.id]) { D.hits[b.id] = 1; if (BUILD[b.type].kind === 'home') log(`The tornado tears through ${an(BUILD[b.type].label.toLowerCase())}!`, 'bad'); }
      }
      for (const n of S.world.nodes) if (n.type === 'tree' && n.grow >= 1 && Math.abs(n.x - D.x) < 12 && chance(dt / 2)) { n.amt = 0; n.grow = 0.2; }
      for (const v of S.villagers.slice()) {
        const d = Math.abs(v.x - D.x);
        if (d < 10 && !D.hits['v' + v.id]) { D.hits['v' + v.id] = 1; v.x += (v.x < D.x ? -1 : 1) * 25; hurt(v, 22 + rnd() * 30, 'the tornado'); }
        else if (d < 70 && chance(dt / 8)) scatter(v, D.x, 90);
      }
      if (D.x < S.world.landMin - 20 || D.x > S.world.landMax + 20) endDisaster();
      const [lo, hi] = townSpan();
      if ((D.dir > 0 && D.x > hi + 500) || (D.dir < 0 && D.x < lo - 500)) endDisaster();
    },
    cyclone(D, env, dt) {
      D.t += dt;
      if (D.t >= HOUR) {
        D.t = 0;
        for (const b of S.buildings.slice()) if (!b.ruin && b.type !== 'field' && b.type !== 'campfire') damage(b, 0.012 + rnd() * 0.02, 'was blown apart by the cyclone');
        // Anyone caught outdoors is battered by flying debris
        for (const v of S.villagers.slice()) if (!(v.task && (v.task.type === 'shelter' || v.task.type === 'sleep') && v.task.phase >= 1) && !v.under && chance(0.3)) hurt(v, 8 + rnd() * 14, 'the cyclone');
        for (const n of S.world.nodes) if (n.type === 'tree' && n.grow >= 1 && chance(0.04)) { n.amt = 0; n.grow = 0.3; }
        for (const b of S.buildings) if (b.type === 'field' && b.crop && chance(0.3)) { b.crop.stage = 0; b.crop.g = 0; }
        const c = camp();
        if (c && c.fuel > 0 && chance(0.3)) { c.fuel = 0; c.outAt = S.elapsed; }
      }
      for (const v of S.villagers) if (v.boat) v.boat = false;
    },
    wildfire(D, env, dt) {
      const W = S.world;
      if (env.precip === 'rain') { endDisaster(`Rain falls on the bushfire and puts it out.`); return; }
      // The fire runs with the wind: it turns when the wind turns, and strong wind makes it hotter and faster
      const wind = S.wind || { dir: D.dir, str: 0.5 };
      if (wind.dir !== D.dir && wind.str > 0.4) { D.dir = wind.dir; log('The wind shifts and the bushfire turns with it!', 'bad'); }
      D.heat = 0.6 + wind.str * 0.7;
      // Trees ahead feed the fire; open ground slows it
      const ahead = W.nodes.some((n) => (n.type === 'tree' || n.type === 'bush') && n.amt > 0 && (n.x - D.x) * D.dir > 0 && (n.x - D.x) * D.dir < 24);
      const sp = (ahead ? 0.05 : 0.018) * (env.temp > 25 ? 1.3 : 1) * (0.4 + wind.str * 1.1) * (1 + Math.min(1, (S.heat || 0) * 0.06));
      D.x += D.dir * sp * dt;
      D.idle = ahead ? 0 : D.idle + sp * dt;
      const xi = Math.round(D.x);
      if (!W.scorch) W.scorch = new Array(W.W).fill(0);
      for (let k = -2; k <= 2; k++) { const q = E.clamp(xi + k, 0, W.W - 1); if (W.scorch[q] < 6) { W.scorch[q] = 6; W.ver += 0.02; } }
      for (const n of W.nodes) {
        if (Math.abs(n.x - D.x) > 3 + D.heat * 4 || n.burnt) continue;
        if (n.type === 'tree' || n.type === 'bush') { n.amt = 0; n.burnt = true; if (n.type === 'tree') n.grow = 0; D.burnt++; }
      }
      for (const b of S.buildings) {
        if (b.ruin || b.fire > 0 || BUILD[b.type].kind === 'fire' || Math.abs(b.x - D.x) > b.w / 2 + 4) continue;
        if (b.type === 'field') { if (b.crop) { b.crop.stage = 0; b.crop.g = 0; } continue; }
        b.fire = 1.1;
        log(`The bushfire sets the ${BUILD[b.type].label.toLowerCase()} alight!`, 'bad');
      }
      for (const v of S.villagers) if (Math.abs(v.x - D.x) < 50 && (v.x - D.x) * D.dir > -10 && chance(dt / 5)) scatter(v, D.x, 100);
      if (W.water[xi] || D.x < W.landMin || D.x > W.landMax) { endDisaster(W.water[xi] ? 'The bushfire reaches the water and dies out.' : null); return; }
      if (D.idle > 70) endDisaster('With nothing left to burn, the bushfire dies out.');
    },
    tsunami(D, env, dt) {
      const W = S.world;
      D.t += dt;
      if (D.phase === 'recede') {
        D.drop = Math.min(14, D.drop + dt * 0.03);
        if (D.t > 900) {
          D.phase = 'wave'; D.t = 0;
          log('A huge wave rears up out of the sea!', 'big');
          for (const v of S.villagers) if (v.x > D.reach - 40) scatter(v, W.landMax, v.x - D.reach + 60);
        }
      } else if (D.phase === 'wave') {
        D.drop = Math.max(-12, D.drop - dt * 0.4);
        D.front -= 3.2 * dt;
        for (const b of S.buildings.slice()) {
          if (b.ruin || D.hit[b.id] || b.x + b.w / 2 < D.front) continue;
          D.hit[b.id] = 1;
          const k = BUILD[b.type].kind;
          if (k === 'dock' || k === 'field') { if (b.crop) { b.crop.stage = 0; b.crop.g = 0; } if (k === 'dock') damage(b, 2, 'was smashed by the wave'); continue; }
          if (b.fire > 0) b.fire = 0;
          damage(b, 0.35 + rnd() * 0.45, 'was swept away by the wave');
        }
        for (const n of W.nodes) if (n.x > D.front && (n.type === 'bush' || (n.type === 'tree' && chance(0.004)))) { n.amt = 0; if (n.type === 'tree') n.grow = 0.2; }
        for (const v of S.villagers.slice()) {
          if (v.x < D.front || D.hit['v' + v.id]) continue;
          D.hit['v' + v.id] = 1;
          v.boat = false;
          v.x = Math.max(D.reach, v.x - 30);
          hurt(v, 30 + rnd() * 35, 'the great wave');
        }
        if (D.front <= D.reach) { D.phase = 'drain'; D.t = 0; }
      } else {
        D.drop = Math.min(0, D.drop + dt * 0.002);
        if (D.t > 3 * HOUR) endDisaster();
      }
    },
    sandstorm(D, env, dt) {
      D.t += dt;
      if (D.t >= HOUR) {
        D.t = 0;
        for (const b of S.buildings.slice()) if (!b.ruin && b.type !== 'field' && b.type !== 'campfire') damage(b, 0.006 + rnd() * 0.01, 'was buried by the sand');
        for (const v of S.villagers.slice()) if (!(v.task && (v.task.type === 'shelter' || v.task.type === 'sleep') && v.task.phase >= 1) && !v.under) { v.thirst = Math.max(0, v.thirst - 8); if (chance(0.08)) hurt(v, 3 + rnd() * 6, 'the sandstorm'); }
        const c = camp();
        if (c && c.fuel > 0 && chance(0.25)) { c.fuel = 0; c.outAt = S.elapsed; }
      }
    },
    sinkhole(D, env, dt) {
      D.t += dt;
      if (D.phase === 'crack') {
        // A few seconds of rumbling: only the quickest (or those who read the land well) get clear in time
        if (!D.rumbled) { D.rumbled = true; S.quake = { until: S.elapsed + D.fallAt, mag: 0.35 }; }
        if (chance(dt / 4)) for (const v of S.villagers) if (Math.abs(v.x - D.x) < D.r + 10 && chance(0.15 + 0.5 * know(v, 'weather'))) scatter(v, D.x, D.r + 30);
        if (D.t > D.fallAt) {
          D.phase = 'fall';
          const W = S.world, x0 = D.x;
          // The ground drops away into a steep pit
          for (let dx = -D.r; dx <= D.r; dx++) {
            const x = x0 + dx;
            if (x < 1 || x >= W.W - 1 || W.water[x]) continue;
            const k = 1 - Math.pow(Math.abs(dx) / D.r, 4);
            W.ground[x] = Math.min(176, W.ground[x] + Math.round(D.depth * k));
          }
          W.ver++;
          W.nodes = W.nodes.filter((n) => Math.abs(n.x - x0) > D.r + 1);
          S.quake = { until: S.elapsed + 8, mag: 1.2 };
          let lost = 0;
          for (const b of S.buildings.slice()) {
            if (b.ruin) continue;
            const d = Math.abs(b.x - x0) - b.w / 2;
            if (d < D.r * 0.6) { if (damage(b, 5, 'fell into the sinkhole')) lost++; }
            else if (d < D.r + 8) damage(b, 0.35, 'was cracked by the sinkhole');
          }
          for (const a of S.animals.slice()) if (Math.abs(a.x - x0) < D.r) killAnimal(a, 'the sinkhole');
          for (const v of S.villagers.slice()) {
            if (v.under) continue;
            const d = Math.abs(v.x - x0);
            if (d < D.r) { hurt(v, 30 + rnd() * 50, 'falling into a sinkhole'); if (v.alive) setTask(v, { type: 'flee', from: -1, x: x0 + (v.x < x0 ? -1 : 1) * (D.r + 20) }); }
            else if (d < D.r + 60) scatter(v, x0, 50);
          }
          fxEvent({ type: 'collapse', x: x0 }); fxEvent({ type: 'collapse', x: x0 - D.r / 2 }); fxEvent({ type: 'collapse', x: x0 + D.r / 2 });
          const [lo2, hi2] = townSpan();
          const where = x0 > lo2 - 30 && x0 < hi2 + 30 ? `in ${S.townName}` : `${x0 < lo2 ? 'out west' : 'out east'} of ${S.townName}`;
          log(`Without warning the ground gives way! A huge sinkhole opens up ${where}${lost ? ` and swallows ${lost} building${lost > 1 ? 's' : ''}` : ''}.`, 'big');
          D.until = S.elapsed + HOUR;
        }
      }
    },
    meteor(D, env, dt) {
      D.t += dt;
      if (D.phase === 'warn') {
        if (D.t > 30) { D.phase = 'fall'; D.t = 0; log('It is falling! A great burning star tears across the sky!', 'big'); S.quake = { until: S.elapsed + 12, mag: 0.4 }; }
        return;
      }
      if (D.phase === 'hit') {
        // Embers keep starting small fires around the crater for a while
        if (S.elapsed - D.hitAt < 2 * HOUR && chance(dt / 90)) {
          const n = S.world.nodes.find((q) => (q.type === 'tree' || q.type === 'bush') && !q.burnt && !(q.fire > 0) && Math.abs(q.x - D.x) < 140 && chance(0.3));
          if (n) igniteTree(n, 900 + rnd() * 1200);
        }
        return;
      }
      if (D.phase !== 'fall' || D.t < 12) return;
      D.phase = 'hit';
      D.hitAt = S.elapsed;
      const W = S.world, x0 = D.x;
      S.quake = { until: S.elapsed + 16, mag: 2.4 };
      // Carve a crater
      for (let dx = -22; dx <= 22; dx++) {
        const x = x0 + dx;
        if (x < 0 || x >= W.W || W.water[x]) continue;
        const k = 1 - (dx / 22) * (dx / 22);
        W.ground[x] = Math.min(178, W.ground[x] + Math.round(11 * k));
        if (Math.abs(dx) > 18 && Math.abs(dx) < 23) W.ground[x] -= 2;
      }
      W.ver++;
      if (!W.scorch) W.scorch = new Array(W.W).fill(0);
      for (let dx = -60; dx <= 60; dx++) { const x = x0 + dx; if (x >= 0 && x < W.W) W.scorch[x] = Math.max(W.scorch[x], Math.round(6 * (1 - Math.abs(dx) / 60))); }
      W.nodes = W.nodes.filter((n) => Math.abs(n.x - x0) > 26);
      // Trees near the blast are flattened; further out they catch fire
      for (const n of W.nodes) {
        const d = Math.abs(n.x - x0);
        if (n.type === 'tree' && d < 55) { n.amt = 0; n.grow = 0.2; n.burnt = true; n.fr = 0; }
        else if ((n.type === 'tree' || n.type === 'bush') && d < 130 && chance(d < 90 ? 0.8 : 0.4)) igniteTree(n, 1200 + rnd() * 2400);
      }
      for (const b of S.buildings.slice()) {
        if (b.ruin) continue;
        const d = Math.abs(b.x - x0) - b.w / 2;
        if (d < 22) damage(b, 5, 'was flattened by the falling star');
        else if (d < 80) { damage(b, 0.5 * (1 - d / 80) + 0.1, 'was wrecked by the blast'); if (!b.ruin && chance(0.6) && b.type !== 'field') b.fire = Math.max(b.fire || 0, 0.9); }
      }
      for (const a of S.animals.slice()) if (Math.abs(a.x - x0) < 60) killAnimal(a, 'the falling star');
      for (const v of S.villagers.slice()) {
        const d = Math.abs(v.x - x0);
        if (d < 70) { v.x += (v.x < x0 ? -1 : 1) * 20; hurt(v, 70 * (1 - d / 70) + 10, 'the falling star'); }
        else if (d < 260) scatter(v, x0, 60);
      }
      fxEvent({ type: 'impact', x: x0 });
      S.knowledge += 600;
      log(`The falling star slams into the earth near ${S.townName}, leaving a smoking crater!`, 'big');
    },
  };

  // ----- Slow crises -----
  function startCrisis(type, env) {
    S.events.crisis = dayNo();
    const C = S.crisis = { type, label: CRISES[type].label, start: S.elapsed, until: S.elapsed + ri(7, 12) * DAY };
    const town = S.townName;
    if (type === 'drought') {
      S.drought = true; S.tempShift = 5;
      C.until = S.elapsed + ri(14, 26) * DAY;
      S.heat = (S.heat || 0) + 3;
      S.weather = { type: 'clear', until: S.elapsed + 12 * HOUR, forceSnow: false };
      log(`The rains have failed. A drought grips ${town}.`, 'big');
    } else if (type === 'plague') {
      S.plague = true;
      C.until = S.elapsed + ri(6, 9) * DAY;
      const vs = S.villagers.filter((v) => !v.sick);
      for (let i = 0; i < Math.min(3, vs.length); i++) { const v = pick(vs); v.sick = { name: 'the plague', sev: 3, tended: false, med: false }; }
      log(`A plague has come to ${town}. People fall sick in their beds.`, 'big');
    } else if (type === 'locusts') {
      const side = chance(0.5) ? -1 : 1;
      C.until = S.elapsed + 3 * DAY;
      C.x = townX() + side * 700; C.dir = side; C.ate = 0; C.stole = false; C.tx = null; C.on = null;
      log(`A black cloud on the horizon: locusts are coming for the crops of ${town}!`, 'big');
    } else if (type === 'longwinter') {
      S.tempShift = -8;
      C.until = S.elapsed + ri(12, 20) * DAY;
      S.weather = { type: 'rain', until: S.elapsed + 10 * HOUR, forceSnow: true };
      log(`A bitter winter settles over ${town} and will not let go.`, 'big');
    } else if (type === 'heatwave') {
      S.tempShift = 9;
      C.until = S.elapsed + ri(4, 7) * DAY;
      S.heat = (S.heat || 0) + 3;
      S.weather = { type: 'clear', until: S.elapsed + 12 * HOUR, forceSnow: false };
      log(`A scorching heatwave settles over ${town}. The creek runs low and tempers fray.`, 'big');
    } else if (type === 'blight') {
      S.blight = true;
      for (const b of S.buildings) if (b.type === 'field' && b.crop && b.crop.stage >= 2) { b.crop.stage = 1; b.crop.g = 0; }
      log(`A grey rot spreads through the fields of ${town}. The crops are failing.`, 'big');
    }
  }
  function endCrisis() {
    const C = S.crisis;
    const town = S.townName;
    const M = {
      drought: `At last the rain returns to ${town}. The drought is over.`,
      plague: `The plague has run its course in ${town}.`,
      locusts: `The locusts have moved on.`,
      longwinter: `The long winter finally breaks. Meltwater runs through ${town}.`,
      blight: `The blight has passed. Healthy shoots return to the fields.`,
      heatwave: `The heatwave finally breaks. A cool breeze blows through ${town}.`,
    };
    log(M[C.type], 'big');
    if (C.type === 'drought') S.weather = { type: 'storm', until: S.elapsed + 4 * HOUR, forceSnow: false };
    S.crisis = null; S.drought = false; S.plague = false; S.blight = false; S.tempShift = 0;
  }
  // The swarm drifts about, settles on a field (or berry bushes and fruit trees), eats it down, then lifts off
  // and looks for the next. Farmers can drive it off by running about and waving their arms.
  function swarmStep(C, dt) {
    if (C.leaving) {
      C.x += C.dir * 0.5 * dt; C.low = false;
      if (Math.abs(C.x - townX()) > 1000) C.until = Math.min(C.until, S.elapsed);
      return;
    }
    const field = C.on && bById(C.on);
    if (field && field.crop && field.crop.stage > 0) {
      C.low = true;
      C.x += (field.x + Math.sin(S.elapsed / 40) * field.w * 0.4 - C.x) * Math.min(1, dt * 0.05);
      field.crop.g = Math.max(0, field.crop.g - dt / 1500);
      if (field.crop.stage === 3) field.crop.stage = 2;
      C.eat = (C.eat || 0) + dt;
      if (field.crop.g <= 0 || C.eat > 2400) {
        field.crop.stage = 0; field.crop.g = 0; C.ate++;
        log('The locusts strip a field bare and lift off again.', 'bad');
        C.on = null; C.eat = 0;
      }
      return;
    }
    C.on = null; C.low = false;
    // Look for the next meal: fields first, then bushes and fruit trees
    if (C.tx == null || Math.abs(C.x - C.tx) < 6) {
      const f = S.buildings.filter((b) => b.type === 'field' && isOn(b) && b.crop && b.crop.stage > 0).sort((a, b) => Math.abs(a.x - C.x) - Math.abs(b.x - C.x))[0];
      if (f && Math.abs(f.x - C.x) < 6) { C.on = f.id; return; }
      if (f) { C.tx = f.x; C.target = f.id; }
      else {
        const n = S.world.nodes.find((q) => ((q.type === 'bush' && q.amt > 0) || (q.fruit && q.fr > 0)) && Math.abs(q.x - C.x) < 400);
        if (n) C.tx = n.x;
        else if ((C.ate || 0) > 0 || S.elapsed - C.start > DAY) { C.leaving = true; log('The locusts rise in a black cloud and move on.', 'good'); return; }
        else C.tx = clampLand(townX() + (rnd() - 0.5) * 600);
      }
    }
    C.x += Math.sign(C.tx - C.x) * Math.min(Math.abs(C.tx - C.x), 0.35 * dt);
    for (const n of S.world.nodes) {
      if (Math.abs(n.x - C.x) > 18) continue;
      if (n.type === 'bush' && n.amt > 0 && chance(dt / 60)) n.amt--;
      if (n.fruit && n.fr > 0 && chance(dt / 40)) n.fr--;
    }
    if (!C.stole && Math.abs(C.x - stockX()) < 15) { C.stole = true; S.stock.food *= 0.8; log('Locusts swarm into the food stores!', 'bad'); }
  }

  // ----- Raiders -----
  function raiderName() {
    return S.eraIdx >= 7 ? 'thieves' : S.eraIdx >= 5 ? 'outlaws' : S.eraIdx >= 4 ? 'bandits' : 'raiders';
  }
  function spawnRaid() {
    const W = S.world;
    S.events.raid = dayNo();
    const pop = S.villagers.length;
    let n = E.clamp(Math.round((3 + Math.floor(pop / 8)) * Math.sqrt(dif('raids'))), 3, 12);
    n = Math.max(2, Math.round(n * (1 - Math.min(0.6, fx('def') * 0.08))));
    const left = chance(0.5);
    const [lo, hi] = townSpan();
    const x = left ? Math.max(W.landMin + 4, lo - 500) : Math.min(W.landMax - 4, hi + 500);
    S.raid = { n0: n, until: S.elapsed + 4 * HOUR, side: left ? -1 : 1, hurt: 0, era: S.eraIdx, spotted: false };
    for (let i = 0; i < n; i++) {
      S.raiders.push({ id: S.nextId++, x: x + (left ? -1 : 1) * i * 7, hp: 40, dir: left ? 1 : -1, state: 'approach', loot: 0, torch: i === 0 || chance(0.25), hurtT: 0, hit: 0, ph: rnd() * 6, target: null, walk: true, look: makeLook() });
    }
    log(`${n} ${raiderName()} creep towards ${S.townName} under cover of darkness...`, 'bad');
  }
  // Pick a bit of mischief for one raider, preferring places the others aren't already at
  function raidJob(r, R) {
    const busy = S.raiders.filter((o) => o !== r && o.job && !o.job.done).map((o) => o.job.x);
    const spread = (x) => 1 / (1 + busy.filter((bx) => Math.abs(bx - x) < 40).length * 2);
    const opts = [];
    const bs = S.buildings.filter((b) => isOn(b) && BUILD[b.type].kind !== 'wall' && BUILD[b.type].kind !== 'fire');
    for (const b of bs) {
      const near = 1 / (1 + Math.abs(b.x - r.x) / 300);
      if (b.hp > b.maxHp * 0.5) opts.push([{ k: 'smash', b: b.id, x: b.x + (rnd() - 0.5) * b.w * 0.6, dur: 12 + rnd() * 20 }, 0.5 * near * spread(b.x)]);
      if (r.torch && (R.lit || 0) < 2 && BUILD[b.type].kind !== 'field') opts.push([{ k: 'burn', b: b.id, x: b.x }, 0.25 * near * spread(b.x)]);
      if (b.type === 'pen' && b.stock > 0) opts.push([{ k: 'pen', b: b.id, x: b.x }, 0.8 * spread(b.x)]);
    }
    if (!r.loot) opts.push([{ k: 'loot', x: stockX() + (rnd() - 0.5) * 6 }, 0.9 * spread(stockX())]);
    if (S.props.length) { const pr = pick(S.props); opts.push([{ k: 'props', p: pr.id, x: pr.x }, 0.35 * spread(pr.x)]); }
    const prey = S.villagers.filter((q) => !q.under && Math.abs(q.x - r.x) < 160 && !(q.task && q.task.type === 'fight') && !sleepsIn(q));
    if (prey.length) { const q = pick(prey); opts.push([{ k: 'chase', vid: q.id, x: q.x, run: true, at: S.elapsed }, 0.7]); }
    // Or just run whooping through the streets
    const [lo, hi] = townSpan();
    opts.push([{ k: 'roam', x: clampLand(lo + rnd() * (hi - lo)), run: true, dur: 3 + rnd() * 5 }, 0.3]);
    return roulette(opts) || { k: 'roam', x: stockX(), dur: 5 };
  }
  function raidStep(env, dt) {
    const R = S.raid;
    const W = S.world;
    const ws = S.buildings.filter((b) => BUILD[b.type].kind === 'wall' && b.done && !b.ruin).sort((a, b) => a.x - b.x);
    const walls = ws.length >= 2 ? [ws[0], ws[ws.length - 1]] : null;
    const home = stockX();
    const flee = () => { for (const r of S.raiders) if (r.state !== 'escape') r.state = 'escape'; };
    if (R && (S.elapsed > R.until || env.light > 0.35 || R.hurt >= R.n0 * 1.5)) {
      if (!R.fled) { R.fled = true; log(`The ${raiderName()} flee into the night${R.hurt ? ', bruised and beaten' : ''}.`, 'good'); }
      flee();
    }
    const tower = getB('tower') || getB('keep') || getB('police');
    for (const r of S.raiders.slice()) {
      r.hurtT = Math.max(0, r.hurtT - dt);
      r.hit -= dt;
      r.walk = false;
      if (R && !R.spotted && tower && Math.abs(r.x - tower.x) < 260) {
        R.spotted = true;
        log(`The alarm is raised: ${raiderName()} are coming!`, 'bad');
        S.alarm = { x: r.x, until: S.elapsed + 1200 };
      }
      let goal = r.x, speed = 15;
      if (r.state === 'approach' || r.state === 'havoc' || r.state === 'loot') {
        // Havoc: each raider goes off on their own, smashing, burning, stealing and chasing people
        if (!r.job || r.job.done) { r.job = raidJob(r, R); r.t = 0; r.state = 'havoc'; }
        const J = r.job;
        if (J.vid) { const q = vById(J.vid); if (q && q.alive && !q.under) J.x = q.x; else J.done = true; }
        goal = J.x; speed = J.run ? 24 : 16;
        // Shouting and waving their weapons as they go
        if (chance(dt / 10)) r.shout = S.elapsed;
        if (!J.done && Math.abs(J.x - r.x) < 3) {
          r.t += dt;
          const b = J.b && bById(J.b);
          if (J.k === 'smash') {
            if (!b || b.ruin || b.hp < b.maxHp * 0.45) J.done = true;
            else if (chance(dt / 2.5)) { damage(b, 0.006, 'was wrecked by raiders'); fxEvent({ type: 'collapse', x: b.x + (rnd() - 0.5) * b.w * 0.6 }); }
            if (r.t > J.dur) J.done = true;
          } else if (J.k === 'burn') {
            if (b && !b.ruin && !(b.fire > 0) && (R.lit || 0) < 2) {
              b.fire = 0.9; R.lit = (R.lit || 0) + 1;
              log(`${an(raiderName().replace(/s$/, ''))[0].toUpperCase() + an(raiderName().replace(/s$/, '')).slice(1)} sets the ${BUILD[b.type].label.toLowerCase()} on fire!`, 'bad');
            }
            J.done = true;
          } else if (J.k === 'loot') {
            if (r.t > 20) {
              const take = (k, f, max) => { const n = Math.min(max, (S.stock[k] || 0) * f); S.stock[k] -= n; return n; };
              r.loot += take('food', 0.08, 12) + take('goods', 0.1, 10) + take('iron', 0.08, 6) + take('bronze', 0.1, 4) + take('wood', 0.05, 8);
              if (!R.lootLogged) { R.lootLogged = true; log(`The ${raiderName()} are carrying off food and goods!`, 'bad'); }
              J.done = true;
              if (chance(0.5)) r.state = 'escape';
            }
          } else if (J.k === 'pen') {
            if (b && b.stock > 0 && r.t > 6) {
              b.stock -= 1;
              if (!R.penLogged) { R.penLogged = true; log(`Raiders break open the animal pen and the animals bolt into the night!`, 'bad'); }
              J.done = true;
            } else if (r.t > 8) J.done = true;
          } else if (J.k === 'props') {
            const pr = S.props.find((q) => q.id === J.p);
            if (pr && r.t > 5) {
              S.props.splice(S.props.indexOf(pr), 1);
              fxEvent({ type: 'collapse', x: pr.x });
              if (!R.propLogged) { R.propLogged = true; log(`Raiders kick over the ${(PROPS[pr.type] ? PROPS[pr.type].label : 'camp gear').toLowerCase()} and trample the camp.`, 'bad'); }
              J.done = true;
            } else if (!pr) J.done = true;
          } else if (J.k === 'chase') {
            const q = vById(J.vid);
            if (q && r.hit <= 0) { r.hit = 2; hurt(q, 6 + rnd() * 8, `the ${raiderName()}`); if (!q.task || (q.task.type !== 'fight' && q.task.type !== 'flee')) setTask(q, { type: 'flee', from: -1, x: safePlace(q) }); say(q, '!', 3); }
            if (r.t > 6) J.done = true;
          } else if (r.t > (J.dur || 8)) J.done = true;
        }
        // Give up a chase that goes on too long
        if (J.vid && S.elapsed - J.at > 25) J.done = true;
      } else {
        goal = r.x < S.world.W / 2 ? -40 : S.world.W + 40;
        if (R) goal = R.side < 0 ? -40 : S.world.W + 40;
        speed = 20;
      }
      const dg = goal - r.x;
      if (Math.abs(dg) > 0.5) { r.dir = Math.sign(dg); r.x += r.dir * Math.min(Math.abs(dg), speed * dt); r.walk = true; }
      // Walls hold them off until they batter through
      if (walls && r.state !== 'escape') {
        const wl = r.x < walls[0].x + 3 ? walls[0] : r.x > walls[1].x - 3 ? walls[1] : null;
        const inside = r.x > walls[0].x && r.x < walls[1].x;
        if (inside && r.wasOut) {
          const w = r.wasOut < 0 ? walls[0] : walls[1];
          r.x = r.wasOut < 0 ? w.x - 3 : w.x + 3;
          if (chance(dt / 3)) damage(w, 0.01, 'was broken down by raiders');
        }
        if (!inside) r.wasOut = r.x < walls[0].x ? -1 : 1;
        else if (!r.wasOut) r.wasOut = 0;
        void wl;
      }
      // Strike anyone who stands in the way
      if (r.state !== 'escape' && r.hit <= 0) {
        const v = S.villagers.find((o) => Math.abs(o.x - r.x) < 4 && !o.under && ((o.task && o.task.type === 'fight') || chance(0.02)));
        if (v) { r.hit = 2.5; hurt(v, 8 + rnd() * 10, `the ${raiderName()}`); }
      }
      if (r.hp <= 0) {
        S.raiders.splice(S.raiders.indexOf(r), 1);
        if (R) R.hurt += 2;
        S.stock.goods = (S.stock.goods || 0) + r.loot;
        continue;
      }
      if (r.state === 'escape' && (r.x < -30 || r.x > W.W + 30)) S.raiders.splice(S.raiders.indexOf(r), 1);
    }
    if (!S.raiders.length) S.raid = null;
  }
  function raiderNear(v, d) {
    let best = null, bd = d;
    for (const r of S.raiders) { if (r.state === 'escape') continue; const q = Math.abs(r.x - v.x); if (q < bd) { bd = q; best = r; } }
    return best;
  }
  function updateEvents(env, dt) {
    if (S.quake && S.elapsed > S.quake.until) S.quake = null;
    const D = S.disaster;
    if (D) { RUN[D.type](D, env, dt); if (S.disaster === D && S.elapsed > D.until) endDisaster(); }
    const C = S.crisis;
    if (C) {
      if (C.type === 'locusts') swarmStep(C, dt);
      if (S.elapsed > C.until) endCrisis();
    }
    if (S.raidPending && env.isNight && env.sinceSet > 1.5) { S.raidPending = false; spawnRaid(); }
    if (S.raiders.length) raidStep(env, dt);
    else if (S.raid) S.raid = null;
  }

  // ---------- Main step ----------
  function step(dt) {
    campC = undefined; vMap = null; bMap = null;
    fireAny = S.buildings.some((b) => b.fire > 0);
    rampAny = S.villagers.some((o) => o.mad && o.mad.kind === 'rampage');
    S._n = (S._n || 0) + 1;
    S.elapsed += dt;
    if (!S.live) S.clockMs += dt * 1000;
    const env = E.clock.compute(S);
    S._env = env;
    if (env.precip === 'snow') S.snow = Math.min(1, S.snow + dt / (5 * HOUR));
    else if (env.temp > 2) S.snow = Math.max(0, S.snow - dt * (env.temp - 2) / (30 * HOUR));
    if (S.weather.forceSnow && S.elapsed >= S.weather.until) S.weather.forceSnow = false;
    // A fire watcher is only needed in the early days, while people still sleep in the open or in lean-tos
    if (env.isNight && !S.wasNight) {
      const exposed = S.villagers.some((v) => { const h = v.home && bById(v.home); return !h || tierOf(h) <= 1; });
      const cands = S.villagers.filter((v) => age(v) >= 16 && !v.pregnantUntil && v.health > 50);
      cands.sort((a, b) => b.energy - a.energy);
      S.watchId = exposed && cands.length ? cands[S.lastDay % Math.min(3, cands.length)].id : null;
    }
    if (!env.isNight) S.watchId = null;
    // Lookout duty rotates each night unless there's a proper guard
    if (!env.isNight && S.wasNight && S.lookoutId) { const lk = vById(S.lookoutId); if (!lk || !(lk.role && lk.role.k === 'guard')) S.lookoutId = null; }
    S.wasNight = env.isNight;
    if (env.precip === 'rain') S.rainedToday = true;
    S._bear = S.animals.some((a) => a.kind === 'bear');
    // How many people are on each kind of job (for spreading the work around)
    const crowd = (S._crowd = {});
    for (const v of S.villagers) if (v.task) { const k = v.task.type + (v.task.res || ''); crowd[k] = (crowd[k] || 0) + 1; }
    // Lightning in storms (more of it in dry storms)
    if (S.weather.type === 'storm' && chance(dt / (S.weather.dry ? 1800 : 3600))) lightning();
    updateTreeFires(env, dt);
    updateVisitor(env, dt);
    if (S._n % 12 === 0) lookoutStep(env);
    // An angry swarm stings anyone who wanders close
    if (S.swarm) {
      if (S.elapsed > S.swarm.until) S.swarm = null;
      else if (S._n % 8 === 0) for (const v of S.villagers) if (Math.abs(v.x - S.swarm.x) < 25 && !v.under && chance(0.1)) { sting(v, 1 + rnd() * 3); if (!(v.task && v.task.type === 'flee')) setTask(v, { type: 'flee', from: -1, x: safePlace(v, S.swarm.x) }); }
    }

    updateBuildings(env, dt);
    const k0 = S.knowledge;
    const vs = S.villagers.slice();
    for (const v of vs) if (v.alive) updateVillager(v, env, dt);
    if (S.knowledge > k0) S.knowledge = k0 + (S.knowledge - k0) * (1 + fx('know'));
    updateEvents(env, dt);
    updateAnimals(env, dt);
    updatePacks(env, dt);
    updateFlood(dt);
    updateMerchant(env, dt);
    if (S.funeral && S.elapsed > S.funeral.until) S.funeral = null;

    S.plannerT -= dt;
    if (S.plannerT <= 0 || (!camp() && S.stock.wood >= 5)) { S.plannerT = 600; planner(); }
    const hr = Math.floor(S.elapsed / HOUR);
    if (hr !== S.lastHour) { S.lastHour = hr; hourly(env); assignRoles(); }
    const dy = Math.floor(S.elapsed / DAY);
    if (dy !== S.lastDay) { S.lastDay = dy; daily(env); }
    if (S.collapseAt && S.elapsed >= S.collapseAt) { S.collapseAt = null; if (E.onCollapse) E.onCollapse(); }
  }

  function newState(seed, settings, opts) {
    opts = opts || {};
    const world = E.world.generate(seed, opts.biome);
    world.treeTarget = Math.round(world.nodes.filter((n) => n.type === 'tree').length * 1.15);
    S = {
      version: 4, seed, rng: (seed ^ 0x5bd1e995) | 0, world, elapsed: 0, clockMs: Date.now(), live: true,
      settings: Object.assign({ lat: -16.92, lon: 145.77, daysPerSeason: 7, seasonMode: 'game', difficulty: 'hard' }, settings || {}),
      nextId: 1, villagers: [], dead: [], buildings: [], props: [], animals: [], packs: [], wolves: [], traps: [],
      stock: { wood: 2, firewood: 0, food: 8, cooked: 0, water: 6, stone: 0, ore: 0, bronze: 0, hides: 0, goods: 0, herbs: 0, wool: 0, wax: 0, iron: 0, coal: 0, fibre: 0 },
      corpses: [], spare: [], burning: [], heat: 0, visitor: null, brawl: null, favId: null, rainedToday: false,
      faiths: [], history: [], lookoutId: null, muster: null, culture: null,
      knowledge: 0, techs: {}, eraIdx: 0, plan: null, propPlan: null, townName: null, chronicle: [],
      weather: { type: 'clear', until: 4 * HOUR, forceSnow: false }, snow: 0, flood: null,
      stats: { births: 0, deaths: 0, wolvesKilled: 0, peakPop: 0, founded: null },
      pastTowns: opts.pastTowns || [], attempt: opts.attempt || 1,
      lastHour: 0, lastDay: 0, lastSeason: 0, lastYear: 1, plannerT: 0, collapseAt: null,
      watchId: null, wasNight: false, festivalUntil: 0, alarm: null, items: {}, graves: [], burialX: null, funeral: null, merchant: null,
      events: {}, disaster: null, crisis: null, raid: null, raiders: [], raidPending: false, tempShift: 0, power: null,
    };
    S.culture = makeCulture();
    const n = ri(3, 5);
    const fam = E.names.surname(rnd, world.culture, null, 'M');
    const cx = world.centerX;
    const a = makeVillager({ sex: 'M', ageYears: ri(20, 34), x: cx - 10 + rnd() * 20, surname: fam });
    const b = makeVillager({ sex: 'F', ageYears: ri(19, 32), x: cx - 10 + rnd() * 20, surname: fam });
    a.partner = b.id; b.partner = a.id;
    for (let i = 2; i < n; i++) makeVillager({ ageYears: ri(16, 45), x: cx - 20 + rnd() * 40 });
    S.stats.peakPop = n;
    for (const k in ANIMALS) if (ANIMALS[k].biomes.indexOf(world.biome) >= 0 && !ANIMALS[k].rare) spawnAnimals(k, ANIMALS[k].herd ? 3 : 2);
    S._env = E.clock.compute(S);
    log(`A band of ${n} wanderers arrives in the ${E.BIOMES[world.biome].label.toLowerCase()}.`, 'big');
    return S;
  }

  function describe(v) {
    const t = v.task;
    if (!t) return 'Thinking';
    const R = {
      wood: ['Heading to a tree', 'Chopping wood', 'Hauling wood'], food: ['Looking for berries', 'Picking berries', 'Carrying food'],
      stone: ['Heading to the rocks', 'Quarrying stone', 'Hauling stone'], ore: ['Heading to the rocks', 'Mining ore', 'Hauling ore'],
    };
    const bl = (id) => { const b = bById(id); return b ? BUILD[b.upgrading || b.type].label.toLowerCase() : 'building'; };
    switch (t.type) {
      case 'sleep': return t.phase ? 'Sleeping' : 'Going to bed';
      case 'evening': return S.festivalUntil > S.elapsed ? 'Dancing round the fire' : 'Chatting by the fire';
      case 'watch': return 'Keeping the night watch';
      case 'eat': return 'Eating';
      case 'drink': return 'Having a drink';
      case 'forage': return 'Snacking on berries';
      case 'warm': return 'Warming up by the fire';
      case 'gather': {
        if (t.phase === 1 && t.hand) return t.res === 'wood' ? 'Gathering fallen branches' : 'Collecting loose stones';
        if (t.phase === 1 && t.res === 'wood') { const n = nById(t.node); return n && !n.felled ? 'Chopping down a tree' : 'Cutting up a fallen tree'; }
        return (R[t.res] || [])[t.phase] || 'Gathering';
      }
      case 'gear': return t.spare ? 'Taking a hand-me-down tool' : t.phase === 2 ? (GEAR[t.k] ? GEAR[t.k].verb : 'Making a tool') : `Off to make ${an((GEAR[t.k] || { label: 'tool' }).label.toLowerCase())}`;
      case 'fibre': return t.phase === 3 ? 'Carrying plant fibre' : 'Pulling plant fibre';
      case 'fruit': { const F = E.FRUIT[S.world.biome]; const f = F ? F.fruit : 'fruit'; return t.phase === 2 ? (t.snack ? `Eating ${f} off the tree` : `Picking ${f}`) : t.phase === 3 ? `Carrying ${f} home` : `Off to pick ${f}`; }
      case 'meal': return t.phase === 2 ? `Having ${t.k} with the others` : `Heading to ${t.k}`;
      case 'bury': { const c = byId(S.corpses, t.c); const n = c ? c.name : 'the dead'; return t.phase === 0 ? `Going to fetch ${n}'s body` : t.phase === 2 ? `Carrying ${n} to the graveyard` : `Burying ${n}`; }
      case 'butcher': return t.phase === 2 ? 'Carrying meat home' : 'Butchering a carcass';
      case 'haul': return 'Dragging a rotting carcass away';
      case 'escape': return v.swimming === 2 ? 'Struggling in the floodwater!' : v.swimming ? 'Swimming to safety' : 'Wading out of the flood';
      case 'rescue': return 'Swimming out to save someone!';
      case 'brawl': { const o = vById(t.o); return o ? `Brawling with ${o.name}!` : 'Brawling!'; }
      case 'ko': return 'Knocked out cold';
      case 'cheer': return t.peace ? 'Breaking up the fight' : 'Watching the brawl';
      case 'stroll': { const o = vById(t.with); return o ? (v.court === o.id ? `Courting ${o.name}` : `Out walking with ${o.name}`) : 'Out for a walk'; }
      case 'swim': return 'Swimming in the creek';
      case 'skip': return 'Skimming stones';
      case 'nap': return 'Napping in the shade';
      case 'dig': return t.phase === 3 ? 'Digging in the mine' : t.phase === 1 ? 'Climbing down the shaft' : t.phase === 5 ? 'Climbing out of the mine' : t.phase === 2 ? 'Walking to the rock face' : t.phase === 6 ? 'Hauling rock from the mine' : 'Off to the mine';
      case 'dismantle': return `Taking down the old ${bl(t.b)}`;
      case 'lost': return 'Lost and frightened';
      case 'search': { const c = vById(t.who); return c ? `Searching for ${c.name}` : 'Searching'; }
      case 'trapped': return 'Trapped in the mine!';
      case 'clearmine': return 'Digging through the cave-in';
      case 'ritual': return S.cult ? `Chanting with ${S.cult.name}` : 'Chanting';
      case 'lookout': return t.phase ? 'Keeping lookout from the watchtower' : 'Climbing the watchtower';
      case 'muster': return 'Standing ready to fight';
      case 'shop': { const b = bById(t.b); return b && b.what ? `Shopping for ${b.what}` : 'Shopping'; }
      case 'stargaze': return 'Gazing at the stars';
      case 'raindance': return 'Dancing in the rain';
      case 'drinkalone': return 'Drinking alone';
      case 'shoo': return 'Chasing off the locusts';
      case 'deposit': return 'Dropping off supplies';
      case 'fetchwater': return t.phase === 2 ? 'Carrying water home' : 'Fetching water';
      case 'cook': return 'Cooking';
      case 'chop': return 'Splitting firewood';
      case 'goods': return E.ITEMS[t.what] ? E.ITEMS[t.what].verb : t.verb || 'Making trade goods';
      case 'craft': return t.prop ? `Making a ${PROPS[t.prop].label.toLowerCase()}` : 'Crafting';
      case 'repair': return `Repairing the ${bl(t.b)}`;
      case 'build': { const b = bById(t.b); return b && !b.levelled ? 'Levelling the ground' : `Building the ${bl(t.b)}`; }
      case 'fuel': return 'Tending the fire';
      case 'bucket': return 'Hauling water to the fire!';
      case 'panic': return 'Panicking!';
      case 'flee': return 'Fleeing!';
      case 'fight': return t.villain ? 'Trying to stop the attacker!' : t.raider ? 'Fighting off raiders!' : t.bear ? 'Fighting the bear!' : 'Fighting a wolf!';
      case 'rampage': return 'Attacking people!';
      case 'stalk': return 'Out walking';
      case 'hunt': { const a = aById(t.target); const n = a ? ANIMALS[a.kind].label.toLowerCase() : 'game'; return t.phase === 2 ? `Stalking a ${n}` : t.phase === 4 ? 'Returning from the hunt' : `Hunting ${n}`; }
      case 'fish': return t.phase === 2 ? 'Fishing' : t.phase === 3 ? 'Bringing home fish' : 'Off to fish';
      case 'settrap': return 'Setting a snare';
      case 'checktrap': return 'Checking a snare';
      case 'field': return 'Working the field';
      case 'pond': return 'Netting fish from the pond';
      case 'smelt': return 'Smelting bronze';
      case 'work': { const b = bById(t.b); const J = b && BUILD[b.type].job; return J ? (t.phase ? J.verb : `Off to the ${BUILD[b.type].label.toLowerCase()}`) : 'Working'; }
      case 'outing': { const b = bById(t.b); return b ? `A night out at the ${BUILD[b.type].label.toLowerCase()}` : 'A night out'; }
      case 'shelter': return t.cold ? 'Keeping warm indoors' : S.disaster ? `Sheltering from the ${S.disaster.label}` : 'Taking shelter';
      case 'plant': return 'Planting a tree';
      case 'landscape': { const g = S.world.ground, x = t.x; return x != null && x > 12 && g[x] - Math.max(g[x - 12], g[x + 12]) >= 2 ? 'Filling in a hole' : 'Smoothing the ground'; }
      case 'explore': return 'Scouting the land';
      case 'chat': return 'Having a chat';
      case 'story': return 'Telling stories';
      case 'listen': return 'Listening to a story';
      case 'tag': return 'Playing tag';
      case 'idle': return t.mode === 'sit' ? 'Sitting by the fire' : 'Wandering';
      case 'lookabout': return 'Looking around their new home';
      case 'firestart': return 'Trying to make fire';
      case 'play': return 'Playing';
      case 'rest': return `Sick in bed with ${v.sick ? v.sick.name : 'an illness'}`;
      case 'mourn': return S.funeral ? `Mourning ${S.funeral.name}` : 'Mourning';
      case 'school': return 'In class';
      case 'recess': return 'Playing at recess';
      case 'duty': return t.verb || 'At work';
      case 'teach': return 'Teaching the children';
      case 'study': { const b = bById(t.b); return b ? `Studying at the ${BUILD[b.type].label.toLowerCase()}` : 'Studying'; }
      case 'worship': return 'Praying at the shrine';
      case 'heal': { const p2 = vById(t.pt); return p2 ? `Tending to ${p2.name}` : 'Tending the sick'; }
      case 'herbs': return t.phase === 3 ? 'Bringing back herbs' : 'Gathering herbs';
      case 'pen': return 'Tending the animals';
      case 'honey': return 'Collecting honey';
      case 'boat': return t.phase === 2 ? 'Fishing from the boat' : t.phase === 1 ? 'Rowing out to sea' : t.phase === 3 ? 'Rowing home' : 'Heading to the boat';
      case 'trade': return 'Trading with the merchant';
    }
    return t.type;
  }

  function pickAt(wx, wy) {
    let best = null, bd = 1e9;
    const consider = (list, kind, h) => {
      for (const e of list) {
        const gy = groundY(e.x);
        const d = Math.abs(e.x - wx);
        const hh = typeof h === 'function' ? h(e) : h;
        if (d <= 6 && wy >= gy - hh - 3 && wy <= gy + 3 && d < bd) { bd = d; best = { kind, id: e.id }; }
      }
    };
    consider(S.villagers.filter((v) => !v.under), 'villager', (v) => (age(v) < 12 ? 9 : 13));
    consider(S.wolves, 'wolf', 10);
    consider(S.animals, 'animal', (a) => (a.kind === 'bear' ? 14 : 9));
    consider(S.corpses, 'corpse', 5);
    if (S.visitor) consider([S.visitor], 'visitor', 13);
    if (best) return best;
    // Miners underground
    for (const v of S.villagers) {
      if (!v.under) continue;
      const b = v.task && bById(v.task.b);
      if (!b || !b.tunnel) continue;
      if (Math.abs(v.x - wx) <= 6 && wy >= b.tunnel.y - 14 && wy <= b.tunnel.y + 2) return { kind: 'villager', id: v.id };
    }
    for (const b of S.buildings) {
      const gy = groundY(b.x);
      if (Math.abs(b.x - wx) <= b.w / 2 + 1 && wy >= gy - 24 && wy <= gy + 3) return { kind: 'building', id: b.id };
    }
    if (S.merchant && Math.abs(S.merchant.x - wx) <= 6) return { kind: 'merchant', id: S.merchant.id };
    for (const gr of S.graves) if (Math.abs(gr.x - wx) <= 2 && wy >= groundY(gr.x) - 7 && wy <= groundY(gr.x) + 3) return { kind: 'grave', id: gr.id };
    for (const p of S.props) {
      const gy = groundY(p.x);
      if (Math.abs(p.x - wx) <= PROPS[p.type].w / 2 + 2 && wy >= gy - 14 && wy <= gy + 3) return { kind: 'prop', id: p.id };
    }
    return null;
  }

  // Debug hooks
  const debug = {
    wolves() { if (S._env && S._env.light > 0.25) { log('(debug) Wolves only hunt at night. Jump to dusk or midnight first.'); return; } spawnPack(true); },
    fire() {
      const c = S.buildings.filter((b) => b.done && !b.ruin && BUILD[b.type].kind === 'home' && !(b.fire > 0));
      if (c.length) { const b = pick(c); ignite(b, 'A stray spark'); b.fire = 1.2; } else log('(debug) No homes to set on fire yet.');
    },
    putout() { const c = camp(); if (c && c.done) { c.fuel = 0; c.outAt = S.elapsed; log('(debug) The campfire goes out.', 'bad'); } },
    flood() { if (!S.flood) startFlood(); },
    weather(type) { S.weather = { type, until: S.elapsed + 6 * HOUR, forceSnow: false }; },
    snow() { S.weather = { type: 'rain', until: S.elapsed + 8 * HOUR, forceSnow: true }; },
    birth() {
      const f = S.villagers.find((v) => v.sex === 'F' && v.partner && age(v) >= 16) || S.villagers.find((v) => v.sex === 'F' && age(v) >= 16);
      if (!f) { log('(debug) No adult woman to give birth.'); return; }
      f.babyFather = f.partner;
      giveBirth(f);
    },
    migrants() { arriveMigrants(ri(1, 3)); },
    kill() { if (S.villagers.length) die(pick(S.villagers), 'mysterious causes'); },
    heal() { for (const v of S.villagers) { v.health = 100; v.hunger = 100; v.thirst = 100; v.energy = 100; v.warmth = 100; } },
    extinguish() { for (const b of S.buildings) b.fire = 0; },
    festival() { festival('for no reason at all'); },
    herd() { spawnAnimals(ANIMALS.deer.biomes.indexOf(S.world.biome) >= 0 ? 'deer' : 'rabbit', 3, stockX() + 120); log('(debug) Animals appear nearby.'); },
    decay() { for (const b of S.buildings) if (b.done && !b.ruin) b.hp = Math.min(b.hp, b.maxHp * 0.45); log('(debug) Buildings weathered.'); },
    era() {
      const next = E.ERAS[S.eraIdx + 1];
      if (!next) { log('(debug) Already in the last age.'); return; }
      for (const k in TECH) if (E.ERAS.findIndex((e) => e.id === TECH[k].era) <= S.eraIdx + 1) S.techs[k] = true;
      S.eraIdx++;
      S.stock.iron = Math.max(S.stock.iron || 0, 40); S.stock.stone = Math.max(S.stock.stone, 120); S.stock.wood = Math.max(S.stock.wood, 120);
      S.stock.goods = Math.max(S.stock.goods || 0, 60); S.stock.coal = Math.max(S.stock.coal || 0, 40);
      S._fxc = null;
      log(`(debug) Jumped to the ${next.label}.`, 'big');
    },
    give(res, n) { S.stock[res] = (S.stock[res] || 0) + n; },
    sick() { const v = pick(S.villagers.filter((o) => !o.sick)); if (v) { v.sick = { name: pick(ILLNESS), sev: 2, tended: false, med: false }; log(`(debug) ${v.name} falls ill with ${v.sick.name}.`, 'bad'); } },
    merchant() { if (!S.merchant) merchantArrives(); },
    starve() { S.stock.food = 0; S.stock.cooked = 0; log('(debug) The food stores are empty.', 'bad'); },
    items() { for (const k in E.ITEMS) S.items[k] = E.ITEMS[k].per * S.villagers.length; log('(debug) Every craft item stocked.'); },
    knowledge(n) { S.knowledge += n; learnTech(); },
    techs() { for (const k in TECH) if (E.eraIndex(TECH[k].era) <= 1) S.techs[k] = true; S.eraIdx = Math.max(S.eraIdx, 1); log('(debug) All Stone and Bronze Age tech unlocked.'); },
    disaster(type) {
      if (NATURAL[type]) { if (S.disaster) endDisaster('(debug) Cleared the current disaster.'); startDisaster(type, S._env); }
      else if (CRISES[type]) { if (S.crisis) endCrisis(); startCrisis(type, S._env); }
      else if (type === 'raid') { if (!S._env.isNight) { log('(debug) Raiders only come at night. Jump to midnight first.'); return; } spawnRaid(); }
    },
    build(type) {
      const d = BUILD[type];
      if (!d) return null;
      const x = d.near === 'creek' ? creekSpot(d.w) : d.near === 'coast' ? S.world.landMax - Math.ceil(d.w / 2) - 8 : findSpot(d.w, d.dist || 64);
      if (x == null) return null;
      const b = addBuilding(type, x);
      b.levelled = true;
      completeBuilding(b);
      return b;
    },
    murder() { const v = pick(S.villagers.filter((o) => age(o) >= 17 && !o.mad)); if (v) { startMadness(v, 'killer'); v.mad.next = S.elapsed; v.mad.known = true; log(`(debug) ${v.name} will kill tonight.`); } },
    rampage() { const v = pick(S.villagers.filter((o) => age(o) >= 17 && !o.mad)); if (v) startMadness(v, 'rampage'); },
    difficulty(d) { if (DIFF[d]) { S.settings.difficulty = d; log(`(debug) Difficulty set to ${d}.`); } },
    endEvents() { if (S.disaster) endDisaster('(debug) Disaster ended.'); if (S.crisis) endCrisis(); for (const r of S.raiders) r.state = 'escape'; },
    events: () => Object.keys(NATURAL).concat(Object.keys(CRISES), ['raid']),
    lightning() { const [lo, hi] = townSpan(); lightning(lo + rnd() * (hi - lo)); },
    hail() { S.weather = { type: 'storm', until: S.elapsed + HOUR, forceSnow: false, hail: true }; log('(debug) Hail.'); },
    bigflood() { if (S.flood) S.flood = null; startFlood(true); },
    bear: () => spawnBear(),
    bigherd: () => greatHerd(),
    minstrel: () => visitor('minstrel'),
    lostchild() { const k = S.villagers.filter((v) => age(v) >= 4 && age(v) < 12); if (k.length) loseChild(pick(k)); else log('(debug) No children to lose.'); },
    collapse() { const b = S.buildings.find((q) => q.type === 'mineshaft' && q.tunnel); if (b) mineCollapse(b); else log('(debug) No mine shaft yet.'); },
    brawl() {
      const vs = S.villagers.filter((v) => age(v) >= 16);
      if (vs.length < 2) return;
      const a = pick(vs), b = pick(vs.filter((o) => o !== a));
      b.x = a.x + 3; a.drunk = b.drunk = 70;
      S.brawl = { a: a.id, b: b.id, x: a.x, start: S.elapsed };
      setTask(a, { type: 'brawl', o: b.id }); setTask(b, { type: 'brawl', o: a.id });
      log(`(debug) ${a.name} and ${b.name} start brawling.`, 'bad');
      for (const q of S.villagers) if (q !== a && q !== b && age(q) >= 12 && Math.abs(q.x - a.x) < 80) setTask(q, { type: 'cheer' });
    },
    heat() { S.heat = 8; log('(debug) A long dry spell.'); },
    explode() {
      const b = S.buildings.find((q) => isOn(q) && RISKY[q.type]);
      if (!b) { log('(debug) Nothing that can explode yet (power station, coal mine, works, bloomery).'); return; }
      const keep = RISKY[b.type]; RISKY[b.type] = 1; industrialAccidents(); RISKY[b.type] = keep;
    },
    rats() { S.stock.food += 0; const k = 0.5; S.stock.food *= 1 - k; S.stock.cooked *= 1 - k; log('Rats got into the food stores! About half of the food is spoiled.', 'bad'); },
    lonely() { const v = pick(S.villagers.filter((o) => age(o) >= 16)); if (v) { v.social = 0; v.lonely = 4; v.mood = 15; log(`(debug) ${v.name} is lonely and miserable.`); } },
    faith() { const v = pick(S.villagers.filter((o) => age(o) >= 14)); if (v) foundFaith(v, 'had a sudden vision'); },
    cult() {
      if (S.cult) { log('(debug) There is already a cult.'); return; }
      if (S.villagers.filter((v) => age(v) >= 16).length < 7) { log('(debug) A cult needs at least 7 adults.'); return; }
      S.lastCult = -1e12;
      for (let i = 0; i < 2000 && !S.cult; i++) cultDaily(S._env);
    },
    // Terrain tool: shape the land at world x (y is where the click was, for water level). r: brush radius.
    terrain(x, y, mode, r) {
      const W = S.world, g = W.ground;
      x = Math.round(x); r = Math.max(1, r | 0);
      const lo = Math.max(2, x - r), hi = Math.min(W.W - 3, x + r);
      if (mode === 'raise' || mode === 'lower') {
        for (let xx = lo; xx <= hi; xx++) {
          const k = 1 - Math.abs(xx - x) / (r + 1);
          const d = Math.max(1, Math.round(k * 2));
          g[xx] = E.clamp(g[xx] + (mode === 'raise' ? -d : d), 30, E.VIEW_H - 2);
          if (W.water[xx] && g[xx] <= W.water[xx]) W.water[xx] = 0;
        }
      } else if (mode === 'flatten') {
        const target = g[x];
        for (let xx = lo; xx <= hi; xx++) g[xx] += Math.sign(target - g[xx]);
      } else if (mode === 'water') {
        // Fill the dip under the click up to the clicked height, as long as it is a closed basin
        const level = Math.round(Math.min(y, g[x] - 1));
        if (g[x] <= level) { log('(debug) Click lower down, inside a dip, to add water.'); return; }
        let a = x, b = x;
        while (a > 2 && g[a - 1] > level && x - a < 400) a--;
        while (b < W.W - 3 && g[b + 1] > level && b - x < 400) b++;
        if (g[a - 1] > level || g[b + 1] > level) { log('(debug) The water would run away: make a dip with banks on both sides first.'); return; }
        for (let xx = a; xx <= b; xx++) W.water[xx] = Math.min(W.water[xx] || 999, level);
        const mid = Math.round((a + b) / 2);
        if (W.waterSpots.indexOf(a - 2) < 0) { W.waterSpots.push(a - 2, b + 2); W.fishSpots.push(a - 2); }
        void mid;
      } else if (mode === 'dry') {
        for (let xx = lo; xx <= hi; xx++) if (xx < W.landMax) W.water[xx] = 0;
      }
      W.ver++;
      S._land = null;
    },
    gear() { for (const v of S.villagers) if (age(v) >= 14) { equip(v, { k: 'stoneaxe', d: 40 }); equip(v, { k: 'spear', d: 40 }); equip(v, { k: 'stonepick', d: 40 }); } log('(debug) Everyone has stone gear.'); },
    fruit() { for (const n of S.world.nodes) if (n.fruit && n.grow >= 1) n.fr = 6; log('(debug) The fruit trees are full.'); },
  };

  E.sim = {
    BUILD, TECH, PROPS, ANIMALS, itemRatio: (k) => itemRatio(k),
    fx: (k) => fx(k), powered: (b) => powered(b), techCost: (t) => techCost(t), strain: () => strain(), raiderName: () => raiderName(), roleLabel: (v) => roleLabel(v),
    get state() { return S; },
    newState, step, age, describe, debug, capacity, waterCap: () => waterCap(),
    pick: pickAt,
    floodDepth: (x) => floodDepth(x),
    note(text) { log(text, 'info'); },
    serialize() {
      S.savedAt = Date.now();
      return JSON.stringify(S, (k, v) => (k.charAt(0) === '_' ? undefined : v));
    },
    load(json) {
      const o = JSON.parse(json);
      if (!o || (o.version !== 3 && o.version !== 4)) throw new Error('Save is from an older version');
      S = o;
      S.version = 4;
      for (const k of ['iron', 'coal', 'goods']) if (S.stock[k] == null) S.stock[k] = 0;
      if (!S.events) S.events = {};
      if (!S.raiders) S.raiders = [];
      if (!S.settings.difficulty) S.settings.difficulty = 'hard';
      // Older saves: add the newer systems, and hand out gear to match what the town already knew
      for (const k of ['corpses', 'spare', 'burning', 'faiths', 'history']) if (!S[k]) S[k] = [];
      if (!S.culture) S.culture = makeCulture();
      for (const v of S.villagers) {
        if (!v.know) { v.know = startKnow(Math.max(1, age(v)), false); if (age(v) >= 10) v.know.fire = Math.max(v.know.fire, 0.7); }
        if (v.pace == null) { v.pace = 0.82 + rnd() * 0.36; v.nerve = rnd(); v.stamina = 0.85 + rnd() * 0.3; }
      }
      for (const v of S.villagers) { if (!v.quirks) v.quirks = randQuirks(); if (v.coins == null) v.coins = 2; if (v.lonely == null) v.lonely = 0; }
      if (S.stock.fibre == null) S.stock.fibre = 6;
      if (S.heat == null) S.heat = 0;
      for (const n of S.world.nodes) if (n.type === 'tree' && n.fruit === undefined) { E.world.fruitFor(n, S.world.biome, S.seed); if (!n.fruit) n.fruit = null; }
      for (const n of S.world.nodes) if (n.meteorite) n.amt = 0;
      S.world.nodes = S.world.nodes.filter((n) => !n.meteorite);
      for (const v of S.villagers) {
        if (!v.rel) v.rel = {};
        if (v.social == null) v.social = 70;
        if (v.swim == null) v.swim = rnd() * 0.8;
        if (v.breath == null) v.breath = 100;
        if (!v.gear) {
          v.gear = {};
          if (age(v) >= 14) {
            const best = (slot) => Object.keys(GEAR).filter((k) => GEAR[k].slot === slot && (!GEAR[k].tech || S.techs[GEAR[k].tech])).sort((a, b) => GEAR[b].tier - GEAR[a].tier)[0];
            for (const slot of ['axe', 'weapon']) { const k = best(slot); if (k) v.gear[slot] = { k, d: GEAR[k].dur }; }
            if (v.role && v.role.k === 'quarrier') { const k = best('pick'); if (k) v.gear.pick = { k, d: GEAR[k].dur }; }
          }
        }
      }
      // Palisades and walls have been taken out of the game
      S.buildings = S.buildings.filter((b) => BUILD[b.type].kind !== 'wall');
      for (const b of S.buildings) if (b.type === 'mineshaft' && b.done && !b.tunnel) b.tunnel = { y: S.world.ground[b.x] + 16, l: 2, r: 2 };
      S._env = E.clock.compute(S);
      return S;
    },
    corpseStage: (c) => corpseStage(c),
    relOf: (a, b) => relOf(a, b),
    emotion: (v) => emotion(v),
    lightOf: (v) => lightOf(v),
    know: (v, k) => know(v, k),
    sleepsIn: (v) => sleepsIn(v),
    quirkLabel: (q) => QUIRKS[q] || q,
    faithOf: (v) => faithOf(v),
  };
})(window.EVO);
