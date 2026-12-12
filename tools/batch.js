// Runs lots of games without a browser, to see how far towns get: node tools/batch.js <games> <days> [difficulty] [startSeed]
// Prints one line per game (biome, seed, era reached, day each era was reached, population, outcome) and a summary.
const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..', 'js') + '/';
const SRC = ['core', 'names', 'data', 'data_ages', 'world', 'clock', 'sim'].map((f) => [f, fs.readFileSync(dir + f + '.js', 'utf8')]);
const games = +(process.argv[2] || 12), days = +(process.argv[3] || 60), diff = process.argv[4] || 'hard', seed0 = +(process.argv[5] || 1000);
const BIOMES = ['temperate', 'boreal', 'coastal', 'steppe', 'arid'];
const rows = [];
for (let g = 0; g < games; g++) {
  const ctx = { console: { log() {}, warn() {}, error: console.error }, Date, Math, JSON }; ctx.window = ctx; vm.createContext(ctx);
  for (const [f, src] of SRC) vm.runInContext(src, ctx, { filename: f });
  const E = ctx.EVO, seed = seed0 + g, biome = BIOMES[seed % BIOMES.length];
  const S0 = E.sim.newState(seed, {}, { biome }); S0.live = false;
  // Start in early spring so every run sees the same seasons
  // Arrive at a different hour of the day in each game (UTC; Cairns is UTC+10)
  S0.clockMs = Date.UTC(2026, 8, 1, (seed * 7) % 24, 0, 0);
  if (S0.settings) S0.settings.difficulty = diff; S0.difficulty = diff;
  let collapsed = null;
  E.onCollapse = () => { collapsed = E.sim.state.elapsed / 86400; };
  const eraDay = { 0: 0 }; let peak = 0; const t0 = Date.now();
  for (let d = 0; d < days && collapsed == null; d++) {
    for (let i = 0; i < 43200 && collapsed == null; i++) E.sim.step(2);
    const S = E.sim.state;
    if (S.eraIdx in eraDay === false) eraDay[S.eraIdx] = d + 1;
    peak = Math.max(peak, S.villagers.length);
    if (!S.villagers.length) collapsed = d + 1;
  }
  const S = E.sim.state;
  const r = { biome, seed, era: S.eraIdx, eraLabel: E.ERAS[S.eraIdx].label, eraDay, pop: S.villagers.length, peak, techs: Object.keys(S.techs).length,
    births: S.stats.births, deaths: S.stats.deaths, collapsed, secs: Math.round((Date.now() - t0) / 1000) };
  r.causes = {}; for (const d of S.dead) r.causes[d.cause] = (r.causes[d.cause] || 0) + 1;
  rows.push(r);
  console.log(`${biome.padEnd(9)} seed ${seed}: ${r.eraLabel.padEnd(16)} techs ${String(r.techs).padStart(2)} pop ${String(r.pop).padStart(3)} (peak ${r.peak}) births ${r.births} deaths ${r.deaths}` +
    ` eras@day ${JSON.stringify(eraDay)}${collapsed != null ? ` DIED OUT day ${Math.round(collapsed)}` : ''} [${r.secs}s]`);
  console.log('   deaths: ' + Object.entries(r.causes).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', '));
}
console.log('\nSUMMARY ' + JSON.stringify(rows));
