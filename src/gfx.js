// ---------- Drawing. Reads the session, never changes it.
/** Colours that tell own and enemy units apart: the usual green and red, or blue and orange for colour-blind players. */
const TEAM = {};
function setTeamColors(safe) {
  Object.assign(TEAM, safe
    ? { mine: [.3, .62, 1, 1], foe: [1, .6, .12, 1], rival: [1, .55, .1, 1], good: [.3, .62, 1, 1], mid: [.95, .85, .3, 1], bad: [1, .55, .1, 1], dotMine: '#4aa3ff', rimMine: '#0b2a4a', dotFoe: '#ff9a1f', rimFoe: '#4a2300', alert: '#ff9a1f' }
    : { mine: [.4, .85, .45, 1], foe: [.95, .35, .28, 1], rival: [.9, .3, .25, 1], good: [.45, .8, .4, 1], mid: [.95, .68, .25, 1], bad: [.95, .35, .28, 1], dotMine: '#ffe04a', rimMine: '#3a2408', dotFoe: '#ff3d2a', rimFoe: '#3d0603', alert: '#ff3d2a' });
}
setTeamColors(false);
function terrainMesh(map) {
  const mesh = { p: [], n: [], c: [], s: [] }, size = map.size;
  /** The surface of the corners added since the last call. */
  const surface = id => { while (mesh.s.length < mesh.p.length / 3) mesh.s.push(id); };
  const isMoat = (x, y) => isDitch(map.structure(x, y));
  const rgb = name => { const hex = PALETTE[name]; return [(hex >> 16) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255]; };
  /** The ground colour of each cell; neighbours on the same level blend into each other at the corners. */
  const colorOf = (x, y) => {
    const h = groundHeight(map, x, y), t = map.at(x, y), moat = isMoat(x, y);
    const next = (k) => CARDINALS.some(([dx, dy]) => map.inside(x + dx, y + dy) && map.at(x + dx, y + dy) === k);
    const nearRiver = next(RIVER) || next(FORD), shade = map.shade?.[y * size + x] || 0, odd = (x + y) % 2;
    return moat ? 'MoatWater' : t === RIVER ? 'Water' : t === FORD ? 'Shallows' : t === PADDY ? 'PaddyWater' : t === ROCK ? 'Soil'
      : t === SEA ? (next(SAND) || next(MARSH) || next(GRASS) ? 'SeaShallow' : 'SeaDeep') : t === SAND ? (next(SEA) ? 'SandWet' : 'Sand')
      : t === MARSH ? (odd && (x * 7 + y * 3) % 5 < 2 ? 'MarshWater' : 'Marsh') : t === DRY ? ['DryA', 'DryB', 'DryC'][shade]
      : t === ORE ? 'Ore' : t === PEAK ? (shade === 3 ? 'Lava' : h < 1.7 ? 'GrassAsh' : h < 3.6 ? 'Rock' : 'RockLight')
      : nearRiver ? 'Sand' : shade === 1 ? 'GrassB' : shade === 2 ? 'GrassPale' : shade === 3 ? 'GrassLush' : 'GrassA';
  };
  const wetAt = (x, y) => { if (!map.inside(x, y)) return true; const t = map.at(x, y); return t === RIVER || t === FORD || t === SEA || isMoat(x, y); };
  /** 0 in open water, 1 where half the cells around a corner are dry land. */
  const shoreAt = (cx, cy) => Math.min(1, [[cx - 1, cy - 1], [cx, cy - 1], [cx - 1, cy], [cx, cy]].filter(([x, y]) => !wetAt(x, y)).length / 2);
  const names = [], heights = new Float32Array(size * size), colors = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x; names[i] = colorOf(x, y); heights[i] = groundHeight(map, x, y); colors[i] = rgb(names[i]); }
  // Soft patches of lighter and darker ground, and a little grain, instead of a checkerboard.
  const grain = (x, y, wet) => { const big = noise3(x * .16, y * .16, 3.7), fine = noise3(x * .9, y * .9, 8.1); return 1 + (big - .5) * (wet ? .05 : .13) + (fine - .5) * (wet ? .02 : .06); };
  const corner = (cx, cy, h, own, wet) => {
    const sum = [0, 0, 0]; let count = 0;
    for (const [x, y] of [[cx - 1, cy - 1], [cx, cy - 1], [cx - 1, cy], [cx, cy]]) {
      if (x < 0 || y < 0 || x >= size || y >= size) continue;
      const i = y * size + x;
      if (Math.abs(heights[i] - h) > .01) continue;
      for (let k = 0; k < 3; k++) sum[k] += colors[i][k];
      count++;
    }
    const g = grain(cx, cy, wet);
    return count ? sum.map(v => v / count * g) : own.map(v => v * g);
  };
  // Natural banks are smoothed: each cell is a middle diamond and four corner triangles, and a corner whose three
  // neighbours all lie lower (or all higher) takes their level, so a stair-stepped river edge becomes a diagonal.
  const NATURAL = new Set([GRASS, SAND, MARSH, DRY, ROCK, ORE, RIVER, FORD, SEA]);
  const natural = (x, y) => map.inside(x, y) && NATURAL.has(map.at(x, y)) && !map.structure(x, y);
  const PIECE = ['D', 'NE', 'SE', 'SW', 'NW'], TOWARD = { NE: [1, -1], SE: [1, 1], SW: [-1, 1], NW: [-1, -1] };
  const pieceH = new Float32Array(size * size * 5), pieceFrom = new Int32Array(size * size * 5);
  /** 1 where a cell is one flat square: no corner of it was raised or lowered. */
  const plain = new Uint8Array(size * size).fill(1);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, h = heights[i];
    for (let k = 0; k < 5; k++) { pieceH[i * 5 + k] = h; pieceFrom[i * 5 + k] = i; }
    // Only a natural cell with a neighbour on another level can change.
    let step = false;
    for (let dy = -1; dy <= 1 && !step; dy++) for (let dx = -1; dx <= 1; dx++) { const ax = x + dx, ay = y + dy; if (ax >= 0 && ay >= 0 && ax < size && ay < size && Math.abs(heights[ay * size + ax] - h) > .05) { step = true; break; } }
    if (!step || !natural(x, y)) continue;
    PIECE.forEach((name, k) => {
      if (name === 'D') return;
      const [dx, dy] = TOWARD[name], around = [[x + dx, y], [x, y + dy], [x + dx, y + dy]];
      if (!around.every(([ax, ay]) => natural(ax, ay))) return;
      const hs = around.map(([ax, ay]) => heights[ay * size + ax]);
      const pick = hs.every(v => v < h - .05) ? Math.max(...hs) : hs.every(v => v > h + .05) ? Math.min(...hs) : null;
      if (pick === null) return;
      const [ax, ay] = around[hs.indexOf(pick)];
      pieceH[i * 5 + k] = pick; pieceFrom[i * 5 + k] = ay * size + ax; plain[i] = 0;
    });
  }
  const heightOf = (x, y, k) => (map.inside(x, y) ? pieceH[(y * size + x) * 5 + k] : -1.6);
  const AT = { NW: [0, 0], NE: [1, 0], SE: [1, 1], SW: [0, 1], N: [.5, 0], E: [1, .5], S: [.5, 1], W: [0, .5] };
  /** Each piece's corners, clockwise, and across each of its edges the piece of a neighbour (or of this cell). */
  const PIECES = [
    { v: ['N', 'E', 'S', 'W'], across: [[0, 0, 1], [0, 0, 2], [0, 0, 3], [0, 0, 4]] },
    { v: ['N', 'NE', 'E'], across: [[0, -1, 2], [1, 0, 4], [0, 0, 0]] },
    { v: ['E', 'SE', 'S'], across: [[1, 0, 3], [0, 1, 1], [0, 0, 0]] },
    { v: ['S', 'SW', 'W'], across: [[0, 1, 4], [-1, 0, 2], [0, 0, 0]] },
    { v: ['W', 'NW', 'N'], across: [[-1, 0, 1], [0, -1, 3], [0, 0, 0]] }
  ];
  const isWater = j => { const fx = j % size, fy = (j - fx) / size, t = map.at(fx, fy); return t === RIVER || t === FORD || t === SEA || isMoat(fx, fy); };
  const sideOf = j => { const fx = j % size, fy = (j - fx) / size, t = map.at(fx, fy); return isWater(j) ? names[j] : t === PEAK ? (cellShade(map, fx, fy) === 3 ? 'Ash' : 'RockDark') : 'Soil'; };
  /** A vertical bank face from L to R (map points, clockwise around the higher side), low to high. */
  const bank = (L, R, low, high, from) => {
    const name = sideOf(from), side = rgb(name), foot = side.map(v => v * .72);
    pushQuadRGB(mesh, [L[0], low, L[1]], [L[0], high, L[1]], [R[0], high, R[1]], [R[0], low, R[1]], foot, side, side, foot);
    surface(surfaceOf(name));
  };
  /** Each cell edge, clockwise: its two halves' pieces here, and the facing pieces of the neighbour. */
  const EDGES = [
    { d: [0, -1], ends: [[0, 0], [.5, 0], [1, 0]], mine: [4, 1], theirs: [3, 2] },
    { d: [1, 0], ends: [[1, 0], [1, .5], [1, 1]], mine: [1, 2], theirs: [4, 3] },
    { d: [0, 1], ends: [[1, 1], [.5, 1], [0, 1]], mine: [2, 3], theirs: [1, 4] },
    { d: [-1, 0], ends: [[0, 1], [0, .5], [0, 0]], mine: [3, 4], theirs: [2, 1] }
  ];
  const DIAGONAL = { 1: ['E', 'N'], 2: ['S', 'E'], 3: ['W', 'S'], 4: ['N', 'W'] };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, h = heights[i], t = map.at(x, y), base = i * 5;
    if (plain[i]) {
      // Most cells: one flat square, as before.
      const own = colors[i], water = isWater(i), wet = water || t === PADDY;
      pushQuadRGB(mesh, [x, h, y], [x, h, y + 1], [x + 1, h, y + 1], [x + 1, h, y], corner(x, y, h, own, wet), corner(x, y + 1, h, own, wet), corner(x + 1, y + 1, h, own, wet), corner(x + 1, y, h, own, wet));
      if (water) { const at = (cx, cy) => SURF.WATER + SHORE * shoreAt(cx, cy); mesh.s.push(at(x, y), at(x + 1, y + 1), at(x, y + 1), at(x, y), at(x + 1, y), at(x + 1, y + 1)); }
      else surface(surfaceOf(names[i]));
    } else PIECES.forEach((piece, k) => {
      const ph = pieceH[base + k], from = pieceFrom[base + k], fown = colors[from], water = isWater(from), fwet = water || map.at(from % size, (from - from % size) / size) === PADDY;
      // Corner colours blend with the cells around them on the same level; an edge's middle takes the mean of its ends.
      const grid = {};
      const gridColor = (gx, gy) => grid[gx * 2 + gy] || (grid[gx * 2 + gy] = corner(x + gx, y + gy, ph, fown, fwet));
      const colorAt = name => {
        const [gx, gy] = AT[name];
        if (gx % 1 === 0 && gy % 1 === 0) return gridColor(gx, gy);
        const a = gx % 1 ? gridColor(0, gy).concat(gridColor(1, gy)) : gridColor(gx, 0).concat(gridColor(gx, 1));
        return [(a[0] + a[3]) / 2, (a[1] + a[4]) / 2, (a[2] + a[5]) / 2];
      };
      const shoreOf = name => { const [gx, gy] = AT[name]; return (shoreAt(x + Math.floor(gx), y + Math.floor(gy)) + shoreAt(x + Math.ceil(gx), y + Math.ceil(gy))) / 2; };
      const surfaceAt = name => (water ? SURF.WATER + SHORE * shoreOf(name) : surfaceOf(names[from]));
      const pts = piece.v.map(name => [x + AT[name][0], ph, y + AT[name][1]]), cols = piece.v.map(colorAt), surf = piece.v.map(surfaceAt);
      // The top, wound so it faces up (the reverse of the clockwise list); surfaces in the order the corners are laid.
      if (pts.length === 3) { pushTriRGB(mesh, pts[0], pts[2], pts[1], cols[0], cols[2], cols[1]); mesh.s.push(surf[0], surf[1], surf[2]); }
      else { pushQuadRGB(mesh, pts[0], pts[3], pts[2], pts[1], cols[0], cols[3], cols[2], cols[1]); mesh.s.push(surf[0], surf[2], surf[3], surf[0], surf[1], surf[2]); }
      // Between a raised or lowered corner and the middle: a face on the lower side's edge.
      if (k && ph !== h) {
        const [a, b] = DIAGONAL[k], A = [x + AT[a][0], y + AT[a][1]], B = [x + AT[b][0], y + AT[b][1]];
        if (ph > h) bank(A, B, h, ph, from); else bank(B, A, ph, h, i);
      }
    });
    // Banks along the cell's edges, a whole edge at a time where both halves agree.
    for (const { d, ends, mine, theirs } of EDGES) {
      const nx = x + d[0], ny = y + d[1], inside = map.inside(nx, ny);
      if (plain[i] && (!inside || plain[ny * size + nx])) {
        const low = inside ? heights[ny * size + nx] : -1.6;
        if (low < h - .001) bank([x + ends[0][0], y + ends[0][1]], [x + ends[2][0], y + ends[2][1]], low, h, i);
        continue;
      }
      const own = mine.map(k => pieceH[base + k]), other = theirs.map(k => (inside ? pieceH[(ny * size + nx) * 5 + k] : -1.6)), from = mine.map(k => pieceFrom[base + k]);
      const P = ends.map(([ex, ey]) => [x + ex, y + ey]);
      if (own[0] === own[1] && other[0] === other[1] && from[0] === from[1]) { if (other[0] < own[0] - .001) bank(P[0], P[2], other[0], own[0], from[0]); continue; }
      for (let half = 0; half < 2; half++) if (other[half] < own[half] - .001) bank(P[half], P[half + 1], other[half], own[half], from[half]);
    }
    if (t === PADDY) for (let r = 0; r < 3; r++) {
      const z = y + .2 + r * .3, a = [x + .08, h, z], b = [x + .92, h, z], c = [x + .92, h + .2, z], d = [x + .08, h + .2, z];
      pushQuad(mesh, a, d, c, b, 'PaddyGreen');
      pushQuad(mesh, b, c, d, a, 'PaddyGreen');
      surface(SURF.LEAF);
    }
  }
  return mesh;
}
const cellShade = (map, x, y) => map.shade?.[y * map.size + x] || 0;
/** One triangle with a colour (three numbers) for each corner; a, b, c in map order, wound like pushQuadRGB. */
function pushTriRGB(mesh, a, b, c, ka, kb, kc) {
  const n = cross(a, b, c), l = Math.hypot(...n);
  if (l < 1e-7) return;
  for (const [v, k] of [[a, ka], [c, kc], [b, kb]]) { mesh.p.push(v[0], v[1], -v[2]); mesh.n.push(n[0] / l, n[1] / l, -n[2] / l); mesh.c.push(k[0], k[1], k[2]); }
}
/** As pushQuad, with a colour (three numbers) for each corner. */
function pushQuadRGB(mesh, a, b, c, d, ca, cb, cc, cd) {
  const tri = (a, b, c, ka, kb, kc) => {
    const n = cross(a, b, c), l = Math.hypot(...n);
    if (l < 1e-7) return;
    for (const [v, k] of [[a, ka], [c, kc], [b, kb]]) { mesh.p.push(v[0], v[1], -v[2]); mesh.n.push(n[0] / l, n[1] / l, -n[2] / l); mesh.c.push(k[0], k[1], k[2]); }
  };
  tri(a, b, c, ca, cb, cc); tri(a, c, d, ca, cc, cd);
}
/** A drawbridge lies over its moat, so the ditch stays. */
const isDitch = s => s?.kind === 'moat' || s?.kind === 'bridge';
/** Where feet stand: on the deck of a bridge, not in the ditch below it. */
const footHeight = (map, x, y) => map.structure(x, y)?.kind === 'bridge' ? .06 : groundHeight(map, x, y);
/** The direction in which stairs rise, or null when the wall is gone. */
function stairsYaw(map, x, y) {
  const c = CARDINALS.find(([dx, dy]) => map.structure(x + dx, y + dy)?.kind === 'wall') || CARDINALS.find(([dx, dy]) => { const s = map.structure(x + dx, y + dy); return s?.def.top && s.kind !== 'gate'; });
  return c ? yawOf(...c) : 0;
}
/** A bridge crosses its ditch at right angles, with the hinge on the side of the keraton. */
function bridgeYaw(map, x, y, home) {
  const along = isDitch(map.structure(x - 1, y)) || isDitch(map.structure(x + 1, y)), across = isDitch(map.structure(x, y - 1)) || isDitch(map.structure(x, y + 1));
  const ns = along === across ? Math.abs(home.cy - y) >= Math.abs(home.cx - x) : along;
  return ns ? (home.cy > y ? 0 : 180) : home.cx > x ? 90 : 270;
}
function groundHeight(map, x, y) {
  if (isDitch(map.structure(x, y))) return -.55;
  const t = map.inside(x, y) ? map.at(x, y) : GRASS;
  return t === RIVER ? -.45 : t === FORD ? -.12 : t === PADDY ? -.1 : t === SEA ? -.5 : t === MARSH ? -.06 : t === PEAK ? map.elev[y * map.size + x] : 0;
}

function toGeometry(mesh, tint, strength = 0, share = true) {
  const g = new THREE.BufferGeometry(), c = new Float32Array(mesh.c), count = mesh.p.length / 3;
  if (tint) for (let i = 0; i < c.length; i++) c[i] += (tint[i % 3] - c[i]) * strength;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(mesh.p), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(mesh.n), 3));
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  // What each corner is made of (per corner for the ground, per triangle from palette names for models), and its grain.
  const s = new Float32Array(count);
  if (mesh.s) s.set(mesh.s.slice(0, count));
  else if (mesh.m) mesh.m.forEach((name, t) => { const id = surfaceOf(name); s[t * 3] = s[t * 3 + 1] = s[t * 3 + 2] = id; });
  g.setAttribute('surface', new THREE.BufferAttribute(s, 1));
  const grain = new Float32Array(count * 3);
  if (mesh.g && mesh.g.length === count * 3) grain.set(mesh.g);
  g.setAttribute('grain', new THREE.BufferAttribute(grain, 3));
  return share ? shareCorners(g) : g;
}
/**
 * Merges corners that are exactly alike (smoothly shaded shapes share most of theirs) into an indexed
 * geometry, so the graphics card shades each corner once instead of once per triangle.
 */
function shareCorners(g) {
  const names = ['position', 'normal', 'color', 'surface', 'grain'], attrs = names.map(n => g.attributes[n]), count = attrs[0].count;
  const sizes = attrs.map(a => a.itemSize), bits = attrs.map(a => new Uint32Array(a.array.buffer, a.array.byteOffset, a.array.length));
  const buckets = new Map(), index = new Uint32Array(count), source = [];
  const same = (i, j) => { for (let k = 0; k < bits.length; k++) { const v = bits[k], s = sizes[k]; for (let q = 0; q < s; q++) if (v[i * s + q] !== v[j * s + q]) return false; } return true; };
  for (let i = 0; i < count; i++) {
    let h = 2166136261;
    for (let k = 0; k < bits.length; k++) { const v = bits[k], s = sizes[k]; for (let q = 0; q < s; q++) h = Math.imul(h ^ v[i * s + q], 16777619); }
    let list = buckets.get(h), found = -1;
    if (list) for (const j of list) if (same(i, source[j])) { found = j; break; }
    if (found < 0) { found = source.length; source.push(i); if (list) list.push(found); else buckets.set(h, [found]); }
    index[i] = found;
  }
  if (source.length > count * 0.9) return g;
  const out = new THREE.BufferGeometry();
  names.forEach((n, k) => {
    const s = sizes[k], from = attrs[k].array, to = new Float32Array(source.length * s);
    source.forEach((i, j) => { for (let q = 0; q < s; q++) to[j * s + q] = from[i * s + q]; });
    out.setAttribute(n, new THREE.BufferAttribute(to, s));
  });
  out.setIndex(new THREE.BufferAttribute(source.length < 65536 ? new Uint16Array(index) : index, 1));
  g.dispose();
  return out;
}

/**
 * Close-up models are drawn when zoomed in at least this far (half the visible height, in cells): people,
 * animals and buildings from the usual view in; trees, which are many, a little closer; grass clumps closer still.
 */
const FINE_SIZE = 13, TREE_FINE_SIZE = 9, GRASS_SIZE = 7;
const FINE_MARK = '~';
/** Models with no close-up version: placement ghosts, ground cover, small flying bits, animated library poses. */
const NO_FINE = /^(ok|bad|decor|arrow|ball|stone|chunk|std):|^(arrow|ball|stone|mortar|ladder|arm)$|@/;
/** Models too small to matter from far away, or for a shadow. */
const FINE = /^decor:(tuft|flower|reed|dry|blades\w*)$/;
/** Every model is described again each frame; equal models are drawn together in one call. */
class Batches {
  constructor(scene, material, geometry) { this.scene = scene; this.material = material; this.geometry = geometry; this.map = new Map(); }
  /** Draws every model with another material (the plain one on the low setting). */
  setMaterial(material) { this.material = material; for (const b of this.map.values()) if (b.mesh) b.mesh.material = material; }
  begin() { for (const b of this.map.values()) b.n = 0; }
  put(key, matrix) {
    let b = this.map.get(key);
    if (!b) this.map.set(key, b = { n: 0, mesh: null });
    if (!b.mesh || b.n >= b.mesh.instanceMatrix.count) {
      const next = new THREE.InstancedMesh(b.mesh ? b.mesh.geometry : this.geometry(key), this.material, b.mesh ? b.mesh.instanceMatrix.count * 2 : 8);
      next.receiveShadow = true;
      next.castShadow = !FINE.test(key);   // too small for a shadow to show
      next.frustumCulled = false;
      if (b.mesh) { next.instanceMatrix.array.set(b.mesh.instanceMatrix.array); this.scene.remove(b.mesh); b.mesh.dispose(); }
      this.scene.add(b.mesh = next);
    }
    matrix.toArray(b.mesh.instanceMatrix.array, b.n++ * 16);
  }
  end() { for (const [key, b] of this.map) if (b.mesh) { b.mesh.count = b.n; b.mesh.visible = b.n > 0 && !(this.far && FINE.test(key)); b.mesh.instanceMatrix.needsUpdate = true; } }
  /** Far out, grass, flowers and reeds are smaller than a pixel: they are not drawn. */
  setFar(far) {
    if (this.far === far) return;
    this.far = far;
    for (const [key, b] of this.map) if (b.mesh && FINE.test(key)) b.mesh.visible = b.n > 0 && !far;
  }
  /** Forgets every model, so each is built again (after the model library changes). */
  reset() { for (const b of this.map.values()) if (b.mesh) { this.scene.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh.dispose(); } this.map.clear(); }
}

/** Flat translucent shapes: tiles, range rings, routes and health bars. */
class Overlay {
  constructor(scene, depthTest = true) {
    this.geometry = new THREE.BufferGeometry();
    this.mesh = new THREE.Mesh(this.geometry, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = depthTest ? 1 : 2;
    scene.add(this.mesh);
    this.begin();
  }
  begin() { this.p = []; this.c = []; }
  end() {
    this.geometry.dispose();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 4));
    this.mesh.visible = this.p.length > 0;
  }
  quad(a, b, c, d, color) { for (const v of [a, b, c, a, c, d]) { this.p.push(v[0], v[1], -v[2]); this.c.push(...color); } }
  tile(x, z, y, sx, sz, color) { const a = sx / 2, b = sz / 2; this.quad([x - a, y, z - b], [x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], color); }
  diamond(x, z, y, r, color) { this.quad([x - r, y, z], [x, y, z + r], [x + r, y, z], [x, y, z - r], color); }
  ring(x, z, y, r, w, color, parts = 64) {
    for (let i = 0; i < parts; i++) {
      const a = i / parts * 2 * Math.PI, b = (i + 1) / parts * 2 * Math.PI, at = (t, q) => [x + Math.sin(t) * q, y, z + Math.cos(t) * q];
      this.quad(at(a, r - w), at(a, r), at(b, r), at(b, r - w), color);
    }
  }
  box(x, z, sx, sz, h, color) {
    const x0 = x - sx / 2, x1 = x + sx / 2, z0 = z - sz / 2, z1 = z + sz / 2, at = (x, z) => [[x, .02, z], [x, h, z]];
    const c = [at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1)];
    this.quad(c[0][1], c[3][1], c[2][1], c[1][1], color);
    for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; this.quad(a[0], a[1], b[1], b[0], color); }
  }
}

const LIGHT = {
  day: { sky: 0xbfd9dc, sun: 0xfff1d6, power: .82, angles: [48, 345], up: 0x6c7780, down: 0x4a443a },
  night: { sky: 0x1b2436, sun: 0xa9bee8, power: .75, angles: [52, 20], up: 0x55658a, down: 0x30303e }
};
const PITCH = 36, DISTANCE = 55, PITCH_RANGE = [24, 64];

class View {
  constructor(canvas) {
    THREE.ColorManagement.enabled = false;
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .3, 250);
    this.ambient = new THREE.HemisphereLight(0, 0, Math.PI);
    this.sun = new THREE.DirectionalLight(0, 1);
    this.sun.castShadow = true;
    const small = matchMedia('(pointer: coarse)').matches;
    this.maxRatio = small ? 1.75 : 2;
    this.sun.shadow.mapSize.setScalar(small ? 1536 : 2048);
    this.sun.shadow.normalBias = .04;
    this.sun.shadow.bias = -.0006;
    this.scene.add(this.ambient, this.sun, this.sun.target);

    // Plain shading for the low setting and the menu pictures; surface detail, sheen and reflections otherwise.
    this.flat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.surfaceUniforms = { uTime: { value: 0 } };
    this.rich = surfaceMaterial(this.surfaceUniforms);
    this.material = this.rich;
    const geometry = key => this.geometryFor(key);
    this.scenery = new Batches(this.scene, this.material, geometry);
    this.actors = new Batches(this.scene, this.material, geometry);
    this.terrain = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    this.terrain.receiveShadow = true;
    this.scene.add(this.terrain);
    this.preview = new Overlay(this.scene);
    this.routes = new Overlay(this.scene);
    this.bars = new Overlay(this.scene, false);
    this.marks = new Overlay(this.scene);
    this.selected = new Set(); this.pings = [];
    /** Close-up models by key, and the keys waiting to be built. */
    this.fine = new Map(); this.fineQueue = new Set(); this.rayA = new THREE.Vector3(); this.rayB = new THREE.Vector3();

    this.focus = [32, 32]; this.focusTo = [32, 32];
    this.size = this.sizeTo = 12; this.yaw = this.yawTo = 315;
    /** Camera tilt in degrees, from low and dramatic to nearly top-down. */
    this.pitch = this.pitchTo = PITCH;
    this.shift = [0, 0]; this.shiftTo = [0, 0];
    this.ghosts = []; this.showRoutes = true; this.time = 0;
    this.matrix = new THREE.Matrix4(); this.position = new THREE.Vector3(); this.turn = new THREE.Quaternion(); this.euler = new THREE.Euler(0, 0, 0, 'YXZ'); this.scale = new THREE.Vector3();
  }

  geometryFor(key) {
    // A close-up model, built ahead in buildFine; each batch gets its own copy.
    if (key.endsWith(FINE_MARK)) return this.fine.get(key.slice(0, -1)).clone();
    const [type, a, b, c] = key.split(':');
    // Models edited in Blender take the place of the built-in ones, key by key.
    if (ModelLibrary.active) {
      const ghost = (type === 'ok' || type === 'bad') && a !== 'moat', mesh = ModelLibrary.meshFor(ghost ? `s:${a}:${b}:0` : key);
      if (mesh) return ghost ? toGeometry(mesh, type === 'ok' ? [.4, .9, .5] : [1, .25, .2], type === 'ok' ? .62 : .65) : toGeometry(mesh);
    }
    switch (type) {
      case 's': return toGeometry(Models.Structure(a, +b, +c));
      case 'ok': return toGeometry(a === 'moat' ? Models.MoatMarker() : Models.Structure(a, +b, 0), [.4, .9, .5], .62);
      case 'bad': return toGeometry(a === 'moat' ? Models.MoatMarker() : Models.Structure(a, +b, 0), [1, .25, .2], .65);
      case 'barrel': return toGeometry(Models.Barrel(a === '1'));
      case 'ladder': return toGeometry(Models.Ladder());
      case 'arm': return toGeometry(Models.CatapultArm());
      case 'stone': return toGeometry(Models.Stone());
      case 'attacker': return toGeometry(Models.Attacker(a, b));
      case 'animal': return toGeometry(Models.Animal(a));
      case 'boat': return toGeometry(Models.Boat(a));
      case 'villager': return toGeometry(Models.Villager(a, b, c));
      case 'soldier': return toGeometry(Models.Soldier(a));
      case 'child': return toGeometry(Models.Child(+a));
      case 'hen': return toGeometry(Models.Hen(+a));
      case 'mortar': return toGeometry(Models.Mortar());
      case 'tree': return toGeometry(Models.Tree(+a));
      case 'decor': return toGeometry(Models.Decor(a));
      case 'std': return toGeometry(Models.Standard(a));
      case 'rock': return toGeometry(Models.Rock(+a));
      case 'chunk': return toGeometry(Models.Chunk(a));
      case 'arrow': return toGeometry(Models.Arrow());
      default: return toGeometry(Models.CannonBall());
    }
  }

  /** x and z are map coordinates; yaw is clockwise from north, in degrees. */
  put(batch, key, x, y, z, yaw = 0, scale = 1, scaleY = scale, pitch = 0) {
    // Nothing is drawn well outside the view; close up, models in view use their detailed version.
    const win = this.window;
    if (win && (x < win[0] || x > win[2] || z < win[1] || z > win[3])) return;
    const near = this.nearRect;
    if (near && x >= near[0] && x <= near[2] && z >= near[1] && z <= near[3] && !NO_FINE.test(key) && (this.treesFine || !key.startsWith('tree:'))) key = this.fineKey(key);
    // A model animated in Blender plays its baked poses in a loop.
    const loop = ModelLibrary.active && ModelLibrary.animated(key);
    if (loop) key += '@' + (Math.floor(this.time / loop * ModelLibrary.FRAMES) % ModelLibrary.FRAMES);
    this.euler.set(-pitch * RAD, -yaw * RAD, 0);
    batch.put(key, this.matrix.compose(this.position.set(x, y, -z), this.turn.setFromEuler(this.euler), this.scale.set(scale, scaleY, scale)));
  }

  // ---------------------------------------------------------------- Session

  show(session) {
    this.session = session;
    this.visuals = new Map(); this.walkers = new Map(); this.folk = new Map(); this.troops = new Map(); this.critters = []; this.crittersDirty = true;
    this.selected = new Set(); this.pings = []; this.corpses = []; this.debris = []; this.alerts = []; this.leaning = new Map(); this.heights = new WeakMap();
    this.terrainDirty = this.sceneryDirty = this.routesDirty = this.miniDirty = true;
    const { siege } = session, mine = fn => (...args) => { if (this.session === session) fn(...args); };
    for (const castle of [session.castle, ...session.rivals.map(r => r.castle)]) {
    castle.on('added', mine(s => { this.visuals.set(s, { pop: .22, shake: 0, aim: s.aim }); if (isDitch(s) || this.byWater(s)) this.terrainDirty = true; }));
    castle.on('removed', mine((s, destroyed) => {
      this.visuals.delete(s);
      if (isDitch(s) || this.byWater(s)) this.terrainDirty = true;
      if (!destroyed) return;
      this.alerts.push({ x: s.cx, y: s.cy, t: 0 });
      const color = s.kind === 'moat' ? 'Soil' : s.kind === 'palisade' || s.kind === 'trap' || s.kind === 'bridge' ? 'Bamboo' : s.def.village && s.kind !== 'kiln' ? 'Wood' : 'Brick';
      if (s.def.village) this.smoke(s.cx, 1, s.cy, 6, 'Thatch');
      for (const [x, y] of s.cells()) this.burst(color, x + .5, .8, y + .5, 7, 3.2, .2);
    }));
    castle.on('damaged', mine(s => { const v = this.visuals.get(s); if (v && s.health < 1) v.shake = .15; }));
    castle.on('tree', mine(() => { this.sceneryDirty = this.miniDirty = true; }));
    }
    const { castle } = session;
    siege.on('climbed', mine((x, y) => { if (!this.alerts.some(a => a.x === x + .5 && a.y === y + .5)) this.alerts.push({ x: x + .5, y: y + .5, t: 0 }); }));
    castle.on('layout', mine(() => { this.routesDirty = this.crittersDirty = this.miniDirty = this.sceneryDirty = true; }));
    session.army.on('fallen', mine(s => { const w = this.troops.get(s.id); if (w) { this.troops.delete(s.id); this.corpses.push({ ...w, time: 0 }); } }));
    session.village.on('killed', mine(p => { const w = this.folk.get(p.id); if (w) { this.folk.delete(p.id); this.corpses.push({ ...w, time: 0 }); } }));
    session.village.on('delivered', mine((goods, amount) => this.emitDelivery?.(goods, amount)));
    siege.on('cleared', mine(() => { this.routesDirty = true; }));
    siege.on('effect', mine((kind, x, z) => {
      if (kind === 'cannon') this.burst('ClothPale', x, 2.7, z, 4, 1.4, .16);
      else if (kind === 'impact') { this.burst('Soil', x, .2, z, 12, 4, .16); this.burst('Gold', x, .3, z, 5, 3, .12); }
      else if (kind === 'burn') { this.burst('Ember', x, .9, z, 4, 2.2, .13); this.smoke(x, 1.2, z, 2, 'Thatch'); }
      else if (kind === 'hit') this.burst('BrickLight', x, .7, z, 1, 1.8, .09);
      else if (kind === 'clash') this.burst('Iron', x, .6, z, 1, 1.6, .06);
      else if (kind === 'trap') this.burst('Bamboo', x, .2, z, 3, 2, .09);
      else if (kind === 'throw') this.burst('Soil', x, .3, z, 4, 1.6, .1);
      else if (kind === 'pushed') this.corpses.push({ key: 'ladder', ...this.leaning.get(x + ',' + z), time: 0 });
    }));
  }

  burst(color, x, y, z, count, speed, size) {
    const r = Math.random;
    for (let i = 0; i < count && this.debris.length < 300; i++) {
      const a = r() * Math.PI * 2, h = r() * 2 - 1, w = Math.sqrt(1 - h * h) * speed;
      this.debris.push({ color, x: x + (r() - .5) * .4, y: y + (r() - .5) * .4, z: z + (r() - .5) * .4, vx: Math.cos(a) * w, vz: Math.sin(a) * w, vy: Math.abs(h) * speed + speed * .5, spin: r() * 500, angle: r() * 360, life: .7 + r() * .5, size: size * (.6 + r() * .7) });
    }
  }

  /** Puffs that rise and fade instead of falling. */
  smoke(x, y, z, count, color = 'ClothPale') {
    for (let i = 0; i < count && this.debris.length < 300; i++) {
      const r = Math.random;
      this.debris.push({ color, rise: true, x: x + (r() - .5) * .3, y, z: z + (r() - .5) * .3, vx: .25 + r() * .2, vz: .1, vy: .7 + r() * .4, spin: 60, angle: r() * 90, life: 1.2 + r() * .8, size: .16 + r() * .14 });
    }
  }

  // ---------------------------------------------------------------- Camera

  setLight(night) {
    this.night = night; this.lightKey = null;
    const l = night ? LIGHT.night : LIGHT.day;
    this.scene.background.set(l.sky);
    this.ambient.color.set(l.up); this.ambient.groundColor.set(l.down);
    this.sun.color.set(l.sun); this.sun.intensity = l.power * Math.PI;
    // Reflections of this sky in water, metal and glossy surfaces.
    this.sky?.dispose();
    this.sky = skyEnvironment(this.renderer, l.sky, l.down);
    this.rich.envMap = this.sky.texture; this.rich.needsUpdate = true;
    const [pitch, yaw] = l.angles.map(a => a * RAD);
    this.sunDirection = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  }
  /** low: no shadows and plain pixels; mid: shadows at phone size; high: sharp screens, full shadows. */
  setQuality(q) {
    const coarse = matchMedia('(pointer: coarse)').matches;
    this.quality = q;
    // Rounded, smooth shapes except on the low setting, which keeps the original blocky models.
    const detail = q === 'low' ? 0 : 1;
    if (ModelBuilder.detail !== detail) { ModelBuilder.detail = detail; if (this.scenery) this.resetModels(); }
    const material = q === 'low' ? this.flat : this.rich;
    if (this.material !== material) { this.material = this.terrain.material = material; this.scenery.setMaterial(material); this.actors.setMaterial(material); }
    this.maxRatio = q === 'low' ? 1 : q === 'mid' ? 1.5 : coarse ? 1.75 : 2;
    this.sun.castShadow = q !== 'low';
    const size = q === 'high' && !coarse ? 2048 : 1536;
    if (this.sun.shadow.mapSize.x !== size) { this.sun.shadow.mapSize.setScalar(size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    // Forces a resize with the new pixel ratio. (Not w = 0: the zoom limits divide by w until then.)
    this.ratio = 0;
  }
  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1, ratio = Math.min(devicePixelRatio || 1, this.maxRatio);
    if (this.w === w && this.h === h && this.ratio === ratio) return;
    Object.assign(this, { w, h, ratio });
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
  }
  /** Half the visible height that still shows a whole castle on a narrow screen. */
  /** How far out the camera may pull: further on larger maps. */
  get farthest() { return Math.max(26, this.homeSize * 1.5, (this.session?.map.size || 64) * .4); }
  get homeSize() { const w = this.w || this.canvas.clientWidth || 1, h = this.h || this.canvas.clientHeight || 1; return Math.max(12, 12.2 * h / w); }
  home(instant) {
    this.focusTo = [this.session.map.size / 2, this.session.map.size / 2];
    this.sizeTo = this.homeSize;
    if (instant) { this.focus = [...this.focusTo]; this.size = this.sizeTo; }
  }
  zoom(factor, sx, sy) {
    const before = this.ground(sx, sy, this.sizeTo, this.focusTo);
    this.sizeTo = clamp(this.sizeTo * factor, 4.5, this.farthest);
    const after = this.ground(sx, sy, this.sizeTo, this.focusTo);
    this.move(before[0] - after[0], before[1] - after[1]);
  }
  move(dx, dz) { const n = this.session.map.size; this.focusTo = [clamp(this.focusTo[0] + dx, 0, n), clamp(this.focusTo[1] + dz, 0, n)]; }
  /** Screen-relative movement: right and up, in world units. */
  pan(right, up) { const a = this.yaw * RAD; this.move(Math.cos(a) * right + Math.sin(a) * up, -Math.sin(a) * right + Math.cos(a) * up); }
  /** The map position under a point of the canvas. */
  ground(sx, sy, size = this.size, focus = this.focus) {
    const right = ((sx / this.w) * 2 - 1 - this.shift[0]) * size * this.w / this.h, up = (1 - (sy / this.h) * 2 - this.shift[1]) * size / Math.sin(this.pitch * RAD), a = this.yaw * RAD;
    return [focus[0] + Math.cos(a) * right + Math.sin(a) * up, focus[1] - Math.sin(a) * right + Math.cos(a) * up];
  }
  /**
   * Walks along the line of sight from high to low and returns the first building it meets, with the cell that was hit.
   * Without this, a click on the top of a wall would land on the grass behind it.
   */
  buildingAt(sx, sy) {
    const { map } = this.session, [gx, gy] = this.ground(sx, sy), a = this.yaw * RAD, k = 1 / Math.tan(this.pitch * RAD);
    for (let h = 5.7; h > -.05; h -= .1) {
      const x = Math.floor(gx - Math.sin(a) * h * k), y = Math.floor(gy - Math.cos(a) * h * k);
      if (!map.inside(x, y)) continue;
      const s = map.structure(x, y);
      if (s && Math.max(s.def.top ? s.def.top + (s.kind === 'tower' ? 2.4 : .25) : s.def.tall, .05) >= h) return { s, cell: [x, y] };
    }
    return null;
  }
  toScreen(x, y, z) { const v = new THREE.Vector3(x, y, -z).project(this.camera); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }

  placeCamera(dt) {
    const ease = 1 - Math.exp(-12 * dt), slow = 1 - Math.exp(-4 * dt), mix = (a, b, k = ease) => a + (b - a) * k;
    this.focus = this.focus.map((v, i) => mix(v, this.focusTo[i]));
    this.shift = this.shift.map((v, i) => mix(v, this.shiftTo[i], slow));
    this.size = Number.isFinite(this.size) ? mix(this.size, this.sizeTo) : this.sizeTo;   // never stuck on NaN
    this.yaw = mix(this.yaw, this.yawTo);
    this.pitch = mix(this.pitch, this.pitchTo);
    const yaw = this.yaw * RAD, pitch = this.pitch * RAD, aspect = this.w / this.h, s = this.size, c = this.camera;
    const forward = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    const target = new THREE.Vector3(this.focus[0], 0, -this.focus[1]);
    c.position.copy(target).addScaledVector(forward, -DISTANCE);
    c.up.set(0, 1, 0);
    c.lookAt(target);
    Object.assign(c, { left: (-1 - this.shift[0]) * s * aspect, right: (1 - this.shift[0]) * s * aspect, top: (1 - this.shift[1]) * s, bottom: (-1 - this.shift[1]) * s });
    c.updateProjectionMatrix(); c.updateMatrixWorld();
    // The shadow map follows the view, in whole steps so edges do not crawl while panning.
    const reach = Math.min(44, s * Math.max(aspect, 1 / Math.sin(pitch)) * 1.15 + 4), step = reach / 64;
    const at = new THREE.Vector3(Math.round(target.x / step) * step, 0, Math.round(target.z / step) * step);
    this.sun.target.position.copy(at);
    this.sun.position.copy(at).addScaledVector(this.sunDirection, -80);
    const sc = this.sun.shadow.camera;
    if (this.reach !== reach) { this.reach = reach; Object.assign(sc, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 180 }); sc.updateProjectionMatrix(); }
  }

  // ---------------------------------------------------------------- Frame

  render(dt) {
    this.resize();
    this.time += dt;
    this.surfaceUniforms.uTime.value = this.time % 3600;
    this.alerts = this.alerts.filter(a => (a.t += dt) < 5);
    this.placeCamera(dt);
    this.updateWindow();
    this.buildFine(dt > 0.05 ? 3 : 8);
    this.scenery.setFar(this.size > 22);
    const { map } = this.session;
    // The volcano breathes.
    if (map.crater && dt && (this.puff = (this.puff || 0) - dt) <= 0) { this.puff = .45; const [x, z] = map.crater; this.smoke(x + Math.random() * 2 - 1, groundHeight(map, Math.floor(x), Math.floor(z)) + .4, z + Math.random() * 2 - 1, 1); }
    if (this.terrainDirty) { this.terrainDirty = false; this.terrain.geometry.dispose(); this.terrain.geometry = toGeometry(terrainMesh(map), null, 0, false); }
    // Scenery is laid out once; with animated library models it is laid out again for each new pose.
    if (ModelLibrary.animations) { const tick = Math.floor(this.time * ModelLibrary.FRAMES); if (tick !== this.poseTick) { this.poseTick = tick; this.sceneryDirty = true; } }
    if (this.sceneryDirty) { this.sceneryDirty = false; this.drawScenery(map); }
    this.actors.begin();
    this.drawStructures(dt);
    this.drawVillagers(dt);
    this.drawCritters(dt);
    this.drawBoats();
    this.drawSoldiers(dt);
    this.drawAnimals(dt);
    this.drawAttackers(dt);
    this.drawProjectiles();
    this.drawDebris(dt);
    for (const g of this.ghosts) this.put(this.actors, g.key, g.x, .01, g.z, g.yaw ?? (g.rot ? 90 : 0), 1.012);
    this.actors.end();
    this.drawRoutes();
    this.drawMarks(dt);
    this.drawBars();
    this.drawWeather(dt);
    this.renderer.render(this.scene, this.camera);
  }

  drawScenery(map) {
    this.scenery.begin();
    const w = this.window || [0, 0, map.size, map.size];
    for (let y = Math.max(0, Math.floor(w[1]) - 1); y < Math.min(map.size, Math.ceil(w[3]) + 1); y++) for (let x = Math.max(0, Math.floor(w[0]) - 1); x < Math.min(map.size, Math.ceil(w[2]) + 1); x++) {
      const hash = Math.abs(Math.imul(x, 73856093) ^ Math.imul(y, 19349663)), scale = .85 + hash % 7 * .06;
      const t = map.at(x, y), tree = map.tree(x, y), h = groundHeight(map, x, y);
      if (t === ROCK) this.put(this.scenery, 'rock:' + hash % Models.RockVariants, x + .5, 0, y + .5, hash % 4 * 90, scale);
      else if (tree) {
        const list = map.flora ? Models.FloraVariants[tree] || [2] : [0, 1, 2, 3];
        this.put(this.scenery, 'tree:' + list[((hash / 7) | 0) % list.length], x + .5, h, y + .5, hash % 360, scale);
      } else if (!map.occupant[y * map.size + x]) {
        // Ground cover, chosen from the cell's own number so it never shifts.
        const roll = (hash >> 5) % 97, jx = x + .25 + (hash % 11) / 20, jz = y + .25 + ((hash >> 3) % 11) / 20;
        const kind = t === GRASS ? (roll < 12 ? 'tuft' : roll < 14 ? 'flower' : roll < 16 ? 'bush' : null)
          : t === DRY ? (roll < 10 ? 'dry' : roll < 11 ? 'mound' : null) : t === MARSH ? (roll < 45 ? 'reed' : null)
          : t === SAND ? (roll < 4 ? 'pebble' : null) : t === PEAK && map.elev[y * map.size + x] < 4 && roll < 14 ? 'boulder' : t === ORE && roll < 40 ? 'ore' : null;
        if (kind) this.put(this.scenery, 'decor:' + kind, jx, h, jz, hash % 360, .8 + (hash >> 9) % 5 * .1);
        // Close up, grass grows in clumps all over open ground (kept to the middle of the cell, clear of smoothed banks).
        const near = this.grassNear && this.nearRect;
        if (near && (t === GRASS || t === DRY) && x >= near[0] && x <= near[2] && y >= near[1] && y <= near[3]) {
          const kindOf = t === DRY ? 'bladesDry' : cellShade(map, x, y) === 2 ? 'bladesPale' : 'blades';
          for (let k = 0; k < 6; k++) {
            const r = Math.imul(hash ^ (k + 1) * 2654435761, 1597334677) >>> 0, u = (r % 1000) / 1000 - .5, v = ((r >>> 10) % 1000) / 1000 - .5, f = Math.abs(u) + Math.abs(v) > .5 ? .5 / (Math.abs(u) + Math.abs(v)) : 1;
            this.put(this.scenery, 'decor:' + kindOf, x + .5 + u * f * .9, h, y + .5 + v * f * .9, (r >>> 20) % 360, .8 + (r >>> 26) % 6 * .1);
          }
        }
      }
    }
    this.scenery.end();
  }

  /** Gates and bridges are shut during an attack, except while one of your own is passing. */
  closed(s) {
    const { siege, army } = this.session;
    return siege.phase !== 'peace' && !army.soldiers.some(q => !q.l && distance(q.x, q.y, s.cx, s.cy) < 1.5);
  }
  drawStructures(dt) {
    const { castle, map, rivals } = this.session;
    for (const owner of [castle, ...rivals.map(r => r.castle)]) this.drawCastle(owner, dt, owner === castle ? 'player' : rivals.find(r => r.castle === owner).id);
    this.drawRivalFolk(dt);
  }
  /** People of the rival kingdoms, walking between their buildings. */
  drawRivalFolk(dt) {
    const { map, rivals } = this.session;
    for (const r of rivals) for (const p of r.folk) {
      if (p.hidden) continue;
      const y = footHeight(map, Math.floor(p.x), Math.floor(p.y)) + (p.path?.length ? Math.abs(Math.sin(this.time * 9 + p.x)) * .05 : 0);
      this.put(this.actors, `villager:none:${p.carry || ''}:`, p.x, y, p.y, p.yaw);
    }
  }
  drawCastle(castle, dt, owner) {
    const { map } = this.session, mineOwn = owner === 'player';
    for (const s of castle.structures) {
      if (s.kind === 'moat') continue;
      let v = this.visuals.get(s);
      if (!v) this.visuals.set(s, v = { pop: 0, shake: 0, aim: s.aim });
      v.pop = Math.max(0, v.pop - dt); v.shake = Math.max(0, v.shake - dt);
      // Rises out of the ground and overshoots slightly before it settles.
      const t = 1 - v.pop / .22, height = v.pop ? Math.max(.02, t + Math.sin(t * Math.PI) * .22) : 1, j = v.shake * .25;
      const x = s.cx + (Math.random() - .5) * 2 * j, z = s.cy + (Math.random() - .5) * 2 * j;
      const crewed = !mineOwn || s.crew || castle.unlimited || !this.session.village.workplaces.includes(s);
      const mask = s.kind === 'keraton' ? (mineOwn ? 0 : LORD_IDS.indexOf(owner) + 1) : s.kind === 'wall' || s.kind === 'palisade' || s.kind === 'stakes' ? castle.mask(s.x, s.y) : s.kind === 'gate' ? +(mineOwn && !this.closed(s)) : s.kind === 'bridge' ? +this.closed(s) : s.kind === 'tower' ? +crewed : 0;
      const yaw = s.kind === 'stairs' ? stairsYaw(map, s.x, s.y) : s.kind === 'bridge' ? bridgeYaw(map, s.x, s.y, castle.keraton) : s.rot ? 90 : 0;
      this.put(this.actors, `s:${s.kind}:${mask}:${s.kind === 'stairs' || s.kind === 'bridge' ? 0 : Models.DamageStage(s.health)}`, x, 0, z, yaw, 1, height);
      // Standards say whose it is: gula kelapa on Wilwatikta's keraton, the lord's colours on a rival's keraton and towers.
      if (s.kind === 'keraton') this.put(this.actors, 'std:' + owner, x + 1.7, .38 * height, z - 1.7, 0, 1.1, height);
      else if (!mineOwn && (s.kind === 'tower' || s.kind === 'gate')) this.put(this.actors, 'std:' + owner, x, (s.def.top + .1) * height, z, 0, .62, .62 * height);
      if (s.kind !== 'bastion') continue;
      const turn = ((s.aim - v.aim + 540) % 360 + 360) % 360 - 180;
      v.aim += turn * (1 - Math.exp(-14 * dt));
      this.put(this.actors, 'barrel:' + +crewed, x, 2.36 * height, z, v.aim);
    }
  }

  drawVillagers(dt) {
    const { village, map } = this.session, seen = new Set();
    for (const p of village.people) {
      seen.add(p.id);
      if (p.hidden || p.act === 'guard') continue;
      let w = this.folk.get(p.id);
      if (!w) this.folk.set(p.id, w = { yaw: p.yaw, puff: 0 });
      const { act } = p, f = p.face;
      // Standing still, people look at what they are busy with.
      let facing = p.yaw;
      if (act === 'fish') { const c = CARDINALS.find(([dx, dy]) => map.inside(Math.floor(p.x) + dx, Math.floor(p.y) + dy) && map.at(Math.floor(p.x) + dx, Math.floor(p.y) + dy) === RIVER); if (c) facing = yawOf(...c); }
      else if (f && (act === 'mend' || act === 'watch' || act === 'pound' || act === 'chat' || act === 'sweep' || act === 'pray' || act === 'shop' || act === 'drink' || act === 'serve')) facing = yawOf((f.cx ?? f.x) - p.x, (f.cy ?? f.y) - p.y);
      const turn = ((facing - w.yaw + 540) % 360 + 360) % 360 - 180;
      w.yaw += turn * (1 - Math.exp(-12 * dt));
      if (act === 'home') { if ((w.puff -= dt) <= 0) { w.puff = 1.1; if (f) this.smoke(f.cx + .3, 1.7, f.cy, 1); } continue; }
      const job = p.job ? p.job.kind : 'none', t = this.time, beat = Math.sin(t * 7 + p.id * 2);
      let y = footHeight(map, Math.floor(p.x), Math.floor(p.y)), lean = 0, sway = 0;
      if (p.act === 'chop') lean = Math.max(0, beat) * 28;
      else if (p.act === 'harvest' || p.act === 'dig' || p.act === 'pick') lean = 22 + beat * 10;
      else if (act === 'mend') lean = Math.max(0, beat) * 24;
      else if (act === 'pound' && p.job && JOBS[p.job.kind]?.use) lean = Math.max(0, beat) * 26;
      else if (act === 'pray') { y -= .12; lean = 18 + Math.sin(t * 1.3 + p.id) * 8; }
      else if (act === 'bless') lean = 10 + Math.max(0, beat) * 10;
      else if (p.act === 'tap') y += .4 + Math.abs(Math.sin(t * 1.2 + p.id)) * .5;
      else if (act === 'drink' || act === 'serve') lean = Math.max(0, Math.sin(t * 2 + p.id)) * 14;
      else if (act === 'relax') y -= .1;
      else if (act === 'pound') { y += Math.max(0, beat) * .07; this.put(this.actors, 'mortar', p.x + Math.sin(w.yaw * RAD) * .2, y - Math.max(0, beat) * .07, p.y + Math.cos(w.yaw * RAD) * .2, w.yaw); }
      else if (act === 'sweep') sway = Math.sin(t * 3.4 + p.id) * 24;
      else if (act === 'watch') y -= .09;
      else if (act === 'chat') lean = Math.sin(t * 1.9 + p.id * 2.3) * 5;
      else if (act === 'fish') lean = Math.sin(t * .9 + p.id) * 2;
      else if (p.act === 'play') y += Math.abs(Math.sin(t * 3 + p.id)) * .05;
      else if (p.path) y += Math.abs(Math.sin(t * 9 + p.id * 1.7)) * .05;
      if ((w.puff -= dt) <= 0) {
        w.puff = .45;
        if (p.act === 'fire' && p.job) this.smoke(p.job.cx + .14, 2.05, p.job.cy + .18, 1);
        else if (p.act === 'pound' && p.job?.kind === 'smithy') { this.burst('Ember', p.x + Math.sin(w.yaw * RAD) * .35, .5, p.y + Math.cos(w.yaw * RAD) * .35, 2, 1.3, .05); this.smoke(p.job.cx - .3, 1.5, p.job.cy - .35, 1, 'Ash'); }
        else if (p.act === 'dig' && p.job?.kind === 'mine') this.burst('Ore', p.x, .1, p.y, 1, 1.2, .08);
        else if (p.act === 'chop') this.burst('Bamboo', p.x, .4, p.y, 1, 1.4, .07);
        else if (act === 'mend') this.burst('Bamboo', p.x + Math.sin(w.yaw * RAD) * .4, .5, p.y + Math.cos(w.yaw * RAD) * .4, 1, 1.1, .06);
        else if (p.act === 'dig') this.burst('Clay', p.x, .1, p.y, 1, 1.2, .08);
      }
      Object.assign(w, { key: `villager:${job}:${p.carry || ''}:${act === 'pound' || act === 'fish' || act === 'sweep' || act === 'mend' ? act : act === 'net' ? 'fish' : ''}`, x: p.x, y, z: p.y });
      this.put(this.actors, w.key, p.x, y, p.y, w.yaw + sway, 1, 1, lean);
    }
    for (const id of this.folk.keys()) if (!seen.has(id)) this.folk.delete(id);
  }

  /** Children and hens around the houses. Pure decoration: they are indoors as soon as an attack begins. */
  /** Boats ride the water, rocking a little; a sunk boat settles and tips over. */
  drawBoats() {
    const { map, navy } = this.session;
    if (!navy) return;
    for (const b of navy.boats) {
      const cx = clampCell(b.x, map), cy = clampCell(b.y, map), sea = groundHeight(map, cx, cy);
      const rock = Math.sin(this.time * 1.7 + b.id * 1.3), sink = b.sunk !== undefined ? Math.min(1, b.sunk / 2) : 0;
      const s = b.kind === 'jong' ? .8 : .62;
      this.put(this.actors, 'boat:' + b.kind, b.x, sea + .02 + rock * .025 - sink * .7, b.y, b.yaw, s, s, rock * 2.5 + sink * 35);
    }
  }
  drawCritters(dt) {
    const { castle, siege, village, map } = this.session;
    if (this.crittersDirty) {
      this.crittersDirty = false;
      const homes = castle.structures.filter(s => s.kind === 'house'), kept = this.critters.filter(c => homes.includes(c.home));
      for (const home of homes) if (!kept.some(c => c.home === home)) {
        const n = home.x * 7 + home.y * 3;
        const pair = [0, 1].map(i => ({ type: 'child', look: (n + i) % 4, home, x: home.cx + .4 * i, y: home.y - .5, yaw: 180, rest: i, speed: 1.75 - i * .12 }));
        pair[1].chasing = pair[0];
        kept.push(...pair, ...[0, 1].map(i => ({ type: 'hen', look: (n + i) % 2, home, x: home.x - .5, y: home.y + .5 + i, yaw: 0, rest: i * 2, speed: .45 })));
      }
      this.critters = kept;
    }
    if (siege.phase !== 'peace') return;
    const free = (x, y) => village.paths.open(Math.floor(x), Math.floor(y)), clear = (c, x, y) => { for (let i = 1; i <= 6; i++) if (!free(c.x + (x - c.x) * i / 6, c.y + (y - c.y) * i / 6)) return false; return true; };
    for (const c of this.critters) {
      if (!free(c.x, c.y)) { const spot = [[c.home.cx, c.home.y - .5], [c.home.x - .5, c.home.cy], [c.home.cx, c.home.y + 2.5], [c.home.x + 2.5, c.home.cy]].find(s => free(...s)); if (!spot) continue; [c.x, c.y] = spot; c.to = null; }
      if ((c.rest -= dt) <= 0 && !c.to) {
        // One child runs, the other gives chase; hens just wander.
        const lead = c.chasing && Math.random() < .75 ? c.chasing : null, r = Math.random;
        const x = lead ? lead.x : c.home.cx + (r() - .5) * 6, y = lead ? lead.y : c.home.cy + (r() - .5) * 6;
        if (clear(c, x, y)) c.to = [x, y]; else c.rest = .1;
      }
      let hop = 0;
      if (c.to) {
        const dx = c.to[0] - c.x, dy = c.to[1] - c.y, d = Math.hypot(dx, dy), step = c.speed * dt;
        c.yaw = yawOf(dx, dy);
        if (d <= step + .05) { c.to = null; c.rest = c.type === 'hen' ? 1 + Math.random() * 3 : Math.random() * .5; } else { c.x += dx / d * step; c.y += dy / d * step; }
        hop = Math.abs(Math.sin(this.time * (c.type === 'hen' ? 14 : 11) + c.look)) * (c.type === 'hen' ? .015 : .06);
      }
      const peck = c.type === 'hen' && !c.to ? Math.max(0, Math.sin(this.time * 5 + c.look * 2 + c.home.x)) * 34 : 0;
      this.put(this.actors, `${c.type}:${c.look}`, c.x, groundHeight(map, Math.floor(c.x), Math.floor(c.y)) + hop, c.y, c.yaw, 1, 1, peck);
    }
  }

  /** Deer, banteng and monkeys of the wild. They bob as they walk and hop when they run. */
  drawAnimals(dt) {
    const { nature, map } = this.session;
    if (!nature) return;
    for (const a of nature.animals) {
      const moving = !!a.to, hop = moving ? Math.abs(Math.sin(this.time * (a.fear ? 13 : 7) + a.id)) * (a.fear ? .12 : .04) : 0;
      this.put(this.actors, 'animal:' + a.kind, a.x, footHeight(map, Math.floor(a.x), Math.floor(a.y)) + hop, a.y, a.yaw, a.kind === 'banteng' ? 1.1 : 1);
    }
  }
  /**
   * Rain falls as short streaks around the view and greys the light; the time of day follows the
   * village clock when the cycle is on. Both blend the two lighting setups instead of switching.
   */
  drawWeather(dt) {
    const rain = this.session.nature?.rain || 0, k = this.cycle ? this.daylight() : this.night ? 1 : 0;
    const key = Math.round(k * 50) + ':' + Math.round(rain * 20);
    if (key !== this.lightKey) { this.lightKey = key; this.blendLight(k, rain); }
    if (!this.rainLines) {
      const count = 1400, geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 6), 3));
      this.rainLines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xc8d6e0, transparent: true, opacity: .5, depthWrite: false }));
      this.rainLines.frustumCulled = false;
      this.rainDrops = Array.from({ length: count }, () => [Math.random(), Math.random() * 14, Math.random()]);
      this.scene.add(this.rainLines);
    }
    this.rainLines.visible = rain > .04;
    if (!this.rainLines.visible) return;
    const pos = this.rainLines.geometry.attributes.position.array, span = this.size * 3.2, [fx, fz] = this.focus, used = Math.round(this.rainDrops.length * Math.min(1, rain * 1.2));
    for (let i = 0; i < this.rainDrops.length; i++) {
      const d = this.rainDrops[i];
      d[1] -= dt * 22;
      if (d[1] < 0) { d[1] += 14; d[0] = Math.random(); d[2] = Math.random(); }
      const x = fx + (d[0] - .5) * span, z = -(fz + (d[2] - .5) * span), y = i < used ? d[1] : -50;
      pos.set([x, y, z, x + .12, y + .7, z - .05], i * 6);
    }
    this.rainLines.geometry.attributes.position.needsUpdate = true;
    this.rainLines.material.opacity = .25 + rain * .35;
  }
  /** 0 at noon, 1 deep in the night: dawn and dusk are short, as near the equator. Each cycle lasts four village days. */
  daylight() {
    const v = this.session.village, t = ((v.day + v.clock / DAY) / 4) % 1;
    const sun = Math.sin(t * Math.PI * 2);
    return clamp(.5 - sun * 1.6, 0, 1);
  }
  blendLight(k, rain) {
    const mix = (a, b) => { const ca = new THREE.Color(a), cb = new THREE.Color(b); return ca.lerp(cb, k); };
    const d = LIGHT.day, n = LIGHT.night, grey = new THREE.Color(0x7c8790);
    this.scene.background.copy(mix(d.sky, n.sky).lerp(grey, rain * .5 * (1 - k * .7)));
    this.ambient.color.copy(mix(d.up, n.up)); this.ambient.groundColor.copy(mix(d.down, n.down));
    this.sun.color.copy(mix(d.sun, n.sun));
    this.sun.intensity = (d.power + (n.power - d.power) * k) * Math.PI * (1 - rain * .38);
    const pitch = (d.angles[0] + (n.angles[0] - d.angles[0]) * k) * RAD, yaw = (d.angles[1] + ((n.angles[1] - d.angles[1] + 540) % 360 - 180) * k) * RAD;
    this.sunDirection = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  }
  drawSoldiers(dt) {
    const { army, map } = this.session, seen = new Set();
    for (const s of army.soldiers) {
      seen.add(s.id);
      let w = this.troops.get(s.id);
      if (!w) this.troops.set(s.id, w = { yaw: s.yaw, key: 'soldier:' + (s.def.ruler && this.session.leader?.female ? 'ratu' : s.kind), scale: s.def.ruler ? 1.2 : s.kind === 'bhayangkara' ? 1.12 : 1 });
      const turn = ((s.yaw - w.yaw + 540) % 360 + 360) % 360 - 180;
      w.yaw += turn * (1 - Math.exp(-14 * dt));
      const cx = Math.floor(s.x), cy = Math.floor(s.y), level = s.l ? army.paths.top(cx, cy) : army.paths.stairs(cx, cy) ? .72 : footHeight(map, cx, cy);
      w.h = w.h === undefined ? level : w.h + (level - w.h) * (1 - Math.exp(-9 * dt));
      let x = s.x, z = s.y, y = w.h, lean = 0;
      this.heights.set(s, w.h);
      const since = s.def.interval - s.timer;
      if (s.target && !s.path && since < .25) { const push = Math.sin(since / .25 * Math.PI); if (s.def.ranged) lean = -push * 8; else { x += Math.sin(s.yaw * RAD) * push * .2; z += Math.cos(s.yaw * RAD) * push * .2; lean = push * 12; } }
      else if (s.path) y += Math.abs(Math.sin(this.time * 10 + s.id * 1.7)) * .06;
      Object.assign(w, { x, y, z });
      this.put(this.actors, w.key, x, y, z, w.yaw, w.scale, w.scale, lean);
    }
    for (const id of this.troops.keys()) if (!seen.has(id)) this.troops.delete(id);
  }

  ping(x, z, color, y = 0) { this.pings.push({ x, z, y, color, t: 0 }); }
  /** Rings under selected soldiers, their posts, and a pulse where an order was given. */
  drawMarks(dt) {
    const m = this.marks, { map } = this.session;
    m.begin();
    for (const s of this.selected) {
      const y = (this.heights.get(s) ?? 0) + .05, post = s.post[2] ? this.session.army.paths.top(s.post[0], s.post[1]) : footHeight(map, s.post[0], s.post[1]);
      m.ring(s.x, s.y, y, .4, .07, [1, .95, .55, .95], 16);
      if (s.march || s.path) m.diamond(s.post[0] + .5, s.post[1] + .5, post + .07, .16, [1, .95, .55, .7]);
      if (s.order) m.ring(s.order.x, s.order.y, (this.heights.get(s.order) ?? 0) + .07, .5, .07, [1, .3, .2, .9], 16);
    }
    this.pings = this.pings.filter(p => {
      p.t += dt;
      const k = p.t / .5;
      if (k < 1) m.ring(p.x, p.z, p.y + .08, .9 - k * .6, .12, [...p.color, 1 - k * .5], 24);
      return k < 1;
    });
    m.end();
  }

  /** How high an attacker stands: on the ground, on a ladder or on top of the wall. */
  attackerHeight(a) {
    const { map } = this.session, from = a.top ? 1.45 : groundHeight(map, a.cx, a.cy);
    if (!a.next || (!a.top && !a.climbing)) return from;
    const t = 1 - Math.min(1, distance(a.x, a.y, a.next[0] + .5 + a.ox, a.next[1] + .5 + a.oy));
    if (a.climbing) return from + (1.45 - from) * clamp((t - .1) / .5, 0, 1);
    const to = map.structure(...a.next)?.kind === 'wall' ? 1.45 : groundHeight(map, ...a.next), k = clamp((t - .45) / .3, 0, 1);
    return from + (to - from) * k * k;
  }
  drawLadders() {
    const { siege } = this.session;
    this.leaning.clear();
    for (const l of siege.ladders.values()) {
      if (l.belfry) continue;
      const dx = l.x - l.fx, dy = l.y - l.fy, yaw = yawOf(dx, dy), push = l.push / 2.4, at = { x: l.fx + .5 + dx * .12, y: groundHeight(this.session.map, l.fx, l.fy), z: l.fy + .5 + dy * .12, yaw };
      this.leaning.set((l.x + .5) + ',' + (l.y + .5), at);
      this.put(this.actors, 'ladder', at.x, at.y, at.z, yaw, 1, 1, 13 - push * push * 16 + (push ? Math.sin(this.time * 22) * 1.5 : 0));
    }
  }

  drawAttackers(dt) {
    this.drawLadders();
    const { siege, map } = this.session, seen = new Set();
    for (const a of siege.attackers) {
      seen.add(a.id);
      let w = this.walkers.get(a.id);
      if (!w) this.walkers.set(a.id, w = { yaw: a.yaw });
      // Crews drop their gear and fight on with spears.
      w.kind = a.docked ? 'docked' : a.def.kind;
      const turn = ((a.yaw - w.yaw + 540) % 360 + 360) % 360 - 180;
      w.yaw += turn * (1 - Math.exp(-14 * dt));
      const ram = w.kind === 'ram', heavy = ram || w.kind === 'catapult' || w.kind === 'belfry' || w.kind === 'docked';
      let x = a.x, z = a.y, y = this.attackerHeight(a);
      this.heights.set(a, y);
      if (w.kind === 'catapult') {
        // The beam whips over when a stone leaves, then is winched back down.
        const since = a.def.reload - a.timer, pitch = !a.aim ? -62 : since < .22 ? -62 + since / .22 * 100 : Math.max(-62, 38 - (since - .22) * 42);
        this.put(this.actors, 'arm', x, y + 1.14, z, w.yaw, 1, 1, pitch);
      } else if ((a.target || a.foe) && !(w.kind === 'bow' && a.foe) && w.kind !== 'docked') {
        const swing = Math.max(0, Math.sin(this.time * (ram ? 3.5 : 8) + a.id)) * (ram ? .28 : .12);
        x += Math.sin(a.yaw * RAD) * swing; z += Math.cos(a.yaw * RAD) * swing;
      } else if (!heavy && a.next) y += Math.abs(Math.sin(this.time * 9 + a.id * 1.7)) * .07;
      Object.assign(w, { x, y, z });
      this.put(this.actors, 'attacker:' + w.kind + (a.owner ? ':' + a.owner.id : a.skin ? ':' + a.skin : ''), x, y, z, w.yaw, a.def.kind === 'lord' ? 1.15 : 1);
    }
    for (const [id, w] of this.walkers) if (!seen.has(id)) { this.walkers.delete(id); w.time = 0; this.corpses.push(w); }
    this.corpses = this.corpses.filter(c => {
      c.time += dt;
      this.put(this.actors, c.key || 'attacker:' + c.kind, c.x, c.y - Math.max(0, c.time - .9) * .6, c.z, c.yaw, 1, 1, -85 * Math.min(1, c.time / .3));
      return c.time < 1.6;
    });
  }

  drawProjectiles() {
    for (const p of this.session.siege.projectiles) {
      const end = p.stone ? .9 : .4 + (p.target && this.heights.get(p.target) || 0);
      const span = Math.hypot(p.x1 - p.x0, p.h0 - end, p.y1 - p.y0) * (p.splash ? .22 : .1);
      const at = t => [p.x0 + (p.x1 - p.x0) * t, p.h0 + (end - p.h0) * t + 4 * span * t * (1 - t), p.y0 + (p.y1 - p.y0) * t];
      const t = Math.min(1, p.time / p.duration), a = at(t), b = at(t + .03), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      this.put(this.actors, p.stone ? 'stone' : p.splash ? 'ball' : 'arrow', a[0], a[1], a[2], yawOf(dx, dz), 1, 1, -Math.atan2(dy, Math.hypot(dx, dz)) / RAD);
    }
  }

  drawDebris(dt) {
    this.debris = this.debris.filter(d => {
      d.life -= dt; if (!d.rise) d.vy -= 12 * dt; d.angle += d.spin * dt;
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.y < .05) { d.y = .05; d.vx *= .5; d.vz *= .5; d.vy *= -.3; }
      if (d.life > 0) this.put(this.actors, 'chunk:' + d.color, d.x, d.y, d.z, d.angle, d.size * Math.min(1, d.life * 3), undefined, d.angle);
      return d.life > 0;
    });
  }

  drawRoutes() {
    const { siege, map, castle } = this.session, visible = this.showRoutes && siege.phase === 'peace' && !this.session.war;
    if (visible && this.routesDirty) {
      this.routesDirty = false;
      this.routes.begin();
      const marked = new Set();
      for (const route of siege.routes()) for (const [x, y] of route) {
        const s = map.structure(x, y);
        if (!s || s.def.passable) { this.routes.diamond(x + .5, y + .5, .06, .24, [.98, .8, .25, .85]); continue; }
        if (s === castle.keraton || marked.has(s)) continue;
        marked.add(s);
        this.routes.box(s.cx, s.cy, s.sx + .1, s.sy + .1, s.def.tall + .1, [.92, .12, .1, .42]);
      }
      // Where the torch bearers are headed, when the next wave has any.
      if (Siege.raiders(siege.wave + 1) && castle.structures.some(s => s.def.village)) for (const route of siege.routes('raider').slice(0, 1)) for (const [x, y] of route) {
        const s = map.structure(x, y);
        if (!s || s.def.passable) this.routes.diamond(x + .5, y + .5, .07, .2, [1, .45, .12, .95]);
        else if (!marked.has(s)) { marked.add(s); this.routes.box(s.cx, s.cy, s.sx + .1, s.sy + .1, s.def.tall + .1, [1, .45, .1, .4]); }
      }
      this.routes.end();
    }
    this.routes.mesh.visible = visible && this.routes.p.length > 0;
  }

  drawBars() {
    const { castle, siege } = this.session, b = this.bars, yaw = this.yaw * RAD, unit = this.size * 2 / this.h;
    b.begin();
    const bar = (x, y, z, width, value, color) => {
      const px = (dx, dy) => [x + Math.cos(yaw) * dx * unit, y + dy * unit / Math.cos(this.pitch * RAD), z - Math.sin(yaw) * dx * unit];
      const box = (l, r, t, d, c) => b.quad(px(l, t), px(r, t), px(r, d), px(l, d), c);
      box(-width / 2 - 1, width / 2 + 1, 3.5, -3.5, [0, 0, 0, .65]);
      box(-width / 2, -width / 2 + width * clamp(value, 0, 1), 2.5, -2.5, color);
    };
    for (const s of castle.structures) if (s.health < 1 && s.kind !== 'trap' && s.kind !== 'keraton')
      bar(s.cx, s.def.tall + .25, s.cy, 34, s.health, s.health > .6 ? TEAM.good : s.health > .3 ? TEAM.mid : TEAM.bad);
    for (const r of this.session.rivals) for (const s of r.castle.structures) if (s.health < 1 && s.kind !== 'trap')
      bar(s.cx, s.def.tall + .25, s.cy, s.kind === 'keraton' ? 50 : 34, s.health, TEAM.rival);
    // An exclamation mark over any workplace that stands still.
    const { village } = this.session, blink = .75 + Math.sin(this.time * 4) * .25;
    for (const s of village.workplaces) {
      const p = village.worker(s);
      if ((p && !p.stuck) || (castle.unlimited && s.def.weapon)) continue;
      const at = (dx, dy) => [s.cx + Math.cos(yaw) * dx * unit, s.def.tall + .35 + dy * unit / Math.cos(this.pitch * RAD), s.cy - Math.sin(yaw) * dx * unit];
      const box = (l, r, t, d, c) => b.quad(at(l, t), at(r, t), at(r, d), at(l, d), c);
      box(-9, 9, 28, -2, [.16, .1, .05, .85]);
      box(-2.5, 2.5, 24, 9, [1, .8, .3, blink]); box(-2.5, 2.5, 6, 1.5, [1, .8, .3, blink]);
    }
    for (const s of this.session.army.soldiers) if (s.hp < s.def.hp || this.selected.has(s)) bar(s.x, 1.3 + (this.heights.get(s) ?? 0), s.y, 24, s.hp / s.def.hp, TEAM.mine);
    for (const a of siege.attackers) if (a.hp < a.maxHp) bar(a.x, ({ ram: 1.6, catapult: 2.2, belfry: 3.2 }[a.def.kind] || 1.25) + (this.heights.get(a) ?? 0), a.y, 24, a.hp / a.maxHp, TEAM.foe);
    b.end();
  }

  /** Builds every model again, from the library where it has them. */
  /** A structure on or beside water: the smoothed bank under it changes when it is built or goes. */
  byWater(s) {
    const map = this.session.map;
    return s.cells().some(([x, y]) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const t = map.inside(x + dx, y + dy) && map.at(x + dx, y + dy); if (t === RIVER || t === FORD || t === SEA || t === MARSH) return true; } return false; });
  }
  resetModels() { this.scenery.reset(); this.actors.reset(); this.fine.clear(); this.fineQueue.clear(); this.sceneryDirty = true; }

  // ---------------------------------------------------------------- Detail by distance

  /** The map area the camera sees, [x0, y0, x1, y1] in map cells, for ground from just below the water up to tower tops. */
  visibleRect() {
    const c = this.camera, out = [Infinity, Infinity, -Infinity, -Infinity], a = this.rayA, b = this.rayB;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      a.set(sx, sy, -1).unproject(c); b.set(sx, sy, 1).unproject(c);
      if (Math.abs(b.y - a.y) < 1e-6) return null;
      for (const h of [-0.6, 5.5]) {
        const t = (h - a.y) / (b.y - a.y), x = a.x + (b.x - a.x) * t, z = -(a.z + (b.z - a.z) * t);
        out[0] = Math.min(out[0], x); out[1] = Math.min(out[1], z); out[2] = Math.max(out[2], x); out[3] = Math.max(out[3], z);
      }
    }
    return out.every(Number.isFinite) ? out : null;
  }
  /**
   * window: the area drawn (the view, plus room for shadows cast into it), in steps of 8 cells so the
   * still scenery is laid out again only now and then while panning. nearRect: where models are drawn
   * in close-up detail, only when zoomed in on the high setting.
   */
  updateWindow() {
    const r = this.visibleRect(), snap = (v, k, up) => (up ? Math.ceil(v / k) : Math.floor(v / k)) * k;
    const win = r && [snap(r[0] - 6, 8), snap(r[1] - 6, 8), snap(r[2] + 6, 8, true), snap(r[3] + 6, 8, true)];
    const fine = r && this.quality === 'high' && this.size <= FINE_SIZE ? [snap(r[0] - 1, 4), snap(r[1] - 1, 4), snap(r[2] + 1, 4, true), snap(r[3] + 1, 4, true)] : null;
    const trees = !!fine && this.size <= TREE_FINE_SIZE, grass = !!fine && this.size <= GRASS_SIZE, key = JSON.stringify([win, fine, trees, grass]);
    if (key === this.windowKey) return;
    this.windowKey = key; this.window = win; this.nearRect = fine; this.treesFine = trees; this.grassNear = grass; this.sceneryDirty = true;
  }
  /** The close-up version of a model when it is ready; until then the usual one, and it is queued to be built. */
  fineKey(key) {
    if (this.fine.has(key)) return key + FINE_MARK;
    if (!(ModelLibrary.active && ModelLibrary.meshFor(key))) this.fineQueue.add(key);
    return key;
  }
  /** Builds queued close-up models for up to `ms` milliseconds a frame, so zooming in never stalls. */
  buildFine(ms) {
    if (!this.fineQueue.size) return;
    const start = performance.now(), keep = ModelBuilder.detail;
    ModelBuilder.detail = 2;
    try {
      for (const key of this.fineQueue) {
        this.fineQueue.delete(key);
        this.fine.set(key, this.geometryFor(key));
        if (performance.now() - start > ms) break;
      }
    } finally { ModelBuilder.detail = keep; }
    this.sceneryDirty = true;
  }
  /** A picture of one building for the menu, taken with the game's own light. */
  icons(kinds, size) {
    const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 60), out = {};
    const light = new THREE.DirectionalLight(0xfff4e0, 2.9);
    light.position.set(2.5, 8.5, 6);
    scene.add(new THREE.HemisphereLight(0x9aa0a0, 0x5a5048, Math.PI), light);
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(size, size, false);
    this.renderer.setClearColor(0, 0);
    for (const kind of kinds) {
      const mesh = new THREE.Mesh(toGeometry(ModelLibrary.icon(kind) || Models.Icon(kind)), this.flat);
      if (kind.startsWith('troop:')) mesh.geometry.rotateY(-155 * RAD);
      scene.add(mesh);
      camera.position.set(20, 19, 20); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
      const box = new THREE.Box3(), v = new THREE.Vector3(), p = mesh.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(camera.matrixWorldInverse));
      const cx = (box.min.x + box.max.x) / 2, cy = (box.min.y + box.max.y) / 2, r = Math.max(box.max.x - box.min.x, box.max.y - box.min.y) * .54;
      Object.assign(camera, { left: cx - r, right: cx + r, top: cy + r, bottom: cy - r }); camera.updateProjectionMatrix();
      this.renderer.render(scene, camera);
      const copy = out[kind] = document.createElement('canvas');
      copy.width = copy.height = size;
      copy.getContext('2d').drawImage(this.canvas, 0, 0);
      scene.remove(mesh); mesh.geometry.dispose();
    }
    this.w = 0;
    return out;
  }
}
