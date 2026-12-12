'use strict';
// Name library. Each culture has curated lists plus a syllable generator,
// so the combinations run into the tens of thousands.
(function (E) {
  const L = (s) => s.trim().split(/\s+/);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

  const C = {
    anglo: {
      male: L(`Alden Alric Ansel Bede Bram Bryce Cedric Colm Cuthbert Dunstan Edric Edwin Elric Fenn Garrick Gil
        Godric Hal Hob Hugh Ivo Jasper Jory Kit Leof Merek Milo Ned Odo Osric Oswin Perrin Piers Rafe Roderic Rowan
        Silas Sim Tam Thane Tobin Ulric Wat Wil Wystan Aldous Benedict Corin Darrow Emery Firth Gareth Hollis`),
      female: L(`Ada Agnes Aldith Bess Briar Bryony Clover Cora Cwen Dawn Della Eda Edith Elga Elspeth Fern Flora
        Greta Gwen Hazel Hild Isolde Ivy Joan Juniper Kendra Lark Linnet Mabel Maud Nell Nora Odette Orla Petra
        Poppy Rose Rowena Sabine Sorrel Tamsin Tilda Una Willa Wren Avice Beatrix Clemence Dulcie Elowen Hester`),
      famPre: L(`Ash Black Bram Brook Cold Elder Elm Ember Fair Fen Gale Green Hart Hazel Holly Hollow Iron Kings Long
        Marsh Mill Moss North Oak Red Ridge Rook Shep Stone Thorn Under West White Wild Wolf Wood Yarrow Bright Dun
        Fox Hay Lark Brack Crane`),
      famSuf: L(`by croft dale field ford gate hill holt hurst ley low mere ridge ton well wick wood worth bourne
        brook more shaw stead thorne ward wright smith`),
      townPre: L(`Alder Ash Barrow Black Bramble Briar Brook Cinder Cold Crow Deer Dove Elm Ember Fair Fox Frost Glen
        Green Hay Heron Holly Ivy Kings Lark Linden Long Maple Marsh Mill Mist Moss North Oak Pine Raven Red Rook
        Rush Sage Silver Sparrow Stag Stone Swan Thistle Thorn West White Willow Wolf Wren Bell Cherry Fern Honey
        Otter Pebble`),
      townSuf: L(`ford ham ton wick bury field stead dale moor hollow brook vale well wood cross bridge mere fold
        haven holm marsh rise end ley combe thorpe worth gate`),
      syl: { start: L(`Al Bar Cal Dar Ed El Gar Hal Ker Lan Mar Nor Os Per Ran Sel Tal Wil Ber Cor`),
        mid: L(`a e i o ri la an en el`), endM: L(`ric win ard mund ton ley den`), endF: L(`a wyn ith elle lyn ette`) },
    },
    nordic: {
      male: L(`Arne Bjorn Dag Einar Erik Finn Gunnar Halvar Ivar Jarl Knut Leif Magnus Njal Olaf Ragnar Sigurd
        Torvald Ulf Vidar Asger Brand Egil Frode Geir Hakon Ingvar Kolbjorn Orm Rolf Sten Toke Ulfar Yngve Alrik
        Bodvar Eirik Grim Hjalmar Ketil Halfdan Sindre Trygve Vemund`),
      female: L(`Astrid Brynja Dagny Eira Freydis Gudrun Helga Ingrid Jorunn Kari Liv Runa Sigrid Solveig Thora Ulla
        Vigdis Yrsa Alva Bodil Embla Frida Gunnhild Hild Idun Katla Ragna Saga Siv Tove Asa Disa Gerd Inga Ylva
        Rannveig Svala Thyra Aud Eydis Hallveig Ragnhild`),
      famPre: L(`Stor Lund Berg Dahl Fjell Hav Is Jarn Skog Sol Ulf Vik Ask Bjork Ek Gran Lind Strand Rav Storm
        Frost Hrafn`),
      famSuf: L(`lund berg dal heim vik strand by stad fjord holm nes vang`),
      townPre: L(`Ask Bjorn Dal Ek Fjell Frost Grim Hav Hrafn Is Jarn Kald Lind Myr Ravn Sol Stein Storm Ulf Vind
        Gull Sne Fur Skog Mjod Tor Hvit Svart Elg Bjork`),
      townSuf: L(`heim vik by stad fjord holm nes gard vang havn sund dal berg lund`),
      syl: { start: L(`Ar Bj Dag Ei Fr Gun Hal In Kol Leif Ra Sig Sol Thor Ulf Vi Yn As Ey Hr`),
        mid: L(`a e i o u ar en`), endM: L(`ar ulf mund vald ir ste`), endF: L(`a hild run dis veig rid`) },
    },
    latin: {
      male: L(`Aurelio Bruno Cassio Dario Emilio Fabio Gaio Lucio Marco Nerio Ottavio Primo Quinto Rufo Sesto Tito
        Valerio Amadeo Corvo Decimo Flavio Livio Mario Paolo Remo Silvio Teodoro Urbano Vito Alessio Cosimo Elio`),
      female: L(`Aurelia Bianca Cassia Delia Emilia Fausta Giulia Livia Marcella Nerina Ottavia Priscilla Rufina
        Serena Tullia Valeria Alba Camilla Dora Flavia Ilaria Lucia Mira Paola Rosa Silvia Tessa Viola Lavinia
        Clara Elena Fiora`),
      famPre: L(`Alto Bel Castel Fonte Monte Ponte Rocca Selva Valle Villa Bosco Campo Colle Fiore Lago Mare Pietra
        Porto Rio Serra`),
      famSuf: L(`bello bianco nero verde rossi alto fiore santo mare vento chiaro dolce`),
      townPre: L(`Alto Bel Castel Fonte Monte Ponte Rocca Selva Valle Villa Bosco Campo Colle Fiore Lago Mare Pietra
        Porto Rio Serra Sole Luna`),
      townSuf: L(`bello fiore lago alto mare monte rocca vento chiara dolce verde sole`),
      syl: { start: L(`Ae Bel Ca Do Fa Gi La Ma Ne Or Pa Ri Se Ta Ve Lu Ro`),
        mid: L(`ri la ve ne si to ce`), endM: L(`o io us ano ino`), endF: L(`a ia ella ina ana`) },
    },
    island: {
      male: L(`Kaelo Manu Tavi Rua Koa Nalu Hoku Tane Ari Kahu Rangi Pika Wiri Teo Maku Iolo Keku Lio Navi Oro Pele
        Rako Sani Tui Vaka`),
      female: L(`Lani Moana Leia Kaia Mele Nohe Ria Tala Vaia Hina Ama Iri Kala Lua Mahi Nani Pua Sina Tia Wai Ema
        Kiri Noa Reva Alea`),
      syl: { start: L(`ka ke ki ko ma mo na no pa po ta to wa ha hi lu ra ri va mi`),
        mid: L(`la le lo na ni ka ku hi ri`), endM: L(`o u ko lo nu`), endF: L(`a i ani ia ina`) },
    },
    steppe: {
      male: L(`Arslan Batu Boran Chagan Daran Erden Ganbar Jarik Kasar Munke Narin Ogodar Sartak Temur Tolun Ulagan
        Yesun Altan Berke Kutlu Toghan Orda Sabur Kiran`),
      female: L(`Aigul Bolor Chimeg Daria Erke Gula Juna Khulan Mira Nara Oyun Sarna Temira Tuya Ulana Yesui Altana
        Burla Kesra Saran Tamar Zaya Aruna Belek Ilka`),
      famPre: L(`Iron Swift Grey Red Sky Storm Bright Long Wind Stone Black Silver`),
      famSuf: L(`hoof mane horn rider bow arrow wind hawk saddle`),
      syl: { start: L(`Ar Bat Bor Chag Dar Erd Gan Jar Kas Mun Nar Og Sar Tem Tol Ul Yes Al Ber Kut`),
        mid: L(`a e i o u an ar el`), endM: L(`gar tai bek dar mur tan`), endF: L(`a ai ra na gul sun`) },
    },
    desert: {
      male: L(`Adar Barak Dariun Farid Hamar Jalil Kader Lazar Malik Nadir Qasim Rafiq Samir Tariq Zahir Ishan Ulan
        Amar Baram Idris Karim Nasir Rami Selim Yusuf`),
      female: L(`Adira Basma Dalia Farah Hala Jamila Karima Layla Maysa Nadia Qamar Rania Salma Tala Zahra Ishra
        Amira Dunya Hiba Inaya Lina Noor Rasha Samira Yara`),
      famPre: L(`Sand Sun Dune Salt Copper Red Gold Palm Well Star Wind Stone`),
      famSuf: L(`walker keeper seeker strider runner born singer`),
      syl: { start: L(`Ad Ba Da Fa Ha Ja Ka La Ma Na Qa Ra Sa Ta Za Ish Ul Az Il`),
        mid: L(`ri la mi na si ka da`), endM: L(`im ad an ir ul ar`), endF: L(`a ia ah eh ra`) },
    },
  };

  // Descriptive place names, by biome
  const DESC = {
    temperate: { adj: L(`Old New Green Mossy Misty Quiet Sunny Crooked Hidden Golden Little Deep High Bramble`),
      noun: L(`Hollow Meadow Glade Crossing Rest Spring Grove Hearth Ford Hill Clearing Dell`) },
    boreal: { adj: L(`Frost Snow Grey Iron Wolf Pine Cold Long North Raven Silent White`),
      noun: L(`Hold Hollow Hearth Watch Reach Haven Ridge Camp Lodge Rest`) },
    coastal: { adj: L(`Coral Pearl Sun Blue Salt Turtle Shell Palm Dawn Gull Tide Lantern`),
      noun: L(`Bay Cove Lagoon Shore Point Harbour Reef Sands Landing Beach`) },
    steppe: { adj: L(`Wind Sky Grass Swift Wide Long Eagle Thunder Horse Copper`),
      noun: L(`Steppe Plain Camp Ride Hill Wells Rest Barrow Field Tents`) },
    arid: { adj: L(`Red Golden Dry Sun Dune Salt Copper Ember Scorpion Sand Bone Bright`),
      noun: L(`Sands Well Rock Mesa Spring Oasis Wash Rest Gulch Mirage`) },
  };

  const pick = (r, a) => a[Math.floor(r() * a.length)];
  function join(a, b) {
    b = b.toLowerCase();
    if (a.slice(-1).toLowerCase() === b[0]) b = b.slice(1);
    return a + b;
  }
  function gen(r, c, sex) {
    const sy = c.syl;
    let n = pick(r, sy.start);
    const mids = r() < 0.5 ? 1 : r() < 0.7 ? 0 : 2;
    for (let i = 0; i < mids; i++) n += pick(r, sy.mid);
    n += pick(r, sex === 'F' ? sy.endF : sy.endM);
    return cap(n);
  }

  E.names = {
    cultures: Object.keys(C),
    first(r, ck, sex) {
      const c = C[ck] || C.anglo;
      const list = sex === 'F' ? c.female : c.male;
      return list && r() < 0.72 ? pick(r, list) : gen(r, c, sex);
    },
    surname(r, ck, fatherFirst, sex, family) {
      const c = C[ck] || C.anglo;
      if (ck === 'nordic' && fatherFirst) return fatherFirst + (sex === 'F' ? 'sdottir' : 'sson');
      if (family) return family;
      if (c.famPre) return join(pick(r, c.famPre), pick(r, c.famSuf));
      return gen(r, c, 'M');
    },
    town(r, ck, biome, founder) {
      const c = C[ck] || C.anglo;
      const d = DESC[biome] || DESC.temperate;
      const roll = r();
      if (roll < 0.42 && c.townPre) return join(pick(r, c.townPre), pick(r, c.townSuf));
      if (roll < 0.66) return pick(r, d.adj) + ' ' + pick(r, d.noun);
      if (roll < 0.8 && founder) {
        return r() < 0.5 ? founder + "'s " + pick(r, d.noun) : join(founder, c.townSuf ? pick(r, c.townSuf) : 'a');
      }
      let n = gen(r, c, r() < 0.5 ? 'M' : 'F');
      if (r() < 0.3) n += ' ' + pick(r, d.noun);
      return n;
    },
  };
})(window.EVO);
