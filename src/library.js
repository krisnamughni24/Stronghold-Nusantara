// ---------- The model library: every model the game draws, as a glTF file that Blender can open, and back again.
// The game builds its models in code (models.js). This file turns them into named objects for Blender, and reads
// a .glb exported from Blender so that the edited objects replace the built-in ones, key by key.

const ModelLibrary = (() => {
  const WALLS = ['wall', 'palisade', 'stakes'];
  const SIDES = ['utara', 'timur', 'selatan', 'barat'];
  const STAGE = ['utuh', 'rusak ringan', 'rusak berat'];
  const GROUP_OF = {
    keraton: 'Keraton dan pertahanan', palisade: 'Tembok', wall: 'Tembok', stakes: 'Tembok',
    logger: 'Industri', kiln: 'Industri', mine: 'Industri', store: 'Industri', market: 'Industri', saltpan: 'Industri', cotton: 'Industri', weaver: 'Industri', dermaga: 'Industri',
    farm: 'Pangan', orchard: 'Pangan', fishery: 'Pangan', duck: 'Pangan', hunter: 'Pangan', tapper: 'Pangan',
    house: 'Kota', well: 'Kota', inn: 'Kota', candi: 'Kota', stage: 'Kota', pendopo: 'Kota', garden: 'Kota', pool: 'Kota', statue: 'Kota', stocks: 'Kota', cage: 'Kota',
    armory: 'Senjata', spears: 'Senjata', bows: 'Senjata', shields: 'Senjata', smithy: 'Senjata', stable: 'Senjata', barracks: 'Senjata'
  };
  /** Groups in the order they are laid out in Blender. */
  const GROUPS = ['Keraton dan pertahanan', 'Tembok', 'Industri', 'Pangan', 'Kota', 'Senjata', 'Pasukan', 'Penyerbu', 'Warga', 'Hewan', 'Alam', 'Lain-lain'];
  const ATTACKERS_KINDS = ['spear', 'raider', 'bow', 'shield', 'ladder', 'catapult', 'belfry', 'docked', 'ram', 'lord'];
  const ATTACKER_NAMES = { spear: 'penombak', raider: 'perampok', bow: 'pemanah', shield: 'pembawa perisai', ladder: 'pembawa tangga', catapult: 'pelontar batu', belfry: 'menara kepung', docked: 'menara kepung merapat', ram: 'pendobrak', lord: 'raja lawan' };
  const CARRIES = ['wood', 'brick', 'clay', 'rice', 'fruit', 'fish', 'nira', 'tuak', 'iron', 'tombak', 'busur', 'keris', 'tameng', 'kain', 'garam', 'kapas', 'egg', 'meat'];
  const TOOLS = { axe: 'kapak penebang', pound: 'alu penumbuk', fish: 'pancing', sweep: 'sapu', mend: 'palu tukang' };
  const DECOR = ['ore', 'tuft', 'flower', 'bush', 'reed', 'dry', 'mound', 'pebble'];
  /** Node names that are models; other nodes (empties used for layout, cameras, lights) are passed through. */
  const KEY = /^(s|soldier|attacker|villager|carry|tool|animal|tree|rock|decor|child|hen|barrel|boat):[^:]|^(std|ladder|arm|stone|arrow|ball|mortar)$/;

  const same = (a, b) => a.p.length === b.p.length && a.p.every((v, i) => v === b.p[i]) && a.m.every((v, i) => v === b.m[i]);
  /** Triangles of `whole` after the first ones it shares with `base`: what an extra part added. */
  function after(whole, base) {
    const t = base.p.length;
    return { p: whole.p.slice(t), n: whole.n.slice(t), c: whole.c.slice(t), m: whole.m.slice(t / 9), g: whole.g?.slice(t) };
  }

  /** The built-in model for a library key. */
  function builtIn(key) {
    const [type, a, b, c] = key.split(':');
    switch (type) {
      case 's': return Models.Structure(a, a === 'keraton' ? 'team' : +b, +c);
      case 'attacker': return Models.Attacker(a);
      case 'soldier': return Models.Soldier(a);
      case 'villager': return Models.Villager(a, '', '_');
      case 'carry': return after(Models.Villager('none', a, '_'), Models.Villager('none', '', '_'));
      case 'tool': return a === 'axe' ? after(Models.Villager('logger', '', ''), Models.Villager('logger', '', '_')) : after(Models.Villager('none', '', a), Models.Villager('none', '', '_'));
      case 'animal': return Models.Animal(a);
      case 'boat': return Models.Boat(a);
      case 'tree': return Models.Tree(+a);
      case 'rock': return Models.Rock(+a);
      case 'decor': return Models.Decor(a);
      case 'child': return Models.Child(+a);
      case 'hen': return Models.Hen(+a);
      case 'barrel': return Models.Barrel(a === '1');
      case 'std': return Models.Standard('team');
      case 'ladder': return Models.Ladder();
      case 'arm': return Models.CatapultArm();
      case 'stone': return Models.Stone();
      case 'arrow': return Models.Arrow();
      case 'ball': return Models.CannonBall();
      case 'mortar': return Models.Mortar();
    }
    return null;
  }

  /** Every key in the library, with its group and a description for Blender. */
  function catalogue() {
    const out = [], add = (key, group, label) => out.push({ key, group, label });
    for (const kind of Object.keys(DEFS)) {
      if (kind === 'moat') continue;
      const name = DEFS[kind].name, group = GROUP_OF[kind] || 'Keraton dan pertahanan';
      const masks = WALLS.includes(kind) ? [...Array(16).keys()] : ['gate', 'tower', 'bridge'].includes(kind) ? [0, 1] : kind === 'keraton' ? ['T'] : [0];
      for (const mask of masks) {
        const base = builtIn(`s:${kind}:${mask}:0`);
        if (!base.p.length) continue;
        const what = WALLS.includes(kind) ? `, sambungan: ${SIDES.filter((_, i) => mask & 1 << i).join(' + ') || 'tunggal'}`
          : kind === 'gate' ? (mask ? ', terbuka' : ', tertutup') : kind === 'tower' ? (mask ? ', dijaga pemanah' : ', kosong') : kind === 'bridge' ? (mask ? ', diangkat' : ', diturunkan')
          : kind === 'keraton' ? ', warna panji Team_A dan Team_B diisi warna pemiliknya' : '';
        add(`s:${kind}:${mask}:0`, group, `${name}${what}, ${STAGE[0]}`);
        // Damaged looks are included only where they differ.
        for (const stage of [1, 2]) if (!same(builtIn(`s:${kind}:${mask}:${stage}`), base)) add(`s:${kind}:${mask}:${stage}`, group, `${name}${what}, ${STAGE[stage]}`);
      }
    }
    for (const kind of [...Object.keys(TROOPS), 'ratu']) add(`soldier:${kind}`, 'Pasukan', kind === 'ratu' ? 'Ratu' : TROOPS[kind].name);
    for (const kind of ATTACKERS_KINDS) add(`attacker:${kind}`, 'Penyerbu', `${ATTACKER_NAMES[kind]}; ClothRaider dan RaiderRed diganti warna pasukannya`);
    for (const job of ['none', ...Object.keys(JOBS)]) add(`villager:${job}`, 'Warga', `Warga, ${job === 'none' ? 'menganggur' : 'bekerja di ' + (DEFS[job]?.name || job).toLowerCase()}`);
    for (const carry of CARRIES) add(`carry:${carry}`, 'Warga', `Bawaan warga: ${carry}`);
    for (const tool in TOOLS) add(`tool:${tool}`, 'Warga', `Alat warga: ${TOOLS[tool]}`);
    for (let i = 0; i < 4; i++) add(`child:${i}`, 'Warga', `Anak-anak, baju ${i + 1}`);
    for (let i = 0; i < 2; i++) add(`hen:${i}`, 'Hewan', i ? 'Ayam putih' : 'Ayam cokelat');
    for (const kind of Object.keys(ANIMALS)) add(`animal:${kind}`, 'Hewan', ANIMALS[kind].name || kind);
    for (let i = 0; i < 10; i++) add(`tree:${i}`, 'Alam', `Pohon, ragam ${i}`);
    for (let i = 0; i < Models.RockVariants; i++) add(`rock:${i}`, 'Alam', `Batu, ragam ${i}`);
    for (const kind of DECOR) add(`decor:${kind}`, 'Alam', `Hiasan alam: ${kind}`);
    add('std', 'Lain-lain', 'Panji kerajaan; Team_A dan Team_B diisi warna pemiliknya');
    add('boat:dagang', 'Lain-lain', 'Perahu dagang'); add('boat:jong', 'Lain-lain', 'Jong perang'); add('boat:musuh', 'Lain-lain', 'Perahu penyerbu');
    add('barrel:0', 'Lain-lain', 'Cetbang, tanpa awak'); add('barrel:1', 'Lain-lain', 'Cetbang, dengan awak');
    add('ladder', 'Lain-lain', 'Tangga penyerbu'); add('arm', 'Lain-lain', 'Lengan pelontar batu'); add('mortar', 'Lain-lain', 'Lesung');
    add('stone', 'Lain-lain', 'Batu lontaran'); add('arrow', 'Lain-lain', 'Anak panah'); add('ball', 'Lain-lain', 'Peluru cetbang');
    return out.filter(e => builtIn(e.key)?.p.length);
  }

  // ---------------------------------------------------------------- glTF binary, written
  const color3 = name => { const h = PALETTE[name] ?? 0xffffff; return [(h >> 16) / 255, (h >> 8 & 255) / 255, (h & 255) / 255]; };
  /**
   * entries: [{ key, group, label, mesh }]. Returns an ArrayBuffer holding a .glb.
   * Models are placed under one empty per group, in rows, so an import into any Blender is already tidy;
   * the game ignores those positions.
   */
  function toGLB(entries) {
    const json = { asset: { version: '2.0', generator: 'Stronghold: Nusantara model library' }, scene: 0, scenes: [{ name: 'Stronghold: Nusantara', nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] };
    const chunks = [], mats = new Map(), placed = [];
    let length = 0;
    const view = (typed, target) => {
      const bytes = new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength);
      json.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, target });
      chunks.push(bytes); length += bytes.length;
      const pad = (4 - length % 4) % 4;
      if (pad) { chunks.push(new Uint8Array(pad)); length += pad; }
      return json.bufferViews.length - 1;
    };
    const material = (name, rgb) => {
      if (!mats.has(name)) {
        mats.set(name, json.materials.length);
        json.materials.push({ name, pbrMetallicRoughness: { baseColorFactor: [...(PALETTE[name] !== undefined ? color3(name) : rgb), 1], metallicFactor: 0, roughnessFactor: 1 } });
      }
      return mats.get(name);
    };
    for (const { key, group, label, mesh } of entries) {
      // One primitive per palette name; corners shared where position and normal agree.
      const groups = new Map();
      mesh.m.forEach((name, t) => { if (!groups.has(name)) groups.set(name, []); groups.get(name).push(t); });
      const primitives = [];
      for (const [name, tris] of groups) {
        const seen = new Map(), pos = [], nor = [], idx = [];
        for (const t of tris) for (let k = 0; k < 3; k++) {
          const o = (t * 3 + k) * 3, p = mesh.p.slice(o, o + 3), n = mesh.n.slice(o, o + 3);
          const id = p.map(v => v.toFixed(5)).join() + '|' + n.map(v => v.toFixed(4)).join();
          let i = seen.get(id);
          if (i === undefined) { seen.set(id, i = pos.length / 3); pos.push(...p); nor.push(...n); }
          idx.push(i);
        }
        const P = new Float32Array(pos), N = new Float32Array(nor), I = pos.length / 3 > 65535 ? new Uint32Array(idx) : new Uint16Array(idx);
        const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < P.length; i++) { min[i % 3] = Math.min(min[i % 3], P[i]); max[i % 3] = Math.max(max[i % 3], P[i]); }
        json.accessors.push({ bufferView: view(P, 34962), componentType: 5126, count: P.length / 3, type: 'VEC3', min, max });
        json.accessors.push({ bufferView: view(N, 34962), componentType: 5126, count: N.length / 3, type: 'VEC3' });
        json.accessors.push({ bufferView: view(I, 34963), componentType: I instanceof Uint32Array ? 5125 : 5123, count: I.length, type: 'SCALAR' });
        const a = json.accessors.length;
        primitives.push({ attributes: { POSITION: a - 3, NORMAL: a - 2 }, indices: a - 1, material: material(name, mesh.c.slice(tris[0] * 9, tris[0] * 9 + 3)) });
      }
      json.meshes.push({ name: key, primitives });
      json.nodes.push({ name: key, mesh: json.meshes.length - 1, extras: { keterangan: label } });
      placed.push({ node: json.nodes.length - 1, group: group || 'Lain-lain', mesh });
    }
    // Rows of up to 16 models per group, groups one after another towards the south (+z here, -Y in Blender).
    let z = 0;
    const order = [...GROUPS, ...new Set(placed.map(p => p.group).filter(g => !GROUPS.includes(g)))];
    order.forEach((group, gi) => {
      const items = placed.filter(p => p.group === group);
      if (!items.length) return;
      const children = [];
      let x = 0, depth = 0;
      items.forEach((it, i) => {
        const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
        for (let k = 0; k < it.mesh.p.length; k++) { lo[k % 3] = Math.min(lo[k % 3], it.mesh.p[k]); hi[k % 3] = Math.max(hi[k % 3], it.mesh.p[k]); }
        const w = Math.max(.6, hi[0] - lo[0]), d = Math.max(.6, hi[2] - lo[2]);
        if (i && i % 16 === 0) { z += depth + 1.5; x = 0; depth = 0; }
        json.nodes[it.node].translation = [+(x - lo[0]).toFixed(3), 0, +(z - lo[2]).toFixed(3)];
        x += w + 1; depth = Math.max(depth, d);
        children.push(it.node);
      });
      json.nodes.push({ name: `${String(gi + 1).padStart(2, '0')} ${group}`, children });
      json.scenes[0].nodes.push(json.nodes.length - 1);
      z += depth + 4;
    });
    json.buffers.push({ byteLength: length });
    const text = new TextEncoder().encode(JSON.stringify(json)), textPad = (4 - text.length % 4) % 4;
    const total = 12 + 8 + text.length + textPad + 8 + length, out = new Uint8Array(total), dv = new DataView(out.buffer);
    dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
    dv.setUint32(12, text.length + textPad, true); dv.setUint32(16, 0x4e4f534a, true);
    out.set(text, 20); out.fill(0x20, 20 + text.length, 20 + text.length + textPad);
    let at = 20 + text.length + textPad;
    dv.setUint32(at, length, true); dv.setUint32(at + 4, 0x004e4942, true); at += 8;
    for (const c of chunks) { out.set(c, at); at += c.length; }
    return out.buffer;
  }
  /** The whole built-in library as a .glb. */
  const exportBuiltIn = () => toGLB(catalogue().map(e => ({ ...e, mesh: builtIn(e.key) })));
  let keys = null;
  /** Every key of the built-in library (built once, on first use). */
  const known = () => keys || (keys = new Set(catalogue().map(e => e.key)));

  // ---------------------------------------------------------------- glTF binary, read back
  const identity = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  function multiply(a, b) {
    const o = new Array(16);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  /** A node's local matrix (column-major), optionally without its translation. */
  function local(node, keepMove = true) {
    if (node.matrix) { const m = [...node.matrix]; if (!keepMove) m[12] = m[13] = m[14] = 0; return m; }
    const [x, y, z, w] = node.rotation || [0, 0, 0, 1], [sx, sy, sz] = node.scale || [1, 1, 1], [tx, ty, tz] = keepMove ? node.translation || [0, 0, 0] : [0, 0, 0];
    return [
      (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
      2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
      2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
      tx, ty, tz, 1
    ];
  }
  /** The matrix that turns normals: the inverse transpose of the upper 3 x 3. */
  function normalMatrix(m) {
    const [a, b, c, d, e, f, g, h, i] = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]];
    const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C || 1;
    return [A / det, B / det, C / det, -(b * i - c * h) / det, (a * i - c * g) / det, -(a * h - b * g) / det, (b * f - c * e) / det, -(a * f - c * d) / det, (a * e - b * d) / det];
  }
  const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  function reader(json, bin) {
    return index => {
      const a = json.accessors[index], v = json.bufferViews[a.bufferView], n = SIZE[a.type], Type = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array, 5122: Int16Array, 5120: Int8Array }[a.componentType];
      const size = Type.BYTES_PER_ELEMENT, stride = v.byteStride || n * size, base = (v.byteOffset || 0) + (a.byteOffset || 0), out = new Float32Array(a.count * n);
      const dv = new DataView(bin.buffer, bin.byteOffset);
      const get = { 5126: o => dv.getFloat32(o, true), 5125: o => dv.getUint32(o, true), 5123: o => dv.getUint16(o, true), 5121: o => dv.getUint8(o), 5122: o => dv.getInt16(o, true), 5120: o => dv.getInt8(o) }[a.componentType];
      const scale = a.normalized ? { 5121: 255, 5123: 65535, 5120: 127, 5122: 32767 }[a.componentType] || 1 : 1;
      for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = get(base + i * stride + k * size) / scale;
      return out;
    };
  }
  /**
   * Reads a .glb. Each node named after a library key becomes that model: its own rotation and scale apply,
   * its position does not (it only places the object in Blender), and its children are merged into it.
   * Returns { models: Map(key -> mesh), skipped: [names of unnamed or unknown nodes with meshes] }.
   */
  /** How many poses an animated model is baked into, and the longest clip used. */
  const FRAMES = 8;
  /**
   * The pictures used as base colour textures in a .glb, decoded to pixels: { imageIndex: { w, h, data } }.
   * Asynchronous (browsers decode images that way); fromGLB then reads colours from them.
   */
  async function texturesOf(buffer) {
    const out = {};
    try {
      const dv = new DataView(buffer);
      let at = 12, json = null, bin = null;
      while (at < dv.byteLength) { const len = dv.getUint32(at, true), type = dv.getUint32(at + 4, true); if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, at + 8, len))); else if (type === 0x004e4942) bin = new Uint8Array(buffer, at + 8, len); at += 8 + len; }
      const used = new Set((json?.materials || []).map(m => m.pbrMetallicRoughness?.baseColorTexture?.index).filter(i => i !== undefined).map(i => json.textures?.[i]?.source).filter(i => i !== undefined));
      for (const i of used) {
        const img = json.images[i], view = img && json.bufferViews[img.bufferView];
        if (!view || !bin || typeof createImageBitmap !== 'function') continue;
        const bytes = new Uint8Array(bin.buffer, bin.byteOffset + (view.byteOffset || 0), view.byteLength);
        const bitmap = await createImageBitmap(new Blob([bytes], { type: img.mimeType || 'image/png' }));
        const w = Math.min(bitmap.width, 1024), h = Math.min(bitmap.height, 1024), canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d'); ctx.drawImage(bitmap, 0, 0, w, h);
        out[i] = { w, h, data: ctx.getImageData(0, 0, w, h).data };
      }
    } catch { /* without pictures the models keep their material colours */ }
    return out;
  }

  function fromGLB(buffer, pictures = {}) {
    const dv = new DataView(buffer);
    if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('Bukan berkas .glb (glTF biner).');
    let at = 12, json = null, bin = null;
    while (at < dv.byteLength) {
      const len = dv.getUint32(at, true), type = dv.getUint32(at + 4, true);
      if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, at + 8, len)));
      else if (type === 0x004e4942) bin = new Uint8Array(buffer, at + 8, len);
      at += 8 + len;
    }
    if (!json || !bin) throw new Error('Berkas .glb tidak lengkap.');
    const read = reader(json, bin), models = new Map(), skipped = [];
    /** The colour of a texture at a uv point (repeating), times the material's base colour. */
    const sample = (pic, u, v, f) => {
      const x = ((Math.floor(u * pic.w) % pic.w) + pic.w) % pic.w, y = ((Math.floor(v * pic.h) % pic.h) + pic.h) % pic.h, i = (y * pic.w + x) * 4;
      return [pic.data[i] / 255 * f[0], pic.data[i + 1] / 255 * f[1], pic.data[i + 2] / 255 * f[2]];
    };
    const colorOf = mat => {
      const name = (mat?.name || '').replace(/\.\d{3}$/, '');
      if (PALETTE[name] !== undefined) return [name, color3(name)];
      const f = mat?.pbrMetallicRoughness?.baseColorFactor || [1, 1, 1, 1];
      return [name || 'Custom', [f[0], f[1], f[2]]];
    };
    function addMesh(out, meshIndex, m) {
      const nm = normalMatrix(m);
      for (const prim of json.meshes[meshIndex].primitives) {
        if ((prim.mode ?? 4) !== 4 || prim.attributes.POSITION === undefined) continue;
        const P = read(prim.attributes.POSITION), N = prim.attributes.NORMAL !== undefined ? read(prim.attributes.NORMAL) : null;
        const I = prim.indices !== undefined ? read(prim.indices) : Float32Array.from({ length: P.length / 3 }, (_, i) => i);
        const mat = json.materials?.[prim.material], [name, rgb] = colorOf(mat), tex = mat?.pbrMetallicRoughness?.baseColorTexture;
        // A textured material: the colour of each corner is read from the picture (detail between corners is lost).
        const pic = tex && pictures[json.textures?.[tex.index]?.source], uvs = pic && prim.attributes[`TEXCOORD_${tex.texCoord || 0}`] !== undefined ? read(prim.attributes[`TEXCOORD_${tex.texCoord || 0}`]) : null;
        const factor = mat?.pbrMetallicRoughness?.baseColorFactor || [1, 1, 1, 1];
        for (let t = 0; t + 2 < I.length; t += 3) {
          const corners = [I[t], I[t + 1], I[t + 2]].map(i => {
            const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
            return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
          });
          let normals;
          if (N) normals = [I[t], I[t + 1], I[t + 2]].map(i => { const x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2], v = [nm[0] * x + nm[3] * y + nm[6] * z, nm[1] * x + nm[4] * y + nm[7] * z, nm[2] * x + nm[5] * y + nm[8] * z], l = Math.hypot(...v) || 1; return v.map(c => c / l); });
          else { const n = cross(...corners), l = Math.hypot(...n) || 1; normals = [0, 1, 2].map(() => n.map(v => v / l)); }
          const ids = [I[t], I[t + 1], I[t + 2]];
          for (let k = 0; k < 3; k++) { out.p.push(...corners[k]); out.n.push(...normals[k]); out.c.push(...(uvs ? sample(pic, uvs[ids[k] * 2], uvs[ids[k] * 2 + 1], factor) : rgb)); }
          out.m.push(uvs ? 'Custom' : name);
        }
      }
    }
    // Animations: each node's translation, rotation and scale over time (linear; step keys hold).
    const tracks = new Map();
    let clip = 0;
    for (const anim of json.animations || []) for (const ch of anim.channels || []) {
      const s = anim.samplers[ch.sampler], path = ch.target?.path, node = ch.target?.node;
      if (!s || node === undefined || !['translation', 'rotation', 'scale'].includes(path)) continue;
      const times = read(s.input), values = read(s.output), size = path === 'rotation' ? 4 : 3, cubic = s.interpolation === 'CUBICSPLINE';
      clip = Math.max(clip, times[times.length - 1] || 0);
      if (!tracks.has(node)) tracks.set(node, {});
      tracks.get(node)[path] = { times, values, size, cubic, step: s.interpolation === 'STEP' };
    }
    const pose = (node, index, time) => {
      const t = tracks.get(index);
      if (!t || time === null) return node;
      const at = tr => {
        const { times, values, size, cubic, step } = tr, n = times.length, value = i => Array.from({ length: size }, (_, k) => values[(cubic ? i * 3 + 1 : i) * size + k]);
        if (time <= times[0] || n < 2) return value(0);
        if (time >= times[n - 1]) return value(n - 1);
        let i = 0; while (i < n - 2 && times[i + 1] < time) i++;
        const a = value(i), b = value(i + 1), f = step ? 0 : (time - times[i]) / (times[i + 1] - times[i] || 1);
        const mix = a.map((v, k) => v + (b[k] - v) * f);
        if (size === 4) { const l = Math.hypot(...mix) || 1; return mix.map(v => v / l); }
        return mix;
      };
      return { ...node, matrix: undefined, translation: t.translation ? at(t.translation) : node.translation, rotation: t.rotation ? at(t.rotation) : node.rotation, scale: t.scale ? at(t.scale) : node.scale };
    };
    const animated = index => tracks.has(index) || (json.nodes[index].children || []).some(animated);
    function walk(index, parent, model, time = null) {
      const node = pose(json.nodes[index], index, time), name = (node.name || '').trim();
      if (!model && KEY.test(name)) {
        // A model starts here: its position in Blender is only layout.
        const build = when => {
          const mesh = { p: [], n: [], c: [], m: [] }, m = local(pose(json.nodes[index], index, when), false);
          if (node.mesh !== undefined) addMesh(mesh, node.mesh, m);
          for (const c of node.children || []) walk(c, m, mesh, when);
          return mesh;
        };
        const mesh = build(null);
        if (mesh.p.length) models.set(name, mesh);
        // An animated model is baked into a few poses, played in a loop by the game.
        if (mesh.p.length && clip > 0 && animated(index)) frames.set(name, { seconds: clip, poses: Array.from({ length: FRAMES }, (_, f) => build(clip * f / FRAMES)) });
        return;
      }
      const m = model ? multiply(parent, local(node)) : identity();
      if (model) { if (node.mesh !== undefined) addMesh(model, node.mesh, m); }
      else if (node.mesh !== undefined) skipped.push(name || '(tanpa nama)');
      for (const c of node.children || []) walk(c, m, model, time);
    }
    const frames = new Map();
    for (const n of json.scenes?.[json.scene || 0]?.nodes || json.nodes.map((_, i) => i)) walk(n, identity(), null);
    return { models, skipped, frames };
  }

  // ---------------------------------------------------------------- Use in the game
  let active = null, source = null, poses = null;
  const recolor = (mesh, swap) => {
    if (!mesh) return null;
    const c = mesh.c.slice();
    mesh.m.forEach((name, t) => { const to = swap[name]; if (to) { const rgb = color3(to); for (let k = 0; k < 9; k++) c[t * 9 + k] = rgb[k % 3]; } });
    return { ...mesh, c };
  };
  const join = (...parts) => {
    const list = parts.filter(Boolean);
    return { p: list.flatMap(x => x.p), n: list.flatMap(x => x.n), c: list.flatMap(x => x.c), m: list.flatMap(x => x.m) };
  };
  const lordSwap = (id, a, b) => ({ [a]: `Lord_${id}_0`, [b]: `Lord_${id}_1` });

  /** The library's model for a game key, with the owner's colours filled in; null when the built-in one should be used. */
  function meshFor(key) {
    if (!active) return null;
    // A baked pose of an animated model: key@frame.
    if (key.includes('@')) { const [base, f] = key.split('@'); return poses?.get(base)?.poses[+f] || null; }
    const get = k => active.get(k) || null, [type, a, b, c] = key.split(':');
    switch (type) {
      case 's':
        if (a === 'keraton') { const base = get(`s:keraton:T:${c}`) || get('s:keraton:T:0'); return recolor(base, +b ? lordSwap(LORD_IDS[b - 1], 'Team_A', 'Team_B') : { Team_A: 'Banner', Team_B: 'Gold' }); }
        return get(key) || get(`s:${a}:${b}:0`);
      case 'attacker': { const base = get(`attacker:${a}`); return b && PALETTE[`Lord_${b}_0`] !== undefined ? recolor(base, lordSwap(b, 'ClothRaider', 'RaiderRed')) : base; }
      case 'std': return recolor(get('std'), a === 'player' ? { Team_A: 'Banner', Team_B: 'BannerWhite' } : lordSwap(a, 'Team_A', 'Team_B'));
      case 'villager': {
        const body = get(`villager:${a}`);
        if (!body) return null;
        const carry = b ? get(`carry:${b}`) || (CARRIES.includes(b) ? null : get('carry:clay')) : null;
        if (b && !carry) return null;
        const tool = c ? get(`tool:${c}`) : a === 'logger' && !b ? get('tool:axe') : null;
        if (c && !tool) return null;
        return join(body, carry, tool);
      }
      case 'chunk': return null;
      default: return get(key);
    }
  }
  /** The picture for a build menu button, made of library models when they are there. */
  function icon(kind) {
    if (!active) return null;
    if (kind.startsWith('troop:')) return meshFor('soldier:' + kind.slice(6));
    const shift = (mesh, dx, dy = 0, dz = 0) => mesh && { ...mesh, p: mesh.p.map((v, i) => v + [dx, dy, dz][i % 3]) };
    if (kind === 'wall' || kind === 'palisade') { const piece = meshFor(`s:${kind}:10:0`); return piece && join(shift(piece, -.5), shift(piece, .5)); }
    if (kind === 'stairs') { const wall = meshFor('s:wall:10:0'), st = meshFor('s:stairs:0:0'); return wall && st && join(wall, shift(st, 0, 0, 1)); }
    if (kind === 'tower') return meshFor('s:tower:1:0');
    return kind === 'moat' ? null : meshFor(`s:${kind}:0:0`);
  }
  return {
    catalogue, builtIn, toGLB, fromGLB, exportBuiltIn, meshFor, icon, KEY, known,
    /** The models in use as a .glb: edited ones where the library has them, built-in ones elsewhere. */
    exportCurrent() { return toGLB([...catalogue().map(e => ({ ...e, mesh: active?.get(e.key) || builtIn(e.key) })), ...[...(active?.keys() || [])].filter(k => !known().has(k)).map(key => ({ key, group: 'Lain-lain', label: '', mesh: active.get(key) }))]); },
    /** Puts a library in use (a Map from fromGLB), or goes back to the built-in models with null. */
    use(models, from, frames = null) { active = models && models.size ? models : null; source = active ? from : null; poses = active && frames?.size ? frames : null; },
    /** Seconds of the loop of an animated model, or 0. */
    animated(key) { return poses?.get(key)?.seconds || 0; },
    get animations() { return poses ? poses.size : 0; },
    texturesOf, FRAMES,
    get active() { return !!active; },
    get count() { return active ? active.size : 0; },
    get source() { return source; }
  };
})();

if (typeof module !== 'undefined') module.exports = { ModelLibrary };
