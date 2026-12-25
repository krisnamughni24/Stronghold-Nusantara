// ---------- The village: people, work, food, tax and how content everyone is. No DOM, no three.js.
const DAY = 10;
const PASARAN = ['Legi', 'Pahing', 'Pon', 'Wage', 'Kliwon'];
/** eat: rice per person per day. mood: change in contentment per day. */
const RATIONS = [
  { name: 'Kosong', eat: 0, mood: -8 }, { name: 'Setengah', eat: .15, mood: -3 },
  { name: 'Cukup', eat: .3, mood: 2 }, { name: 'Berlimpah', eat: .6, mood: 6 }
];
/** gold: per person per day. */
const TAXES = [
  { name: 'Bebas', gold: 0, mood: 3 }, { name: 'Ringan', gold: .25, mood: -1 },
  { name: 'Sedang', gold: .5, mood: -4 }, { name: 'Berat', gold: .8, mood: -8 }
];
/** work: seconds at the source. fire: seconds back at the building before the goods are ready. */
const JOBS = {
  farm: { goods: 'rice', load: 10, work: 5 },
  logger: { goods: 'wood', load: 8, work: 4 },
  kiln: { goods: 'brick', raw: 'clay', load: 9, work: 2.5, fire: 4 },
  orchard: { goods: 'fruit', load: 6, work: 7 },
  mine: { goods: 'iron', load: 3, work: 9 },
  tapper: { goods: 'tuak', raw: 'nira', load: 4, work: 7, fire: 5 },
  inn: { serve: true },
  candi: { priest: true },
  spears: { goods: 'tombak', use: ['wood', 2], work: 10 },
  bows: { goods: 'busur', use: ['wood', 3], work: 12 },
  smithy: { goods: 'keris', use: ['iron', 2], work: 14 },
  fishery: { goods: 'fish', load: 7, work: 6 },
  saltpan: { goods: 'garam', load: 5, work: 8 },
  cotton: { goods: 'kapas', load: 4, work: 6 },
  weaver: { goods: 'kain', use: ['kapas', 2], work: 11, store: true },
  duck: { goods: 'egg', load: 6, work: 7 },
  hunter: { goods: 'meat', load: 6, work: 3 },
  shields: { goods: 'tameng', use: ['wood', 3], work: 11 },
  stable: { goods: 'kuda', tend: true, work: 26 },
  watchtower: { guard: true },
  mangonel: { guard: true },
  stage: {},
  tower: { guard: true },
  bastion: { guard: true }
};
const KERATON_ROOM = 8, STAGE_MOOD = 3, MAX_STAGES = 3, WALK = 1.7, TREE_LOADS = 3;
const REACH = { farm: 4.5, logger: 9, kiln: 11, fishery: 6, mine: 3, tapper: 8, duck: 5, hunter: 20, saltpan: 4, well: 7 };
/** Goods kept by the village: iron and tuak in the stores, weapons in the armory. */
const GOODS = [['iron', 'Besi'], ['tombak', 'Tombak'], ['busur', 'Busur'], ['keris', 'Keris'], ['tameng', 'Tameng'], ['kuda', 'Kuda'], ['tuak', 'Tuak'], ['garam', 'Garam'], ['kapas', 'Kapas'], ['kain', 'Kain']];
/** The market: [batch, buying price, selling price, name]. Selling pays a quarter more on Legi, the market day. */
const TRADE = { wood: [10, 25, 10, 'Kayu'], brick: [10, 40, 16, 'Bata'], rice: [10, 30, 12, 'Beras'], iron: [5, 45, 18, 'Besi'], tuak: [5, 25, 10, 'Tuak'], tombak: [1, 18, 7, 'Tombak'], busur: [1, 22, 9, 'Busur'], keris: [1, 60, 24, 'Keris'], tameng: [1, 24, 9, 'Tameng'], kuda: [1, 90, 36, 'Kuda'], garam: [5, 30, 15, 'Garam'], kain: [2, 40, 18, 'Kain'] };
/** Kinds of food, in the order they are listed. Each kind beyond the first cheers people up, as in the old castle games. */
const FOODS = [['rice', 'Beras'], ['fruit', 'Buah'], ['fish', 'Ikan'], ['egg', 'Telur'], ['meat', 'Daging']];

/** Shortest walks for the player's own people: like attackers they avoid corners, but gates are open to them. */
class Footpaths {
  /** own: whether gates are open to whoever is walking. */
  constructor(map, own = true, owner = null) {
    this.map = map; this.own = own; this.owner = owner;
    const n = map.size * map.size;
    this.cost = new Float32Array(n); this.from = new Int32Array(n); this.stamp = new Int32Array(n); this.now = 0;
    this.heap = new MinHeap(n);
  }
  open(x, y) {
    if (!this.map.walkable(x, y)) return false;
    const s = this.map.structure(x, y);
    // Only the middle of a gate is a passage; its sides are pillars.
    if (!s || s.def.passable) return true;
    // Gates and bridges open only for their own kingdom's people.
    if (!this.own || (this.owner && s.owner && s.owner !== this.owner)) return false;
    return s.kind === 'bridge' || (s.kind === 'gate' && x === Math.floor(s.cx) && y === Math.floor(s.cy));
  }
  /** Cells from (x, y) to the nearest cell that satisfies the goal, or null when none can be reached. */
  find(x, y, goal, limit = Infinity) {
    const { map, cost, from, stamp, heap } = this, n = map.size, now = ++this.now;
    heap.n = 0;
    cost[y * n + x] = 0; from[y * n + x] = -1; stamp[y * n + x] = now; heap.push(y * n + x, 0);
    while (heap.pop()) {
      const at = heap.topIndex, d = heap.topValue, cx = at % n, cy = (at / n) | 0;
      if (d > cost[at]) continue;
      if (d > limit) return null;
      if (goal(cx, cy)) {
        const path = [];
        for (let i = at; i >= 0; i = from[i]) path.push([i % n, (i / n) | 0]);
        return path.reverse();
      }
      const reach = (nx, ny, step) => {
        if (!this.open(nx, ny)) return;
        const i = ny * n + nx, c = f32(d + step * terrainCost(map.terrain[i]));
        if (stamp[i] === now && c >= cost[i]) return;
        stamp[i] = now; cost[i] = c; from[i] = at; heap.push(i, c);
      };
      for (const [dx, dy] of CARDINALS) reach(cx + dx, cy + dy, 1);
      for (const [dx, dy] of DIAGONALS) if (this.open(cx + dx, cy) && this.open(cx, cy + dy)) reach(cx + dx, cy + dy, DIAGONAL);
    }
    return null;
  }
}

/** What a person is doing, as shown to the player. */
const DOING = {
  harvest: 'memanen padi', pick: 'memetik buah', net: 'menjala ikan', tap: 'menyadap nira', serve: 'melayani warung tuak', bless: 'memberkati rumah warga', pray: 'bersembahyang di candi', shop: 'berbelanja di pasar', drink: 'minum tuak di warung', relax: 'bersantai di taman', chop: 'menebang pohon', herd: 'menggembala itik', rake: 'menjemur garam', weave: 'menenun kain', shoot: 'berburu', tend: 'merawat kuda', rest: 'menunggu', dig: 'menggali tanah liat', fire: 'membakar bata', play: 'memainkan wayang', guard: 'berjaga di menara',
  mend: 'gotong royong', watch: 'menonton wayang', pound: 'menumbuk padi', fish: 'memancing', sweep: 'menyapu halaman', chat: 'mengobrol',
  home: 'beristirahat di rumah', carry: 'mengantar hasil', commute: 'berangkat bekerja', recruit: 'menuju barak', flee: 'mengungsi', stroll: 'berjalan-jalan'
};
const MEND_RATE = .012, FISH_CATCH = 2;

const distance = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

class Village extends Emitter {
  constructor(map, castle, siege, seed) {
    super();
    Object.assign(this, { map, castle, siege, random: new NetRandom(seed + 77), paths: new Footpaths(map, true, castle) });
    this.rice = 60; this.fruit = 0; this.fish = 0; this.egg = 0; this.meat = 0; this.mood = 60;
    this.goods = Object.fromEntries(GOODS.map(([k]) => [k, 0])); this.ration = 2; this.tax = 1;
    this.day = 0; this.clock = 0; this.look = 0; this.ids = 0;
    this.grief = 0; this.glory = 0; this.coins = 0; this.hungry = false; this.alarm = false;
    this.people = []; this.claims = new Map(); this.felled = new Map(); this.chopped = new Map();
    castle.site = (def, x, y) => this.siteProblem(def, x, y);
    castle.on('layout', () => this.arrange());
    castle.on('removed', (s, destroyed) => {
      for (const p of this.people) if (p.job === s) this.dismiss(p);
      if (destroyed && s.kind === 'store') { let lost = 0; for (const [k] of FOODS) { const n = Math.floor(this[k] * .25); this[k] -= n; lost += n; } this.emit('looted', lost); }
    });
    siege.on('cleared', () => { this.glory = 3; this.alarm = false; });
    for (let i = 0; i < 6; i++) this.arrive();
  }

  // ---------------------------------------------------------------- Places
  get buildings() { return this.castle.structures.filter(s => s.def.village); }
  get workplaces() { return this.castle.structures.filter(s => JOBS[s.kind] && (RULES.crew || !JOBS[s.kind].guard)); }
  get room() { return KERATON_ROOM + this.castle.structures.reduce((n, s) => n + (s.def.room || 0), 0); }
  get idle() { return this.people.filter(p => !p.job && !p.recruit).length; }
  /** Everyone who eats and needs a roof: villagers and soldiers. */
  get population() { return this.people.length + (this.army?.soldiers.length || 0); }
  worker(s) { return this.people.find(p => p.job === s); }
  /** Where a net can be cast: the edge of a river, lake or the sea. */
  isShore(x, y) { return this.map.walkable(x, y) && (this.map.at(x, y) === FORD || CARDINALS.some(([dx, dy]) => this.map.inside(x + dx, y + dy) && WATER(this.map.at(x + dx, y + dy)))); }
  get food() { return FOODS.reduce((n, [k]) => n + this[k], 0); }
  nextToOre(x, y) { return this.map.walkable(x, y) && CARDINALS.some(([dx, dy]) => this.map.inside(x + dx, y + dy) && this.map.at(x + dx, y + dy) === ORE); }
  /** Palms that give sap: coconut, lontar, and the aren palms that grow in the broadleaf forest; on the classic map any tree will do. */
  isPalm(x, y) { const t = this.map.tree(x, y); return this.map.flora ? t === FLORA.palm || t === FLORA.lontar || t === FLORA.forest : !!t; }
  count(kind) { return this.castle.structures.filter(s => s.kind === kind).length; }
  /** Pleasant things against fearful ones, per 25 people: positive cheers people up and slows their work. */
  get fear() {
    const good = this.count('garden') + this.count('pool') * 2 + this.count('statue'), bad = this.count('stocks') + this.count('cage') * 2;
    return clamp(Math.round((good - bad) / Math.max(1, this.population / 25)), -5, 5);
  }
  staffed(kind) { return this.castle.structures.filter(s => s.kind === kind && this.worker(s) && !this.worker(s).hidden).length; }
  /** How much a share of the people is reached by inns that have tuak, and by priests. */
  get cheer() { return this.goods.tuak >= 1 ? Math.min(1, this.staffed('inn') * 25 / Math.max(1, this.population)) : 0; }
  /** Share of houses with a well near them. */
  get water() {
    const houses = this.castle.structures.filter(s => s.kind === 'house'), wells = this.castle.structures.filter(s => s.kind === 'well');
    if (!houses.length || !wells.length) return 0;
    return houses.filter(h => wells.some(w => distance(w.cx, w.cy, h.cx, h.cy) <= REACH.well)).length / houses.length;
  }
  /** Rain and season from nature, when there is any. */
  get wet() { return this.nature?.wet ?? false; }
  get blessing() { return Math.min(1, this.staffed('candi') * 30 / Math.max(1, this.population)); }
  have(item) { return item in this.goods ? this.goods[item] : item === 'wood' || item === 'brick' ? this.castle.stock[item] : this[item]; }
  put(item, n) { if (item in this.goods) this.goods[item] += n; else if (item === 'wood' || item === 'brick') this.castle.stock = addCost(this.castle.stock, item === 'wood' ? cost(n) : cost(0, n)); else this[item] += n; }
  get marketDay() { return PASARAN[this.day % 5] === 'Legi'; }
  price(item, buying) { const [, buy, sell] = TRADE[item]; return buying ? buy : Math.round(sell * (this.marketDay ? 1.25 : 1)); }
  trade(item, buying) {
    const [batch] = TRADE[item], price = this.price(item, buying);
    if (!this.count('market')) return 'Dirikan pasar dulu';
    if (buying) { if (!this.castle.spend(cost(0, 0, price))) return 'Kepeng tidak cukup'; this.put(item, batch); }
    else { if (this.have(item) < batch) return 'Barangnya kurang'; this.put(item, -batch); this.castle.earn(cost(0, 0, price)); }
    this.emit('traded', item, buying);
    return null;
  }
  get variety() { return FOODS.filter(([k]) => this[k] >= 1).length; }
  isBank(x, y) { return this.map.walkable(x, y) && (this.map.at(x, y) === FORD || CARDINALS.some(([dx, dy]) => this.map.inside(x + dx, y + dy) && this.map.at(x + dx, y + dy) === RIVER)); }
  nearby(cx, cy, reach, test) {
    const out = [], r = Math.ceil(reach);
    for (let y = Math.floor(cy) - r; y <= cy + r; y++) for (let x = Math.floor(cx) - r; x <= cx + r; x++) {
      const d = distance(x + .5, y + .5, cx, cy);
      if (d <= reach && this.map.inside(x, y) && test(x, y)) out.push([d, x, y]);
    }
    return out.sort((a, b) => a[0] - b[0]);
  }
  /** The paddies a farm hut at this centre could still claim, nearest first. */
  freePaddies(cx, cy, taken = this.taken) {
    return this.nearby(cx, cy, REACH.farm, (x, y) => this.map.at(x, y) === PADDY && !taken?.has(y * this.map.size + x)).slice(0, 12).map(([, x, y]) => [x, y]);
  }
  arrange() {
    this.taken = new Set(); this.claims.clear();
    for (const s of this.castle.structures) if (s.kind === 'farm') {
      const cells = this.freePaddies(s.cx, s.cy);
      this.claims.set(s, cells);
      for (const [x, y] of cells) this.taken.add(y * this.map.size + x);
    }
  }
  /** Why a workplace would be useless at this spot, or null. */
  siteProblem(def, x, y) {
    if (def.kind === 'stairs' && !CARDINALS.some(([dx, dy]) => { const s = this.map.structure(x + dx, y + dy); return s?.def.top && s.kind !== 'gate'; })) return 'Harus menempel pada tembok atau menara';
    if (def.kind === 'bridge' && this.map.structure(x, y)?.kind !== 'moat') return 'Hanya bisa dipasang di atas parit';
    const cx = x + def.w / 2, cy = y + def.d / 2;
    if (def.kind === 'farm' && this.freePaddies(cx, cy).length < 4) return 'Harus di dekat sawah yang belum digarap';
    if (def.kind === 'logger' && this.nearby(cx, cy, REACH.logger, (a, b) => this.map.tree(a, b)).length < 3) return 'Terlalu jauh dari pepohonan';
    if (def.kind === 'mine') { let ore = false; for (let j = -1; j <= def.d; j++) for (let i = -1; i <= def.w; i++) if (this.map.inside(x + i, y + j) && this.map.at(x + i, y + j) === ORE) ore = true; if (!ore) return 'Harus menempel pada bijih besi'; }
    if (def.kind === 'tapper' && !this.nearby(cx, cy, REACH.tapper, (a, b) => this.isPalm(a, b)).length) return 'Tidak ada pohon aren, kelapa, atau lontar di dekatnya';
    if (def.kind === 'fishery' && !this.nearby(cx, cy, REACH.fishery, (a, b) => this.isShore(a, b)).length) return 'Terlalu jauh dari air';
    if (def.kind === 'dermaga') {
      let water = 0;
      for (let j = -1; j <= def.d; j++) for (let i = -1; i <= def.w; i++) if ((i < 0 || j < 0 || i >= def.w || j >= def.d) && this.map.inside(x + i, y + j) && [SEA, RIVER, FORD].includes(this.map.at(x + i, y + j))) water++;
      if (water < 2) return 'Dermaga harus menempel pada laut atau sungai besar';
    }
    if (def.kind === 'orchard') for (let j = 0; j < def.d; j++) for (let i = 0; i < def.w; i++) if (this.map.inside(x + i, y + j) && this.map.at(x + i, y + j) !== GRASS) return 'Kebun butuh tanah subur berumput hijau';
    if (def.kind === 'saltpan' && !this.nearby(cx, cy, REACH.saltpan, (a, b) => this.map.at(a, b) === SEA).length) return 'Tambak garam harus di pantai, dekat laut';
    if (def.kind === 'duck' && !this.nearby(cx, cy, REACH.duck, (a, b) => WATER(this.map.at(a, b)) || this.map.at(a, b) === MARSH || this.map.at(a, b) === PADDY).length) return 'Itik butuh air, rawa, atau sawah di dekatnya';
    if (def.kind === 'hunter' && this.nearby(cx, cy, 12, (a, b) => this.map.tree(a, b)).length < 6) return 'Pemburu butuh hutan di dekatnya';
    if (def.kind === 'kiln' && !this.nearby(cx, cy, REACH.kiln, (a, b) => this.isBank(a, b)).length) return 'Terlalu jauh dari tepi sungai';
    return null;
  }
  beside(...targets) {
    const set = new Set(), n = this.map.size;
    for (const s of targets) for (const [x, y] of s.cells()) for (const [dx, dy] of CARDINALS) if (this.map.structure(x + dx, y + dy) !== s) set.add((y + dy) * n + x + dx);
    return (x, y) => set.has(y * n + x);
  }
  get stores() { return this.castle.structures.filter(s => s.kind === 'store' || s.kind === 'keraton'); }

  // ---------------------------------------------------------------- People
  arrive() {
    const k = this.castle.keraton, x = Math.floor(k.cx) + this.random.int(-2, 3), y = k.y - 1;
    const p = { id: this.ids++, x: x + .5, y: y + .5, yaw: 180, ox: (this.random.next() - .5) * .5, oy: (this.random.next() - .5) * .5, job: null, recruit: null, carry: null, path: null, then: null, timer: 1 + this.random.next() * 3, done: null, act: null, plan: 'stroll', face: null, stuck: false, hidden: false, fleeing: false, tree: -1 };
    p.done = () => this.leisure(p);
    this.people.push(p);
    return p;
  }
  stop(p) { if (p.act === 'guard' && p.job) p.job.crew = false; p.path = p.then = p.done = p.act = null; p.timer = 0; p.stuck = false; p.tree = -1; }
  wait(p, seconds, done, act = null) { p.path = p.then = null; p.timer = seconds; p.done = done; p.act = act; }
  /** Walks to the nearest cell that satisfies the goal; keeps trying while there is no way. */
  go(p, goal, then) {
    const path = this.paths.find(Math.floor(p.x), Math.floor(p.y), goal);
    p.stuck = !path;
    if (!path) { this.wait(p, 2, () => this.go(p, goal, then)); return; }
    path.shift();
    p.path = path; p.goal = goal; p.then = then; p.act = null; p.timer = 0; p.done = null;
  }
  stroll(p) {
    const k = this.castle.keraton, x = Math.floor(k.cx) + this.random.int(-4, 5), y = k.y - 1 - this.random.int(0, 3);
    const rest = () => this.wait(p, 2 + this.random.next() * 3, () => this.leisure(p));
    if (!this.paths.open(x, y) || distance(p.x, p.y, x, y) > 30) { rest(); return; }
    this.go(p, (a, b) => a === x && b === y, rest);
    if (p.stuck) { p.stuck = false; rest(); }
  }

  /**
   * How people without work spend their time. Most of it is village life for its own sake, but two things
   * help: fishing brings home a little food, and gotong royong slowly mends damaged buildings for free.
   */
  leisure(p) {
    // With enemies about, everyone stays close to the keraton.
    if (this.siege.phase !== 'peace' || this.alarm) { p.plan = 'stroll'; this.stroll(p); return; }
    const all = this.castle.structures, r = this.random, any = list => list[r.int(0, list.length)];
    const houses = all.filter(s => s.kind === 'house'), barns = all.filter(s => s.kind === 'house' || s.kind === 'store'), stages = all.filter(s => s.kind === 'stage' && this.worker(s));
    const broken = all.filter(s => s.hp < s.def.hp && s.kind !== 'trap' && s.kind !== 'moat');
    const company = this.people.filter(q => q !== p && !q.job && !q.recruit && q.act === 'chat');
    const markets = all.filter(s => s.kind === 'market'), candis = all.filter(s => s.kind === 'candi'), inns = this.goods.tuak >= 1 ? all.filter(s => s.kind === 'inn' && this.worker(s)) : [], parks = all.filter(s => s.kind === 'garden' || s.kind === 'pool');
    const options = [['shop', markets.length ? 3 : 0], ['pray', candis.length ? 2.5 : 0], ['drink', inns.length ? 3 : 0], ['relax', parks.length ? 3 : 0], ['stroll', 2], ['sweep', 2], ['chat', 2 + Math.min(2, company.length)], ['mend', broken.length ? 9 : 0], ['watch', stages.length * 4], ['pound', barns.length ? 3 : 0], ['home', houses.length ? 2 : 0], ['fish', 1.5]];
    let pick = r.next() * options.reduce((sum, o) => sum + o[1], 0), plan = 'stroll';
    for (const [name, weight] of options) if ((pick -= weight) < 0) { plan = name; break; }
    p.plan = plan;

    const again = () => this.leisure(p), spend = (min, max, then = again) => () => this.wait(p, min + r.next() * (max - min), then, plan);
    const near = (s, then) => { p.face = s; this.go(p, this.beside(s), then); };
    if (plan === 'mend') { const s = broken.reduce((a, b) => distance(p.x, p.y, a.cx, a.cy) < distance(p.x, p.y, b.cx, b.cy) ? a : b); near(s, () => this.mend(p, s)); }
    else if (plan === 'watch') {
      // The audience sits on the open side of the stage, which is its local south.
      const s = any(stages), row = 2 + r.int(0, 2), side = r.int(-1, 2), x = Math.floor(s.cx + (s.rot ? -row : side)), y = Math.floor(s.cy + (s.rot ? side : -row));
      p.face = s;
      if (this.paths.open(x, y)) this.go(p, (a, b) => a === x && b === y, spend(9, 18)); else near(s, spend(9, 18));
    }
    else if (plan === 'pound') near(any(barns), spend(8, 14));
    else if (plan === 'shop') near(any(markets), spend(8, 14));
    else if (plan === 'pray') near(any(candis), spend(8, 15));
    else if (plan === 'drink') near(any(inns), spend(9, 16));
    else if (plan === 'relax') near(any(parks), spend(9, 18));
    else if (plan === 'home') near(any(houses), spend(8, 16));
    else if (plan === 'sweep') near(r.next() < .5 || !houses.length ? this.castle.keraton : any(houses), spend(6, 11));
    else if (plan === 'fish') { p.face = null; this.go(p, (x, y) => this.isBank(x, y) && this.map.at(x, y) !== FORD, spend(14, 22, () => { if (!this.castle.unlimited) this.receive('rice', FISH_CATCH); again(); })); }
    else if (plan === 'chat') {
      const friend = company.length ? any(company) : null;
      p.face = friend;
      if (friend) this.go(p, (x, y) => distance(x + .5, y + .5, friend.x, friend.y) <= 1.3 && (x !== Math.floor(friend.x) || y !== Math.floor(friend.y)), spend(7, 14));
      else spend(9, 16)();
    }
    else { this.stroll(p); return; }
    // Nothing is worth a blocked or endless walk: take a turn around the square instead.
    if (p.stuck || (p.path && p.path.length > 45)) { p.stuck = false; p.plan = 'stroll'; this.wait(p, 1, () => this.stroll(p)); }
  }
  mend(p, s) {
    if (this.siege.phase !== 'peace' || s.hp >= s.def.hp || !this.castle.structures.includes(s)) { this.leisure(p); return; }
    s.hp = Math.min(s.def.hp, s.hp + s.def.hp * MEND_RATE);
    if (s.hp >= s.def.hp) this.castle.emit('damaged', s);
    this.wait(p, 1, () => this.mend(p, s), 'mend');
  }
  /** Picks up whatever this person should be doing. */
  resume(p) { this.stop(p); if (p.recruit) this.army.enlist(p); else if (p.job) this.labour(p); else this.leisure(p); }
  hire(p, s) { this.stop(p); p.job = s; this.labour(p); }
  dismiss(p) { if (p.act === 'guard') p.job.crew = false; p.job = null; p.carry = null; if (p.fleeing) return; this.stop(p); this.wait(p, .5, () => this.leisure(p)); }

  /** One round of work: to the source, back to the building if needed, then to the nearest store. */
  labour(p) {
    const s = p.job, job = JOBS[s.kind], n = this.map.size;
    p.short = null;
    const deliver = () => this.go(p, this.beside(...this.stores), () => {
      this.receive(job.goods, p.load);
      p.carry = null;
      this.labour(p);
    });
    const gathered = () => {
      p.tree = -1; p.carry = job.raw || job.goods;
      if (!job.fire) { deliver(); return; }
      this.go(p, this.beside(s), () => this.wait(p, job.fire, () => { p.carry = job.goods; deliver(); }, 'fire'));
    };
    const pace = (this.mood >= 75 ? .85 : this.mood < 35 ? 1.3 : 1) * (1 + this.fear * .07);
    p.load = job.load;
    if (job.guard) { this.go(p, this.beside(s), () => { s.crew = true; this.wait(p, 1e9, null, 'guard'); }); return; }
    if (s.kind === 'stage') { this.go(p, this.beside(s), () => this.wait(p, 5, () => this.labour(p), 'play')); return; }
    if (s.kind === 'farm') {
      const cells = this.claims.get(s) || [];
      if (!cells.length) { this.wait(p, 3, () => this.labour(p)); return; }
      p.load = Math.round(job.load * Math.min(1, .4 + cells.length / 20) * (this.nature ? (this.wet ? 1.2 : .9) : 1));
      const [x, y] = cells[this.random.int(0, cells.length)];
      this.go(p, (a, b) => a === x && b === y, () => this.wait(p, job.work * pace, gathered, 'harvest'));
      return;
    }
    if (s.kind === 'orchard') { this.go(p, this.beside(s), () => this.wait(p, job.work * pace, gathered, 'pick')); return; }
    if (s.kind === 'cotton' || s.kind === 'duck') {
      // Out into the field around the hut, then home with cotton or a basket of eggs.
      const spots = this.nearby(s.cx, s.cy, s.kind === 'duck' ? REACH.duck : 3, (a, b) => this.map.walkable(a, b) && !this.map.occupant[b * n + a]);
      const [, x, y] = spots.length ? spots[this.random.int(0, Math.min(spots.length, 12))] : [0, Math.floor(s.cx), Math.floor(s.cy)];
      p.load = Math.round(job.load * (this.wet ? 1.15 : 1));
      this.go(p, (a, b) => a === x && b === y, () => this.wait(p, job.work * pace, gathered, s.kind === 'duck' ? 'herd' : 'harvest'));
      return;
    }
    if (s.kind === 'saltpan') {
      // Salt only dries in the sun: the pans stand idle in the rain.
      if ((this.nature?.rain || 0) > .3) { this.go(p, this.beside(s), () => this.wait(p, 4, () => this.labour(p), 'rest')); return; }
      p.load = Math.round(job.load * (this.wet ? .8 : 1.3));
      this.go(p, this.beside(s), () => this.wait(p, job.work * pace, gathered, 'rake'));
      return;
    }
    if (s.kind === 'hunter') {
      const prey = this.nature?.prey(s.cx, s.cy, REACH.hunter);
      if (!prey) { this.wait(p, 5, () => this.labour(p), 'rest'); return; }
      prey.hunted = this.nature.time;
      this.go(p, (a, b) => distance(a + .5, b + .5, prey.x, prey.y) < 4.5, () => {
        if (prey.dead || distance(p.x, p.y, prey.x, prey.y) > 7) { prey.hunted = null; this.labour(p); return; }
        p.face = [prey.x, prey.y];
        this.wait(p, job.work, () => { p.face = null; if (this.nature.kill(prey)) { p.load = prey.kind === 'banteng' ? 11 : 6; gathered(); } else this.labour(p); }, 'shoot');
      });
      return;
    }
    if (job.tend) {
      // Horses are raised, not gathered: one is ready every so many seconds of care.
      this.go(p, this.beside(s), () => this.wait(p, job.work * pace, () => { this.receive('kuda', 1); this.labour(p); }, 'tend'));
      return;
    }
    if (job.priest) {
      // The priest walks from house to house and back to the candi.
      const houses = this.castle.structures.filter(b => b.kind === 'house'), h = houses.length ? houses[this.random.int(0, houses.length)] : s;
      this.go(p, this.beside(h), () => this.wait(p, 6, () => this.go(p, this.beside(s), () => this.wait(p, 5, () => this.labour(p), 'pray')), 'bless'));
      return;
    }
    if (job.serve) { this.go(p, this.beside(s), () => this.wait(p, 8, () => this.labour(p), 'serve')); return; }
    if (s.kind === 'mine') { this.go(p, (x, y) => this.nextToOre(x, y) && distance(x + .5, y + .5, s.cx, s.cy) <= REACH.mine + 1.5, () => this.wait(p, job.work * pace, gathered, 'dig')); return; }
    if (s.kind === 'tapper') { this.go(p, (x, y) => this.isPalm(x, y) && distance(x + .5, y + .5, s.cx, s.cy) <= REACH.tapper + 1, () => this.wait(p, job.work * pace, gathered, 'tap')); return; }
    if (job.use) {
      // A workshop turns wood, iron or cotton into one piece: weapons go to the armory, cloth to the store.
      const [what, n] = job.use, dest = job.store ? this.stores : this.castle.structures.filter(b => b.kind === 'armory');
      if (!dest.length) { p.short = 'armory'; this.wait(p, 4, () => this.labour(p)); return; }
      if (!this.castle.unlimited && this.have(what) < n) { p.short = what; this.wait(p, 4, () => this.labour(p)); return; }
      if (!this.castle.unlimited) this.put(what, -n);
      p.short = null;
      this.go(p, this.beside(s), () => this.wait(p, job.work * pace, () => {
        p.carry = job.goods;
        this.go(p, this.beside(...dest), () => { this.receive(job.goods, 1); p.carry = null; this.labour(p); });
      }, s.kind === 'weaver' ? 'weave' : 'pound'));
      return;
    }
    if (s.kind === 'fishery') {
      // Fish grow back slowly; a hut that nets too often catches less.
      if (s.stock === undefined) s.stock = 1;
      p.load = Math.max(1, Math.round(job.load * (.3 + .7 * s.stock)));
      this.go(p, (x, y) => this.isShore(x, y) && distance(x + .5, y + .5, s.cx, s.cy) <= REACH.fishery + 1, () => this.wait(p, job.work * pace, () => { s.stock = Math.max(0, s.stock - .07); gathered(); }, 'net'));
      return;
    }
    if (s.kind === 'kiln') {
      this.go(p, (x, y) => this.isBank(x, y) && distance(x + .5, y + .5, s.cx, s.cy) <= REACH.kiln + 1, () => this.wait(p, job.work * pace, gathered, 'dig'));
      return;
    }
    const reserved = new Set(this.people.map(q => q.tree));
    this.go(p, (x, y) => this.map.tree(x, y) && !reserved.has(y * n + x) && distance(x + .5, y + .5, s.cx, s.cy) <= REACH.logger + 1, () => {
      this.wait(p, job.work * pace, () => { this.chop(p.tree); gathered(); }, 'chop');
    });
    if (p.path) { const [x, y] = p.path.length ? p.path[p.path.length - 1] : [Math.floor(p.x), Math.floor(p.y)]; p.tree = y * n + x; }
  }
  chop(i) {
    const cuts = (this.chopped.get(i) || 0) + 1;
    this.chopped.set(i, cuts);
    if (cuts < TREE_LOADS || !this.map.trees[i]) return;
    this.map.trees[i] = 0; this.chopped.delete(i);
    this.felled.set(i, this.day + 14 + this.random.int(0, 8));
    this.castle.emit('tree');
  }
  receive(goods, amount) {
    if (goods in this.goods) this.goods[goods] += amount; else if (FOODS.some(([k]) => k === goods)) this[goods] += amount; else this.castle.earn(cost(goods === 'wood' ? amount : 0, goods === 'brick' ? amount : 0));
    this.emit('delivered', goods, amount);
  }

  move(p, dt) {
    if (!p.path.length) { const then = p.then; p.path = p.then = null; if (then) then(); return; }
    const [nx, ny] = p.path[0];
    // Something was built in the way: look for another route.
    if (!this.paths.open(nx, ny)) { this.go(p, p.goal, p.then); return; }
    const gate = this.map.structure(nx, ny)?.kind === 'gate', k = gate ? .2 : 1;
    const dx = nx + .5 + p.ox * k - p.x, dy = ny + .5 + p.oy * k - p.y, d = Math.hypot(dx, dy);
    const step = WALK * (p.fleeing ? 1.4 : this.mood >= 75 ? 1.12 : 1) / terrainCost(this.map.at(clampCell(p.x, this.map), clampCell(p.y, this.map))) * dt;
    if (d > .001) p.yaw = yawOf(dx, dy);
    if (step < d) { p.x += dx / d * step; p.y += dy / d * step; return; }
    p.x += dx; p.y += dy; p.path.shift();
  }

  // ---------------------------------------------------------------- Danger
  /** The kentongan: everyone except the watchmen drops what they are doing and takes cover in the keraton. */
  sound(on) { this.alarm = on; this.look = 0; this.emit('alarm', on); }
  watch() {
    const foes = this.siege.attackers;
    for (let i = this.people.length - 1; i >= 0; i--) {
      const p = this.people[i];
      if (p.act === 'guard') continue;
      if (p.hidden) {
        if (this.alarm || foes.some(a => distance(a.x, a.y, p.x, p.y) < 10)) continue;
        p.hidden = p.fleeing = false;
        this.resume(p);
        continue;
      }
      let near = Infinity;
      for (const a of foes) near = Math.min(near, distance(a.x, a.y, p.x, p.y));
      if (near < .8) {
        this.people.splice(i, 1); this.grief = Math.min(4, this.grief + 1); this.mood = Math.max(0, this.mood - 1);
        this.emit('killed', p);
      } else if ((near < (JOBS[p.job?.kind]?.guard ? 3 : 5.5) || (this.alarm && !JOBS[p.job?.kind]?.guard)) && !p.fleeing) {
        this.stop(p); p.fleeing = true; p.carry = null;
        this.go(p, this.beside(this.castle.keraton), () => { p.hidden = true; });
      } else if (p.fleeing && !foes.length && !this.alarm) { p.fleeing = false; this.resume(p); }
    }
  }

  // ---------------------------------------------------------------- Days
  /** What moves the people's mood each day, largest concerns first. Shown to the player as is. */
  factors() {
    const r = RATIONS[this.ration], need = this.population * r.eat, fed = need ? Math.min(1, this.food / need) : 1, kinds = this.variety;
    const stages = Math.min(MAX_STAGES, this.castle.structures.filter(s => s.kind === 'stage' && this.worker(s)).length);
    const list = [
      { name: fed < 1 ? 'Pangan tidak cukup' : `Ransum ${r.name.toLowerCase()}`, value: Math.round(RATIONS[0].mood + (r.mood - RATIONS[0].mood) * fed) },
      { name: this.tax ? `Pajak ${TAXES[this.tax].name.toLowerCase()}` : 'Bebas pajak', value: TAXES[this.tax].mood }
    ];
    if (this.ration && kinds > 1) list.push({ name: `Ragam makanan, ${kinds} jenis`, value: kinds - 1 });
    const cheer = Math.round(this.cheer * 4), blessing = Math.round(this.blessing * 4), fear = this.fear;
    if (cheer) list.push({ name: 'Tuak di warung', value: cheer });
    if (blessing) list.push({ name: 'Berkah candi', value: blessing });
    if (fear) list.push({ name: fear > 0 ? 'Taman, kolam, dan arca' : 'Pasung dan kurungan', value: fear });
    if (this.goods.kain >= 1 && this.staffed('weaver')) list.push({ name: 'Kain tenun', value: 2 });
    if (this.goods.garam >= 1) list.push({ name: 'Garam di dapur', value: 1 });
    const water = Math.round(this.water * 2);
    if (water) list.push({ name: 'Air sumur', value: water });
    const halls = Math.min(2, this.count('pendopo'));
    if (halls) list.push({ name: 'Paseban di pendopo', value: halls });
    if (stages) list.push({ name: 'Hiburan wayang', value: stages * STAGE_MOOD });
    const crowd = Math.floor(this.population / 10);
    if (crowd) list.push({ name: 'Kampung makin ramai', value: -crowd });
    if (this.population > this.room) list.push({ name: 'Kekurangan rumah', value: -3 });
    if (this.grief) list.push({ name: 'Berkabung', value: -this.grief });
    if (this.glory) list.push({ name: 'Kemenangan', value: 3 });
    return list;
  }
  get trend() { return this.factors().reduce((n, f) => n + f.value, 0); }
  /** A pendopo collects a fifth more tax for each one, at most two. */
  get income() { return this.people.length * TAXES[this.tax].gold * (1 + .2 * Math.min(2, this.count('pendopo'))); }
  get appetite() { return this.population * RATIONS[this.ration].eat; }

  dawn() {
    this.day++;
    const free = this.castle.unlimited, trend = this.trend;
    if (!free) {
      this.mood = Math.min(100, Math.max(0, this.mood + trend));
      const eat = this.appetite;
      // Each staffed inn pours three measures of tuak a day.
      this.goods.tuak = Math.max(0, this.goods.tuak - this.staffed('inn') * 3 * (this.goods.tuak >= 1));
      // Cloth wears out and salt is eaten, a little each day for every so many people.
      this.goods.kain = Math.max(0, this.goods.kain - this.population / 30);
      this.goods.garam = Math.max(0, this.goods.garam - this.population / 40);
      this.hungry = eat > this.food;
      // Shared out evenly over whatever is in the granary.
      for (let need = eat; need > 1e-6;) {
        const have = FOODS.filter(([k]) => this[k] > 1e-6);
        if (!have.length) break;
        const share = need / have.length;
        for (const [k] of have) { const take = Math.min(this[k], share); this[k] -= take; need -= take; }
      }
      this.coins += this.income - (this.army?.wages || 0);
      const whole = Math.floor(this.coins), short = this.castle.stock.gold + whole < 0;
      this.coins = short ? 0 : this.coins - whole;
      this.castle.earn(cost(0, 0, Math.max(whole, -this.castle.stock.gold)));
      this.army?.payday(short);
    } else this.mood = Math.max(this.mood, 60);
    this.grief = Math.max(0, this.grief - 1); this.glory = Math.max(0, this.glory - 1);

    if (this.mood >= 50) for (let i = this.mood >= 70 ? 2 : 1; i > 0 && this.population < this.room; i--) this.arrive();
    else for (let i = this.mood < 25 ? 2 : 1; i > 0 && this.people.length > 2; i--) {
      const p = this.people.find(q => !q.job && !q.recruit) || this.people[this.people.length - 1];
      this.stop(p);
      this.people.splice(this.people.indexOf(p), 1);
      this.emit('left', p);
    }
    for (const [i, day] of this.felled) if (this.day >= day) {
      if (!this.map.occupant[i]) { this.map.trees[i] = this.map.flora?.[i] || 1; this.castle.emit('tree'); }
      this.felled.delete(i);
    }
    this.emit('dawn');
  }

  tick(dt) {
    if ((this.clock += dt) >= DAY) { this.clock -= DAY; this.dawn(); }
    if ((this.look -= dt) <= 0) {
      this.look = .3;
      if (this.siege.phase === 'attack' || this.alarm || this.people.some(p => p.hidden || p.fleeing)) this.watch();
      const spare = this.people.filter(p => !p.job && !p.recruit && !p.fleeing);
      // Watchmen come first once an attack is near.
      const places = this.workplaces, urgent = this.siege.phase === 'attack' || this.siege.wait < 40;
      if (urgent) places.sort((a, b) => !!JOBS[b.kind].guard - !!JOBS[a.kind].guard);
      for (const s of places) {
        if (this.worker(s)) continue;
        // With nobody free, someone leaves the kiln, the woods or the field to man the tower.
        if (!spare.length && urgent && JOBS[s.kind].guard) {
          const calling = ['stage', 'kiln', 'logger', 'fishery', 'orchard', 'farm'], p = this.people.filter(q => q.job && !q.recruit && !q.fleeing && !q.hidden && !JOBS[q.job.kind].guard).sort((a, b) => calling.indexOf(a.job.kind) - calling.indexOf(b.job.kind))[0];
          if (p) { this.dismiss(p); spare.push(p); }
        }
        if (!spare.length) continue;
        let best = 0;
        spare.forEach((p, i) => { if (distance(p.x, p.y, s.cx, s.cy) < distance(spare[best].x, spare[best].y, s.cx, s.cy)) best = i; });
        this.hire(spare.splice(best, 1)[0], s);
      }
    }
    for (const p of this.people) {
      if (p.hidden) continue;
      if (p.timer > 0) { if ((p.timer -= dt) <= 0) { const done = p.done; p.done = p.act = null; if (done) done(); } }
      else if (p.path) this.move(p, dt);
    }
  }

  /** A key of DOING for one person. */
  doing(p) {
    if (p.fleeing || p.hidden) return 'flee';
    if (p.recruit) return 'recruit';
    if (p.act) return p.act;
    if (p.job) return p.carry ? 'carry' : 'commute';
    return p.plan;
  }
  /** How many people are doing what, most common first. */
  census() {
    const counts = {};
    for (const p of this.people) { const k = this.doing(p); counts[k] = (counts[k] || 0) + 1; }
    return Object.entries(counts).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  }

  /** One line about a building for the player. */
  status(s) {
    if (s.kind === 'keraton') return `${this.population} orang dari ${this.room} tempat`;
    if (s.kind === 'house') return 'Menampung 6 warga';
    if (s.kind === 'store') return 'Tempat setor hasil kerja';
    if (s.kind === 'armory') return `Tombak ${this.goods.tombak}, busur ${this.goods.busur}, keris ${this.goods.keris}, tameng ${this.goods.tameng}, kuda ${this.goods.kuda}`;
    if (s.kind === 'well') return `Air bersih untuk ${Math.round(this.water * 100)}% rumah`;
    if (s.kind === 'statue' || s.kind === 'cage') return this.fear ? `Rasa ${this.fear > 0 ? 'senang' : 'takut'} ${this.fear > 0 ? '+' : ''}${this.fear}` : 'Belum terasa. Rakyat terlalu banyak.';
    if (s.kind === 'pendopo') return `Pajak terkumpul ${Math.round(20 * Math.min(2, this.count('pendopo')))}% lebih banyak`;
    if (s.kind === 'market') return this.marketDay ? 'Hari pasaran Legi: harga jual lebih baik. Klik untuk berdagang.' : `Hari ${PASARAN[this.day % 5]}. Klik untuk berdagang.`;
    if (s.kind === 'garden' || s.kind === 'pool' || s.kind === 'stocks') return this.fear ? `Rasa ${this.fear > 0 ? 'senang' : 'takut'} ${this.fear > 0 ? '+' : ''}${this.fear}: kerja ${Math.abs(this.fear * 7)}% lebih ${this.fear > 0 ? 'santai' : 'giat'}` : 'Belum terasa. Rakyat terlalu banyak.';
    if (s.kind === 'inn' && this.goods.tuak < 1) return 'Tuak habis. Dirikan penyadap nira.';
    if (s.kind === 'barracks') { const n = this.army.recruits.length; return n ? `${n} warga menuju pelatihan` : `${this.army.soldiers.length} prajurit bertugas`; }
    if (!JOBS[s.kind]) return null;
    const p = this.worker(s);
    if (JOBS[s.kind].guard && !this.castle.unlimited) return !p ? 'Kosong, tidak bisa menembak. Perlu satu warga.' : s.crew ? 'Dijaga dan siap menembak' : p.stuck ? 'Penjaga terhalang. Beri jalan lewat gapura.' : 'Penjaga menuju menara';
    if (!p) return 'Menunggu pekerja. Tambah warga lewat rumah.';
    if (p.hidden || p.fleeing) return 'Pekerjanya mengungsi';
    if (p.stuck) return 'Pekerja terhalang. Pasang gapura di tembok.';
    if (s.kind === 'stage') return 'Dalang sedang tampil';
    if (p.short && JOBS[s.kind].use) return p.short === 'armory' ? 'Belum ada gudang senjata' : `Menunggu ${JOBS[s.kind].use[1]} ${{ iron: 'besi', kapas: 'kapas' }[p.short] || 'kayu'}`;
    if (s.kind === 'saltpan' && (this.nature?.rain || 0) > .3) return 'Hujan: garam tidak bisa dijemur';
    if (s.kind === 'hunter' && p.act === 'rest') return 'Tidak ada buruan di sekitar. Hewan akan datang lagi.';
    if (s.kind === 'fishery' && s.stock !== undefined && s.stock < .45) return `Ikan menipis (${Math.round(s.stock * 100)}%). Akan pulih perlahan.`;
    if (s.kind === 'stable') return `Merawat kuda. ${Math.floor(this.goods.kuda)} kuda siap.`;
    if (s.kind === 'candi') return p.act === 'bless' ? 'Pendeta memberkati rumah warga' : 'Pendeta bersembahyang';
    if (s.kind === 'inn') return `Tuak tersisa ${Math.floor(this.goods.tuak)}`;
    const name = { rice: 'beras', fruit: 'buah', fish: 'ikan', egg: 'telur', meat: 'daging', wood: 'kayu', brick: 'bata', clay: 'tanah liat', iron: 'bijih besi', nira: 'nira', tuak: 'tuak', tombak: 'tombak', busur: 'busur', keris: 'keris', tameng: 'tameng', garam: 'garam', kapas: 'kapas', kain: 'kain' }[p.carry];
    return name && !p.act ? `Membawa ${name}` : { harvest: 'Sedang memanen', chop: 'Sedang menebang', dig: s.kind === 'mine' ? 'Menambang besi' : 'Menggali tanah liat', fire: s.kind === 'tapper' ? 'Memeram tuak' : 'Membakar bata', tap: 'Menyadap nira', pound: 'Sedang menempa', pick: 'Memetik buah', net: 'Menjala ikan', herd: 'Menggembala itik', rake: 'Menjemur garam', weave: 'Menenun kain', shoot: 'Membidik buruan', tend: 'Merawat kuda' }[p.act] || 'Menuju tempat kerja';
  }

  save() {
    // Recruits on their way are saved as villagers; what they cost is handed back.
    return { crew: 1, goods: { ...this.goods }, rice: Math.round(this.rice), fruit: Math.round(this.fruit), fish: Math.round(this.fish), egg: Math.round(this.egg), meat: Math.round(this.meat), mood: this.mood, ration: this.ration, tax: this.tax, day: this.day, people: this.people.length, felled: [...this.felled] };
  }
  load(d) {
    const whole = (v, max, fallback) => Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : fallback;
    this.rice = whole(d.rice, 1e6, 60);
    for (const [k] of GOODS) this.goods[k] = whole(d.goods?.[k], 1e6, 0); this.fruit = whole(d.fruit, 1e6, 0); this.fish = whole(d.fish, 1e6, 0); this.egg = whole(d.egg, 1e6, 0); this.meat = whole(d.meat, 1e6, 0); this.mood = whole(d.mood, 100, 60); this.ration = whole(d.ration, 3, 2) | 0; this.tax = whole(d.tax, 3, 1) | 0; this.day = whole(d.day, 1e6, 0) | 0;
    this.people = [];
    for (let i = whole(d.people, 200, 6) | 0; i > 0; i--) this.arrive();
    for (const [i, day] of d.felled || []) if (this.map.trees[i]) { this.map.trees[i] = 0; this.felled.set(i, day); }
  }
}
const clampCell = (v, map) => Math.min(map.size - 1, Math.max(0, Math.floor(v)));
