'use strict';
// Ages after Bronze: Iron through to the Future. Extends the tables in data.js.
//
// Building fields used by the newer ages:
//   job:   a workplace. {verb, in, out, time (seconds), slots, cap: {res: stop making above this}}
//          'know' in out adds knowledge.
//   fx:    passive effects while standing. know (+fraction of knowledge gain), food (per day),
//          mood, heal, sick (fraction change in illness chance), def (defence vs raids), water (cap),
//          store (food cap), speed, migrants, calm (fewer disasters), warm (homes stay warm).
//   power: supply (+) or demand (-) in grid units. fuel: {res: per day} burnt to make power.
//   near:  'creek' | 'coast' | 'edge' placement hint.
(function (E) {
  E.ERAS = [
    { id: 'stone', label: 'Stone Age' },
    { id: 'bronze', label: 'Bronze Age', gate: 'smelting' },
    { id: 'iron', label: 'Iron Age', gate: 'ironworking' },
    { id: 'classical', label: 'Classical Age', gate: 'philosophy' },
    { id: 'medieval', label: 'Medieval Age', gate: 'feudalism' },
    { id: 'industrial', label: 'Industrial Age', gate: 'steampower' },
    { id: 'electric', label: 'Electric Age', gate: 'electricity' },
    { id: 'modern', label: 'Information Age', gate: 'computing' },
    { id: 'future', label: 'Future Age', gate: 'fusion' },
  ];
  E.eraIndex = (id) => E.ERAS.findIndex((e) => e.id === id);

  const T = (label, era, cost, req, desc) => ({ label, era, cost, req, desc });
  Object.assign(E.TECH, {
    // Iron
    ironworking: T('Ironworking', 'iron', 2600, ['smelting', 'mining'], 'Bloomeries turn ore into iron.'),
    irontools: T('Iron tools', 'iron', 2400, ['ironworking'], 'Iron axes and picks work faster.'),
    quarrying: T('Quarries and mines', 'iron', 2400, ['ironworking', 'masonry'], 'Dug mines and quarries yield steadily.'),
    stonehouses: T('Stone cottages', 'iron', 2800, ['ironworking', 'longhouse'], 'Snug stone homes.'),
    roads: T('Roads', 'iron', 2500, ['ironworking'], 'Packed roads speed travel.'),
    plough: T('The iron plough', 'iron', 2600, ['ironworking', 'farming'], 'Fields yield more.'),
    militia: T('Militia', 'iron', 2600, ['ironworking', 'spears'], 'Barracks and stone walls.'),
    horses: T('Horse riding', 'iron', 2700, ['husbandry', 'ironworking'], 'Stables and riders.'),
    coinage: T('Coinage', 'iron', 3000, ['trade', 'ironworking'], 'Money makes trade easy.'),
    // Classical
    philosophy: T('Philosophy', 'classical', 3800, ['writing', 'coinage'], 'The love of wisdom.'),
    mathematics: T('Mathematics', 'classical', 3600, ['philosophy'], 'Numbers, geometry, measurement.'),
    engineering: T('Engineering', 'classical', 4000, ['mathematics'], 'Aqueducts and water mills.'),
    theatre: T('Theatre', 'classical', 3600, ['philosophy'], 'Plays in the amphitheatre.'),
    bathing: T('Public baths', 'classical', 3600, ['engineering'], 'Clean bodies, fewer fevers.'),
    anatomy: T('Anatomy', 'classical', 4000, ['herbalism', 'philosophy'], 'Healers learn how bodies work.'),
    sailing: T('Sailing', 'classical', 3800, ['boats', 'mathematics'], 'Harbours and lighthouses.'),
    glassblowing: T('Glassblowing', 'classical', 3600, ['pottery', 'philosophy'], 'Glass for windows and bottles.'),
    academies: T('Academies', 'classical', 4400, ['mathematics', 'scholarship'], 'Places of higher learning.'),
    // Medieval
    feudalism: T('Feudalism', 'medieval', 5200, ['militia', 'engineering'], 'Lords, keeps and knights.'),
    guilds: T('Guilds', 'medieval', 5000, ['feudalism'], 'Craftsmen band together.'),
    windmills: T('Windmills', 'medieval', 5200, ['engineering', 'feudalism'], 'Wind grinds the grain.'),
    baking: T('Baking', 'medieval', 4800, ['windmills'], 'Bakeries turn flour into bread.'),
    taverns: T('Taverns', 'medieval', 4800, ['feudalism'], 'Ale, songs and gossip.'),
    architecture: T('Gothic architecture', 'medieval', 6000, ['engineering', 'feudalism'], 'Cathedrals and townhouses.'),
    croprotation: T('Crop rotation', 'medieval', 5500, ['plough', 'feudalism'], 'Fields rest and recover.'),
    printing: T('The printing press', 'medieval', 6800, ['guilds', 'academies'], 'Books for everyone.'),
    clockmaking: T('Clockmaking', 'medieval', 6200, ['guilds', 'mathematics'], 'Clocks keep the town on time.'),
    // Industrial
    steampower: T('Steam power', 'industrial', 8500, ['printing', 'clockmaking'], 'Engines driven by steam.'),
    coalmining: T('Coal mining', 'industrial', 7800, ['steampower'], 'Coal fuels the engines.'),
    factories: T('Factories', 'industrial', 9000, ['coalmining'], 'Goods made by machine.'),
    railways: T('Railways', 'industrial', 9500, ['factories'], 'Steam trains link distant towns.'),
    bricks: T('Brickmaking', 'industrial', 8000, ['steampower'], 'Brick terraces house many.'),
    sanitation: T('Sanitation', 'industrial', 8800, ['bathing', 'steampower'], 'Clean water and sewers.'),
    vaccines: T('Vaccines', 'industrial', 9500, ['anatomy', 'printing'], 'Hospitals and vaccination.'),
    steel: T('Steel', 'industrial', 9800, ['factories'], 'Strong, cheap metal.'),
    newspapers: T('Newspapers', 'industrial', 8200, ['printing', 'steampower'], 'Daily news.'),
    // Electric
    electricity: T('Electricity', 'electric', 12000, ['steel', 'newspapers'], 'Power stations and wires.'),
    lightbulb: T('The light bulb', 'electric', 11000, ['electricity'], 'Street lights and lamps.'),
    telephone: T('The telephone', 'electric', 11500, ['electricity'], 'Voices over wires.'),
    radio: T('Radio', 'electric', 12000, ['telephone'], 'Music and news through the air.'),
    cinema: T('Motion pictures', 'electric', 12500, ['radio'], 'The picture house.'),
    automobiles: T('Automobiles', 'electric', 13000, ['steel', 'electricity'], 'Cars and trucks.'),
    suburbs: T('Suburban homes', 'electric', 12500, ['electricity', 'bricks'], 'Houses with power and gardens.'),
    refrigeration: T('Refrigeration', 'electric', 12000, ['electricity'], 'Food keeps far longer.'),
    tractors: T('Tractors', 'electric', 13000, ['automobiles', 'croprotation'], 'Machines work the fields.'),
    hydro: T('Hydroelectricity', 'electric', 12500, ['electricity', 'engineering'], 'Dams make clean power.'),
    // Information
    computing: T('Computing', 'modern', 16000, ['radio', 'telephone'], 'Thinking machines.'),
    highrise: T('High-rise living', 'modern', 15500, ['computing', 'steel'], 'Apartment blocks.'),
    antibiotics: T('Antibiotics', 'modern', 15000, ['vaccines', 'computing'], 'Most illness is cured.'),
    aviation: T('Aviation', 'modern', 16500, ['automobiles', 'computing'], 'Aeroplanes.'),
    television: T('Television', 'modern', 15000, ['radio', 'cinema'], 'Pictures in every home.'),
    internet: T('The internet', 'modern', 18000, ['computing'], 'Everything connected.'),
    universities: T('Universities', 'modern', 17000, ['computing', 'academies'], 'Research and degrees.'),
    supermarkets: T('Supermarkets', 'modern', 15500, ['refrigeration', 'automobiles'], 'Food from everywhere.'),
    stadiums: T('Professional sport', 'modern', 15000, ['television'], 'Stadiums and teams.'),
    solar: T('Solar power', 'modern', 17000, ['computing', 'electricity'], 'Power from the sun.'),
    windpower: T('Wind turbines', 'modern', 16000, ['electricity', 'steel'], 'Power from the wind.'),
    // Future
    fusion: T('Fusion power', 'future', 24000, ['solar', 'universities'], 'A star in a bottle.'),
    robotics: T('Robotics', 'future', 22000, ['fusion'], 'Robots share the work.'),
    vertfarming: T('Vertical farming', 'future', 21000, ['fusion'], 'Farms stacked to the sky.'),
    arcologies: T('Arcologies', 'future', 25000, ['fusion', 'highrise'], 'Garden towers for thousands.'),
    antigravity: T('Antigravity', 'future', 26000, ['fusion'], 'Hovering vehicles.'),
    spaceflight: T('Spaceflight', 'future', 28000, ['antigravity', 'robotics'], 'Rockets to the stars.'),
    genemedicine: T('Gene medicine', 'future', 23000, ['antibiotics', 'robotics'], 'Disease is nearly gone.'),
    ai: T('Artificial minds', 'future', 30000, ['robotics', 'internet'], 'Thinking machines that discover.'),
    climate: T('Climate engineering', 'future', 32000, ['ai', 'fusion'], 'Calmer weather, fewer disasters.'),
  });

  const B = (o) => o;
  Object.assign(E.BUILD, {
    // ----- Homes, each upgrades from the one before -----
    cottage: B({ label: 'Stone cottage', kind: 'home', tier: 4, era: 'iron', w: 24, cost: { stone: 40, wood: 20, iron: 2 }, work: 14000, cap: 7, hp: 500, tech: 'stonehouses', from: 'house' }),
    townhouse: B({ label: 'Townhouse', kind: 'home', tier: 5, era: 'medieval', w: 26, cost: { stone: 40, wood: 40, iron: 4 }, work: 16000, cap: 9, hp: 600, tech: 'architecture', from: 'cottage' }),
    terrace: B({ label: 'Brick terrace', kind: 'home', tier: 6, era: 'industrial', w: 30, cost: { stone: 60, iron: 8, wood: 20 }, work: 20000, cap: 12, hp: 800, tech: 'bricks', from: 'townhouse' }),
    bungalow: B({ label: 'Suburban house', kind: 'home', tier: 7, era: 'electric', w: 28, cost: { stone: 50, iron: 10, wood: 30, goods: 10 }, work: 20000, cap: 12, hp: 800, tech: 'suburbs', from: 'terrace', power: -1 }),
    apartments: B({ label: 'Apartment block', kind: 'home', tier: 8, era: 'modern', w: 34, cost: { stone: 120, iron: 30, goods: 20 }, work: 32000, cap: 28, hp: 1400, tech: 'highrise', from: 'bungalow', power: -3 }),
    ecotower: B({ label: 'Garden tower', kind: 'home', tier: 9, era: 'future', w: 36, cost: { stone: 150, iron: 50, goods: 40 }, work: 40000, cap: 48, hp: 2000, tech: 'arcologies', from: 'apartments', power: -4 }),

    // ----- Iron -----
    bloomery: B({ label: 'Bloomery', kind: 'work', era: 'iron', w: 16, cost: { stone: 24, wood: 10 }, work: 7000, hp: 400, tech: 'ironworking', max: 1, dist: 80,
      job: { verb: 'Smelting iron', in: { ore: 2, wood: 2 }, out: { iron: 1 }, time: 600, slots: 1, cap: { iron: 24 } } }),
    mine: B({ label: 'Mine', kind: 'work', era: 'iron', w: 18, cost: { wood: 30, stone: 10 }, work: 8000, hp: 500, tech: 'quarrying', max: 1, near: 'edge', dist: 150,
      job: { verb: 'Digging ore', in: {}, out: { ore: 2 }, time: 500, slots: 2, cap: { ore: 30 } } }),
    quarry: B({ label: 'Quarry', kind: 'work', era: 'iron', w: 20, cost: { wood: 20 }, work: 6000, hp: 400, tech: 'quarrying', max: 1, near: 'edge', dist: 170,
      job: { verb: 'Cutting stone', in: {}, out: { stone: 3 }, time: 450, slots: 2, cap: { stone: 80 } } }),
    barracks: B({ label: 'Barracks', kind: 'defense', era: 'iron', w: 22, cost: { wood: 30, stone: 30, iron: 6 }, work: 10000, hp: 700, tech: 'militia', max: 1, dist: 110, fx: { def: 2 } }),
    stonewall: B({ label: 'Stone wall', kind: 'wall', era: 'iron', w: 8, cost: { stone: 40 }, work: 8000, hp: 1200, tech: 'militia', from: 'wall' }),
    stables: B({ label: 'Stables', kind: 'work', era: 'iron', w: 24, cost: { wood: 30 }, work: 7000, hp: 300, tech: 'horses', max: 1, dist: 120, fx: { speed: 0.1 },
      job: { verb: 'Grooming the horses', in: { food: 1 }, out: { hides: 1 }, time: 600, slots: 1, cap: { hides: 12 } } }),
    mint: B({ label: 'Mint', kind: 'work', era: 'iron', w: 14, cost: { stone: 30, iron: 4 }, work: 8000, hp: 500, tech: 'coinage', max: 1, dist: 60,
      job: { verb: 'Striking coins', in: { bronze: 1 }, out: { goods: 3 }, time: 500, slots: 1, cap: { goods: 30 } } }),

    // ----- Classical -----
    amphitheatre: B({ label: 'Amphitheatre', kind: 'fun', era: 'classical', w: 34, cost: { stone: 80 }, work: 16000, hp: 1200, tech: 'theatre', max: 1, dist: 120, fx: { mood: 6 } }),
    bathhouse: B({ label: 'Bathhouse', kind: 'health', era: 'classical', w: 24, cost: { stone: 50, wood: 10 }, work: 12000, hp: 800, tech: 'bathing', max: 1, dist: 80, fx: { sick: -0.3, mood: 3 } }),
    academy: B({ label: 'Academy', kind: 'study', era: 'classical', w: 26, cost: { stone: 60, wood: 20 }, work: 14000, hp: 900, tech: 'academies', max: 1, dist: 90, fx: { know: 0.3 } }),
    watermill: B({ label: 'Water mill', kind: 'work', era: 'classical', w: 16, cost: { wood: 30, stone: 10 }, work: 8000, hp: 400, tech: 'engineering', max: 1, near: 'creek',
      job: { verb: 'Milling flour', in: { food: 3 }, out: { cooked: 6 }, time: 400, slots: 1, cap: { cooked: 60 } } }),
    aqueduct: B({ label: 'Aqueduct', kind: 'water', era: 'classical', w: 36, cost: { stone: 70 }, work: 14000, hp: 1200, tech: 'engineering', max: 1, dist: 40, fx: { water: 80, sick: -0.1 } }),
    forum: B({ label: 'Forum', kind: 'market', era: 'classical', w: 26, cost: { stone: 50, wood: 10 }, work: 12000, hp: 800, tech: 'philosophy', from: 'market', fx: { mood: 3, know: 0.05 } }),
    lighthouse: B({ label: 'Lighthouse', kind: 'deco', era: 'classical', w: 10, cost: { stone: 40 }, work: 10000, hp: 900, tech: 'sailing', max: 1, only: 'coastal', near: 'coast', fx: { food: 6 } }),
    harbour: B({ label: 'Harbour', kind: 'dock', era: 'classical', w: 22, cost: { wood: 40, stone: 20 }, work: 12000, hp: 600, tech: 'sailing', from: 'dock', fx: { food: 10, migrants: 0.5 } }),
    glassworks: B({ label: 'Glassworks', kind: 'work', era: 'classical', w: 16, cost: { stone: 30, wood: 10 }, work: 8000, hp: 500, tech: 'glassblowing', max: 1, dist: 100,
      job: { verb: 'Blowing glass', in: { wood: 2 }, out: { goods: 2 }, time: 500, slots: 1, cap: { goods: 40 } } }),

    // ----- Medieval -----
    keep: B({ label: 'Castle keep', kind: 'defense', era: 'medieval', w: 34, cost: { stone: 160, wood: 30, iron: 10 }, work: 30000, hp: 3000, tech: 'feudalism', max: 1, dist: 140, fx: { def: 4, mood: 2 } }),
    cathedral: B({ label: 'Cathedral', kind: 'shrine', era: 'medieval', w: 32, cost: { stone: 150, wood: 30, goods: 10 }, work: 32000, hp: 2500, tech: 'architecture', from: 'temple', fx: { mood: 4 } }),
    windmill: B({ label: 'Windmill', kind: 'work', era: 'medieval', w: 16, cost: { wood: 40, stone: 10 }, work: 9000, hp: 500, tech: 'windmills', max: 1, dist: 130,
      job: { verb: 'Grinding grain', in: { food: 3 }, out: { cooked: 7 }, time: 400, slots: 1, cap: { cooked: 80 } } }),
    bakery: B({ label: 'Bakery', kind: 'work', era: 'medieval', w: 18, cost: { stone: 24, wood: 16 }, work: 8000, hp: 500, tech: 'baking', max: 1, dist: 70,
      job: { verb: 'Baking bread', in: { food: 2 }, out: { cooked: 6 }, time: 360, slots: 2, cap: { cooked: 90 } } }),
    tavern: B({ label: 'Tavern', kind: 'fun', era: 'medieval', w: 24, cost: { wood: 40, stone: 16 }, work: 10000, hp: 600, tech: 'taverns', from: 'alehouse', fx: { mood: 5 } }),
    guildhall: B({ label: 'Guildhall', kind: 'work', era: 'medieval', w: 26, cost: { stone: 50, wood: 30, iron: 4 }, work: 14000, hp: 900, tech: 'guilds', max: 1, dist: 90, fx: { know: 0.05 },
      job: { verb: 'Crafting wares', in: { wood: 2, iron: 1 }, out: { goods: 5 }, time: 500, slots: 2, cap: { goods: 60 } } }),
    printshop: B({ label: 'Print shop', kind: 'study', era: 'medieval', w: 18, cost: { stone: 30, wood: 20, iron: 4 }, work: 10000, hp: 600, tech: 'printing', max: 1, dist: 80, fx: { know: 0.35 } }),
    clocktower: B({ label: 'Clock tower', kind: 'deco', era: 'medieval', w: 12, cost: { stone: 50, iron: 6 }, work: 12000, hp: 1200, tech: 'clockmaking', max: 1, dist: 30, fx: { mood: 2, know: 0.05 } }),
    sawmill: B({ label: 'Sawmill', kind: 'work', era: 'medieval', w: 20, cost: { wood: 30, iron: 4 }, work: 8000, hp: 500, tech: 'guilds', max: 1, near: 'edge', dist: 160,
      job: { verb: 'Sawing timber', in: {}, out: { wood: 4 }, time: 400, slots: 2, cap: { wood: 120 } } }),

    // ----- Industrial -----
    coalmine: B({ label: 'Coal mine', kind: 'work', era: 'industrial', w: 22, cost: { wood: 40, iron: 10 }, work: 12000, hp: 800, tech: 'coalmining', max: 1, near: 'edge', dist: 200,
      job: { verb: 'Hewing coal', in: {}, out: { coal: 4 }, time: 450, slots: 3, cap: { coal: 120 } } }),
    factory: B({ label: 'Factory', kind: 'work', era: 'industrial', w: 34, cost: { stone: 80, iron: 30 }, work: 22000, hp: 1500, tech: 'factories', max: 2, per: 25, dist: 170, power: -2,
      job: { verb: 'Working the machines', in: { iron: 1, coal: 1 }, out: { goods: 7 }, time: 500, slots: 3, cap: { goods: 160 } } }),
    steelworks: B({ label: 'Steelworks', kind: 'work', era: 'industrial', w: 30, cost: { stone: 80, iron: 30 }, work: 22000, hp: 1500, tech: 'steel', max: 1, dist: 200, power: -2,
      job: { verb: 'Pouring steel', in: { ore: 2, coal: 1 }, out: { iron: 4 }, time: 500, slots: 3, cap: { iron: 120 } } }),
    station: B({ label: 'Railway station', kind: 'transport', era: 'industrial', w: 30, cost: { stone: 60, iron: 40, wood: 20 }, work: 20000, hp: 1200, tech: 'railways', max: 1, dist: 100, fx: { migrants: 1, mood: 2 } }),
    hospital: B({ label: 'Hospital', kind: 'health', era: 'industrial', w: 30, cost: { stone: 80, iron: 10, goods: 10 }, work: 20000, hp: 1200, tech: 'vaccines', max: 1, dist: 90, fx: { heal: 3, sick: -0.4 }, power: -1 }),
    waterworks: B({ label: 'Water tower', kind: 'water', era: 'industrial', w: 12, cost: { iron: 20, stone: 20 }, work: 10000, hp: 800, tech: 'sanitation', max: 1, dist: 60, fx: { water: 200, sick: -0.25 } }),
    newsoffice: B({ label: 'Newspaper office', kind: 'study', era: 'industrial', w: 18, cost: { stone: 30, iron: 6 }, work: 9000, hp: 600, tech: 'newspapers', max: 1, dist: 70, fx: { know: 0.15, mood: 2 } }),

    // ----- Electric -----
    powerplant: B({ label: 'Coal power station', kind: 'power', era: 'electric', w: 34, cost: { stone: 100, iron: 50 }, work: 24000, hp: 1500, tech: 'electricity', max: 2, per: 60, dist: 230, power: 14, fuel: { coal: 8 } }),
    hydrodam: B({ label: 'Hydro dam', kind: 'power', era: 'electric', w: 22, cost: { stone: 120, iron: 30 }, work: 26000, hp: 2500, tech: 'hydro', max: 1, near: 'creek', power: 10 }),
    cinema: B({ label: 'Picture house', kind: 'fun', era: 'electric', w: 24, cost: { stone: 40, iron: 10, goods: 10 }, work: 12000, hp: 700, tech: 'cinema', max: 1, dist: 70, fx: { mood: 6 }, power: -1 }),
    radiotower: B({ label: 'Radio mast', kind: 'deco', era: 'electric', w: 10, cost: { iron: 30 }, work: 9000, hp: 600, tech: 'radio', max: 1, dist: 180, fx: { mood: 2, know: 0.1 }, power: -1 }),
    carworks: B({ label: 'Motor works', kind: 'work', era: 'electric', w: 34, cost: { stone: 60, iron: 40 }, work: 22000, hp: 1400, tech: 'automobiles', max: 1, dist: 200, power: -3,
      job: { verb: 'Building cars', in: { iron: 2 }, out: { goods: 8 }, time: 600, slots: 3, cap: { goods: 200 } } }),
    deptstore: B({ label: 'Department store', kind: 'fun', era: 'electric', w: 28, cost: { stone: 60, iron: 10, goods: 30 }, work: 14000, hp: 900, tech: 'telephone', max: 1, dist: 60, fx: { mood: 4 }, power: -1 }),

    // ----- Information -----
    supermarket: B({ label: 'Supermarket', kind: 'food', era: 'modern', w: 32, cost: { stone: 80, iron: 20, goods: 20 }, work: 16000, hp: 1000, tech: 'supermarkets', max: 1, per: 60, dist: 80, fx: { food: 30, store: 400 }, power: -2 }),
    university: B({ label: 'University', kind: 'study', era: 'modern', w: 36, cost: { stone: 120, iron: 20, goods: 30 }, work: 28000, hp: 1600, tech: 'universities', max: 1, dist: 130, fx: { know: 0.7 }, power: -2 }),
    lab: B({ label: 'Research lab', kind: 'work', era: 'modern', w: 26, cost: { stone: 60, iron: 30, goods: 30 }, work: 20000, hp: 1000, tech: 'internet', max: 1, dist: 140, power: -3,
      job: { verb: 'Running experiments', in: { goods: 1 }, out: { know: 70 }, time: 600, slots: 3, cap: {} } }),
    office: B({ label: 'Office tower', kind: 'work', era: 'modern', w: 26, cost: { stone: 100, iron: 40 }, work: 26000, hp: 1600, tech: 'internet', max: 2, per: 40, dist: 60, power: -2,
      job: { verb: 'Working at a computer', in: {}, out: { goods: 5, know: 10 }, time: 600, slots: 4, cap: { goods: 300 } } }),
    stadium: B({ label: 'Stadium', kind: 'fun', era: 'modern', w: 48, cost: { stone: 160, iron: 40 }, work: 30000, hp: 2000, tech: 'stadiums', max: 1, dist: 220, fx: { mood: 8 }, power: -2 }),
    airfield: B({ label: 'Airfield', kind: 'transport', era: 'modern', w: 56, cost: { stone: 100, iron: 40, goods: 20 }, work: 26000, hp: 1400, tech: 'aviation', max: 1, near: 'edge', dist: 280, fx: { migrants: 2 }, power: -2 }),
    police: B({ label: 'Police station', kind: 'defense', era: 'modern', w: 22, cost: { stone: 50, iron: 10 }, work: 12000, hp: 900, tech: 'computing', max: 1, dist: 70, fx: { def: 3 }, power: -1 }),
    solarfarm: B({ label: 'Solar farm', kind: 'power', era: 'modern', w: 34, cost: { iron: 30, goods: 30 }, work: 14000, hp: 600, tech: 'solar', max: 2, per: 50, dist: 250, power: 8, sunny: true }),
    windturbine: B({ label: 'Wind turbine', kind: 'power', era: 'modern', w: 10, cost: { iron: 30, goods: 10 }, work: 10000, hp: 700, tech: 'windpower', max: 4, per: 20, dist: 210, power: 4 }),
    medcentre: B({ label: 'Medical centre', kind: 'health', era: 'modern', w: 34, cost: { stone: 80, iron: 20, goods: 30 }, work: 22000, hp: 1400, tech: 'antibiotics', from: 'hospital', fx: { heal: 6, sick: -0.6 }, power: -2 }),
    tvstudio: B({ label: 'TV studio', kind: 'fun', era: 'modern', w: 22, cost: { stone: 40, iron: 20, goods: 20 }, work: 14000, hp: 800, tech: 'television', max: 1, dist: 150, fx: { mood: 3, know: 0.1 }, power: -2 }),

    // ----- Future -----
    fusionplant: B({ label: 'Fusion reactor', kind: 'power', era: 'future', w: 34, cost: { stone: 120, iron: 80, goods: 80 }, work: 36000, hp: 3000, tech: 'fusion', max: 1, dist: 300, power: 80 }),
    vertfarm: B({ label: 'Vertical farm', kind: 'food', era: 'future', w: 22, cost: { stone: 60, iron: 40, goods: 40 }, work: 22000, hp: 1400, tech: 'vertfarming', max: 2, per: 60, dist: 110, fx: { food: 70 }, power: -4 }),
    robotworks: B({ label: 'Robot works', kind: 'work', era: 'future', w: 30, cost: { stone: 60, iron: 60, goods: 40 }, work: 26000, hp: 1600, tech: 'robotics', max: 1, dist: 180, power: -5,
      job: { verb: 'Assembling robots', in: { iron: 2 }, out: { goods: 14 }, time: 600, slots: 2, cap: { goods: 400 } } }),
    spaceport: B({ label: 'Spaceport', kind: 'transport', era: 'future', w: 46, cost: { stone: 160, iron: 120, goods: 120 }, work: 50000, hp: 3000, tech: 'spaceflight', max: 1, near: 'edge', dist: 330, fx: { mood: 8, know: 0.3 }, power: -6 }),
    aicore: B({ label: 'AI core', kind: 'study', era: 'future', w: 20, cost: { stone: 60, iron: 60, goods: 100 }, work: 30000, hp: 1600, tech: 'ai', max: 1, dist: 120, fx: { know: 2 }, power: -8 }),
    climatetower: B({ label: 'Climate tower', kind: 'deco', era: 'future', w: 14, cost: { iron: 80, goods: 80 }, work: 30000, hp: 2000, tech: 'climate', max: 1, dist: 260, fx: { calm: 0.6 }, power: -5 }),
    clinic: B({ label: 'Gene clinic', kind: 'health', era: 'future', w: 24, cost: { stone: 40, iron: 30, goods: 60 }, work: 20000, hp: 1200, tech: 'genemedicine', max: 1, dist: 100, fx: { heal: 10, sick: -0.85 }, power: -3 }),
  });

  // New public buildings slot in after the original list, roughly oldest first
  E.CIVIC_ORDER = E.CIVIC_ORDER.concat([
    'quarry', 'mine', 'bloomery', 'barracks', 'stables', 'mint',
    'watermill', 'aqueduct', 'bathhouse', 'academy', 'amphitheatre', 'lighthouse', 'glassworks',
    'bakery', 'windmill', 'guildhall', 'sawmill', 'printshop', 'clocktower', 'keep',
    'coalmine', 'factory', 'steelworks', 'waterworks', 'hospital', 'newsoffice', 'station',
    'powerplant', 'hydrodam', 'deptstore', 'cinema', 'radiotower', 'carworks',
    'windturbine', 'solarfarm', 'supermarket', 'police', 'office', 'lab', 'university', 'tvstudio', 'stadium', 'airfield',
    'fusionplant', 'vertfarm', 'clinic', 'robotworks', 'aicore', 'climatetower', 'spaceport',
  ]);
  // Buildings that grow out of older ones (besides homes)
  E.UPGRADES = ['stonewall', 'forum', 'harbour', 'cathedral', 'medcentre', 'tavern'];

  // Items for the later ages. fx are multiplied by how well stocked the town is (0..1):
  // gather (work speed), speed (walking), warm, sick (illness chance), mood, know, spoil (food rot), heal.
  const I = (label, verb, per, need, tech, at, fx) => ({ label, verb, per, need, tech, at, fx, late: true });
  Object.assign(E.ITEMS, {
    ironpots: I('Iron cooking pots', 'Casting an iron pot', 0.2, { iron: 1 }, 'ironworking', 'smithy', { spoil: -0.1 }),
    lanterns: I('Lanterns', 'Making a lantern', 0.3, { iron: 1 }, 'ironworking', 'smithy', { know: 0.05 }),
    saddles: I('Saddles', 'Stitching a saddle', 0.1, { hides: 1 }, 'horses', 'stables', { speed: 0.05 }),
    soap: I('Soap', 'Boiling soap', 0.6, { wood: 1 }, 'bathing', 'bathhouse', { sick: -0.15 }),
    wine: I('Wine', 'Pressing wine', 0.3, { food: 2 }, 'philosophy', null, { mood: 3 }),
    glassware: I('Glassware', 'Blowing a glass jar', 0.3, {}, 'glassblowing', 'glassworks', { spoil: -0.05, mood: 1 }),
    abacus: I('Abacuses', 'Building an abacus', 0.1, { wood: 1 }, 'mathematics', null, { know: 0.05 }),
    books: I('Books', 'Printing books', 0.6, { wood: 1 }, 'printing', 'printshop', { know: 0.15 }),
    spectacles: I('Spectacles', 'Grinding lenses', 0.15, {}, 'glassblowing', 'glassworks', { know: 0.05 }),
    clocks: I('Clocks', 'Assembling a clock', 0.15, { iron: 1 }, 'clockmaking', 'guildhall', { gather: 0.05 }),
    lutes: I('Lutes', 'Stringing a lute', 0.05, { wood: 1 }, 'taverns', null, { mood: 2 }),
    stoves: I('Iron stoves', 'Building a stove', 0.25, { iron: 2 }, 'steampower', 'factory', { warm: 0.3 }),
    bicycles: I('Bicycles', 'Building a bicycle', 0.3, { iron: 1 }, 'steel', 'factory', { speed: 0.1 }),
    tins: I('Tinned food', 'Canning food', 1, { food: 1 }, 'factories', 'factory', { spoil: -0.2 }),
    umbrellas: I('Umbrellas', 'Making an umbrella', 0.4, { goods: 1 }, 'factories', 'factory', { mood: 1 }),
    lightbulbs: I('Light bulbs', 'Making light bulbs', 1, { goods: 1 }, 'lightbulb', 'factory', { know: 0.1 }),
    radios: I('Radios', 'Building a radio', 0.3, { goods: 1 }, 'radio', 'factory', { mood: 3 }),
    fridges: I('Refrigerators', 'Building a fridge', 0.25, { iron: 1, goods: 1 }, 'refrigeration', 'factory', { spoil: -0.3 }),
    telephones: I('Telephones', 'Wiring a telephone', 0.3, { goods: 1 }, 'telephone', 'factory', { mood: 2, know: 0.05 }),
    televisions: I('Televisions', 'Assembling a TV', 0.3, { goods: 2 }, 'television', 'factory', { mood: 3 }),
    computers: I('Computers', 'Building a computer', 0.3, { goods: 2 }, 'computing', 'office', { know: 0.3 }),
    phones: I('Mobile phones', 'Assembling a phone', 0.8, { goods: 2 }, 'internet', 'office', { mood: 2, know: 0.1 }),
    antibiotics: I('Antibiotics', 'Preparing antibiotics', 0.4, { goods: 1 }, 'antibiotics', 'hospital', { heal: 2, sick: -0.2 }),
    sneakers: I('Sneakers', 'Making sneakers', 0.8, { goods: 1 }, 'computing', 'factory', { speed: 0.05 }),
    vrsets: I('VR headsets', 'Building a VR headset', 0.3, { goods: 3 }, 'robotics', 'robotworks', { mood: 4 }),
    medbots: I('Medibots', 'Programming a medibot', 0.1, { goods: 4 }, 'genemedicine', 'robotworks', { heal: 4 }),
    smartfabric: I('Smart fabric', 'Weaving smart fabric', 0.8, { goods: 2 }, 'robotics', 'robotworks', { warm: 0.4 }),
    helperbots: I('Helper robots', 'Assembling a helper robot', 0.15, { iron: 2, goods: 4 }, 'robotics', 'robotworks', { gather: 0.4 }),
  });

  E.PROPS.streetlamp = { label: 'Street lamp', w: 2, cost: { iron: 2 }, tech: 'lightbulb' };
  E.PROPS.fountain = { label: 'Fountain', w: 8, cost: { stone: 12 }, tech: 'engineering' };
  E.PROPS.wellhead = { label: 'Drinking fountain', w: 3, cost: { stone: 4, iron: 1 }, tech: 'sanitation' };
  E.PROPS.bench2 = { label: 'Park bench', w: 6, cost: { iron: 1, wood: 2 }, tech: 'steel' };
  E.PROPS.phonebox = { label: 'Phone box', w: 4, cost: { iron: 2, goods: 2 }, tech: 'telephone' };
  E.PROPS.hologram = { label: 'Hologram kiosk', w: 4, cost: { goods: 6 }, tech: 'ai' };
  E.PROP_ORDER = E.PROP_ORDER.concat(['fountain', 'wellhead', 'bench2', 'phonebox', 'bench2', 'hologram']);
})(window.EVO);
