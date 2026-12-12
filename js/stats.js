'use strict';
// Graphs of the town over time (📈 button or G), and the summary shown when a town dies out.
(function (E) {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // Series drawn from S.history (one entry per day)
  const SERIES = [
    ['pop', 'People alive', '#7ac0e8'],
    ['deaths', 'Deaths (total)', '#e8786a'],
    ['births', 'Births (total)', '#8ad08a'],
    ['food', 'Food in store', '#e8c060'],
    ['wood', 'Wood in store', '#b08a5a'],
    ['stone', 'Stone in store', '#a8a8b0'],
    ['coins', 'Coins held by villagers', '#f0d070'],
    ['mood', 'Average mood', '#d08ad0'],
    ['sick', 'People sick', '#c0e070'],
    ['techs', 'Discoveries', '#80d0c0'],
    ['buildings', 'Buildings standing', '#d0a080'],
    ['believers', 'Believers', '#c8a8f0'],
  ];
  function drawLine(cv, pts, col) {
    const r = cv.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.max(10, Math.round(r.width * dpr)); cv.height = Math.round(90 * dpr);
    const c = cv.getContext('2d');
    c.scale(dpr, dpr);
    const W = r.width, H = 90, pad = 4;
    c.clearRect(0, 0, W, H);
    c.strokeStyle = '#2a2d35'; c.lineWidth = 1;
    for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(0, Math.round(H * i / 4) + 0.5); c.lineTo(W, Math.round(H * i / 4) + 0.5); c.stroke(); }
    if (pts.length < 2) { c.fillStyle = '#789'; c.font = '11px sans-serif'; c.fillText('Not enough days yet', 8, 48); return; }
    const max = Math.max(1, ...pts), min = Math.min(0, ...pts);
    c.fillStyle = '#789'; c.font = '10px sans-serif'; c.fillText(String(Math.round(max)), 3, 10);
    c.beginPath();
    pts.forEach((p, i) => { const x = pad + (i / (pts.length - 1)) * (W - pad * 2), y = H - pad - ((p - min) / (max - min)) * (H - pad * 2); i ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.strokeStyle = col; c.lineWidth = 2; c.stroke();
    c.lineTo(W - pad, H - pad); c.lineTo(pad, H - pad); c.closePath();
    c.globalAlpha = 0.15; c.fillStyle = col; c.fill(); c.globalAlpha = 1;
  }
  function chartsHtml(hist) {
    return `<div class="charts">${SERIES.map(([k, label]) => {
      const last = hist.length ? hist[hist.length - 1][k] : 0;
      return `<div class="chart"><b>${label}</b><em>${last == null ? '' : last}</em><canvas data-k="${k}"></canvas></div>`;
    }).join('')}</div>`;
  }
  function paintCharts(hist) {
    for (const cv of document.querySelectorAll('#modal canvas[data-k]')) {
      const s = SERIES.find((q) => q[0] === cv.dataset.k);
      drawLine(cv, hist.map((h) => h[s[0]] || 0), s[2]);
    }
  }
  function currentHistory(S) {
    const h = (S.history || []).slice();
    // Add today so the graph runs right up to now
    const vs = S.villagers;
    h.push({ d: Math.floor(S.elapsed / E.DAY), pop: vs.length, deaths: S.stats.deaths, births: S.stats.births, food: Math.round(S.stock.food + S.stock.cooked),
      wood: Math.round(S.stock.wood), stone: Math.round(S.stock.stone), know: Math.round(S.knowledge), techs: Object.keys(S.techs).length, era: S.eraIdx,
      mood: vs.length ? Math.round(vs.reduce((a, v) => a + v.mood, 0) / vs.length) : 0, coins: vs.reduce((a, v) => a + (v.coins || 0), 0),
      sick: vs.filter((v) => v.sick).length, buildings: S.buildings.filter((b) => b.done && !b.ruin).length, believers: vs.filter((v) => v.faith).length });
    return h;
  }
  const yearSec = (S) => (S.settings.seasonMode === 'real' ? 365 : Math.max(1, S.settings.daysPerSeason) * 4) * E.DAY;
  function causesHtml(S) {
    const causes = {};
    for (const d of S.dead) causes[d.cause] = (causes[d.cause] || 0) + 1;
    const rows = Object.entries(causes).sort((a, b) => b[1] - a[1]);
    const max = rows.length ? rows[0][1] : 1;
    return rows.length ? `<div class="causes">${rows.map(([c, n]) => `<div><span>${esc(c)}</span><i style="width:${Math.round(n / max * 220)}px"></i> ${n}</div>`).join('')}</div>` : '<div class="sub">Nobody has died yet.</div>';
  }
  function statsHtml(S) {
    const days = Math.floor(S.elapsed / E.DAY) + 1;
    const ys = yearSec(S);
    const ages = S.dead.map((d) => (d.died - d.born) / ys);
    const avgAge = ages.length ? (ages.reduce((a, b) => a + b, 0) / ages.length).toFixed(1) : '-';
    const oldest = S.dead.slice().sort((a, b) => (b.died - b.born) - (a.died - a.born))[0];
    const gens = Math.max(1, ...S.dead.map((d) => d.gen || 1), ...S.villagers.map((v) => v.gen || 1));
    const box = (label, val) => `<div><b>${esc(val)}</b>${esc(label)}</div>`;
    return `<div class="stats">${[
      box('days', days), box('peak population', S.stats.peakPop), box('births', S.stats.births), box('deaths', S.stats.deaths),
      box('generations', gens), box('average age at death', avgAge), box('oldest', oldest ? `${oldest.name} (${Math.floor((oldest.died - oldest.born) / ys)})` : '-'),
      box('age reached', E.ERAS[S.eraIdx].label), box('discoveries', Object.keys(S.techs).length), box('wolves slain', S.stats.wolvesKilled || 0),
      box('murders', S.stats.murders || 0), box('buildings', S.buildings.filter((b) => b.done && !b.ruin).length),
    ].join('')}</div>`;
  }
  function peopleHtml(S) {
    const ys = yearSec(S);
    const all = S.dead.map((d) => ({ name: `${d.name} ${d.surname}`, gen: d.gen, born: d.born, age: Math.floor((d.died - d.born) / ys), fate: d.cause, day: Math.floor(d.died / E.DAY) + 1 }))
      .concat(S.villagers.map((v) => ({ name: `${v.name} ${v.surname}`, gen: v.gen, born: v.born, age: Math.floor(E.sim.age(v)), fate: 'alive', day: '' })));
    all.sort((a, b) => a.born - b.born);
    return `<table class="people"><tr><th>Name</th><th>Generation</th><th>Age</th><th>Fate</th><th>Day</th></tr>${all.map((p) =>
      `<tr><td>${esc(p.name)}</td><td>${p.gen || 1}</td><td>${p.age}</td><td>${esc(p.fate)}</td><td>${p.day}</td></tr>`).join('')}</table>`;
  }
  function eventsHtml(S) {
    const big = S.chronicle.filter((c) => c.kind === 'big').slice(-40);
    return `<div class="log">${big.map((c) => `<div class="big"><span>day ${Math.floor(c.t / E.DAY) + 1}</span> ${esc(c.text)}</div>`).join('')}</div>`;
  }
  let open = null;
  function close() { $('#modal').classList.add('hidden'); $('#modal').innerHTML = ''; if (open && open.paused != null) E.app.paused = open.paused; open = null; }

  E.stats = {
    isOpen: () => !!open,
    toggleGraphs() {
      if (open) { if (open.kind === 'graphs') close(); return; }
      const S = E.sim.state;
      const h = currentHistory(S);
      open = { kind: 'graphs' };
      const m = $('#modal');
      m.innerHTML = `<div class="top"><div><h2>${esc(S.townName || 'The wandering band')}</h2><div class="sub">Day ${Math.floor(S.elapsed / E.DAY) + 1} · ${S.villagers.length} alive · ${S.stats.deaths} dead</div></div><button data-x>Close</button></div>
        ${statsHtml(S)}<h3>Over time</h3>${chartsHtml(h)}<h3>How people died</h3>${causesHtml(S)}`;
      m.classList.remove('hidden');
      m.querySelector('[data-x]').onclick = close;
      requestAnimationFrame(() => paintCharts(h));
    },
    // Shown when the last villager dies. The game pauses here; a new town starts on the button (or by itself after a while).
    endOfRun(onNew) {
      const S = E.sim.state;
      const h = currentHistory(S);
      if (open) close();
      if (E.chronicle && E.chronicle.isOpen()) E.chronicle.toggle();
      open = { kind: 'end', paused: false };
      E.app.paused = true;
      const m = $('#modal');
      let left = 180;
      m.innerHTML = `<div class="top"><div><h2>${esc(S.townName || 'The wandering band')} has perished</h2>
        <div class="sub">Everyone is gone. The town lasted ${Math.floor(S.elapsed / E.DAY) + 1} days in the ${esc(E.BIOMES[S.world.biome].label.toLowerCase())}.</div></div>
        <div><button class="primary" data-new>Start a new town</button> <span class="sub" data-cd></span></div></div>
        ${statsHtml(S)}<h3>Over time</h3>${chartsHtml(h)}<h3>How people died</h3>${causesHtml(S)}
        <h3>Everyone who lived here</h3>${peopleHtml(S)}<h3>What happened</h3>${eventsHtml(S)}`;
      m.classList.remove('hidden');
      requestAnimationFrame(() => paintCharts(h));
      const go = () => { clearInterval(iv); open = null; m.classList.add('hidden'); m.innerHTML = ''; E.app.paused = false; onNew(); };
      m.querySelector('[data-new]').onclick = go;
      // On the photo frame nobody may be watching: carry on by itself after three minutes unless someone touches the screen
      const cd = m.querySelector('[data-cd]');
      m.addEventListener('pointerdown', () => { left = 1e9; cd.textContent = ''; }, { once: true });
      const iv = setInterval(() => { left--; if (left < 1e8) cd.textContent = `new town in ${left}s`; if (left <= 0) go(); }, 1000);
    },
  };
})(window.EVO);
