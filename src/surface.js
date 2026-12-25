// ---------- Surfaces: what each palette colour is made of, and the shader that draws its detail.
// Bricks, wood grain, thatch, roof tiles, leaves, metal, cloth, water and grass are drawn per pixel from the
// model's own coordinates, so they need no textures. Each pattern fades to its average colour once it is
// smaller than a few pixels: zoomed out the scene looks as before, zoomed in the detail appears.

const SURF = {
  PLAIN: 0, BRICK: 1, STONE: 2, ROCK: 3, WOOD: 4, BAMBOO: 5, THATCH: 6, TILE: 7, LEAF: 8, FROND: 9,
  GOLD: 10, IRON: 11, CLOTH: 12, SKIN: 13, FUR: 14, CERAMIC: 15, WATER: 16, GRASS: 17, SOIL: 18, SAND: 19, GLOW: 20, WETSAND: 21, BARK: 22
};
/** Water corners carry how close the bank is (0 open water, 1 at the bank) in the fraction of their surface number. */
const SHORE = .45;
const SURFACE_OF = (() => {
  const groups = {
    BRICK: ['Brick', 'BrickDark', 'BrickLight'],
    STONE: ['Stone', 'StoneDark'],
    ROCK: ['Rock', 'RockLight', 'RockDark', 'Salt'],
    WOOD: ['Wood', 'WoodDark'],
    BARK: ['Trunk'],
    BAMBOO: ['Bamboo', 'BambooDark'],
    THATCH: ['Thatch', 'Straw', 'Reed'],
    TILE: ['RoofTile'],
    LEAF: ['Leaf', 'LeafLight', 'Pine', 'PineLight', 'Mangrove', 'Shrub', 'PaddyGreen'],
    FROND: ['PalmLeaf'],
    GOLD: ['Gold', 'Bronze'],
    IRON: ['Iron'],
    CLOTH: ['ClothGuard', 'ClothRaider', 'ClothPale', 'ClothFarm', 'ClothIdle', 'Banner', 'BannerWhite', 'RaiderRed', 'Cotton'],
    SKIN: ['Skin'],
    FUR: ['Hair', 'FurPale', 'Horse', 'HorseDark', 'Deer', 'DeerLight', 'Banteng', 'Monkey', 'Duck', 'FishScale'],
    CERAMIC: ['Eye', 'Clay', 'Jar', 'Nira', 'Egg', 'Mango', 'Banana', 'Frangipani', 'Flower', 'FlowerYellow', 'Meat'],
    WATER: ['Water', 'Water2', 'Shallows', 'MoatWater', 'PaddyWater', 'SeaDeep', 'SeaShallow', 'MarshWater'],
    GRASS: ['GrassA', 'GrassB', 'GrassLush', 'GrassPale', 'GrassAsh', 'Marsh', 'DryA', 'DryB', 'DryC'],
    SOIL: ['Soil', 'Ore', 'OreLight', 'Ash'],
    SAND: ['Sand'],
    WETSAND: ['SandWet'],
    GLOW: ['Lava', 'Ember']
  };
  const out = {};
  for (const [k, names] of Object.entries(groups)) for (const n of names) out[n] = SURF[k];
  return out;
})();
/** The surface of a palette colour; banners and team colours are cloth. */
const surfaceOf = name => SURFACE_OF[name] ?? (/^(Lord_|Team_|Cloth)/.test(name) ? SURF.CLOTH : SURF.PLAIN);

/** GLSL shared by every surface: noise, anti-aliased lines and the detail of each material. */
const SURFACE_GLSL = /* glsl */`
uniform float uTime;
varying vec3 vObj;
varying vec3 vObjN;
varying vec3 vGrain;
varying vec3 vWorld;
varying float vSurf;

float sHash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float sHash3(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float sNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(sHash3(i), sHash3(i + vec3(1, 0, 0)), f.x), mix(sHash3(i + vec3(0, 1, 0)), sHash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(sHash3(i + vec3(0, 0, 1)), sHash3(i + vec3(1, 0, 1)), f.x), mix(sHash3(i + vec3(0, 1, 1)), sHash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
/** Cellular noise: distance to the nearest and second nearest of a jittered grid of points, and the nearest one's cell. */
vec4 sCell2(vec2 p) {
  vec2 i = floor(p), f = fract(p), id = vec2(0.); float d1 = 8., d2 = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y)), r = o + vec2(sHash2(i + o), sHash2(i + o + 17.3)) - f;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = i + o; } else if (d < d2) d2 = d;
  }
  return vec4(sqrt(d1), sqrt(d2), id);
}
vec4 sCell3(vec3 p, out vec3 id) {
  vec3 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.; id = vec3(0.);
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 o = vec3(float(x), float(y), float(z)), r = o + vec3(sHash3(i + o), sHash3(i + o + 17.3), sHash3(i + o + 41.9)) - f;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = i + o; } else if (d < d2) d2 = d;
  }
  return vec4(sqrt(d1), sqrt(d2), 0., 0.);
}
/** Noise that is skipped (its mean, .5) where it is too fine to show: f is its fade. */
float sNoiseIf(vec3 p, float f) { return f > 0. ? sNoise(p) : .5; }
float sFbm(vec3 p) { return sNoise(p) * .5 + sNoise(p * 2.07 + 17.1) * .3 + sNoise(p * 4.13 + 31.7) * .2; }
/** 1 for a pattern repeating every period units while it is wider than a few pixels (px: one pixel in the same units), 0 once it is too fine. */
float sFade(float period, float px) { return 1. - smoothstep(.1, .35, px / period); }
/** An anti-aliased line on every whole t, half-width w (in cycles); dt is one pixel in cycles. */
float sLine(float t, float w, float dt) { float d = abs(fract(t + .5) - .5); return 1. - smoothstep(w - dt, w + dt, d); }

struct SurfaceOut { vec3 col; float h; float rough; float metal; vec3 emit; float cav; };

/**
 * The detail of one surface. col is the vertex colour; px and wpx are one pixel in model and world units.
 * h is a small height for bump shading, cav darkens ambient light in joints and gaps.
 */
SurfaceOut surfaceDetail(vec3 col, float px, float wpx) {
  SurfaceOut o; o.col = col; o.h = 0.; o.rough = .85; o.metal = 0.; o.emit = vec3(0.); o.cav = 1.;
  int s = int(vSurf + .5);
  vec3 p = vObj, n = normalize(vObjN), an = abs(n);
  bool top = an.y > max(an.x, an.z);
  // Across a side face (u) and up it (v); on a top face both lie flat.
  vec2 uv = top ? p.xz : vec2(an.x > an.z ? p.z : p.x, p.y);
  vec3 g = vGrain; bool grained = dot(g, g) > .25;
  if (!grained) g = top ? vec3(1., 0., 0.) : vec3(0., 1., 0.);
  float al = dot(p, g); vec3 pp = p - g * al;
  // On a slope: along the contour (cu) and down it (cv); roofs are laid in rows along the contour.
  vec3 cdir = an.y > .98 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), n));
  float cu = dot(p, cdir);
  float big = sNoise(p * 2.3 + 5.) * .7 + sNoise(p * 5.1 + 2.) * .3;

  if (s == 1) { // brick, laid in running bond; Majapahit bricks were rubbed together, so the joints are thin and dark
    vec2 b = vec2(.17, .056);
    float row = uv.y / b.y, ri = floor(row), cu2 = uv.x / b.x + mod(ri, 2.) * .5;
    vec2 id = vec2(floor(cu2), ri);
    float f = sFade(b.y, px), joint = max(sLine(row, .07, px / b.y), sLine(cu2, .03, px / b.x));
    float tint = sHash2(id * 1.7 + 3.1), hue = sHash2(id + 9.3);
    vec3 c = col * (.84 + .3 * tint) * mix(vec3(1.), vec3(1.07, .93, .86), hue) * (1. - .42 * joint);
    float fe = sFade(1. / 55., px), edge = sNoiseIf(p * 55., fe) * fe;
    o.col = mix(col, c, f) * (.86 + .26 * big) * (1. - .08 * edge);
    o.h = (-joint * .014 + (tint - .5) * .004 + edge * .003) * f;
    o.cav = 1. - .5 * joint * f; o.rough = .92;
  } else if (s == 2) { // dressed andesite blocks
    vec2 b = vec2(.34, .17);
    float row = uv.y / b.y, ri = floor(row), cu2 = uv.x / b.x + mod(ri, 2.) * .5;
    vec2 id = vec2(floor(cu2), ri);
    float f = sFade(b.y, px), joint = max(sLine(row, .045, px / b.y), sLine(cu2, .025, px / b.x));
    float fg = sFade(1. / 70., px), tint = sHash2(id * 2.3 + 1.7), grit = sNoiseIf(p * 70., fg) * fg;
    vec3 c = col * (.88 + .22 * tint) * (1. - .45 * joint);
    c = mix(c, vec3(.36, .42, .27) * dot(col, vec3(.4)) * 2., joint * .25 * (1. - smoothstep(.1, .6, p.y)));
    o.col = mix(col, c, f) * (.88 + .22 * big) * (.94 + .12 * grit);
    o.h = (-joint * .016 + grit * .004 + tint * .003) * f;
    o.cav = 1. - .5 * joint * f; o.rough = .88;
  } else if (s == 3) { // natural rock: cracks, and lichen on the faces turned to the sky
    float f = sFade(1. / 6., px), crackN = sNoiseIf(p * 6. + 2., f), crack = f > 0. ? (1. - smoothstep(.0, .014, abs(crackN - .5))) * smoothstep(.4, .7, sNoise(p * 3. + 8.)) : 0.;
    float fg = sFade(1. / 40., px), grain = sNoiseIf(p * 40., fg) * fg;
    float lichen = smoothstep(.45, .9, n.y) * smoothstep(.5, .7, sFbm(p * 4.));
    vec3 c = col * (.8 + .4 * big) * (1. - .45 * crack * f) * (.92 + .16 * grain);
    o.col = mix(c, vec3(.47, .52, .3) * (.8 + .4 * big), lichen * .55);
    o.h = (big * .05 - crack * .02 * f + grain * .004); o.cav = 1. - .4 * crack * f; o.rough = .92;
  } else if (s == 4) { // wood: grain along the part, the odd knot
    float f = sFade(1. / 40., px), streak = smoothstep(.2, .8, sNoiseIf(pp * 38. + g * al * 1.6, f));
    float ff = sFade(1. / 150., px), fine = sNoiseIf(pp * 150. + g * al * 5., ff) * ff;
    float knot = f > 0. ? smoothstep(.9, .97, sNoise(p * 7. + 4.)) : 0.;
    vec3 c = col * (.82 + .3 * streak + .1 * (fine - .5)) * (1. - .35 * knot);
    o.col = mix(col * (.9 + .2 * big), c * (.92 + .16 * big), f);
    o.h = (streak * .004 + fine * .002 - knot * .004) * f; o.rough = .78;
  } else if (s == 5) { // bamboo: a node every hand's breadth, glossy fibres between
    float seg = al / .23, f = sFade(.23, px), node = sLine(seg, .035, px / .23);
    float ff = sFade(1. / 130., px), fibre = sNoiseIf(pp * 130. + g * al * 3., ff) * ff;
    float tone = sHash2(vec2(floor(seg), dot(pp, vec3(13.1, 7.7, 3.3))));
    vec3 c = col * (.9 + .14 * fibre + .12 * (tone - .5)) * (1. - .32 * node);
    o.col = mix(col, c, f) * (.92 + .16 * big);
    o.h = (node * .01 + fibre * .002) * f; o.rough = .5;
  } else if (s == 6) { // ijuk and straw thatch: fibres running down the slope, laid in overlapping layers
    vec3 sdir = cross(n, cdir);
    float layer = p.y / .1, t = fract(layer), f = sFade(.1, px);
    float ff = sFade(1. / 95., px), fibre = sNoiseIf(vec3(cu * 95., dot(p, sdir) * 3.5, floor(layer) * 7.), ff) * ff;
    float clump = sNoiseIf(vec3(cu * 18., floor(layer) * 3.1, 1.), f);
    vec3 c = col * (.68 + .32 * smoothstep(0., .45, t)) * (.85 + .3 * fibre) * (.9 + .2 * clump);
    o.col = mix(col * (.9 + .2 * big), c * (.92 + .16 * big), f);
    o.h = (t * .014 + fibre * .004) * f; o.cav = mix(1., .55 + .45 * smoothstep(0., .4, t), f); o.rough = 1.;
  } else if (s == 7) { // terracotta roof tiles in rows that overlap down the slope
    float row = p.y / .072, ri = floor(row), t = fract(row), cu2 = cu / .09 + mod(ri, 2.) * .5;
    vec2 id = vec2(floor(cu2), ri);
    float f = sFade(.072, px), seam = sLine(cu2, .04, px / .09);
    float tint = sHash2(id * 1.3 + 7.), curve = 1. - pow(abs(fract(cu2) - .5) * 2., 2.);
    vec3 c = col * (.82 + .3 * tint) * (.72 + .28 * smoothstep(0., .3, t)) * (1. - .3 * seam) * (.9 + .1 * curve);
    float moss = f > 0. ? smoothstep(.62, .8, sFbm(p * 3.)) : 0.;
    c = mix(c, c * vec3(.75, .8, .6), moss * .5);
    o.col = mix(col * (.9 + .2 * big), c, f);
    o.h = (t * .012 + curve * .004 - seam * .004) * f; o.cav = mix(1., .6 + .4 * smoothstep(0., .3, t), f); o.rough = .7;
  } else if (s == 8) { // foliage: clumps of single leaves, each domed and tinted, dark in the gaps between them
    float f1 = sFade(1. / 7., px), clump = smoothstep(.25, .8, sNoiseIf(p * 7. + 3.1, f1));
    vec3 lid = vec3(0.); vec4 lf = vec4(.5, 1., 0., 0.);
    float f2 = sFade(1. / 26., px);
    if (f2 > 0.) lf = sCell3(p * 26. + 2.3, lid);
    float gap = 1. - smoothstep(.0, .16, lf.y - lf.x), tint = sHash3(lid), dome = 1. - lf.x;
    vec3 c = col * mix(1., .66 + .5 * clump, f1);
    vec3 leaf = c * (.86 + .28 * tint) * mix(vec3(1.), vec3(1.1, 1.1, .82), step(.85, tint));
    o.col = mix(c * (.95 + .1 * big), mix(leaf, c * .7, gap * .5), f2);
    o.h = clump * .04 * f1 + (dome * .012 - gap * .003) * f2;
    o.cav = mix(1., .5 + .5 * clump, f1) * (1. - .2 * gap * f2); o.rough = .62;
  } else if (s == 9) { // palm fronds: leaflets across the frond
    vec3 across = normalize(cross(g, n) + vec3(1e-4));
    float f = sFade(1. / 42., px), k = dot(p, across) * 42. + sNoiseIf(p * 9., f) * .6, gap = sLine(k, .1, px * 42.);
    vec3 c = col * (1. - .45 * gap) * (.88 + .24 * sNoiseIf(vec3(floor(k), al * 4., 0.), f));
    o.col = mix(col, c, f) * (.9 + .2 * big);
    o.h = -gap * .008 * f; o.cav = 1. - .35 * gap * f; o.rough = .6;
  } else if (s == 10) { // gold and bronze: hammered, tarnished in the hollows
    float fd = sFade(1. / 45., px), tarnish = sFbm(p * 7.), dent = sNoiseIf(p * 45., fd) * fd;
    o.col = col * (.82 + .28 * tarnish);
    o.metal = .9; o.rough = .42 + .2 * (1. - tarnish); o.h = dent * .004;
  } else if (s == 11) { // iron: dark, worn bright on edges, a little rust
    float fw = sFade(1. / 30., px), rust = smoothstep(.68, .86, sFbm(p * 5.)), wear = sNoiseIf(p * 30., fw) * fw;
    o.col = mix(col * (.85 + .3 * wear), vec3(.42, .24, .14), rust * .6);
    o.metal = .75 * (1. - rust); o.rough = mix(.42, .85, rust); o.h = wear * .003;
  } else if (s == 12) { // cloth: soft folds along the hanging length, a fine weave
    vec3 across = normalize(cross(g, n) + vec3(1e-4));
    float f = sFade(.16, px), fold = f > 0. ? sin(dot(p, across) * 38. + sNoise(p * 3.) * 5.) : 0.;
    vec2 wv = vec2(dot(p, across), al) * 160.;
    float weave = (sin(wv.x * 6.2832) * sin(wv.y * 6.2832)) * sFade(1. / 160., px);
    o.col = col * (1. + fold * .07 * f) * (1. + weave * .05) * (.95 + .1 * big);
    o.h = (fold * .004 * f + weave * .0015); o.cav = 1. - max(-fold, 0.) * .2 * f; o.rough = .95;
  } else if (s == 13) { // skin
    o.col = col * (.95 + .1 * sNoiseIf(p * 22., sFade(1. / 22., px))); o.rough = .58;
  } else if (s == 14) { // hide and feathers: hair along the body
    float fh = sFade(1. / 160., px), hair = sNoiseIf(pp * 160. + g * al * 6., fh) * fh;
    o.col = col * (.9 + .2 * hair) * (.92 + .16 * big); o.h = hair * .003; o.rough = .88;
  } else if (s == 15) { // fired clay, fruit and petals: smooth and a little glossy
    float fc = sFade(1. / 30., px);
    o.col = col * (.93 + .14 * big); o.rough = .48; o.h = sNoiseIf(p * 30., fc) * .002 * fc;
  } else if (s == 16) { // water: wind ripples drifting over it, mirroring the sky; paler and foaming along the bank
    vec2 w = vWorld.xz; float t = uTime, shore = clamp((vSurf - 16.) / ${SHORE.toFixed(2)}, 0., 1.);
    float h1 = sNoise(vec3(w * 1.3 + vec2(t * .22, t * .15), t * .18));
    float f2 = sFade(1. / 3.6, wpx), f3 = sFade(1. / 9., wpx);
    float h2 = sNoiseIf(vec3(w * 3.6 + vec2(-t * .35, t * .27), t * .3), f2) * f2;
    float h3 = sNoiseIf(vec3(w * 9. + vec2(t * .6, -t * .45), t * .5), f3) * f3;
    float lap = sin(shore * 9. - t * 1.6 + h1 * 4.) * .5 + .5;
    float foam = shore > .55 ? smoothstep(.62, .95, shore) * smoothstep(.35, .8, lap * .6 + sNoise(vec3(w * 7., t * .4)) * .6) : 0.;
    vec3 c = mix(col * (.78 + .14 * h1), col * 1.18 + vec3(.04, .07, .05), smoothstep(.15, .9, shore));
    o.col = mix(c, vec3(.9, .93, .9), foam * .75);
    o.h = (h1 * .06 + h2 * .025 + h3 * .008) * (1. - shore * .5); o.rough = mix(.06, .5, foam);
  } else if (s == 17) { // grass and dry ground: patches, tufts, blades catching the light, dark soil between
    vec2 w = vWorld.xz;
    float pat = sNoise(vec3(w * .33, 1.)) * .65 + sNoise(vec3(w * .8, 4.)) * .35, f2 = sFade(1. / 2.1, wpx), mid = sNoiseIf(vec3(w * 2.1, 5.), f2);
    float f3 = sFade(1. / 9., wpx), tuft = sNoiseIf(vec3(w * 9., 2.), f3);
    float f4 = sFade(1. / 31., wpx), blade = sNoiseIf(vec3(w * 31., 7.), f4);
    float f5 = sFade(1. / 85., wpx), fine = sNoiseIf(vec3(w * 85., 3.), f5);
    vec3 c = col * (.88 + .24 * pat) * mix(1., .86 + .28 * mid, f2);
    c = mix(c, c * vec3(1.12, 1.06, .78), smoothstep(.55, .8, mid) * .35 * f2);
    float lit = (tuft - .5) * .5 * f3 + (blade - .5) * .5 * f4 + (fine - .5) * .4 * f5;
    float tips = smoothstep(.72, .9, fine) * f5 * smoothstep(.4, .7, blade);
    o.col = c * (1. + lit * .55) * mix(vec3(1.), vec3(1.12, 1.1, .82), tips * .6);
    o.h = mid * .012 * f2 + tuft * .01 * f3 + blade * .006 * f4 + fine * .003 * f5; o.rough = .96;
    o.cav = 1. - smoothstep(.45, .15, blade) * .3 * f4;
  } else if (s == 18) { // soil: grit and small stones
    float f = sFade(1. / 16., px);
    vec4 pb = f > 0. ? sCell2(uv * 16.) : vec4(.5, 1., 0., 0.);
    float stone = smoothstep(.5, .2, pb.x) * step(.55, sHash2(pb.zw));
    float fg = sFade(1. / 40., px), grit = sNoiseIf(p * 40., fg) * fg;
    o.col = col * (.84 + .3 * big) * (.9 + .2 * grit) * (1. + .2 * stone * f * (sHash2(pb.zw + 3.) - .3));
    o.h = grit * .003 + stone * .01 * f; o.cav = 1. - .3 * (1. - stone) * f * smoothstep(.3, .5, pb.x); o.rough = 1.;
  } else if (s == 19 || s == 21) { // sand: wind ripples; wet sand is darker and shines
    vec2 w = vWorld.xz;
    float f = sFade(1. / 4., wpx), r = f > 0. ? sin(dot(w, vec2(.8, .6)) * 24. + sNoise(vec3(w * 1.4, 2.)) * 7.) : 0.;
    float fg = sFade(1. / 70., wpx), grain = sNoiseIf(vec3(w * 70., 4.), fg) * fg;
    o.col = col * (.93 + .14 * big) * (1. + r * .05 * f) * (.94 + .12 * grain);
    o.h = r * .004 * f + grain * .002; o.rough = s == 21 ? .45 : .92;
  } else if (s == 22) { // bark: long ridges with deep fissures between them
    float f = sFade(1. / 34., px), r = sNoiseIf(pp * 34. + g * al * 2.4, f), fissure = f > 0. ? 1. - smoothstep(.3, .46, r) : 0.;
    float moss = smoothstep(.55, .8, sNoise(p * 3. + 9.)) * smoothstep(.3, 1., -n.z * .5 + .5);
    vec3 c = col * (.85 + .3 * r) * (1. - .45 * fissure);
    o.col = mix(mix(col * (.92 + .16 * big), c, f), vec3(.3, .38, .2), moss * .45);
    o.h = (r * .016 - fissure * .01) * f; o.cav = 1. - .45 * fissure * f; o.rough = .95;
  } else if (s == 20) { // glowing lava and embers
    float flow = sNoise(vec3(p.xz * 2.5, uTime * .4)) * .6 + sNoise(p * 7. + uTime * .3) * .4;
    o.col = col * (.6 + .5 * flow); o.emit = col * (.5 + 1.1 * flow * flow); o.rough = .9;
  } else { // anything else: a little unevenness so no face is perfectly flat
    float fp = sFade(1. / 26., px);
    o.col = col * (.93 + .14 * big); o.h = sNoiseIf(p * 26., fp) * .003 * fp;
  }
  return o;
}
/** three.js's bump mapping, with the height slope measured per world unit so it is the same at any zoom. */
vec3 surfaceBump(vec3 pos, vec3 nrm, float h, float face) {
  vec3 sx = dFdx(pos), sy = dFdy(pos);
  float scale = 1. / max(length(sx) + length(sy), 1e-5) * 2.;
  vec2 d = clamp(vec2(dFdx(h), dFdy(h)) * scale, -1.5, 1.5);
  vec3 vx = normalize(sx), vy = normalize(sy), r1 = cross(vy, nrm), r2 = cross(nrm, vx);
  float det = dot(vx, r1) * face;
  vec3 grad = sign(det) * (d.x * r1 + d.y * r2);
  return normalize(abs(det) * nrm - grad);
}
`;

/**
 * The scene's material: three.js's standard (rough/metal) material, with each palette surface's detail.
 * Sky reflections come from env (a prefiltered sky); the sky's diffuse light already comes from the hemisphere light.
 */
function surfaceMaterial(uniforms) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: 0 });
  m.onBeforeCompile = shader => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float surface;
attribute vec3 grain;
varying vec3 vObj;
varying vec3 vObjN;
varying vec3 vGrain;
varying vec3 vWorld;
varying float vSurf;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vObj = position; vObjN = normal; vGrain = grain; vSurf = surface;
vec4 surfWorld = vec4(position, 1.);
#ifdef USE_INSTANCING
surfWorld = instanceMatrix * surfWorld;
#endif
vWorld = (modelMatrix * surfWorld).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + SURFACE_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
float surfPx = length(fwidth(vObj)) * .7, surfWpx = length(fwidth(vWorld)) * .7;
SurfaceOut surf = surfaceDetail(diffuseColor.rgb, surfPx, surfWpx);
diffuseColor.rgb = surf.col;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = surf.rough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = surf.metal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = surfaceBump(-vViewPosition, normal, surf.h, faceDirection);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += surf.emit;')
      .replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', ''))
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
float surfAo = surf.cav;
#ifdef USE_INSTANCING
// Models are darker where their sides meet the ground: little sky reaches there.
surfAo *= mix(1., mix(.5, 1., smoothstep(0., .3, vObj.y)), 1. - abs(normalize(vObjN).y));
#endif
reflectedLight.indirectDiffuse *= surfAo; reflectedLight.indirectSpecular *= surfAo;`);
  };
  return m;
}

/** A prefiltered sky for reflections: the sky colour overhead, a bright horizon, the ground below. */
function skyEnvironment(renderer, sky, ground) {
  const scene = new THREE.Scene(), geo = new THREE.SphereGeometry(40, 32, 16), pos = geo.attributes.position, colors = [];
  const top = new THREE.Color(sky).multiplyScalar(1.05), rim = new THREE.Color(sky).lerp(new THREE.Color(0xffffff), .45), low = new THREE.Color(ground);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 40, c = y > 0 ? rim.clone().lerp(top, Math.min(1, y * 1.6)) : rim.clone().lerp(low, Math.min(1, -y * 4));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pmrem = new THREE.PMREMGenerator(renderer), target = pmrem.fromScene(scene, 0.02);
  pmrem.dispose(); geo.dispose();
  return target;
}
