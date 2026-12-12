'use strict';
// Boot, main loop, save/load and the app-level controls used by the debug panel.
(function (E) {
  const SAVE_KEY = 'evoframe.save.v1';
  const SET_KEY = 'evoframe.settings.v1';
  const lsGet = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const lsDel = (k) => { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } };
  const params = new URLSearchParams(location.search);

  let settings = { lat: -16.92, lon: 145.77, daysPerSeason: 7, seasonMode: 'game', v: 2 };
  try {
    const saved = JSON.parse(lsGet(SET_KEY) || '{}');
    // Settings saved by older versions: keep the location but go back to the default 7-day game seasons
    if (saved.v !== 2) { delete saved.daysPerSeason; delete saved.seasonMode; saved.v = 2; }
    Object.assign(settings, saved);
  } catch (e) { /* ignore */ }

  const app = (E.app = {
    speed: 1, paused: false, stepsLast: 0,
    opts: { labels: false, needs: false, nodes: false, hitbox: false, nolight: false, autocam: true, hud: true, debugOnStart: params.has('debug') },

    saveSettings() { lsSet(SET_KEY, JSON.stringify(settings)); },
    save() { lsSet(SAVE_KEY, E.sim.serialize()); },
    load() {
      const j = lsGet(SAVE_KEY);
      if (!j) return false;
      try { E.sim.load(j); } catch (e) { console.warn('Save could not be loaded:', e); return false; }
      E.render.reset();
      if (E.ui.onNewWorld) E.ui.onNewWorld();
      return true;
    },
    wipe() { lsDel(SAVE_KEY); app.newWorld(Math.floor(Math.random() * 1e9), null, false); },

    newWorld(seed, biome, keepHistory) {
      const prev = E.sim.state;
      const past = prev ? prev.pastTowns.slice() : [];
      if (keepHistory && prev) {
        past.push({ name: prev.townName || 'An unnamed camp', years: prev._env ? prev._env.year : 1, peak: prev.stats.peakPop });
      }
      E.sim.newState(seed, settings, { biome, pastTowns: past, attempt: prev && keepHistory ? (prev.attempt || 1) + 1 : 1 });
      E.render.reset();
      if (E.ui.onNewWorld) E.ui.onNewWorld();
      app.save();
    },

    setSpeed(s) {
      app.speed = s;
      if (s !== 1) E.sim.state.live = false;
    },
    syncLive() {
      const S = E.sim.state;
      S.live = true;
      S.clockMs = Date.now();
      app.speed = 1;
      app.paused = false;
    },
    advance(sec) {
      const S = E.sim.state;
      S.live = false;
      for (let left = sec; left > 0; left -= 2) E.sim.step(Math.min(2, left));
    },
    jump(which) {
      const S = E.sim.state, env = S._env;
      let t = null;
      if (which === 'dawn' && env.rise) t = env.rise - 15 * 60000;
      if (which === 'noon') t = env.noon;
      if (which === 'dusk' && env.set) t = env.set - 10 * 60000;
      if (which === 'midnight') { const d = new Date(S.clockMs); d.setHours(24, 0, 0, 0); t = d.getTime(); }
      if (t == null) return;
      S.live = false;
      S.clockMs = t;
      E.sim.step(0.01);
    },
    setLocation(lat, lon) {
      if (!isFinite(lat) || !isFinite(lon)) return;
      settings.lat = E.clamp(lat, -89.9, 89.9);
      settings.lon = E.clamp(lon, -180, 180);
      Object.assign(E.sim.state.settings, settings);
      app.saveSettings();
    },
    setCalendar(mode, dps) {
      settings.seasonMode = mode === 'real' ? 'real' : 'game';
      if (isFinite(dps) && dps >= 1) settings.daysPerSeason = Math.min(365, dps);
      Object.assign(E.sim.state.settings, settings);
      app.saveSettings();
    },
    exportJSON() {
      const blob = new Blob([E.sim.serialize()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `evoframe-${E.sim.state.townName || 'world'}-${E.sim.state.seed}.json`.replace(/\s+/g, '_');
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
    importJSON(txt) {
      try { E.sim.load(txt); E.render.reset(); E.ui.onNewWorld(); app.save(); }
      catch (e) { alert('Could not import that file: ' + e.message); }
    },
  });

  // Play through the time the frame was switched off (up to two weeks). It runs on screen in fast forward, a chunk each
  // frame, with a progress message, so a long catch-up never freezes the screen. Anything over two weeks is skipped.
  const MAX_AWAY = 14 * E.DAY;
  function catchUp() {
    const S = E.sim.state;
    if (!S.live || !S.savedAt) return;
    const gap = (Date.now() - S.savedAt) / 1000;
    if (gap < 10) return;
    const sim = Math.min(gap, MAX_AWAY);
    S.live = false;
    S.clockMs = Date.now() - sim * 1000;
    app.catching = { S, left: sim, total: sim, away: gap };
    let el = document.getElementById('catchup');
    if (!el) { el = document.createElement('div'); el.id = 'catchup'; document.getElementById('stage').appendChild(el); }
    el.classList.add('show');
  }
  const spanText = (sec) => (sec >= 2 * E.DAY ? `${(sec / E.DAY).toFixed(1)} days` : sec >= 3600 ? `${(sec / 3600).toFixed(1)} hours` : `${Math.round(sec / 60)} minutes`);
  function catchUpStep() {
    const C = app.catching, S = C.S;
    const tEnd = performance.now() + 45;
    while (C.left > 0 && performance.now() < tEnd && S === E.sim.state && S.villagers.length) {
      const d = Math.min(4, C.left); E.sim.step(d); C.left -= d;
    }
    const el = document.getElementById('catchup');
    const done = C.total - C.left;
    if (el) el.textContent = `Catching up on the time the frame was off: day ${Math.min(Math.ceil(C.total / E.DAY), Math.floor(done / E.DAY) + 1)} of ${Math.ceil(C.total / E.DAY)} (${Math.round(done / C.total * 100)}%)`;
    if (C.left > 0 && S === E.sim.state && S.villagers.length) return;
    // Done (or the town died, or a new one started): back to real time
    app.catching = null;
    if (el) el.classList.remove('show');
    if (S === E.sim.state) {
      S.live = true;
      S.clockMs = Date.now();
      E.sim.note(`(${spanText(C.away)} passed while the frame was off${C.away > C.total ? `; the town lived through the first ${spanText(C.total)}` : ''})`);
      app.save();
    }
  }

  function boot() {
    const seedParam = params.get('seed');
    const fresh = params.has('fresh') || seedParam != null;
    if (fresh || !app.load()) {
      E.sim.newState(seedParam != null ? parseInt(seedParam, 10) || 1 : Math.floor(Math.random() * 1e9), settings, { biome: params.get('biome') });
    } else {
      Object.assign(E.sim.state.settings, settings);
      app.saveSettings();
      catchUp();
    }
    // When everyone has died: pause on a summary of the run, then start a new town
    E.onCollapse = () => {
      const fresh = () => app.newWorld(Math.floor(Math.random() * 1e9), null, true);
      if (E.stats && document.getElementById('modal')) E.stats.endOfRun(fresh); else fresh();
    };
    E.render.init(document.getElementById('game'), document.getElementById('overlay'));
    E.ui.init();
    // Never save half way through a catch-up: the save would think the town was already up to date
    window.addEventListener('beforeunload', () => { if (!app.catching) app.save(); });

    let last = performance.now(), acc = 0, saveT = 0;
    function frame(ts) {
      const rdt = Math.min(0.25, Math.max(0, (ts - last) / 1000));
      last = ts;
      if (app.catching) { catchUpStep(); app.stepsLast = 0; }
      else if (!app.paused) {
        acc += rdt * app.speed;
        const maxStep = app.speed <= 10 ? 0.25 : app.speed <= 600 ? 1 : app.speed <= 3600 ? 2 : app.speed <= 21600 ? 4 : 6;
        let n = 0;
        // Keep the screen smooth: spend at most ~28 ms a frame on the simulation and drop the rest
        // At 12 and 24 h/s, give the simulation more of each frame (the picture updates less smoothly)
        const tEnd = performance.now() + (app.speed > 21600 ? 45 : 28);
        while (acc > 1e-6 && n < 6000) {
          const d = Math.min(acc, maxStep); E.sim.step(d); acc -= d; n++;
          if ((n & 15) === 0 && performance.now() > tEnd) break;
        }
        if (n >= 6000 || acc > app.speed) acc = 0;
        app.stepsLast = n;
        if (E.sim.state.live) E.sim.state.clockMs = Date.now();
      } else app.stepsLast = 0;
      E.ui.update(rdt);
      E.render.draw(E.sim.state, E.cam, app, rdt);
      saveT += rdt;
      if (saveT > 30 && !app.catching) { saveT = 0; app.save(); }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  window.addEventListener('DOMContentLoaded', boot);
})(window.EVO);
