'use strict';
// Biomes and world generation. A world is a 1D strip of terrain (side-scroller)
// with resource nodes (trees, bushes, rocks), a creek and maybe a sea.
(function (E) {
  E.BIOMES = {
    temperate: {
      label: 'Temperate Woodland', cultures: ['anglo', 'latin'], baseTemp: 11, amp: 11, wet: 0.35, floods: 1,
      wolves: 1, trees: { oak: 3, pine: 1, birch: 1 }, treeD: 0.55, bushD: 0.3, rockD: 0.12, sea: false,
      style: 'timber', bush: 'berry',
      pal: { grass: '#5a9a3c', grass2: '#467d30', dirt: '#6e4b2f', dirt2: '#5a3c25', far: '#8aa3c4', mid: '#5f8a62' },
      clothes: ['#8b5a2b', '#556b2f', '#7a3b3b', '#4a5d7a', '#8a7a4a', '#6b4f6b'],
    },
    boreal: {
      label: 'Boreal Taiga', cultures: ['nordic'], baseTemp: 1, amp: 14, wet: 0.3, floods: 0.6,
      wolves: 1.8, trees: { spruce: 3, pine: 2, birch: 1 }, treeD: 0.65, bushD: 0.2, rockD: 0.2, sea: false,
      style: 'log', bush: 'berry',
      pal: { grass: '#4f7f4a', grass2: '#3d6639', dirt: '#5c4a3a', dirt2: '#4a3a2d', far: '#9fb0c8', mid: '#4b6b5a' },
      clothes: ['#7a2e2e', '#3f4f6b', '#5a4632', '#2f5a4f', '#8a8a7a', '#6a3f2a'],
    },
    coastal: {
      label: 'Tropical Coast', cultures: ['island'], baseTemp: 24, amp: 4, wet: 0.45, floods: 1.6,
      wolves: 0.25, trees: { palm: 3, oak: 1 }, treeD: 0.4, bushD: 0.35, rockD: 0.08, sea: true,
      style: 'stilt', bush: 'berry',
      pal: { grass: '#62a845', grass2: '#4d8c36', dirt: '#b89a62', dirt2: '#a0844f', far: '#7fb0c8', mid: '#4f9a6a' },
      clothes: ['#d9a441', '#c2523c', '#2f8a8a', '#e0d6b8', '#3f6fa8', '#8a4f8a'],
    },
    steppe: {
      label: 'Windswept Steppe', cultures: ['steppe'], baseTemp: 8, amp: 17, wet: 0.2, floods: 0.7,
      wolves: 1.3, trees: { birch: 2, pine: 1 }, treeD: 0.15, bushD: 0.25, rockD: 0.2, sea: false,
      style: 'yurt', bush: 'berry',
      pal: { grass: '#9aa64e', grass2: '#7f8a3f', dirt: '#7a5f3e', dirt2: '#634c31', far: '#a9b4c4', mid: '#8a9460' },
      clothes: ['#a33b3b', '#3b5ea3', '#c29a3b', '#5e3b2a', '#2a5e4f', '#7a6a9a'],
    },
    arid: {
      label: 'Red Desert', cultures: ['desert', 'latin'], baseTemp: 22, amp: 9, wet: 0.08, floods: 1.2,
      wolves: 0.6, trees: { acacia: 2, cactus: 2, palm: 1 }, treeD: 0.18, bushD: 0.18, rockD: 0.3, sea: false,
      style: 'adobe', bush: 'scrub',
      pal: { grass: '#b59a5a', grass2: '#9c8148', dirt: '#b5683f', dirt2: '#9a5533', far: '#d4a77a', mid: '#b87d52' },
      clothes: ['#e8dcc0', '#b54a2f', '#3f6f8a', '#d4a03f', '#6a4a3a', '#8a3f5a'],
    },
  };

  // House styles: colours + silhouette, picked per biome.
  // cover/cover2/pole are used by the first-tier lean-to shelters
  E.STYLES = {
    timber: { wall: '#9a7a52', wall2: '#5e4430', roof: '#8a4a30', roof2: '#6a3522', shape: 'gable', cover: '#6a8a3a', cover2: '#4f6e2a', pole: '#6a4a2e', label: 'Timber' },
    log: { wall: '#7a5634', wall2: '#5a3e25', roof: '#4f3f2e', roof2: '#3a2e22', shape: 'gable', cover: '#2f5a44', cover2: '#24483a', pole: '#5a3e25', label: 'Log' },
    stilt: { wall: '#c9a66b', wall2: '#a88a55', roof: '#d9c07a', roof2: '#b89e5a', shape: 'stilt', cover: '#c8b070', cover2: '#a89050', pole: '#6a4a2e', label: 'Stilt' },
    yurt: { wall: '#e0d6c0', wall2: '#c0b49a', roof: '#a33b3b', roof2: '#7f2d2d', shape: 'dome', cover: '#d8c8a8', cover2: '#b8a888', pole: '#6a4a2e', label: 'Yurt' },
    adobe: { wall: '#c98a5a', wall2: '#a87048', roof: '#b07a4a', roof2: '#8a5a38', shape: 'flat', cover: '#b89a60', cover2: '#9a7c48', pole: '#6a4a2e', label: 'Adobe' },
  };

  E.world = {
    generate(seed, biomeKey) {
      const r = E.seeded(seed);
      const keys = Object.keys(E.BIOMES);
      let biome = keys[Math.floor(r() * keys.length)];
      if (biomeKey && E.BIOMES[biomeKey]) biome = biomeKey;
      const B = E.BIOMES[biome];
      const culture = E.pick(r, B.cultures);
      const W = 4000;
      const centerX = 1800 + Math.floor(r() * 400);
      let creekX = (B.sea || r() < 0.5) ? centerX - 190 - r() * 200 : centerX + 190 + r() * 200;
      creekX = Math.round(E.clamp(creekX, 80, W - 320));
      const shore = W - 300;

      const raw = (x) => 144 + (E.fbm1(x / 110, seed, 4) - 0.5) * 46 + (E.fbm1(x / 420, seed + 31, 2) - 0.5) * 22 + (E.noise1(x / 18, seed + 9) - 0.5) * 5;
      const centerH = raw(centerX);
      const ground = new Array(W);
      for (let x = 0; x < W; x++) {
        let h = raw(x);
        const flat = 1 - E.smooth(40, 110, Math.abs(x - centerX));
        h = E.lerp(h, centerH, flat);
        // Gentler land around the town so it has room to spread
        const town = 1 - E.smooth(150, 700, Math.abs(x - centerX));
        h = E.lerp(h, centerH + (h - centerH) * 0.45, town * (1 - flat));
        const dk = (x - creekX) / 12;
        h += 15 * Math.exp(-dk * dk);
        if (B.sea && x > shore) h += Math.pow((x - shore) / 260, 1.4) * 48;
        ground[x] = Math.round(E.clamp(h, 108, 178));
      }

      let rim = Math.min(ground[Math.max(0, creekX - 26)], ground[Math.min(W - 1, creekX + 26)]);
      // Keep the camp well above the creek so floods threaten the edges, not the hearth
      const lift = ground[centerX] - (rim - 12);
      if (lift > 0) {
        for (let x = 0; x < W; x++) ground[x] = Math.round(ground[x] - lift * (1 - E.smooth(70, 170, Math.abs(x - centerX))));
        rim = Math.min(ground[Math.max(0, creekX - 26)], ground[Math.min(W - 1, creekX + 26)]);
      }
      const water = new Array(W).fill(0);
      const creekY = rim + 5;
      // Fill the creek basin outwards from its centre so water always sits between two banks
      let a = creekX, b = creekX;
      while (a > 1 && ground[a - 1] > creekY && creekX - a < 60) a--;
      while (b < W - 2 && ground[b + 1] > creekY && b - creekX < 60) b++;
      // If the basin ran on, build up a bank so the water can't hang in mid-air
      if (ground[a - 1] > creekY) for (let i = 1; i <= 4; i++) ground[a - i] = Math.min(ground[a - i], creekY - 1 - Math.floor(i / 2));
      if (ground[b + 1] > creekY) for (let i = 1; i <= 4; i++) ground[b + i] = Math.min(ground[b + i], creekY - 1 - Math.floor(i / 2));
      for (let x = a; x <= b; x++) if (ground[x] > creekY) water[x] = creekY;
      const creekA = a, creekB = b;
      const seaY = 162;
      let landMax = W - 6;
      if (B.sea) {
        for (let x = shore; x < W; x++) if (ground[x] > seaY) water[x] = seaY;
        for (let x = shore; x < W; x++) if (water[x]) { landMax = x - 2; break; }
      }
      const landMin = 6;

      // Resource nodes
      const nodes = [];
      let nid = 1;
      const add = (o) => { o.id = nid++; o.amt = o.max; o.claim = null; nodes.push(o); return o; };
      const blocked = (x) => water[x] || water[x - 3] || water[x + 3] || Math.abs(x - centerX) < 30;
      let lastTree = -99, lastBush = -99, lastRock = -99;
      for (let x = 10; x < landMax - 6; x++) {
        if (blocked(x)) continue;
        const dens = E.fbm1(x / 60, seed + 77, 3);
        if (x - lastTree > 6 && r() < B.treeD * 0.16 * (dens > 0.5 ? 1.6 : 0.45)) {
          lastTree = x;
          add({ type: 'tree', kind: E.wpick(r, B.trees), x, max: 5 + Math.floor(r() * 5), grow: 1, v: r() });
          continue;
        }
        if (x - lastBush > 9 && r() < B.bushD * 0.08) {
          lastBush = x;
          add({ type: 'bush', kind: B.bush, x, max: 4 + Math.floor(r() * 3), grow: 1, v: r() });
          continue;
        }
        if (x - lastRock > 12 && r() < B.rockD * 0.08) {
          lastRock = x;
          add({ type: 'rock', kind: 'rock', x, max: 6 + Math.floor(r() * 9), grow: 1, v: r() });
        }
      }
      // Guarantee a little of everything close to camp so the start is survivable
      const near = (d) => Math.round(centerX + (r() < 0.5 ? -1 : 1) * (40 + r() * d));
      for (let i = 0; i < 3; i++) {
        const x = near(70); if (!water[x]) add({ type: 'tree', kind: E.wpick(r, B.trees), x, max: 7, grow: 1, v: r() });
      }
      for (let i = 0; i < 2; i++) {
        const x = near(90); if (!water[x]) add({ type: 'bush', kind: B.bush, x, max: 5, grow: 1, v: r() });
      }
      { const x = near(120); if (!water[x]) add({ type: 'rock', kind: 'rock', x, max: 10, grow: 1, v: r() }); }

      // Some trees bear fruit (decided by hash so the rest of the world stays the same for a seed)
      for (const n of nodes) if (n.type === 'tree') E.world.fruitFor(n, biome, seed);

      const fishSpots = [creekA - 2, creekB + 2];
      const waterSpots = [creekA - 2, creekB + 2];
      if (B.sea) fishSpots.push(landMax - 2);

      return {
        seed, biome, culture, style: B.style, W, ground, water, landMin, landMax, centerX,
        creekX, creekY, creekA, creekB, seaY, nodes, nextNodeId: nid, fishSpots, waterSpots,
        wear: new Array(W).fill(0), ver: 0,
      };
    },
    // Mark a tree as a fruit tree when its kind can bear fruit here
    fruitFor(n, biome, seed, force) {
      const F = E.FRUIT && E.FRUIT[biome];
      if (!F || F.trees.indexOf(n.kind) < 0) return;
      if (force || E.hash(n.id * 31 + 7, (seed | 0) + 55) < F.p) { n.fruit = F.fruit; n.fr = n.fr || 0; }
    },
  };
})(window.EVO);
