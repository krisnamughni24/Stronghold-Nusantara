// ---------- Soldiers the player commands. Villagers become soldiers at a barracks; no DOM, no three.js.
/** reach: distance at which a blow or shot is possible. wage: gold per day. */
const TROOPS = {
  tombak: { name: 'Prajurit tombak', text: 'Kuat menahan musuh dari dekat. Butuh satu tombak.', weapon: 'tombak', cost: cost(0, 0, 8), hp: 95, speed: 2, damage: 10, interval: .8, reach: 1.3, wage: .25 },
  panah: { name: 'Pemanah', text: 'Menyerang dari jauh, tetapi rapuh. Butuh satu busur.', weapon: 'busur', cost: cost(0, 0, 10), hp: 45, speed: 2, damage: 9, interval: 1.2, reach: 6.5, ranged: true, wage: .3 },
  bhayangkara: { name: 'Bhayangkara', text: 'Pengawal raja yang terpilih. Butuh satu keris.', weapon: 'keris', cost: cost(0, 0, 30), hp: 240, speed: 2.5, damage: 26, interval: .7, reach: 1.3, wage: .6 },
  pendobrak: { name: 'Pendobrak', text: 'Balok beratap untuk menjebol tembok dan gapura lawan. Tidak bisa bertarung.', cost: cost(40, 0, 30), hp: 300, speed: 1.1, damage: 110, interval: 1.8, reach: 1.25, siege: true, wage: .4 },
  tameng: { name: 'Prajurit tameng', text: 'Lambat, tetapi tamengnya menahan panah. Butuh satu tameng.', weapon: 'tameng', cost: cost(0, 0, 12), hp: 190, speed: 1.6, damage: 9, interval: .9, reach: 1.3, block: .3, wage: .35 },
  kavaleri: { name: 'Pasukan berkuda', text: 'Cepat dan kuat menerjang. Butuh satu kuda dan satu tombak.', weapon: 'kuda', also: 'tombak', cost: cost(0, 0, 25), hp: 170, speed: 3.6, damage: 18, interval: .8, reach: 1.45, wage: .7 },
  ketapel: { name: 'Pelontar', text: 'Pelontar batu beroda untuk menghancurkan bangunan lawan dari jauh. Tidak bisa bertarung.', cost: cost(60, 0, 40), hp: 160, speed: .9, damage: 90, interval: 4.5, reach: 9, ranged: true, siege: true, wage: .5 },
  /** The ruler: not trained, never paid. If the ruler falls, the kingdom falls. */
  raja: { name: 'Raja', text: 'Pemimpin Wilwatikta. Kuat bertarung dan pulih di dekat keraton. Kalau gugur, permainan berakhir.', cost: cost(), hp: 720, speed: 2.2, damage: 32, interval: .8, reach: 1.4, ruler: true, wage: 0 }
};
const TROOP_KINDS = Object.keys(TROOPS);
/** Troops a barracks can train, in the order of the buttons. */
const TRAINABLE = ['tombak', 'panah', 'tameng', 'bhayangkara', 'kavaleri', 'pendobrak', 'ketapel'];
/** The goods a troop takes from the armory. */
const gearOf = def => [def.weapon, def.also].filter(Boolean);
/** How far a soldier looks for trouble, and how far from the post a chase may lead. */
const SIGHT = 6.5, LEASH = 9;

/**
 * Walks on two levels: the ground (0) and the tops of walls, towers and gates (1). Stairs join them.
 * A node is a cell plus its level; paths are lists of [x, y, level].
 */
class TroopPaths {
  constructor(map, ground) {
    const n = map.size * map.size * 2;
    this.map = map; this.ground = ground;
    this.cost = new Float32Array(n); this.from = new Int32Array(n); this.stamp = new Int32Array(n); this.now = 0;
    this.heap = new MinHeap(n);
  }
  top(x, y) { return this.map.structure(x, y)?.def.top || 0; }
  stairs(x, y) { return this.map.structure(x, y)?.kind === 'stairs'; }
  open(x, y, level) { return level ? this.top(x, y) > 0 : this.stairs(x, y) || this.ground.open(x, y); }
  find(x, y, level, goal, limit = Infinity) {
    const { map, cost, from, stamp, heap } = this, n = map.size, area = n * n, now = ++this.now, start = level * area + y * n + x;
    heap.n = 0;
    cost[start] = 0; from[start] = -1; stamp[start] = now; heap.push(start, 0);
    while (heap.pop()) {
      const at = heap.topIndex, d = heap.topValue, l = at >= area ? 1 : 0, cell = at - l * area, cx = cell % n, cy = (cell / n) | 0;
      if (d > cost[at]) continue;
      if (d > limit) return null;
      if (goal(cx, cy, l)) {
        const path = [];
        for (let i = at; i >= 0; i = from[i]) { const k = i >= area ? 1 : 0, c = i - k * area; path.push([c % n, (c / n) | 0, k]); }
        return path.reverse();
      }
      const reach = (nx, ny, nl, step) => {
        if (!this.open(nx, ny, nl)) return;
        const i = nl * area + ny * n + nx, c = f32(d + step * (nl ? 1 : terrainCost(map.terrain[ny * n + nx])));
        if (stamp[i] === now && c >= cost[i]) return;
        stamp[i] = now; cost[i] = c; from[i] = at; heap.push(i, c);
      };
      const here = !l && this.stairs(cx, cy);
      for (const [dx, dy] of CARDINALS) {
        reach(cx + dx, cy + dy, l, 1);
        if (here) reach(cx + dx, cy + dy, 1, 1.5);
        else if (l && this.stairs(cx + dx, cy + dy)) reach(cx + dx, cy + dy, 0, 1.5);
      }
      if (!here) for (const [dx, dy] of DIAGONALS) if (this.open(cx + dx, cy, l) && this.open(cx, cy + dy, l) && !this.stairs(cx + dx, cy) && !this.stairs(cx, cy + dy) && !this.stairs(cx + dx, cy + dy)) reach(cx + dx, cy + dy, l, DIAGONAL);
    }
    return null;
  }
}

class Army extends Emitter {
  constructor(map, castle, siege, village) {
    super();
    Object.assign(this, { map, castle, siege, village, paths: new TroopPaths(map, village.paths) });
    this.soldiers = []; this.ids = 0;
    siege.army = this; village.army = this;
    // When the wall goes, so does everyone standing on it.
    castle.on('removed', gone => { if (gone.def.top) for (const s of [...this.soldiers]) if (s.l && !this.paths.top(Math.floor(s.x), Math.floor(s.y))) this.fall(s); });
  }
  fall(s) {
    s.l = 0; s.path = null; s.march = false; s.target = null;
    s.post = [Math.floor(s.x), Math.floor(s.y), 0];
    if (this.siege.phase === 'attack') this.hurt(s, s.def.hp * .35);
  }
  find(s, goal, limit) { return this.paths.find(Math.floor(s.x), Math.floor(s.y), s.l, goal, limit); }
  get barracks() { return this.castle.structures.filter(s => s.kind === 'barracks'); }
  get recruits() { return this.village.people.filter(p => p.recruit); }
  get wages() { return this.castle.unlimited ? 0 : this.soldiers.reduce((sum, s) => sum + s.def.wage, 0); }
  count(kind) { return this.soldiers.filter(s => s.kind === kind).length; }

  // ---------------------------------------------------------------- Recruiting
  /** Sends an idle villager to the barracks. Returns a reason when that is impossible, otherwise null. */
  train(kind) {
    const { village, castle } = this;
    if (!this.barracks.length) return 'Dirikan barak dulu';
    const free = village.people.filter(p => !p.job && !p.recruit && !p.fleeing && !p.hidden);
    if (!free.length) return 'Tidak ada warga yang menganggur';
    const gear = gearOf(TROOPS[kind]), missing = castle.unlimited ? null : gear.find(g => village.goods[g] < 1);
    if (TROOPS[kind].ruler) return 'Raja tidak dilatih';
    if (missing) return `Gudang senjata tidak punya ${missing}`;
    if (!castle.spend(TROOPS[kind].cost)) return TROOPS[kind].cost.wood ? 'Kayu atau kepeng tidak cukup' : 'Kepeng tidak cukup';
    if (!castle.unlimited) for (const g of gear) village.goods[g]--;
    const b = this.barracks[0];
    free.sort((p, q) => distance(p.x, p.y, b.cx, b.cy) - distance(q.x, q.y, b.cx, b.cy));
    free[0].recruit = kind;
    village.resume(free[0]);
    return null;
  }
  /** Called by the village for a recruit: walk to the nearest barracks and step out as a soldier. */
  enlist(p) {
    const halls = this.barracks;
    if (!halls.length) { this.castle.earn(TROOPS[p.recruit].cost); for (const g of gearOf(TROOPS[p.recruit])) this.village.goods[g]++; p.recruit = null; this.village.resume(p); return; }
    this.village.go(p, this.village.beside(...halls), () => {
      this.village.people.splice(this.village.people.indexOf(p), 1);
      const s = this.add(p.recruit, p.x, p.y), hall = halls.reduce((a, b) => distance(p.x, p.y, a.cx, a.cy) < distance(p.x, p.y, b.cx, b.cy) ? a : b);
      this.send([s], Math.floor(hall.cx), hall.y - 2);
      this.emit('enlisted', s);
    });
  }
  add(kind, x, y, hp = TROOPS[kind].hp) {
    const def = TROOPS[kind];
    const s = { id: this.ids++, kind, def, x, y, yaw: 180, hp: Math.min(def.hp, hp), post: [Math.floor(x), Math.floor(y), 0], l: 0, path: null, goal: null, march: false, chase: true, order: null, target: null, timer: 0, look: (this.ids % 5) * .05 };
    this.soldiers.push(s);
    return s;
  }
  /** Back to civilian life, for half the gold and all of the wood. */
  disband(list) {
    for (const s of list) {
      if (s.def.ruler) continue;
      this.soldiers.splice(this.soldiers.indexOf(s), 1);
      this.castle.earn(cost(s.def.cost.wood, 0, s.def.cost.gold >> 1));
      for (const g of gearOf(s.def)) this.village.goods[g]++;
      const p = this.village.arrive();
      if (!s.l) { p.x = s.x; p.y = s.y; }
    }
  }

  // ---------------------------------------------------------------- Orders
  /** Free places along the top of the wall around a cell, nearest first. */
  wallSpots(x, y, count, list) {
    const taken = new Set(this.soldiers.filter(s => !list.includes(s) && s.post[2]).map(s => s.post[0] + ',' + s.post[1]));
    const spots = [], queue = [[x, y]], seen = new Set([x + ',' + y]);
    for (let q = 0; q < queue.length && spots.length < count && q < 120; q++) {
      const [cx, cy] = queue[q];
      // Gates are a way through, not a place to stand.
      if (this.map.structure(cx, cy).kind !== 'gate' && !taken.has(cx + ',' + cy)) spots.push([cx, cy, 1]);
      for (const [dx, dy] of CARDINALS) { const key = (cx + dx) + ',' + (cy + dy); if (!seen.has(key) && this.paths.top(cx + dx, cy + dy)) { seen.add(key); queue.push([cx + dx, cy + dy]); } }
    }
    return spots;
  }
  /** Gives everyone a place of their own around the given cell, on the ground or on the wall. Returns how many can get there. */
  send(list, x, y, level = 0) {
    const spots = level && this.paths.top(x, y) ? this.wallSpots(x, y, list.length, list) : [];
    if (!level) for (let r = 0; spots.length < list.length && r < 10; r++)
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++)
        if (Math.max(Math.abs(i), Math.abs(j)) === r && this.paths.open(x + i, y + j, 0) && !['gate', 'stairs', 'bridge'].includes(this.map.structure(x + i, y + j)?.kind)) spots.push([x + i, y + j, 0]);
    // On the ground spearmen stand in front of the archers; on the wall archers get the chosen spot.
    const rank = [...list].sort((a, b) => (!!a.def.ranged - !!b.def.ranged) * (level ? -1 : 1));
    let arrived = 0;
    rank.forEach((s, i) => {
      if (!spots[i]) return;
      s.order = s.target = null;
      const path = this.find(s, (a, b, l) => a === spots[i][0] && b === spots[i][1] && l === level);
      if (!path) return;
      path.shift();
      s.post = spots[i]; s.path = path; s.march = true;
      arrived++;
    });
    return arrived;
  }
  attack(list, foe) { for (const s of list) { s.order = foe; s.raid = null; s.march = false; s.look = 0; } }
  /** Sends soldiers against a building of a rival kingdom. They break through whatever stands in the way. */
  assault(list, building) {
    for (const s of list) { s.raid = building; s.aim = building; s.order = null; s.march = false; s.path = null; s.look = 0; s.raidLook = 0; }
    return list.length;
  }
  /** Close enough to hit a building: next to its footprint, or within bow range. */
  besides(s, b) {
    let near = Infinity;
    for (const [x, y] of b.cells()) near = Math.min(near, Math.hypot(clamp(s.x, x, x + 1) - s.x, clamp(s.y, y, y + 1) - s.y));
    return near <= (s.def.ranged ? s.def.reach - .5 : s.def.reach - .1);
  }
  batter(s, b) {
    const c = b.cells()[0];
    s.yaw = yawOf(b.cx - s.x, b.cy - s.y);
    if (s.timer > 0) return;
    s.timer = s.def.interval;
    // Arrows do little to brick; a ram does a lot.
    // A keraton is the lord's last stand: it takes twice the beating of an ordinary building.
    b.owner.damage(b, s.def.damage * (s.def.siege ? 1 : s.def.ranged ? .2 : s.kind === 'bhayangkara' ? 1.3 : 1) * (b.kind === 'keraton' ? .5 : 1));
    this.siege.emit('effect', s.def.siege ? 'hit' : 'clash', c[0] + .5, c[1] + .5);
  }
  /** Path next to a building; when it is walled in, the nearest piece of its wall to break first. */
  raidPath(s) {
    const b = s.aim, cells = new Set(b.cells().map(([x, y]) => x + ',' + y));
    const beside = (x, y) => CARDINALS.some(([dx, dy]) => cells.has((x + dx) + ',' + (y + dy)));
    let path = this.find(s, (x, y, l) => !l && beside(x, y), 240);
    if (path) { s.raid = b; return path; }
    const owner = b.owner;
    path = this.find(s, (x, y, l) => !l && CARDINALS.some(([dx, dy]) => { const w = this.map.structure(x + dx, y + dy); return w && w.owner === owner && !w.def.passable; }), 240);
    if (!path) return null;
    const [x, y] = path[path.length - 1], dists = CARDINALS.map(([dx, dy]) => this.map.structure(x + dx, y + dy)).filter(w => w && w.owner === owner && !w.def.passable);
    s.raid = dists.reduce((a, c) => distance(c.cx, c.cy, b.cx, b.cy) < distance(a.cx, a.cy, b.cx, b.cy) ? c : a);
    return path;
  }
  setChase(list, chase) { for (const s of list) s.chase = chase; }

  // ---------------------------------------------------------------- Fighting
  /** level: 0 ground, 1 wall top, left out for both. */
  nearest(x, y, range, level) {
    let best = null, limit = range;
    for (const s of this.soldiers) { if (level !== undefined && s.l !== level) continue; const d = distance(x, y, s.x, s.y); if (d <= limit) { limit = d; best = s; } }
    return best;
  }
  /** ranged: arrows and stones, which a shield wall turns aside. */
  hurt(s, amount, ranged = false) {
    if (s.hp <= 0) return;
    s.hp -= amount * (ranged && s.def.block ? s.def.block : 1);
    this.emit('struck', s);
    // Someone under attack always fights back, even when told to hold.
    if (s.hp > 0) { if (!s.march) s.look = 0; return; }
    this.soldiers.splice(this.soldiers.indexOf(s), 1);
    this.village.grief = Math.min(4, this.village.grief + 1);
    this.emit('fallen', s);
  }
  /** Height is worth range: a wall adds three cells, a tower four and a half. */
  reach(s) {
    const top = s.l && s.def.ranged ? this.paths.top(Math.floor(s.x), Math.floor(s.y)) : 0;
    return s.def.reach + (top > 3 ? 4.5 : top > 1.9 ? 3.5 : top ? 3 : 0);
  }
  touching(s, a) {
    const d = distance(s.x, s.y, a.x, a.y), big = a.def.kind === 'ram' || a.def.kind === 'catapult' || a.def.kind === 'belfry' ? .4 : 0;
    if (s.def.ranged) return d <= this.reach(s);
    const level = a.top || a.climbing ? 1 : 0;
    // Spears also reach down at whoever is hacking at the foot of the wall.
    return s.l === level || a.docked ? d <= s.def.reach + big : !!s.l && s.kind === 'tombak' && d <= 1.35 + big;
  }

  choose(s) {
    if (s.def.siege) return null;
    if (s.order) { if (s.order.hp > 0 && this.siege.attackers.includes(s.order)) return s.order; s.order = null; }
    const reach = this.reach(s), range = s.l ? (s.def.ranged ? reach : 5) : s.chase ? Math.max(SIGHT, reach + 1) : reach + .2;
    let best = null, limit = range;
    for (const a of this.siege.attackers) {
      if (a.hp <= 0 || (s.def.ranged && a.pending >= a.hp)) continue;
      let d = distance(s.x, s.y, a.x, a.y);
      // Nobody leaves the wall on their own account, except to meet attackers who are on it.
      if (s.l && !s.def.ranged && !a.top && !a.climbing && !this.touching(s, a)) continue;
      if (d > limit || (s.chase && d > s.def.reach && distance(a.x, a.y, s.post[0] + .5, s.post[1] + .5) > LEASH)) continue;
      // From the wall, archers pick off the enemy's own archers and stone throwers first.
      if (s.l && s.def.ranged && a.def.range) d -= 3.5;
      if (d > limit) continue;
      limit = d; best = a;
    }
    return best;
  }
  strike(s, a) {
    s.yaw = yawOf(a.x - s.x, a.y - s.y);
    if (s.timer > 0) return;
    s.timer = s.def.interval;
    if (s.def.ranged) {
      a.pending += s.def.damage;
      this.siege.projectiles.push({ x0: s.x, y0: s.y, h0: .75 + (s.l ? this.paths.top(Math.floor(s.x), Math.floor(s.y)) : 0), x1: a.x, y1: a.y, time: 0, duration: Math.max(.1, distance(s.x, s.y, a.x, a.y) / 15), damage: s.def.damage, splash: 0, target: a });
      this.siege.emit('effect', 'arrow', s.x, s.y);
    } else { a.hp -= s.def.damage; this.siege.emit('effect', 'clash', a.x, a.y); }
  }
  walk(s, dt) {
    if (!s.path.length) { s.path = null; s.march = false; return; }
    const [nx, ny, nl] = s.path[0];
    if (!this.paths.open(nx, ny, nl)) { s.path = null; s.march = false; s.look = 0; return; }
    const dx = nx + .5 - s.x, dy = ny + .5 - s.y, d = Math.hypot(dx, dy);
    const step = s.def.speed / (s.l ? 1 : terrainCost(this.map.at(clampCell(s.x, this.map), clampCell(s.y, this.map)))) * (nl !== s.l ? .7 : 1) * dt;
    if (d > .001) s.yaw = yawOf(dx, dy);
    if (step < d) {
      s.x += dx / d * step; s.y += dy / d * step;
      if (nl !== s.l && Math.floor(s.x) === nx && Math.floor(s.y) === ny) s.l = nl;
    } else { s.x = nx + .5; s.y = ny + .5; s.l = nl; s.path.shift(); }
  }

  tick(dt) {
    const peace = this.siege.phase === 'peace';
    for (const s of this.soldiers) {
      s.timer = Math.max(0, s.timer - dt);
      if (peace && !s.target && s.hp < s.def.hp) s.hp = Math.min(s.def.hp, s.hp + s.def.hp / 30 * dt);
      // The ruler recovers quickly in the shelter of the keraton, even in battle.
      if (s.def.ruler && s.hp < s.def.hp && this.castle.keraton && distance(s.x, s.y, this.castle.keraton.cx, this.castle.keraton.cy) < 7) s.hp = Math.min(s.def.hp, s.hp + 14 * dt);
      if (s.march) { if (s.path) this.walk(s, dt); else s.march = false; continue; }

      if ((s.look -= dt) <= 0) {
        s.look = .3;
        s.target = peace && !this.siege.war ? null : this.choose(s);
        const at = [Math.floor(s.x), Math.floor(s.y), s.l];
        if (s.target) {
          if (!this.touching(s, s.target)) {
            const { target } = s, near = s.def.ranged ? s.def.reach - .6 : target.docked ? 1.35 : 1, level = target.top || target.climbing ? 1 : 0;
            s.path = s.chase || s.order ? this.find(s, (x, y, l) => distance(x + .5, y + .5, target.x, target.y) <= near && (s.def.ranged ? s.order || l === s.l : l === level || target.docked), s.order ? Infinity : 16) : null;
            s.path?.shift();
            if (!s.path) s.target = null;
          }
        } else if (!s.aim && (s.l !== s.post[2] || distance(s.x, s.y, s.post[0] + .5, s.post[1] + .5) > .4)) {
          if (!s.path) {
            s.path = this.find(s, (x, y, l) => x === s.post[0] && y === s.post[1] && l === s.post[2]);
            // The post was built over or cut off: stay here instead.
            if (s.path) s.path.shift(); else if (this.paths.open(...at)) s.post = at; else s.look = 2;
          }
        }
      }
      if (s.target && s.target.hp > 0 && this.touching(s, s.target)) { s.path = null; this.strike(s, s.target); continue; }
      if (s.aim && !s.target) {
        // A raid: on to the goal once the breach is made; home when the goal has fallen.
        if (s.raid && (s.raid.dead || !s.raid.owner.structures.includes(s.raid))) s.raid = null;
        if (s.aim.dead || !s.aim.owner.structures.includes(s.aim)) { s.aim = s.raid = null; s.post = [Math.floor(s.x), Math.floor(s.y), 0]; }
        else if (s.raid && this.besides(s, s.raid)) { s.path = null; this.batter(s, s.raid); continue; }
        else if ((s.raidLook -= dt) <= 0 && (!s.path || !s.raid)) { s.raidLook = 1.2; s.path = this.raidPath(s); s.path?.shift(); if (!s.path) s.raidLook = 4; }
      }
      if (s.path) this.walk(s, dt);
    }
  }

  /** Pay day. Soldiers who cannot be paid go home, one each day. */
  payday(short) {
    if (!short || !this.soldiers.length) return;
    const s = this.soldiers[this.soldiers.length - 1];
    this.soldiers.pop();
    const p = this.village.arrive();
    if (!s.l) { p.x = s.x; p.y = s.y; }
    this.emit('deserted', s);
  }

  save() { return this.soldiers.map(s => [TROOP_KINDS.indexOf(s.kind), s.post[0], s.post[1], Math.round(s.hp), +s.chase, s.post[2]]); }
  load(list) {
    for (const [k, x, y, hp, chase, level] of list) {
      if (!TROOP_KINDS[k] || !this.map.inside(x, y)) continue;
      const s = this.add(TROOP_KINDS[k], x + .5, y + .5, Math.max(1, hp));
      s.chase = !!chase;
      if (level && this.paths.top(x, y)) s.l = s.post[2] = 1;
    }
  }
}
