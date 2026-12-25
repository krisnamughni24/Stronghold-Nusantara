// ---------- Art for the story: the sand-table map of East Java and Bali, and the wayang figures. Builds SVG text only.

const TrailArt = (() => {
  /** Longitude and latitude to the 1000 x 500 board. */
  const at = (lon, lat) => [Math.round((lon - 110.75) * 200), Math.round((-6.4 - lat) * 200)];
  const poly = pts => pts.map(([lon, lat]) => at(lon, lat).join(',')).join(' ');
  const JAVA = [[110.75, -6.5], [110.95, -6.6], [111.34, -6.7], [111.6, -6.75], [111.9, -6.82], [112.05, -6.89], [112.3, -6.88], [112.48, -6.9], [112.58, -6.98], [112.65, -7.12], [112.72, -7.2], [112.8, -7.32], [112.85, -7.5], [112.88, -7.62], [112.98, -7.65], [113.22, -7.74], [113.45, -7.72], [113.7, -7.7], [113.95, -7.69], [114.2, -7.75], [114.38, -7.82], [114.43, -7.95], [114.38, -8.2], [114.35, -8.4], [114.48, -8.6], [114.6, -8.75], [114.4, -8.72], [114.15, -8.62], [113.85, -8.52], [113.55, -8.43], [113.47, -8.38], [113.2, -8.35], [112.95, -8.38], [112.7, -8.42], [112.45, -8.4], [112.15, -8.33], [111.85, -8.3], [111.55, -8.27], [111.2, -8.25], [110.95, -8.18], [110.75, -8.12]];
  const MADURA = [[112.7, -7.05], [112.75, -6.92], [113.0, -6.88], [113.4, -6.87], [113.8, -6.88], [114.05, -6.92], [114.12, -7.05], [113.9, -7.15], [113.5, -7.22], [113.1, -7.2], [112.85, -7.18], [112.72, -7.12]];
  const BALI = [[114.43, -8.17], [114.6, -8.12], [114.85, -8.17], [115.05, -8.14], [115.3, -8.12], [115.55, -8.25], [115.71, -8.4], [115.55, -8.52], [115.38, -8.6], [115.26, -8.69], [115.22, -8.8], [115.12, -8.85], [115.1, -8.74], [115.05, -8.62], [114.8, -8.5], [114.6, -8.4], [114.47, -8.3]];
  const PENIDA = [[115.45, -8.68], [115.6, -8.68], [115.62, -8.78], [115.48, -8.8]];
  /** [name, lon, lat, height] */
  const PEAKS = [['Lawu', 111.19, -7.63, 1.1], ['Wilis', 111.76, -7.81, .9], ['Kelud', 112.31, -7.93, .8], ['Kawi', 112.45, -7.92, .85], ['Arjuna', 112.59, -7.76, 1], ['Penanggungan', 112.62, -7.61, .55], ['Bromo', 112.95, -7.94, .8], ['Semeru', 112.92, -8.11, 1.3], ['Argapura', 113.57, -7.97, .95], ['Raung', 114.04, -8.12, 1.05], ['Ijen', 114.24, -8.06, .9], ['Muria', 110.92, -6.62, .7], ['Batur', 115.38, -8.24, .75], ['Agung', 115.51, -8.34, 1.15], ['Batukaru', 115.09, -8.33, .85]];
  const BRANTAS = [[112.56, -7.88], [112.63, -7.98], [112.55, -8.12], [112.4, -8.15], [112.17, -8.1], [111.95, -8.07], [111.97, -7.95], [112.01, -7.82], [112.1, -7.62], [112.25, -7.52], [112.43, -7.47], [112.55, -7.45], [112.65, -7.35], [112.73, -7.2]];
  const PORONG = [[112.55, -7.45], [112.7, -7.5], [112.85, -7.55]];
  const SOLO = [[110.75, -7.55], [111.15, -7.45], [111.45, -7.4], [111.65, -7.3], [111.88, -7.15], [112.2, -7.07], [112.45, -7.05], [112.6, -6.92]];
  const LABELS = [['Laut Jawa', 112.6, -6.62, 'sea'], ['Samudra Hindia', 112.2, -8.72, 'sea'], ['Madura', 113.35, -7.03, 'land'], ['Bali', 115.2, -8.43, 'land'], ['Brantas', 111.82, -7.98, 'river'], ['Bengawan Solo', 111.3, -7.33, 'river']];

  function inside(x, y, pts) {
    let hit = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  }
  /** The whole board as SVG markup. Colours come from CSS (classes), so both themes can restyle it. */
  function board() {
    const land = [JAVA, MADURA, BALI, PENIDA].map(p => p.map(([lon, lat]) => at(lon, lat)));
    let s = '<defs><radialGradient id="tr-sea" cx="50%" cy="45%" r="70%"><stop offset="0" class="sea1"/><stop offset="1" class="sea2"/></radialGradient>'
      + '<linearGradient id="tr-land" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="land1"/><stop offset="1" class="land2"/></linearGradient>'
      + '<radialGradient id="tr-peak" cx="40%" cy="30%" r="70%"><stop offset="0" class="peak1"/><stop offset="1" class="peak2"/></radialGradient>'
      + '<pattern id="tr-waves" width="38" height="16" patternUnits="userSpaceOnUse"><path d="M0 10q9.5-7 19 0t19 0" class="wave"/></pattern></defs>';
    s += '<rect width="1000" height="500" fill="url(#tr-sea)"/><rect width="1000" height="500" fill="url(#tr-waves)"/>';
    // A shallow shelf, then the land, raised a little with a dark lip like a carved table.
    for (const p of land) s += `<polygon points="${p.join(' ')}" class="shelf"/>`;
    for (const p of land) s += `<polygon points="${p.join(' ')}" class="lip" transform="translate(0 5)"/>`;
    for (const p of land) s += `<polygon points="${p.join(' ')}" fill="url(#tr-land)" class="land"/>`;
    // Rice fields and forests: small marks scattered over the land, the same every time.
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const marks = [];
    for (let i = 0; i < 900 && marks.length < 300; i++) {
      const x = rnd() * 1000, y = rnd() * 500;
      if (land.some(p => inside(x, y, p)) && PEAKS.every(([, lon, lat]) => { const [px, py] = at(lon, lat); return Math.hypot(px - x, py - y) > 26; })) marks.push([x, y]);
    }
    for (const [x, y] of marks) s += rnd() < .62 ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2.4 + rnd() * 2).toFixed(1)}" class="tree"/>` : `<rect x="${(x - 4).toFixed(1)}" y="${(y - 2.5).toFixed(1)}" width="8" height="5" class="paddy"/>`;
    const line = pts => pts.map(([lon, lat]) => at(lon, lat).join(',')).join(' ');
    for (const r of [BRANTAS, PORONG, SOLO]) s += `<polyline points="${line(r)}" class="river"/>`;
    // Mountains as stepped cones, lit from the upper left.
    for (const [name, lon, lat, h] of PEAKS) {
      const [x, y] = at(lon, lat), r = 15 * h;
      s += `<g class="peak"><ellipse cx="${x}" cy="${y + 4}" rx="${r * 1.35}" ry="${r * .7}" class="foot"/><path d="M${x - r} ${y + 3}L${x} ${y - r * 1.25}L${x + r} ${y + 3}Q${x} ${y + 9} ${x - r} ${y + 3}z" fill="url(#tr-peak)"/><path d="M${x} ${y - r * 1.25}L${x + r} ${y + 3}Q${x + r * .4} ${y + 7} ${x + r * .15} ${y + 5}z" class="shade"/><title>${name}</title></g>`;
    }
    for (const [text, lon, lat, kind] of LABELS) { const [x, y] = at(lon, lat); s += `<text x="${x}" y="${y}" class="lab ${kind}">${text}</text>`; }
    return s;
  }
  return { board, at };
})();

/**
 * Wayang figures for the screen, as shadows. Each is drawn facing right in a 160 x 360 box;
 * the right-hand figure is mirrored by CSS. kind: wijaya, raja, ratu, patih, musuh, tartar, rakyat, pendeta.
 */
const Wayang = (() => {
  // Holes punched in the leather (tatahan): rows of small circles along a path of points.
  const holes = (pts, r = 1.6) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#000"/>`).join('');
  const row = (x0, y0, x1, y1, n) => Array.from({ length: n }, (_, i) => [x0 + (x1 - x0) * i / (n - 1), y0 + (y1 - y0) * i / (n - 1)]);
  /** Headdress shapes, placed on a head whose crown sits at (80, 62). */
  const HATS = {
    makuta: 'M58 66 C56 44 64 24 80 14 C86 26 98 30 104 22 C104 40 98 56 96 66 Z M80 14 C84 6 92 4 96 8 C92 10 88 14 86 20 Z',
    gelung: 'M60 66 C58 50 66 38 80 36 C96 34 106 44 104 58 C110 54 114 58 110 64 Z',
    ratu: 'M60 66 C60 46 70 34 84 34 C98 36 104 48 100 62 Z M98 44 C108 40 116 46 112 54 C108 52 104 52 100 54 Z M70 36 l4 -10 l4 10 M80 34 l4 -12 l4 12',
    helm: 'M58 68 C56 46 68 32 82 32 C98 32 106 46 104 68 Z M80 32 L82 12 L86 32 M54 70 L108 70 L104 76 L58 76 Z',
    ikat: 'M62 64 C62 52 70 44 82 44 C94 44 102 52 100 62 C108 62 112 66 108 70 Z',
    pendeta: 'M64 64 C62 48 70 38 82 36 C94 38 102 48 100 64 Z M82 36 C84 28 80 22 74 24'
  };
  function figure(kind) {
    const o = {
      wijaya: { hat: 'makuta', bulk: 1, arm: 'keris', praba: true },
      raja: { hat: 'makuta', bulk: 1, arm: 'keris', praba: true },
      ratu: { hat: 'ratu', bulk: .92, arm: 'fan', female: true, praba: true },
      patih: { hat: 'gelung', bulk: 1.15, arm: 'tombak' },
      musuh: { hat: 'makuta', bulk: 1.28, arm: 'gada', fierce: true },
      tartar: { hat: 'helm', bulk: 1.2, arm: 'tombak', fierce: true },
      rakyat: { hat: 'ikat', bulk: .95, arm: null },
      pendeta: { hat: 'pendeta', bulk: .9, arm: 'lontar', robe: true }
    }[kind] || { hat: 'ikat', bulk: 1 };
    const k = o.bulk, cx = 80;
    const body = o.female
      ? `M66 92 C62 120 64 150 70 176 L58 300 C70 312 104 312 114 300 L98 176 C102 150 100 118 96 92 Z`
      : o.robe
        ? `M64 92 C56 130 58 170 60 200 L50 304 C70 314 110 314 118 304 L104 200 C108 166 104 126 98 92 Z`
        : `M${cx - 16 * k} 92 C${cx - 22 * k} 124 ${cx - 18 * k} 150 ${cx - 10 * k} 172 L${cx - 30 * k} 230 L${cx - 22 * k} 300 L${cx - 8} 300 L${cx - 6} 236 L${cx + 6} 236 L${cx + 14 * k} 300 L${cx + 28 * k} 300 L${cx + 24 * k} 226 L${cx + 12 * k} 172 C${cx + 20 * k} 148 ${cx + 22 * k} 120 ${cx + 16 * k} 92 Z`;
    // Head in profile: brow, long nose, chin, to the right. Fierce figures get a round eye and a big nose.
    const head = o.fierce
      ? `M66 66 C64 80 70 92 82 94 C92 94 100 88 104 82 L116 80 L104 74 C110 70 108 64 104 62 Z`
      : `M68 66 C66 80 72 90 82 92 C90 92 96 88 98 84 L112 82 L98 76 C102 72 102 66 98 62 Z`;
    // Long thin arms on sticks (cempurit), one held forward.
    const arms = `<path d="M${cx + 6} 100 C${cx + 34} 120 ${cx + 46} 150 ${cx + 52} 186 L${cx + 58} 186 C${cx + 52} 148 ${cx + 42} 116 ${cx + 12} 96 Z" class="arm front"/>`
      + `<path d="M${cx - 8} 100 C${cx - 26} 126 ${cx - 30} 160 ${cx - 26} 198 L${cx - 20} 198 C${cx - 22} 160 ${cx - 18} 128 ${cx - 2} 104 Z"/>`
      + `<path d="M${cx + 55} 186 L${cx + 62} 356" class="stick"/><path d="M${cx - 23} 198 L${cx - 30} 356" class="stick"/>`;
    const weapon = {
      keris: `<path d="M${cx - 24} 150 l-6 -40 l4 0 z"/>`,
      tombak: `<path d="M${cx + 56} 60 L${cx + 60} 220 L${cx + 63} 220 L${cx + 60} 60 Z M${cx + 58} 40 l5 22 l-8 0 z"/>`,
      gada: `<path d="M${cx + 52} 190 L${cx + 70} 120 C${cx + 84} 112 ${cx + 88} 128 ${cx + 76} 136 L${cx + 58} 194 Z"/>`,
      fan: `<path d="M${cx + 54} 184 C${cx + 70} 168 ${cx + 82} 176 ${cx + 76} 190 Z"/>`,
      lontar: `<path d="M${cx + 46} 180 l26 -6 l2 6 l-26 6 z"/>`
    }[o.arm] || '';
    const praba = o.praba ? `<path d="M${cx - 18} 96 C${cx - 46} 104 ${cx - 54} 140 ${cx - 40} 168 C${cx - 34} 140 ${cx - 26} 118 ${cx - 12} 106 Z"/>` : '';
    // Tatahan: rows punched along the chest, the kain's folds and hem, the headdress and the necklace; finer for nobles.
    const fine = o.praba ? 1.25 : 1;
    const cut = holes([
      ...row(cx - 8, 118, cx - 6, 160, Math.round(6 * fine)), ...row(cx + 6, 118, cx + 8, 160, Math.round(6 * fine)),
      ...row(cx - 14 * k, 250, cx + 14 * k, 250, 5), ...row(cx - 18 * k, 286, cx + 14 * k, 286, 7),
      ...row(cx - 6, 196, cx - 12 * k, 280, 5), ...row(cx + 4, 196, cx + 4 * k, 280, 5),
      ...row(70, 104, 92, 104, 6), [cx + 6, 74], ...(o.hat === 'makuta' || o.hat === 'ratu' ? row(66, 56, 94, 40, 6) : [])
    ], 1.5);
    // Ornaments cut as solid shapes: armbands, a belt with a buckle, and for nobles the uncal hanging from it.
    const gold = `<path d="M${cx + 20} 120 l8 6 l-3 4 l-8 -6 z M${cx - 14} 124 l-7 7 l3 3 l7 -7 z"/>`
      + `<path d="M${cx - 18 * k} 174 L${cx + 14 * k} 174 L${cx + 14 * k} 182 L${cx - 18 * k} 182 Z M${cx - 4} 170 l8 0 l2 16 l-12 0 z"/>`
      + (o.praba ? `<path d="M${cx + 10} 182 C${cx + 22} 200 ${cx + 18} 224 ${cx + 8} 238 C${cx + 14} 220 ${cx + 12} 202 ${cx + 6} 186 Z"/>` : '');
    return `<svg viewBox="0 0 160 360" aria-hidden="true"><defs><mask id="m-${kind}"><rect width="160" height="360" fill="#fff"/>${cut}</mask></defs>`
      + `<g mask="url(#m-${kind})"><path d="${HATS[o.hat]}"/><path d="${head}"/><path d="M74 90 L90 90 L92 100 L72 100 Z"/>${praba}<path d="${body}"/>${gold}${weapon}</g>${arms}</svg>`;
  }
  /** The gunungan (kayon): the mountain-tree that opens and closes every story. */
  function gunungan() {
    const leaves = Array.from({ length: 9 }, (_, i) => { const y = 70 + i * 22, w = 14 + i * 5.5; return `<path d="M100 ${y} C${100 - w} ${y + 4} ${100 - w - 8} ${y + 16} ${100 - w - 2} ${y + 22} M100 ${y} C${100 + w} ${y + 4} ${100 + w + 8} ${y + 16} ${100 + w + 2} ${y + 22}" class="vein"/>`; }).join('');
    const dots = holes([...row(100, 40, 100, 250, 12), ...row(58, 140, 142, 140, 7), ...row(46, 200, 154, 200, 9)], 2.2);
    return `<svg viewBox="0 0 200 330" aria-hidden="true"><defs><mask id="m-kayon"><rect width="200" height="330" fill="#fff"/>${dots}<path d="M84 262 h32 v40 h-32 z" fill="#000"/><path d="M90 270 h20 v32 h-20 z" fill="#fff"/></mask></defs>`
      + `<path mask="url(#m-kayon)" d="M100 6 C116 40 150 70 168 120 C184 164 190 220 176 266 L176 304 L24 304 L24 266 C10 220 16 164 32 120 C50 70 84 40 100 6 Z"/>${leaves}<path d="M100 304 L100 356" class="stick"/></svg>`;
  }
  return { figure, gunungan };
})();
