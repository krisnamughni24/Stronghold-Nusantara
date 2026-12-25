// ---------- Models. Converted from ModelLibrary.cs: one unit is one cell, origin at the footprint centre.
const PALETTE = {
  Brick: 0xb4553a, BrickDark: 0x8f3f2b, BrickLight: 0xc96f4e, Stone: 0x8c8a84, StoneDark: 0x67665f, Wood: 0x8a5a34,
  WoodDark: 0x5a3820, Bamboo: 0xc9ae62, BambooDark: 0x9c8342, Thatch: 0x3e342c, RoofTile: 0x8a4830, Gold: 0xe3b341,
  Bronze: 0xa87b3e, Iron: 0x4b4f55, Skin: 0xa8734a, ClothGuard: 0xd8a628, ClothRaider: 0x2f5d73, ClothPale: 0xe9dfc8,
  Banner: 0xc2272d, Leaf: 0x3f7a3a, LeafLight: 0x5c9647, PalmLeaf: 0x6a9a3c, Trunk: 0x6e5136, Rock: 0x7d7a72,
  RockLight: 0x97938a, GrassA: 0x86a94f, GrassB: 0x7fa249, Soil: 0x8b6a45, Sand: 0xc8b27c, Water: 0x3f86a6,
  Shallows: 0x73afbe, MoatWater: 0x3a7590, PaddyWater: 0x8db7a8, PaddyGreen: 0x9dbf3b,
  GrassLush: 0x6f9a45, GrassPale: 0x9db85e, GrassAsh: 0x667f3f, DryA: 0xcbb673, DryB: 0xc0aa66, DryC: 0xb19b5b, SandWet: 0xbfa877,
  SeaDeep: 0x2b6a8f, SeaShallow: 0x4d9ab2, Marsh: 0x687b43, MarshWater: 0x5b7c6c, Lava: 0xe24a1f, Ash: 0x4b423a, RockDark: 0x5f5c56,
  Pine: 0x2e5c3b, PineLight: 0x417850, Mangrove: 0x3b6532, Mango: 0xf0a22c, Banana: 0xd8cb3c, FishScale: 0xa8bccb, Reed: 0xa39a4c,
  Flower: 0xe2618e, FlowerYellow: 0xf2c94c, Shrub: 0x8f8a45,
  Ore: 0x8e4f30, OreLight: 0xb0673a, Nira: 0xe6dcc0, Jar: 0x9a5a3a, Water2: 0x4f93ad, Frangipani: 0xf6efe0, BannerWhite: 0xf2ede2,
  Horse: 0x6b4426, HorseDark: 0x3a2516, Deer: 0x8a5d34, DeerLight: 0xc9a576, Banteng: 0x3b2a22, Monkey: 0x7d7468, Cotton: 0xf4f1ea, Salt: 0xf2f4f2, Egg: 0xefe6cf, Duck: 0xb79a6a, Meat: 0x9a3b2e, Cloth2: 0x2e4f8c,
  Eye: 0x1c1410, Hair: 0x201a16, FurPale: 0xe4dccb,
  Straw: 0xdcc26a, Clay: 0xa0694a, Ember: 0xff8a2b, ClothFarm: 0x3f7d55, ClothIdle: 0x47688c, RaiderRed: 0x8e2430
};

// Each rival lord's two banner colours, as palette entries named after the lord.
for (const id in LORDS) LORDS[id].colors.forEach((hex, i) => { PALETTE[`Lord_${id}_${i}`] = parseInt(hex.slice(1), 16); });
for (const id in SKINS) SKINS[id].colors.forEach((hex, i) => { PALETTE[`Lord_${id}_${i}`] = parseInt(hex.slice(1), 16); });
// Team colours in the model library: the owner's two colours are filled in when a model is drawn.
PALETTE.Team_A = PALETTE.Banner; PALETTE.Team_B = PALETTE.Gold;
const RAD = Math.PI / 180;

/**
 * Assembles models from tapered boxes and tapered cylinders. Recipes use Unity's axes (z is north);
 * triangles are stored with z mirrored, which is three.js's convention.
 * With detail 1, boxes get rounded edges and cylinders get more sides and smooth shading;
 * detail 0 is the original blocky look, kept for the low quality setting.
 */
class ModelBuilder {
  /**
   * mesh: p positions, n normals, c colours (three numbers per corner), m the palette name of each triangle,
   * g the long axis of the part each corner belongs to (wood grain, bamboo, cloth folds; zero for lumps).
   */
  constructor() { this.mesh = { p: [], n: [], c: [], m: [], g: [] }; this.offset = [0, 0, 0]; this.yaw = 0; this.soft = 1; }
  At(x, y, z, yaw = 0) { this.offset = [x, y, z]; this.yaw = yaw; return this; }
  Append(other, dx) {
    for (let i = 0; i < other.p.length; i++) { this.mesh.p.push(other.p[i] + (i % 3 ? 0 : dx)); this.mesh.n.push(other.n[i]); this.mesh.c.push(other.c[i]); this.mesh.g.push(other.g?.[i] || 0); }
    if (other.m) this.mesh.m.push(...other.m);
    return this;
  }
  Box(color, x, y, z, sx, height, sz, yaw = 0, tilt = 0) { return this.Taper(color, x, y, z, sx, sz, sx, sz, height, yaw, tilt); }
  Taper(color, x, y, z, bx, bz, tx, tz, height, yaw = 0, tilt = 0) {
    const wx = Math.max(bx, tx), wz = Math.max(bz, tz);
    // Close up, the bare legs and arms of people are shaped limbs with feet and hands instead of blocks.
    if (ModelBuilder.detail >= 2 && this.soft > 1 && color === 'Skin' && !tilt && !this.limb) {
      if (y === 0 && height <= 0.3) return this.Leg(x, z, Math.min(bx, tx), Math.min(bz, tz), height, yaw);
      if (y > 0.2 && height > 1.8 * Math.max(wx, wz) && Math.max(wx, wz) < 0.09) return this.Arm(x, y, z, height);
    }
    // And the legs of animals taper from the body down to the foot.
    if (ModelBuilder.detail >= 2 && this.soft > 1 && color !== 'Skin' && !tilt && !this.limb && y === 0 && height > 2.5 * Math.max(wx, wz) && Math.max(wx, wz) <= 0.1) {
      this.limb = true; this.Round(color, x, 0, z, Math.min(wx, wz) * 0.4, Math.max(wx, wz) * 0.55, height, 12, yaw); this.limb = false;
      return this;
    }
    GRAIN = this.axis(height >= wx && height >= wz ? [0, 1, 0] : wx >= wz ? [1, 0, 0] : [0, 0, 1], yaw, tilt);
    const out = this.taper(color, x, y, z, bx, bz, tx, tz, height, yaw, tilt);
    GRAIN = null;
    return out;
  }
  taper(color, x, y, z, bx, bz, tx, tz, height, yaw, tilt) {
    const ring = (w, d, h) => [[-w / 2, h, -d / 2], [w / 2, h, -d / 2], [w / 2, h, d / 2], [-w / 2, h, d / 2]];
    const small = Math.min(Math.max(bx, tx), Math.max(bz, tz));
    if (!ModelBuilder.detail || this.lite || Math.min(small, height) < 0.03) return this.convex(color, ring(bx, bz, 0), ring(tx, tz, height), [x, y, z], yaw, tilt);
    // Close up, the torsos, skirts, caps and bodies of people and animals are oval and a little full in the middle.
    if (ModelBuilder.detail >= 2 && this.soft > 1 && !this.limb && Math.min(bx, bz, tx, tz) >= 0.1 && height >= 0.05) {
      const oval = (w, d, h) => Array.from({ length: 20 }, (_, i) => { const a = Math.PI * 2 * (i + .5) / 20; return [Math.cos(a) * w / 2, h, Math.sin(a) * d / 2]; });
      const size = h => [bx + (tx - bx) * h / height, bz + (tz - bz) * h / height], b = Math.min(0.06, height * 0.3, Math.min(tx, tz) * 0.3);
      const rings = [oval(bx, bz, 0)];
      for (const t of [0.3, 0.6]) { const [w, d] = size(height * t); rings.push(oval(w * 1.04, d * 1.05, height * t)); }
      const [w, d] = size(height - b);
      rings.push(oval(w, d, height - b), oval(Math.max(0.01, tx - 2 * b), Math.max(0.01, tz - 2 * b), height));
      return this.rings(color, rings, [x, y, z], yaw, tilt, true, [false, true]);
    }
    // Corners cut and the top edge rounded over; the normals blend across the cuts, so they read as soft edges.
    // soft > 1 (people and animals): much rounder corners, nearly oval.
    const s = this.soft, cap = s > 1 ? 0.42 : 0.3, c = Math.min(0.045 * s, small * 0.16 * s);
    const cut = (w, d, h, inset = 0) => {
      w = Math.max(0, w - 2 * inset); d = Math.max(0, d - 2 * inset);
      const k = Math.min(c, Math.min(w, d) * cap), P = ring(w, d, h), out = [], arc = ModelBuilder.detail >= 2;
      for (let i = 0; i < 4; i++) {
        const p = P[i], dirs = [P[(i + 3) % 4], P[(i + 1) % 4]].map(o => { const dx = o[0] - p[0], dz = o[2] - p[2], l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; });
        out.push([p[0] + dirs[0][0] * k, h, p[2] + dirs[0][1] * k]);
        // Close up, each corner is a quarter circle rather than a single cut.
        if (arc) { const m = k * (1 - Math.SQRT1_2); out.push([p[0] + (dirs[0][0] + dirs[1][0]) * m, h, p[2] + (dirs[0][1] + dirs[1][1]) * m]); }
        out.push([p[0] + dirs[1][0] * k, h, p[2] + dirs[1][1] * k]);
      }
      return out;
    };
    const size = h => [bx + (tx - bx) * h / height, bz + (tz - bz) * h / height];
    const tall = s > 1 ? 0.35 : 0.25, b = Math.min(c, height * tall, Math.min(tx, tz) * cap), b0 = Math.min(c, height * tall, Math.min(bx, bz) * cap);
    const ends = [!!tilt && b0 > 0.006, b > 0.006], rings = [];
    if (ends[0]) rings.push(cut(bx, bz, 0, b0), cut(...size(b0), b0)); else rings.push(cut(bx, bz, 0));
    if (ends[1]) rings.push(cut(...size(height - b), height - b), cut(tx, tz, height, b)); else rings.push(cut(tx, tz, height));
    return this.rings(color, rings, [x, y, z], yaw, tilt, true, ends, s > 1 ? 1 : 4);
  }
  Round(color, x, y, z, r0, r1, height, sides = 8, yaw = 0, tilt = 0) {
    GRAIN = this.axis([0, 1, 0], yaw, tilt);
    const out = this.round(color, x, y, z, r0, r1, height, sides, yaw, tilt);
    GRAIN = null;
    return out;
  }
  round(color, x, y, z, r0, r1, height, sides, yaw, tilt) {
    const ring = (r, h, n) => Array.from({ length: n }, (_, i) => { const a = Math.PI * 2 * (i + .5) / n; return [Math.cos(a) * r, h, Math.sin(a) * r]; });
    if (!ModelBuilder.detail || this.lite || sides <= 4) return this.convex(color, ring(r0, 0, sides), ring(r1, height, sides), [x, y, z], yaw, tilt);
    const big = Math.max(r0, r1), n0 = Math.max(sides, big < .05 ? 7 : big < .12 ? 10 : big < .3 ? 14 : big < .6 ? 18 : 24);
    const n = ModelBuilder.detail >= 2 ? (big < .05 ? Math.min(n0, 12) : Math.round(n0 * 1.6)) : n0;
    const at = h => r0 + (r1 - r0) * h / height;
    const s = this.soft, b = Math.min(0.04 * s, r1 * (s > 1 ? 0.42 : 0.3), height * 0.25 * Math.min(s, 1.4)), b0 = Math.min(0.04 * s, r0 * (s > 1 ? 0.42 : 0.3), height * 0.25 * Math.min(s, 1.4));
    const ends = [!!tilt && b0 > 0.006, b > 0.006], rings = [];
    if (ends[0]) rings.push(ring(r0 - b0, 0, n), ring(at(b0), b0, n)); else rings.push(ring(r0, 0, n));
    if (ends[1]) rings.push(ring(at(height - b), height - b, n), ring(r1 - b, height, n)); else rings.push(ring(r1, height, n));
    return this.rings(color, rings, [x, y, z], yaw, tilt, true, ends);
  }
  /**
   * A rounded lump around a slightly noisy sphere: foliage (smooth) or stone (faceted).
   * y is its lowest point, like the other parts; rough is how far the surface wanders (0 is an even ellipsoid).
   */
  Blob(color, x, y, z, rx, ry, rz, seed = 0, rough = 0.14, faceted = false, yaw = 0) {
    const fine = ModelBuilder.detail >= 2 && !this.lite, big = Math.max(rx, ry, rz);
    const crown = fine && !faceted && FOLIAGE.test(color) && Math.min(rx, rz) > 0.18;
    // Close up, finer spheres for larger parts; eyes, noses and hands stay small and light. A crown is mostly hidden by its clumps.
    this.blob(color, x, y, z, rx, ry, rz, seed, rough, faceted, yaw, !fine ? (ModelBuilder.detail ? 1 : 0) : crown ? 1 : big < 0.035 ? 0 : big < 0.07 ? 1 : 2);
    // Close up, a crown of leaves is a cloud of smaller clumps instead of one smooth lump.
    if (crown) {
      const count = Math.min(12, Math.round(6 + 18 * rx * rz)), rnd = i => noise3(seed * 7.3 + i * 1.91, i * 0.37, seed);
      for (let i = 0; i < count; i++) {
        const a = (i * 137.5 + seed * 40) * RAD, up = 0.15 + 0.85 * ((i + 0.5) / count) ** 0.8, ring = Math.sqrt(1 - up * up);
        const d = [Math.cos(a) * ring, up * 0.9 + 0.05, Math.sin(a) * ring], size = (0.2 + 0.12 * rnd(i)) * Math.min(rx, rz);
        const cx = d[0] * rx * 0.9, cz = d[2] * rz * 0.9, cy = ry + d[1] * ry * 0.92 - size * 0.8;
        this.blob(i % 3 ? color : (color === 'Leaf' ? 'LeafLight' : color), x + cx, y + cy, z + cz, size, size * 0.8, size, seed * 13 + i, 0.2, false, yaw, 1);
      }
    }
    return this;
  }
  blob(color, x, y, z, rx, ry, rz, seed, rough, faceted, yaw, level) {
    const { v, f } = icosphere(level);
    const P = v.map(([a, b, c]) => {
      let k = rough ? 1 + rough * (noise3(a * 1.6 + seed * 3.1, b * 1.6 + seed * 1.7, c * 1.6 - seed * 2.3) * 2 - 1) : 1;
      // Finer shapes get a second, smaller wobble: chipped stone, uneven lumps.
      if (level >= 2 && rough) k += rough * 0.45 * (noise3(a * 4.3 - seed, b * 4.3 + seed * 2.1, c * 4.3 + 5) * 2 - 1);
      return this.place([a * rx * k, ry + b * ry * k, c * rz * k], [x, y, z], yaw, 0);
    });
    const center = this.place([0, ry, 0], [x, y, z], yaw, 0);
    if (faceted || !ModelBuilder.detail) { for (const [i, j, k] of f) this.face(P[i], P[j], P[k], center, color); return this; }
    const N = P.map(() => [0, 0, 0]), tris = [];
    for (let [i, j, k] of f) {
      let n = cross(P[i], P[j], P[k]);
      if (n[0] * (P[i][0] - center[0]) + n[1] * (P[i][1] - center[1]) + n[2] * (P[i][2] - center[2]) < 0) { [j, k] = [k, j]; n = n.map(q => -q); }
      for (const q of [i, j, k]) for (let a = 0; a < 3; a++) N[q][a] += n[a];
      tris.push([i, j, k, n]);
    }
    for (const [i, j, k, n] of tris) pushTriangleN(this.mesh, P[i], P[j], P[k], unit(N[i], n), unit(N[j], n), unit(N[k], n), color);
    return this;
  }
  /** A head: an even ellipsoid filling the same space as the old six-sided one. */
  Head(color, x, y, z, r, height) {
    if (!ModelBuilder.detail) return this.Round(color, x, y, z, r, r * 0.95, height, 6);
    this.Blob(color, x, y, z, r * 1.04, height / 2, r * 1.08, 0, 0);
    if (ModelBuilder.detail < 2 || color !== 'Skin') return this;
    // Close up: eyes, nose, ears and hair. People face north (+z).
    for (const s of [-1, 1]) {
      this.Blob('Eye', x + s * r * 0.36, y + height * 0.5, z + r * 0.93, r * 0.13, r * 0.1, r * 0.08, 0, 0);
      this.Blob('Skin', x + s * r * 1.0, y + height * 0.36, z - r * 0.05, r * 0.13, r * 0.19, r * 0.1, 0, 0);
    }
    this.Blob('Skin', x, y + height * 0.3, z + r * 0.98, r * 0.12, r * 0.13, r * 0.13, 0, 0);
    this.Blob('Hair', x, y + height * 0.48, z - r * 0.1, r * 1.1, height * 0.29, r * 1.08, 5, 0.05);
    return this;
  }
  /** A leg with its foot, standing at x, z: a close-up stand-in for a block w wide, d deep and h tall. */
  Leg(x, z, w, d, h, yaw) {
    this.limb = true;
    this.Round('Skin', x, 0.03, z, w * 0.36, w * 0.5, h - 0.03, 12, yaw);
    this.Blob('Skin', x, 0, z + d * 0.14, w * 0.46, 0.02, d * 0.62, 0, 0, false, yaw);
    this.limb = false;
    return this;
  }
  /** A bare arm hanging from the shoulder, with its hand: a close-up stand-in for a thin block. */
  Arm(x, y, z, h) {
    this.limb = true;
    this.Round('Skin', x, y + h * 0.48, z, 0.025, 0.031, h * 0.52, 12);
    this.Round('Skin', x, y + 0.02, z + 0.006, 0.021, 0.026, h * 0.5, 12);
    this.Blob('Skin', x, y - 0.035, z + 0.01, 0.027, 0.028, 0.024, 0, 0.05);
    this.limb = false;
    return this;
  }
  convex(color, bottom, top, at, yaw, tilt) {
    const n = bottom.length, place = v => this.place(v, at, yaw, tilt), B = bottom.map(place), T = top.map(place);
    const center = [0, 1, 2].map(k => [...B, ...T].reduce((s, v) => s + v[k], 0) / (2 * n));
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.face(B[i], T[i], T[j], center, color); this.face(B[i], T[j], B[j], center, color); }
    for (let i = 1; i < n - 1; i++) { this.face(T[0], T[i], T[i + 1], center, color); this.face(B[0], B[i], B[i + 1], center, color); }
    return this;
  }
  /**
   * Rings of the same corner count stacked into one convex solid, capped at both ends.
   * smooth: normals blend around each ring, weighted toward the longer side (so cut corners round off, cylinders look round).
   * bevel: [bottom, top] whether the end band rounds over into its cap.
   * pow: how strongly the longer side wins the blend (1 shades a cut box almost like a cylinder).
   */
  rings(color, rings, at, yaw, tilt, smooth, bevel = [false, false], pow = 4) {
    const R = rings.map(r => r.map(v => this.place(v, at, yaw, tilt))), n = R[0].length, last = R.length - 1, all = R.flat();
    const center = [0, 1, 2].map(k => all.reduce((s, v) => s + v[k], 0) / all.length);
    const away = (v, from) => (v[0] * (from[0] - center[0]) + v[1] * (from[1] - center[1]) + v[2] * (from[2] - center[2]) < 0 ? v.map(q => -q) : v);
    const mean = ps => [0, 1, 2].map(k => ps.reduce((s, v) => s + v[k], 0) / ps.length);
    const cap = ring => {
      const v = [0, 0, 0];
      for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; v[0] += (a[1] - b[1]) * (a[2] + b[2]); v[1] += (a[2] - b[2]) * (a[0] + b[0]); v[2] += (a[0] - b[0]) * (a[1] + b[1]); }
      return unit(away(v, mean(ring)), away([0, 1, 0], mean(ring)));
    };
    const caps = [cap(R[0]), cap(R[last])], bands = [];
    for (let r = 0; r < last; r++) {
      const B = R[r], T = R[r + 1], Q = [], L = [];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, d1 = sub(T[j], B[i]), d2 = sub(T[i], B[j]);
        Q.push(unit(away([d1[1] * d2[2] - d1[2] * d2[1], d1[2] * d2[0] - d1[0] * d2[2], d1[0] * d2[1] - d1[1] * d2[0]], mean([B[i], B[j], T[i], T[j]])), caps[1]));
        L.push(Math.hypot(...sub(B[j], B[i])) + Math.hypot(...sub(T[j], T[i])));
      }
      const blend = i => { const a = (i + n - 1) % n, wa = L[a] ** pow, wb = L[i] ** pow; return unit([0, 1, 2].map(k => Q[a][k] * wa + Q[i][k] * wb), Q[i]); };
      const at = Array.from({ length: n }, (_, i) => (smooth ? blend(i) : null));
      bands.push({ Q, low: at, high: at });
    }
    // A bevel band starts with the normals of the band beside it and ends with its cap's.
    if (bevel[1] && last > 1) Object.assign(bands[last - 1], { low: bands[last - 2].high, high: bands[last - 1].Q.map(() => caps[1]) });
    if (bevel[0] && last > 1) Object.assign(bands[0], { low: bands[0].Q.map(() => caps[0]), high: bands[1].low });
    for (let r = 0; r < last; r++) {
      const B = R[r], T = R[r + 1], { Q, low, high } = bands[r];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, q = Q[i];
        // In a flat-shaded band each side keeps its own normal.
        const fb = k => (smooth ? low[k] : q), ft = k => (smooth ? high[k] : q);
        this.tri(B[i], T[i], T[j], fb(i), ft(i), ft(j), q, color);
        this.tri(B[i], T[j], B[j], fb(i), ft(j), fb(j), q, color);
      }
    }
    for (let i = 1; i < n - 1; i++) {
      this.tri(R[last][0], R[last][i], R[last][i + 1], caps[1], caps[1], caps[1], caps[1], color);
      this.tri(R[0][0], R[0][i], R[0][i + 1], caps[0], caps[0], caps[0], caps[0], color);
    }
    return this;
  }
  /** One triangle with its own corner normals, wound so its front faces along `front`. */
  tri(a, b, c, na, nb, nc, front, color) {
    const n = cross(a, b, c);
    if (n[0] * front[0] + n[1] * front[1] + n[2] * front[2] < 0) pushTriangleN(this.mesh, a, c, b, na, nc, nb, color);
    else pushTriangleN(this.mesh, a, b, c, na, nb, nc, color);
  }
  /** Every part is convex, so the side facing away from its centre is the front. */
  face(a, b, c, center, color) {
    const n = cross(a, b, c);
    if (n[0] * (a[0] - center[0]) + n[1] * (a[1] - center[1]) + n[2] * (a[2] - center[2]) < 0) pushTriangle(this.mesh, a, c, b, color);
    else pushTriangle(this.mesh, a, b, c, color);
  }
  /** A direction in the part's own axes turned into the model's (unit length). */
  axis(dir, yaw, tilt) { const o = this.place([0, 0, 0], [0, 0, 0], yaw, tilt), d = this.place(dir, [0, 0, 0], yaw, tilt); return unit(sub(d, o), [0, 1, 0]); }
  place([x, y, z], at, yaw, tilt) {
    const ct = Math.cos(tilt * RAD), st = Math.sin(tilt * RAD);
    const turn = (x, z, deg) => { const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return [x * c + z * s, z * c - x * s]; };
    [y, z] = [y * ct - z * st, y * st + z * ct];
    [x, z] = turn(x, z, yaw);
    [x, z] = turn(x + at[0], z + at[2], this.yaw);
    return [x + this.offset[0], y + at[1] + this.offset[1], z + this.offset[2]];
  }
}
/**
 * 0: the original blocky shapes. 1: rounded edges, smoother curves, organic foliage.
 * 2: close-up detail (used only near the camera): rounder corners and curves, clouds of leaf clumps, faces, hands and feet.
 */
ModelBuilder.detail = 1;
/** Leaf colours: crowns of these get leaf clumps close up. */
const FOLIAGE = /^(Leaf|LeafLight|Pine|PineLight|Mangrove|Shrub)$/;
function cross(a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** v scaled to length one; `fallback` (already unit length or not) when v has no length. */
function unit(v, fallback) {
  const l = Math.hypot(v[0], v[1], v[2]);
  if (l > 1e-9) return [v[0] / l, v[1] / l, v[2] / l];
  const f = Math.hypot(fallback[0], fallback[1], fallback[2]) || 1;
  return [fallback[0] / f, fallback[1] / f, fallback[2] / f];
}
/** A unit sphere from a subdivided icosahedron: v corners, f triangles. Cached per level. */
const icosphere = (() => {
  const cache = [];
  return level => {
    if (cache[level]) return cache[level];
    const t = (1 + Math.sqrt(5)) / 2;
    let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(p => unit(p, p));
    let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    for (let l = 0; l < level; l++) {
      const mid = new Map(), half = (a, b) => {
        const key = a < b ? a * 1e4 + b : b * 1e4 + a;
        if (!mid.has(key)) { mid.set(key, v.length); v.push(unit([(v[a][0] + v[b][0]) / 2, (v[a][1] + v[b][1]) / 2, (v[a][2] + v[b][2]) / 2], v[a])); }
        return mid.get(key);
      };
      f = f.flatMap(([a, b, c]) => { const ab = half(a, b), bc = half(b, c), ca = half(c, a); return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]]; });
    }
    return (cache[level] = { v, f });
  };
})();
/** Smooth value noise in 0..1, the same on every run. */
function noise3(x, y, z) {
  const hash = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), s = t => t * t * (3 - 2 * t);
  const u = s(x - xi), w = s(y - yi), q = s(z - zi), mix = (a, b, t) => a + (b - a) * t;
  const plane = k => mix(mix(hash(xi, yi, k), hash(xi + 1, yi, k), u), mix(hash(xi, yi + 1, k), hash(xi + 1, yi + 1, k), u), w);
  return mix(plane(zi), plane(zi + 1), q);
}
/** The long axis of the part being built, recorded with each corner; null for parts without one. */
let GRAIN = null;
const pushGrain = mesh => { if (mesh.g) { const g = GRAIN || [0, 0, 0]; for (let i = 0; i < 3; i++) mesh.g.push(g[0], g[1], -g[2]); } };
/** Corners clockwise from the front in Unity's axes. Mirroring z flips that, so two corners are swapped. */
function pushTriangle(mesh, a, b, c, color) {
  const n = cross(a, b, c), l = Math.hypot(...n);
  if (l < 1e-7) return;
  const hex = PALETTE[color], r = (hex >> 16) / 255, g = (hex >> 8 & 255) / 255, bl = (hex & 255) / 255;
  mesh.m?.push(color);
  pushGrain(mesh);
  for (const v of [a, c, b]) {
    mesh.p.push(v[0], v[1], -v[2]);
    mesh.n.push(n[0] / l, n[1] / l, -n[2] / l);
    mesh.c.push(r, g, bl);
  }
}
/** As pushTriangle, with a normal for each corner (smooth shading). */
function pushTriangleN(mesh, a, b, c, na, nb, nc, color) {
  const n = cross(a, b, c);
  if (Math.hypot(...n) < 1e-7) return;
  const hex = PALETTE[color], r = (hex >> 16) / 255, g = (hex >> 8 & 255) / 255, bl = (hex & 255) / 255;
  mesh.m?.push(color);
  pushGrain(mesh);
  for (const [v, w] of [[a, na], [c, nc], [b, nb]]) {
    mesh.p.push(v[0], v[1], -v[2]);
    mesh.n.push(w[0], w[1], -w[2]);
    mesh.c.push(r, g, bl);
  }
}
const pushQuad = (mesh, a, b, c, d, color) => { pushTriangle(mesh, a, b, c, color); pushTriangle(mesh, a, c, d, color); };

const Models = (() => {
const C = Object.fromEntries(Object.keys(PALETTE).map(k => [k, k]));
/** How much rounder people and animals are than buildings. */
const FIGURE = 2.4;
const figure = () => { const b = new ModelBuilder(); b.soft = FIGURE; return b; };
/** Two bare arms hanging at the sides of a torso: x is the shoulder offset, y where the arms end. */
function Arms(b, x, y) {
  if (!ModelBuilder.detail) return;
  if (ModelBuilder.detail >= 2) { for (const s of [-1, 1]) b.Arm(s * x, y, 0.01, 0.25); return; }
  for (const s of [-1, 1]) b.Round(C.Skin, s * x, y, 0.01, 0.03, 0.037, 0.25, 8, 0, 0);
}
const K = { Keraton: 'keraton', Palisade: 'palisade', BrickWall: 'wall', Gate: 'gate', ArcherTower: 'tower', CetbangBastion: 'bastion', Moat: 'moat', SpikeTrap: 'trap', House: 'house', Farm: 'farm', Logger: 'logger', Kiln: 'kiln', Store: 'store', Stage: 'stage', Barracks: 'barracks' };
const A = { Spearman: 'spear', Ram: 'ram', Raider: 'raider' };

function Structure(kind, mask, damageStage) {
  const b = new ModelBuilder();
  switch (kind) {
    case K.Keraton: Keraton(b, mask === 'team' ? 'team' : mask ? LORD_IDS[mask - 1] : null); break;
    case K.Palisade: Palisade(b, mask, damageStage); break;
    case K.BrickWall: BrickWall(b, mask, damageStage); break;
    case K.Gate: Gate(b, damageStage, mask === 1); break;
    case K.ArcherTower: ArcherTower(b, damageStage, mask === 1); break;
    case K.CetbangBastion: CetbangBastion(b, damageStage); break;
    case K.SpikeTrap: SpikeTrap(b); break;
    case K.House: House(b); break;
    case K.Farm: FarmHut(b); break;
    case K.Logger: LoggerHut(b); break;
    case K.Kiln: Kiln(b); break;
    case K.Store: Granary(b); break;
    case K.Stage: Stage(b); break;
    case K.Barracks: Barracks(b); break;
    case 'orchard': Orchard(b); break;
    case 'mine': Mine(b); break;
    case 'tapper': Tapper(b); break;
    case 'inn': Inn(b); break;
    case 'candi': Candi(b); break;
    case 'market': Market(b); break;
    case 'armory': Armory(b); break;
    case 'spears': Workshop(b, 'tombak'); break;
    case 'bows': Workshop(b, 'busur'); break;
    case 'smithy': Smithy(b); break;
    case 'garden': Garden(b); break;
    case 'pool': Pool(b); break;
    case 'dermaga': Dermaga(b); break;
    case 'stocks': Stocks(b); break;
    case 'watchtower': Watchtower(b, damageStage); break;
    case 'mangonel': MangonelPlatform(b); break;
    case 'stakes': Stakes(b, mask, damageStage); break;
    case 'saltpan': SaltPan(b); break;
    case 'cotton': CottonField(b); break;
    case 'weaver': Weaver(b); break;
    case 'duck': DuckPen(b); break;
    case 'hunter': HunterLodge(b); break;
    case 'well': Well(b); break;
    case 'statue': Statue(b); break;
    case 'pendopo': Pendopo(b); break;
    case 'cage': Cage(b); break;
    case 'shields': Workshop(b, 'tameng'); break;
    case 'stable': Stable(b); break;
    case 'fishery': Fishery(b); break;
    case 'stairs': Stairs(b); break;
    case 'bridge': Bridge(b, mask === 1); break;
    case K.Moat: break; // Moats are cut into the terrain mesh instead.
  }
  return b.mesh;
}
function Icon(kind) {
  if (kind === K.Moat) return MoatMarker();
  if (kind.startsWith('troop:')) return Soldier(kind.slice(6));
  const b = new ModelBuilder();
  const eastWest = (1 << 1) | (1 << 3);
  if (kind === K.BrickWall || kind === K.Palisade) {
    // Two pieces read as "wall"; a single one looks like a block.
    for (const x of [ -0.5, 0.5 ])
      b.Append(Structure(kind, eastWest, 0), x);
    return b.mesh;
  }
  if (kind === 'stairs') { b.Append(Structure(K.BrickWall, eastWest, 0), 0); b.At(0, 0, -1); Stairs(b); return b.mesh; }
  b.Append(Structure(kind, kind === K.ArcherTower ? 1 : 0, 0), 0);
  if (kind !== K.CetbangBastion) return b.mesh;
  b.At(0, 2.36, 0, 150);
  CetbangBarrel(b);
  return b.mesh;
}

function DamageStage(hpFraction) { return hpFraction > 0.66 ? 0 : hpFraction > 0.33 ? 1 : 2; }

function Has(mask, cardinal) { return (mask & (1 << cardinal)) !== 0; }

// ---------------------------------------------------------------- Walls

function BrickWall(b, mask, damage) {
  // Sides that touch another wall run flush to the cell edge; open sides step back a little,
  // so the stone plinth shows and corners read clearly.
  const inset = 0.07;
  const north = Has(mask, 0) ? 0.5 : 0.5 - inset;
  const east = Has(mask, 1) ? 0.5 : 0.5 - inset;
  const south = Has(mask, 2) ? 0.5 : 0.5 - inset;
  const west = Has(mask, 3) ? 0.5 : 0.5 - inset;
  const cx = (east - west) * 0.5;
  const cz = (north - south) * 0.5;
  const sx = east + west;
  const sz = north + south;

  b.Box(C.StoneDark, 0, 0, 0, 1, 0.16, 1);
  b.Box(C.Stone, 0, 0.16, 0, 1, 0.12, 1);

  if (damage === 2) {
    b.Box(C.Brick, cx, 0.28, cz, sx, 0.62, sz);
    b.Taper(C.BrickDark, cx - 0.12, 0.9, cz + 0.1, sx * 0.6, sz * 0.65, 0.2, 0.25, 0.35);
    Rubble(b);
    return;
  }

  b.Box(C.Brick, cx, 0.28, cz, sx, 0.5, sz);
  b.Box(C.BrickDark, cx, 0.78, cz, sx + 0.02, 0.07, sz + 0.02);
  b.Box(C.Brick, cx, 0.85, cz, sx, 0.5, sz);
  b.Box(C.BrickLight, cx, 1.35, cz, Math.min(1, sx + 0.08), 0.1, Math.min(1, sz + 0.08));

  for (let side = 0; side < 4; side++) {
    if (Has(mask, side)) continue;
    Merlon(b, side, -0.27);
    if (damage === 0) Merlon(b, side, 0.27);
  }
  if (damage === 1) Rubble(b);
}

function Merlon(b, side, along) {
  // Two steps, after the silhouette of Majapahit-era brick gates.
  const yaw = side * 90;
  b.At(0, 0, 0, yaw);
  b.Box(C.Brick, along, 1.45, 0.36, 0.34, 0.2, 0.2);
  b.Box(C.BrickLight, along, 1.65, 0.36, 0.2, 0.12, 0.16);
  b.At(0, 0, 0);
}

function Rubble(b) {
  b.Box(C.BrickDark, 0.36, 0.28, -0.4, 0.2, 0.12, 0.14, 25);
  b.Box(C.BrickLight, -0.38, 0.28, -0.42, 0.16, 0.1, 0.12, -35);
  b.Box(C.BrickDark, 0.42, 0.28, 0.34, 0.14, 0.1, 0.2, 60);
}

function Palisade(b, mask, damage) {
  const any = mask !== 0;
  const north = Has(mask, 0);
  const east = Has(mask, 1) || !any;
  const south = Has(mask, 2);
  const west = Has(mask, 3) || !any;

  Pole(b, 0, 0, 1.42, true);
  if (north) Arm(b, 0, damage);
  if (east) Arm(b, 90, damage);
  if (south) Arm(b, 180, damage);
  if (west) Arm(b, 270, damage);
}

function Arm(b, yaw, damage) {
  b.At(0, 0, 0, yaw);
  b.Box(C.BambooDark, 0, 0.42, 0.25, 0.24, 0.07, 0.5);
  if (damage < 2) b.Box(C.BambooDark, 0, 0.95, 0.25, 0.24, 0.07, 0.5);
  Pole(b, 0.02, 0.2, damage === 0 ? 1.22 : 0.95, damage === 0);
  Pole(b, -0.02, 0.4, damage === 2 ? 0.6 : 1.34, damage < 2);
  b.At(0, 0, 0);
}

function Pole(b, x, z, height, sharpened) {
  b.Round(C.Bamboo, x, 0, z, 0.095, 0.085, height, 6);
  if (sharpened) b.Round(C.ClothPale, x, height, z, 0.085, 0, 0.2, 6);
}

// ---------------------------------------------------------------- Towers and gate

function ArcherTower(b, damage, crewed) {
  b.Box(C.StoneDark, 0, 0, 0, 2, 0.22, 2);
  b.Box(C.Stone, 0, 0.22, 0, 1.92, 0.2, 1.92);
  b.Taper(C.Brick, 0, 0.42, 0, 1.78, 1.78, 1.6, 1.6, 1.25);
  b.Box(C.BrickDark, 0, 1.67, 0, 1.72, 0.12, 1.72);
  b.Taper(C.Brick, 0, 1.79, 0, 1.6, 1.6, 1.5, 1.5, 1.1);
  for (let side = 0; side < 4; side++) {
    // Narrow arrow slits.
    b.At(0, 0, 0, side * 90);
    b.Box(C.Thatch, 0, 2.05, 0.77, 0.16, 0.5, 0.06);
  }
  b.At(0, 0, 0);
  b.Box(C.BrickLight, 0, 2.89, 0, 1.7, 0.1, 1.7);
  b.Box(C.Stone, 0, 2.99, 0, 1.9, 0.14, 1.9);

  Parapet(b, 3.13, 0.86, damage);
  for (const x of [ -0.68, 0.68 ])
  for (const z of [ -0.68, 0.68 ])
    b.Box(C.WoodDark, x, 3.13, z, 0.12, 1.1, 0.12);

  // The watchman. An empty platform means a silent tower. Soldiers stand around him, at the cell centres.
  if (crewed) Archer(b, 0, 3.13, -0.08, 165);

  // Two-tiered thatched roof, like a meru.
  b.Taper(C.Thatch, 0, 4.2, 0, 2.2, 2.2, 0.9, 0.9, 0.55);
  b.Box(C.Wood, 0, 4.75, 0, 0.7, 0.16, 0.7);
  if (damage < 2) {
    b.Taper(C.Thatch, 0, 4.9, 0, 1.35, 1.35, 0.16, 0.16, 0.65);
    b.Round(C.Gold, 0, 5.55, 0, 0.1, 0, 0.34, 6);
  }
  if (damage > 0) BigRubble(b);
}

function CetbangBastion(b, damage) {
  b.Box(C.StoneDark, 0, 0, 0, 2, 0.24, 2);
  b.Taper(C.Stone, 0, 0.24, 0, 1.94, 1.94, 1.84, 1.84, 0.55);
  b.Taper(C.Brick, 0, 0.79, 0, 1.8, 1.8, 1.7, 1.7, 0.95);
  b.Box(C.BrickDark, 0, 1.74, 0, 1.82, 0.1, 1.82);
  b.Box(C.Stone, 0, 1.84, 0, 1.94, 0.16, 1.94);
  Parapet(b, 2.0, 0.86, damage);
  b.Round(C.WoodDark, 0, 2.0, 0, 0.34, 0.24, 0.36, 8);
  b.Round(C.StoneDark, 0.58, 2.0, 0.5, 0.1, 0.1, 0.12, 6);
  b.Round(C.StoneDark, 0.42, 2.0, 0.62, 0.1, 0.1, 0.12, 6);
  if (damage > 0) BigRubble(b);
}
function Barrel(crewed) {
  const b = new ModelBuilder();
  CetbangBarrel(b);
  // The gunner walks round with the gun.
  if (crewed) Gunner(b, 0.06, -0.36, -0.66);
  return b.mesh;
}

function CetbangBarrel(b) {
  b.Box(C.Wood, 0, -0.1, 0, 0.36, 0.18, 0.3);
  b.Round(C.Bronze, 0, 0.16, -0.45, 0.15, 0.12, 1.15, 8, 0, 84);
  b.Round(C.Gold, 0, 0.27, 0.6, 0.17, 0.17, 0.12, 8, 0, 84);
  b.Round(C.Gold, 0, 0.15, -0.5, 0.18, 0.18, 0.12, 8, 0, 84);
}

function Parapet(b, y, reach, damage) {
  for (let side = 0; side < 4; side++) {
    b.At(0, 0, 0, side * 90);
    b.Box(C.Brick, 0, y, reach, reach * 2, 0.2, 0.14);
    for (let i = -1; i <= 1; i++) {
      if (damage > 0 && (side + i) % 2 === 0) continue;
      b.Box(C.Brick, i * 0.62, y + 0.2, reach, 0.34, 0.18, 0.14);
      b.Box(C.BrickLight, i * 0.62, y + 0.38, reach, 0.2, 0.1, 0.12);
    }
  }
  b.At(0, 0, 0);
}

function BigRubble(b) {
  b.Box(C.BrickDark, 0.85, 0.2, -0.95, 0.36, 0.22, 0.28, 20);
  b.Box(C.BrickLight, -0.8, 0.2, -0.98, 0.28, 0.16, 0.22, -30);
  b.Box(C.Brick, 0.98, 0.2, 0.5, 0.24, 0.18, 0.34, 50);
}

function Gunner(b, x, y, z) { const soft = b.soft; b.soft = FIGURE; try { GunnerBody(b, x, y, z); } finally { b.soft = soft; } }
function GunnerBody(b, x, y, z) {
  b.At(x, y, z);
  b.Box(C.WoodDark, 0, 0, 0, 0.2, 0.28, 0.14);
  b.Box(C.ClothGuard, 0, 0.28, 0, 0.26, 0.3, 0.17);
  b.Head(C.Skin, 0, 0.58, 0, 0.09, 0.16);
  b.Box(C.Banner, 0, 0.68, 0, 0.2, 0.06, 0.2);
  b.Round(C.Wood, 0.16, 0.36, 0.06, 0.02, 0.02, 0.4, 5, 0, 60);
  b.Round(C.Ember, 0.16, 0.54, 0.4, 0.04, 0.01, 0.08, 5);
  b.At(0, 0, 0);
}

function Archer(b, x, y, z, yaw) { const soft = b.soft; b.soft = FIGURE; try { ArcherBody(b, x, y, z, yaw); } finally { b.soft = soft; } }
function ArcherBody(b, x, y, z, yaw) {
  b.At(x, y, z, yaw);
  b.Box(C.WoodDark, 0, 0, 0, 0.2, 0.28, 0.14);
  b.Box(C.ClothGuard, 0, 0.28, 0, 0.26, 0.3, 0.17);
  b.Head(C.Skin, 0, 0.58, 0, 0.09, 0.16);
  b.Box(C.Banner, 0, 0.68, 0, 0.2, 0.06, 0.2);
  b.Box(C.Bamboo, 0.12, 0.12, 0.2, 0.04, 0.6, 0.04);
  b.At(0, 0, 0);
}

function Gate(b, damage, open) {
  // A paduraksa: two stepped pillars joined by a tiered crown. The passage runs along Z.
  b.Box(C.StoneDark, 0, 0, 0, 3, 0.16, 1.1);
  for (const side of [ -1, 1 ]) {
    b.Box(C.Stone, side, 0.16, 0, 1, 0.26, 1.12);
    b.Box(C.Brick, side, 0.42, 0, 0.92, 1.3, 1);
    b.Box(C.BrickDark, side, 1.0, 0, 0.96, 0.08, 1.04);
    b.Box(C.BrickLight, side, 1.72, 0, 1, 0.12, 1.1);
    b.Box(C.Brick, side * 0.92, 1.84, 0, 0.8, 0.5, 0.9);
    b.Box(C.BrickLight, side * 0.92, 2.34, 0, 0.88, 0.1, 0.98);
    if (damage < 2) {
      b.Box(C.Brick, side * 1.1, 2.44, 0, 0.42, 0.22, 0.62);
      b.Box(C.BrickLight, side * 1.14, 2.66, 0, 0.26, 0.16, 0.42);
    }
    b.Round(C.Gold, side * 0.98, 1.2, -0.52, 0.13, 0.13, 0.05, 8, 0, -90);
  }

  // Double doors with gilded studs, set into the passage.
  // In peacetime they stand open, folded back against the pillars.
  if (open) for (const side of [ -0.44, 0.44 ]) {
    b.Box(C.WoodDark, side, 0.16, 0.5, 0.1, 1.5, 0.46);
    b.Box(C.Gold, side, 0.6, 0.5, 0.12, 0.05, 0.4);
    b.Box(C.Gold, side, 1.25, 0.5, 0.12, 0.05, 0.4);
  }
  else for (const side of [ -0.25, 0.25 ]) {
    b.Box(C.WoodDark, side, 0.16, 0, 0.48, 1.6, 0.2);
    for (const face of [ -0.12, 0.12 ]) {
      b.Box(C.Gold, side, 0.6, face, 0.4, 0.05, 0.04);
      b.Box(C.Gold, side, 1.25, face, 0.4, 0.05, 0.04);
    }
  }

  b.Box(C.Stone, 0, 1.76, 0, 1.1, 0.16, 0.94);
  b.Box(C.Brick, 0, 1.92, 0, 1.1, 0.5, 0.84);
  if (damage < 2) {
    b.Box(C.BrickLight, 0, 2.42, 0, 1.5, 0.1, 0.92);
    b.Box(C.Brick, 0, 2.52, 0, 1.2, 0.24, 0.74);
    b.Box(C.BrickLight, 0, 2.76, 0, 1.28, 0.08, 0.8);
    b.Box(C.Brick, 0, 2.84, 0, 0.86, 0.22, 0.58);
    b.Box(C.BrickLight, 0, 3.06, 0, 0.94, 0.08, 0.64);
    b.Box(C.Brick, 0, 3.14, 0, 0.5, 0.2, 0.4);
    b.Round(C.Gold, 0, 3.34, 0, 0.12, 0, 0.36, 6);
  }
  if (damage > 0) {
    b.Box(C.BrickDark, 0.8, 0.16, -0.66, 0.3, 0.2, 0.22, 20);
    b.Box(C.BrickLight, -0.9, 0.16, -0.68, 0.24, 0.14, 0.2, -30);
  }
}

// ---------------------------------------------------------------- Ways up and across (web version only)

/** Rises toward +Z, where the wall stands. */
function Stairs(b) {
  const steps = 6, rise = 1.45 / steps, run = 1 / steps;
  for (let i = 0; i < steps; i++) {
    const z = -0.5 + run * (i + 0.5);
    b.Box(i % 2 ? C.Brick : C.BrickDark, 0, 0, z, 0.72, rise * (i + 1) - 0.05, run);
    b.Box(C.Stone, 0, rise * (i + 1) - 0.05, z - 0.01, 0.76, 0.05, run + 0.02);
  }
  // Stepped cheeks on both sides, so it reads as masonry and not as a ramp.
  for (const x of [-0.43, 0.43]) for (const [z, h] of [[-0.34, 0.42], [0, 0.9], [0.34, 1.38]]) {
    b.Box(C.Brick, x, 0, z, 0.12, h, 0.34);
    b.Box(C.BrickLight, x, h, z, 0.15, 0.07, 0.35);
  }
}

/** Crosses along Z. The hinge is at +Z, the side of the castle. */
function Bridge(b, raised) {
  for (const x of [-0.46, 0.46]) {
    b.Box(C.StoneDark, x, -0.55, 0.45, 0.16, 0.62, 0.16);
    b.Box(C.Wood, x, 0.02, 0.45, 0.1, 1.15, 0.1);
    b.Round(C.Gold, x, 1.17, 0.45, 0.07, 0, 0.14, 6);
  }
  b.Box(C.Wood, 0, 1.02, 0.45, 0.92, 0.09, 0.09);
  if (raised) {
    for (let i = 0; i < 5; i++) b.Box(i % 2 ? C.Bamboo : C.BambooDark, -0.34 + i * 0.17, 0.04, 0.38, 0.16, 0.98, 0.06);
    for (const y of [0.25, 0.78]) b.Box(C.WoodDark, 0, y, 0.33, 0.86, 0.07, 0.05);
    return;
  }
  for (let i = 0; i < 6; i++) b.Box(i % 2 ? C.Bamboo : C.BambooDark, 0, 0, -0.47 + i * 0.165, 0.84, 0.06, 0.155);
  for (const x of [-0.38, 0.38]) {
    b.Box(C.WoodDark, x, -0.09, -0.05, 0.08, 0.1, 0.98);
    b.Box(C.Straw, x * 1.1, 0.5, 0, 0.025, 0.025, 1.36, 0, 46);
  }
  b.Box(C.StoneDark, 0, -0.55, -0.49, 0.9, 0.53, 0.08);
}

// ---------------------------------------------------------------- Keraton

function Keraton(b, lord) {
  b.Box(C.StoneDark, 0, 0, 0, 4.96, 0.22, 4.96);
  b.Box(C.Stone, 0, 0.22, 0, 4.7, 0.16, 4.7);
  b.Box(C.Brick, 0, 0.38, 0, 4.2, 0.34, 4.2);
  b.Box(C.BrickLight, 0, 0.72, 0, 4.3, 0.08, 4.3);
  const floor = 0.8;

  // Stairs to the south and east, the two sides the default camera sees.
  for (const yaw of [ 180, 90 ]) {
    b.At(0, 0, 0, yaw);
    b.Box(C.Stone, 0, 0.22, 2.3, 1.3, 0.2, 0.34);
    b.Box(C.Stone, 0, 0.22, 2.18, 1.3, 0.4, 0.22);
    for (const x of [ -0.76, 0.76 ])
      b.Box(C.StoneDark, x, 0.22, 2.26, 0.2, 0.62, 0.42);
  }
  b.At(0, 0, 0);

  // Inner hall.
  b.Box(C.WoodDark, 0, floor, 0.3, 2.5, 1.25, 2.1);
  b.Box(C.Gold, 0, floor + 0.1, -0.78, 0.7, 0.95, 0.06);
  b.Box(C.Banner, 0, floor + 0.1, -0.82, 0.5, 0.85, 0.06);
  b.Box(C.Gold, 1.28, floor + 0.1, 0.3, 0.06, 0.95, 0.7);
  b.Box(C.Banner, 1.32, floor + 0.1, 0.3, 0.06, 0.85, 0.5);

  // Outer colonnade.
  for (let i = 0; i < 5; i++)
  for (let j = 0; j < 5; j++) {
    if (i !== 0 && i !== 4 && j !== 0 && j !== 4) continue;
    const x = -1.84 + i * 0.92;
    const z = -1.84 + j * 0.92;
    b.Box(C.Stone, x, floor, z, 0.2, 0.12, 0.2);
    b.Box(C.Wood, x, floor + 0.12, z, 0.12, 1.16, 0.12);
  }
  b.Box(C.Gold, 0, 2.08, 0, 4.0, 0.1, 4.0);

  // Joglo: a shallow skirt, a steeper middle and a tall hipped crown along the ridge.
  b.Taper(C.RoofTile, 0, 2.18, 0, 4.8, 4.8, 3.1, 3.1, 0.55);
  b.Box(C.WoodDark, 0, 2.73, 0, 2.9, 0.14, 2.9);
  b.Taper(C.RoofTile, 0, 2.87, 0, 3.3, 3.3, 1.95, 1.75, 0.6);
  b.Box(C.Gold, 0, 3.47, 0, 1.85, 0.08, 1.65);
  b.Taper(C.RoofTile, 0, 3.55, 0, 2.1, 1.9, 1.3, 0.14, 1.25);
  b.Box(C.Gold, 0, 4.78, 0, 1.44, 0.12, 0.2);
  for (const x of [ -0.66, 0.66 ])
    b.Round(C.Gold, x, 4.88, 0, 0.1, 0, 0.34, 6);

  for (const x of [ -2.26, 2.26 ])
  for (const z of [ -2.26, 2.26 ])
    Pennant(b, x, 0.38, z, lord);
}
function Pennant(b, x, y, z, lord = null) {
  const [cloth, band] = lord === 'team' ? ['Team_A', 'Team_B'] : lord ? [`Lord_${lord}_0`, `Lord_${lord}_1`] : [C.Banner, C.Gold];
  b.Round(C.Bamboo, x, y, z, 0.045, 0.035, 2.7, 6);
  b.Box(cloth, x + 0.16, y + 0.95, z, 0.26, 1.6, 0.03);
  b.Box(band, x + 0.16, y + 1.25, z, 0.27, 0.14, 0.04);
  b.Box(band, x + 0.16, y + 2.05, z, 0.27, 0.14, 0.04);
  b.Round(C.Gold, x, y + 2.7, z, 0.06, 0, 0.18, 6);
}

// ---------------------------------------------------------------- Traps, people, scenery

function SpikeTrap(b) {
  b.Box(C.Soil, 0, 0.0, 0, 0.92, 0.04, 0.92);
  const spots = [
    [-0.3, -0.28, 0], [0.02, -0.32, 40], [0.31, -0.22, 300], [-0.2, 0.02, 200],
    [0.14, 0.04, 100], [0.34, 0.26, 250], [-0.02, 0.32, 20], [-0.33, 0.3, 150]
  ];
  for (const [x, z, yaw] of spots) {
    b.Round(C.Bamboo, x, 0.03, z, 0.045, 0.04, 0.26, 5, yaw, 24);
    // The tip continues along the same lean.
    const r = 24 * Math.PI / 180;
    const h = yaw * Math.PI / 180;
    const lean = (Math.sin(r) * 0.26);
    b.Round(C.ClothPale, x + Math.sin(h) * lean, 0.03 + Math.cos(r) * 0.26,
      z + Math.cos(h) * lean, 0.04, 0, 0.16, 5, yaw, 24);
  }
}
/** owner: a rival lord's id or a story enemy's id; their soldiers wear its colours. */
function Attacker(kind, owner) {
  if (owner && PALETTE[`Lord_${owner}_0`] !== undefined) {
    const keep = [PALETTE.ClothRaider, PALETTE.RaiderRed];
    PALETTE.ClothRaider = PALETTE[`Lord_${owner}_0`]; PALETTE.RaiderRed = PALETTE[`Lord_${owner}_1`];
    try { return Attacker(kind); } finally { [PALETTE.ClothRaider, PALETTE.RaiderRed] = keep; }
  }
  const b = new ModelBuilder();
  if (kind !== A.Ram && kind !== 'catapult' && kind !== 'belfry' && kind !== 'docked') b.soft = FIGURE;
  if (kind === 'lord') { Royal(b, false, C.ClothRaider, C.RaiderRed); return b.mesh; }
  if (kind === A.Ram) Ram(b);
  else if (kind === A.Raider) Raider(b);
  else if (kind === 'bow') Bowman(b);
  else if (kind === 'shield') ShieldBearer(b);
  else if (kind === 'ladder') LadderBearer(b);
  else if (kind === 'catapult') Catapult(b);
  else if (kind === 'belfry') Belfry(b, false);
  else if (kind === 'docked') Belfry(b, true);
  else Spearman(b);
  return b.mesh;
}

function Spearman(b) {
  b.Box(C.Skin, -0.07, 0, 0, 0.09, 0.24, 0.1);
  b.Box(C.Skin, 0.07, 0, 0, 0.09, 0.24, 0.1);
  b.Taper(C.ClothPale, 0, 0.2, 0, 0.28, 0.22, 0.24, 0.17, 0.16);
  b.Box(C.ClothRaider, 0, 0.36, 0, 0.27, 0.28, 0.17);
  b.Head(C.Skin, 0, 0.64, 0, 0.09, 0.17);
  b.Box(C.ClothRaider, 0, 0.75, 0, 0.2, 0.07, 0.2);
  b.Round(C.WoodDark, -0.2, 0.46, 0.06, 0.17, 0.17, 0.04, 8, 0, 90);
  b.Round(C.Bronze, -0.2, 0.46, 0.1, 0.06, 0.03, 0.04, 6, 0, 90);
  b.Round(C.Bamboo, 0.19, 0.12, 0.0, 0.022, 0.022, 1.0, 5, 0, 12);
  b.Round(C.Iron, 0.19, 1.09, 0.21, 0.045, 0, 0.18, 4, 0, 12);
}

function Body(b, cloth, hat) {
  for (const x of [-0.07, 0.07]) b.Box(C.Skin, x, 0, 0, 0.09, 0.24, 0.1);
  b.Taper(C.ClothPale, 0, 0.2, 0, 0.28, 0.22, 0.24, 0.17, 0.16);
  b.Box(cloth, 0, 0.36, 0, 0.27, 0.28, 0.17);
  Arms(b, 0.16, 0.36);
  b.Head(C.Skin, 0, 0.64, 0, 0.09, 0.17);
  b.Box(hat, 0, 0.75, 0, 0.2, 0.07, 0.2);
}

function Bowman(b) {
  Body(b, C.ClothRaider, C.Thatch);
  b.Round(C.Wood, 0.08, 0.36, -0.14, 0.05, 0.06, 0.34, 6, 0, -8);
  b.Box(C.RaiderRed, 0.08, 0.7, -0.2, 0.08, 0.08, 0.03);
  b.Box(C.Thatch, -0.16, 0.36, 0.24, 0.04, 0.28, 0.04);
  b.Box(C.Thatch, -0.16, 0.62, 0.24, 0.035, 0.26, 0.035, 0, -32);
  b.Box(C.Thatch, -0.16, 0.16, 0.11, 0.035, 0.26, 0.035, 0, 32);
  b.Box(C.ClothPale, -0.16, 0.16, 0.1, 0.014, 0.68, 0.014);
}

function ShieldBearer(b) {
  Body(b, C.ClothRaider, C.ClothRaider);
  // A shield as tall as its bearer, wide enough for those behind.
  b.Box(C.Wood, 0, 0.06, 0.22, 0.62, 0.86, 0.06);
  for (const y of [0.06, 0.47, 0.86]) b.Box(C.Iron, 0, y, 0.235, 0.66, 0.06, 0.06);
  for (const x of [-0.31, 0.31]) b.Box(C.WoodDark, x, 0.04, 0.22, 0.06, 0.92, 0.08);
  b.Box(C.RaiderRed, 0, 0.18, 0.255, 0.3, 0.6, 0.015);
  b.Round(C.Bronze, 0, 0.5, 0.25, 0.1, 0.04, 0.07, 8, 0, 90);
}

function LadderBearer(b) {
  Body(b, C.ClothRaider, C.RaiderRed);
  for (const x of [0.1, 0.38]) b.Box(C.Bamboo, x, 0.6, 0, 0.045, 0.05, 1.8);
  for (let i = 0; i < 7; i++) b.Box(C.Wood, 0.24, 0.61, -0.78 + i * 0.26, 0.3, 0.035, 0.04);
  b.Box(C.Skin, 0.2, 0.5, 0.04, 0.08, 0.14, 0.08);
}

/** A ladder standing on end. Drawn leaning against a wall. */
function Ladder() {
  const b = new ModelBuilder();
  for (const x of [-0.17, 0.17]) b.Box(C.Bamboo, x, 0, 0, 0.05, 1.86, 0.05);
  for (let i = 0; i < 8; i++) b.Box(C.Wood, 0, 0.14 + i * 0.22, 0, 0.36, 0.04, 0.04);
  for (const x of [-0.17, 0.17]) b.Box(C.Iron, x, 1.8, 0.05, 0.05, 0.05, 0.14);
  return b.mesh;
}

function Wheels(b, width, radius, spots) {
  for (const x of [-width, width]) for (const z of spots) {
    b.Round(C.Wood, x - 0.05, radius, z, radius, radius, 0.1, 10, 90, 90);
    b.Round(C.Iron, x - 0.07, radius, z, radius * 0.3, radius * 0.3, 0.14, 6, 90, 90);
  }
}

function Catapult(b) {
  Wheels(b, 0.44, 0.2, [-0.5, 0.5]);
  for (const x of [-0.33, 0.33]) {
    b.Box(C.WoodDark, x, 0.2, 0, 0.11, 0.12, 1.42);
    b.Box(C.Wood, x, 0.3, 0.28, 0.09, 0.95, 0.09, 0, -22);
    b.Box(C.Wood, x, 0.3, -0.36, 0.09, 0.95, 0.09, 0, 22);
  }
  for (const z of [-0.6, 0, 0.6]) b.Box(C.WoodDark, 0, 0.22, z, 0.74, 0.09, 0.1);
  b.Box(C.Iron, 0, 1.1, -0.02, 0.82, 0.08, 0.08);
  for (const [x, z] of [[-0.16, -0.4], [0.14, -0.44], [0, -0.28]]) b.Round(C.Stone, x, 0.31, z, 0.11, 0.07, 0.14, 7);
}

/** The throwing beam, turning about its axle. At rest it stands upright with the cradle on top. */
function CatapultArm() {
  const b = new ModelBuilder();
  b.Box(C.Trunk, 0, -0.5, 0, 0.1, 1.75, 0.1);
  b.Taper(C.Stone, 0, -0.78, 0, 0.36, 0.3, 0.3, 0.24, 0.34);
  b.Box(C.Iron, 0, -0.62, 0, 0.4, 0.05, 0.34);
  b.Taper(C.WoodDark, 0, 1.22, 0, 0.14, 0.14, 0.3, 0.3, 0.12);
  return b.mesh;
}

/** A tower on wheels, a little higher than the wall. The gangway drops when it has docked. */
function Belfry(b, docked) {
  Wheels(b, 0.5, 0.17, [-0.32, 0.32]);
  b.Box(C.WoodDark, 0, 0.17, 0, 0.94, 0.12, 0.94);
  for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) b.Box(C.WoodDark, x, 0.29, z, 0.1, 2.2, 0.1);
  // Wet hides and planks on three sides; the back is open, with a ladder.
  for (const x of [-0.45, 0.45]) {
    b.Box(C.Wood, x, 0.34, 0, 0.05, 1.12, 0.82);
    b.Box(C.Thatch, x * 1.04, 0.52, 0.04, 0.04, 0.5, 0.6);
    b.Box(C.Wood, x, 1.6, 0, 0.05, 0.42, 0.82);
    b.Box(C.RaiderRed, x * 1.07, 1.64, 0, 0.02, 0.3, 0.34);
  }
  b.Box(C.Wood, 0, 0.34, 0.45, 0.82, 1.08, 0.05);
  b.Box(C.Thatch, 0, 0.5, 0.48, 0.6, 0.62, 0.04);
  b.Box(C.WoodDark, 0, 1.44, 0, 0.92, 0.08, 0.92);
  for (const x of [-0.13, 0.13]) b.Box(C.Bamboo, x, 0.2, -0.46, 0.04, 1.4, 0.04);
  for (let i = 0; i < 6; i++) b.Box(C.Bamboo, 0, 0.4 + i * 0.2, -0.46, 0.28, 0.035, 0.035);
  if (docked) b.Box(C.Bamboo, 0, 1.46, 0.78, 0.66, 0.06, 0.66);
  else { b.Box(C.Bamboo, 0, 1.5, 0.47, 0.66, 0.8, 0.06); b.Box(C.WoodDark, 0, 1.85, 0.5, 0.74, 0.07, 0.05); }
  b.Taper(C.Thatch, 0, 2.46, 0, 1.12, 1.12, 0.16, 0.5, 0.42);
  b.Round(C.Bamboo, 0, 2.84, 0, 0.025, 0.02, 0.6, 5);
  b.Box(C.RaiderRed, 0.16, 3.14, 0, 0.3, 0.24, 0.02);
}

function Ram(b, own = false) {
  for (const x of [ -0.36, 0.36 ]) {
    b.Box(C.WoodDark, x, 0.2, 0, 0.1, 0.1, 1.5);
    for (const z of [ -0.5, 0.5 ]) {
      b.Round(C.Wood, x - 0.06, 0.2, z, 0.2, 0.2, 0.12, 10, 90, 90);
      b.Box(C.WoodDark, x, 0.3, z, 0.08, 0.62, 0.08);
    }
  }
  b.Round(C.Trunk, 0, 0.52, -0.75, 0.13, 0.13, 1.6, 8, 0, 90);
  b.Round(C.Iron, 0, 0.52, 0.85, 0.17, 0.1, 0.22, 8, 0, 90);
  b.Taper(C.Thatch, 0, 0.9, 0, 1.02, 1.6, 0.1, 1.4, 0.4);
  b.Box(own ? C.Banner : C.ClothRaider, 0, 1.28, 0, 0.14, 0.05, 1.46);
  // Wilwatikta's own ram flies gula kelapa.
  if (own) { b.Round(C.Bamboo, 0.3, 0.9, -0.5, 0.025, 0.02, 0.9, 5); b.Box(C.Banner, 0.42, 1.6, -0.5, 0.22, 0.12, 0.02); b.Box(C.BannerWhite, 0.42, 1.48, -0.5, 0.22, 0.12, 0.02); }
}

const TreeVariants = 4;
/** Which tree models each kind of flora uses (see FLORA). The classic map keeps the first four. */
const FloraVariants = [null, [2, 3, 9], [0, 1], [4, 5], [6], [7], [8]];

function Tree(variant) {
  const b = new ModelBuilder();
  switch (variant) {
    case 0:
      CoconutPalm(b, 2.5, 8);
      break;
    case 1:
      CoconutPalm(b, 2.0, 14);
      break;
    case 2:
      b.Round(C.Trunk, 0, 0, 0, 0.14, 0.09, 0.8, 6);
      b.Blob(C.Leaf, 0, 0.58, 0, 0.6, 0.36, 0.58, 2);
      b.Blob(C.Leaf, 0.1, 0.9, -0.08, 0.5, 0.32, 0.48, 3);
      b.Blob(C.LeafLight, -0.04, 1.16, 0.06, 0.36, 0.27, 0.36, 4);
      break;
    case 4: case 5: {
      // Cemara of the highlands: stacked cones.
      const tall = variant === 5 ? 1.25 : 1;
      b.Round(C.Trunk, 0, 0, 0, 0.09, 0.06, 0.5 * tall, 6);
      for (let i = 0; i < 4; i++) b.Round(i % 2 ? C.PineLight : C.Pine, 0, (0.32 + i * 0.36) * tall, 0, 0.5 - i * 0.1, 0.04, 0.62 * tall, 7, i * 21);
      break;
    }
    case 6:
      // A clump of bamboo, leaning outward.
      for (let i = 0; i < 7; i++) {
        const a = i * 51, lean = 6 + (i % 3) * 6, h = 1.5 + (i % 3) * 0.35;
        b.Round(i % 2 ? C.Bamboo : C.PaddyGreen, Math.sin(a * RAD) * 0.12, 0, Math.cos(a * RAD) * 0.12, 0.035, 0.025, h, 5, a, lean);
        b.Taper(C.LeafLight, Math.sin(a * RAD) * (0.12 + h * lean / 60), h * 0.88, Math.cos(a * RAD) * (0.12 + h * lean / 60), 0.34, 0.2, 0.06, 0.04, 0.34, a, lean + 30);
      }
      break;
    case 7:
      // Lontar palm: a straight trunk and a round crown of fans.
      b.Round(C.Trunk, 0, 0, 0, 0.11, 0.09, 2.3, 6);
      b.Round(C.Trunk, 0, 2.2, 0, 0.14, 0.12, 0.16, 6);
      for (let i = 0; i < 9; i++) {
        if (ModelBuilder.detail >= 2) Fan(b, i % 2 ? C.PalmLeaf : C.Shrub, 0, 2.3, 0, i * 40, 40 + (i % 3) * 22, 0.3, 0.3);
        else b.Taper(i % 2 ? C.PalmLeaf : C.Shrub, 0, 2.3, 0, 0.06, 0.04, 0.5, 0.06, 0.55, i * 40, 40 + (i % 3) * 22);
      }
      break;
    case 8:
      // Bakau: arching roots above the water and a low dark crown.
      for (let i = 0; i < 6; i++) b.Round(C.Trunk, Math.sin(i * 60 * RAD) * 0.22, 0, Math.cos(i * 60 * RAD) * 0.22, 0.03, 0.03, 0.5, 4, i * 60, -28);
      b.Round(C.Trunk, 0, 0.35, 0, 0.08, 0.06, 0.55, 6);
      b.Blob(C.Mangrove, 0, 0.66, 0, 0.58, 0.27, 0.56, 8);
      b.Blob(C.Leaf, 0.08, 0.95, 0.04, 0.38, 0.17, 0.36, 9);
      break;
    case 9:
      // A wide shade tree.
      b.Round(C.Trunk, 0, 0, 0, 0.2, 0.13, 1.0, 7);
      b.Blob(C.Leaf, 0, 0.78, 0, 0.82, 0.4, 0.8, 11);
      b.Blob(C.Leaf, 0.12, 1.08, -0.06, 0.7, 0.38, 0.66, 12);
      b.Blob(C.LeafLight, -0.06, 1.38, 0.08, 0.48, 0.27, 0.46, 13);
      b.Blob(C.Leaf, -0.42, 0.98, 0.3, 0.36, 0.26, 0.34, 14);
      break;
    default:
      b.Round(C.Trunk, 0, 0, 0, 0.1, 0.07, 0.5, 6);
      b.Blob(C.Leaf, 0, 0.34, 0, 0.42, 0.29, 0.4, 21 + variant);
      b.Blob(C.LeafLight, 0.04, 0.62, 0, 0.32, 0.23, 0.31, 22 + variant);
      break;
  }
  return b.mesh;
}

function CoconutPalm(b, height, lean) {
  const r = lean * Math.PI / 180;
  b.Round(C.Trunk, 0, 0, 0, 0.1, 0.06, height, 6, 0, lean);
  const topY = Math.cos(r) * height;
  const topZ = Math.sin(r) * height;
  b.Round(C.PalmLeaf, 0, topY - 0.08, topZ, 0.09, 0.04, 0.2, 6);
  for (let i = 0; i < 8; i++) {
    const yaw = i * 45 + (i % 2) * 8;
    const h = yaw * Math.PI / 180;
    const color = i % 2 === 0 ? C.PalmLeaf : C.LeafLight;
    // Close up, each frond is a drooping midrib lined with leaflets.
    if (ModelBuilder.detail >= 2) { Frond(b, color, 0, topY, topZ, yaw + (i % 3) * 5, 1.15, 26 - (i % 3) * 8, i); continue; }
    // Each frond rises, then droops.
    b.Taper(color, 0, topY, topZ, 0.1, 0.03, 0.24, 0.03, 0.5, yaw, 72);
    const outX = (Math.sin(h) * Math.sin(72 * Math.PI / 180) * 0.5);
    const outZ = (Math.cos(h) * Math.sin(72 * Math.PI / 180) * 0.5);
    const outY = (Math.cos(72 * Math.PI / 180) * 0.5);
    b.Taper(color, outX, topY + outY, topZ + outZ, 0.24, 0.03, 0.05, 0.02, 0.6, yaw, 118);
  }
  b.Round(C.Wood, 0.08, topY - 0.16, topZ + 0.05, 0.07, 0.07, 0.13, 6);
  b.Round(C.Wood, -0.07, topY - 0.18, topZ - 0.03, 0.07, 0.07, 0.13, 6);
}

/**
 * A palm frond: a midrib leaving x, y, z toward yaw, rising at `rise` degrees and drooping as it goes,
 * with a row of leaflets on each side, longest in the middle. Leaflets are thin, so both of their faces are drawn.
 */
function Frond(b, color, x, y, z, yaw, length, rise, seed) {
  const steps = 14, seg = length / steps, s = Math.sin(yaw * RAD), c = Math.cos(yaw * RAD), mid = [];
  let f = 0, u = 0, angle = rise * RAD;
  for (let i = 0; i <= steps; i++) { mid.push([f, u]); f += Math.cos(angle) * seg; u += Math.sin(angle) * seg; angle -= 0.075; }
  const at = (along, up, side) => b.place([x + s * along + c * side, y + up, z + c * along - s * side], [0, 0, 0], 0, 0);
  const both = (p, q, r) => { pushTriangle(b.mesh, p, q, r, color); pushTriangle(b.mesh, p, r, q, color); };
  for (let i = 0; i < steps; i++) {
    const [f0, u0] = mid[i], [f1, u1] = mid[i + 1];
    GRAIN = unit(sub(at(f1, u1, 0), at(f0, u0, 0)), [0, 1, 0]);
    both(at(f0, u0 + 0.012, -0.014), at(f1, u1 + 0.01, -0.01), at(f1, u1 + 0.01, 0.01));
    both(at(f0, u0 + 0.012, -0.014), at(f1, u1 + 0.01, 0.01), at(f0, u0 + 0.012, 0.014));
    if (i < 1) continue;
    const t = i / steps, len = 0.34 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 0.05, wob = noise3(seed * 3.1, i * 0.7, 1) - 0.5;
    for (const side of [-1, 1]) {
      const tipF = f0 + len * 0.45, tipU = u0 - len * (0.35 + 0.25 * t) + wob * 0.05, tipS = side * len * 0.9;
      GRAIN = unit(sub(at(tipF, tipU, tipS), at(f0, u0, 0)), [0, 1, 0]);
      both(at(f0, u0, side * 0.01), at(f0 + seg * 0.9, u0 + (u1 - u0) * 0.9, side * 0.01), at(tipF, tipU, tipS));
    }
  }
  GRAIN = null;
}

/** A lontar leaf: a stalk from x, y, z along yaw and tilt (as a part's axis), ending in a pleated fan. */
function Fan(b, color, x, y, z, yaw, tilt, stalk, radius) {
  const st = Math.sin(tilt * RAD), d = [st * Math.sin(yaw * RAD), Math.cos(tilt * RAD), st * Math.cos(yaw * RAD)], side = [Math.cos(yaw * RAD), 0, -Math.sin(yaw * RAD)];
  b.Round(C.Trunk, x, y, z, 0.012, 0.01, stalk, 8, yaw, tilt);
  const end = [x + d[0] * stalk, y + d[1] * stalk, z + d[2] * stalk], up = unit(cross([0, 0, 0], side, d), [0, 1, 0]);
  const at = (a, r, lift) => b.place([end[0] + (d[0] * Math.cos(a) + side[0] * Math.sin(a)) * r + up[0] * lift, end[1] + (d[1] * Math.cos(a) + side[1] * Math.sin(a)) * r + up[1] * lift, end[2] + (d[2] * Math.cos(a) + side[2] * Math.sin(a)) * r + up[2] * lift], [0, 0, 0], 0, 0);
  const o = b.place(end, [0, 0, 0], 0, 0), n = 14;
  for (let i = 0; i < n; i++) {
    const a0 = (-1.4 + 2.8 * i / n), a1 = (-1.4 + 2.8 * (i + 1) / n), am = (a0 + a1) / 2;
    // Each pleat folds up along its middle.
    const p0 = at(a0, radius, 0), pm = at(am, radius * 1.04, 0.03), p1 = at(a1, radius, 0);
    GRAIN = unit(sub(pm, o), [0, 1, 0]);
    for (const [p, q] of [[p0, pm], [pm, p1]]) { pushTriangle(b.mesh, o, p, q, color); pushTriangle(b.mesh, o, q, p, color); }
  }
  GRAIN = null;
}

const RockVariants = 3;

/** Small things on the ground that are only for the eye. */
function Decor(kind) {
  const b = new ModelBuilder();
  // Grass, flowers and reeds are too small for rounded edges to show; they stay light.
  b.lite = kind === 'tuft' || kind === 'flower' || kind === 'reed' || kind === 'dry' || kind.startsWith('blades');
  switch (kind) {
    case 'ore': for (const [x, z, r] of [[0, 0, 0.2], [0.18, 0.1, 0.12], [-0.12, 0.14, 0.1]]) { b.Round(C.Ore, x, 0, z, r, r * 0.4, r * 0.9, 6); b.Round(C.OreLight, x, r * 0.7, z, r * 0.5, 0.03, r * 0.3, 5); } break;
    case 'tuft': for (let i = 0; i < 5; i++) b.Taper(i % 2 ? C.LeafLight : C.PaddyGreen, (i - 2) * 0.05, 0, 0, 0.05, 0.03, 0.01, 0.01, 0.2 + i % 3 * 0.05, i * 70, (i - 2) * 16); break;
    case 'flower': for (let i = 0; i < 4; i++) { const x = Math.sin(i * 90 * RAD) * 0.12, z = Math.cos(i * 90 * RAD) * 0.12; b.Round(C.LeafLight, x, 0, z, 0.012, 0.012, 0.16, 4); b.Round(i % 2 ? C.Flower : C.FlowerYellow, x, 0.16, z, 0.05, 0.03, 0.05, 5); } break;
    case 'bush': b.Blob(C.Leaf, 0, -0.02, 0, 0.27, 0.17, 0.26, 31); b.Blob(C.LeafLight, 0.08, 0.16, 0.03, 0.17, 0.1, 0.16, 32); break;
    case 'reed': for (let i = 0; i < 6; i++) { const x = (i % 3 - 1) * 0.1, z = (i >> 1) * 0.06 - 0.08; b.Round(C.Reed, x, -0.05, z, 0.015, 0.01, 0.5 + i % 2 * 0.15, 4, i * 40, (i % 3 - 1) * 10); b.Round(C.Trunk, x * 1.1, 0.42 + i % 2 * 0.15, z, 0.03, 0.03, 0.1, 5); } break;
    case 'dry': for (let i = 0; i < 6; i++) b.Taper(C.Shrub, 0, 0, 0, 0.06, 0.04, 0.01, 0.01, 0.26, i * 60, 32); b.Round(C.DryC, 0, 0, 0, 0.12, 0.06, 0.08, 6); break;
    case 'blades': case 'bladesPale': case 'bladesDry': {
      // A clump of grass blades for the ground near the camera: thin bent blades, lit like the ground they grow from.
      const colors = kind === 'bladesDry' ? [C.DryB, C.DryC, C.Shrub] : kind === 'bladesPale' ? [C.GrassA, C.GrassB, C.GrassLush] : [C.GrassLush, C.GrassB, C.GrassAsh];
      const up = [0, 1, 0];
      for (let i = 0; i < 16; i++) {
        const a = i * 2.39996, r = 0.015 + 0.11 * ((i * 7) % 16) / 16, x = Math.cos(a) * r, z = Math.sin(a) * r;
        const h = 0.07 + 0.12 * noise3(i * 1.7, 3, 5), lean = (noise3(i, 9, 1) - 0.3) * 0.8, dir = a + 1.3 * noise3(i, 2, 7), w = 0.013;
        const sx = Math.cos(dir + Math.PI / 2) * w, sz = Math.sin(dir + Math.PI / 2) * w;
        const p0 = b.place([x - sx, 0, z - sz], [0, 0, 0], 0, 0), p1 = b.place([x + sx, 0, z + sz], [0, 0, 0], 0, 0), tip = b.place([x + Math.cos(dir) * h * lean, h, z + Math.sin(dir) * h * lean], [0, 0, 0], 0, 0);
        GRAIN = unit(sub(tip, p0), up);
        const color = colors[i % 3];
        pushTriangleN(b.mesh, p0, p1, tip, up, up, up, color); pushTriangleN(b.mesh, p0, tip, p1, up, up, up, color);
      }
      GRAIN = null;
      break;
    }
    case 'mound': b.Round(C.Clay, 0, 0, 0, 0.22, 0.04, 0.7, 7); b.Round(C.Clay, 0.12, 0, 0.06, 0.1, 0.02, 0.4, 6); break;
    case 'pebble':
      if (!ModelBuilder.detail) { b.Round(C.RockLight, 0, -0.02, 0, 0.14, 0.08, 0.1, 6); b.Round(C.Rock, 0.16, -0.02, 0.1, 0.09, 0.05, 0.07, 5); break; }
      b.Blob(C.RockLight, 0, -0.06, 0, 0.14, 0.08, 0.12, 81, 0.22, true); b.Blob(C.Rock, 0.16, -0.05, 0.1, 0.09, 0.055, 0.08, 82, 0.22, true); break;
    default:
      if (!ModelBuilder.detail) { b.Round(C.RockDark, 0, -0.05, 0, 0.3, 0.18, 0.32, 6); b.Round(C.Rock, 0.2, -0.05, 0.12, 0.16, 0.08, 0.2, 5); break; }
      b.Blob(C.RockDark, 0, -0.14, 0, 0.3, 0.24, 0.28, 83, 0.24, true); b.Blob(C.Rock, 0.2, -0.1, 0.12, 0.16, 0.14, 0.15, 84, 0.22, true);
  }
  return b.mesh;
}

function Rock(variant) {
  const b = new ModelBuilder();
  const h = 0.55 + variant * 0.28;
  if (!ModelBuilder.detail) {
    b.Taper(C.Rock, 0, -0.05, 0, 1.06, 1.02, 0.62, 0.5, h, variant * 37);
    b.Taper(C.RockLight, 0.16, -0.05, -0.2, 0.62, 0.6, 0.3, 0.34, h * 0.72, 20 + variant * 51);
    return b.mesh;
  }
  // Weathered boulders: faceted lumps sunk into the ground.
  b.Blob(C.Rock, 0, -h * 0.42, 0, 0.55, h * 0.72, 0.52, 41 + variant, 0.24, true, variant * 37);
  b.Blob(C.RockLight, 0.16, -h * 0.3, -0.2, 0.33, h * 0.5, 0.31, 47 + variant, 0.22, true, 20 + variant * 51);
  return b.mesh;
}

function Arrow() {
  const b = new ModelBuilder();
  b.Box(C.Bamboo, 0, -0.02, 0, 0.05, 0.04, 0.6);
  b.Box(C.Iron, 0, -0.035, 0.32, 0.08, 0.07, 0.1);
  b.Box(C.ClothPale, 0, -0.05, -0.26, 0.02, 0.1, 0.14);
  return b.mesh;
}

function CannonBall() {
  const b = new ModelBuilder();
  b.Round(C.Iron, 0, -0.14, 0, 0.08, 0.15, 0.1, 8);
  b.Round(C.Iron, 0, -0.04, 0, 0.15, 0.15, 0.08, 8);
  b.Round(C.Iron, 0, 0.04, 0, 0.15, 0.08, 0.1, 8);
  return b.mesh;
}
/** What catapults throw. */
function Stone() {
  const b = new ModelBuilder();
  b.Taper(C.Stone, 0, -0.17, 0, 0.18, 0.2, 0.34, 0.32, 0.17, 12);
  b.Taper(C.Stone, 0, 0, 0, 0.34, 0.32, 0.16, 0.2, 0.17, 12);
  return b.mesh;
}
function Chunk(color) {
  const b = new ModelBuilder();
  b.Box(color, 0, -0.5, 0, 1, 1, 1);
  return b.mesh;
}
function MoatMarker() {
  const b = new ModelBuilder();
  b.Box(C.Soil, 0, 0, 0, 1, 0.06, 1);
  b.Box(C.MoatWater, 0, 0.06, 0, 0.8, 0.03, 0.8);
  return b.mesh;
}

// ---------------------------------------------------------------- The village (web version only)

function House(b) {
  b.Box(C.StoneDark, 0, 0, 0, 1.72, 0.14, 1.6);
  b.Box(C.Bamboo, 0, 0.14, 0, 1.36, 0.78, 1.22);
  b.Box(C.BambooDark, 0, 0.48, 0, 1.39, 0.06, 1.25);
  for (const x of [-0.69, 0.69]) for (const z of [-0.62, 0.62]) b.Box(C.WoodDark, x, 0.14, z, 0.11, 0.82, 0.11);
  b.Box(C.WoodDark, -0.2, 0.14, -0.63, 0.36, 0.62, 0.05);
  b.Box(C.Wood, 0.36, 0.44, -0.63, 0.3, 0.26, 0.05);
  b.Box(C.Wood, 0.7, 0.44, 0, 0.05, 0.26, 0.4);
  // Limasan roof: a low skirt under a steeper hipped top.
  b.Taper(C.RoofTile, 0, 0.9, 0, 2.0, 1.86, 1.5, 1.3, 0.22);
  b.Taper(C.RoofTile, 0, 1.12, 0, 1.56, 1.36, 0.8, 0.1, 0.62);
  b.Box(C.WoodDark, 0, 1.71, 0, 0.9, 0.08, 0.14);
  b.Round(C.Wood, -0.78, 0, -0.74, 0.1, 0.13, 0.26, 7);
}

function Sheaf(b, x, z, size = 1) {
  b.Round(C.Straw, x, 0, z, 0.15 * size, 0.06 * size, 0.28 * size, 7);
  b.Round(C.BambooDark, x, 0.25 * size, z, 0.07 * size, 0.07 * size, 0.04 * size, 7);
  b.Round(C.Straw, x, 0.28 * size, z, 0.06 * size, 0.15 * size, 0.16 * size, 7);
}

function FarmHut(b) {
  b.Box(C.Soil, 0, 0, 0, 1.86, 0.05, 1.86);
  for (const x of [-0.28, 0.72]) for (const z of [-0.3, 0.6]) b.Box(C.WoodDark, x, 0, z, 0.09, 1.1, 0.09);
  b.Box(C.Wood, 0.22, 0.34, 0.15, 1.2, 0.08, 1.1);
  b.Box(C.Bamboo, 0.22, 0.42, 0.64, 1.1, 0.42, 0.05);
  b.Taper(C.Thatch, 0.22, 1.02, 0.15, 1.6, 1.5, 0.9, 0.1, 0.62);
  b.Box(C.Straw, 0.22, 1.62, 0.15, 0.96, 0.06, 0.14);
  Sheaf(b, 0.1, 0.42, 1);
  for (const [x, z, s] of [[-0.66, -0.66, 1.25], [-0.68, -0.18, 1.1], [-0.28, -0.72, 1.1], [0.14, -0.7, 0.95]]) Sheaf(b, x, z, s);
  b.Round(C.BambooDark, 0.6, 0.02, -0.68, 0.12, 0.2, 0.14, 8);
  b.Round(C.ClothPale, 0.6, 0.13, -0.68, 0.17, 0.1, 0.07, 8);
}

function FruitTree(b, x, z, mango) {
  if (mango) {
    b.Round(C.Trunk, x, 0, z, 0.07, 0.05, 0.42, 6);
    b.Blob(C.Leaf, x, 0.34, z, 0.35, 0.24, 0.34, 51 + x * 7 + z);
    b.Blob(C.LeafLight, x, 0.62, z, 0.21, 0.12, 0.2, 52 + x * 7 + z);
    for (const [dx, dy, dz] of [[0.24, 0.5, 0.08], [-0.2, 0.44, 0.16], [0.05, 0.4, -0.27]]) b.Round(C.Mango, x + dx, dy, z + dz, 0.06, 0.05, 0.1, 5);
  } else {
    // Banana: a soft stem and long drooping leaves with a hanging bunch.
    b.Round(C.LeafLight, x, 0, z, 0.08, 0.06, 0.7, 6);
    for (let i = 0; i < 5; i++) b.Taper(i % 2 ? C.PaddyGreen : C.LeafLight, x, 0.66, z, 0.16, 0.03, 0.12, 0.02, 0.62, i * 72, 62);
    b.Round(C.Banana, x + 0.1, 0.4, z, 0.07, 0.04, 0.18, 5);
  }
}

function Orchard(b) {
  b.Box(C.Soil, 0, 0, 0, 2.86, 0.05, 2.86);
  // A low bamboo fence on three sides; the open side faces the path.
  for (const [x, z, w, d] of [[0, 1.38, 2.8, 0.05], [-1.38, 0, 0.05, 2.8], [1.38, 0, 0.05, 2.8]]) { b.Box(C.Bamboo, x, 0.18, z, w, 0.05, d); b.Box(C.Bamboo, x, 0.36, z, w, 0.05, d); }
  for (const x of [-1.38, 0, 1.38]) for (const z of [-1.38, 1.38]) if (!(z < 0 && x === 0)) b.Box(C.BambooDark, x, 0, z, 0.07, 0.48, 0.07);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (!(i === 2 && j === 0)) FruitTree(b, -0.9 + i * 0.9, -0.85 + j * 0.9, (i + j) % 2 === 0);
  // Baskets of fruit at the open corner.
  for (const [x, z, c] of [[0.82, -0.98, C.Mango], [1.08, -0.7, C.Banana]]) { b.Round(C.BambooDark, x, 0.05, z, 0.14, 0.18, 0.16, 8); b.Round(c, x, 0.18, z, 0.15, 0.05, 0.08, 8); }
}

function Fishery(b) {
  // A hut on stilts, a rack of drying fish and nets, and a jukung pulled up beside it.
  b.Box(C.SandWet, 0, 0, 0, 1.86, 0.04, 1.86);
  for (const x of [-0.6, 0.2]) for (const z of [-0.05, 0.75]) b.Box(C.WoodDark, x, 0, z, 0.08, 0.6, 0.08);
  b.Box(C.Wood, -0.2, 0.56, 0.35, 1.0, 0.07, 1.0);
  b.Box(C.Bamboo, -0.2, 0.63, 0.82, 0.96, 0.46, 0.05);
  b.Box(C.Bamboo, -0.68, 0.63, 0.35, 0.05, 0.46, 0.9);
  b.Taper(C.Thatch, -0.2, 1.06, 0.35, 1.34, 1.36, 0.5, 0.2, 0.56);
  b.Box(C.Wood, -0.2, 0.26, -0.3, 0.3, 0.05, 0.4, 0, 30);
  for (const x of [0.45, 0.85]) b.Box(C.WoodDark, x, 0, -0.5, 0.06, 0.82, 0.06);
  b.Box(C.Bamboo, 0.65, 0.78, -0.5, 0.5, 0.04, 0.04);
  for (let i = 0; i < 4; i++) b.Taper(C.FishScale, 0.5 + i * 0.1, 0.5, -0.5, 0.03, 0.06, 0.05, 0.03, 0.26);
  b.Box(C.Straw, 0.65, 0.18, -0.15, 0.44, 0.62, 0.02, 0, 8);
  // The jukung, with its outrigger.
  b.Taper(C.Wood, 0.62, 0.02, 0.42, 0.26, 1.2, 0.36, 1.32, 0.18);
  b.Box(C.Banner, 0.62, 0.2, 0.42, 0.3, 0.04, 1.2);
  b.Box(C.Bamboo, 0.95, 0.12, 0.42, 0.04, 0.04, 1.0);
  for (const z of [0.12, 0.72]) b.Box(C.Bamboo, 0.78, 0.18, z, 0.36, 0.03, 0.03);
}

function LoggerHut(b) {
  b.Box(C.Soil, 0, 0, 0, 1.86, 0.05, 1.86);
  for (const x of [-0.62, 0.62]) { b.Box(C.WoodDark, x, 0, 0.72, 0.1, 1.25, 0.1); b.Box(C.WoodDark, x, 0, -0.06, 0.1, 0.95, 0.1); }
  b.Box(C.Wood, 0, 0.05, 0.72, 1.24, 1.0, 0.06);
  b.Taper(C.Thatch, 0, 1.0, 0.34, 1.66, 1.2, 1.5, 0.1, 0.5);
  // Stacked logs, ends showing, and a chopping block.
  for (const [x, y] of [[-0.42, 0.14], [-0.14, 0.14], [0.14, 0.14], [-0.28, 0.37], [0, 0.37], [-0.14, 0.6]]) {
    b.Round(C.Trunk, x, y, 0.0, 0.135, 0.135, 0.62, 7, 0, 90);
    b.Round(C.Bamboo, x, y, -0.02, 0.1, 0.1, 0.03, 7, 0, 90);
  }
  b.Round(C.Trunk, 0.56, 0, -0.6, 0.17, 0.16, 0.26, 8);
  b.Round(C.Bamboo, 0.56, 0.26, -0.6, 0.13, 0.13, 0.02, 8);
  b.Round(C.Wood, 0.56, 0.3, -0.6, 0.02, 0.02, 0.4, 5, 140, 35);
  b.Box(C.Iron, 0.56, 0.24, -0.6, 0.05, 0.12, 0.16, 140);
  b.Round(C.Trunk, -0.5, 0.1, -0.72, 0.1, 0.1, 0.7, 7, 70, 90);
}

function Kiln(b) {
  b.Box(C.StoneDark, 0, 0, 0, 1.84, 0.1, 1.84);
  b.Taper(C.Brick, 0.14, 0.1, 0.18, 1.4, 1.36, 1.16, 1.12, 0.72);
  b.Box(C.BrickDark, 0.14, 0.82, 0.18, 1.2, 0.08, 1.16);
  b.Taper(C.Brick, 0.14, 0.9, 0.18, 1.04, 1.0, 0.56, 0.54, 0.48);
  b.Box(C.BrickLight, 0.14, 1.38, 0.18, 0.64, 0.08, 0.62);
  b.Box(C.Brick, 0.14, 1.46, 0.18, 0.42, 0.46, 0.4);
  b.Box(C.BrickDark, 0.14, 1.92, 0.18, 0.52, 0.1, 0.5);
  b.Box(C.Thatch, 0.14, 0.1, -0.47, 0.56, 0.44, 0.1);
  b.Box(C.Ember, 0.14, 0.12, -0.5, 0.36, 0.18, 0.08);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) b.Box(i % 2 ? C.BrickLight : C.Brick, -0.72, 0.1 + i * 0.13, -0.66 + j * 0.3 + i * 0.12, 0.2, 0.12, 0.26);
  b.Taper(C.Clay, 0.64, 0.1, -0.7, 0.44, 0.34, 0.14, 0.1, 0.2);
}

function Granary(b) {
  // A leuit: raised on posts with rat guards, walls that lean outwards, steep thatch.
  b.Box(C.Soil, 0, 0, 0, 1.6, 0.05, 1.6);
  for (const x of [-0.48, 0.48]) for (const z of [-0.44, 0.44]) {
    b.Box(C.Stone, x, 0.03, z, 0.22, 0.1, 0.22);
    b.Box(C.WoodDark, x, 0.12, z, 0.12, 0.46, 0.12);
    b.Round(C.Wood, x, 0.5, z, 0.19, 0.19, 0.05, 8);
  }
  b.Box(C.WoodDark, 0, 0.55, 0, 1.2, 0.1, 1.1);
  b.Taper(C.Bamboo, 0, 0.65, 0, 1.06, 0.98, 1.4, 1.24, 0.78);
  b.Taper(C.WoodDark, 0, 0.98, 0, 1.22, 1.11, 1.25, 1.13, 0.06);
  b.Box(C.WoodDark, 0, 0.7, -0.56, 0.34, 0.46, 0.08, 0, -9);
  b.Taper(C.Thatch, 0, 1.4, 0, 1.94, 1.8, 1.16, 0.12, 0.84);
  b.Box(C.Straw, 0, 2.2, 0, 1.24, 0.07, 0.16);
  for (const x of [-0.6, 0.6]) b.Box(C.Wood, x, 2.16, 0, 0.06, 0.3, 0.06, 0, 18);
  b.Box(C.Wood, 0.2, 0.04, -0.86, 0.06, 0.78, 0.06, 0, 18);
  b.Box(C.Wood, -0.1, 0.04, -0.86, 0.06, 0.78, 0.06, 0, 18);
  for (let i = 0; i < 3; i++) b.Box(C.Wood, 0.05, 0.2 + i * 0.2, -0.8 + i * 0.065, 0.34, 0.04, 0.05);
}

function Stage(b) {
  b.Box(C.StoneDark, 0, 0, 0, 2.9, 0.12, 1.86);
  b.Box(C.Brick, 0, 0.12, 0, 2.74, 0.24, 1.7);
  b.Box(C.Wood, 0, 0.36, 0, 2.8, 0.05, 1.76);
  for (const x of [-1.24, 1.24]) for (const z of [0.02, 0.74]) b.Box(C.WoodDark, x, 0.41, z, 0.12, 1.3, 0.12);
  // The kelir (screen) with its red frame, lamp and two shadow puppets.
  b.Box(C.Banner, 0, 0.41, 0.3, 2.1, 1.1, 0.05);
  b.Box(C.ClothPale, 0, 0.53, 0.27, 1.86, 0.86, 0.04);
  for (const x of [-0.42, 0.42]) {
    b.Taper(C.Thatch, x, 0.56, 0.23, 0.16, 0.03, 0.26, 0.03, 0.36);
    b.Round(C.Thatch, x, 0.92, 0.24, 0.08, 0.05, 0.16, 5);
  }
  b.Taper(C.Wood, 0, 0.55, 0.22, 0.26, 0.03, 0.03, 0.03, 0.52);
  b.Round(C.Gold, 0, 1.22, 0.16, 0.08, 0.04, 0.12, 6);
  // Gamelan: two hanging gongs and a row of kettles.
  for (const x of [-1.0, 1.0]) {
    b.Box(C.WoodDark, x, 0.41, -0.4, 0.46, 0.05, 0.12);
    b.Round(C.Gold, x, 0.68, -0.38, 0.2, 0.2, 0.05, 10, 0, -90);
    b.Round(C.Bronze, x, 0.68, -0.43, 0.06, 0.05, 0.04, 8, 0, -90);
  }
  for (const x of [-0.45, -0.15, 0.15, 0.45]) b.Round(C.Bronze, x, 0.41, -0.5, 0.11, 0.06, 0.13, 8);
  b.Taper(C.RoofTile, 0, 1.7, 0.4, 3.0, 1.2, 2.3, 0.76, 0.2);
  b.Taper(C.RoofTile, 0, 1.9, 0.4, 2.36, 0.82, 1.6, 0.1, 0.36);
  b.Box(C.Gold, 0, 2.24, 0.4, 1.7, 0.07, 0.14);
}

const JOB_CLOTH = { farm: 'ClothFarm', logger: 'Wood', kiln: 'RoofTile', stage: 'Banner', none: 'ClothIdle', mine: 'StoneDark', tapper: 'Leaf', inn: 'Jar', candi: 'BannerWhite', spears: 'WoodDark', bows: 'WoodDark', smithy: 'Iron', orchard: 'LeafLight', fishery: 'Water' };

/** Faces +Z. */
function Villager(job, carry, tool) {
  const b = figure(), cloth = JOB_CLOTH[job] || 'ClothIdle';
  for (const x of [-0.06, 0.06]) b.Box(C.Skin, x, 0, 0, 0.08, 0.16, 0.09);
  b.Taper(cloth, 0, 0.12, 0, 0.24, 0.2, 0.22, 0.16, 0.24);
  b.Box(job === 'stage' || job === 'none' ? C.ClothPale : C.Skin, 0, 0.36, 0, 0.23, 0.24, 0.15);
  b.Box(C.Skin, -0.14, 0.36, 0.02, 0.06, 0.22, 0.08);
  b.Box(C.Skin, 0.14, 0.36, 0.02, 0.06, 0.22, 0.08);
  b.Head(C.Skin, 0, 0.6, 0, 0.085, 0.15);
  if (job === 'stage') b.Box(C.Thatch, 0, 0.71, -0.01, 0.18, 0.07, 0.19);
  else b.Round(C.Straw, 0, 0.7, 0, 0.23, 0.01, 0.13, 8);
  if (carry === 'wood') for (const x of [-0.2, -0.1]) b.Round(C.Trunk, x, 0.63, -0.36, 0.055, 0.055, 0.76, 6, 0, 90);
  else if (carry === 'tombak') for (const x of [-0.12, -0.04]) { b.Round(C.Bamboo, x, 0.62, -0.5, 0.02, 0.02, 1.1, 5, 0, 90); b.Round(C.Iron, x, 0.62, 0.62, 0.04, 0, 0.16, 4, 0, 90); }
  else if (carry === 'egg' || carry === 'kapas' || carry === 'garam') { b.Round(C.BambooDark, 0.17, 0.26, 0.02, 0.1, 0.07, 0.12, 7); b.Round(carry === 'egg' ? C.Egg : carry === 'kapas' ? C.Cotton : C.Salt, 0.17, 0.36, 0.02, 0.08, 0.02, 0.06, 6); }
  else if (carry === 'meat') { b.Box(C.Deer, 0, 0.5, -0.14, 0.36, 0.14, 0.22); b.Box(C.Meat, 0, 0.5, -0.04, 0.3, 0.1, 0.04); }
  else if (carry === 'kain') { b.Box(C.Cloth2, 0, 0.5, -0.14, 0.3, 0.1, 0.2); b.Box(C.Gold, 0, 0.55, -0.14, 0.3, 0.02, 0.2); }
  else if (carry === 'tameng') { b.Round(C.WoodDark, 0, 0.36, -0.16, 0.2, 0.2, 0.05, 10, 0, 90); }
  else if (carry === 'busur') { b.Box(C.WoodDark, -0.16, 0.36, -0.12, 0.035, 0.6, 0.035, 0, 12); b.Box(C.ClothPale, -0.16, 0.36, -0.08, 0.01, 0.56, 0.01, 0, 12); }
  else if (carry === 'keris') { b.Box(C.Bamboo, 0, 0.42, -0.16, 0.2, 0.08, 0.14); b.Box(C.Iron, 0, 0.5, -0.16, 0.05, 0.03, 0.4, 0, 0, 90); }
  else if (carry === 'rice') { b.Round(C.Straw, 0, 0.34, -0.2, 0.1, 0.07, 0.24, 7); b.Round(C.PaddyGreen, 0, 0.58, -0.2, 0.07, 0.14, 0.14, 7); }
  else if (carry) {
    // A pikulan: two baskets on a shoulder pole.
    b.Box(C.Bamboo, 0, 0.58, 0.02, 0.96, 0.035, 0.035);
    for (const x of [-0.44, 0.44]) {
      b.Box(C.BambooDark, x, 0.34, 0.02, 0.02, 0.25, 0.02);
      b.Round(C.BambooDark, x, 0.16, 0.02, 0.09, 0.14, 0.16, 7);
      if (carry === 'fruit') { b.Round(C.Mango, x - 0.04, 0.28, 0.02, 0.06, 0.05, 0.1, 5); b.Round(C.Banana, x + 0.04, 0.28, 0.04, 0.06, 0.04, 0.1, 5); }
      else if (carry === 'fish') for (const dz of [-0.05, 0.05]) b.Taper(C.FishScale, x, 0.27, 0.02 + dz, 0.16, 0.05, 0.04, 0.03, 0.06);
      else if (carry === 'nira' || carry === 'tuak') b.Round(carry === 'tuak' ? C.Jar : C.Bamboo, x, 0.22, 0.02, 0.07, 0.07, 0.26, 6);
      else if (carry === 'iron') for (const dx of [-0.05, 0.05]) b.Round(C.Ore, x + dx, 0.26, 0.02, 0.07, 0.04, 0.08, 5);
      else b.Round(carry === 'brick' ? C.Brick : C.Clay, x, 0.28, 0.02, 0.12, 0.07, 0.09, 6);
    }
  }
  // Tools for everyday work.
  if (tool === 'pound') b.Round(C.Wood, 0, 0.12, 0.2, 0.035, 0.035, 0.86, 6);
  else if (tool === 'fish') {
    b.Round(C.Bamboo, 0.12, 0.4, 0.1, 0.018, 0.01, 0.95, 5, 0, 58);
    b.Box(C.ClothPale, 0.12, 0.1, 0.9, 0.01, 0.8, 0.01);
  } else if (tool === 'sweep') {
    b.Round(C.Bamboo, 0.1, 0.12, 0.34, 0.018, 0.018, 0.6, 5, 0, -24);
    b.Round(C.Straw, 0.1, 0, 0.38, 0.1, 0.03, 0.16, 6, 0, -12);
  } else if (tool === 'mend') {
    b.Round(C.Wood, 0.16, 0.42, 0.12, 0.016, 0.016, 0.28, 5, 0, 40);
    b.Box(C.Iron, 0.16, 0.6, 0.28, 0.05, 0.07, 0.13);
  } else if (tool) ;
  else if (job === 'logger' && !carry) {
    b.Round(C.Wood, 0.17, 0.3, 0.08, 0.018, 0.018, 0.42, 5, 0, 30);
    b.Box(C.Iron, 0.17, 0.62, 0.29, 0.04, 0.1, 0.14);
  }
  return b.mesh;
}

function Raider(b) {
  for (const x of [-0.07, 0.07]) b.Box(C.Skin, x, 0, 0, 0.09, 0.24, 0.1);
  b.Taper(C.Thatch, 0, 0.2, 0, 0.28, 0.22, 0.24, 0.17, 0.16);
  b.Box(C.RaiderRed, 0, 0.36, 0, 0.26, 0.28, 0.17);
  b.Head(C.Skin, 0, 0.64, 0, 0.09, 0.17);
  b.Box(C.Thatch, 0, 0.74, 0, 0.21, 0.09, 0.21);
  b.Round(C.Wood, 0.19, 0.3, 0.08, 0.028, 0.028, 0.52, 5, 0, 14);
  b.Round(C.Ember, 0.19, 0.8, 0.2, 0.09, 0.05, 0.12, 6);
  b.Round(C.Gold, 0.19, 0.9, 0.2, 0.06, 0, 0.17, 6);
}

/** The two-coloured standard of a kingdom on a bamboo pole: gula kelapa, red over white, for Wilwatikta. */
function Standard(owner) {
  const b = new ModelBuilder(), [top, bottom] = owner === 'player' ? [C.Banner, C.BannerWhite] : owner === 'team' ? ['Team_A', 'Team_B'] : [`Lord_${owner}_0`, `Lord_${owner}_1`];
  b.Round(C.Bamboo, 0, 0, 0, 0.05, 0.035, 3.3, 6);
  b.Box(top, 0.34, 2.72, 0, 0.62, 0.36, 0.03);
  b.Box(bottom, 0.34, 2.36, 0, 0.62, 0.36, 0.03);
  b.Round(C.Gold, 0, 3.3, 0, 0.07, 0, 0.2, 6);
  return b.mesh;
}

function Mine(b) {
  // A shaft with a timber headframe and windlass, a heap of rusty ore and a basket.
  b.Box(C.Soil, 0, 0, 0, 1.86, 0.05, 1.86);
  b.Box(C.StoneDark, -0.25, 0.05, 0.2, 0.9, 0.12, 0.9);
  b.Box(C.Thatch, -0.25, 0.1, 0.2, 0.56, 0.04, 0.56);
  for (const x of [-0.62, 0.12]) { b.Box(C.Wood, x, 0.1, 0.2, 0.08, 1.15, 0.08, 0, x < 0 ? -10 : 10); }
  b.Box(C.WoodDark, -0.25, 1.18, 0.2, 0.86, 0.08, 0.08);
  b.Round(C.Wood, -0.25, 0.98, 0.2, 0.09, 0.09, 0.5, 7, 90, 90);
  b.Box(C.ClothPale, -0.25, 0.4, 0.2, 0.015, 0.56, 0.015);
  for (const [x, z, r] of [[0.5, -0.45, 0.32], [0.7, -0.1, 0.22], [0.25, -0.7, 0.2]]) { b.Round(C.Ore, x, 0.04, z, r, r * 0.45, r * 0.8, 6); b.Round(C.OreLight, x + 0.05, r * 0.6, z, r * 0.4, 0.04, r * 0.3, 5); }
  b.Round(C.BambooDark, -0.7, 0.04, -0.6, 0.15, 0.2, 0.2, 8);
  b.Round(C.Ore, -0.7, 0.2, -0.6, 0.16, 0.06, 0.06, 6);
}

function Tapper(b) {
  // A small hut where nira ferments into tuak: bamboo tubes, clay jars, and a ladder for climbing palms.
  b.Box(C.Soil, 0, 0, 0, 1.86, 0.05, 1.86);
  for (const x of [-0.55, 0.45]) for (const z of [0.05, 0.75]) b.Box(C.WoodDark, x, 0, z, 0.08, 1.0, 0.08);
  b.Box(C.Bamboo, -0.05, 0.05, 0.79, 1.0, 0.7, 0.05);
  b.Taper(C.Thatch, -0.05, 0.98, 0.4, 1.4, 1.1, 0.6, 0.1, 0.5);
  for (let i = 0; i < 4; i++) b.Round(C.Bamboo, -0.4 + i * 0.22, 0.05, 0.5, 0.06, 0.06, 0.5, 6);
  for (const [x, z] of [[0.5, -0.4], [0.2, -0.6], [-0.15, -0.45]]) { b.Round(C.Jar, x, 0.04, z, 0.14, 0.09, 0.34, 8); b.Round(C.Jar, x, 0.38, z, 0.09, 0.1, 0.05, 8); }
  b.Box(C.Bamboo, -0.72, 0.02, -0.4, 0.05, 1.5, 0.05, 0, 14);
  b.Box(C.Bamboo, -0.52, 0.02, -0.4, 0.05, 1.5, 0.05, 0, 14);
  for (let i = 0; i < 4; i++) b.Box(C.BambooDark, -0.62 + i * 0.09, 0.3 + i * 0.32, -0.4, 0.22, 0.03, 0.03);
}

function Inn(b) {
  // Warung tuak: an open bale with a bench, a counter and big gentong jars.
  b.Box(C.StoneDark, 0, 0, 0, 1.8, 0.1, 1.8);
  for (const x of [-0.78, 0.78]) for (const z of [-0.78, 0.78]) b.Box(C.Wood, x, 0.1, z, 0.09, 1.0, 0.09);
  b.Taper(C.RoofTile, 0, 1.06, 0, 2.0, 2.0, 0.9, 0.9, 0.36);
  b.Taper(C.RoofTile, 0, 1.42, 0, 0.9, 0.9, 0.1, 0.1, 0.42);
  b.Box(C.WoodDark, 0, 0.1, 0.5, 1.3, 0.52, 0.3);
  b.Box(C.Wood, 0, 0.62, 0.5, 1.4, 0.05, 0.4);
  for (const x of [-0.4, 0.15]) { b.Round(C.Jar, x, 0.67, 0.5, 0.07, 0.05, 0.16, 6); }
  b.Box(C.Wood, 0, 0.3, -0.45, 1.3, 0.06, 0.3);
  for (const x of [-0.55, 0.55]) b.Box(C.WoodDark, x, 0.1, -0.45, 0.06, 0.2, 0.26);
  for (const [x, z] of [[0.7, 0.05], [0.66, -0.3]]) { b.Round(C.Jar, x, 0.1, z, 0.17, 0.12, 0.42, 8); b.Round(C.Jar, x, 0.52, z, 0.11, 0.13, 0.06, 8); }
}

function Candi(b) {
  // A red-brick temple after the East Javanese candi of Trowulan: a stepped base, a body with a
  // false door on each side, and a roof of shrinking tiers under a pinnacle.
  b.Box(C.StoneDark, 0, 0, 0, 2.94, 0.12, 2.94);
  b.Box(C.BrickDark, 0, 0.12, 0, 2.6, 0.34, 2.6);
  b.Box(C.Brick, 0, 0.46, 0, 2.2, 0.34, 2.2);
  b.Box(C.BrickLight, 0, 0.8, 0, 2.26, 0.07, 2.26);
  b.Box(C.Brick, 0, 0.87, 0, 1.6, 1.15, 1.6);
  for (const yaw of [0, 90, 180, 270]) {
    b.At(0, 0, 0, yaw);
    b.Box(C.BrickDark, 0, 0.98, 0.81, 0.52, 0.86, 0.06);
    b.Box(C.Stone, 0, 1.72, 0.83, 0.62, 0.2, 0.05);
    b.Box(C.Brick, 0, 0.12, 1.44, 0.56, 0.34, 0.24);
    b.Box(C.Brick, 0, 0.46, 1.2, 0.56, 0.34, 0.2);
  }
  b.At(0, 0, 0);
  let y = 2.02, w = 1.8;
  for (let i = 0; i < 4; i++) { b.Box(C.BrickLight, 0, y, 0, w, 0.08, w); b.Taper(C.Brick, 0, y + 0.08, 0, w * 0.9, w * 0.9, w * 0.72, w * 0.72, 0.42); y += 0.5; w *= 0.74; }
  b.Round(C.Brick, 0, y, 0, w * 0.6, 0.05, 0.6, 8);
  b.Round(C.Stone, 0, y + 0.6, 0, 0.06, 0.02, 0.22, 6);
}

function Market(b) {
  // A pasar: rows of thatched stalls with goods, and a gentong at the corner.
  b.Box(C.Soil, 0, 0, 0, 2.9, 0.04, 2.9);
  const goods = [C.Mango, C.Banana, C.ClothFarm, C.Banner, C.FishScale, C.Straw];
  for (const [x, z, k] of [[-0.8, -0.8, 0], [0.8, -0.8, 1], [-0.8, 0.75, 2], [0.8, 0.75, 3]]) {
    for (const dx of [-0.45, 0.45]) for (const dz of [-0.35, 0.35]) b.Box(C.Wood, x + dx, 0.04, z + dz, 0.06, 0.9, 0.06);
    b.Taper(C.Thatch, x, 0.9, z, 1.18, 0.98, 0.5, 0.12, 0.42);
    b.Box(C.Wood, x, 0.36, z, 0.9, 0.06, 0.7);
    for (let i = 0; i < 3; i++) b.Round(goods[(k + i) % goods.length], x - 0.28 + i * 0.28, 0.42, z, 0.11, 0.06, 0.08, 6);
  }
  b.Round(C.Jar, 1.2, 0.04, 0, 0.16, 0.1, 0.4, 8);
  b.Round(C.BambooDark, -1.2, 0.04, 0, 0.16, 0.2, 0.2, 8);
}

function Armory(b) {
  // A brick store with a tile roof; racks of spears and bows by the door.
  b.Box(C.StoneDark, 0, 0, 0, 1.86, 0.12, 1.86);
  b.Box(C.Brick, 0, 0.12, 0.2, 1.6, 1.0, 1.2);
  b.Box(C.BrickLight, 0, 1.1, 0.2, 1.68, 0.06, 1.28);
  b.Box(C.WoodDark, 0, 0.12, -0.41, 0.44, 0.7, 0.05);
  b.Taper(C.RoofTile, 0, 1.16, 0.2, 1.9, 1.5, 1.2, 0.2, 0.7);
  b.Box(C.Wood, -0.55, 0.62, -0.62, 0.6, 0.05, 0.06);
  for (const x of [-0.75, -0.6, -0.45, -0.3]) { b.Round(C.Bamboo, x, 0.12, -0.7, 0.02, 0.02, 0.95, 5, 0, 6); b.Round(C.Iron, x, 1.06, -0.61, 0.04, 0, 0.14, 4, 0, 6); }
  for (const x of [0.4, 0.62]) { b.Box(C.WoodDark, x, 0.3, -0.64, 0.035, 0.6, 0.035, 0, 10); b.Box(C.ClothPale, x + 0.04, 0.3, -0.64, 0.01, 0.56, 0.01, 0, 10); }
  Pennant(b, 0.85, 0.12, -0.85);
}

function Workshop(b, made) {
  // An open workshop shed, with finished pieces leaning on a rack.
  b.Box(C.Soil, 0, 0, 0, 1.86, 0.05, 1.86);
  for (const x of [-0.7, 0.7]) for (const z of [-0.2, 0.7]) b.Box(C.WoodDark, x, 0, z, 0.09, 1.05, 0.09);
  b.Box(C.Bamboo, 0, 0.05, 0.74, 1.4, 0.6, 0.05);
  b.Taper(C.Thatch, 0, 1.02, 0.25, 1.7, 1.3, 0.9, 0.12, 0.55);
  b.Box(C.Wood, -0.1, 0.05, 0.2, 0.9, 0.42, 0.4);
  b.Round(C.Trunk, 0.55, 0.05, -0.55, 0.1, 0.1, 0.5, 6, 90, 90);
  b.Round(C.Trunk, 0.55, 0.16, -0.65, 0.1, 0.1, 0.5, 6, 90, 90);
  b.Box(C.Wood, -0.55, 0.6, -0.6, 0.6, 0.05, 0.06);
  if (made === 'tombak') for (const x of [-0.78, -0.64, -0.5, -0.36]) { b.Round(C.Bamboo, x, 0.05, -0.68, 0.02, 0.02, 1.05, 5, 0, 6); b.Round(C.Iron, x, 1.08, -0.58, 0.04, 0, 0.14, 4, 0, 6); }
  else for (const x of [-0.76, -0.55, -0.34]) { b.Box(C.WoodDark, x, 0.08, -0.66, 0.035, 0.75, 0.035, 0, 8); b.Box(C.ClothPale, x + 0.05, 0.08, -0.66, 0.01, 0.7, 0.01, 0, 8); }
}

function Smithy(b) {
  // Pande besi: a forge with glowing coals under a roof, an anvil, and a quench trough.
  b.Box(C.Soil, 0, 0, 0, 1.86, 0.05, 1.86);
  for (const x of [-0.75, 0.75]) for (const z of [-0.6, 0.7]) b.Box(C.WoodDark, x, 0, z, 0.09, 1.1, 0.09);
  b.Taper(C.RoofTile, 0, 1.08, 0.05, 1.9, 1.7, 0.8, 0.2, 0.55);
  b.Box(C.Brick, -0.3, 0.05, 0.35, 0.8, 0.5, 0.6);
  b.Box(C.Ember, -0.3, 0.55, 0.35, 0.5, 0.05, 0.36);
  b.Box(C.Brick, -0.3, 0.55, 0.62, 0.3, 0.9, 0.2);
  b.Box(C.Wood, 0.35, 0.05, -0.15, 0.26, 0.3, 0.26);
  b.Taper(C.Iron, 0.35, 0.35, -0.15, 0.22, 0.14, 0.36, 0.16, 0.12);
  b.Box(C.WoodDark, 0.45, 0.05, 0.5, 0.5, 0.25, 0.3);
  b.Box(C.Water, 0.45, 0.28, 0.5, 0.42, 0.02, 0.22);
}

function Garden(b) {
  // A taman: a little open pavilion, flowering frangipani, clipped shrubs and a brick path.
  b.Box(C.GrassLush, 0, 0, 0, 1.9, 0.04, 1.9);
  b.Box(C.BrickLight, 0, 0.04, 0, 0.3, 0.02, 1.9);
  b.Box(C.Stone, 0.45, 0.04, 0.45, 0.7, 0.12, 0.7);
  for (const x of [0.15, 0.75]) for (const z of [0.15, 0.75]) b.Box(C.Wood, x, 0.16, z, 0.06, 0.62, 0.06);
  b.Taper(C.RoofTile, 0.45, 0.78, 0.45, 0.9, 0.9, 0.1, 0.1, 0.42);
  for (const [x, z] of [[-0.55, 0.55], [-0.55, -0.5], [0.55, -0.55]]) { b.Round(C.Trunk, x, 0.04, z, 0.05, 0.04, 0.4, 5); b.Blob(C.Leaf, x, 0.34, z, 0.25, 0.15, 0.24, 61 + x * 5 + z); for (const [dx, dz] of [[0.12, 0.08], [-0.1, 0.12], [0.02, -0.14]]) b.Round(C.Frangipani, x + dx, 0.58, z + dz, 0.05, 0.03, 0.04, 5); }
  for (const z of [-0.85, 0.85]) for (const x of [-0.85, 0.85]) b.Blob(C.Shrub, x, 0.03, z, 0.13, 0.1, 0.13, 71 + x * 5 + z);
  for (const [x, z] of [[-0.3, -0.75], [0.3, -0.2], [-0.3, 0.2]]) b.Round(C.Flower, x, 0.04, z, 0.05, 0.04, 0.08, 5);
}

function Pool(b) {
  // A brick-lined pool like Kolam Segaran at Trowulan, with steps down to the water.
  b.Box(C.BrickDark, 0, 0, 0, 2.94, 0.18, 2.94);
  b.Box(C.Water2, 0, 0.02, 0, 2.4, 0.15, 2.4);
  for (const [x, z, w, d] of [[0, 1.3, 2.9, 0.3], [0, -1.3, 2.9, 0.3], [1.3, 0, 0.3, 2.3], [-1.3, 0, 0.3, 2.3]]) b.Box(C.Brick, x, 0.18, z, w, 0.1, d);
  for (let i = 0; i < 3; i++) b.Box(C.BrickLight, 0, 0.18 - i * 0.05, -1.08 + i * 0.12, 0.7, 0.05, 0.14);
  for (const [x, z] of [[-0.6, 0.5], [0.5, 0.3], [0.2, -0.6]]) { b.Round(C.Leaf, x, 0.17, z, 0.14, 0.14, 0.01, 8); b.Round(C.Flower, x + 0.05, 0.18, z, 0.04, 0.02, 0.05, 5); }
}

function Stocks(b) {
  // Pasung: a heavy wooden frame. Something to be afraid of.
  b.Box(C.Soil, 0, 0, 0, 0.9, 0.04, 0.9);
  for (const x of [-0.32, 0.32]) b.Box(C.WoodDark, x, 0.04, 0, 0.1, 0.8, 0.12);
  b.Box(C.Wood, 0, 0.36, 0, 0.8, 0.16, 0.14);
  b.Box(C.WoodDark, 0, 0.84, 0, 0.84, 0.08, 0.14);
}

function Barracks(b) {
  b.Box(C.StoneDark, 0, 0, 0, 2.92, 0.1, 1.9);
  b.Box(C.Soil, 0, 0.1, -0.42, 2.8, 0.03, 0.96);
  b.Box(C.Stone, 0, 0.1, 0.44, 2.72, 0.14, 0.94);
  b.Box(C.Brick, 0, 0.24, 0.5, 2.5, 0.78, 0.74);
  b.Box(C.BrickLight, 0, 0.98, 0.5, 2.58, 0.07, 0.82);
  b.Box(C.WoodDark, 0, 0.24, 0.11, 0.46, 0.62, 0.06);
  for (const x of [-0.8, 0.8]) b.Box(C.Thatch, x, 0.5, 0.12, 0.34, 0.24, 0.05);
  for (const x of [-1.24, -0.42, 0.42, 1.24]) b.Box(C.WoodDark, x, 0.13, -0.02, 0.09, 0.92, 0.09);
  b.Taper(C.Thatch, 0, 1.04, 0.36, 2.96, 1.3, 2.1, 0.14, 0.72);
  b.Box(C.Gold, 0, 1.74, 0.36, 2.2, 0.07, 0.14);
  // Weapon rack, straw dummy and two red pennants.
  b.Box(C.Wood, -0.86, 0.5, -0.62, 0.8, 0.05, 0.06);
  for (const x of [-1.22, -0.5]) b.Box(C.Wood, x, 0.1, -0.62, 0.06, 0.46, 0.06);
  for (const x of [-1.08, -0.88, -0.68]) { b.Round(C.Bamboo, x, 0.12, -0.74, 0.02, 0.02, 0.86, 5, 0, 8); b.Round(C.Iron, x, 0.96, -0.62, 0.045, 0, 0.16, 4, 0, 8); }
  b.Box(C.Wood, 0.72, 0.1, -0.55, 0.06, 0.72, 0.06);
  b.Box(C.Wood, 0.72, 0.5, -0.55, 0.46, 0.05, 0.05);
  b.Round(C.Straw, 0.72, 0.3, -0.55, 0.13, 0.15, 0.34, 7);
  b.Round(C.Straw, 0.72, 0.68, -0.55, 0.09, 0.08, 0.16, 7);
  for (const x of [-1.36, 1.36]) {
    b.Round(C.Bamboo, x, 0.1, -0.84, 0.035, 0.025, 1.9, 5);
    b.Box(C.Banner, x + 0.13, 0.95, -0.84, 0.22, 0.95, 0.03);
    b.Box(C.Gold, x + 0.13, 1.2, -0.84, 0.23, 0.1, 0.04);
  }
}

/** Faces +Z. */
function Soldier(kind) {
  if (kind === 'pendobrak') { const r = new ModelBuilder(); Ram(r, true); return r.mesh; }
  if (kind === 'ketapel') { const r = new ModelBuilder(); Catapult(r); r.Box(C.Banner, 0.42, 1.25, 0.1, 0.03, 0.14, 0.26); r.Box(C.BannerWhite, 0.42, 1.11, 0.1, 0.03, 0.14, 0.26); r.Box(C.Bamboo, 0.42, 0.5, 0.1, 0.03, 0.9, 0.03); return r.mesh; }
  if (kind === 'raja' || kind === 'ratu') { const r = figure(); Royal(r, kind === 'ratu', C.Banner, C.BannerWhite); return r.mesh; }
  if (kind === 'kavaleri') { const r = figure(); Rider(r); return r.mesh; }
  if (kind === 'tameng') {
    const r = figure();
    for (const x of [-0.07, 0.07]) r.Box(C.Skin, x, 0, 0, 0.09, 0.24, 0.1);
    r.Taper(C.ClothPale, 0, 0.18, 0, 0.3, 0.24, 0.25, 0.18, 0.2);
    r.Box(C.ClothGuard, 0, 0.37, 0, 0.28, 0.28, 0.18); r.Box(C.Banner, 0, 0.36, 0, 0.3, 0.05, 0.2);
    r.Head(C.Skin, 0, 0.65, 0, 0.09, 0.17); r.Box(C.Iron, 0, 0.76, 0, 0.22, 0.08, 0.22);
    Arms(r, 0.165, 0.37);
    // A tall wooden shield painted red and white, and a short spear.
    r.Box(C.WoodDark, 0, 0.04, 0.2, 0.5, 0.82, 0.05); r.Box(C.Banner, 0, 0.45, 0.225, 0.42, 0.36, 0.02); r.Box(C.BannerWhite, 0, 0.12, 0.225, 0.42, 0.3, 0.02);
    r.Round(C.Gold, 0, 0.46, 0.235, 0.07, 0.03, 0.03, 6, 0, 90);
    r.Round(C.Bamboo, 0.2, 0.1, 0, 0.022, 0.022, 0.86, 5, 0, 8); r.Round(C.Iron, 0.2, 0.95, 0.12, 0.045, 0, 0.16, 4, 0, 8);
    return r.mesh;
  }
  const b = figure(), elite = kind === 'bhayangkara', archer = kind === 'panah';
  for (const x of [-0.07, 0.07]) b.Box(C.Skin, x, 0, 0, 0.09, 0.24, 0.1);
  b.Taper(elite ? C.Banner : archer ? C.ClothFarm : C.ClothPale, 0, 0.18, 0, 0.3, 0.24, 0.25, 0.18, 0.2);
  b.Box(elite ? C.Thatch : C.ClothGuard, 0, 0.37, 0, 0.28, 0.28, 0.18);
  b.Box(elite ? C.Gold : C.Banner, 0, 0.36, 0, 0.3, 0.05, 0.2);
  b.Head(C.Skin, 0, 0.65, 0, 0.09, 0.17);
  Arms(b, 0.165, 0.37);
  if (elite) {
    b.Box(C.Gold, 0, 0.5, 0.09, 0.16, 0.1, 0.02);
    b.Box(C.Gold, 0, 0.76, 0, 0.21, 0.05, 0.21);
    b.Round(C.Gold, 0, 0.81, 0, 0.1, 0.02, 0.15, 6);
    b.Box(C.Banner, -0.2, 0.3, 0.1, 0.06, 0.42, 0.26);
    b.Box(C.Gold, -0.235, 0.44, 0.1, 0.02, 0.14, 0.12);
    b.Box(C.WoodDark, 0.19, 0.42, 0.1, 0.05, 0.05, 0.1);
    b.Taper(C.Iron, 0.19, 0.45, 0.14, 0.05, 0.03, 0.02, 0.01, 0.5, 0, 38);
    return b.mesh;
  }
  b.Box(C.Banner, 0, 0.76, 0, 0.21, 0.07, 0.21);
  b.Box(C.Banner, 0, 0.72, -0.12, 0.08, 0.1, 0.03);
  if (archer) {
    b.Round(C.Wood, 0.08, 0.36, -0.14, 0.05, 0.06, 0.34, 6, 0, -8);
    for (const x of [0.05, 0.1]) b.Box(C.ClothPale, x, 0.68, -0.19, 0.02, 0.1, 0.02);
    // The bow, drawn as three straight pieces, with its string.
    b.Box(C.WoodDark, -0.16, 0.36, 0.24, 0.035, 0.28, 0.035);
    b.Box(C.WoodDark, -0.16, 0.62, 0.24, 0.03, 0.24, 0.03, 0, -32);
    b.Box(C.WoodDark, -0.16, 0.17, 0.12, 0.03, 0.24, 0.03, 0, 32);
    b.Box(C.ClothPale, -0.16, 0.18, 0.12, 0.012, 0.64, 0.012);
    return b.mesh;
  }
  b.Round(C.Banner, -0.2, 0.46, 0.06, 0.18, 0.18, 0.04, 9, 0, 90);
  b.Round(C.Gold, -0.2, 0.46, 0.1, 0.07, 0.03, 0.04, 6, 0, 90);
  b.Round(C.Bamboo, 0.19, 0.1, 0, 0.024, 0.024, 1.04, 5, 0, 10);
  b.Round(C.Iron, 0.19, 1.12, 0.18, 0.05, 0, 0.2, 4, 0, 10);
  return b.mesh;
}

/** A king or queen of Wilwatikta (or a rival lord) under a golden parasol: makuta crown, sash, keris. */
function Royal(b, queen, cloth, sash) {
  for (const x of [-0.075, 0.075]) b.Box(C.Skin, x, 0, 0, 0.095, 0.26, 0.11);
  // A long kain to the ankles, the queen's falling wider.
  b.Taper(cloth, 0, 0.04, 0, queen ? 0.4 : 0.34, queen ? 0.36 : 0.3, 0.27, 0.21, queen ? 0.4 : 0.34);
  b.Box(C.Gold, 0, 0.36, 0, 0.31, 0.05, 0.23);
  b.Box(queen ? cloth : C.Skin, 0, 0.4, 0, 0.29, 0.29, 0.19);
  b.Box(sash, 0.02, 0.48, 0, 0.32, 0.06, 0.21, 0, 0, 0, 38);
  for (const x of [-0.17, 0.17]) { b.Box(C.Skin, x, 0.4, 0.02, 0.07, 0.25, 0.09); b.Round(C.Gold, x, 0.56, 0.02, 0.05, 0.05, 0.04, 6); }
  b.Round(C.Gold, 0, 0.66, 0, 0.13, 0.13, 0.03, 8);
  b.Head(C.Skin, 0, 0.69, 0, 0.095, 0.18);
  // The makuta: a tall golden crown, a lotus bud on top; the queen's lower with a bun behind.
  if (queen) { b.Round(C.Thatch, 0, 0.82, -0.08, 0.09, 0.08, 0.1, 7); b.Taper(C.Gold, 0, 0.84, 0, 0.21, 0.21, 0.15, 0.15, 0.12); b.Round(C.Gold, 0, 0.96, 0, 0.04, 0, 0.1, 6); }
  else { b.Taper(C.Gold, 0, 0.83, 0, 0.21, 0.21, 0.12, 0.12, 0.22); b.Round(C.Gold, 0, 1.05, 0, 0.06, 0.02, 0.14, 6); b.Box(C.Banner, 0, 0.9, 0.11, 0.08, 0.06, 0.02); }
  // A keris at the back of the waist.
  b.Box(C.WoodDark, -0.09, 0.42, -0.13, 0.05, 0.16, 0.05, 0, 0, 0, -30);
  // The payung agung, held over the ruler.
  b.Round(C.Bamboo, 0.24, 0.2, -0.16, 0.018, 0.018, 1.45, 5);
  b.Taper(C.Gold, 0.24, 1.5, -0.16, 0.95, 0.95, 0.1, 0.1, 0.16);
  b.Box(sash, 0.24, 1.48, -0.16, 0.92, 0.05, 0.92);
  b.Round(C.Gold, 0.24, 1.66, -0.16, 0.05, 0.01, 0.12, 6);
}

/** A horseman of Wilwatikta with a long spear. Faces +z like every unit. */
function Rider(b) {
  // The horse.
  if (ModelBuilder.detail >= 2) Quadruped(b, { coat: C.Horse, leg: C.HorseDark, hoof: C.Thatch, k: 1, X: 0.11, Z: 0.3, H: 0.4, W: 0.27, D: 0.27, L: 0.8, mane: C.HorseDark, horse: true });
  else {
    for (const [x, z] of [[-0.11, 0.3], [0.11, 0.3], [-0.11, -0.3], [0.11, -0.3]]) b.Box(C.HorseDark, x, 0, z, 0.07, 0.42, 0.08);
    b.Box(C.Horse, 0, 0.4, 0, 0.27, 0.27, 0.8);
    b.Box(C.Horse, 0, 0.5, 0.36, 0.14, 0.34, 0.16, 0, 35);
    b.Box(C.Horse, 0, 0.75, 0.56, 0.12, 0.13, 0.3);
    b.Box(C.HorseDark, 0, 0.52, 0.3, 0.04, 0.3, 0.12, 0, 35);
    b.Box(C.HorseDark, 0, 0.2, -0.42, 0.05, 0.32, 0.06, 0, -25);
  }
  b.Box(C.Banner, 0, 0.66, 0, 0.3, 0.04, 0.34);
  // The rider.
  for (const x of [-0.16, 0.16]) b.Box(C.ClothPale, x, 0.5, 0.02, 0.07, 0.22, 0.1);
  b.Box(C.ClothGuard, 0, 0.7, 0, 0.25, 0.26, 0.16); b.Box(C.Banner, 0, 0.7, 0, 0.27, 0.05, 0.18);
  b.Head(C.Skin, 0, 0.97, 0, 0.085, 0.16); b.Box(C.Banner, 0, 1.08, 0, 0.2, 0.06, 0.2);
  Arms(b, 0.152, 0.7);
  b.Round(C.Bamboo, 0.18, 0.55, -0.1, 0.02, 0.02, 1.25, 5, 0, 30); b.Round(C.Iron, 0.18, 1.62, 0.52, 0.045, 0, 0.18, 4, 0, 30);
}

/**
 * A close-up four-legged animal facing +z: a barrel body with chest and haunches, jointed legs with hooves,
 * a neck and a long head with eyes and ears. Sizes as in the blocky recipes: legs X, Z from the middle and
 * H tall; the body W wide, D deep and L long; all times k.
 */
function Quadruped(b, o) {
  const { coat, leg = coat, sock = null, hoof, k, mane = null } = o, X = o.X * k, Z = o.Z * k, H = o.H * k, W = o.W * k, D = o.D * k, L = o.L * k;
  b.limb = true;
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const x = sx * X * 0.85, z = sz * Z, r = 0.026 * k;
    b.Round(hoof, x, 0, z, r * 1.15, r * 1.05, 0.045 * k, 10);
    b.Round(sock || leg, x, 0.04 * k, z, r * 0.9, r * 1.05, H * 0.5, 12);
    // The upper leg reaches well into the body, which is round and so rises toward its sides.
    b.Round(leg, x, H * 0.5, z + (sz > 0 ? 0.008 : -0.01), r * 1.05, r * (sz > 0 ? 1.9 : 2.3), H * 0.5 + D * 0.5, 12);
  }
  b.limb = false;
  b.Blob(coat, 0, H - D * 0.08, 0, W * 0.5, D * 0.56, L * 0.5, 3, 0.03);
  b.Blob(coat, 0, H, L * 0.26, W * 0.5, D * 0.54, L * 0.24, 4, 0.03);
  b.Blob(coat, 0, H + D * 0.04, -L * 0.28, W * 0.52, D * 0.52, L * 0.24, 5, 0.03);
  if (o.hump) b.Blob(coat, 0, H + D * 0.62, L * 0.2, W * 0.32, D * 0.28, L * 0.16, 6, 0.03);
  if (o.rump) b.Blob(o.rump, 0, H + D * 0.2, -L * 0.47, W * 0.36, D * 0.3, L * 0.05, 7, 0);
  // Neck and head.
  const tilt = o.horse ? 35 : 30, neck = (o.horse ? 0.36 : 0.28) * k, nz = L * 0.38, ny = H + D * 0.5;
  b.Round(coat, 0, ny, nz, W * 0.3, W * 0.22, neck, 14, 0, tilt);
  if (mane) b.Box(mane, 0, ny + 0.06 * k, nz - 0.05 * k, 0.03 * k, neck * 0.95, 0.06 * k, 0, tilt);
  const hy = ny + Math.cos(tilt * RAD) * neck - 0.04 * k, hz = nz + Math.sin(tilt * RAD) * neck, len = (o.horse ? 0.3 : 0.22) * k;
  b.Blob(coat, 0, hy - 0.03 * k, hz + len * 0.2, 0.06 * k, 0.065 * k, len * 0.5, 8, 0.02);
  b.Blob(o.horse ? C.HorseDark : coat, 0, hy - 0.045 * k, hz + len * 0.62, 0.045 * k, 0.045 * k, len * 0.2, 9, 0);
  for (const s of [-1, 1]) {
    b.Blob('Eye', s * 0.05 * k, hy + 0.02 * k, hz + len * 0.25, 0.012 * k, 0.012 * k, 0.012 * k, 0, 0);
    b.Round(coat, s * 0.04 * k, hy + 0.05 * k, hz + len * 0.02, 0.012 * k, 0.004, 0.07 * k, 8, s * 80, 35);
  }
  if (o.horns === 'banteng') for (const s of [-1, 1]) {
    b.Round(C.StoneDark, s * 0.05 * k, hy + 0.06 * k, hz + 0.02, 0.018 * k, 0.014 * k, 0.11 * k, 10, s * 90, 75);
    b.Round(C.StoneDark, s * 0.15 * k, hy + 0.085 * k, hz + 0.02, 0.014 * k, 0.003, 0.1 * k, 10, s * 90, 20);
  } else if (o.horns === 'antler') for (const s of [-1, 1]) {
    b.Round(C.Trunk, s * 0.04, hy + 0.06, hz, 0.012, 0.009, 0.26, 8, s * 90, 18);
    b.Round(C.Trunk, s * 0.08, hy + 0.2, hz, 0.009, 0.004, 0.13, 8, s * 90, 50);
    b.Round(C.Trunk, s * 0.06, hy + 0.14, hz + 0.01, 0.008, 0.003, 0.1, 8, 0, 35);
  }
  // Tail.
  b.Round(o.horse ? C.HorseDark : coat, 0, H + D * 0.55, -L * 0.48, 0.022 * k, 0.012 * k, (o.horse ? 0.34 : 0.14) * k, 10, 180, o.horse ? 155 : 160);
}

/** Wild animals; they face +z. */
function Animal(kind) {
  const b = figure();
  if (kind === 'kera') {
    for (const [x, z] of [[-0.06, 0.1], [0.06, 0.1], [-0.06, -0.1], [0.06, -0.1]]) b.Box(C.Monkey, x, 0, z, 0.05, 0.16, 0.05);
    b.Box(C.Monkey, 0, 0.15, 0, 0.16, 0.14, 0.3);
    b.Head(C.Monkey, 0, 0.27, 0.17, 0.08, 0.13); b.Box(C.Skin, 0, 0.3, 0.24, 0.07, 0.05, 0.02);
    b.Box(C.Monkey, 0, 0.2, -0.2, 0.03, 0.3, 0.03, 0, -40);
    return b.mesh;
  }
  const big = kind === 'banteng', coat = big ? C.Banteng : C.Deer, k = big ? 1.25 : 1;
  if (ModelBuilder.detail >= 2) {
    Quadruped(b, { coat, sock: big ? C.FurPale : null, hoof: C.HorseDark, k, X: 0.1, Z: 0.24, H: 0.38, W: 0.22, D: 0.22, L: 0.62, hump: big, rump: big ? C.ClothPale : C.DeerLight, horns: big ? 'banteng' : 'antler' });
    return b.mesh;
  }
  for (const [x, z] of [[-0.1, 0.24], [0.1, 0.24], [-0.1, -0.24], [0.1, -0.24]]) { b.Box(coat, x * k, 0, z * k, 0.06 * k, 0.4 * k, 0.07 * k); if (big) b.Box(C.ClothPale, x * k, 0, z * k, 0.065 * k, 0.12, 0.075 * k); }
  b.Box(coat, 0, 0.38 * k, 0, 0.22 * k, 0.22 * k, 0.62 * k);
  if (big) b.Box(C.ClothPale, 0, 0.38 * k, -0.27 * k, 0.2 * k, 0.16 * k, 0.08);
  else b.Box(C.DeerLight, 0, 0.42, -0.3, 0.1, 0.1, 0.04);
  b.Box(coat, 0, 0.46 * k, 0.3 * k, 0.1 * k, 0.26 * k, 0.12 * k, 0, 30);
  b.Box(coat, 0, 0.66 * k, 0.45 * k, 0.1 * k, 0.11 * k, 0.2 * k);
  if (big) for (const s of [-1, 1]) b.Box(C.StoneDark, s * 0.12, 0.74 * k, 0.42 * k, 0.16, 0.035, 0.035, 0, 0, 0, s * 25);
  else for (const s of [-1, 1]) { b.Box(C.Trunk, s * 0.06, 0.74, 0.42, 0.02, 0.26, 0.02, 0, 0, 0, s * 18); b.Box(C.Trunk, s * 0.1, 0.9, 0.44, 0.02, 0.12, 0.02, 0, 0, 0, s * 50); }
  return b.mesh;
}

function Watchtower(b, damage) {
  for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) b.Box(C.Bamboo, x, 0, z, 0.12, 3.6, 0.12, 0, 0, 0, 0);
  for (const y of [0.9, 2.1]) for (const yaw of [0, 90]) { b.At(0, 0, 0, yaw); b.Box(C.BambooDark, 0, y, 0.6, 1.3, 0.06, 0.06, 0, 0, 0, 38); b.At(0, 0, 0); }
  b.Box(C.WoodDark, 0, 3.4, 0, 1.6, 0.12, 1.6);
  for (const [x, z, w, d] of [[0, 0.76, 1.6, 0.08], [0, -0.76, 1.6, 0.08], [0.76, 0, 0.08, 1.6], [-0.76, 0, 0.08, 1.6]]) b.Box(C.Bamboo, x, 3.52, z, w, 0.5, d);
  for (const x of [-0.7, 0.7]) for (const z of [-0.7, 0.7]) b.Box(C.Bamboo, x, 3.52, z, 0.07, 0.8, 0.07);
  if (damage < 2) b.Taper(C.Thatch, 0, 4.3, 0, 1.9, 1.9, 0.12, 0.12, 0.55);
  Pennant(b, 0.7, 3.4, -0.7);
}

function MangonelPlatform(b) {
  b.Box(C.StoneDark, 0, 0, 0, 2.9, 0.5, 2.9);
  b.Box(C.Brick, 0, 0.5, 0, 2.7, 0.35, 2.7);
  for (const x of [-1.3, 1.3]) for (const z of [-1.3, 1.3]) b.Box(C.BrickLight, x, 0.85, z, 0.3, 0.3, 0.3);
  b.At(0, 0.85, 0);
  for (const x of [-0.33, 0.33]) { b.Box(C.Wood, x, 0, 0.28, 0.09, 1.0, 0.09, 0, 0, -22); b.Box(C.Wood, x, 0, -0.36, 0.09, 1.0, 0.09, 0, 0, 22); b.Box(C.WoodDark, x, 0, 0, 0.11, 0.12, 1.4); }
  b.Box(C.Iron, 0, 0.9, -0.02, 0.82, 0.08, 0.08);
  b.Box(C.Trunk, 0, 0.9, 0.1, 0.1, 0.1, 1.6, 0, 0, 30);
  for (const [x, z] of [[-0.9, -0.9], [0.9, -0.95], [-0.95, 0.85]]) b.Round(C.Stone, x, 0, z, 0.16, 0.1, 0.2, 7);
  b.At(0, 0, 0);
}

function Stakes(b, mask, damage) {
  const any = mask !== 0;
  for (const [i, yaw] of [[0, 0], [1, 90], [2, 180], [3, 270]]) {
    if (!(Has(mask, i) || (!any && (i === 1 || i === 3)))) continue;
    b.At(0, 0, 0, yaw);
    b.Box(C.BambooDark, 0, 0.3, 0.25, 0.1, 0.08, 0.5);
    for (const [z, h] of [[0.18, 1.0], [0.38, 0.9]]) if (damage < 2 || z < .3) { b.Round(C.Bamboo, -0.08, 0, z, 0.05, 0.03, h, 5, 0, -28); b.Round(C.Bamboo, 0.08, 0, z, 0.05, 0.03, h, 5, 0, 28); }
    b.At(0, 0, 0);
  }
  b.Round(C.Bamboo, 0, 0, 0, 0.06, 0.03, 1.1, 5);
}

function SaltPan(b) {
  b.Box(C.SandWet, 0, 0, 0, 2.9, 0.05, 1.9);
  for (const [x, z] of [[-0.95, -0.45], [0, -0.45], [0.95, -0.45], [-0.95, 0.45], [0, 0.45]]) { b.Box(C.Clay, x, 0.05, z, 0.88, 0.08, 0.82); b.Box(C.Salt, x, 0.07, z, 0.74, 0.04, 0.68); }
  b.Box(C.Water2, 0.95, 0.06, 0.45, 0.74, 0.04, 0.68);
  for (const [x, z, r] of [[1.15, -0.1, .18], [0.8, -0.05, .14]]) b.Round(C.Salt, x, 0.08, z, r, 0.02, r * 0.9, 7);
  b.Box(C.Bamboo, -1.3, 0.05, 0.85, 0.04, 0.9, 0.04); b.Box(C.Thatch, -1.3, 0.9, 0.85, 0.5, 0.05, 0.3);
}

function CottonField(b) {
  b.Box(C.Soil, 0, 0, 0, 2.9, 0.05, 2.9);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    const x = -1.12 + i * 0.56, z = -1.12 + j * 0.56;
    if (i === 4 && j === 4) continue;
    b.Round(C.Leaf, x, 0.05, z, 0.12, 0.08, 0.36, 6);
    for (const [dx, dz] of [[0.06, 0.05], [-0.05, -0.04]]) b.Round(C.Cotton, x + dx, 0.36, z + dz, 0.05, 0.05, 0.06, 5);
  }
  b.Box(C.Bamboo, 1.12, 0.05, 1.12, 0.05, 1.0, 0.05); b.Taper(C.Thatch, 1.12, 0.95, 1.12, 0.6, 0.6, 0.1, 0.1, 0.3);
}

function Weaver(b) {
  b.Box(C.StoneDark, 0, 0, 0, 1.86, 0.1, 1.86);
  for (const x of [-0.78, 0.78]) for (const z of [-0.6, 0.7]) b.Box(C.Wood, x, 0.1, z, 0.08, 1.15, 0.08);
  b.Taper(C.RoofTile, 0, 1.2, 0.05, 1.95, 1.7, 0.8, 0.2, 0.62);
  // A back-strap loom with half a cloth on it, and finished cloth hung to show.
  b.Box(C.WoodDark, -0.2, 0.1, 0.1, 0.06, 0.5, 0.06); b.Box(C.WoodDark, 0.4, 0.1, 0.1, 0.06, 0.5, 0.06);
  b.Box(C.Cloth2, 0.1, 0.45, 0.1, 0.66, 0.02, 0.5); b.Box(C.Gold, 0.1, 0.46, 0.1, 0.66, 0.02, 0.08);
  b.Box(C.Bamboo, 0, 0.95, 0.68, 1.4, 0.04, 0.04);
  for (const [x, c] of [[-0.45, C.Banner], [0, C.Cloth2], [0.45, C.ClothGuard]]) b.Box(c, x, 0.4, 0.68, 0.36, 0.55, 0.02);
  for (const [x, z] of [[-0.6, -0.55], [-0.4, -0.6]]) b.Round(C.Cotton, x, 0.1, z, 0.12, 0.1, 0.16, 6);
}

function DuckPen(b) {
  b.Box(C.Soil, 0, 0, 0, 1.86, 0.04, 1.86);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.Box(C.Bamboo, Math.cos(a) * 0.85, 0.04, Math.sin(a) * 0.85, 0.04, 0.4, 0.04); }
  b.Box(C.BambooDark, 0, 0.3, 0.85, 1.7, 0.04, 0.03); b.Box(C.BambooDark, 0, 0.3, -0.85, 1.7, 0.04, 0.03);
  b.Box(C.Bamboo, -0.45, 0.04, -0.4, 0.7, 0.45, 0.5); b.Taper(C.Thatch, -0.45, 0.48, -0.4, 0.85, 0.65, 0.2, 0.1, 0.3);
  for (const [x, z, y] of [[0.3, 0.3, 0], [0.5, -0.1, 40], [0.1, 0.55, 200], [0.55, 0.45, 120], [-0.2, 0.35, 300]]) { b.At(x, 0.04, z, y); b.Round(C.Duck, 0, 0, 0, 0.07, 0.06, 0.12, 6); b.Round(C.Duck, 0, 0.1, 0.07, 0.035, 0.035, 0.06, 5); b.Box(C.Mango, 0, 0.13, 0.11, 0.025, 0.015, 0.04); b.At(0, 0, 0); }
  for (const [x, z] of [[-0.55, 0.15], [-0.4, 0.2], [-0.48, 0.3]]) b.Round(C.Egg, x, 0.04, z, 0.03, 0.025, 0.05, 5);
}

function HunterLodge(b) {
  b.Box(C.Soil, 0, 0, 0, 1.86, 0.04, 1.86);
  b.Box(C.Wood, 0, 0.04, 0.2, 1.2, 0.8, 1.0); b.Taper(C.Thatch, 0, 0.84, 0.2, 1.5, 1.3, 0.25, 0.1, 0.65);
  // Antlers over the door and a hide on a frame.
  for (const s of [-1, 1]) b.Box(C.DeerLight, s * 0.1, 0.9, -0.31, 0.02, 0.24, 0.02, 0, 0, 0, s * 25);
  b.Box(C.WoodDark, 0.6, 0.04, -0.55, 0.05, 0.8, 0.05); b.Box(C.WoodDark, -0.1, 0.04, -0.55, 0.05, 0.8, 0.05); b.Box(C.WoodDark, 0.25, 0.8, -0.55, 0.75, 0.04, 0.04);
  b.Box(C.Deer, 0.25, 0.35, -0.55, 0.55, 0.42, 0.02);
  b.Box(C.WoodDark, -0.65, 0.04, -0.5, 0.04, 0.5, 0.04); b.Box(C.WoodDark, -0.65, 0.3, -0.5, 0.03, 0.4, 0.03, 0, 0, 0, 30);
}

function Well(b) {
  b.Round(C.Brick, 0, 0, 0, 0.36, 0.36, 0.45, 10);
  b.Round(C.Water2, 0, 0.42, 0, 0.27, 0.27, 0.02, 10);
  for (const x of [-0.34, 0.34]) b.Box(C.Wood, x, 0.4, 0, 0.06, 0.65, 0.06);
  b.Box(C.Wood, 0, 1.02, 0, 0.74, 0.06, 0.06);
  b.Box(C.Thatch, 0, 1.12, 0, 0.82, 0.05, 0.5, 0, 0, 0, 0);
  b.Round(C.Jar, 0.2, 0.47, 0.2, 0.07, 0.06, 0.12, 6);
}

function Statue(b) {
  b.Box(C.StoneDark, 0, 0, 0, 0.9, 0.3, 0.9); b.Box(C.Stone, 0, 0.3, 0, 0.7, 0.35, 0.7);
  // A seated figure with a halo stone behind: an arca in the East Javanese manner.
  b.Box(C.RockLight, 0, 0.65, 0.02, 0.44, 0.18, 0.36); b.Box(C.RockLight, 0, 0.83, 0, 0.26, 0.42, 0.2);
  b.Round(C.RockLight, 0, 1.25, 0, 0.1, 0.1, 0.2, 7); b.Taper(C.RockLight, 0, 1.43, 0, 0.12, 0.12, 0.06, 0.06, 0.16);
  b.Box(C.Rock, 0, 0.65, -0.16, 0.6, 1.2, 0.06);
  b.Round(C.Flower, 0.25, 0.65, 0.3, 0.05, 0.03, 0.05, 5); b.Round(C.FlowerYellow, -0.25, 0.65, 0.3, 0.05, 0.03, 0.05, 5);
}

function Pendopo(b) {
  b.Box(C.StoneDark, 0, 0, 0, 2.9, 0.25, 2.9); b.Box(C.Stone, 0, 0.25, 0, 2.6, 0.08, 2.6);
  for (const x of [-1.1, -0.37, 0.37, 1.1]) for (const z of [-1.1, -0.37, 0.37, 1.1]) if (Math.abs(x) > 1 || Math.abs(z) > 1 || (Math.abs(x) < .5 && Math.abs(z) < .5)) b.Box(C.Wood, x, 0.33, z, 0.1, 1.5, 0.1);
  b.Taper(C.RoofTile, 0, 1.75, 0, 3.1, 3.1, 1.5, 1.5, 0.55);
  b.Taper(C.RoofTile, 0, 2.3, 0, 1.5, 1.5, 0.15, 0.15, 0.75);
  b.Round(C.Gold, 0, 3.02, 0, 0.06, 0.02, 0.16, 6);
  for (const x of [-0.8, 0.8]) b.Round(C.Jar, x, 0.33, 1.1, 0.12, 0.09, 0.3, 8);
}

function Cage(b) {
  b.Box(C.WoodDark, 0, 0, 0, 0.85, 0.12, 0.85); b.Box(C.WoodDark, 0, 1.2, 0, 0.85, 0.1, 0.85);
  for (let i = 0; i < 5; i++) for (const [x, z] of [[-0.38 + i * 0.19, 0.38], [-0.38 + i * 0.19, -0.38], [0.38, -0.38 + i * 0.19], [-0.38, -0.38 + i * 0.19]]) b.Box(C.Wood, x, 0.12, z, 0.04, 1.08, 0.04);
}

function Stable(b) {
  b.Box(C.Soil, 0, 0, 0, 2.9, 0.05, 1.9);
  for (const x of [-1.35, -0.45, 0.45, 1.35]) for (const z of [0.1, 0.85]) b.Box(C.Wood, x, 0.05, z, 0.09, 1.25, 0.09);
  b.Box(C.Bamboo, 0, 0.05, 0.88, 2.8, 0.75, 0.06);
  b.Taper(C.Thatch, 0, 1.25, 0.5, 3.0, 1.1, 2.2, 0.3, 0.55);
  for (const x of [-0.9, 0, 0.9]) b.Box(C.BambooDark, x, 0.05, 0.4, 0.06, 0.6, 0.85);
  b.Box(C.Straw, 0, 0.05, 0.45, 2.6, 0.06, 0.7);
  for (const [x, yaw] of [[-0.45, 180], [0.45, 180]]) { b.At(x, 0.05, 0.42, yaw); b.Box(C.Horse, 0, 0.36, 0, 0.2, 0.22, 0.58); b.Box(C.Horse, 0, 0.55, 0.32, 0.1, 0.24, 0.12, 0, 0, -30); b.Box(C.Horse, 0, 0.68, 0.42, 0.09, 0.1, 0.22); for (const [lx, lz] of [[-0.07, 0.2], [0.07, 0.2], [-0.07, -0.2], [0.07, -0.2]]) b.Box(C.HorseDark, lx, 0, lz, 0.05, 0.36, 0.05); b.At(0, 0, 0); }
  // A paddock fence in front.
  for (const x of [-1.4, -0.7, 0, 0.7, 1.4]) b.Box(C.Wood, x, 0.05, -0.85, 0.06, 0.6, 0.06);
  for (const y of [0.3, 0.55]) b.Box(C.Wood, 0, y, -0.85, 2.9, 0.05, 0.04);
}

function Child(variant) {
  const b = figure(), cloth = [C.Banner, C.ClothGuard, C.ClothIdle, C.ClothFarm][variant];
  for (const x of [-0.04, 0.04]) b.Box(C.Skin, x, 0, 0, 0.055, 0.13, 0.06);
  b.Taper(cloth, 0, 0.11, 0, 0.17, 0.13, 0.14, 0.11, 0.17);
  for (const x of [-0.1, 0.1]) b.Box(C.Skin, x, 0.2, 0.03, 0.04, 0.05, 0.12);
  b.Head(C.Skin, 0, 0.28, 0, 0.07, 0.12);
  b.Round(C.Thatch, 0, 0.36, -0.012, 0.076, 0.05, 0.065, 6);
  return b.mesh;
}

function Hen(variant) {
  const b = figure(), body = variant ? C.ClothPale : C.Wood;
  b.Taper(body, 0, 0.05, 0, 0.08, 0.1, 0.11, 0.16, 0.1);
  b.Taper(variant ? C.ClothPale : C.Thatch, 0, 0.1, -0.1, 0.05, 0.05, 0.03, 0.04, 0.13, 0, -25);
  b.Box(body, 0, 0.12, 0.08, 0.05, 0.1, 0.05);
  b.Box(C.Banner, 0, 0.215, 0.085, 0.02, 0.035, 0.04);
  b.Box(C.Gold, 0, 0.165, 0.115, 0.02, 0.02, 0.03);
  return b.mesh;
}

/** A lesung: the wooden trough in which rice is pounded. */
function Mortar() {
  const b = new ModelBuilder();
  b.Taper(C.WoodDark, 0, 0, 0, 0.5, 0.16, 0.6, 0.24, 0.2);
  b.Box(C.Straw, 0, 0.19, 0, 0.48, 0.03, 0.14);
  return b.mesh;
}

/** A wooden pier on posts over the water, a little shed for the harbour master, and mooring posts. */
function Dermaga(b) {
  b.Box(C.StoneDark, 0, 0, 0, 1.9, 0.12, 1.9);
  for (const x of [-0.75, -0.25, 0.25, 0.75]) for (const z of [-0.8, 0.8]) b.Round(C.WoodDark, x, -0.4, z, 0.06, 0.06, 0.66, 7);
  b.Box(C.Wood, 0, 0.18, 0, 1.96, 0.08, 1.9);
  for (let i = 0; i < 7; i++) b.Box(i % 2 ? C.Wood : C.BambooDark, -0.84 + i * 0.28, 0.26, 0, 0.24, 0.02, 1.86);
  // The shed, with a thatched roof.
  b.Box(C.Bamboo, -0.45, 0.28, -0.45, 0.8, 0.62, 0.7);
  b.Box(C.WoodDark, -0.45, 0.28, -0.1, 0.24, 0.48, 0.03);
  b.Taper(C.Thatch, -0.45, 0.88, -0.45, 1.06, 0.96, 0.12, 0.1, 0.46);
  // Mooring posts and coiled rope on the open side.
  for (const [x, z] of [[0.75, 0.75], [0.75, -0.2], [0.2, 0.8]]) { b.Round(C.WoodDark, x, 0.28, z, 0.07, 0.06, 0.32, 8); b.Round(C.Straw, x, 0.42, z, 0.1, 0.1, 0.04, 10); }
  b.Round(C.Straw, 0.3, 0.28, 0.15, 0.16, 0.14, 0.06, 12);
  // A lantern pole with a pennant.
  b.Round(C.Bamboo, 0.8, 0.28, 0.35, 0.025, 0.02, 1.5, 6);
  b.Box(C.Banner, 0.8, 1.55, 0.5, 0.02, 0.16, 0.28);
  b.Round(C.Gold, 0.8, 1.32, 0.35, 0.06, 0.05, 0.1, 8);
}

/** Boats, facing +z: a trading jukung with outriggers, the war jong with two masts, and an enemy boat. */
function Boat(kind) {
  const b = new ModelBuilder();
  if (kind === 'jong') {
    // A broad hull narrowing to bow and stern, a deck house, two masts with slanted tanja sails, banners.
    b.Taper(C.WoodDark, 0, -0.25, 0, 0.62, 2.1, 1.0, 2.9, 0.42);
    b.Taper(C.WoodDark, 0, 0.17, 1.35, 0.9, 0.5, 0.3, 0.2, 0.32, 0, -20);
    b.Taper(C.WoodDark, 0, 0.17, -1.35, 0.9, 0.5, 0.3, 0.2, 0.32, 0, 20);
    b.Box(C.Wood, 0, 0.17, 0, 0.92, 0.06, 2.5);
    b.Box(C.Bamboo, 0, 0.23, -0.7, 0.7, 0.36, 0.7);
    b.Taper(C.Thatch, 0, 0.59, -0.7, 0.86, 0.86, 0.1, 0.1, 0.28);
    for (const [z, h, yaw] of [[0.55, 2.1, 28], [-0.15, 1.7, -24]]) {
      b.Round(C.WoodDark, 0, 0.23, z, 0.045, 0.035, h, 8);
      b.Taper(C.ClothPale, 0, 0.55, z + 0.05, 0.04, 1.2, 0.04, 0.9, h * 0.7, yaw, 0);
      b.Box(C.Banner, 0, 0.23 + h, z, 0.02, 0.14, 0.3);
    }
    for (const z of [-1.0, -0.3, 0.4, 1.0]) for (const s of [-1, 1]) b.Round(C.Banner, s * 0.47, 0.18, z, 0.13, 0.13, 0.04, 10, 90, 90);
    return b.mesh;
  }
  const enemy = kind === 'musuh', hull = enemy ? C.Thatch : C.Wood, sail = enemy ? C.RaiderRed : C.ClothPale;
  b.Taper(hull, 0, -0.2, 0, 0.36, 1.5, 0.56, 2.0, 0.32);
  b.Taper(hull, 0, 0.12, 0.95, 0.5, 0.3, 0.16, 0.12, 0.26, 0, -24);
  b.Taper(hull, 0, 0.12, -0.95, 0.5, 0.3, 0.16, 0.12, 0.26, 0, 24);
  b.Box(C.BambooDark, 0, 0.12, 0, 0.5, 0.04, 1.7);
  // Outriggers (cadik) on bamboo arms.
  for (const z of [-0.45, 0.45]) b.Round(C.Bamboo, -1.05, 0.16, z, 0.025, 0.025, 2.1, 6, 90, 90);
  for (const s of [-1, 1]) b.Round(C.Bamboo, s * 1.0, -0.02, -0.75, 0.05, 0.05, 1.5, 8, 0, 90);
  b.Round(C.WoodDark, 0, 0.12, 0.15, 0.035, 0.03, 1.5, 8);
  // A tanja sail, set at an angle to the wind.
  b.Taper(sail, 0, 0.32, 0.18, 0.04, 1.1, 0.03, 0.3, 1.25, 32, 0);
  if (enemy) for (let i = 0; i < 4; i++) { b.Round(C.ClothRaider, 0.12 * (i % 2 ? 1 : -1), 0.12, -0.6 + i * 0.3, 0.07, 0.06, 0.22, 8); b.Head(C.Skin, 0.12 * (i % 2 ? 1 : -1), 0.33, -0.6 + i * 0.3, 0.06, 0.11); }
  else for (const z of [-0.5, -0.25]) b.Box(z < -0.3 ? C.Jar : C.Cloth2, 0, 0.16, z, 0.26, 0.16, 0.2);
  return b.mesh;
}

return { Boat, JOB_CLOTH, Standard, Animal, Decor, FloraVariants, Stone, Ladder, CatapultArm, Soldier, Child, Hen, Mortar, Villager, Structure, Icon, DamageStage, Barrel, Attacker, Tree, Rock, Arrow, CannonBall, Chunk, MoatMarker, TreeVariants, RockVariants };
})();
