// ---------- Boats on coastal maps: trade at the dermaga, its war jong, and enemy landings. No DOM, no three.js.
// Boats sail on sea, river and ford cells joined to the edge of the map. Landings carry part of a wave to the
// beach nearest the keraton; the wave is not over while landing boats are still at sea (siege.landing).

const BOATS = {
  dagang: { name: 'Perahu dagang', speed: 2.2, hp: 200 },
  jong: { name: 'Jong perang', speed: 2.4, hp: 500, range: 7.5, damage: 12, interval: 1.4 },
  musuh: { name: 'Perahu musuh', speed: 2, hp: 240, carry: 4 }
};
/** Kepeng a trade boat brings to each dermaga it visits; days between visits. */
const HARBOUR_TRADE = { gold: 25, every: 4 };
const sailable = t => t === SEA || t === RIVER || t === FORD;

class Navy extends Emitter {
  constructor(session) {
    super();
    this.session = session; this.boats = []; this.ids = 0; this.field = null; this.trade = HARBOUR_TRADE.every * DAY;
    this.random = new NetRandom(session.seed * 13 + 7);
    session.siege.on('started', (wave, owner) => { if (!owner && !session.war) this.land(wave); });
    session.castle.on('removed', s => { if (s.kind === 'dermaga') for (const b of this.boats) if (b.home === s && b.kind === 'jong') b.hp = 0; });
  }
  get map() { return this.session.map; }

  /** Steps over water from the nearest map edge, for every water cell joined to an edge (-1 elsewhere). The terrain never changes in play. */
  edge() {
    if (this.field) return this.field;
    const n = this.map.size, field = new Int32Array(n * n).fill(-1), queue = [];
    for (let k = 0; k < n; k++) for (const [x, y] of [[k, 0], [k, n - 1], [0, k], [n - 1, k]]) {
      const i = y * n + x;
      if (field[i] < 0 && sailable(this.map.at(x, y))) { field[i] = 0; queue.push(i); }
    }
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q], x = i % n, y = (i / n) | 0;
      for (const [dx, dy] of CARDINALS) {
        const a = x + dx, b = y + dy, j = b * n + a;
        if (this.map.inside(a, b) && field[j] < 0 && sailable(this.map.at(a, b))) { field[j] = field[i] + 1; queue.push(j); }
      }
    }
    return (this.field = field);
  }
  /** Whether a cell is water a boat from the open sea can reach. */
  reach(x, y) { return this.map.inside(x, y) && this.edge()[y * this.map.size + x] >= 0; }
  /** The way from the map edge to a water cell, cell by cell (null when it cannot be reached). */
  route(tx, ty) {
    const field = this.edge(), n = this.map.size;
    if (!this.reach(tx, ty)) return null;
    const path = [[tx, ty]];
    for (let [x, y] = [tx, ty], guard = 0; field[y * n + x] > 0 && guard < n * n; guard++) {
      let best = null;
      for (const [dx, dy] of CARDINALS) { const a = x + dx, b = y + dy; if (this.reach(a, b) && field[b * n + a] === field[y * n + x] - 1) { best = [a, b]; break; } }
      if (!best) break;
      [x, y] = best; path.push(best);
    }
    return path.reverse();
  }
  /** The water cell beside a dermaga where boats tie up. */
  berth(s) {
    let best = null;
    for (let j = -1; j <= s.def.d; j++) for (let i = -1; i <= s.def.w; i++) {
      const x = s.x + i, y = s.y + j;
      if (this.reach(x, y) && (!best || this.edge()[y * this.map.size + x] < this.edge()[best[1] * this.map.size + best[0]])) best = [x, y];
    }
    return best;
  }
  /** The beach nearest the keraton that boats can reach: [water cell, land cell]. */
  beach() {
    const k = this.session.castle.keraton, n = this.map.size;
    let best = null, bestD = Infinity;
    for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) {
      if (!this.reach(x, y)) continue;
      for (const [dx, dy] of CARDINALS) {
        const a = x + dx, b = y + dy;
        if (!this.map.open(a, b)) continue;
        const d = distance(a + .5, b + .5, k.cx, k.cy);
        if (d < bestD && d > 7) { bestD = d; best = [[x, y], [a, b]]; }
      }
    }
    return best;
  }
  get harbours() { return this.session.castle.structures.filter(s => s.kind === 'dermaga'); }

  boat(kind, path, extra = {}) {
    const [x, y] = path[0], def = BOATS[kind];
    const b = { id: this.ids++, kind, def, x: x + .5, y: y + .5, yaw: 0, path, step: 1, hp: def.hp, pending: 0, wait: 0, ...extra };
    this.boats.push(b);
    return b;
  }

  /** Whether open sea joins the map edge (rivers alone carry trade, not landings). */
  get coastal() {
    if (this.sea === undefined) { const field = this.edge(); this.sea = this.map.terrain.some((t, i) => t === SEA && field[i] >= 0); }
    return this.sea;
  }
  /** On coasts, part of a wave comes by sea, from the second wave on: up to two boats of four. */
  land(wave) {
    const siege = this.session.siege;
    if (wave < 2 || !this.coastal || this.random.next() < .35) return;
    const spot = this.beach();
    if (!spot) return;
    const path = this.route(...spot[0]);
    if (!path || path.length < 4) return;
    const boats = Math.min(2, 1 + (wave >= 5 ? 1 : 0)), crew = [];
    for (let i = siege.queue.length - 1; i >= 0 && crew.length < boats * BOATS.musuh.carry; i--) {
      if (['spear', 'bow', 'raider', 'shield'].includes(siege.queue[i])) crew.push(...siege.queue.splice(i, 1));
    }
    if (!crew.length) return;
    for (let i = 0; i * BOATS.musuh.carry < crew.length; i++) {
      // Each boat starts a little further out, so they do not sail as one.
      this.boat('musuh', path.slice(0), { crew: crew.slice(i * BOATS.musuh.carry, (i + 1) * BOATS.musuh.carry), land: spot[1], delay: i * 2.5 });
    }
    siege.landing = (siege.landing || 0) + crew.length;
    this.emit('landing', crew.length, spot[1]);
  }

  tick(dt) {
    const { siege, castle } = this.session, harbours = this.harbours;
    // A war jong for every dermaga that reaches the sea.
    for (const s of harbours) {
      if (this.boats.some(b => b.kind === 'jong' && b.home === s)) continue;
      const berth = this.berth(s);
      if (berth) this.boat('jong', [berth], { home: s, post: berth, timer: 0 });
    }
    // Trade boats come every few days while there is peace.
    if (harbours.length && siege.phase === 'peace' && (this.trade -= dt) <= 0) {
      this.trade = HARBOUR_TRADE.every * DAY;
      const s = harbours[this.random.int(0, harbours.length)], berth = this.berth(s), path = berth && this.route(...berth);
      if (path && path.length > 2) this.boat('dagang', path, { home: s });
    }
    for (let i = this.boats.length - 1; i >= 0; i--) {
      const b = this.boats[i];
      if (b.hp <= 0) {
        if (!b.sunk) { b.sunk = 0; this.emit('sunk', b); if (b.crew) siege.landing = Math.max(0, (siege.landing || 0) - b.crew.length); }
        if ((b.sunk += dt) > 2.5) this.boats.splice(i, 1);
        continue;
      }
      if (b.delay > 0) { b.delay -= dt; continue; }
      if (b.kind === 'jong') { this.guard(b, dt); continue; }
      if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0 && b.kind === 'dagang') { b.path = b.path.slice(0).reverse(); b.step = 1; b.leaving = true; } continue; }
      if (this.sail(b, dt)) continue;
      // At the end of the way.
      if (b.kind === 'musuh') {
        const [lx, ly] = b.land;
        siege.landing = Math.max(0, (siege.landing || 0) - b.crew.length);
        if (siege.phase === 'attack') siege.launch(b.crew, lx, ly, null);
        this.emit('landed', b.crew.length, b.land);
        this.boats.splice(i, 1);
      } else if (b.leaving) this.boats.splice(i, 1);
      else if (castle.structures.includes(b.home)) { castle.stock.gold += HARBOUR_TRADE.gold; b.wait = 3; this.emit('trade', HARBOUR_TRADE.gold, b.home); }
      else { b.path = b.path.slice(0).reverse(); b.step = 1; b.leaving = true; }
    }
  }
  /** Moves a boat along its way; false once it has arrived. */
  sail(b, dt) {
    if (b.step >= b.path.length) return false;
    const [cx, cy] = b.path[b.step], tx = cx + .5, ty = cy + .5, dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy), go = b.def.speed * dt;
    const want = yawOf(dx, dy), turn = ((want - b.yaw + 540) % 360) - 180;
    b.yaw += turn * Math.min(1, dt * 3);
    if (d <= go) { b.x = tx; b.y = ty; b.step++; }
    else { b.x += dx / d * go; b.y += dy / d * go; }
    return true;
  }
  /** The war jong holds its berth and shoots at enemy boats and at attackers in reach of the shore. */
  guard(b, dt) {
    const { siege } = this.session, def = b.def;
    if ((b.timer -= dt) > 0) return;
    let prey = null, best = def.range * def.range;
    for (const e of this.boats) if (e.kind === 'musuh' && e.hp > 0 && !e.delay) { const d = (e.x - b.x) ** 2 + (e.y - b.y) ** 2; if (d < best) { best = d; prey = e; } }
    if (!prey) for (const a of siege.attackers) if (a.hp > 0 && !a.guard && a.pending < a.hp) { const d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2; if (d < best) { best = d; prey = a; } }
    if (!prey) { b.timer = .3; return; }
    b.timer = def.interval;
    b.yaw = yawOf(prey.x - b.x, prey.y - b.y);
    prey.pending += def.damage;
    siege.projectiles.push({ x0: b.x, y0: b.y, h0: .9, x1: prey.x, y1: prey.y, time: 0, duration: Math.max(.1, Math.sqrt(best) / 14), damage: def.damage, splash: 0, target: prey });
    siege.emit('effect', 'arrow', b.x, b.y);
  }
}
if (typeof module !== 'undefined') module.exports = { Navy, BOATS, HARBOUR_TRADE };
