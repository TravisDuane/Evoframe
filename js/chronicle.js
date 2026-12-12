'use strict';
// The town's chronicle (📜 button or H): everything that has happened, searchable, with tabs for
// achievements, deaths, family life, building and danger.
(function (E) {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // Entries are sorted into tabs by what they say, so older saves sort too
  const TABS = [
    ['all', 'All', null],
    ['achieve', 'Achievements', /discovered|dawn of|made the first|names the settlement|worked out how|can make fire|celebrat|festival|favourite|killed the bear|the first .* (crackles|stands)|stopped|wrestled|brought down one of the raiders|saved|rescued|found .*!|learnt|scholars come/i],
    ['deaths', 'Deaths', /died|killed by|was killed|did not survive|perished|drowned|never seen again|murder|body is found|buried|mourn/i],
    ['family', 'Family', /born|gave birth|expecting|married|wedding|come of age|courting|arriv|newcomer|join|wanderers|settle here|twins/i],
    ['build', 'Building', /work begins|new .* stands|stands in|built|upgrad|pulled down|taken down|repaired|finished|dismantl/i],
    ['danger', 'Danger', /wolves|wolf|raider|bandit|outlaw|thie|fire|flame|burn|flood|earthquake|quake|tornado|cyclone|tsunami|sea is pulling|sandstorm|meteor|falling star|blazing light|sinkhole|ground (near|gives)|drought|plague|locust|long winter|blight|heatwave|bear|storm|lightning|hail|rampage|alarm|attack|sick|fever|illness/i],
  ];
  let open = false, tab = 'all', query = '', lastLen = -1, lastRef = null;

  const dayOf = (c) => Math.floor(c.t / E.DAY) + 1;
  const when = (S, c) => { try { return E.clock.label(S, c); } catch (e) { return `Day ${dayOf(c)}`; } };

  function counts(S) {
    const n = {};
    for (const [k, , re] of TABS) n[k] = re ? S.chronicle.filter((c) => re.test(c.text)).length : S.chronicle.length;
    n.deaths = Math.max(n.deaths, S.dead.length);
    return n;
  }
  function listHtml(S) {
    const T = TABS.find((x) => x[0] === tab);
    const q = query.trim().toLowerCase();
    let rows = S.chronicle.filter((c) => (!T[2] || T[2].test(c.text)) && (!q || c.text.toLowerCase().indexOf(q) >= 0));
    let html = '';
    // The deaths tab also lists everyone who has died, with their age and cause, even if it never made the news
    if (tab === 'deaths') {
      const ys = (S.settings.seasonMode === 'real' ? 365 : Math.max(1, S.settings.daysPerSeason) * 4) * E.DAY;
      const dead = S.dead.filter((d) => !q || `${d.name} ${d.surname} ${d.cause}`.toLowerCase().indexOf(q) >= 0).slice().reverse();
      html += `<table class="people"><tr><th>Name</th><th>Age</th><th>Cause</th><th>Day</th></tr>${dead.slice(0, 400).map((d) =>
        `<tr><td>${esc(d.name + ' ' + d.surname)}</td><td>${Math.floor((d.died - d.born) / ys)}</td><td>${esc(d.cause)}</td><td>${Math.floor(d.died / E.DAY) + 1}</td></tr>`).join('')}</table>`;
      if (!dead.length) html += '<div class="sub">Nobody has died yet.</div>';
      html += '<h3>In the chronicle</h3>';
    }
    rows = rows.slice(-600).reverse();
    html += rows.length ? `<div class="log chron">${rows.map((c) => `<div class="${c.kind}"><span>${esc(when(S, c))}</span> ${esc(c.text)}</div>`).join('')}</div>`
      : `<div class="sub">${q ? 'Nothing matches that search.' : 'Nothing here yet.'}</div>`;
    return html;
  }
  function render() {
    const S = E.sim.state;
    const m = $('#modal');
    const n = counts(S);
    m.innerHTML = `<div class="top"><div><h2>Chronicle of ${esc(S.townName || 'the wandering band')}</h2>
        <div class="sub">Day ${Math.floor(S.elapsed / E.DAY) + 1} · ${S.chronicle.length} entries</div></div>
        <button data-x>Close</button></div>
      <div class="chron-bar"><input id="chron-q" type="search" placeholder="Search (a name, wolves, fire...)" value="${esc(query)}">
        <div class="chron-tabs">${TABS.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${l} <i>${n[k]}</i></button>`).join('')}</div></div>
      <div id="chron-list">${listHtml(S)}</div>`;
    m.classList.remove('hidden');
    m.querySelector('[data-x]').onclick = close;
    for (const b of m.querySelectorAll('[data-tab]')) b.onclick = () => { tab = b.dataset.tab; render(); };
    const inp = m.querySelector('#chron-q');
    inp.oninput = () => { query = inp.value; $('#chron-list').innerHTML = listHtml(E.sim.state); };
    // Typing in the box shouldn't trigger the game's keyboard shortcuts
    inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') close(); };
    lastLen = S.chronicle.length; lastRef = S.chronicle[S.chronicle.length - 1];
  }
  function close() { open = false; $('#modal').classList.add('hidden'); $('#modal').innerHTML = ''; }

  E.chronicle = {
    isOpen: () => open,
    toggle() {
      if (open) { close(); return; }
      if (E.stats && E.stats.isOpen()) return;
      open = true;
      render();
      const inp = $('#chron-q'); if (inp && matchMedia('(pointer: fine)').matches) inp.focus();
    },
    // Keep the list up to date while it's open (only when something new is added)
    update() {
      if (!open) return;
      const S = E.sim.state;
      const ref = S.chronicle[S.chronicle.length - 1];
      if (ref === lastRef && S.chronicle.length === lastLen) return;
      lastLen = S.chronicle.length; lastRef = ref;
      const el = $('#chron-list');
      if (el) { const top = el.scrollTop; el.innerHTML = listHtml(S); el.scrollTop = top; }
    },
  };
})(window.EVO);
