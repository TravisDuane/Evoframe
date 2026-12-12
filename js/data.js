'use strict';
// Static game data: eras, technology, buildings, furniture (props) and wildlife.
(function (E) {
  E.ERAS = [
    { id: 'stone', label: 'Stone Age' },
    { id: 'bronze', label: 'Bronze Age', gate: 'smelting' },
    { id: 'iron', label: 'Iron Age', planned: true },
    { id: 'classical', label: 'Classical Age', planned: true },
    { id: 'medieval', label: 'Medieval Age', planned: true },
    { id: 'industrial', label: 'Industrial Age', planned: true },
    { id: 'modern', label: 'Modern Age', planned: true },
  ];

  // Learned in listed order once requirements are met and knowledge is banked.
  E.TECH = {
    shelter: { label: 'Shelter building', era: 'stone', cost: 60, req: [] },
    spirits: { label: 'Spirit worship', era: 'stone', cost: 120, req: [] },
    stonetools: { label: 'Stone tools', era: 'stone', cost: 210, req: [] },
    traps: { label: 'Snares and traps', era: 'stone', cost: 180, req: [] },
    herbalism: { label: 'Herbal medicine', era: 'stone', cost: 240, req: [] },
    fishing: { label: 'Fishing spears and nets', era: 'stone', cost: 240, req: ['stonetools'] },
    spears: { label: 'Hunting spears', era: 'stone', cost: 300, req: ['stonetools'] },
    archery: { label: 'Bows and arrows', era: 'stone', cost: 420, req: ['spears'] },
    pottery: { label: 'Pottery', era: 'stone', cost: 450, req: [] },
    carpentry: { label: 'Carpentry', era: 'stone', cost: 600, req: ['shelter', 'stonetools'] },
    storage: { label: 'Food storage', era: 'stone', cost: 600, req: ['pottery', 'carpentry'] },
    fortification: { label: 'Watchtowers', era: 'stone', cost: 650, req: ['carpentry'] },
    boats: { label: 'Boat building', era: 'stone', cost: 700, req: ['fishing', 'carpentry'] },
    farming: { label: 'Farming', era: 'stone', cost: 840, req: ['carpentry'] },
    brewing: { label: 'Brewing', era: 'stone', cost: 560, req: ['farming', 'pottery'] },
    fishponds: { label: 'Fish ponds', era: 'stone', cost: 780, req: ['fishing', 'carpentry'] },
    beekeeping: { label: 'Beekeeping', era: 'stone', cost: 700, req: ['farming'] },
    husbandry: { label: 'Animal herding', era: 'stone', cost: 900, req: ['farming'] },
    apiary: { label: 'Bee smokers and suits', era: 'stone', cost: 500, req: ['beekeeping'] },
    smoking: { label: 'Smoking meat and fish', era: 'stone', cost: 520, req: ['fishing', 'carpentry'] },
    masonry: { label: 'Masonry', era: 'stone', cost: 1020, req: ['carpentry'] },
    mining: { label: 'Mining', era: 'stone', cost: 1140, req: ['masonry'] },
    smelting: { label: 'Bronze smelting', era: 'bronze', cost: 1440, req: ['mining', 'pottery'] },
    bronzetools: { label: 'Bronze tools', era: 'bronze', cost: 1260, req: ['smelting'] },
    trade: { label: 'Trade and markets', era: 'bronze', cost: 1300, req: ['smelting'] },
    weaving: { label: 'Weaving', era: 'bronze', cost: 1200, req: ['smelting', 'farming'] },
    writing: { label: 'Writing', era: 'bronze', cost: 1500, req: ['smelting'] },
    priesthood: { label: 'Priesthood and temples', era: 'bronze', cost: 1300, req: ['spirits', 'smelting'] },
    longhouse: { label: 'Timber longhouses', era: 'bronze', cost: 1560, req: ['bronzetools'] },
    sculpture: { label: 'Sculpture', era: 'bronze', cost: 1500, req: ['masonry', 'bronzetools'] },
    scholarship: { label: 'Scholarship', era: 'bronze', cost: 1900, req: ['writing'] },
  };

  // kind decides behaviour. from: the building this upgrades. max: how many a town builds.
  // dist: preferred distance from the fire. only: biome restriction.
  E.BUILD = {
    campfire: { label: 'Campfire', kind: 'fire', w: 10, cost: { wood: 5 }, work: 180, cap: 0, hp: 60 },
    hearth: { label: 'Stone hearth', kind: 'fire', w: 12, cost: { stone: 10, wood: 2 }, work: 2000, cap: 0, hp: 220, tech: 'masonry', from: 'campfire' },
    shelter: { label: 'Lean-to', kind: 'home', tier: 1, w: 16, cost: { wood: 10 }, work: 2800, cap: 2, hp: 90, tech: 'shelter' },
    hut: { label: 'Hut', kind: 'home', tier: 2, w: 20, cost: { wood: 20, stone: 6 }, work: 6400, cap: 4, hp: 200, tech: 'carpentry', from: 'shelter' },
    house: { label: 'Longhouse', kind: 'home', tier: 3, w: 24, cost: { wood: 30, stone: 16, bronze: 2 }, work: 12800, cap: 6, hp: 320, tech: 'longhouse', from: 'hut' },
    field: { label: 'Field', kind: 'field', w: 26, cost: { wood: 4 }, work: 2000, cap: 0, hp: 999, tech: 'farming' },
    fishpond: { label: 'Fish pond', kind: 'pond', w: 18, cost: { wood: 8, stone: 8 }, work: 4000, cap: 0, hp: 150, tech: 'fishponds' },
    smelter: { label: 'Smelter', kind: 'smelter', w: 12, cost: { stone: 16, wood: 6 }, work: 5200, cap: 0, hp: 200, tech: 'smelting' },
    kiln: { label: 'Pottery kiln', kind: 'kiln', w: 10, cost: { stone: 8, wood: 4 }, work: 4000, hp: 200, tech: 'pottery', max: 1, dist: 64 },
    granary: { label: 'Granary', kind: 'store', w: 14, cost: { wood: 16, stone: 4 }, work: 5600, hp: 180, tech: 'storage', max: 1, dist: 64 },
    shrine: { label: 'Spirit shrine', kind: 'shrine', w: 10, cost: { wood: 6, stone: 4 }, work: 3600, hp: 200, tech: 'spirits', max: 1, dist: 90 },
    healer: { label: "Healer's hut", kind: 'healer', w: 16, cost: { wood: 12 }, work: 4800, hp: 150, tech: 'herbalism', max: 1, dist: 70 },
    well: { label: 'Well', kind: 'well', w: 8, cost: { stone: 12, wood: 2 }, work: 4800, hp: 300, tech: 'masonry', max: 1, dist: 50 },
    bridge: { label: 'Bridge', kind: 'bridge', w: 20, cost: { wood: 24 }, work: 7200, hp: 300, tech: 'carpentry', max: 1 },
    tower: { label: 'Watchtower', kind: 'tower', w: 8, cost: { wood: 18 }, work: 6000, hp: 200, tech: 'fortification', max: 1 },
    wall: { label: 'Palisade', kind: 'wall', w: 6, cost: { wood: 20 }, work: 4800, hp: 300, tech: 'fortification', max: 2 },
    hives: { label: 'Beehives', kind: 'hives', w: 10, cost: { wood: 6 }, work: 2000, hp: 120, tech: 'beekeeping', max: 1, dist: 110 },
    pen: { label: 'Animal pen', kind: 'pen', w: 26, cost: { wood: 14 }, work: 4000, hp: 200, tech: 'husbandry', max: 2, dist: 110 },
    dock: { label: 'Fishing dock', kind: 'dock', w: 14, cost: { wood: 20 }, work: 6000, hp: 200, tech: 'boats', max: 1, only: 'coastal' },
    loom: { label: "Weaver's loom", kind: 'loom', w: 12, cost: { wood: 12 }, work: 3600, hp: 150, tech: 'weaving', max: 1, dist: 64 },
    market: { label: 'Market', kind: 'market', w: 22, cost: { wood: 20 }, work: 6000, hp: 200, tech: 'trade', max: 1, dist: 64 },
    smithy: { label: 'Smithy', kind: 'smithy', w: 14, cost: { stone: 16, wood: 10 }, work: 8000, hp: 300, tech: 'bronzetools', max: 1, dist: 70 },
    school: { label: 'School', kind: 'school', w: 20, cost: { wood: 20, stone: 10 }, work: 10000, hp: 300, tech: 'writing', max: 1, dist: 70 },
    library: { label: 'Library', kind: 'library', w: 20, cost: { stone: 30, wood: 10 }, work: 14000, hp: 400, tech: 'scholarship', max: 1, dist: 80 },
    temple: { label: 'Temple', kind: 'shrine', w: 22, cost: { stone: 30, wood: 12, bronze: 2 }, work: 16000, hp: 500, tech: 'priesthood', from: 'shrine' },
    statue: { label: 'Statue', kind: 'statue', w: 8, cost: { stone: 24, bronze: 2 }, work: 12000, hp: 800, tech: 'sculpture', max: 1, dist: 30 },
    // Optional extras: a town only builds these if they suit its character
    smokehouse: { label: 'Smokehouse', kind: 'smokehouse', w: 12, cost: { wood: 12, stone: 4 }, work: 3600, hp: 180, tech: 'smoking', max: 1, dist: 90, fx: { spoil: -0.25 } },
    oven: { label: 'Clay oven', kind: 'oven', w: 10, cost: { stone: 10, wood: 2 }, work: 3000, hp: 220, tech: 'pottery', max: 1, dist: 40, fx: { mood: 1 } },
    herbgarden: { label: 'Herb garden', kind: 'herbgarden', w: 16, cost: { wood: 4 }, work: 2000, hp: 999, tech: 'herbalism', max: 1, dist: 80, fx: { heal: 1 } },
    stonecircle: { label: 'Standing stones', kind: 'shrine', w: 20, cost: { stone: 24 }, work: 6000, hp: 900, tech: 'spirits', max: 1, dist: 160, fx: { mood: 2 } },
    archery: { label: 'Archery butts', kind: 'archery', w: 16, cost: { wood: 10 }, work: 2400, hp: 150, tech: 'archery', max: 1, dist: 140, fx: { def: 1 } },
    stall: { label: 'Market stall', kind: 'stall', w: 10, cost: { wood: 8 }, work: 1600, hp: 120, tech: 'pottery', max: 3, per: 8, dist: 50 },
    // A shaft dug down into the rock with tunnels running off it. Miners go underground for stone and ore.
    mineshaft: { label: 'Mine shaft', kind: 'mineshaft', w: 12, cost: { wood: 14, stone: 4 }, work: 4200, hp: 300, tech: 'mining', max: 1, dist: 120 },
    // Somewhere to drink, sing and occasionally start a fight. Becomes the tavern in the Medieval Age.
    alehouse: { label: 'Alehouse', kind: 'fun', w: 20, cost: { wood: 18, stone: 4 }, work: 5200, hp: 220, tech: 'brewing', max: 1, dist: 80, fx: { mood: 2 } },
  };
  // Order in which towns add their public buildings once homes are sorted
  E.CIVIC_ORDER = ['kiln', 'shrine', 'healer', 'oven', 'stall', 'granary', 'well', 'herbgarden', 'mineshaft', 'bridge', 'tower', 'stonecircle', 'wall', 'hives',
    'smokehouse', 'alehouse', 'archery', 'pen', 'dock', 'loom', 'market', 'smithy', 'school', 'library', 'statue'];

  // Craftable items. per: how many per person the town aims to keep. need: materials used.
  E.ITEMS = {
    baskets: { label: 'Baskets', verb: 'Weaving a basket', per: 0.4, need: {} },
    rope: { label: 'Rope', verb: 'Twisting rope', per: 0.3, need: { fibre: 1 } },
    clothes: { label: 'Hide clothes', verb: 'Sewing hide clothes', per: 1, need: { hides: 1 } },
    // Seasonal wear: fur-lined winter coats keep the cold out, light linen keeps people cool in a long hot summer
    furs: { label: 'Winter furs', verb: 'Stitching a fur-lined coat', per: 1, need: { hides: 1 }, season: 'cold' },
    linens: { label: 'Light linen clothes', verb: 'Weaving light summer clothes', per: 1, need: { fibre: 2 }, season: 'hot' },
    beesuits: { label: 'Bee suits and smokers', verb: 'Sewing a bee suit', per: 0.08, need: { fibre: 2, wood: 1 }, tech: 'apiary' },
    nets: { label: 'Fishing nets', verb: 'Knotting a net', per: 0.2, need: {}, tech: 'fishing' },
    pots: { label: 'Clay pots', verb: 'Shaping a clay pot', per: 0.5, need: {}, tech: 'pottery', at: 'kiln' },
    toys: { label: 'Toys', verb: 'Carving a toy', per: 0.3, need: { wood: 1 }, tech: 'carpentry', kids: true },
    drums: { label: 'Drums', verb: 'Making a drum', per: 0.08, need: { hides: 1, wood: 1 }, tech: 'carpentry' },
    medicine: { label: 'Medicine', verb: 'Preparing medicine', per: 0.3, need: { herbs: 1 }, tech: 'herbalism', at: 'healer' },
    candles: { label: 'Candles', verb: 'Dipping candles', per: 0.4, need: { wax: 1 }, tech: 'beekeeping' },
    cloth: { label: 'Woven cloth', verb: 'Weaving cloth', per: 0.6, need: { wool: 1 }, tech: 'weaving', at: 'loom' },
    jewellery: { label: 'Jewellery', verb: 'Making jewellery', per: 0.2, need: { bronze: 1 }, tech: 'smelting', at: 'smithy' },
    scrolls: { label: 'Scrolls', verb: 'Writing scrolls', per: 0.4, need: {}, tech: 'writing', at: 'library' },
    blankets: { label: 'Blankets', verb: 'Stitching a blanket', per: 0.5, need: { hides: 1 } },
    shoes: { label: 'Leather shoes', verb: 'Making shoes', per: 0.6, need: { hides: 1 }, tech: 'stonetools' },
    flutes: { label: 'Bone flutes', verb: 'Carving a flute', per: 0.06, need: {}, tech: 'carpentry' },
    masks: { label: 'Festival masks', verb: 'Painting a mask', per: 0.06, need: { wood: 1 }, tech: 'spirits' },
    figurines: { label: 'Clay figurines', verb: 'Sculpting a figurine', per: 0.1, need: {}, tech: 'pottery', at: 'kiln' },
    lamps: { label: 'Oil lamps', verb: 'Making a lamp', per: 0.25, need: { wax: 1 }, tech: 'pottery' },
    sledges: { label: 'Wood sledges', verb: 'Building a sledge', per: 0.1, need: { wood: 2 }, tech: 'carpentry' },
    fishtraps: { label: 'Fish traps', verb: 'Weaving a fish trap', per: 0.1, need: { wood: 1 }, tech: 'fishing' },
    cradles: { label: 'Cradles', verb: 'Building a cradle', per: 0.08, need: { wood: 2 }, tech: 'carpentry' },
    bronzepots: { label: 'Bronze cooking pots', verb: 'Casting a cooking pot', per: 0.2, need: { bronze: 1 }, tech: 'smelting', at: 'smithy' },
    ale: { label: 'Ale', verb: 'Brewing ale', per: 0.6, need: { food: 2 }, tech: 'brewing', at: 'alehouse' },
    mirrors: { label: 'Bronze mirrors', verb: 'Polishing a mirror', per: 0.05, need: { bronze: 1 }, tech: 'smelting', at: 'smithy' },
    combs: { label: 'Carved combs', verb: 'Carving a comb', per: 0.2, need: {} },
  };

  E.LIVESTOCK = { temperate: ['sheep', 'chicken'], boreal: ['sheep', 'goat'], coastal: ['chicken', 'goat'], steppe: ['sheep', 'goat'], arid: ['goat', 'chicken'] };

  // Furniture set up around the fire. Built in this order (repeats allowed).
  E.PROPS = {
    logseat: { label: 'Log seat', w: 5, cost: { wood: 2 } },
    spit: { label: 'Cooking spit', w: 4, cost: { wood: 2 } },
    dryingrack: { label: 'Drying rack', w: 5, cost: { wood: 3 } },
    choppingblock: { label: 'Chopping block', w: 3, cost: { wood: 1 }, tech: 'stonetools' },
    waterjar: { label: 'Water jars', w: 4, cost: { wood: 1 }, tech: 'pottery' },
    pots: { label: 'Storage pots', w: 5, cost: { wood: 1 }, tech: 'pottery' },
    workbench: { label: 'Workbench', w: 7, cost: { wood: 6 }, tech: 'carpentry' },
    bench: { label: 'Bench', w: 7, cost: { wood: 4 }, tech: 'carpentry' },
    totem: { label: 'Totem pole', w: 3, cost: { wood: 8 }, tech: 'carpentry' },
    anvil: { label: 'Anvil', w: 4, cost: { bronze: 2, stone: 2 }, tech: 'bronzetools' },
    banner: { label: 'Town banner', w: 3, cost: { wood: 2 }, tech: 'weaving' },
  };
  E.PROP_ORDER = ['logseat', 'spit', 'logseat', 'dryingrack', 'choppingblock', 'waterjar', 'pots', 'workbench',
    'bench', 'totem', 'logseat', 'anvil', 'banner', 'bench'];

  // Wildlife. h: height in world units (for drowning). fight: damage when it fights back (boar always,
  // stags only, bears always). wolfFood: how long a carcass feeds a pack.
  E.ANIMALS = {
    rabbit: { label: 'Rabbit', food: 2, hide: 0, speed: 24, hp: 3, max: 6, scare: 28, h: 4, biomes: ['temperate', 'boreal', 'steppe', 'arid', 'coastal'] },
    deer: { label: 'Deer', food: 8, hide: 1, speed: 28, hp: 18, max: 5, scare: 48, herd: true, h: 12, fight: 3, stag: true, biomes: ['temperate', 'boreal', 'steppe'] },
    boar: { label: 'Boar', food: 6, hide: 1, speed: 18, hp: 24, max: 2, scare: 22, h: 6, fight: 8, biomes: ['temperate', 'arid'] },
    turtle: { label: 'Turtle', food: 4, hide: 0, speed: 3, hp: 6, max: 3, scare: 0, beach: true, h: 3, swims: true, biomes: ['coastal'] },
    lizard: { label: 'Lizard', food: 1, hide: 0, speed: 20, hp: 2, max: 4, scare: 20, h: 2, biomes: ['arid'] },
    bear: { label: 'Bear', food: 16, hide: 2, speed: 17, hp: 70, max: 0, scare: 0, h: 14, fight: 16, rare: true, biomes: ['temperate', 'boreal'] },
  };

  // Fruit trees: some trees of these kinds bear fruit from spring to autumn. Picking it is food;
  // chopping the tree down loses it.
  E.FRUIT = {
    temperate: { trees: ['oak'], fruit: 'apple', label: 'apple', col: '#d83a3a', p: 0.28 },
    boreal: { trees: ['birch'], fruit: 'rowan', label: 'rowan', col: '#e0502a', p: 0.22 },
    coastal: { trees: ['oak', 'palm'], fruit: 'mango', label: 'mango', col: '#f0a030', p: 0.35 },
    steppe: { trees: ['birch'], fruit: 'apricot', label: 'apricot', col: '#f0b040', p: 0.2 },
    arid: { trees: ['palm'], fruit: 'dates', label: 'date palm', col: '#a0522d', p: 0.5 },
  };

  // Personal gear. Every villager carries their own and makes it themselves.
  // slot: axe | pick | weapon | rod. tier: better replaces worse. dur: uses before it breaks.
  // mult: work speed (axe, pick). hunt: chance to land a blow on game; reach: how close they need to get;
  // fight: damage against wolves, raiders and bears. at: needs a forge (any of the listed buildings).
  const FORGE = ['smithy', 'bloomery', 'guildhall', 'factory', 'carworks', 'steelworks', 'robotworks'];
  E.GEAR = {
    stoneaxe: { slot: 'axe', label: 'Stone axe', tier: 1, mult: 1, dur: 60, need: { stone: 1, wood: 1, fibre: 1 }, verb: 'Knapping a stone axe' },
    bronzeaxe: { slot: 'axe', label: 'Bronze axe', tier: 2, mult: 1.5, dur: 80, need: { bronze: 1, wood: 1 }, tech: 'bronzetools', at: FORGE, verb: 'Casting a bronze axe' },
    ironaxe: { slot: 'axe', label: 'Iron axe', tier: 3, mult: 2, dur: 150, need: { iron: 1, wood: 1 }, tech: 'irontools', at: FORGE, verb: 'Forging an iron axe' },
    steelaxe: { slot: 'axe', label: 'Steel axe', tier: 4, mult: 2.6, dur: 320, need: { iron: 1 }, tech: 'steel', at: FORGE, verb: 'Forging a steel axe' },
    stonepick: { slot: 'pick', label: 'Stone pick', tier: 1, mult: 1, dur: 60, need: { stone: 2, wood: 1, fibre: 1 }, verb: 'Lashing a stone pick' },
    bronzepick: { slot: 'pick', label: 'Bronze pick', tier: 2, mult: 1.5, dur: 80, need: { bronze: 1, wood: 1 }, tech: 'bronzetools', at: FORGE, verb: 'Casting a bronze pick' },
    ironpick: { slot: 'pick', label: 'Iron pick', tier: 3, mult: 2, dur: 150, need: { iron: 1, wood: 1 }, tech: 'irontools', at: FORGE, verb: 'Forging an iron pick' },
    steelpick: { slot: 'pick', label: 'Steel pick', tier: 4, mult: 2.6, dur: 320, need: { iron: 1 }, tech: 'steel', at: FORGE, verb: 'Forging a steel pick' },
    club: { slot: 'weapon', label: 'Wooden club', tier: 1, hunt: 0.35, reach: 5, fight: 7, dur: 40, need: { wood: 1 }, verb: 'Whittling a club', look: 'club' },
    spear: { slot: 'weapon', label: 'Stone spear', tier: 2, hunt: 0.6, reach: 28, thrown: true, fight: 11, dur: 40, need: { wood: 1, stone: 1, fibre: 1 }, tech: 'spears', verb: 'Shaping a spear', look: 'spear' },
    bow: { slot: 'weapon', label: 'Bow and arrows', tier: 3, hunt: 0.78, reach: 46, fight: 10, dur: 50, need: { wood: 2, fibre: 2 }, tech: 'archery', verb: 'Stringing a bow', look: 'bow' },
    bronzespear: { slot: 'weapon', label: 'Bronze spear', tier: 4, hunt: 0.8, reach: 30, thrown: true, fight: 16, dur: 90, need: { bronze: 1, wood: 1 }, tech: 'bronzetools', at: FORGE, verb: 'Casting a spearhead', look: 'spear' },
    ironsword: { slot: 'weapon', label: 'Iron sword', tier: 5, hunt: 0.6, reach: 6, fight: 24, dur: 160, need: { iron: 2 }, tech: 'irontools', at: FORGE, verb: 'Forging a sword', look: 'sword' },
    crossbow: { slot: 'weapon', label: 'Crossbow', tier: 6, hunt: 0.9, reach: 52, fight: 20, dur: 140, need: { iron: 1, wood: 2 }, tech: 'feudalism', at: FORGE, verb: 'Building a crossbow', look: 'bow' },
    musket: { slot: 'weapon', label: 'Musket', tier: 7, hunt: 0.9, reach: 60, fight: 32, dur: 200, need: { iron: 2, goods: 1 }, tech: 'steampower', at: FORGE, verb: 'Assembling a musket', look: 'gun' },
    rifle: { slot: 'weapon', label: 'Rifle', tier: 8, hunt: 0.95, reach: 70, fight: 40, dur: 300, need: { iron: 2, goods: 2 }, tech: 'electricity', at: FORGE, verb: 'Assembling a rifle', look: 'gun' },
    rod: { slot: 'rod', label: 'Fishing rod', tier: 1, catch: 0.15, dur: 40, need: { wood: 1, fibre: 1 }, verb: 'Making a fishing rod' },
    // Lights for getting about after dark. Durability is hours of use. A torch needs someone who can make fire.
    torch: { slot: 'light', label: 'Torch', tier: 1, dur: 14, need: { wood: 1, fibre: 1 }, fire: true, verb: 'Binding a torch', look: 'torch' },
    lantern: { slot: 'light', label: 'Oil lantern', tier: 2, dur: 90, need: { iron: 1, goods: 1 }, tech: 'steampower', fire: true, verb: 'Fitting an oil lantern', look: 'lantern' },
    globetorch: { slot: 'light', label: 'Globe torch', tier: 3, dur: 160, need: { iron: 1, goods: 1 }, tech: 'electricity', verb: 'Wiring up a globe torch', look: 'globe' },
    ledtorch: { slot: 'light', label: 'LED torch', tier: 4, dur: 500, need: { goods: 1 }, tech: 'computing', verb: 'Putting together an LED torch', look: 'led' },
  };
  E.GEAR_SLOTS = ['axe', 'pick', 'weapon', 'rod', 'light'];

  // Know-how: what each person has learnt for themselves (0 to 1). Learnt by doing, and passed on by talking.
  // Some only matter once the town has the technology.
  E.KNOW = {
    fire: { label: 'Making fire' },
    plants: { label: 'Wild plants' },
    tracking: { label: 'Tracking game' },
    fishing: { label: 'Fishing' },
    woodcraft: { label: 'Woodcraft' },
    stonework: { label: 'Stonework' },
    healing: { label: 'Healing' },
    cooking: { label: 'Cooking' },
    weather: { label: 'Reading the weather' },
    wolves: { label: 'Wolf lore' },
    firesafety: { label: 'Fire safety' },
    farming: { label: 'Farming', tech: 'farming' },
    animals: { label: 'Animal care', tech: 'husbandry' },
  };
})(window.EVO);
