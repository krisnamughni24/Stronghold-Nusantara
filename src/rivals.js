// ---------- Rival kingdoms, for the war mode.
/**
 * Lords from the wars and rebellions of Majapahit's time, 1292 to 1406. They did not live at the
 * same time; the game lets them meet. Only Daha's colours are historical (pare anom, green and
 * yellow, against Majapahit's red and white); the others are chosen to tell the banners apart.
 */
const LORDS = {
  daha: {
    name: 'Jayakatwang', title: 'Raja', realm: 'Daha', colors: ['#2f7d3a', '#e2b93b'], year: '1292',
    text: 'Penguasa Gelang-gelang yang merebut Kadiri. Pasukannya besar dan seimbang, berbekal pendobrak dan tangga.',
    style: { wait: 18, every: 12, army: 1.2, income: 1.1, gear: ['ram', 'ladder', 'shield'], guard: 'shield', extra: ['bastion'] }
  },
  tuban: {
    name: 'Ranggalawe', title: 'Adipati', realm: 'Tuban', colors: ['#c8562a', '#2b2b2b'], year: '1295',
    text: 'Adipati Tuban yang berangasan. Menyerang cepat dan sering, membawa pembakar untuk kampung Anda.',
    style: { wait: 12, every: 9, army: .8, income: .9, gear: ['raider', 'ram'], guard: 'spear', extra: [] }
  },
  lamajang: {
    name: 'Nambi', title: 'Patih', realm: 'Lamajang', colors: ['#2a5fa8', '#e8e2cf'], year: '1316',
    text: 'Mantan patih yang membentengi Lamajang. Rajin membangun menara, lalu datang dengan pelontar batu.',
    style: { wait: 22, every: 13, army: 1, income: 1, gear: ['catapult', 'shield', 'ladder'], guard: 'spear', extra: ['bastion', 'tower'] }
  },
  wirabhumi: {
    name: 'Wirabhumi', title: 'Bhre', realm: 'Blambangan', colors: ['#6b3a8c', '#d8c08a'], year: '1404',
    text: 'Penguasa istana timur dalam Perang Paregreg. Lambat bergerak, tetapi datang dengan menara kepung.',
    style: { wait: 28, every: 12, army: 1.45, income: 1.2, gear: ['belfry', 'ladder', 'catapult'], guard: 'shield', extra: ['bastion'] }
  }
};
// Kingdoms that only appear in the story.
Object.assign(LORDS, {
  sadeng: {
    name: 'Sadeng', title: 'Penguasa', realm: 'Sadeng', colors: ['#8a6d1f', '#f0e2b6'], year: '1331', story: true,
    text: 'Daerah di pesisir selatan ujung timur Jawa yang memberontak pada 1331. Pasukannya kecil tetapi cepat.',
    style: { wait: 14, every: 10, army: .8, income: .9, gear: ['raider', 'ladder'], guard: 'spear', extra: [] }
  },
  keta: {
    name: 'Keta', title: 'Penguasa', realm: 'Keta', colors: ['#1f6f6a', '#f2d7a1'], year: '1331', story: true,
    text: 'Daerah di pesisir utara yang memberontak bersama Sadeng. Membangun menara dan datang dengan perisai.',
    style: { wait: 20, every: 12, army: .9, income: 1, gear: ['shield', 'ladder'], guard: 'shield', extra: ['tower'] }
  },
  bedahulu: {
    name: 'Astasura', title: 'Sri', realm: 'Bedahulu', colors: ['#202020', '#efe9dc'], year: '1343', story: true,
    text: 'Raja terakhir Bedahulu di Bali. Pasukannya gigih bertahan dan datang dengan pendobrak.',
    style: { wait: 20, every: 12, army: 1.1, income: 1.05, gear: ['ram', 'shield', 'ladder'], guard: 'shield', extra: ['bastion'] }
  }
});
const LORD_IDS = Object.keys(LORDS);
/** The kingdoms offered in Perang Kerajaan; the others belong to the story. */
const PICKABLE = LORD_IDS.filter(id => !LORDS[id].story);
const DIFFICULTY = { mudah: .7, sedang: 1, sulit: 1.35 };
/** What a rival pays in kepeng for each man or engine it sends. */
const PRICE = { spear: 8, bow: 10, shield: 14, raider: 9, ladder: 10, ram: 40, catapult: 60, belfry: 90 };

/**
 * A rival's castle, with its gate facing +y; turned toward the player when it is built.
 * Each entry: [kind, x, y] for a building's corner, or [kind, 'ring'] for the whole curtain wall.
 * The first OPENING entries stand when the war begins.
 */
const RING = 7;
const BLUEPRINT = [
  ['house', -5, -5], ['house', -2, -5], ['house', 1, -5], ['house', 4, -5], ['store', -5, -1],
  ['farm', -6, -11], ['farm', 4, -11], ['orchard', -1, -12],
  ['palisade', 'ring'], ['gate', -1, RING],
  ['barracks', 3, -1], ['inn', -5, 3], ['house', -10, -4], ['house', 9, -4],
  ['tower', -7, -7], ['tower', 6, -7], ['tower', -7, 6], ['tower', 6, 6],
  ['wall', 'ring'], ['candi', 3, 3],
  ['bastion', -5, 6], ['bastion', 4, 6], ['market', -1, -16]
];
const OPENING = 10;
/** Posts for the guards: in front of the gate, and on the wall (or behind it while there is none). */
const MELEE_POSTS = [[0, 9], [-2, 9], [2, 9], [-1, 10], [1, 10], [-3, 10], [3, 10], [0, 11]];
const BOW_POSTS = [[-3, RING, -3, RING - 1], [3, RING, 3, RING - 1], [-RING, -2, 1 - RING, -2], [RING, -2, RING - 1, -2], [-RING, 2, 1 - RING, 2], [RING, 2, RING - 1, 2]];
const MUSTER = [0, 13];

class Rival extends Emitter {
  constructor(session, id, home, difficulty = 'sedang', fresh = true) {
    super();
    const lord = LORDS[id], { map } = session, [hx, hy] = home, mid = map.size / 2;
    Object.assign(this, { session, id, lord, home, map, siege: session.siege, power: DIFFICULTY[difficulty] || 1 });
    this.castle = new Castle(map, cost(260, 120, 120));
    this.castle.lord = id;
    this.castle.found(hx - 2, hy - 2);
    const dx = mid - hx, dy = mid - hy;
    this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north');
    this.clock = 0; this.day = 0; this.step = 0; this.attacks = 0; this.fallen = false; this.warned = false; this.buildTimer = 1; this.lordAlive = true; this.falling = false;
    // The lord himself: when he dies, his kingdom falls, as in the old castle games.
    session.siege.on('slain', a => { if (a.owner === this && a.post === 'lord') { this.lordAlive = false; this.falling = true; } });
    /** A story chapter may hurry a rival (below 1) or hold it back. */
    this.pace = session.war?.pace || 1;
    this.next = lord.style.wait * DAY * this.pace / Math.sqrt(this.power);
    this.folk = []; this.paths = new Footpaths(map, true, this.castle); this.random = new NetRandom(session.seed * 31 + LORD_IDS.indexOf(id));
    /** How the lord feels about Wilwatikta, 0 to 100; at 70 he will become an ally. */
    this.relation = { mudah: 30, sedang: 20, sulit: 10 }[difficulty] ?? 20; this.allied = false;
    session.siege.on('slain', a => { if (a.owner === this && a.guard) this.offend(5); });
    this.castle.on('removed', (s, destroyed) => {
      if (destroyed) this.offend(15);
      if (s === this.castle.keraton && destroyed) { this.fall(); return; }
      // Guards on a wall that falls land on the ground.
      if (s.def.top) for (const a of this.siege.attackers) if (a.owner === this && a.top && s.cells().some(([x, y]) => x === a.cx && y === a.cy)) a.top = false;
    });
    if (fresh) this.open();
  }
  /** The castle as it stands when the war begins, and its first guards. */
  open() {
    this.castle.unlimited = true;
    while (this.step < OPENING) this.build();
    this.castle.unlimited = false;
    this.garrison(true);
  }
  get name() { return `${this.lord.title} ${this.lord.name}`; }

  /** Turns an offset from the canonical layout (gate toward +y) toward the player. */
  turn(dx, dy) {
    const [hx, hy] = this.home;
    const [x, y] = this.facing === 'south' ? [dx, dy] : this.facing === 'north' ? [-dx, -dy] : this.facing === 'east' ? [dy, -dx] : [-dy, dx];
    return [hx + x, hy + y];
  }
  /** A footprint's corner in the canonical layout, turned: the new corner and whether width and depth swap. */
  place(kind, ox, oy) {
    const def = DEFS[kind], [ax, ay] = this.turn(ox, oy), [bx, by] = this.turn(ox + def.w - 1, oy + def.d - 1);
    return { x: Math.min(ax, bx), y: Math.min(ay, by), rot: this.facing === 'east' || this.facing === 'west' };
  }
  ring() { const [hx, hy] = this.home; return rectOutline(hx - RING, hy - RING, hx + RING, hy + RING); }
  count(kind) { return this.castle.structures.filter(s => s.kind === kind).length; }

  /** Puts up the next piece of the blueprint it can afford; starts over when done, which rebuilds losses. */
  build() {
    const entry = BLUEPRINT[this.step];
    if (!entry) { this.step = 0; return; }
    const [kind, ox, oy] = entry;
    if (DEFS[kind].weapon && kind === 'bastion' && !this.lord.style.extra.includes('bastion') && this.power < 1.2) { this.step++; return; }
    let plan;
    if (ox === 'ring') plan = this.castle.planLine(kind, this.ring());
    else { const { x, y, rot } = this.place(kind, ox, oy); plan = this.castle.plan(DEFS[kind], rot, [[x, y]]); }
    if (plan.count) { if (this.castle.commit(plan)) this.step++; return; }
    // Nothing left to do here, or it cannot be built: on to the next piece. Short of money: wait.
    if (!plan.missing) this.step++;
  }

  /** Kepeng, wood and bricks from the rival's lands, each day. Burned farms and houses earn nothing. */
  daily() {
    const s = this.lord.style, k = s.income * this.power;
    const gold = 6 + 2 * this.count('house') + 2 * (this.count('farm') + this.count('orchard')) + this.count('store') + 4 * this.count('market');
    this.castle.stock = addCost(this.castle.stock, cost(Math.round(26 * k), Math.round(22 * k), Math.round(gold * k)));
    // Repairs, unless the player's soldiers are at the walls.
    const [hx, hy] = this.home, besieged = this.session.army.soldiers.some(q => distance(q.x, q.y, hx, hy) < RING + 7);
    if (!besieged) for (const b of this.castle.structures) if (b.hp < b.def.hp) { b.hp = Math.min(b.def.hp, b.hp + b.def.hp * .12); this.castle.emit('damaged', b); }
    this.garrison(false);
    this.castle.stock.gold = Math.min(this.castle.stock.gold, 2500);
  }

  /** Keeps the guards at their posts, paying for new ones. */
  garrison(free) {
    const { siege } = this, mine = siege.attackers.filter(a => a.owner === this && a.guard);
    const want = Math.round(Math.min(8, 3 + (this.attacks >> 1)) * Math.min(1.2, this.power)), bows = Math.round(Math.min(6, 2 + (this.attacks >> 1)) * Math.min(1.2, this.power));
    const hire = (kind, x, y, top, post) => {
      if (!free) { if (this.castle.stock.gold < PRICE[kind]) return null; this.castle.stock.gold -= PRICE[kind]; }
      const def = ATTACKERS[kind], a = siege.make(def, x, y, def.hp * 1.6);
      Object.assign(a, { guard: true, home: [x, y], owner: this, top, post, ox: 0, oy: 0, x: x + .5, y: y + .5 });
      return a;
    };
    if (this.lordAlive && !mine.some(a => a.post === 'lord')) {
      const [x, y] = this.turn(0, 4);
      if (this.map.open(x, y)) { const def = ATTACKERS.lord, a = siege.make(def, x, y, def.hp * Math.min(1.3, this.power)); Object.assign(a, { guard: true, home: [x, y], owner: this, top: false, post: 'lord', ox: 0, oy: 0, x: x + .5, y: y + .5 }); }
    }
    MELEE_POSTS.slice(0, want).forEach(([dx, dy], i) => {
      if (mine.some(a => a.post === 'm' + i)) return;
      const [x, y] = this.turn(dx, dy);
      if (this.map.open(x, y)) hire(this.lord.style.guard, x, y, false, 'm' + i);
    });
    BOW_POSTS.slice(0, bows).forEach(([wx, wy, gx, gy], i) => {
      const [x, y] = this.turn(wx, wy), wall = this.map.structure(x, y), onWall = wall?.owner === this.castle && wall.def.top;
      const guard = mine.find(a => a.post === 'b' + i);
      // Up onto the wall once it is built.
      if (guard) { if (onWall && !guard.top) Object.assign(guard, { cx: x, cy: y, x: x + .5, y: y + .5, top: true, home: [x, y], next: null }); return; }
      if (onWall) hire('bow', x, y, true, 'b' + i);
      else { const [ix, iy] = this.turn(gx, gy); if (this.map.open(ix, iy)) hire('bow', ix, iy, false, 'b' + i); }
    });
  }

  /** Sends an army against the player, as large as the treasury allows. */
  march() {
    const s = this.lord.style, level = this.attacks + 1 + (this.power > 1.2 ? 1 : 0), force = Siege.force(level), size = s.army * this.power * this.session.share;
    const kinds = [], add = (kind, n) => { for (let i = 0; i < Math.round(n); i++) kinds.push(kind); };
    add('spear', Math.max(4, force.spear * size));
    add('bow', (force.bow + 1) * size);
    s.gear.forEach((kind, i) => add(kind, Math.max(force[kind] || 0, !i && level >= 2 ? 1 : 0) * Math.min(1.2, size)));
    let total = kinds.reduce((sum, k) => sum + PRICE[k], 0);
    // A full treasury buys more men: a rival whose lands are left alone grows dangerous.
    for (let extra = 0, cap = kinds.length * Math.min(.6, .2 * this.attacks); this.castle.stock.gold - total > 220 && extra < cap; extra++) { const k = extra % 3 === 2 ? 'bow' : 'spear'; kinds.push(k); total += PRICE[k]; }
    while (total > this.castle.stock.gold && kinds.length > 4) total -= PRICE[kinds.pop()];
    if (total > this.castle.stock.gold) { this.next = this.clock + DAY; return; }
    this.castle.stock.gold -= total;
    this.attacks++; this.warned = false;
    this.next = this.clock + s.every * DAY * this.pace * (.85 + this.random.next() * .3) / Math.sqrt(this.power) * (this.relation >= 50 ? 1.4 : 1);
    const [mx, my] = this.turn(...MUSTER);
    this.siege.launch(kinds, mx, my, this, 1 + this.attacks * .05);
    this.emit('march', kinds);
  }

  /** Towers and bastions shoot at the player's soldiers who come within range. */
  shoot(dt) {
    const { army } = this.session;
    if (!army.soldiers.length) return;
    for (const s of this.castle.structures) {
      const w = s.def.weapon;
      if (!w || (s.cooldown = (s.cooldown || 0) - dt) > 0) continue;
      const prey = army.nearest(s.cx, s.cy, w.range);
      if (!prey) { s.cooldown = 0; continue; }
      s.cooldown = w.cooldown; s.aim = yawOf(prey.x - s.cx, prey.y - s.cy);
      this.siege.projectiles.push({ hostile: true, x0: s.cx, y0: s.cy, h0: w.height, x1: prey.x, y1: prey.y, time: 0, duration: Math.max(.1, distance(s.cx, s.cy, prey.x, prey.y) / w.speed), damage: w.damage * (w.splash ? 1.2 : 1), splash: 0, target: prey });
      this.siege.emit('effect', w.splash ? 'cannon' : 'arrow', s.cx, s.cy);
    }
  }

  /** People of the rival kingdom, walking between its buildings. Only for show; indoors during a fight. */
  walk(dt) {
    const homes = this.castle.structures.filter(s => s.def.village), want = Math.min(12, this.count('house') * 2);
    while (this.folk.length < want && homes.length) { const h = homes[this.folk.length % homes.length]; this.folk.push({ id: 'r' + this.id + this.folk.length, x: h.cx, y: h.cy, yaw: 0, path: null, rest: this.random.next() * 4, hidden: false, carry: null }); }
    if (this.folk.length > want) this.folk.length = want;
    const [hx, hy] = this.home, alarm = this.siege.phase === 'attack' && this.siege.attackers.some(a => !a.guard && a.owner === this) || this.session.army.soldiers.some(q => distance(q.x, q.y, hx, hy) < RING + 9);
    for (const p of this.folk) {
      p.hidden = alarm;
      if (alarm) { p.path = null; continue; }
      if (p.path?.length) {
        const [nx, ny] = p.path[0], tx = nx + .5, ty = ny + .5, d = Math.hypot(tx - p.x, ty - p.y), step = 1.15 * dt;
        if (d > .001) p.yaw = yawOf(tx - p.x, ty - p.y);
        if (step >= d) { p.x = tx; p.y = ty; p.path.shift(); } else { p.x += (tx - p.x) / d * step; p.y += (ty - p.y) / d * step; }
        continue;
      }
      if ((p.rest -= dt) > 0 || !homes.length) continue;
      p.rest = 2 + this.random.next() * 5;
      const goal = homes[this.random.int(0, homes.length)], cells = new Set(goal.cells().map(([x, y]) => x + ',' + y));
      p.path = this.paths.find(Math.floor(p.x), Math.floor(p.y), (x, y) => CARDINALS.some(([dx, dy]) => cells.has((x + dx) + ',' + (y + dy))), 60);
      p.carry = goal.kind === 'farm' ? (this.random.next() < .5 ? 'rice' : null) : goal.kind === 'orchard' ? 'fruit' : null;
    }
  }

  tick(dt) {
    if (this.fallen) return;
    if (this.falling) { this.fall(); return; }
    this.clock += dt;
    const day = Math.floor(this.clock / DAY);
    if (day > this.day) {
      this.day = day; this.daily();
      // Goodwill fades unless it is kept up; an ally sends a little tribute every five days.
      if (!this.allied) this.relation = Math.max(0, this.relation - 1);
      else if (day % 5 === 0) this.emit('tribute', 25);
    }
    if ((this.buildTimer -= dt) <= 0) { this.buildTimer = 3 / this.power; this.build(); }
    if (this.allied) { this.next = Math.max(this.next, this.clock + 3 * DAY); this.warned = true; }
    if (!this.warned && this.next - this.clock < 2 * DAY) { this.warned = true; this.emit('warn', Math.ceil((this.next - this.clock) / DAY)); }
    if (this.clock >= this.next) this.march();
    this.shoot(dt);
    this.walk(dt);
  }
  // ---------------------------------------------------------------- Diplomacy
  /** An attack on the lord's men or walls sours him, and ends an alliance. */
  offend(n) {
    if (this.fallen) return;
    this.relation = Math.max(0, this.relation - n);
    if (this.allied) { this.allied = false; this.next = Math.min(this.next, this.clock + 4 * DAY); this.emit('betrayed'); }
  }
  /** What the relation is called. */
  get mood() { return this.allied ? 'Sekutu' : this.relation >= 70 ? 'Bersahabat' : this.relation >= 45 ? 'Netral' : this.relation >= 20 ? 'Waspada' : 'Bermusuhan'; }
  /** Tribute: kepeng from the player's treasury for goodwill, and the next march put off by three days. Returns a problem, or null. */
  gift(stock) {
    if (this.fallen || this.allied) return 'Tidak perlu upeti';
    if (stock.gold < 100) return 'Kas kurang dari 100 kepeng';
    stock.gold -= 100; this.castle.stock.gold += 100;
    this.relation = Math.min(100, this.relation + 20);
    this.next += 3 * DAY; this.warned = false;
    return null;
  }
  /** Trade: buy bricks or sell wood. The lord trades only if he is not hostile. */
  trade(stock, deal) {
    if (this.fallen) return 'Kerajaan ini sudah takluk';
    if (this.relation < 30 && !this.allied) return `${this.lord.realm} menolak berdagang`;
    const mine = this.castle.stock;
    if (deal === 'brick') {
      if (stock.gold < 60) return 'Kas kurang dari 60 kepeng';
      if (mine.brick < 50) return `${this.lord.realm} kehabisan bata`;
      stock.gold -= 60; stock.brick += 50; mine.gold += 60; mine.brick -= 50;
    } else {
      if (stock.wood < 50) return 'Kayu kurang dari 50';
      if (mine.gold < 35) return `${this.lord.realm} tidak punya kepeng`;
      stock.wood -= 50; stock.gold += 35; mine.wood += 50; mine.gold -= 35;
    }
    this.relation = Math.min(100, this.relation + 3);
    return null;
  }
  /** An alliance: the lord stops marching and sends tribute, until he is attacked. */
  ally() {
    if (this.fallen || this.allied) return 'Sudah bersekutu';
    if (this.relation < 70) return `${this.lord.realm} belum cukup percaya. Kirim upeti atau berdagang dulu.`;
    this.allied = true; this.relation = 100;
    return null;
  }
  /** Days until the next army marches. */
  get eta() { return Math.max(0, Math.ceil((this.next - this.clock) / DAY)); }

  /** The keraton is taken: the guards and the armies in the field lay down their arms, the castle is plundered and burns. */
  fall() {
    if (this.fallen) return;
    this.fallen = true;
    const list = this.siege.attackers;
    for (let i = list.length - 1; i >= 0; i--) if (list[i].owner === this) list.splice(i, 1);
    const { stock } = this.castle, loot = cost(Math.floor(stock.wood / 2), Math.floor(stock.brick / 2), stock.gold + 150);
    for (const s of [...this.castle.structures]) { s.hp = 0; this.castle.extract(s, true); }
    this.folk = [];
    this.castle.emit('layout');
    this.session.castle.earn(loot);
    this.emit('fallen', loot);
  }

  save() {
    const { castle } = this;
    return {
      id: this.id, lord: this.lordAlive, relation: Math.round(this.relation), allied: this.allied || undefined, clock: Math.round(this.clock), next: Math.round(this.next), step: this.step, attacks: this.attacks, fallen: this.fallen,
      stock: { ...castle.stock }, keraton: Math.round(castle.keraton.hp),
      built: castle.structures.filter(s => s !== castle.keraton).map(s => [SAVED_KINDS.indexOf(s.kind), s.x, s.y, +s.rot, Math.round(s.hp)])
    };
  }
  load(d) {
    if (!d || d.id !== this.id) { this.open(); return; }
    const { castle } = this;
    this.lordAlive = d.lord !== false;
    if (Number.isFinite(+d.relation)) this.relation = Math.min(100, Math.max(0, +d.relation));
    this.allied = d.allied === true;
    this.clock = +d.clock || 0; this.day = Math.floor(this.clock / DAY); this.next = +d.next || this.next; this.step = d.step | 0; this.attacks = d.attacks | 0;
    castle.stock = cost(+d.stock?.wood || 0, +d.stock?.brick || 0, +d.stock?.gold || 0);
    if (d.fallen) { this.fallen = true; castle.extract(castle.keraton, false); return; }
    castle.keraton.hp = Math.min(castle.keraton.def.hp, Math.max(1, +d.keraton || castle.keraton.def.hp));
    for (const [k, x, y, rot, hp] of d.built || []) {
      const def = DEFS[SAVED_KINDS[k]];
      if (!def || castle.evaluate(def, x, y, !!rot).verdict !== 'build') continue;
      const s = new Structure(def, x, y, !!rot);
      s.hp = Math.min(def.hp, Math.max(1, hp));
      castle.insert(s);
    }
    castle.emit('layout');
    this.garrison(true);
  }
}
