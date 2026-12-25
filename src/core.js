// ---------- Rules. A line-by-line port of Assets/Scripts/Core from the Unity project; no DOM, no three.js.
const f32 = Math.fround;

/** Same sequence as C#'s seeded System.Random, so a seed gives the same landscape here and in Unity. */
class NetRandom {
  constructor(seed) {
    const MAX = 2147483647, a = this.a = new Array(56).fill(0);
    let mj = 161803398 - Math.abs(seed), mk = 1, ii = 0;
    a[55] = mj;
    for (let i = 1; i < 55; i++) {
      if ((ii += 21) >= 55) ii -= 55;
      a[ii] = mk;
      mk = mj - mk;
      if (mk < 0) mk += MAX;
      mj = a[ii];
    }
    for (let k = 1; k < 5; k++)
      for (let i = 1; i < 56; i++) {
        let n = i + 30;
        if (n >= 55) n -= 55;
        a[i] = (a[i] - a[1 + n]) | 0;
        if (a[i] < 0) a[i] += MAX;
      }
    this.i = 0;
    this.j = 21;
  }
  next() {
    if (++this.i >= 56) this.i = 1;
    if (++this.j >= 56) this.j = 1;
    let v = this.a[this.i] - this.a[this.j];
    if (v === 2147483647) v--;
    if (v < 0) v += 2147483647;
    this.a[this.i] = v;
    return v / 2147483647;
  }
  int(min, max) { return Math.floor(this.next() * (max - min)) + min; }
}

const cost = (wood = 0, brick = 0, gold = 0) => ({ wood, brick, gold });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const addCost = (a, b, k = 1) => cost(a.wood + b.wood * k, a.brick + b.brick * k, a.gold + b.gold * k);
const scaleCost = (c, k, round = Math.floor) => cost(round(f32(c.wood * k)), round(f32(c.brick * k)), round(f32(c.gold * k)));
const isFree = c => !c.wood && !c.brick && !c.gold;

const DEFS = {
  keraton: { name: 'Keraton', w: 5, d: 5, hp: 2200, cost: cost(), tall: 5.2 },
  palisade: { name: 'Pagar bambu', short: 'Pagar',  text: 'Murah dan cepat, tetapi mudah dijebol.', hp: 240, cost: cost(4), line: true, joins: true, tall: 1.6 },
  wall: { name: 'Tembok bata', short: 'Tembok',  text: 'Bata merah di atas batu andesit. Bisa menimpa pagar bambu.', hp: 950, cost: cost(0, 6), line: true, joins: true, tall: 1.75, top: 1.45 },
  gate: { name: 'Gapura', text: 'Gerbang paduraksa. Pasang langsung di atas tembok.', w: 3, hp: 1100, cost: cost(30, 25, 10), joins: true, tall: 3.4, top: 1.84 },
  tower: { name: 'Menara panah', short: 'Menara',  text: 'Menembak jauh dan cepat. Perlu satu warga sebagai penjaga.', w: 2, d: 2, hp: 1000, cost: cost(30, 45, 20), joins: true, tall: 5.6, top: 3.13, room: 1, weapon: { range: 9, damage: 12, cooldown: 1, speed: 16, splash: 0, height: 4.1 } },
  bastion: { name: 'Bastion cetbang', short: 'Bastion', text: 'Meriam perunggu. Lambat, tetapi ledakannya mengenai banyak musuh. Perlu satu penjaga.', w: 2, d: 2, hp: 1200, cost: cost(20, 60, 60), joins: true, tall: 2.7, top: 2, room: 1, weapon: { range: 7.5, damage: 30, cooldown: 2.8, speed: 12, splash: 1.6, height: 2.9 } },
  moat: { name: 'Parit', text: 'Musuh harus menimbunnya dulu sebelum bisa lewat.', hp: 360, cost: cost(3, 0, 2), line: true, tall: 0.1 },
  watchtower: { name: 'Menara pengintai', short: 'Pengintai', text: 'Menara kayu yang murah. Jangkauannya jauh tetapi panahnya ringan. Perlu satu penjaga.', w: 2, d: 2, hp: 420, cost: cost(40, 0, 10), tall: 4.6, room: 1, weapon: { range: 10.5, damage: 7, cooldown: .9, speed: 16, splash: 0, height: 4.2 } },
  dermaga: { name: 'Dermaga', short: 'Dermaga', text: 'Pelabuhan kayu di tepi laut atau sungai besar. Perahu dagang singgah membawa kepeng, dan sebuah jong perang berjaga di depannya.', w: 2, d: 2, hp: 380, cost: cost(70, 0, 40), tall: 2.2 },
  mangonel: { name: 'Pelontar batu', short: 'Pelontar', text: 'Panggung pelontar batu. Sangat jauh dan menghantam kerumunan, tetapi lambat. Perlu satu penjaga.', w: 3, d: 3, hp: 900, cost: cost(60, 40, 50), tall: 2.6, room: 1, weapon: { range: 13, damage: 38, cooldown: 4.2, speed: 9, splash: 2.1, height: 2.4, lob: true } },
  stakes: { name: 'Pagar runcing', short: 'Runcing', text: 'Pagar bambu runcing. Melukai musuh yang mencoba menjebolnya.', hp: 300, cost: cost(6, 0, 1), line: true, joins: true, tall: 1.1, thorns: 3 },
  trap: { name: 'Ranjau sungga', short: 'Ranjau',  text: 'Bambu runcing. Tidak menahan musuh, tetapi melukai yang lewat.', hp: 4, cost: cost(5, 0, 1), line: true, passable: true, tall: 0.4 },
  house: { name: 'Rumah warga', text: 'Menampung 6 warga. Warga baru datang kalau rakyat puas.', w: 2, d: 2, hp: 260, cost: cost(18), village: true, room: 6, tall: 1.9 },
  farm: { name: 'Pondok tani', text: 'Memanen beras dari sawah di dekatnya.', w: 2, d: 2, hp: 220, cost: cost(16), village: true, tall: 1.7 },
  logger: { name: 'Penebang kayu', text: 'Menebang pohon di sekitarnya. Pohon tumbuh lagi perlahan.', w: 2, d: 2, hp: 220, cost: cost(12), village: true, tall: 1.7 },
  kiln: { name: 'Tobong bata', text: 'Menggali tanah liat di tepi sungai lalu membakarnya menjadi bata.', w: 2, d: 2, hp: 320, cost: cost(24), village: true, tall: 2.1 },
  store: { name: 'Lumbung', text: 'Tempat setor hasil, supaya pekerja tidak perlu jauh ke keraton.', w: 2, d: 2, hp: 300, cost: cost(26, 0, 6), village: true, tall: 2.3 },
  orchard: { name: 'Kebun buah', short: 'Kebun', text: 'Memetik mangga dan pisang. Harus berdiri di tanah subur berumput hijau.', w: 3, d: 3, hp: 200, cost: cost(20), village: true, tall: 1.9 },
  fishery: { name: 'Rumah nelayan', short: 'Nelayan', text: 'Menjala ikan di sungai, danau, atau laut di dekatnya.', w: 2, d: 2, hp: 200, cost: cost(14), village: true, tall: 1.8 },
  mine: { name: 'Tambang besi', short: 'Tambang', text: 'Menggali bijih besi. Harus menempel pada bijih yang berwarna karat.', w: 2, d: 2, hp: 300, cost: cost(20, 0, 10), village: true, tall: 1.8 },
  tapper: { name: 'Penyadap nira', short: 'Penyadap', text: 'Menyadap nira dari pohon kelapa dan lontar, lalu memeramnya menjadi tuak.', w: 2, d: 2, hp: 200, cost: cost(16), village: true, tall: 1.8 },
  inn: { name: 'Warung tuak', short: 'Warung', text: 'Menuang tuak untuk rakyat. Popularitas naik selama tuak tersedia.', w: 2, d: 2, hp: 240, cost: cost(20, 6, 20), village: true, tall: 2 },
  candi: { name: 'Candi', text: 'Tempat sembahyang. Pendetanya memberkati rumah warga dan popularitas naik.', w: 3, d: 3, hp: 600, cost: cost(10, 60, 60), village: true, tall: 4.4 },
  market: { name: 'Pasar', text: 'Jual dan beli barang dengan kepeng. Harga jual lebih baik pada hari pasaran Legi.', w: 3, d: 3, hp: 320, cost: cost(30, 10, 20), village: true, tall: 2.2 },
  armory: { name: 'Gudang senjata', short: 'Gudang senjata', text: 'Menyimpan tombak, busur, dan keris. Tanpanya para pande tidak bekerja.', w: 2, d: 2, hp: 400, cost: cost(20, 20, 0), village: true, tall: 2.4 },
  spears: { name: 'Pande tombak', short: 'Pande tombak', text: 'Membuat satu tombak dari 2 kayu.', w: 2, d: 2, hp: 220, cost: cost(20, 0, 20), village: true, tall: 1.9 },
  bows: { name: 'Pembuat busur', short: 'Busur', text: 'Membuat satu busur dari 3 kayu.', w: 2, d: 2, hp: 220, cost: cost(20, 0, 20), village: true, tall: 1.9 },
  smithy: { name: 'Pande besi', short: 'Pande besi', text: 'Menempa satu keris dari 2 besi, untuk Bhayangkara.', w: 2, d: 2, hp: 260, cost: cost(20, 10, 30), village: true, tall: 2 },
  garden: { name: 'Taman', text: 'Hal yang menyenangkan: popularitas naik, tetapi rakyat bekerja lebih santai.', w: 2, d: 2, hp: 120, cost: cost(0, 0, 20), village: true, tall: 1.2 },
  pool: { name: 'Kolam', text: 'Kolam bata seperti Kolam Segaran. Sangat menyenangkan rakyat.', w: 3, d: 3, hp: 400, cost: cost(0, 40, 30), village: true, tall: .6 },
  saltpan: { name: 'Tambak garam', short: 'Garam', text: 'Menjemur air laut menjadi garam. Harus di pantai. Berhenti saat hujan, paling deras saat kemarau.', w: 3, d: 2, hp: 160, cost: cost(20, 0, 10), village: true, tall: .9 },
  cotton: { name: 'Ladang kapas', short: 'Kapas', text: 'Menanam dan memetik kapas untuk penenun.', w: 3, d: 3, hp: 160, cost: cost(18), village: true, tall: 1.2 },
  weaver: { name: 'Penenun', text: 'Menenun 2 kapas menjadi kain. Rakyat yang berpakaian baik lebih puas.', w: 2, d: 2, hp: 220, cost: cost(24, 0, 20), village: true, tall: 1.9 },
  duck: { name: 'Kandang itik', short: 'Itik', text: 'Menggembalakan itik dan mengumpulkan telur. Harus dekat air.', w: 2, d: 2, hp: 160, cost: cost(16, 0, 6), village: true, tall: 1.2 },
  hunter: { name: 'Pondok pemburu', short: 'Pemburu', text: 'Berburu rusa dan banteng di hutan dan padang. Hewan yang diburu habis akan datang lagi perlahan.', w: 2, d: 2, hp: 180, cost: cost(14), village: true, tall: 1.6 },
  well: { name: 'Sumur', text: 'Air bersih untuk rumah di sekitarnya. Popularitas naik sedikit.', w: 1, d: 1, hp: 200, cost: cost(4, 8, 0), village: true, tall: 1.2 },
  statue: { name: 'Arca', text: 'Arca dewa di atas lapik. Hal yang menyenangkan.', w: 1, d: 1, hp: 300, cost: cost(0, 10, 20), village: true, tall: 2.2 },
  pendopo: { name: 'Pendopo', text: 'Balai terbuka tempat paseban. Pajak terkumpul lebih banyak tanpa membuat rakyat marah.', w: 3, d: 3, hp: 380, cost: cost(50, 10, 40), village: true, tall: 3 },
  cage: { name: 'Kurungan', text: 'Kurungan kayu bagi yang membangkang. Hal yang menakutkan.', w: 1, d: 1, hp: 140, cost: cost(10, 0, 10), village: true, tall: 1.5 },
  shields: { name: 'Pembuat tameng', short: 'Tameng', text: 'Membuat satu tameng dari 3 kayu, untuk prajurit tameng.', w: 2, d: 2, hp: 220, cost: cost(20, 0, 20), village: true, tall: 1.9 },
  stable: { name: 'Kandang kuda', short: 'Kuda', text: 'Memelihara kuda untuk pasukan berkuda. Satu kuda baru setiap beberapa hari.', w: 3, d: 2, hp: 300, cost: cost(40, 0, 40), village: true, tall: 1.8 },
  stocks: { name: 'Pasung', text: 'Hal yang menakutkan: popularitas turun, tetapi rakyat bekerja lebih giat.', w: 1, d: 1, hp: 120, cost: cost(0, 0, 15), village: true, tall: 1.2 },
  stage: { name: 'Panggung wayang', text: 'Menghibur rakyat. Kepuasan naik 3 setiap hari.', w: 3, d: 2, hp: 260, cost: cost(36, 10, 40), village: true, tall: 2.2 },
  barracks: { name: 'Barak', text: 'Melatih warga yang menganggur menjadi prajurit.', w: 3, d: 2, hp: 420, cost: cost(40, 20, 20), village: true, tall: 2.1 },
  stairs: { name: 'Tangga', text: 'Jalan prajurit naik ke tembok dan menara. Pasang di sisi dalam.', hp: 500, cost: cost(2, 8), tall: 1.45 },
  bridge: { name: 'Jembatan', text: 'Dipasang di atas parit. Orang Anda bisa lewat, musuh tidak.', hp: 420, cost: cost(14, 0, 4), tall: 0.3 }
};
for (const kind in DEFS) Object.assign(DEFS[kind], { kind, w: DEFS[kind].w || 1, d: DEFS[kind].d || 1 });
const BUILD_MENU = ['palisade', 'wall', 'gate', 'tower', 'bastion', 'moat', 'trap', 'stairs', 'bridge', 'stakes', 'watchtower', 'mangonel'];
const VILLAGE_MENU = ['house', 'farm', 'logger', 'kiln', 'store', 'stage', 'orchard', 'fishery', 'mine', 'tapper', 'inn', 'candi', 'market', 'armory', 'spears', 'bows', 'smithy', 'garden', 'pool', 'stocks', 'saltpan', 'cotton', 'weaver', 'duck', 'hunter', 'well', 'statue', 'pendopo', 'cage', 'shields', 'stable', 'dermaga'];
/** Saved games store a kind as its position in this list, so only ever add to the end. */
const SAVED_KINDS = ['palisade', 'wall', 'gate', 'tower', 'bastion', 'moat', 'trap', 'house', 'farm', 'logger', 'kiln', 'store', 'stage', 'barracks', 'stairs', 'bridge', 'orchard', 'fishery', 'mine', 'tapper', 'inn', 'candi', 'market', 'armory', 'spears', 'bows', 'smithy', 'garden', 'pool', 'stocks', 'watchtower', 'mangonel', 'stakes', 'saltpan', 'cotton', 'weaver', 'duck', 'hunter', 'well', 'statue', 'pendopo', 'cage', 'shields', 'stable', 'dermaga'];
const SPIKE_DAMAGE = 28;
/** Differences from the Unity rules; the parity check switches them off. */
/** ruler: a Raja or Ratu who fights and must survive. Switched off, with the rest, to check the old rules. */
const RULES = { raiders: true, reward: .35, crew: true, gear: true, ruler: true };

/** What may be placed straight on top of something else. */
function canReplace(placed, existing) {
  if (existing === 'trap') return placed !== 'trap';
  if (placed === 'bridge') return existing === 'moat';
  if (placed === 'wall') return existing === 'palisade';
  if (placed === 'gate' || placed === 'tower' || placed === 'bastion') return existing === 'palisade' || existing === 'wall';
  return false;
}

const GRASS = 0, RIVER = 1, FORD = 2, ROCK = 3, PADDY = 4;
/** Web version only: the land of the larger generated worlds. */
const SEA = 5, SAND = 6, MARSH = 7, DRY = 8, PEAK = 9, ORE = 10;
const WATER = t => t === RIVER || t === SEA;
/** Clockwise from north (+y); the index is also the bit in a neighbour mask. */
const CARDINALS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const DIAGONALS = [[1, 1], [1, -1], [-1, -1], [-1, 1]];

class Structure {
  constructor(def, x, y, rot) {
    this.def = def; this.kind = def.kind; this.x = x; this.y = y; this.rot = rot;
    this.hp = def.hp; this.cooldown = 0; this.aim = 0;
    this.sx = rot ? def.d : def.w;
    this.sy = rot ? def.w : def.d;
    this.cx = x + this.sx / 2;
    this.cy = y + this.sy / 2;
  }
  get health() { return Math.max(0, this.hp / this.def.hp); }
  get dead() { return this.hp <= 0; }
  cells() { return footprint(this.def, this.x, this.y, this.rot); }
}
function footprint(def, x, y, rot) {
  const out = [], sx = rot ? def.d : def.w, sy = rot ? def.w : def.d;
  for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) out.push([x + i, y + j]);
  return out;
}

class GridMap {
  constructor(size) {
    this.size = size;
    this.terrain = new Uint8Array(size * size);
    this.trees = new Uint8Array(size * size);
    this.occupant = new Array(size * size).fill(null);
  }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.size && y < this.size; }
  at(x, y) { return this.terrain[y * this.size + x]; }
  tree(x, y) { return this.trees[y * this.size + x]; }
  structure(x, y) { return this.inside(x, y) ? this.occupant[y * this.size + x] : null; }
  walkable(x, y) { if (!this.inside(x, y)) return false; const t = this.at(x, y); return t !== RIVER && t !== ROCK && t !== SEA && t !== PEAK && t !== ORE; }
  buildable(x, y) { if (!this.inside(x, y)) return false; const t = this.at(x, y); return t === GRASS || t === DRY || t === SAND; }
  open(x, y) { if (!this.walkable(x, y)) return false; const s = this.occupant[y * this.size + x]; return !s || !!s.def.passable; }
}

const CLEAR_RADIUS = 15;
function generateMap(seed, size = 64) {
  const map = new GridMap(size), r = new NetRandom(seed);
  const fromCenter = (x, y) => Math.hypot(x + .5 - size / 2, y + .5 - size / 2);
  const set = (x, y, t) => { if (map.buildable(x, y) && fromCenter(x, y) >= CLEAR_RADIUS) map.terrain[y * size + x] = t; };

  const phase = r.next() * Math.PI * 2;
  const fordA = size / 4 + r.int(-3, 4), fordB = size * 3 / 4 + r.int(-3, 4);
  for (let y = 0; y < size; y++) {
    const c = Math.round(size * 0.17 + Math.sin(y * 0.16 + phase) * 2.2 + Math.sin(y * 0.07 + phase * 2) * 1.6);
    const ford = Math.abs(y - fordA) <= 1 || Math.abs(y - fordB) <= 1;
    for (let x = c - 1; x <= c + 2; x++) if (map.inside(x, y)) map.terrain[y * size + x] = ford ? FORD : RIVER;
  }
  for (let i = 0; i < 5; i++) {
    const cx = r.int(size * 5 / 8, size - 5), cy = r.int(size * 5 / 8, size - 5), radius = r.int(1, 4);
    for (let y = -radius; y <= radius; y++) for (let x = -radius; x <= radius; x++)
      if (Math.sqrt(x * x + y * y) + r.next() * 0.8 <= radius + 0.4) set(cx + x, cy + y, ROCK);
  }
  for (let i = 0; i < 4; i++) {
    const w = r.int(4, 7), d = r.int(3, 5), x0 = size * 5 / 16 + r.int(-2, 3), y0 = 4 + i * 5 + r.int(0, 2);
    for (let y = y0; y < y0 + d; y++) for (let x = x0; x < x0 + w; x++) set(x, y, PADDY);
  }
  for (let i = 0; i < 34; i++) {
    const cx = r.int(0, size), cy = r.int(0, size), n = r.int(3, 10);
    for (let t = 0; t < n; t++) {
      const x = cx + r.int(-3, 4), y = cy + r.int(-3, 4);
      if (map.buildable(x, y) && fromCenter(x, y) >= CLEAR_RADIUS - 3) map.trees[y * size + x] = 1;
    }
  }
  return map;
}

/** A run in which every cell shares an edge with the one before, so a drawn wall has no diagonal gaps. */
function straightLine(x0, y0, x1, y1) {
  let dx = x1 - x0, dy = y1 - y0, ax = Math.abs(dx), ay = Math.abs(dy);
  if (ay === 1 && ax >= 5) { dy = 0; ay = 0; }
  if (ax === 1 && ay >= 5) { dx = 0; ax = 0; }
  const out = [[x0, y0]];
  let x = x0, y = y0, i = 0, j = 0;
  while (i < ax || j < ay) {
    if (j >= ay || (i < ax && (2 * i + 1) * ay <= (2 * j + 1) * ax)) { x += Math.sign(dx); i++; }
    else { y += Math.sign(dy); j++; }
    out.push([x, y]);
  }
  return out;
}
function rectOutline(xa, ya, xb, yb) {
  const x0 = Math.min(xa, xb), x1 = Math.max(xa, xb), y0 = Math.min(ya, yb), y1 = Math.max(ya, yb), out = [];
  for (let x = x0; x <= x1; x++) out.push([x, y0]);
  for (let y = y0 + 1; y <= y1; y++) out.push([x1, y]);
  if (y1 > y0) for (let x = x1 - 1; x >= x0; x--) out.push([x, y1]);
  if (x1 > x0) for (let y = y1 - 1; y > y0; y--) out.push([x0, y]);
  return out;
}
function rectFilled(xa, ya, xb, yb) {
  const out = [];
  for (let y = Math.min(ya, yb); y <= Math.max(ya, yb); y++) for (let x = Math.min(xa, xb); x <= Math.max(xa, xb); x++) out.push([x, y]);
  return out;
}

class Emitter {
  constructor() { this.handlers = {}; }
  on(name, fn) { (this.handlers[name] ||= []).push(fn); return this; }
  emit(name, ...args) { for (const fn of this.handlers[name] || []) fn(...args); }
}

const TERRAIN_PROBLEM = { [RIVER]: 'Tidak bisa membangun di air', [FORD]: 'Tidak bisa membangun di sungai', [ROCK]: 'Tertutup batu', [PADDY]: 'Sawah tidak boleh dibangun', [SEA]: 'Tidak bisa membangun di laut', [MARSH]: 'Tanah rawa terlalu lembek', [PEAK]: 'Lereng gunung terlalu curam', [ORE]: 'Bijih besi. Dirikan tambang di sebelahnya' };

/** Every structure on the map and the rules for placing, removing, repairing and undoing. */
class Castle extends Emitter {
  constructor(map, stock) {
    super();
    this.map = map; this.stock = stock; this.unlimited = false;
    this.structures = []; this.history = []; this.keraton = null;
    this.busy = () => false;
  }
  found(x, y) { this.keraton = new Structure(DEFS.keraton, x, y, false); this.insert(this.keraton); this.emit('layout'); }

  affords(c) { return this.unlimited || (this.stock.wood >= c.wood && this.stock.brick >= c.brick && this.stock.gold >= c.gold); }
  spend(c) { if (!this.affords(c)) return false; if (!this.unlimited) this.stock = addCost(this.stock, c, -1); return true; }
  earn(c) { if (!this.unlimited) this.stock = addCost(this.stock, c); }

  planSingle(kind, x, y, rot) {
    const def = DEFS[kind], sx = rot ? def.d : def.w, sy = rot ? def.w : def.d;
    return this.plan(def, rot, [[x - ((sx - 1) >> 1), y - ((sy - 1) >> 1)]]);
  }
  planLine(kind, cells) { return this.plan(DEFS[kind], false, cells); }

  /** Cells that cannot be built are left out, and a run stops where the stockpile does. */
  plan(def, rot, origins) {
    const plan = { def, rot, pieces: [], cost: cost(), count: 0, missing: 0, problem: null };
    for (const [x, y] of origins) {
      let { verdict, problem } = this.evaluate(def, x, y, rot);
      if (verdict === 'build') {
        let net = def.cost;
        for (const s of this.under(def, x, y, rot)) net = addCost(net, scaleCost(s.def.cost, s.health), -1);
        const total = addCost(plan.cost, net);
        if (this.affords(total)) { plan.cost = total; plan.count++; }
        else { verdict = 'poor'; problem = 'Bahan tidak cukup'; plan.missing++; }
      }
      if (problem) plan.problem = problem;
      plan.pieces.push({ x, y, verdict });
    }
    return plan;
  }
  evaluate(def, x, y, rot) {
    for (const [cx, cy] of footprint(def, x, y, rot)) {
      if (!this.map.inside(cx, cy)) return { verdict: 'blocked', problem: 'Di luar peta' };
      if (!this.map.buildable(cx, cy)) return { verdict: 'blocked', problem: TERRAIN_PROBLEM[this.map.at(cx, cy)] };
      if (this.busy(cx, cy)) return { verdict: 'blocked', problem: 'Ada musuh di sini' };
      const s = this.map.structure(cx, cy);
      if (s && s.owner && s.owner !== this) return { verdict: 'blocked', problem: 'Milik kerajaan lain' };
      if (!s || canReplace(def.kind, s.kind)) continue;
      if (def.line || (s.kind === def.kind && s.x === x && s.y === y)) return { verdict: 'skip' };
      return { verdict: 'blocked', problem: 'Sudah ada bangunan' };
    }
    const problem = this.site?.(def, x, y);
    if (problem) return { verdict: 'blocked', problem };
    return { verdict: 'build' };
  }
  under(def, x, y, rot) {
    const set = new Set();
    for (const [cx, cy] of footprint(def, x, y, rot)) { const s = this.map.structure(cx, cy); if (s) set.add(s); }
    return set;
  }
  joins(x, y) { const s = this.map.structure(x, y); return !!s && !!s.def.joins; }
  /** The orientation that fits the wall under the pointer, or null when there is no hint. */
  suggestRotation(x, y) {
    if (!this.joins(x, y)) return null;
    const alongX = this.joins(x + 1, y) && this.joins(x - 1, y), alongY = this.joins(x, y + 1) && this.joins(x, y - 1);
    return alongX === alongY ? null : alongY;
  }
  mask(x, y) { let m = 0; CARDINALS.forEach(([dx, dy], i) => { if (this.joins(x + dx, y + dy)) m |= 1 << i; }); return m; }

  commit(plan) {
    if (!plan.count || !this.spend(plan.cost)) return 0;
    const batch = { added: [], removed: [], paid: plan.cost };
    for (const p of plan.pieces) {
      if (p.verdict !== 'build') continue;
      for (const s of this.under(plan.def, p.x, p.y, plan.rot)) { this.extract(s, false); batch.removed.push(s); }
      const s = new Structure(plan.def, p.x, p.y, plan.rot);
      this.insert(s);
      batch.added.push(s);
    }
    this.history.push(batch);
    this.emit('layout');
    return batch.added.length;
  }
  demolishable(cells) {
    const set = new Set();
    for (const [x, y] of cells) { const s = this.map.structure(x, y); if (s && s !== this.keraton && s.owner === this) set.add(s); }
    return [...set];
  }
  refund(list) { return list.reduce((sum, s) => addCost(sum, scaleCost(s.def.cost, 0.5 * s.health)), cost()); }
  demolish(cells) {
    const list = this.demolishable(cells);
    if (!list.length) return 0;
    const refund = this.refund(list);
    for (const s of list) this.extract(s, false);
    this.earn(refund);
    this.history.push({ added: [], removed: list, paid: addCost(cost(), refund, -1) });
    this.emit('layout');
    return list.length;
  }
  undo() {
    const batch = this.history[this.history.length - 1];
    // Undoing a demolition hands the refund back, which may already be spent.
    if (!batch || !this.spend(addCost(cost(), batch.paid, -1))) return false;
    this.history.pop();
    for (const s of batch.added) this.extract(s, false);
    for (const s of batch.removed) this.insert(s);
    this.emit('layout');
    return true;
  }

  damage(s, amount) {
    if (s.owner && s.owner !== this) return s.owner.damage(s, amount);
    if (s.dead) return;
    s.hp -= amount;
    if (!s.dead) { this.emit('damaged', s); return; }
    s.hp = 0;
    this.extract(s, true);
    this.emit('layout');
  }
  get hurt() { return this.structures.some(s => s.hp < s.def.hp); }
  repairCost() {
    return this.structures.reduce((sum, s) => s.hp < s.def.hp ? addCost(sum, scaleCost(s.def.cost, 0.6 * (1 - s.health), Math.ceil)) : sum, cost());
  }
  repairAll() { if (!this.hurt || !this.spend(this.repairCost())) return false; this.structures.forEach(s => this.restore(s)); return true; }
  restore(s) { if (s.hp < s.def.hp) { s.hp = s.def.hp; this.emit('damaged', s); } }

  insert(s) {
    s.owner = this;
    this.structures.push(s);
    for (const [x, y] of s.cells()) {
      const i = y * this.map.size + x;
      this.map.occupant[i] = s;
      if (this.map.trees[i]) { this.map.trees[i] = 0; this.emit('tree'); }
    }
    this.emit('added', s);
  }
  extract(s, destroyed) {
    this.structures.splice(this.structures.indexOf(s), 1);
    for (const [x, y] of s.cells()) this.map.occupant[y * this.map.size + x] = null;
    this.emit('removed', s, destroyed);
  }
}

/** Is the wall actually closed? Walk outwards from the keraton; reaching the edge means there is a gap. */
function analyzeEnclosure(map, keraton) {
  const seen = new Uint8Array(map.size * map.size), queue = keraton.cells();
  for (const [x, y] of queue) seen[y * map.size + x] = 1;
  let inside = 0;
  for (let q = 0; q < queue.length; q++) for (const [dx, dy] of CARDINALS) {
    const x = queue[q][0] + dx, y = queue[q][1] + dy;
    if (!map.inside(x, y)) return { closed: false, cells: 0 };
    const i = y * map.size + x;
    if (seen[i] || !map.open(x, y)) continue;
    seen[i] = 1; inside++; queue.push([x, y]);
  }
  return { closed: true, cells: inside };
}

class MinHeap {
  constructor(size) { this.index = new Int32Array(size * 4); this.value = new Float32Array(size * 4); this.n = 0; }
  push(index, value) {
    const I = this.index, V = this.value;
    if (this.n === I.length) { this.index = new Int32Array(this.n * 2); this.index.set(I); this.value = new Float32Array(this.n * 2); this.value.set(V); return this.push(index, value); }
    let c = this.n++;
    while (c > 0) { const p = (c - 1) >> 1; if (V[p] <= value) break; V[c] = V[p]; I[c] = I[p]; c = p; }
    V[c] = value; I[c] = index;
  }
  /** Removes the smallest entry and leaves it in topIndex and topValue. */
  pop() {
    if (!this.n) return false;
    const I = this.index, V = this.value, n = --this.n, index = I[n], value = V[n];
    this.topIndex = I[0]; this.topValue = V[0];
    let p = 0;
    for (let l; (l = p * 2 + 1) < n;) {
      const s = l + 1 < n && V[l + 1] < V[l] ? l + 1 : l;
      if (value <= V[s]) break;
      V[p] = V[s]; I[p] = I[s]; p = s;
    }
    V[p] = value; I[p] = index;
    return true;
  }
}

const terrainCost = t => t === FORD ? 2 : t === PADDY ? f32(1.6) : t === MARSH ? 2.2 : t === SAND ? 1.2 : 1;
const CROWD = 0.15, DIAGONAL = f32(1.41421356);

/**
 * For every cell the best next step towards the keraton. Walls are not impassable: they cost the time
 * needed to break them, so attackers use a nearby gap and otherwise pick the weakest wall.
 */
class FlowField {
  /** ladders: cells where a wall can be climbed from one particular neighbour. */
  constructor(map, target, attacker, ladders = null) {
    const goals = [].concat(target), n = map.size, heap = new MinHeap(n * n);
    this.map = map;
    this.distance = new Float32Array(n * n).fill(Infinity);
    this.next = new Int32Array(n * n).fill(-1);
    const relax = (x, y, to, d) => {
      if (!map.walkable(x, y)) return;
      const i = y * n + x; d = f32(d);
      if (d >= this.distance[i]) return;
      this.distance[i] = d; this.next[i] = to; heap.push(i, d);
    };
    for (const g of goals) for (const [x, y] of g.cells()) { this.distance[y * n + x] = 0; heap.push(y * n + x, 0); }
    while (heap.pop()) {
      const to = heap.topIndex, d = heap.topValue;
      if (d > this.distance[to]) continue;
      const tx = to % n, ty = (to / n) | 0, s = map.occupant[to];
      let enter = terrainCost(map.terrain[to]);
      if (s && !s.def.passable && !goals.includes(s))
        enter = f32(enter + f32(f32(f32(f32(s.hp) / f32(blow(attacker, s) / f32(attacker.interval))) * f32(attacker.speed)) * f32(CROWD)));
      if (ladders?.size && s?.kind === 'wall') {
        const ladder = ladders.get(to);
        for (const [dx, dy] of CARDINALS) {
          const from = (ty + dy) * n + tx + dx;
          // Whoever stands on a wall got there by ladder and can walk along the top.
          relax(tx + dx, ty + dy, to, d + (ladder?.from === from ? Math.min(enter, 7) : map.structure(tx + dx, ty + dy)?.kind === 'wall' ? Math.min(enter, 1.3) : enter));
        }
        continue;
      }
      for (const [dx, dy] of CARDINALS) relax(tx + dx, ty + dy, to, d + enter);
      if (!map.open(tx, ty)) continue;
      for (const [dx, dy] of DIAGONALS) {
        const x = tx + dx, y = ty + dy;
        // No squeezing between two wall corners.
        if (map.open(x, y) && map.open(x, ty) && map.open(tx, y)) relax(x, y, to, d + f32(enter * DIAGONAL));
      }
    }
  }
  step(x, y) {
    const i = this.map.inside(x, y) ? this.next[y * this.map.size + x] : -1;
    return i < 0 ? null : [i % this.map.size, (i / this.map.size) | 0];
  }
  trace(x, y) {
    const route = [[x, y]];
    for (let s; route.length <= this.next.length && (s = this.step(x, y)); [x, y] = s) route.push(s);
    return route;
  }
}

const ATTACKERS = {
  spear: { kind: 'spear', hp: 42, speed: 1.9, damage: 4, interval: 0.8, melee: 6 },
  raider: { kind: 'raider', hp: 34, speed: 2.2, damage: 4, burn: 15, interval: 0.9, melee: 5 },
  bow: { kind: 'bow', hp: 32, speed: 1.9, damage: 2, interval: 1.5, range: 6.5, shot: 7 },
  shield: { kind: 'shield', hp: 120, speed: 1.6, damage: 3, interval: 0.9, melee: 4 },
  ladder: { kind: 'ladder', hp: 55, speed: 1.8, damage: 4, interval: 0.8, melee: 4, setup: 2.2 },
  belfry: { kind: 'belfry', hp: 620, speed: 1, damage: 30, interval: 1.8, setup: 2 },
  catapult: { kind: 'catapult', hp: 170, speed: .85, damage: 60, interval: 2, range: 10.5, stone: 130, reload: 5.2, ammo: 14 },
  ram: { kind: 'ram', hp: 210, speed: 1.05, damage: 110, interval: 1.8 },
  /** A rival lord: he stays by his keraton, and his kingdom falls with him. */
  lord: { kind: 'lord', hp: 1300, speed: 1.5, damage: 26, interval: .85, melee: 16 }
};
/** Player-facing names, in the order a scout would report them. */
const FOE_NAMES = { spear: 'tombak', bow: 'pemanah', shield: 'pembawa tameng', raider: 'pembakar', ram: 'pendobrak', ladder: 'pembawa tangga', catapult: 'pelontar batu', belfry: 'menara kepung', lord: 'raja lawan' };
/** Torches ruin wooden village buildings quickly but do little to a wall. */
const blow = (attacker, s) => s.def.village && attacker.burn || attacker.damage;
const SIDES = ['north', 'east', 'south', 'west'];
const SIDE_NAME = { north: 'utara', east: 'timur', south: 'selatan', west: 'barat' };
const yawOf = (dx, dy) => Math.atan2(dx, dy) * 180 / Math.PI;

/** The waves that test the walls. Feed it time with tick() and draw whatever its lists contain. */
class Siege extends Emitter {
  constructor(map, castle, seed) {
    super();
    this.map = map; this.castle = castle; this.random = new NetRandom(seed);
    this.attackers = []; this.projectiles = []; this.queue = []; this.fields = {}; this.occupied = new Set();
    this.phase = 'peace'; this.wave = 0; this.side = 'south';
    /** A story enemy (SKINS) whose colours the waves wear, or null. */
    this.skin = null;
    this.wait = 150;
    this.dirty = true; this.spawnTimer = 0; this.fieldTimer = 0; this.ids = 0; this.spawned = 0;
    castle.on('layout', () => { this.dirty = true; });
    /** Climbable walls, by the index of the wall cell. */
    this.ladders = new Map();
    castle.on('removed', s => {
      for (const [i, l] of this.ladders) if (l.wall === s) this.dropLadder(i);
      if (s.kind === 'wall') for (const a of this.attackers) if (a.top && a.cx === s.x && a.cy === s.y) a.top = false;
    });
    castle.busy = (x, y) => this.occupied.has(y * map.size + x);
  }
  static spearmen(wave) { return 9 + (wave - 1) * 6; }
  static rams(wave) { return wave >> 1; }
  /** Torch bearers who go for the village instead of the keraton. */
  static raiders(wave) { return RULES.raiders && wave >= 2 ? wave >> 1 : 0; }
  /** Who comes in a wave. Each kind of siege gear appears at its own time, so the player meets them one by one. */
  static force(wave) {
    const from = (first, count) => wave >= first ? count : 0;
    return {
      spear: 8 + (wave - 1) * 3 + Math.floor(Math.max(0, wave - 5) ** 2 / 5), bow: from(3, wave >> 1) + from(3, 1), shield: from(5, (wave - 3) >> 1), raider: Siege.raiders(wave), ram: (wave + 1) / 3 | 0,
      ladder: from(4, (wave - 2) >> 1), catapult: from(6, (wave - 3) / 3 | 0), belfry: from(8, (wave - 5) / 3 | 0)
    };
  }
  static reward(wave) { return scaleCost(cost(70 + wave * 15, 90 + wave * 20, 45 + wave * 12), RULES.reward); }
  /** Attackers still to come or still standing, with those at sea in landing boats (landing: set by the navy). */
  get remaining() { return this.attackers.filter(a => !a.guard).length + this.queue.length + (this.landing || 0); }

  startWave() {
    // A side that land no longer joins to the keraton cannot send anyone; another one does.
    if (this.map.sides && !this.spawnPoints(this.side).length) this.side = this.map.sides.find(s => this.spawnPoints(s).length) || this.side;
    if (this.phase !== 'peace') return;
    this.phase = 'attack'; this.wave++; this.castle.history = [];
    if (RULES.gear) {
      // Spread the specialists evenly through the column, the slow siege towers and the shields in front.
      const force = Siege.force(this.wave), special = ['belfry', 'shield', 'ladder', 'raider', 'ram', 'bow', 'catapult'].flatMap(k => Array(force[k]).fill(k));
      const total = force.spear + special.length;
      for (let i = 0, used = 0; i < total; i++) if (used < special.length && (used + .5) / special.length <= (i + 1) / total) this.queue.push(special[used++]); else this.queue.push('spear');
    }
    let rams = Siege.rams(this.wave), raiders = Siege.raiders(this.wave);
    for (let i = 0; !RULES.gear && i < Siege.spearmen(this.wave); i++) {
      this.queue.push('spear');
      if (i % 3 === 1 && rams > 0) { this.queue.push('ram'); rams--; }
      if (i % 2 === 0 && raiders > 0) { this.queue.push('raider'); raiders--; }
    }
    while (!RULES.gear && rams-- > 0) this.queue.push('ram');
    this.spawnTimer = 0; this.spawned = 0; this.dirty = true;
    this.emit('started', this.wave);
  }
  finishWave() {
    this.phase = 'peace'; this.projectiles = []; this.castle.history = []; this.occupied.clear(); this.ladders.clear();
    this.castle.restore(this.castle.keraton);
    // In a war the spoils of a beaten army are smaller: the rivals' castles hold the real prize.
    const reward = this.war ? scaleCost(Siege.reward(this.wave), .4) : Siege.reward(this.wave);
    this.castle.earn(reward);
    // Never the same side twice in a row, so one strong wall is not enough.
    // A coast has no landing: the sea side never sends anyone.
    let side; do side = SIDES[this.random.int(0, 4)]; while (side === this.side || (this.map.sides && !this.map.sides.includes(side)));
    this.side = side;
    this.wait = 110;
    this.emit('cleared', this.wave, reward);
  }

  field(kind) {
    if (this.dirty) { this.fields = {}; this.dirty = false; this.fieldTimer = 1.5; }
    if (!this.fields[kind]) {
      const village = kind === 'raider' ? this.castle.structures.filter(s => s.def.village) : [];
      this.fields[kind] = new FlowField(this.map, village.length ? village : this.castle.keraton, ATTACKERS[kind], this.ladders);
    }
    return this.fields[kind];
  }
  spawnPoints(side) {
    const n = this.map.size, field = this.field('spear'), points = [];
    for (const fraction of [0.38, 0.5, 0.62]) {
      const along = Math.trunc(f32(n * f32(fraction)));
      for (let o = 0; o < n; o++) {
        const a = along + (o % 2 === 0 ? o / 2 : -(o + 1) / 2);
        const [x, y] = side === 'north' ? [a, n - 1] : side === 'east' ? [n - 1, a] : side === 'south' ? [a, 0] : [0, a];
        if (!this.map.open(x, y) || field.distance[y * n + x] === Infinity || points.some(p => p[0] === x && p[1] === y)) continue;
        points.push([x, y]);
        break;
      }
    }
    return points;
  }
  routes(kind = 'spear') { const field = this.field(kind); return this.spawnPoints(this.side).map(([x, y]) => field.trace(x, y)); }

  tick(dt) {
    const fighting = this.phase === 'attack';
    // In a war of kingdoms the rivals' guards and towers are awake between attacks too.
    if (!fighting && !this.war) return;
    if (fighting) {
      // Walls weaken under attack, which can make another route the better one.
      if ((this.fieldTimer -= dt) <= 0) this.dirty = true;
      this.spawn(dt);
    }
    for (const a of this.attackers) {
      if (!fighting && !a.guard) continue;
      this.advance(a, dt);
      if (this.castle.keraton.dead) { this.phase = 'defeat'; this.emit('defeated'); return; }
    }
    this.occupied.clear();
    for (const a of this.attackers) if (a.hp > 0) {
      this.occupied.add(a.cy * this.map.size + a.cx);
      if (a.next && this.map.open(...a.next)) this.occupied.add(a.next[1] * this.map.size + a.next[0]);
    }
    if (fighting) this.tendLadders(dt);
    this.fire(dt);
    this.fly(dt);
    // A siege tower whose army is gone is abandoned, so it cannot hold up the end of the attack.
    if (fighting && !this.queue.length && this.attackers.every(a => a.docked || a.guard)) for (const a of this.attackers) if (a.docked) a.hp -= a.maxHp * .25 * dt;
    for (let i = this.attackers.length - 1; i >= 0; i--) if (this.attackers[i].hp <= 0) {
      const [a] = this.attackers.splice(i, 1);
      for (const [j, l] of this.ladders) if (l.belfry === a) this.dropLadder(j);
      this.emit('slain', a);
    }
    if (fighting && !this.remaining) this.finishWave();
  }
  spawn(dt) {
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0 || !this.queue.length) return;
    this.spawnTimer += 0.35;
    const points = this.spawnPoints(this.side);
    if (!points.length) return;
    const [cx, cy] = points[this.spawned++ % points.length], def = ATTACKERS[this.queue.shift()];
    const maxHp = def.hp * (1 + (this.wave - 1) * 0.07);
    this.make(def, cx, cy, maxHp);
  }
  make(def, cx, cy, maxHp) {
    const ox = (this.random.next() - .5) * .6, oy = (this.random.next() - .5) * .6;
    const a = { id: this.ids++, def, maxHp, hp: maxHp, cx, cy, ox, oy, x: cx + .5 + ox, y: cy + .5 + oy, yaw: 0, next: null, target: null, timer: 0, pending: 0, top: false, climbing: null, docked: false, setup: 0, ammo: def.ammo || 0, from: def.kind, skin: this.skin };
    this.attackers.push(a);
    return a;
  }
  /** An army marching out of a rival castle: the attack starts at once and lasts until it is beaten. */
  launch(kinds, x, y, owner, strength = 1) {
    if (this.phase === 'defeat') return [];
    if (this.phase !== 'attack') { this.phase = 'attack'; this.wave++; this.castle.history = []; this.dirty = true; this.emit('started', this.wave, owner); }
    const n = this.map.size, cells = [], seen = new Set([y * n + x]), queue = [[x, y]];
    for (let q = 0; q < queue.length && cells.length < kinds.length && q < 900; q++) {
      const [cx, cy] = queue[q];
      if (this.map.open(cx, cy)) cells.push([cx, cy]);
      for (const [dx, dy] of CARDINALS) { const a = cx + dx, b = cy + dy; if (this.map.inside(a, b) && !seen.has(b * n + a) && this.map.walkable(a, b)) { seen.add(b * n + a); queue.push([a, b]); } }
    }
    return kinds.map((kind, i) => { const [cx, cy] = cells[i % Math.max(1, cells.length)] || [x, y], def = ATTACKERS[kind]; const a = this.make(def, cx, cy, def.hp * strength); a.owner = owner; return a; });
  }
  /** A guard of a rival castle: holds its post, meets soldiers who come close, shoots from the wall. */
  patrol(a, dt) {
    if (a.def.range) {
      if (a.def.kind === 'bow') { const prey = this.army?.nearest(a.x, a.y, a.def.range + (a.top ? 3 : 0)); if (prey) { a.foe = prey; a.yaw = yawOf(prey.x - a.x, prey.y - a.y); if ((a.timer -= dt) <= 0) { a.timer = a.def.interval; this.projectiles.push({ hostile: true, x0: a.x, y0: a.y, h0: a.top ? 2.1 : .7, x1: prey.x, y1: prey.y, time: 0, duration: Math.max(.1, distance(a.x, a.y, prey.x, prey.y) / 14), damage: a.def.shot, splash: 0, target: prey }); this.emit('effect', 'arrow', a.x, a.y); } return true; } a.foe = null; }
      return true;
    }
    if (a.top) return true;
    if (this.army?.soldiers.length && this.clash(a, dt)) return true;
    const [hx, hy] = a.home, prey = this.army?.nearest(hx + .5, hy + .5, 7, 0);
    const [tx, ty] = prey ? [Math.floor(prey.x), Math.floor(prey.y)] : [hx, hy];
    if (a.cx === tx && a.cy === ty) return true;
    // One cell at a time, straight toward the goal, around nothing: guards stay on open ground.
    let best = null, limit = distance(a.cx, a.cy, tx, ty);
    for (const [dx, dy] of [...CARDINALS, ...DIAGONALS]) {
      const x = a.cx + dx, y = a.cy + dy, d = distance(x, y, tx, ty);
      if (d < limit && this.map.open(x, y) && (dx === 0 || dy === 0 || (this.map.open(a.cx + dx, a.cy) && this.map.open(a.cx, a.cy + dy)))) { limit = d; best = [x, y]; }
    }
    a.next = best;
    return !best;
  }
  advance(a, dt) {
    if (a.hp <= 0 || a.docked) return;
    if (a.guard) { if (!a.next && this.patrol(a, dt)) return; }
    else {
      if (a.def.kind === 'catapult' && this.bombard(a, dt)) return;
      if (a.def.kind === 'bow' && this.snipe(a, dt)) return;
      if (this.army?.soldiers.length && this.clash(a, dt)) return;
      if (!a.next && !(a.next = this.hunt(a) || this.toSite(a) || this.field(a.def.kind).step(a.cx, a.cy))) return;
    }
    const [nx, ny] = a.next, obstacle = this.map.structure(nx, ny);
    if (obstacle && !obstacle.def.passable) {
      const way = this.passage(a, obstacle, dt);
      if (way === 'busy') return;
      if (!way) return this.strike(a, obstacle, dt);
    }
    a.target = null;
    const tx = nx + .5 + a.ox, ty = ny + .5 + a.oy, dx = tx - a.x, dy = ty - a.y, distance = Math.hypot(dx, dy);
    if (a.guard && obstacle && !obstacle.def.passable) { a.next = null; return; }
    const step = a.def.speed / terrainCost(this.map.at(a.cx, a.cy)) * (a.climbing ? .45 : a.top && !obstacle ? .6 : 1) * dt;
    if (distance > .001) a.yaw = yawOf(dx, dy);
    if (step < distance) { a.x += dx / distance * step; a.y += dy / distance * step; return; }
    a.x = tx; a.y = ty; a.cx = nx; a.cy = ny; a.next = null;
    if (a.climbing) this.emit('climbed', nx, ny);
    a.top = obstacle?.kind === 'wall'; a.climbing = null;
    const trap = this.map.structure(nx, ny);
    if (trap && trap.kind === 'trap') { a.hp -= SPIKE_DAMAGE; this.emit('effect', 'trap', a.x, a.y); this.castle.damage(trap, 1); }
  }
  // ---------------------------------------------------------------- Siege gear
  /** Whether a wall can be crossed instead of broken: true, false, or 'busy' while raising or waiting for a ladder. */
  passage(a, wall, dt) {
    if (wall.kind !== 'wall') return false;
    if (a.top) return true;
    const n = this.map.size, i = wall.y * n + wall.x, from = a.cy * n + a.cx, ladder = this.ladders.get(i);
    if (ladder && a.def.setup && !a.climbing) {
      if (this.sidestep(a, wall)) return 'busy';
      if (a.def.kind === 'belfry') return false;
      a.def = ATTACKERS.spear;
    }
    if (ladder?.from === from) {
      if (a.climbing === ladder) return true;
      a.target = null;
      a.yaw = yawOf(wall.x - a.cx, wall.y - a.cy);
      // One at a time: the rest queue at the foot, under fire.
      if (ladder.busy > 0) return 'busy';
      ladder.busy = ladder.rate; a.climbing = ladder;
      return true;
    }
    if (!a.def.setup || ladder) return false;
    a.target = null;
    a.yaw = yawOf(wall.x - a.cx, wall.y - a.cy);
    if ((a.setup += dt) < a.def.setup) return 'busy';
    const belfry = a.def.kind === 'belfry' ? a : null;
    this.ladders.set(i, { wall, from, x: wall.x, y: wall.y, fx: a.cx, fy: a.cy, rate: belfry ? .45 : .95, busy: 0, push: 0, belfry });
    if (belfry) a.docked = true; else a.def = ATTACKERS.spear;
    a.next = null; this.dirty = true;
    this.emit('effect', 'ladder', wall.x + .5, wall.y + .5);
    return 'busy';
  }
  /** The wall here already has a ladder: finds a free stretch beside it, up to three cells along. */
  sidestep(a, wall) {
    const dx = wall.x - a.cx, dy = wall.y - a.cy;
    for (const way of a.id % 2 ? [1, -1] : [-1, 1]) for (let o = 1; o <= 3; o++) {
      const x = a.cx + dy * way * o, y = a.cy + dx * way * o;
      if (!this.map.open(x, y)) break;
      const s = this.map.structure(x + dx, y + dy);
      if (s?.kind !== 'wall' || this.ladders.has(s.y * this.map.size + s.x) || this.attackers.some(b => b !== a && b.hp > 0 && b.site?.wall === s)) continue;
      a.site = { x, y, wall: s }; a.next = null; a.setup = 0;
      return true;
    }
    return false;
  }
  toSite(a) {
    const { site } = a;
    if (!site) return null;
    const x = Math.sign(site.x - a.cx), y = Math.sign(site.y - a.cy);
    if (!a.def.setup || site.wall.dead || this.map.structure(site.wall.x, site.wall.y) !== site.wall || (x && y) || ((x || y) && !this.map.open(a.cx + x, a.cy + y))) { a.site = null; return null; }
    return x || y ? [a.cx + x, a.cy + y] : [site.wall.x, site.wall.y];
  }
  dropLadder(i) {
    const ladder = this.ladders.get(i);
    this.ladders.delete(i); this.dirty = true;
    if (ladder.belfry) { ladder.belfry.docked = false; ladder.belfry.setup = 0; ladder.belfry.next = null; }
    // Anyone halfway up falls back down.
    for (const a of this.attackers) if (a.climbing === ladder) { a.climbing = null; a.next = null; a.hp -= 25; a.x = a.cx + .5 + a.ox; a.y = a.cy + .5 + a.oy; }
  }
  /** Soldiers on the wall push ladders away when nobody is fighting them. */
  tendLadders(dt) {
    for (const [i, l] of this.ladders) {
      l.busy -= dt;
      if (l.belfry) continue;
      const guard = this.army?.soldiers.some(s => s.l && distance(s.x, s.y, l.x + .5, l.y + .5) < 1.4);
      const held = guard && this.attackers.some(a => a.top && distance(a.x, a.y, l.x + .5, l.y + .5) < 1.6);
      l.push = guard && !held ? l.push + dt : 0;
      if (l.push > 2.4) { this.dropLadder(i); this.emit('effect', 'pushed', l.x + .5, l.y + .5); }
    }
  }
  /** Stands off and throws stones at the nearest fortification, towers by preference. */
  bombard(a, dt) {
    if (!a.aim || a.aim.dead || !this.castle.structures.includes(a.aim)) {
      let limit = Infinity; a.aim = null;
      for (const s of this.castle.structures) {
        if (!s.def.joins) continue;
        const d = distance(a.x, a.y, s.cx, s.cy);
        if (d <= a.def.range && d - (s.def.weapon ? 3 : 0) < limit) { limit = d - (s.def.weapon ? 3 : 0); a.aim = s; }
      }
    }
    if (!a.aim) return false;
    a.target = null;
    a.yaw = yawOf(a.aim.cx - a.x, a.aim.cy - a.y);
    if ((a.timer -= dt) > 0) return true;
    a.timer = a.def.reload;
    const x1 = a.aim.cx + (this.random.next() - .5) * 1.1, y1 = a.aim.cy + (this.random.next() - .5) * 1.1;
    this.projectiles.push({ hostile: true, stone: true, x0: a.x, y0: a.y, h0: 1.3, x1, y1, time: 0, duration: distance(a.x, a.y, x1, y1) / 8, damage: a.def.stone, splash: 1.3, target: null });
    this.emit('effect', 'throw', a.x, a.y);
    if (--a.ammo <= 0) { a.def = ATTACKERS.spear; a.hp = Math.min(a.hp, a.def.hp * 2); a.next = null; }
    return true;
  }
  /** Enemy archers stop for any soldier in range, on the ground or on the wall. */
  snipe(a, dt) {
    const prey = this.army?.nearest(a.x, a.y, a.def.range);
    a.foe = prey || null;
    if (!prey) return false;
    a.target = null;
    a.yaw = yawOf(prey.x - a.x, prey.y - a.y);
    if ((a.timer -= dt) > 0) return true;
    a.timer = a.def.interval;
    this.projectiles.push({ hostile: true, x0: a.x, y0: a.y, h0: .7, x1: prey.x, y1: prey.y, time: 0, duration: Math.max(.1, distance(a.x, a.y, prey.x, prey.y) / 14), damage: a.def.shot, splash: 0, target: prey });
    this.emit('effect', 'arrow', a.x, a.y);
    return true;
  }
  /** A large shield nearby stops most arrows. Explosions and blades are not impressed. */
  covered(a) { return RULES.gear && this.attackers.some(b => b.def.kind === 'shield' && b.hp > 0 && distance(a.x, a.y, b.x, b.y) < 1.8); }
  landHostile(p) {
    if (!p.splash) { if (p.target.hp > 0) this.army.hurt(p.target, p.damage * (p.target.l ? .4 : 1), true); return; }
    this.emit('effect', 'impact', p.x1, p.y1);
    const hit = new Set();
    for (const [dx, dy] of [[0, 0], [.7, 0], [-.7, 0], [0, .7], [0, -.7]]) { const s = this.map.structure(Math.floor(p.x1 + dx), Math.floor(p.y1 + dy)); if (s && !s.def.passable) hit.add(s); }
    let share = 1;
    for (const s of hit) { this.castle.damage(s, p.damage * share); share = .35; }
    for (const s of [...this.army?.soldiers || []]) if (distance(s.x, s.y, p.x1, p.y1) < p.splash) this.army.hurt(s, s.l ? 26 : 34);
  }

  /** Attackers stop to fight any soldier within arm's reach. */
  clash(a, dt) {
    const foe = a.def.melee ? this.army.nearest(a.x, a.y, 1.15, a.top ? 1 : 0) : null;
    a.foe = foe;
    if (!foe) return false;
    a.target = null;
    a.yaw = yawOf(foe.x - a.x, foe.y - a.y);
    if ((a.timer -= dt) <= 0) { a.timer = a.def.interval; this.army.hurt(foe, a.def.melee); }
    return true;
  }
  /** Spearmen turn on soldiers close by, so archers in the open are not safe. */
  hunt(a) {
    if (a.def.kind !== 'spear' || a.top || !this.army?.soldiers.length) return null;
    const prey = this.army.nearest(a.x, a.y, 4.5, 0);
    if (!prey) return null;
    this.trail ||= new Footpaths(this.map, false);
    const path = this.trail.find(a.cx, a.cy, (x, y) => distance(x + .5, y + .5, prey.x, prey.y) <= 1, 8);
    return path && path.length > 1 ? path[1] : null;
  }
  strike(a, obstacle, dt) {
    const [nx, ny] = a.next, reach = a.def.kind === 'ram' ? 0 : .22;
    // Close in on the wall face first, so nobody swings at thin air.
    const gx = a.cx + .5 + (nx - a.cx) * reach + (nx === a.cx ? a.ox : 0), gy = a.cy + .5 + (ny - a.cy) * reach + (ny === a.cy ? a.oy : 0);
    const dx = gx - a.x, dy = gy - a.y, distance = Math.hypot(dx, dy), step = a.def.speed * dt;
    a.yaw = yawOf(nx - a.cx, ny - a.cy);
    if (distance > step) { a.x += dx / distance * step; a.y += dy / distance * step; a.target = null; return; }
    a.target = obstacle;
    a.timer -= dt;
    if (a.timer > 0) return;
    a.timer += a.def.interval;
    this.emit('effect', a.def.kind === 'raider' && obstacle.def.village ? 'burn' : 'hit', nx + .5, ny + .5);
    this.castle.damage(obstacle, blow(a.def, obstacle));
    // Sharpened stakes wound whoever hacks at them.
    if (obstacle.def.thorns && a.def.kind !== 'ram' && a.def.kind !== 'belfry') a.hp -= obstacle.def.thorns;
    if (obstacle.dead) { a.target = null; a.next = null; }
    // Reconsider between blows: someone else may have opened a better way in.
    else if (obstacle !== this.castle.keraton) a.next = null;
  }
  fire(dt) {
    for (const s of this.castle.structures) {
      const w = s.def.weapon;
      // A tower without its watchman stays silent.
      if (!w || (RULES.crew && !s.crew && !this.castle.unlimited)) continue;
      s.cooldown -= dt;
      if (s.cooldown > 0) continue;
      let best = null, limit = w.range * w.range;
      for (const a of this.attackers) {
        if (a.hp <= 0 || a.pending >= a.hp) continue;
        const d = (a.x - s.cx) ** 2 + (a.y - s.cy) ** 2;
        if (d <= limit) { limit = d; best = a; }
      }
      if (!best) { s.cooldown = 0; continue; }
      s.cooldown = w.cooldown;
      s.aim = yawOf(best.x - s.cx, best.y - s.cy);
      best.pending += w.damage;
      this.projectiles.push({ x0: s.cx, y0: s.cy, h0: w.height, x1: best.x, y1: best.y, time: 0, duration: Math.max(.1, Math.sqrt(limit) / w.speed), damage: w.damage, splash: w.splash, target: best });
      this.emit('effect', w.splash ? 'cannon' : 'arrow', s.cx, s.cy);
    }
  }
  fly(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.time += dt;
      // Arrows follow their target; cannon balls land where they were aimed.
      if (!p.splash && p.target.hp > 0) { p.x1 = p.target.x; p.y1 = p.target.y; }
      if (p.time < p.duration) continue;
      this.projectiles.splice(i, 1);
      if (p.hostile) { this.landHostile(p); continue; }
      p.target.pending -= p.damage;
      if (!p.splash) { p.target.hp -= p.damage * (this.covered(p.target) ? .4 : 1); continue; }
      this.emit('effect', 'impact', p.x1, p.y1);
      for (const a of this.attackers) if ((a.x - p.x1) ** 2 + (a.y - p.y1) ** 2 <= p.splash * p.splash) a.hp -= p.damage;
    }
  }
}
