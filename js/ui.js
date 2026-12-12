'use strict';
// UI: layout, camera, touch/mouse input, HUD, inspector, ticker and debug panel.
(function (E) {
  const $ = (s) => document.querySelector(s);
  const SPEEDS = [1, 10, 60, 600, 3600, 21600, 43200, 86400];
  const SPEED_LABEL = { 1: '1x', 10: '10x', 60: '1 min/s', 600: '10 min/s', 3600: '1 h/s', 21600: '6 h/s', 43200: '12 h/s', 86400: '24 h/s' };
  const cam = (E.cam = { x: 0, v: 0, auto: true, focus: null, focusX: null, focusT: 0, manualT: 0 });
  let viewScale = 1;
  let selected = null;
  let inspT = 0, inspAge = 0, hudT = 0, dbgOpen = false, dbgT = 0, lastLogRef = null, tickT = 0;
  let fpsAcc = 0, fpsN = 0, fps = 0;

  function entity(ref) {
    const S = E.sim.state;
    if (!ref) return null;
    const list = { villager: S.villagers, wolf: S.wolves, animal: S.animals, building: S.buildings, prop: S.props, grave: S.graves || [], merchant: S.merchant ? [S.merchant] : [],
      corpse: S.corpses || [], visitor: S.visitor ? [S.visitor] : [] }[ref.kind] || [];
    return list.find((q) => q.id === ref.id) || null;
  }

  // ---------- Layout ----------
  function layout() {
    const stage = $('#stage');
    const rect = stage.getBoundingClientRect();
    const vw = Math.round(E.clamp(E.VIEW_H * rect.width / rect.height, 220, 420));
    E.VIEW_W = vw;
    E.render.resize((vw + 2) * E.render.Z);
    const scale = Math.min(rect.width / vw, rect.height / E.VIEW_H);
    viewScale = scale;
    const cw = Math.floor((vw + 2) * scale), ch = Math.floor(E.VIEW_H * scale);
    for (const id of ['#game', '#overlay']) {
      const c = $(id);
      c.style.width = cw + 'px';
      c.style.height = ch + 'px';
      c.style.left = Math.floor((rect.width - vw * scale) / 2) + 'px';
      c.style.top = Math.floor((rect.height - ch) / 2) + 'px';
    }
    const ov = $('#overlay');
    const dpr = window.devicePixelRatio || 1;
    ov.width = Math.round(cw * dpr);
    ov.height = Math.round(ch * dpr);
  }

  // ---------- Camera ----------

  // Something exciting happening in or close to town (not out on the far edges): the camera cuts to it
  function hotEvent(S) {
    const bs = S.buildings.filter((b) => !b.ruin);
    const lo = bs.length ? Math.min(...bs.map((b) => b.x)) - 120 : S.world.centerX - 200;
    const hi = bs.length ? Math.max(...bs.map((b) => b.x)) + 120 : S.world.centerX + 200;
    const near = (x) => x != null && x > lo && x < hi;
    const D = S.disaster;
    if (D && (D.type === 'sinkhole' || D.type === 'meteor') && near(D.x)) return { key: 'd' + D.type, fn: () => (E.sim.state.disaster ? E.sim.state.disaster.x : null) };
    const mad = S.villagers.find((v) => v.mad && v.mad.kind === 'rampage' && v.task && v.task.type === 'rampage');
    if (mad && near(mad.x)) return { key: 'mad' + mad.id, focus: { kind: 'villager', id: mad.id } };
    const rd = S.raiders.filter((r) => r.state !== 'escape' && near(r.x));
    if (rd.length) { const r = rd[0]; return { key: 'raid', fn: () => { const q = E.sim.state.raiders.find((z) => z.id === r.id) || E.sim.state.raiders[0]; return q ? q.x : null; } }; }
    for (const p of S.packs) {
      if (p.state !== 'chase' && p.state !== 'stalk') continue;
      if (!near(p.x) || !(p.prey && (p.prey.k === 'v' || p.prey.k === 'p'))) continue;
      const w = S.wolves.find((q) => q.pack === p.id);
      if (w) return { key: 'wolf' + p.id, focus: { kind: 'wolf', id: w.id } };
    }
    const bear = S.animals.find((a) => a.kind === 'bear' && near(a.x) && a.angry > S.elapsed);
    if (bear) return { key: 'bear' + bear.id, focus: { kind: 'animal', id: bear.id } };
    const fire = S.buildings.find((b) => b.fire > 0 && !b.ruin);
    if (fire) return { key: 'fire' + fire.id, focus: { kind: 'building', id: fire.id } };
    const drama = S.villagers.find((v) => v.task && (v.task.type === 'rescue' || v.task.type === 'brawl' || v.swimming === 2) && near(v.x));
    if (drama) return { key: 'drama' + drama.id, focus: { kind: 'villager', id: drama.id } };
    return null;
  }
  // Who the camera follows when nothing big is going on: one person who is out and about, preferably in town.
  // It sticks with them for a good while, and only moves on when they go inside, fall asleep or wander far off.
  const INDOOR = { sleep: 1, rest: 1, shelter: 1, ko: 1 };
  function watchable(S, v, lo, hi) {
    if (!v || !v.alive || v.under || v.boat) return false;
    const t = v.task;
    if (t && INDOOR[t.type] && t.phase >= 1) return false;
    if (t && t.phase >= 1 && ['work', 'study', 'school', 'outing', 'teach', 'duty'].indexOf(t.type) >= 0) return false;
    return v.x > lo - 150 && v.x < hi + 150;
  }
  function townRange(S) {
    const bs = S.buildings.filter((b) => !b.ruin);
    return bs.length ? [Math.min(...bs.map((b) => b.x)), Math.max(...bs.map((b) => b.x))] : [S.world.centerX - 100, S.world.centerX + 100];
  }
  function chooseFocus(S) {
    cam.focusT = 60 + Math.random() * 60;
    cam.focusX = null;
    cam.focusFn = null;
    const [lo, hi] = townRange(S);
    // Someone awake and outside, near town. Grown-ups first, then anyone.
    const pool = S.villagers.filter((v) => watchable(S, v, lo, hi));
    const adults = pool.filter((v) => E.sim.age(v) >= 14);
    const list = adults.length ? adults : pool;
    if (list.length) { const v = list[Math.floor(Math.random() * list.length)]; cam.focus = { kind: 'villager', id: v.id }; return; }
    // Everyone's in bed: rest on the middle of town
    const c = S.buildings.find((b) => E.BUILD[b.type].kind === 'fire' && !b.ruin);
    cam.focus = null;
    cam.focusX = c ? c.x : (lo + hi) / 2;
    cam.focusT = 20;
  }
  // Smooth camera: a critically damped spring follows a target that itself moves smoothly.
  function updateCamera(S, rdt) {
    const W = E.VIEW_W, maxX = S.world.W - W;
    if (cam.manualT > 0) { cam.manualT -= rdt; cam.v = 0; }
    let target = null;
    if (selected) { const e = entity(selected); if (e) target = e.x; }
    if (target == null && cam.auto) {
      if (E.app.speed >= 600 && !E.app.paused) {
        // Fast-forward: frame the whole village instead of chasing one person
        const xs = S.villagers.map((v) => v.x).sort((a, b) => a - b);
        target = xs.length ? xs[xs.length >> 1] : S.world.centerX;
      } else {
        cam.focusT -= rdt;
        // Cut to anything exciting nearby, once per event
        cam.hotT = (cam.hotT || 0) - rdt;
        if (cam.hotT <= 0) {
          cam.hotT = 1;
          const h = hotEvent(S);
          if (h && h.key !== cam.hotKey) {
            cam.hotKey = h.key;
            cam.focus = h.focus || null; cam.focusFn = h.fn || null; cam.focusX = null;
            cam.focusT = 30; cam.rush = 3;
          } else if (!h) cam.hotKey = null;
        }
        let fe = entity(cam.focus);
        const evx = cam.focusFn ? cam.focusFn() : null;
        // Following someone who has gone inside, fallen asleep or wandered off: pick someone else (unless it's an event)
        const lost = cam.focus && cam.focus.kind === 'villager' && !cam.hotKey && (() => { const [lo, hi] = townRange(S); return !watchable(S, fe, lo, hi); })();
        if ((!fe && cam.focusX == null && evx == null) || cam.focusT <= 0 || lost) { chooseFocus(S); fe = entity(cam.focus); }
        const evx2 = cam.focusFn ? cam.focusFn() : null;
        target = fe ? fe.x : evx2 != null ? evx2 : cam.focusX != null ? cam.focusX : S.world.centerX;
      }
    }
    if (target != null && cam.manualT <= 0) {
      cam.tx = cam.tx == null ? target : cam.tx + (target - cam.tx) * Math.min(1, rdt * 1.5);
      const desired = E.clamp(cam.tx - W / 2, 0, maxX);
      const k = 0.9, damp = 2 * Math.sqrt(k);
      cam.v += ((desired - cam.x) * k - cam.v * damp) * Math.min(rdt, 0.1);
      // Racing over to an event: a quicker pan than the usual drift
      const gap = desired - cam.x;
      if (cam.rush > 0 && Math.abs(gap) > W * 0.4) {
        // Far away: sweep over fast, covering most of the distance in well under a second, then settle in
        cam.tx = target;
        cam.x += gap * Math.min(1, rdt * 5);
        cam.v = Math.sign(gap) * 45;
      } else if (cam.rush > 0) { cam.rush -= rdt; cam.tx = target; cam.v += (gap * 6 - cam.v * 4) * Math.min(rdt, 0.1); }
      cam.v = E.clamp(cam.v, cam.rush > 0 ? -220 : -45, cam.rush > 0 ? 220 : 45);
      if (Math.abs(desired - cam.x) < 0.05 && Math.abs(cam.v) < 0.05) cam.v = 0;
      cam.x += cam.v * rdt;
    }
    cam.x = E.clamp(cam.x, 0, maxX);
    const zx = cam.x * E.render.Z, frac = zx - Math.floor(zx);
    const shift = `translateX(${(-frac * viewScale / E.render.Z).toFixed(2)}px)`;
    $('#game').style.transform = shift;
    $('#overlay').style.transform = shift;
  }

  // ---------- Input ----------
  // Debug terrain tool: while a mode is picked, click and drag on the scene to shape it
  const terrain = { mode: null, size: 6, last: 0 };
  function worldAt(e) {
    const r = $('#overlay').getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * (E.VIEW_W + 2) + Math.floor(cam.x), (e.clientY - r.top) / r.height * E.VIEW_H];
  }
  function applyTerrain(e, force) {
    const now = performance.now();
    if (!force && now - terrain.last < (terrain.mode === 'water' ? 400 : 70)) return;
    terrain.last = now;
    const [x, y] = worldAt(e);
    E.sim.debug.terrain(x, y, terrain.mode, terrain.size);
  }
  function bindInput() {
    const ov = $('#overlay');
    let down = null;
    ov.addEventListener('pointerdown', (e) => {
      if (terrain.mode) { down = { terrain: true }; ov.setPointerCapture(e.pointerId); applyTerrain(e, true); cam.manualT = 60; return; }
      down = { x: e.clientX, y: e.clientY, cx: cam.x, moved: false };
      ov.setPointerCapture(e.pointerId);
    });
    ov.addEventListener('pointermove', (e) => {
      if (!down) return;
      if (down.terrain) { if (terrain.mode !== 'water') applyTerrain(e); return; }
      const dx = e.clientX - down.x;
      if (Math.abs(dx) > 8 || Math.abs(e.clientY - down.y) > 8) down.moved = true;
      if (down.moved) {
        const r = ov.getBoundingClientRect();
        cam.x = down.cx - dx / r.width * (E.VIEW_W + 2);
        cam.manualT = 60;
      }
    });
    ov.addEventListener('pointerup', (e) => { if (down && down.terrain) { down = null; return; } if (down && !down.moved) tap(e); if (down && down.moved) cam.tx = null; down = null; });
    ov.addEventListener('wheel', (e) => { cam.x += (e.deltaX || e.deltaY) * 0.3; cam.manualT = 60; e.preventDefault(); }, { passive: false });
    window.addEventListener('keydown', onKey);
    $('#gear').addEventListener('click', toggleDebug);
    $('#graphs').addEventListener('click', () => { if (E.chronicle && E.chronicle.isOpen()) E.chronicle.toggle(); E.stats.toggleGraphs(); });
    $('#chron').addEventListener('click', () => { if (E.stats.isOpen()) E.stats.toggleGraphs(); E.chronicle.toggle(); });
    $('#inspector').addEventListener('click', (e) => { if (e.target.classList.contains('x')) closeInspector(); else inspAge = 0; });
  }
  function tap(e) {
    const ov = $('#overlay');
    const r = ov.getBoundingClientRect();
    const gx = (e.clientX - r.left) / r.width * (E.VIEW_W + 2);
    const gy = (e.clientY - r.top) / r.height * E.VIEW_H;
    const hit = E.sim.pick(gx + Math.floor(cam.x), gy);
    if (hit) select(hit); else closeInspector();
  }
  function onKey(e) {
    const tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    const k = e.key, app = E.app;
    if (k === '`' || k === 'F2' || k === 'd') toggleDebug();
    else if (k === ' ') { app.paused = !app.paused; e.preventDefault(); }
    else if (k >= '1' && k <= '8') app.setSpeed(SPEEDS[+k - 1]);
    else if (k === 'l') toggleOpt('labels');
    else if (k === 'b') toggleOpt('needs');
    else if (k === 'n') toggleOpt('nodes');
    else if (k === 'c') toggleOpt('autocam');
    else if (k === 'g') { if (E.chronicle.isOpen()) E.chronicle.toggle(); E.stats.toggleGraphs(); }
    else if (k === 'h') { e.preventDefault(); if (E.stats.isOpen()) E.stats.toggleGraphs(); E.chronicle.toggle(); }
    else if (k === 'ArrowLeft') { cam.x -= 40; cam.manualT = 60; }
    else if (k === 'ArrowRight') { cam.x += 40; cam.manualT = 60; }
    else if (k === 'Escape') closeInspector();
    else if (k === 's') { app.save(); E.sim.note('(debug) Saved.'); }
    else if (k === 'r') app.syncLive();
  }
  function toggleOpt(name) {
    E.app.opts[name] = !E.app.opts[name];
    if (name === 'autocam') cam.auto = E.app.opts.autocam;
    const cb = document.querySelector(`[data-opt="${name}"]`);
    if (cb) cb.checked = E.app.opts[name];
  }

  // ---------- Inspector ----------
  function select(ref) {
    selected = ref;
    inspAge = 0;
    cam.manualT = 0;
    $('#inspector').classList.remove('hidden');
    renderInspector();
  }
  function closeInspector() { selected = null; $('#inspector').classList.add('hidden'); }
  const moodWord = (m) => (m > 80 ? 'Happy' : m > 60 ? 'Content' : m > 40 ? 'Uneasy' : m > 20 ? 'Miserable' : 'Despairing');
  function bar(label, val) {
    const v = Math.round(val);
    const col = v > 60 ? '#5cb85c' : v > 30 ? '#e0a040' : '#d9534f';
    return `<div class="bar"><span>${label}</span><i><b style="width:${v}%;background:${col}"></b></i><em>${v}</em></div>`;
  }
  function renderInspector() {
    const S = E.sim.state;
    const e = entity(selected);
    if (!e) { closeInspector(); return; }
    const B = E.sim.BUILD;
    let h = '';
    if (selected.kind === 'villager') {
      const v = e, ay = E.sim.age(v);
      const partner = v.partner && S.villagers.find((o) => o.id === v.partner);
      const home = v.home && S.buildings.find((b) => b.id === v.home);
      h = `<div class="in-head"><b>${v.name} ${v.surname}</b><button class="x">×</button></div>
        <div class="in-sub">${v.sex === 'F' ? 'Female' : 'Male'}, ${Math.floor(ay)} years · Generation ${v.gen}${v.pregnantUntil ? ' · Expecting' : ''}</div>
        <div class="in-row"><b>${E.sim.roleLabel(v)}</b></div>
        <div class="in-doing">${E.sim.describe(v)}</div>
        ${v.mad && (v.mad.known || dbgOpen) ? `<div class="in-row in-bad">${v.mad.kind === 'rampage' ? 'Has snapped and is attacking people' : 'Secretly a murderer'}${v.mad.victims ? ` (${v.mad.victims} killed)` : ''}</div>` : ''}
        ${v.sick ? `<div class="in-row in-bad">Ill with ${v.sick.name} (${['', 'mild', 'moderate', 'serious', 'grave'][v.sick.sev]})</div>` : ''}
        ${v.hunger < 12 ? '<div class="in-row in-bad">Starving</div>' : v.hunger < 30 ? '<div class="in-row in-bad">Hungry</div>' : ''}
        ${v.drunk > 40 ? '<div class="in-row">Drunk</div>' : v.hangover > S.elapsed ? '<div class="in-row">Hungover</div>' : ''}
        ${S.favId === v.id ? `<div class="in-row"><b>★ ${S.townName || 'The camp'}'s favourite</b></div>` : ''}
        ${bar('Health', v.health)}${bar('Fed', v.hunger)}${bar('Water', v.thirst)}${bar('Energy', v.energy)}${bar('Warmth', v.warmth)}
        <div class="in-row">Mood: ${moodWord(v.mood)}</div>
        <div class="in-row">Traits: ${v.traits.join(', ')}${v.quirks && v.quirks.length ? ' · ' + v.quirks.map((q) => E.sim.quirkLabel(q).toLowerCase()).join(', ') : ''}</div>
        <div class="in-row">Feeling: ${({ angry: 'Angry', sad: 'Sad', happy: 'Happy', '': 'Fine' })[E.sim.emotion(v)]}${(v.lonely || 0) >= 2 ? ` · lonely for ${v.lonely} days` : ''}</div>
        <div class="in-row">Faith: ${(() => { const F = E.sim.faithOf(v); return F ? `prays to ${F.god}, god of ${F.of}` : 'not religious'; })()}${v.cult && S.cult && v.cult === S.cult.id ? ` · member of ${S.cult.name}` : ''} · ${v.coins || 0} coins</div>
        <div class="in-row">Partner: ${partner ? partner.name : 'none'} · Children: ${v.children.length}</div>
        <div class="in-row">Home: ${home ? B[home.type].label : 'sleeps by the fire'}</div>`;
      // Inventory
      const gear = E.GEAR_SLOTS.map((s) => v.gear && v.gear[s]).filter(Boolean).map((g) => {
        const G = E.GEAR[g.k];
        const k = g.d / G.dur;
        return `${G.label}${k < 0.25 ? ' (nearly broken)' : k < 0.6 ? ' (worn)' : ''}`;
      });
      h += `<div class="in-row">Carries: ${gear.length ? gear.join(', ') : 'nothing yet'}</div>`;
      h += `<div class="in-row">${(v.swim || 0) >= 0.5 ? 'Can swim' : 'Can\'t swim'}</div>`;
      // Know-how: what they're good at, and what they're still learning
      const kw = Object.keys(E.KNOW).filter((k) => E.sim.know(v, k) > 0.05).sort((a, b) => E.sim.know(v, b) - E.sim.know(v, a));
      const lvl = (x) => (x >= 0.8 ? 'expert' : x >= 0.6 ? 'good' : x >= 0.35 ? 'fair' : 'learning');
      h += `<div class="in-row">Knows: ${kw.length ? kw.slice(0, 6).map((k) => `${E.KNOW[k].label.toLowerCase()} (${lvl(E.sim.know(v, k))})`).join(', ') : 'nothing much yet'}</div>`;
      // Friends and rivals
      const rel = Object.entries(v.rel || {}).map(([id, r]) => [S.villagers.find((o) => o.id === +id), r]).filter(([o]) => o);
      const friends = rel.filter(([, r]) => r >= 35).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([o]) => o.name);
      const rivals = rel.filter(([, r]) => r <= -30).sort((a, b) => a[1] - b[1]).slice(0, 2).map(([o]) => o.name);
      const sweet = v.court && S.villagers.find((o) => o.id === v.court);
      h += `<div class="in-row">Friends: ${friends.length ? friends.join(', ') : 'none yet'}${rivals.length ? ' · Doesn\'t get on with: ' + rivals.join(', ') : ''}</div>`;
      if (sweet) h += `<div class="in-row">Courting ${sweet.name}</div>`;
      h += bar('Social', v.social || 0);
      if (v.kills || v.hunts) h += `<div class="in-row">Hunts: ${v.hunts}${v.kills ? ' · Wolves slain: ' + v.kills : ''}</div>`;
      if (S.watchId === v.id) h += `<div class="in-row">On night watch tonight</div>`;
      if (dbgOpen) {
        const sk = Object.entries(v.skills).map(([k, x]) => `${k} ${x.toFixed(2)}`).join(', ');
        h += `<pre class="in-dbg">id ${v.id}  x ${v.x.toFixed(1)}\nskills ${sk}\ntask ${JSON.stringify(v.task)}\ncarry ${JSON.stringify(v.carry)}</pre>`;
      }
    } else if (selected.kind === 'wolf') {
      const p = S.packs.find((q) => q.id === e.pack);
      const st = { roam: 'Roaming, looking for prey', circle: 'Circling the firelight', stalk: 'Stalking prey', chase: 'Chasing prey!', feed: 'Feeding on a kill', rest: 'Resting', attack: 'Attacking!', flee: 'Heading back to the wild' }[p ? p.state : 'flee'];
      h = `<div class="in-head"><b>Wolf</b><button class="x">×</button></div>
        ${bar('Health', e.hp / 30 * 100)}<div class="in-row">${st}</div><div class="in-row">Pack of ${S.wolves.filter((w) => w.pack === e.pack).length}</div>`;
    } else if (selected.kind === 'animal') {
      const A = E.ANIMALS[e.kind];
      h = `<div class="in-head"><b>${A.label}</b><button class="x">×</button></div>
        <div class="in-row">${e.kind === 'bear' ? (e.fleeing ? 'Lumbering away' : e.angry > S.elapsed ? 'Angry!' : 'Foraging') : e.flee ? (e.chased ? 'Running from wolves!' : 'Running away') : e.stand > S.elapsed ? 'Standing its ground' : e.migrate != null ? 'Migrating' : e.graze ? 'Grazing' : 'Wandering'}${e.hunter ? ' · being hunted' : ''}</div>
        ${bar('Health', (e.hp == null ? A.hp : e.hp) / A.hp * 100)}
        <div class="in-row">Food if caught: ${A.food}${A.hide ? ' · hide' : ''}</div>`;
    } else if (selected.kind === 'corpse') {
      const st = E.sim.corpseStage(e);
      const what = e.kind === 'person' ? `${e.name} ${e.surname}` : `A dead ${(E.ANIMALS[e.akind] || { label: e.akind }).label.toLowerCase()}`;
      h = `<div class="in-head"><b>${what}</b><button class="x">×</button></div>
        <div class="in-row">${st === 'fresh' ? 'Recently died' : st === 'rotten' ? 'Rotting' : 'Only bones remain'}${e.kind === 'person' ? ` · aged ${e.ay}` : ''}</div>
        ${e.kind === 'person' ? `<div class="in-row">${e.found ? (e.claim ? 'Being carried to the graveyard' : 'Waiting to be buried') : 'Nobody has found the body yet'}</div>` : (e.eaten > 0.3 ? '<div class="in-row">Partly eaten</div>' : '')}`;
    } else if (selected.kind === 'visitor') {
      h = `<div class="in-head"><b>${e.name}, travelling minstrel</b><button class="x">×</button></div>
        <div class="in-row">${e.playing ? 'Playing songs by the fire' : e.state === 'leave' ? 'Heading off down the road' : e.state === 'sleep' ? 'Asleep by the fire' : 'Waiting for evening'}</div>`;
    } else if (selected.kind === 'grave') {
      h = `<div class="in-head"><b>Grave</b><button class="x">×</button></div>
        <div class="in-row">Here lies <b>${e.name}</b></div><div class="in-row">Aged ${e.age}. ${e.cause === 'wolves' ? 'Killed by wolves' : e.cause === 'boar' ? 'Gored by a boar' : 'Died of ' + e.cause}.</div>
        <div class="in-sub">${E.clock.label(S, { t: e.died, ms: S.clockMs })}</div>`;
    } else if (selected.kind === 'merchant') {
      h = `<div class="in-head"><b>${e.name}, merchant</b><button class="x">×</button></div>
        <div class="in-row">From ${e.from}</div><div class="in-row">${e.state === 'arrive' ? 'Arriving' : e.state === 'trade' ? 'Trading' : 'Heading home'} · ${e.deals} trades</div>`;
    } else if (selected.kind === 'prop') {
      const P2 = E.PROPS[e.type];
      h = `<div class="in-head"><b>${P2.label}</b><button class="x">×</button></div><div class="in-row">Camp furniture</div>`;
    } else {
      const b = e, def = B[b.type];
      const status = b.ruin ? 'In ruins' : !b.done ? (b.levelled ? `Under construction (${Math.floor(b.progress / def.work * 100)}%)` : 'Levelling the ground')
        : b.upgrading ? `Becoming a ${B[b.upgrading].label.toLowerCase()} (${Math.floor(b.progress / B[b.upgrading].work * 100)}%)`
        : b.dismantle ? `Being taken down (${Math.floor(b.dismantle.p / b.dismantle.work * 100)}%)`
        : b.fire > 0 ? 'On fire!' : b.hp < b.maxHp * 0.5 ? 'Falling into disrepair' : 'Standing';
      const occ = (b.occupants || []).map((id) => (S.villagers.find((v) => v.id === id) || {}).name).filter(Boolean);
      h = `<div class="in-head"><b>${def.label}</b><button class="x">×</button></div>
        <div class="in-sub">${status}</div>${bar('Condition', b.hp / b.maxHp * 100)}`;
      if (b.type === 'campfire' && b.done) h += bar('Fuel', b.fuel);
      if (def.cap) h += `<div class="in-row">Sleeps ${def.cap}: ${occ.length ? occ.join(', ') : 'empty'}</div>`;
      if (b.crop) h += `<div class="in-row">${['Fallow', 'Freshly sown', 'Growing', 'Ready to harvest'][b.crop.stage]}${b.crop.stage === 2 ? ' (' + Math.round(b.crop.g * 100) + '%)' : ''}</div>`;
      if (b.type === 'fishpond') h += `<div class="in-row">Fish in the pond: ${Math.floor(b.fish || 0)}</div>`;
      if (b.burnt > 0.05) h += `<div class="in-row in-bad">Fire damage: ${Math.round(b.burnt * 100)}%, needs repair</div>`;
      if (b.type === 'pen') h += `<div class="in-row">Animals: ${b.stock || 0} (${(b.kinds || []).join(', ')})</div>`;
      if (b.type === 'statue' && b.of) h += `<div class="in-row">In memory of ${b.of}</div>`;
      if (b.type === 'hives') h += `<div class="in-row">Honey ready: ${Math.floor(b.honey || 0)}</div>`;
      if (b.tunnel) h += `<div class="in-row">Tunnels: ${Math.round(b.tunnel.l + b.tunnel.r)} long${b.tunnel.collapsed ? ' · <span class="in-bad">caved in!</span>' : ''}</div><div class="in-row">Miners below: ${S.villagers.filter((v) => v.under && v.task && v.task.b === b.id).map((v) => v.name).join(', ') || 'none'}</div>`;
      if (b.type === 'stall' && b.what) { const k = S.villagers.find((o) => o.role && o.role.k === 'shopkeep' && o.role.b === b.id); h += `<div class="in-row">Sells ${b.what}${k ? ` · run by ${k.name}` : ''}</div>`; }
      if (b.type === 'alehouse' || b.type === 'tavern') h += `<div class="in-row">Ale in the barrels: ${Math.floor(S.items.ale || 0)}</div>`;
      if (def.job) {
        const w = S.villagers.filter((v) => v.task && v.task.type === 'work' && v.task.b === b.id).map((v) => v.name);
        const fmt = (o) => Object.entries(o).map(([k, n]) => `${n} ${k === 'know' ? 'knowledge' : k}`).join(', ') || 'nothing';
        h += `<div class="in-row">${def.job.verb}: ${fmt(def.job.in)} into ${fmt(def.job.out)}</div><div class="in-row">Workers: ${w.length ? w.join(', ') : 'none right now'} (room for ${def.job.slots})</div>`;
        if (b.made) h += `<div class="in-row">Batches made: ${b.made}</div>`;
      }
      if (def.power > 0) h += `<div class="in-row">Power: ${Math.round((b.output || 0) * 10) / 10} of ${def.power}${def.fuel ? ' (burns coal)' : ''}</div>`;
      if (def.power < 0 && S.techs.electricity) h += `<div class="in-row${E.sim.powered(b) ? '' : ' in-bad'}">${E.sim.powered(b) ? 'Powered' : 'No power'} (uses ${-def.power})</div>`;
      if (def.fx) {
        const L = { know: 'knowledge', mood: 'happiness', food: 'food a day', heal: 'healing', sick: 'illness', def: 'defence', water: 'water storage', store: 'food storage', speed: 'travel speed', migrants: 'newcomers', calm: 'fewer disasters' };
        h += `<div class="in-row">${Object.entries(def.fx).map(([k, n]) => (['know', 'sick', 'speed', 'calm'].indexOf(k) >= 0 ? (n > 0 ? '+' : '') + Math.round(n * 100) + '% ' : '+' + n + ' ') + (L[k] || k)).join(', ')}</div>`;
      }
    }
    $('#inspector').innerHTML = h;
  }

  // ---------- HUD & ticker ----------
  function renderHud(S) {
    const env = S._env;
    if (!env) return;
    $('#hud').classList.toggle('hidden', !E.app.opts.hud);
    // The town name only appears once the settlers have named it
    const tn = $('#hud-town');
    tn.textContent = S.townName || '';
    tn.style.display = S.townName ? '' : 'none';
    $('#hud-era').textContent = E.ERAS[S.eraIdx || 0].label;
    const time = new Date(env.ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const wx = S.weather.hail ? 'Hail' : env.precip ? (env.precip === 'snow' ? 'Snow' : S.weather.type === 'storm' ? 'Storm' : 'Rain') : S.weather.type === 'storm' ? 'Dry storm' : S.weather.type === 'cloudy' ? 'Cloudy' : 'Clear';
    const n = Math.max(1, S.villagers.length);
    const days = (S.stock.food + S.stock.cooked) / (n * 3.5);
    const food = days < 1 ? 'food running out' : `food for ${days < 10 ? days.toFixed(1) : Math.round(days)} days`;
    const day = Math.floor(S.elapsed / E.DAY) + 1;
    $('#hud-date').textContent = `Day ${day} · ${env.season} · ${time} · ${wx}, ${Math.round(env.temp)}°C · ${S.villagers.length} alive · ${S.stats.deaths} dead · ${food}`;
  }
  function onLog(entry) {
    if (entry.kind === 'info' && !dbgOpen) return;
    // In a big town, everyday good news (a new hut, a hunt) stays in the chronicle instead of the ticker
    if (entry.late && entry.kind === 'good' && !dbgOpen) return;
    const t = $('#ticker');
    t.textContent = entry.text;
    t.className = 'show ' + entry.kind;
    tickT = entry.kind === 'big' ? 14 : 9;
  }

  // ---------- Debug panel ----------
  const EVENTS = [['wolves', 'Wolves'], ['fire', 'Building fire'], ['flood', 'Flood'], ['rain', 'Rain'], ['storm', 'Storm'],
    ['snow', 'Snow'], ['clear', 'Clear sky'], ['birth', 'Birth'], ['migrants', 'Migrants'], ['kill', 'Kill random'],
    ['heal', 'Heal all'], ['extinguish', 'Put out building fires'], ['putout', 'Put out campfire'], ['festival', 'Festival'],
    ['herd', 'Animals nearby'], ['decay', 'Weather buildings'], ['era', 'Next era'], ['sick', 'Sickness'], ['merchant', 'Merchant'],
    ['starve', 'Empty food stores'], ['items', 'Stock all items'], ['murder', 'Secret murderer'], ['rampage', 'Rampage'],
    ['lightning', 'Lightning strike'], ['hail', 'Hail'], ['bigflood', 'Great flood'], ['bear', 'Bear'], ['bigherd', 'Great herd'], ['minstrel', 'Minstrel'],
    ['lostchild', 'Lost child'], ['brawl', 'Brawl'], ['collapse', 'Mine cave-in'], ['heat', 'Long dry spell'], ['cult', 'Cult'], ['faith', 'New religion'], ['explode', 'Industrial explosion'], ['rats', 'Rats in the stores'], ['lonely', 'Lonely villager'], ['gear', 'Give everyone stone gear'], ['fruit', 'Ripen fruit']];
  const DISASTERS = [['quake', 'Earthquake'], ['tornado', 'Tornado'], ['cyclone', 'Cyclone'], ['wildfire', 'Bushfire'], ['tsunami', 'Tsunami'],
    ['sandstorm', 'Sandstorm'], ['meteor', 'Meteor'], ['sinkhole', 'Sinkhole'], ['drought', 'Drought'], ['plague', 'Plague'], ['locusts', 'Locusts'],
    ['longwinter', 'Long winter'], ['blight', 'Crop blight'], ['heatwave', 'Heatwave'], ['raid', 'Raiders']];
  const OPTS = [['labels', 'Task labels (L)'], ['needs', 'Need bars (B)'], ['nodes', 'Resource info (N)'], ['hitbox', 'Hitboxes'],
    ['nolight', 'Disable lighting'], ['autocam', 'Auto camera (C)'], ['hud', 'HUD'],
    ['nomenu', 'Hide menu buttons and HUD'], ['notext', 'Hide text pop-ups']];
  // The two "hide" options are remembered between restarts, so a frame on the wall stays clean
  const VIEW_KEY = 'evoframe.view.v1';
  function applyView() {
    document.body.classList.toggle('nomenu', !!E.app.opts.nomenu);
    document.body.classList.toggle('notext', !!E.app.opts.notext);
    try { localStorage.setItem(VIEW_KEY, JSON.stringify({ nomenu: !!E.app.opts.nomenu, notext: !!E.app.opts.notext })); } catch (e) { /* ignore */ }
  }
  function loadView() {
    try { const v = JSON.parse(localStorage.getItem(VIEW_KEY) || '{}'); E.app.opts.nomenu = !!v.nomenu; E.app.opts.notext = !!v.notext; } catch (e) { /* ignore */ }
    applyView();
  }

  function buildDebug() {
    const biomes = Object.keys(E.BIOMES).map((k) => `<option value="${k}">${E.BIOMES[k].label}</option>`).join('');
    $('#debug').innerHTML = `
      <div class="dbg-top"><b>Debug</b><span id="dbg-fps"></span><button data-act="close">Close</button></div>
      <section><h3>Time</h3>
        <div class="row">${SPEEDS.map((s) => `<button data-speed="${s}">${SPEED_LABEL[s]}</button>`).join('')}<button data-act="pause">Pause</button></div>
        <div class="row"><button data-act="hour">+1 hour</button><button data-act="day">+1 day</button><button data-act="season">+1 season</button><button data-act="live">Sync to real clock</button></div>
        <div class="row">Jump to <button data-jump="dawn">Dawn</button><button data-jump="noon">Noon</button><button data-jump="dusk">Dusk</button><button data-jump="midnight">Midnight</button></div>
        <div class="row">Lat <input id="in-lat" size="7"> Lon <input id="in-lon" size="7"> <button data-act="loc">Apply</button></div>
        <div class="row">Seasons <select id="in-smode"><option value="game">Game calendar</option><option value="real">Real calendar</option></select>
          Season length <input id="in-dps" size="3"> days <button data-act="cal">Apply</button></div>
        <div class="mono">Game calendar: each season lasts this many days, so a year is 4x that (7 = a 28-day year). Shorter seasons mean
          faster crops, births, ageing and more winters. Real calendar: seasons follow today's date and the length is ignored.</div>
        <div id="dbg-time" class="mono"></div>
      </section>
      <section><h3>World</h3>
        <div class="row">Seed <input id="in-seed" size="11"> <select id="in-biome"><option value="">Random biome</option>${biomes}</select></div>
        <div class="row">Difficulty <select id="in-diff"><option value="easy">Easy</option><option value="normal">Normal</option><option value="hard">Hard</option></select></div>
        <div class="row"><button data-act="new">New world from seed</button><button data-act="newrand">New random world</button></div>
        <div id="dbg-world" class="mono"></div>
        <div class="row"><button data-give="wood">+10 wood</button><button data-give="food">+10 food</button><button data-give="stone">+10 stone</button>
          <button data-act="know">+50 knowledge</button><button data-act="techs">Unlock all tech</button></div>
      </section>
      <section><h3>Events</h3><div class="row">${EVENTS.map(([k, l]) => `<button data-ev="${k}">${l}</button>`).join('')}</div></section>
      <section><h3>Extreme events</h3><div class="row">${DISASTERS.map(([k, l]) => `<button data-dis="${k}">${l}</button>`).join('')}<button data-act="endev">End events</button></div>
        <div class="row"><button data-give="iron">+10 iron</button><button data-give="coal">+10 coal</button><button data-give="goods">+10 goods</button></div></section>
      <section><h3>Terrain tool</h3>
        <div class="row">${[['', 'Off'], ['raise', 'Raise'], ['lower', 'Dig'], ['flatten', 'Flatten'], ['water', 'Add water'], ['dry', 'Remove water']].map(([k, l]) => `<button data-terrain="${k}">${l}</button>`).join('')}</div>
        <div class="row">Brush <input id="in-brush" type="range" min="1" max="30" value="6"> <span id="dbg-brush">6</span></div>
        <div class="mono">Pick a tool, then click or drag on the scene. Add water fills the dip you click in, up to where you clicked.</div></section>
      <section><h3>Overlays</h3><div class="row opts">${OPTS.map(([k, l]) => `<label><input type="checkbox" data-opt="${k}"> ${l}</label>`).join('')}</div></section>
      <section><h3>Villagers (tap a row to follow)</h3><div id="dbg-vill" class="mono"></div></section>
      <section><h3>Chronicle</h3><div id="dbg-log" class="log"></div></section>
      <section><h3>Save</h3><div class="row"><button data-act="save">Save now</button><button data-act="load">Reload save</button>
        <button data-act="export">Export JSON</button><button data-act="import">Import JSON</button><button data-act="wipe">Wipe save</button>
        <input type="file" id="importfile" accept=".json,application/json" hidden></div>
        <div class="mono">Keys: \` debug · space pause · 1-8 speed · G graphs · H chronicle · L/B/N overlays · C auto camera · arrows pan · R real clock · S save</div></section>`;
    const d = $('#debug');
    d.addEventListener('click', onDebugClick);
    d.addEventListener('input', (e) => { if (e.target.id === 'in-brush') { terrain.size = +e.target.value; $('#dbg-brush').textContent = e.target.value; } });
    d.addEventListener('change', (e) => {
      const o = e.target.dataset.opt;
      if (o) { E.app.opts[o] = e.target.checked; if (o === 'autocam') cam.auto = e.target.checked; if (o === 'nomenu' || o === 'notext') applyView(); }
      if (e.target.id === 'in-diff') E.sim.debug.difficulty(e.target.value);
    });
    $('#importfile').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      f.text().then((txt) => E.app.importJSON(txt));
      e.target.value = '';
    });
  }
  function fillInputs() {
    const S = E.sim.state;
    $('#in-lat').value = S.settings.lat;
    $('#in-lon').value = S.settings.lon;
    $('#in-smode').value = S.settings.seasonMode;
    $('#in-dps').value = S.settings.daysPerSeason;
    $('#in-seed').value = S.seed;
    $('#in-biome').value = S.world.biome;
    $('#in-diff').value = S.settings.difficulty || 'hard';
    for (const [k] of OPTS) { const cb = document.querySelector(`[data-opt="${k}"]`); if (cb) cb.checked = !!E.app.opts[k]; }
  }
  function onDebugClick(e) {
    const el = e.target.closest('button, .vrow');
    if (!el) return;
    const ds = el.dataset, app = E.app, D = E.sim.debug;
    if (ds.terrain != null) {
      terrain.mode = ds.terrain || null;
      document.querySelectorAll('[data-terrain]').forEach((b) => b.classList.toggle('on', b.dataset.terrain === (terrain.mode || '')));
      $('#overlay').style.cursor = terrain.mode ? 'crosshair' : '';
      E.render.editing = !!terrain.mode;
      return;
    }
    if (ds.speed) { app.setSpeed(+ds.speed); app.paused = false; }
    else if (ds.jump) app.jump(ds.jump);
    else if (ds.give) D.give(ds.give, 10);
    else if (ds.dis) { D.disaster(ds.dis); cam.focusT = 0; }
    else if (ds.ev) {
      const map = { rain: () => D.weather('rain'), storm: () => D.weather('storm'), clear: () => D.weather('clear') };
      (map[ds.ev] || D[ds.ev])();
      if (ds.ev === 'wolves') cam.focusT = 0;
    } else if (ds.vid) select({ kind: 'villager', id: +ds.vid });
    else switch (ds.act) {
      case 'close': toggleDebug(); break;
      case 'pause': app.paused = !app.paused; break;
      case 'endev': D.endEvents(); break;
      case 'hour': app.advance(E.HOUR); break;
      case 'day': app.advance(E.DAY); break;
      case 'season': app.advance(E.DAY * E.sim.state.settings.daysPerSeason); break;
      case 'live': app.syncLive(); break;
      case 'loc': app.setLocation(parseFloat($('#in-lat').value), parseFloat($('#in-lon').value)); break;
      case 'cal': app.setCalendar($('#in-smode').value, parseInt($('#in-dps').value, 10)); break;
      case 'new': app.newWorld(parseInt($('#in-seed').value, 10) || 1, $('#in-biome').value || null); fillInputs(); break;
      case 'newrand': app.newWorld(Math.floor(Math.random() * 1e9), $('#in-biome').value || null); fillInputs(); break;
      case 'know': D.knowledge(50); break;
      case 'techs': D.techs(); break;
      case 'save': app.save(); E.sim.note('(debug) Saved.'); break;
      case 'load': app.load(); fillInputs(); break;
      case 'export': app.exportJSON(); break;
      case 'import': $('#importfile').click(); break;
      case 'wipe': app.wipe(); fillInputs(); break;
    }
    refreshDebug();
  }
  function toggleDebug() {
    dbgOpen = !dbgOpen;
    $('#debug').classList.toggle('hidden', !dbgOpen);
    if (!dbgOpen) { terrain.mode = null; E.render.editing = false; $('#overlay').style.cursor = ''; }
    if (dbgOpen) { fillInputs(); lastLogRef = null; refreshDebug(); }
    layout();
  }
  const fmtT = (ms) => (ms ? new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—');
  function refreshDebug() {
    if (!dbgOpen) return;
    const S = E.sim.state, env = S._env, app = E.app;
    if (!env) return;
    $('#dbg-fps').textContent = `${fps} fps · ${app.paused ? 'paused' : SPEED_LABEL[app.speed] || app.speed + 'x'} · ${app.stepsLast} steps/frame`;
    document.querySelectorAll('[data-speed]').forEach((b) => b.classList.toggle('on', +b.dataset.speed === app.speed && !app.paused));
    const days = (S.elapsed / E.DAY).toFixed(2);
    const F = S.flood;
    $('#dbg-time').textContent =
      `Clock   ${new Date(env.ms).toLocaleString()} (${S.live ? 'LIVE real time' : 'simulated'})\n` +
      `Sun     alt ${env.alt.toFixed(1)}°  rise ${fmtT(env.rise)}  set ${fmtT(env.set)}${env.polar ? '  polar ' + env.polar : ''}\n` +
      `Moon    ${Math.round(env.moon * 100)}% through cycle\n` +
      `World   ${days} days elapsed · ${env.season} day ${env.dayOfSeason} · year ${env.year}\n` +
      `Temp    ${env.temp.toFixed(1)}°C · weather ${S.weather.type}${S.weather.forceSnow ? ' (forced snow)' : ''} for ${((S.weather.until - S.elapsed) / 3600).toFixed(1)} h\n` +
      `Snow    ${(S.snow * 100).toFixed(0)}% · flood ${F ? `${F.phase} +${F.rise.toFixed(1)}px` : 'none'}`;
    const techs = Object.keys(S.techs).join(', ') || 'none';
    const past = S.pastTowns.length ? S.pastTowns.map((t) => `${t.name} (${t.years}y, peak ${t.peak})`).join('; ') : 'none';
    $('#dbg-world').textContent =
      `Seed ${S.seed} · ${E.BIOMES[S.world.biome].label} · culture ${S.world.culture} · attempt ${S.attempt}\n` +
      `Era ${E.ERAS[S.eraIdx].label} · next tech: ${nextTechLabel(S)}\n` +
      `Town ${S.townName || '(unnamed)'} · pop ${S.villagers.length} / beds ${E.sim.capacity()} · peak ${S.stats.peakPop}\n` +
      `Stock ${Object.entries(S.stock).map(([k, v]) => k + ' ' + Math.floor(v)).join(' · ')}\n` +
      `Items ${Object.keys(E.ITEMS).filter((k) => S.items[k] > 0.5).map((k) => k + ' ' + Math.floor(S.items[k])).join(' · ') || 'none'}\n` +
      `Sick ${S.villagers.filter((v) => v.sick).map((v) => v.name).join(', ') || 'nobody'} · graves ${(S.graves || []).length} · merchant ${S.merchant ? S.merchant.name + ' (' + S.merchant.state + ')' : 'none'}\n` +
      `Knowledge ${S.knowledge.toFixed(1)} · tech: ${techs}\n` +
      `Power ${S.power ? S.power.sup + ' supply / ' + S.power.dem + ' demand' : 'none'} · knowledge bonus +${Math.round(E.sim.fx('know') * 100)}% · defence ${E.sim.fx('def').toFixed(1)}\n` +
      `Disaster ${S.disaster ? S.disaster.label : 'none'} · crisis ${S.crisis ? S.crisis.label : 'none'} · raiders ${S.raiders ? S.raiders.length : 0}${S.raidPending ? ' (coming tonight)' : ''}\n` +
      `Plan ${S.plan ? (S.plan.up ? 'upgrade to ' : '') + S.plan.type : 'none'} · furniture next: ${S.propPlan || 'none'} · props ${S.props.length}\n` +
      `Buildings ${S.buildings.length} · animals ${S.animals.length} · wolves ${S.wolves.length} in ${S.packs.length} pack(s) · traps ${S.traps.length} · watch: ${(S.villagers.find((v) => v.id === S.watchId) || {}).name || 'none'}\n` +
      `Births ${S.stats.births} · deaths ${S.stats.deaths} · wolves slain ${S.stats.wolvesKilled}\nPast towns: ${past}`;
    $('#dbg-vill').innerHTML = S.villagers.map((v) => {
      const n = (x) => String(Math.round(x)).padStart(3);
      return `<div class="vrow" data-vid="${v.id}">${(v.name + ' ' + v.surname).padEnd(20).slice(0, 20)} ${String(Math.floor(E.sim.age(v))).padStart(2)}${v.sex} H${n(v.health)} F${n(v.hunger)} D${n(v.thirst)} E${n(v.energy)} W${n(v.warmth)}  ${E.sim.describe(v)}</div>`;
    }).join('') || '(nobody)';
    const lastEntry = S.chronicle[S.chronicle.length - 1];
    if (lastEntry !== lastLogRef) {
      lastLogRef = lastEntry;
      $('#dbg-log').innerHTML = S.chronicle.slice(-120).reverse()
        .map((c) => `<div class="${c.kind}"><span>${E.clock.label(S, c)}</span> ${c.text}</div>`).join('');
    }
  }

  function nextTechLabel(S) {
    for (const k in E.TECH) {
      if (S.techs[k]) continue;
      const t = E.TECH[k];
      if (!t.req.every((r) => S.techs[r])) continue;
      return `${t.label} (${Math.floor(S.knowledge)}/${E.sim.techCost(t)})`;
    }
    return 'none (era complete)';
  }

  // ---------- Public ----------
  E.ui = {
    init() {
      loadView();
      buildDebug();
      bindInput();
      E.onLog = onLog;
      E.onDeath = (v) => { if (selected && selected.kind === 'villager' && selected.id === v.id) closeInspector(); };
      layout();
      window.addEventListener('resize', layout);
      cam.auto = E.app.opts.autocam;
      cam.x = E.sim.state.world.centerX - E.VIEW_W / 2;
      if (E.app.opts.debugOnStart) toggleDebug();
    },
    onNewWorld() {
      closeInspector();
      cam.focus = null;
      cam.x = E.sim.state.world.centerX - E.VIEW_W / 2;
      lastLogRef = null;
    },
    selected: () => selected,
    select: (ref) => select(ref),
    update(rdt) {
      if (E.chronicle) E.chronicle.update();
      const S = E.sim.state;
      fpsAcc += rdt; fpsN++;
      if (fpsAcc >= 1) { fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }
      updateCamera(S, rdt);
      if (selected) {
        inspT += rdt; inspAge += rdt;
        if (inspT > 0.4) { inspT = 0; renderInspector(); }
        if (inspAge > 45) closeInspector();
      }
      hudT += rdt;
      if (hudT > 0.5) { hudT = 0; renderHud(S); }
      if (tickT > 0) { tickT -= rdt; if (tickT <= 0) $('#ticker').classList.remove('show'); }
      if (dbgOpen) { dbgT += rdt; if (dbgT > 0.5) { dbgT = 0; refreshDebug(); } }
    },
  };
})(window.EVO);
