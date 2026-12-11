// ---------- Nature: wild animals, the two seasons of Java, rain showers, forests that spread. No DOM, no three.js.
/** Days in each season: the dry kemarau comes first, then the wet season. */
const SEASON_DAYS = 12;
/** Wild animals. meat: what a hunter brings home. */
const ANIMALS = {
  rusa: { name: 'Rusa', speed: 1.3, run: 3.6, shy: 5, meat: 6, herd: 3 },
  banteng: { name: 'Banteng', speed: .9, run: 2.6, shy: 4, meat: 11, herd: 2 },
  kera: { name: 'Kera', speed: 1.5, run: 3.2, shy: 3.5, meat: 0, herd: 4 }
};

class Nature extends Emitter {
  constructor(session) {
    super();
    Object.assign(this, { session, map: session.map, random: new NetRandom(session.seed * 7 + 11) });
    this.animals = []; this.ids = 0; this.time = 0; this.rain = 0; this.rainTo = 0; this.shower = 0; this.lastSeason = null; this.look = 0;
    const n = this.map.size;
    // On the classic map the animals stay away: it is small, and the duel rules are fixed.
    this.wild = !!this.map.kind;
    this.want = this.wild ? { rusa: Math.round(Math.min(36, n * n / 700)), banteng: Math.round(Math.min(14, n * n / 2600)), kera: Math.round(Math.min(16, n * n / 1500)) } : { rusa: 0, banteng: 0, kera: 0 };
    for (const kind of Object.keys(this.want)) for (let i = 0; i < this.want[kind]; i++) this.spawn(kind);
  }
  get day() { return this.session.village.day; }
  get season() { return Math.floor(this.day / SEASON_DAYS) % 2 ? 'hujan' : 'kemarau'; }
  get wet() { return this.season === 'hujan'; }
  /** Days left in this season. */
  get left() { return SEASON_DAYS - this.day % SEASON_DAYS; }

  /** A place in the wild: forest for deer and monkeys, open grass for banteng; far from the keraton. */
  habitat(kind, near = null) {
    const n = this.map.size, mid = n / 2;
    for (let i = 0; i < 60; i++) {
      const x = near ? Math.floor(near[0] + this.random.int(-6, 7)) : this.random.int(2, n - 2), y = near ? Math.floor(near[1] + this.random.int(-6, 7)) : this.random.int(2, n - 2);
      if (!this.map.inside(x, y) || !this.map.open(x, y) || Math.hypot(x - mid, y - mid) < 18) continue;
      const tree = !!this.map.tree(x, y), t = this.map.at(x, y);
      if (kind === 'banteng' ? (t === GRASS || t === DRY) && !tree : tree || i > 40) return [x, y];
    }
    return null;
  }
  spawn(kind, at = null) {
    const spot = this.habitat(kind, at);
    if (!spot) return null;
    const a = { id: this.ids++, kind, def: ANIMALS[kind], x: spot[0] + .5, y: spot[1] + .5, yaw: this.random.next() * 360, to: null, rest: this.random.next() * 4, fear: 0, dead: false, hunted: null, home: spot };
    this.animals.push(a);
    return a;
  }
  /** The nearest animal worth hunting, not already chased by another hunter. */
  prey(x, y, reach) {
    let best = null, d0 = reach;
    for (const a of this.animals) {
      if (a.dead || !a.def.meat || (a.hunted !== null && this.time - a.hunted < 25)) continue;
      const d = Math.hypot(a.x - x, a.y - y);
      if (d < d0) { d0 = d; best = a; }
    }
    return best;
  }
  kill(a) {
    if (a.dead) return false;
    a.dead = true;
    this.animals.splice(this.animals.indexOf(a), 1);
    this.emit('hunted', a);
    return true;
  }

  /** Each animal grazes, wanders a little, and runs from people and soldiers. */
  move(dt) {
    const people = this.session.village.people, soldiers = this.session.army.soldiers, foes = this.session.siege.attackers;
    if ((this.look -= dt) <= 0) {
      this.look = .5;
      for (const a of this.animals) {
        let near = null, d0 = a.def.shy;
        for (const list of [people, soldiers, foes]) for (const p of list) {
          if (p.hidden) continue;
          const d = Math.hypot(p.x - a.x, p.y - a.y);
          if (d < d0) { d0 = d; near = p; }
        }
        if (near) {
          // Away from whoever came close, a few cells at a run.
          const dx = a.x - near.x, dy = a.y - near.y, l = Math.hypot(dx, dy) || 1;
          a.to = [a.x + dx / l * 6, a.y + dy / l * 6]; a.fear = 2.5;
        }
      }
    }
    for (const a of this.animals) {
      a.fear = Math.max(0, a.fear - dt);
      if (!a.to) {
        if ((a.rest -= dt) > 0) continue;
        a.rest = 2 + this.random.next() * 6;
        const r = a.kind === 'banteng' ? 5 : 4;
        a.to = [a.home[0] + .5 + (this.random.next() - .5) * r * 2, a.home[1] + .5 + (this.random.next() - .5) * r * 2];
      }
      const dx = a.to[0] - a.x, dy = a.to[1] - a.y, d = Math.hypot(dx, dy), step = (a.fear ? a.def.run : a.def.speed) * dt;
      if (d < .2) { a.to = null; continue; }
      const nx = a.x + dx / d * Math.min(step, d), ny = a.y + dy / d * Math.min(step, d);
      if (!this.map.open(Math.floor(nx), Math.floor(ny))) { a.to = null; a.rest = .5; continue; }
      a.yaw = yawOf(dx, dy); a.x = nx; a.y = ny;
      // A scared herd settles where it ended up.
      if (a.fear) a.home = [Math.floor(a.x), Math.floor(a.y)];
    }
  }

  /** Rain comes in showers, often in the wet season and seldom in the dry one. */
  weather(dt) {
    if ((this.shower -= dt) <= 0) {
      const chance = this.wet ? .55 : .08;
      this.rainTo = this.random.next() < chance ? .45 + this.random.next() * .55 : 0;
      this.shower = 6 + this.random.next() * 14;
    }
    this.rain += (this.rainTo - this.rain) * Math.min(1, dt * .5);
  }

  dawn() {
    const season = this.season;
    if (this.lastSeason && season !== this.lastSeason) this.emit('season', season);
    this.lastSeason = season;
    if (!this.wild) return;
    // Hunted animals come back from the edges of the forest, a few each day.
    for (const kind of Object.keys(this.want)) {
      const have = this.animals.filter(a => a.kind === kind).length;
      if (have < this.want[kind] && this.random.next() < .6) {
        const kin = this.animals.find(a => a.kind === kind);
        this.spawn(kind, kin && this.random.next() < .6 ? kin.home : null);
      }
    }
    // Fish come back to the waters, faster in the rains.
    for (const s of this.session.castle.structures) if (s.kind === 'fishery' && s.stock !== undefined) s.stock = Math.min(1, s.stock + (this.wet ? .09 : .05));
    this.spread();
  }
  /** Forests creep onto open grass next to them, more in the rains; never into fields, buildings or the keraton's ground. */
  spread() {
    const { map } = this, n = map.size, mid = n / 2, tries = Math.round(n * n / (this.wet ? 260 : 700));
    let grew = false;
    for (let k = 0; k < tries; k++) {
      const x = this.random.int(1, n - 1), y = this.random.int(1, n - 1), i = y * n + x, t = map.at(x, y);
      if (map.trees[i] || map.occupant[i] || (t !== GRASS && t !== DRY) || Math.hypot(x - mid, y - mid) < 19) continue;
      let kin = 0, kind = 0;
      for (const [dx, dy] of CARDINALS) { const j = (y + dy) * n + x + dx; if (map.trees[j]) { kin++; kind = map.trees[j]; } }
      if (kin < 2 || CARDINALS.some(([dx, dy]) => map.occupant[(y + dy) * n + x + dx])) continue;
      map.trees[i] = map.flora ? (map.flora[i] || kind) : kind;
      grew = true;
    }
    if (grew) this.session.castle.emit('tree');
  }
  tick(dt) {
    this.time += dt;
    this.weather(dt);
    if (this.wild) this.move(dt);
  }
  save() { return { rain: +this.rain.toFixed(2), animals: this.animals.map(a => [Object.keys(ANIMALS).indexOf(a.kind), Math.floor(a.x), Math.floor(a.y)]) }; }
  load(d) {
    if (!d) return;
    this.rain = this.rainTo = Number(d.rain) || 0;
    if (Array.isArray(d.animals)) {
      this.animals = [];
      for (const [k, x, y] of d.animals) {
        const kind = Object.keys(ANIMALS)[k];
        if (!kind || !this.map.inside(x, y)) continue;
        this.animals.push({ id: this.ids++, kind, def: ANIMALS[kind], x: x + .5, y: y + .5, yaw: 0, to: null, rest: 1, fear: 0, dead: false, hunted: null, home: [x, y] });
      }
    }
    this.lastSeason = this.season;
  }
}
