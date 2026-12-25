// ---------- One playthrough.
/** Rulers to choose from outside the story; the story sets its own for each chapter. */
const LEADERS = {
  raja: { name: 'Hayam Wuruk', title: 'Sri Rajasanagara', female: false },
  ratu: { name: 'Tribhuwana Tunggadewi', title: 'Sri Maharani', female: true }
};
const STARTING_STOCK = cost(300, 480, 160);
class Session {
  /** war: { lords, difficulty, pace } for a war against rival kingdoms, on a world made with homes for them. pace below 1 makes them march sooner and more often. */
  /** leader: { name, title, female } of the player's ruler. */
  constructor(seed, map = generateMap(seed), stock = STARTING_STOCK, war = null, leader = null) {
    this.seed = seed; this.map = map;
    /** Size and kind of a generated world; null for the classic map. */
    this.world = map.kind ? { size: map.size, kind: map.kind, rivals: map.homes?.length || 0 } : null;
    this.castle = new Castle(map, { ...stock });
    this.castle.found((map.size - 5) >> 1, (map.size - 5) >> 1);
    this.siege = new Siege(map, this.castle, seed);
    this.navy = new Navy(this);
    this.village = new Village(map, this.castle, this.siege, seed);
    this.army = new Army(map, this.castle, this.siege, this.village);
    this.nature = new Nature(this);
    // Seasons and game shape the economy only on the generated worlds; the classic map keeps the old rules.
    if (map.kind) this.village.nature = this.nature;
    this.village.on('dawn', () => this.nature.dawn());
    this.leader = { ...LEADERS.raja, ...(leader || {}) };
    if (RULES.ruler && !war?.loading && !leader?.loading) this.crown();
    this.army.on('fallen', s => {
      if (!s.def.ruler || this.siege.phase === 'defeat') return;
      this.siege.phase = 'defeat';
      this.siege.emit('defeated', 'ruler');
    });
    if (map.sides && !map.sides.includes(this.siege.side)) this.siege.side = map.sides[0];
    this.rivals = [];
    this.war = war?.lords?.length && map.homes?.length ? { lords: war.lords.slice(0, map.homes.length), difficulty: war.difficulty || 'sedang', ...(war.pace > 0 && war.pace !== 1 ? { pace: war.pace } : {}) } : null;
    if (this.war) {
      this.siege.war = true;
      // Several rivals share out the pressure, so each sends a smaller army.
      this.share = this.war.lords.length ** -.75;
      this.rivals = this.war.lords.map((id, i) => new Rival(this, id, map.homes[i], this.war.difficulty, !war.loading));
      // Their walls change the ways across the map for everyone.
      for (const r of this.rivals) r.castle.on('layout', () => this.castle.emit('layout'));
      this.castle.emit('layout');
    }
    this.castle.on('layout', () => { this.cached = null; });
    this.keepLog();
  }
  /** What happened during the current or last attack, for the report afterwards. */
  keepLog() {
    const { castle, siege, village, army } = this, fighting = () => siege.phase === 'attack' && this.log, add = (o, k) => { o[k] = (o[k] || 0) + 1; };
    this.log = null;
    siege.on('started', (wave, owner) => { this.log = { wave, side: siege.side, from: owner ? owner.lord.realm : null, slain: {}, lost: {}, fallen: 0, killed: 0, breach: null, climbed: 0 }; });
    siege.on('slain', a => { if (fighting()) add(this.log.slain, a.from); });
    siege.on('climbed', (x, y) => { if (fighting()) { this.log.climbed++; this.log.breach ||= { x: x + .5, y: y + .5, kind: 'climbed' }; } });
    castle.on('removed', (s, destroyed) => {
      if (!destroyed || !fighting()) return;
      add(this.log.lost, s.kind);
      if (s.def.joins) this.log.breach ||= { x: s.cx, y: s.cy, kind: s.kind };
    });
    army.on('fallen', () => { if (fighting()) this.log.fallen++; });
    village.on('killed', () => { if (fighting()) this.log.killed++; });
  }
  /** Kinds of attackers the player has not met before, in the next wave. */
  get newcomers() {
    const now = Siege.force(this.siege.wave), next = Siege.force(this.siege.wave + 1);
    return Object.keys(next).filter(k => next[k] && (!this.siege.wave || !now[k]) && k !== 'spear');
  }
  /** Puts the ruler in front of the keraton. */
  crown() {
    const k = this.castle.keraton, spots = [[0, 3.2], [1.2, 3.2], [-1.2, 3.2], [0, -3.2], [3.2, 0], [-3.2, 0]];
    for (const [dx, dy] of spots) {
      const x = k.cx + dx, y = k.cy + dy;
      if (!this.map.open(Math.floor(x), Math.floor(y))) continue;
      this.ruler = this.army.add('raja', Math.floor(x) + .5, Math.floor(y) + .5);
      this.ruler.chase = false; this.crowned = true;
      return this.ruler;
    }
    return null;
  }
  tick(dt) {
    this.village.tick(dt);
    if (this.siege.phase !== 'defeat') this.navy.tick(dt);
    this.army.tick(dt);
    this.nature.tick(dt);
    if (this.war) {
      if (this.siege.phase === 'defeat' || this.won) return;
      for (const r of this.rivals) r.tick(dt);
      this.siege.tick(dt);
      return;
    }
    if (this.siege.phase === 'attack') this.siege.tick(dt);
    else if (this.siege.phase === 'peace' && !this.castle.unlimited && !this.peaceful && (this.siege.wait -= dt) <= 0) this.siege.startWave();
  }
  /** Every rival keraton has fallen. */
  /** Every rival taken, or (outside the story, where history wants conquest) bound by alliance. */
  get won() { return !!this.rivals.length && this.rivals.every(r => r.fallen || (r.allied && !this.story)); }
  /** The rival whose army marches soonest. */
  get nextRival() { return this.rivals.filter(r => !r.fallen).sort((a, b) => a.eta - b.eta)[0] || null; }
  get enclosure() { return this.cached ||= analyzeEnclosure(this.map, this.castle.keraton); }

  /** Gold for facing the next wave early, instead of using the days that are left. */
  get bonus() { return this.castle.unlimited ? 0 : Math.ceil(Math.max(0, this.siege.wait) / DAY) * 3; }
  summon() { this.castle.earn(cost(0, 0, this.bonus)); this.siege.startWave(); }

  /** The single most useful thing to do next, or null when all is well. */
  advice() {
    const { castle, siege, village } = this, has = kind => castle.structures.some(s => s.kind === kind);
    if (siege.phase !== 'peace') return null;
    if (has('barracks') && !has('armory') && !castle.unlimited) return 'Prajurit butuh senjata. Dirikan gudang senjata dan pande tombak atau pembuat busur di tab Senjata.';
    const jobs = village.workplaces, farms = jobs.filter(s => s.def.village), waiting = jobs.some(s => !village.worker(s)), days = village.appetite ? village.food / village.appetite : 99;
    if (village.people.some(p => p.job && p.stuck) && !has('gate')) return 'Pekerja terhalang tembok. Pasang gapura supaya mereka bisa lewat.';
    if (!castle.unlimited && days < 5) return 'Pangan hampir habis. Tambah pondok tani, kebun buah, atau nelayan, atau kurangi ransum di lumbung.';
    if (village.population >= 14 && village.variety < 2 && has('farm') && !has('orchard') && !has('fishery')) return 'Rakyat bosan makan nasi saja. Kebun buah atau rumah nelayan menambah ragam makanan, dan kepuasan naik.';
    if (village.mood < 50 && village.trend < 0) return 'Warga mulai pergi. Turunkan pajak atau tambah ransum di Kelola rakyat.';
    if (!farms.length) return 'Hidupi kampung dulu: bangun pondok tani di dekat sawah, lalu rumah warga.';
    if (waiting) return village.people.length >= village.room ? 'Ada tempat kerja yang kosong. Bangun rumah supaya warga bertambah.' : 'Ada tempat kerja yang kosong. Warga baru datang setiap hari selama rakyat puas.';
    if (!this.enclosure.closed && (this.war ? this.nextRival?.eta < 5 : siege.wait < 90)) return 'Musuh sebentar lagi tiba dan benteng masih terbuka.';
    if (!has('store') && farms.length > 1) return 'Bangun lumbung di dekat tempat kerja supaya setoran lebih cepat.';
    if (!has('tower') && !has('bastion')) return 'Tembok hanya menahan musuh. Pasang menara panah untuk melawan.';
    const warning = { raider: 'pembakar. Jalurnya ditandai titik jingga.', bow: 'pemanah. Mereka mengincar prajurit; di atas tembok kerusakannya separuh.', ladder: 'pembawa tangga. Tempatkan prajurit di atas tembok untuk mendorong tangganya.', shield: 'pembawa tameng yang menahan anak panah. Andalkan cetbang atau prajurit tombak.', catapult: 'pelontar batu yang menembak lebih jauh dari menara. Serbu keluar, atau taruh pemanah di menara.', belfry: 'menara kepung. Hancurkan sebelum merapat ke tembok.' }[this.newcomers.at(-1)];
    if (warning && !this.war) return 'Gelombang berikutnya disertai ' + warning;
    if (this.war && this.army.soldiers.length >= 8 && !this.army.soldiers.some(s => s.aim)) return 'Pilih prajurit lalu klik bangunan lawan untuk menyerbu. Bawa pendobrak untuk menjebol gapura dan tembok.';
    if (this.army.soldiers.length > 2 && has('wall') && !has('stairs')) return 'Pasang tangga di sisi dalam tembok supaya prajurit bisa naik. Pemanah di atas menembak lebih jauh.';
    if (siege.wave >= 2 && !has('barracks') && castle.stock.gold >= 60) return 'Dirikan barak di tab Prajurit. Pasukan bisa menjaga sawah dari pembakar.';
    if (has('barracks') && !this.army.soldiers.length && !this.army.recruits.length && village.idle) return 'Latih warga yang menganggur menjadi prajurit di tab Prajurit.';
    if (!has('stage') && village.population >= 16) return 'Kampung makin ramai. Panggung wayang menjaga rakyat tetap puas.';
    return null;
  }

  /** Everything needed to continue later. Only meaningful between attacks. */
  save() {
    const { castle, siege } = this;
    return {
      v: 2, seed: this.seed, war: this.war, rivals: this.rivals.map(r => r.save()), leader: this.leader, crowned: !!this.crowned, nature: this.nature.save(), wait: Math.round(siege.wait), village: this.village.save(), army: this.army.save(), stock: this.army.recruits.reduce((sum, p) => addCost(sum, TROOPS[p.recruit].cost), castle.stock), free: castle.unlimited, world: this.world, wave: siege.wave, side: siege.side, story: this.story || undefined, storyWon: this.storyWon || undefined, events: this.events?.length ? this.events : undefined, map: this.map.kind === 'custom' ? packMap(this.map) : undefined, custom: this.custom || undefined,
      built: castle.structures.filter(s => s !== castle.keraton).map(s => [SAVED_KINDS.indexOf(s.kind), s.x, s.y, +s.rot, Math.round(s.hp)])
    };
  }
  static load(data) {
    const w = data.world, world = data.map ? unpackMap(data.map) || undefined : w && WORLDS[w.kind] && WORLD_SIZES.some(([n]) => n === w.size) ? generateWorld(data.seed | 0, w.size, w.kind, Math.min(4, w.rivals | 0)) : undefined;
    const war = data.war && Array.isArray(data.war.lords) ? { lords: data.war.lords.filter(id => LORDS[id]), difficulty: DIFFICULTY[data.war.difficulty] ? data.war.difficulty : 'sedang', pace: +data.war.pace > 0 ? Math.min(2, Math.max(.5, +data.war.pace)) : 1, loading: true } : null;
    const leader = data.leader && typeof data.leader.name === 'string' ? { name: data.leader.name.slice(0, 40), title: String(data.leader.title || 'Raja').slice(0, 20), female: !!data.leader.female, loading: true } : { loading: true };
    const g = new Session(data.seed | 0, world, undefined, war, leader), { castle, siege } = g;
    let towers = 0;
    castle.unlimited = !!data.free;
    castle.stock = cost(+data.stock.wood || 0, +data.stock.brick || 0, +data.stock.gold || 0);
    siege.wave = data.wave | 0;
    if (SIDES.includes(data.side)) siege.side = data.side;
    // Saves from before the village existed have no wait and no village: they get the opening values.
    siege.wait = Math.max(45, +data.wait || 150);
    const { site } = castle;
    castle.site = null;
    for (const [k, x, y, rot, hp] of data.built) {
      const def = DEFS[SAVED_KINDS[k]];
      if (!def || castle.evaluate(def, x, y, !!rot).verdict !== 'build') continue;
      const s = new Structure(def, x, y, !!rot);
      s.hp = Math.min(def.hp, Math.max(1, hp));
      castle.insert(s);
      if (def.weapon) towers++;
    }
    castle.site = site;
    castle.emit('layout');
    if (data.village) g.village.load(data.village);
    // Towers did not need a watchman in older saves, so those castles get the people for it.
    if (!data.village?.crew) for (; towers > 0; towers--) g.village.arrive();
    if (Array.isArray(data.army)) g.army.load(data.army);
    // Older saves had no ruler: one is crowned now.
    g.ruler = g.army.soldiers.find(s => s.def.ruler) || (RULES.ruler && !data.crowned ? g.crown() : null);
    g.crowned = !!data.crowned || !!g.ruler;
    g.nature.load(data.nature);
    g.rivals.forEach((r, i) => r.load(data.rivals?.[i]));
    if (g.rivals.length) castle.emit('layout');
    // A chapter of the story: the app applies its rules again from the id.
    if (typeof data.story === 'string') { g.story = data.story.slice(0, 20); g.storyWon = !!data.storyWon; g.events = Array.isArray(data.events) ? data.events.filter(Number.isInteger).slice(0, 20) : []; }
    if (data.custom && typeof data.custom === 'object') g.custom = customRules(data.custom);
    return g;
  }
}
if (typeof module !== 'undefined') module.exports = { Nature, ANIMALS, LEADERS, TRAINABLE, Rival, LORDS, LORD_IDS, DIFFICULTY, TroopPaths, Army, TROOPS, TROOP_KINDS, Village, RULES, VILLAGE_MENU, DAY, NetRandom, DEFS, BUILD_MENU, GridMap, generateMap, straightLine, rectOutline, rectFilled, Castle, Siege, Session, FlowField, ATTACKERS, SIDES, analyzeEnclosure, cost };
