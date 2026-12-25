// ---------- Larger generated worlds (web version only). The C# core keeps generateMap, which stays as it was.
const WORLDS = {
  lembah: { name: 'Lembah Sungai', text: 'Sungai berliku, hutan lebat, danau berawa, dan sawah di tepi air. Medan yang paling ramah.' },
  pesisir: { name: 'Pesisir', text: 'Laut menutup satu sisi, jadi musuh hanya datang dari darat. Pantai kelapa, muara, dan rawa bakau.' },
  gunung: { name: 'Lereng Gunung Api', text: 'Gunung berapi menutup satu sudut. Hutan cemara, sawah terasering, batu, dan celah sempit.' },
  sabana: { name: 'Sabana Kering', text: 'Padang rumput kering seperti di Nusa Tenggara. Tanah subur dan kayu langka. Medan paling sulit.' },
  delta: { name: 'Muara Delta', text: 'Sungai besar pecah menjadi beberapa alur menuju laut, seperti di Ujung Galuh. Tambak, bakau, dan banyak penyeberangan.' },
  pulau: { name: 'Kepulauan', text: 'Pulau-pulau dipisah selat dangkal yang bisa diseberangi. Seperti menyeberang ke Bali.' }
};
const WORLD_SIZES = [[64, 'Kecil'], [96, 'Sedang'], [128, 'Besar'], [160, 'Luas'], [192, 'Raya'], [224, 'Agung']];
/** What grows on a cell; kept in map.trees, so any non-zero value is a tree for the rules. */
const FLORA = { forest: 1, palm: 2, pine: 3, bamboo: 4, lontar: 5, mangrove: 6 };

/** Smooth value noise in [0, 1), three octaves. scale: cells per feature. */
function noiseField(seed) {
  const hash = (x, y) => {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 982451653);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const smooth = t => t * t * (3 - 2 * t);
  const at = (x, y) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = smooth(x - x0), fy = smooth(y - y0);
    const a = hash(x0, y0), b = hash(x0 + 1, y0), c = hash(x0, y0 + 1), d = hash(x0 + 1, y0 + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  return (x, y, scale = 12) => at(x / scale, y / scale) * .58 + at(x / scale * 2.1 + 17.3, y / scale * 2.1 + 5.1) * .28 + at(x / scale * 4.4 + 31.7, y / scale * 4.4 + 9.9) * .14;
}

/** rivals: how many rival kingdoms need a home; their places end up in map.homes. */
function generateWorld(seed, size = 96, kind = 'lembah', rivals = 0) {
  for (let attempt = 0; ; attempt++) {
    const map = shapeWorld(seed + attempt * 7919, size, kind, rivals);
    if (map.sides.length >= (kind === 'pesisir' || kind === 'delta' ? 2 : 3) || attempt > 6) { map.seed = seed; return map; }
  }
}

function shapeWorld(seed, size, kind, rivals = 0) {
  const n = size, map = new GridMap(n), r = new NetRandom(seed * 31 + n), wet = noiseField(seed), lay = noiseField(seed + 977);
  const T = map.terrain, idx = (x, y) => y * n + x, mid = n / 2, clear = n >= 96 ? 17 : 15;
  const fromCenter = (x, y) => Math.hypot(x + .5 - mid, y + .5 - mid);
  map.kind = kind; map.elev = new Float32Array(n * n); map.shade = new Uint8Array(n * n);
  const base = kind === 'sabana' ? DRY : GRASS;
  T.fill(base);
  const each = fn => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) fn(x, y, idx(x, y)); };
  const edgeDistance = (side, x, y) => side === 'north' ? n - 1 - y : side === 'south' ? y : side === 'east' ? n - 1 - x : x;
  const along = (side, x, y) => side === 'north' || side === 'south' ? x : y;
  const blob = (cx, cy, radius, rough, fn) => {
    const reach = Math.ceil(radius * (1 + rough) + 1);
    for (let y = Math.floor(cy) - reach; y <= cy + reach; y++) for (let x = Math.floor(cx) - reach; x <= cx + reach; x++) {
      if (!map.inside(x, y)) continue;
      const d = Math.hypot(x + .5 - cx, y + .5 - cy) / radius + (lay(x, y, 4) - .5) * rough * 2;
      if (d < 1) fn(x, y, idx(x, y), d);
    }
  };
  // A spot at least `gap` cells from the keraton, inside the map margin.
  const away = (gap, margin = 6) => {
    for (let i = 0; i < 200; i++) {
      const x = r.int(margin, n - margin), y = r.int(margin, n - margin);
      if (fromCenter(x, y) >= gap) return [x, y];
    }
    return [margin, margin];
  };

  // ---- Sea along one side, with a beach.
  let sea = null;
  if (kind === 'pesisir' || kind === 'delta') {
    sea = SIDES[r.int(0, 4)];
    const coast = n * .16;
    each((x, y, i) => {
      const e = edgeDistance(sea, x, y), line = coast + (wet(along(sea, x, y), 3, 9) - .5) * n * .14;
      if (e < line) T[i] = SEA;
      else if (e < line + 2.2 + lay(x, y, 5) * 2.5) T[i] = SAND;
    });
  }

  // ---- Islands: sea everywhere, then land, joined by shallow sand bars an army can wade across.
  if (kind === 'pulau') {
    T.fill(SEA);
    const land = (cx, cy, radius) => blob(cx, cy, radius, .3, (x, y, i) => { T[i] = base; });
    land(mid, mid, n * .26);
    const isles = [];
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4 + (r.next() - .5) * .35, d = n * .37;
      isles.push([mid + Math.cos(a) * d, mid + Math.sin(a) * d]);
      land(isles[k][0], isles[k][1], n * (.1 + r.next() * .05));
    }
    const edges = [[mid, -2], [mid, n + 1], [-2, mid], [n + 1, mid]];
    for (const [x, y] of edges) land(x, y, n * .13);
    const bar = (ax, ay, bx, by) => {
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
      for (let k = 0; k <= steps; k++) blob(ax + (bx - ax) * k / steps, ay + (by - ay) * k / steps, 1.7, 0, (x, y, i) => { if (T[i] === SEA) T[i] = FORD; });
    };
    for (const [x, y] of [...isles, ...edges]) bar(mid, mid, x, y);
    for (let k = 0; k < 8; k++) if (r.next() < .5) bar(...isles[k], ...isles[(k + 1) % 8]);
    each((x, y, i) => { if (T[i] === base && CARDINALS.some(([dx, dy]) => map.inside(x + dx, y + dy) && T[idx(x + dx, y + dy)] === SEA) && lay(x, y, 3) > .3) T[i] = SAND; });
  }

  // ---- High ground: a volcano in one corner, mesas on the savanna, a ridge in the valley.
  const raise = (x, y, i, height) => { if (T[i] === SEA) return; T[i] = PEAK; map.elev[i] = Math.max(map.elev[i], height); };
  let volcano = null;
  if (kind === 'gunung') {
    const fx = r.next() < .5 ? .17 : .83, fy = r.next() < .5 ? .17 : .83, radius = n * .23;
    volcano = { x: n * fx, y: n * fy, radius };
    map.crater = [volcano.x, volcano.y];
    blob(volcano.x, volcano.y, radius, .16, (x, y, i, d) => {
      const height = .9 + Math.round(Math.pow(1 - d, 1.25) * 15) / 2;
      raise(x, y, i, d < .15 ? height - 1.6 : height);
      if (d < .15) map.shade[i] = 3;
    });
    for (let k = 0; k < 3 + (n >> 5); k++) { const [x, y] = away(clear + 7); blob(x, y, 2 + r.next() * 3, .3, (a, b, i, d) => raise(a, b, i, .8 + Math.round((1 - d) * 4) / 2)); }
  } else if (kind === 'sabana') {
    for (let k = 0; k < 3 + (n >> 4); k++) { const [x, y] = away(clear + 6), h = 1.2 + r.int(0, 3) * .6; blob(x, y, 2 + r.next() * 3.5, .25, (a, b, i, d) => raise(a, b, i, d < .55 ? h : h * .55)); }
  } else if (kind === 'lembah') {
    const [x0, y0] = away(clear + 12, 10);
    for (let k = 0; k < 5; k++) blob(x0 + r.int(-6, 7), y0 + r.int(-6, 7), 2 + r.next() * 3, .3, (a, b, i, d) => raise(a, b, i, .8 + Math.round((1 - d) * 5) / 2));
  }

  // ---- Rivers: a meandering course drawn in half-cell steps. Fords are where an army can cross.
  const fords = [];
  const river = (x, y, heading, width, stop) => {
    const p1 = r.next() * 6.3, p2 = r.next() * 6.3, path = [];
    for (let i = 0; i < n * 5; i++) {
      const a = heading + .5 * Math.sin(i * .085 + p1) + .32 * Math.sin(i * .033 + p2);
      x += Math.cos(a) * .5; y += Math.sin(a) * .5;
      // It may start just outside the map; it ends where it leaves.
      if (!map.inside(Math.floor(x), Math.floor(y))) { if (path.length || i > 8) break; continue; }
      path.push([x, y]);
      if (stop?.(Math.floor(x), Math.floor(y), i)) break;
    }
    // A river cuts a gorge through low hills; only the volcano turns it aside.
    for (const [px, py] of path) blob(px, py, width / 2, 0, (a, b, i) => { if (T[i] !== SEA && (T[i] !== PEAK || map.elev[i] < 3)) { T[i] = RIVER; map.elev[i] = 0; } });
    return path;
  };
  const ford = (path, at) => { const p = path[Math.floor(path.length * at)]; if (!p) return; fords.push(p); blob(p[0], p[1], 2.1, 0, (a, b, i) => { if (T[i] === RIVER) T[i] = FORD; }); };
  const lake = (cx, cy, radius, rim) => {
    blob(cx, cy, radius * 1.55, .2, (x, y, i, d) => { if (d >= .65 && rim !== null && T[i] !== PEAK && T[i] !== SEA && T[i] !== RIVER) T[i] = rim; });
    blob(cx, cy, radius, .2, (x, y, i) => { if (T[i] !== PEAK && T[i] !== SEA) T[i] = RIVER; });
  };
  const crossing = (offset, width, count) => {
    // From one edge to the opposite one, beside the keraton rather than through it.
    const vertical = r.next() < .5, side = r.next() < .5 ? -1 : 1, start = mid + side * offset;
    const path = vertical ? river(start, -1, Math.PI / 2, width) : river(-1, start, 0, width);
    for (let k = 1; k <= count; k++) ford(path, k / (count + 1) + (r.next() - .5) * .08);
    return path;
  };
  if (kind === 'lembah') {
    const main = crossing(n * .3, 3.6, 3);
    const join = main[Math.floor(main.length * (.35 + r.next() * .3))];
    if (join) {
      // A tributary from the far side meets the main river.
      const [jx, jy] = join, sx = jx < mid ? n - 1 : 0, heading = Math.atan2(jy - mid, jx - sx);
      const trib = river(sx, mid + (jy - mid) * .3 + r.int(-n >> 3, n >> 3), heading, 2.2, (x, y, i) => i > 8 && Math.hypot(x - jx, y - jy) < 2);
      ford(trib, .5);
    }
    const [lx, ly] = away(clear + 9, 9);
    lake(lx, ly, 3.5 + r.next() * 2.5, MARSH);
  } else if (kind === 'pesisir') {
    // From inland to the sea, past the keraton.
    const inland = { north: 'south', south: 'north', east: 'west', west: 'east' }[sea], offset = n * .27 * (r.next() < .5 ? -1 : 1);
    const [sx, sy] = inland === 'south' ? [mid + offset, -1] : inland === 'north' ? [mid + offset, n] : inland === 'west' ? [-1, mid + offset] : [n, mid + offset];
    const heading = { south: Math.PI / 2, north: -Math.PI / 2, west: 0, east: Math.PI }[inland];
    const path = river(sx, sy, heading, 3, (x, y) => T[idx(x, y)] === SEA);
    ford(path, .3); ford(path, .62);
    // The mouth: mangrove marsh around where the river meets the beach.
    const mouth = path.find(([x, y]) => T[idx(Math.floor(x), Math.floor(y))] !== RIVER && edgeDistance(sea, x, y) < n * .3) || path[path.length - 1];
    if (mouth) blob(mouth[0], mouth[1], 7, .35, (x, y, i) => { if (T[i] === SAND || T[i] === GRASS) T[i] = MARSH; });
    const [lx, ly] = away(clear + 8, 9);
    if (edgeDistance(sea, lx, ly) > n * .4) lake(lx, ly, 2.5 + r.next() * 1.5, MARSH);
  } else if (kind === 'delta') {
    // One great river from inland that splits into channels across a flat of marsh and mangrove.
    const inland = { north: 'south', south: 'north', east: 'west', west: 'east' }[sea], offset = n * .12 * (r.next() < .5 ? -1 : 1);
    const [sx, sy] = inland === 'south' ? [mid + offset, -1] : inland === 'north' ? [mid + offset, n] : inland === 'west' ? [-1, mid + offset] : [n, mid + offset];
    const heading = { south: Math.PI / 2, north: -Math.PI / 2, west: 0, east: Math.PI }[inland];
    const reachSea = (x, y) => T[idx(x, y)] === SEA;
    const main = river(sx, sy, heading, 3.4, (x, y, i) => reachSea(x, y) || (i > 20 && edgeDistance(sea, x, y) < n * .42));
    ford(main, .35);
    const fork = main[main.length - 1];
    if (fork) for (const turn of [-.62, 0, .62]) {
      const arm = river(fork[0], fork[1], heading + turn, 2.4, (x, y, i) => i > 4 && reachSea(x, y));
      ford(arm, .45);
    }
    // Fish ponds, tambak, between the channels near the coast.
    for (let k = 0, tries = 0; k < Math.round(n / 9) && tries < 300; tries++) {
      const x = r.int(4, n - 6), y = r.int(4, n - 6), e = edgeDistance(sea, x, y);
      if (e < n * .17 || e > n * .32 || fromCenter(x, y) < clear + 4) continue;
      if (![0, 1, 2].every(j => [0, 1, 2, 3].every(i => T[idx(x + i, y + j)] === base || T[idx(x + i, y + j)] === SAND))) continue;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) T[idx(x + i, y + j)] = (i === 0 || i === 3 || j === 0 || j === 2) ? MARSH : RIVER;
      k++;
    }
    each((x, y, i) => { const e = edgeDistance(sea, x, y); if (T[i] === SAND || (T[i] === base && e < n * .28 && lay(x, y, 6) > .55)) { if (e > n * .19) T[i] = MARSH; } });
  } else if (kind === 'pulau') {
    // A stream on the main island, and a crater lake on one of the others.
    const a = r.next() * 6.3;
    river(mid + Math.cos(a) * n * .25, mid + Math.sin(a) * n * .25, a + Math.PI * .8, 1.8, (x, y, i) => i > 10 && (T[idx(x, y)] === SEA || fromCenter(x, y) < clear + 2));
  } else if (kind === 'gunung') {
    // Down from the foot of the volcano, away from it.
    const vx = volcano.x, vy = volcano.y, heading = Math.atan2(mid - vy, mid - vx) + (r.next() < .5 ? .75 : -.75);
    const sx = vx + Math.cos(heading) * volcano.radius * .95, sy = vy + Math.sin(heading) * volcano.radius * .95;
    const path = river(sx, sy, heading, 2.8);
    if (Math.min(...path.map(([x, y]) => fromCenter(x, y))) > clear + 1) { ford(path, .3); ford(path, .65); }
    const [lx, ly] = away(clear + 9, 9);
    if (Math.hypot(lx - vx, ly - vy) > volcano.radius * 1.3) lake(lx, ly, 2.5 + r.next() * 2, null);
  } else {
    crossing(n * .27, 2.6, 3);
    const [lx, ly] = away(clear + 7, 9);
    lake(lx, ly, 3 + r.next() * 1.5, GRASS);
  }

  // ---- Homes of the rival kingdoms, as far from the keraton as the land allows, spread around it.
  const homes = [], homeClear = 13;
  if (rivals) {
    const start = r.next() * Math.PI * 2, spots = [];
    for (let k = 0; k < 16; k++) {
      const a = start + k * Math.PI / 8, d = n * .37, x = Math.round(mid + Math.cos(a) * d), y = Math.round(mid + Math.sin(a) * d);
      if (x < homeClear || y < homeClear || x >= n - homeClear || y >= n - homeClear) continue;
      if (sea && edgeDistance(sea, x, y) < n * .3) continue;
      if (T[idx(x, y)] === SEA || T[idx(x, y)] === FORD) continue;
      if (volcano && Math.hypot(x - volcano.x, y - volcano.y) < volcano.radius + homeClear) continue;
      spots.push([x, y, a]);
    }
    // Greedy spread: each new home as far as possible from the others.
    while (homes.length < rivals && spots.length) {
      let best = 0, score = -1;
      spots.forEach(([x, y], i) => { const s = homes.length ? Math.min(...homes.map(h => Math.hypot(h[0] - x, h[1] - y))) : 1e9 - Math.abs(Math.sin(spots[i][2] * 2)); if (s > score) { score = s; best = i; } });
      homes.push(spots.splice(best, 1)[0].slice(0, 2));
    }
    for (const [hx, hy] of homes) each((x, y, i) => {
      if (Math.hypot(x + .5 - hx, y + .5 - hy) >= homeClear) return;
      if (T[i] === SEA) return;
      T[i] = base; map.elev[i] = 0;
    });
  }
  map.homes = homes;

  // ---- Distance to fresh water, for fertile land, paddies, bamboo and the savanna's green band.
  const water = new Float32Array(n * n).fill(1e9), queue = [];
  each((x, y, i) => { if (T[i] === RIVER || T[i] === FORD) { water[i] = 0; queue.push(i); } });
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q], x = i % n, y = (i / n) | 0;
    for (const [dx, dy] of CARDINALS) {
      const a = x + dx, b = y + dy, j = idx(a, b);
      if (map.inside(a, b) && water[j] > water[i] + 1) { water[j] = water[i] + 1; queue.push(j); }
    }
  }
  if (kind === 'sabana') each((x, y, i) => { if (T[i] === DRY && water[i] <= 3 + wet(x, y, 6) * 4) T[i] = GRASS; });

  // ---- The keraton's ground is level and open, and so are the rivals'.
  const atHome = (x, y) => homes.some(([hx, hy]) => Math.hypot(x + .5 - hx, y + .5 - hy) < homeClear);
  each((x, y, i) => { if (fromCenter(x, y) < clear || atHome(x, y)) { T[i] = base; map.elev[i] = 0; } });
  // A shallow causeway from each rival home toward the keraton, so every kingdom can reach the others.
  for (const [hx, hy] of homes) {
    const steps = Math.ceil(Math.hypot(hx - mid, hy - mid) * 2);
    for (let k = 0; k <= steps; k++) {
      const x = Math.floor(hx + (mid - hx) * k / steps), y = Math.floor(hy + (mid - hy) * k / steps);
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) { const i = idx(Math.min(n - 1, x + dx), Math.min(n - 1, y + dy)); if (T[i] === RIVER || T[i] === SEA) T[i] = FORD; else if (T[i] === PEAK) { T[i] = base; map.elev[i] = 0; } }
    }
  }

  // ---- Paddies on fertile ground near water; terraces at the foot of the volcano.
  const fertile = (x, y, i) => T[i] === GRASS && fromCenter(x, y) >= clear && !atHome(x, y);
  const fields = Math.round(n * n / (kind === 'sabana' ? 640 : 560));
  for (let k = 0, tries = 0; k < fields && tries < 600; tries++) {
    const x0 = r.int(2, n - 8), y0 = r.int(2, n - 8), w = r.int(4, 8), d = r.int(3, 6), i0 = idx(x0, y0);
    if (!fertile(x0, y0, i0) || water[i0] > 9 || water[i0] < 2) continue;
    k++;
    for (let y = y0; y < y0 + d; y++) for (let x = x0; x < x0 + w; x++) if (map.inside(x, y) && fertile(x, y, idx(x, y)) && water[idx(x, y)] >= 1) T[idx(x, y)] = PADDY;
  }
  if (volcano) each((x, y, i) => {
    if (!fertile(x, y, i)) return;
    const d = Math.hypot(x + .5 - volcano.x, y + .5 - volcano.y) / volcano.radius;
    if (d > 1.12 && d < 1.42 && Math.floor(d * 22) % 3 !== 0 && wet(x, y, 5) > .42) T[i] = PADDY;
  });

  // ---- Iron ore: rusty outcrops, near the hills where there are hills.
  const lodes = Math.max(2, Math.round(n * n / (kind === 'gunung' ? 1500 : kind === 'sabana' ? 2200 : 3200)));
  for (let k = 0, tries = 0; k < lodes && tries < 400; tries++) {
    const [cx, cy] = away(clear + 4, 4);
    if (atHome(cx, cy) || !map.buildable(cx, cy)) continue;
    k++;
    blob(cx, cy, 1.3 + r.next() * 1.2, .3, (x, y, i) => { if (map.buildable(x, y) && !atHome(x, y)) T[i] = ORE; });
  }

  // ---- Boulders.
  const boulders = Math.round(n * n / (kind === 'gunung' ? 380 : kind === 'sabana' ? 520 : 800));
  for (let k = 0; k < boulders; k++) {
    const [cx, cy] = away(clear + 1, 3), radius = r.int(1, kind === 'lembah' ? 3 : 4);
    blob(cx, cy, radius, .3, (x, y, i) => { if (map.buildable(x, y) && !atHome(x, y)) T[i] = ROCK; });
  }

  // ---- What grows where.
  const near = (x, y, t, reach) => { for (let b = y - reach; b <= y + reach; b++) for (let a = x - reach; a <= x + reach; a++) if (map.inside(a, b) && T[idx(a, b)] === t) return true; return false; };
  each((x, y, i) => {
    const t = T[i], m = wet(x, y, 11), c = fromCenter(x, y);
    // How green the ground looks: lush near water and in the forest, pale in open meadow.
    if (t === GRASS) map.shade[i] = volcano && Math.hypot(x - volcano.x, y - volcano.y) < volcano.radius * 1.6 ? 3 : water[i] <= 2 || m > .6 ? 1 : m < .36 ? 2 : 0;
    else if (t === DRY) map.shade[i] = m > .55 ? 1 : lay(x, y, 3) > .55 ? 2 : 0;
    if (c < clear - 3 || homes.some(([hx, hy]) => Math.hypot(x + .5 - hx, y + .5 - hy) < homeClear - 2)) return;
    const roll = lay(x * 3.1 + 7, y * 2.7 + 3, 1);
    let tree = 0;
    if (t === GRASS) {
      const forest = Math.min(.82, Math.max(0, (m - (kind === 'gunung' ? .44 : .5)) * 3.3)) + .018;
      if (roll < forest) {
        tree = volcano && Math.hypot(x - volcano.x, y - volcano.y) < volcano.radius * 1.75 ? FLORA.pine
          : water[i] <= 3 && roll < forest * .45 ? FLORA.bamboo
          : (sea || kind === 'pulau') && near(x, y, SAND, 5) ? FLORA.palm
          : kind === 'sabana' ? (roll < forest * .5 ? FLORA.lontar : FLORA.forest)
          : roll < forest * .12 ? FLORA.palm : FLORA.forest;
      }
    } else if (t === SAND && roll < .2 && !near(x, y, SEA, 0)) tree = FLORA.palm;
    else if (t === MARSH && roll < (kind === 'pesisir' || kind === 'delta' ? .5 : .14)) tree = kind === 'pesisir' || kind === 'delta' ? FLORA.mangrove : FLORA.bamboo;
    // Groves of lontar where the savanna is a little wetter, so there is always some timber.
    else if (t === DRY && (roll < .03 || (m > .58 && roll < .32))) tree = FLORA.lontar;
    map.trees[i] = tree;
  });
  map.flora = map.trees.slice();

  // ---- Which sides an army can come from: an edge cell joined to the keraton over land.
  const seen = new Uint8Array(n * n), start = idx(n >> 1, n >> 1), list = [start];
  seen[start] = 1;
  for (let q = 0; q < list.length; q++) {
    const i = list[q], x = i % n, y = (i / n) | 0;
    for (const [dx, dy] of CARDINALS) {
      const a = x + dx, b = y + dy, j = idx(a, b);
      if (map.walkable(a, b) && !seen[j]) { seen[j] = 1; list.push(j); }
    }
  }
  map.sides = SIDES.filter(side => side !== sea && [...Array(n).keys()].some(k => {
    const [x, y] = side === 'north' ? [k, n - 1] : side === 'south' ? [k, 0] : side === 'east' ? [n - 1, k] : [0, k];
    return seen[idx(x, y)];
  }));
  map.fords = fords;
  return map;
}

// ---------- Maps drawn in the editor: a blank start, the sides enemies can come from, and a compact text form.
/** A plain grass map for the editor; the keraton stands in the middle as on every map. */
function blankWorld(size = 96) {
  const map = new GridMap(size);
  map.kind = 'custom'; map.elev = new Float32Array(size * size); map.shade = new Uint8Array(size * size); map.homes = [];
  map.sides = findSides(map);
  return map;
}
/** The edges of the map that land joins to the middle: where attackers can enter. */
function findSides(map) {
  const n = map.size, seen = new Uint8Array(n * n), mid = (n >> 1), list = [mid * n + mid];
  seen[list[0]] = 1;
  for (let q = 0; q < list.length; q++) {
    const i = list[q], x = i % n, y = (i / n) | 0;
    for (const [dx, dy] of CARDINALS) { const a = x + dx, b = y + dy; if (map.walkable(a, b) && !seen[b * n + a]) { seen[b * n + a] = 1; list.push(b * n + a); } }
  }
  return SIDES.filter(side => [...Array(n).keys()].some(k => {
    const [x, y] = side === 'north' ? [k, n - 1] : side === 'south' ? [k, 0] : side === 'east' ? [n - 1, k] : [0, k];
    return seen[y * n + x];
  }));
}
/** Runs of equal values as [value, count, value, count, ...]. */
const packRuns = a => { const out = []; for (let i = 0; i < a.length;) { let j = i; while (j < a.length && a[j] === a[i]) j++; out.push(a[i], j - i); i = j; } return out; };
function unpackRuns(runs, size) {
  const out = new Uint8Array(size);
  for (let i = 0, at = 0; i + 1 < runs.length && at < size; i += 2) { const v = runs[i] & 255, n = Math.min(runs[i + 1] | 0, size - at); out.fill(v, at, at + n); at += n; }
  return out;
}
/** The map as plain data for a file or a save. */
function packMap(map) {
  const elev = [];
  map.elev.forEach((h, i) => { if (h) elev.push(i, Math.round(h * 100) / 100); });
  return { size: map.size, terrain: packRuns(map.terrain), trees: packRuns(map.trees), elev };
}
/** Back from packMap; null when the data is not a map. */
function unpackMap(d) {
  const n = d?.size | 0;
  if (n < 32 || n > 256 || !Array.isArray(d.terrain) || !Array.isArray(d.trees)) return null;
  const map = blankWorld(n);
  map.terrain.set(unpackRuns(d.terrain, n * n));
  map.trees.set(unpackRuns(d.trees, n * n));
  for (let i = 0; i + 1 < (d.elev || []).length; i += 2) { const k = d.elev[i] | 0; if (k >= 0 && k < n * n) map.elev[k] = Math.max(0, Math.min(6, +d.elev[i + 1] || 0)); }
  map.sides = findSides(map);
  return map;
}
/** The rules of a drawn map, cleaned: name, mode (waves or peace), days before the first attack, the goal, the starting stock. */
function customRules(r = {}) {
  const num = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : d);
  return {
    name: String(r.name || 'Peta tanpa nama').slice(0, 40), mode: r.mode === 'peace' ? 'peace' : 'waves',
    wait: num(r.wait, 3, 60, 12), goal: num(r.goal, 1, 200, r.mode === 'peace' ? 40 : 5),
    stock: { wood: num(r.stock?.wood, 0, 9999, 200), brick: num(r.stock?.brick, 0, 9999, 150), gold: num(r.stock?.gold, 0, 9999, 150) }
  };
}
