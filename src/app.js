// ---------- Saved between visits, in this browser only. Everything still works when storage is refused.
const Store = {
  get(key) { try { return JSON.parse(localStorage.getItem('kutaraja.' + key)); } catch { return null; } },
  set(key, value) { try { localStorage.setItem('kutaraja.' + key, JSON.stringify(value)); } catch { /* not available */ } }
};

/** Control settings, read from storage once and kept in step by the settings panel. */
const Controls = {
  turnSign: Store.get('invert') ? -1 : 1, zoomSpeed: Store.get('zoomSpeed') || 1, cursor: Store.get('cursor') !== false, edge: Store.get('edge') === true,
  set(key, value) { Store.set(key, value); if (key === 'invert') this.turnSign = value ? -1 : 1; else if (key === 'zoomSpeed') this.zoomSpeed = value; else if (key === 'cursor') this.cursor = value; else if (key === 'edge') this.edge = value; }
};
/** The player's own save slots, besides the automatic save behind Lanjutkan. Each holds { at, save }. */
const SLOT_KEYS = ['slot-1', 'slot-2', 'slot-3'];
/** Keys of the settings that travel with an exported progress file. */
const SETTING_KEYS = ['lang', 'textSize', 'colorblind', 'muted', 'vol-master', 'vol-music', 'vol-ambience', 'vol-effects', 'vol-voice', 'night', 'cycle', 'routes', 'mini', 'cursor', 'invert', 'edge', 'zoomSpeed', 'quality', 'seen', 'world'];

/**
 * The player's profile: display name, the leader for new games, a tally of games, and the story trail.
 * Kept in this browser; an account adapter can mirror it online later.
 */
const Profile = (() => {
  const blank = () => ({ v: 1, name: '', leader: 'raja', stats: { games: 0, wins: 0, losses: 0, best: 0, rivals: 0 }, trail: { done: [] } });
  const whole = n => Math.max(0, Math.min(1e6, Math.floor(Number(n) || 0)));
  /** Accepts only the expected fields and types, whatever was stored or imported. */
  function clean(d) {
    const out = blank();
    if (!d || typeof d !== 'object') return out;
    if (typeof d.name === 'string') out.name = d.name.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 24);
    if (d.leader === 'ratu') out.leader = 'ratu';
    for (const k of Object.keys(out.stats)) out.stats[k] = whole(d.stats?.[k]);
    if (Array.isArray(d.trail?.done)) out.trail.done = [...new Set(d.trail.done.filter(x => typeof x === 'string' && x.length < 24))].slice(0, 40);
    if (d.updated) out.updated = whole(d.updated);
    return out;
  }
  let data = clean(Store.get('profile'));
  return {
    get data() { return data; },
    get name() { return data.name || 'Tamu'; },
    save() { data.updated = Date.now(); Store.set('profile', data); Account.sync(); },
    count(key, n = 1) { data.stats[key] = whole(data.stats[key] + n); this.save(); },
    best(key, n) { if (n > data.stats[key]) { data.stats[key] = whole(n); this.save(); } },
    finish(chapter) { if (!data.trail.done.includes(chapter)) { data.trail.done.push(chapter); this.save(); } },
    set(fields) { data = clean({ ...data, ...fields }); this.save(); },
    /** Everything worth carrying to another device, as one JSON-ready object. */
    bundle() {
      const settings = {};
      for (const k of SETTING_KEYS) { const v = Store.get(k); if (v !== null && v !== undefined) settings[k] = v; }
      const slots = {};
      for (const k of SLOT_KEYS) { const v = Store.get(k); if (v) slots[k] = v; }
      return { game: 'stronghold-nusantara', v: 1, at: new Date().toISOString(), profile: data, settings, save: Store.get('save'), slots };
    },
    /** Applies a bundle from bundle(); returns an error text, or '' when it worked. */
    restore(b) {
      if (!b || b.game !== 'stronghold-nusantara' || b.v !== 1) return 'Berkas ini bukan progres Stronghold: Nusantara.';
      data = clean(b.profile);
      for (const k of SETTING_KEYS) if (b.settings && k in b.settings && ['boolean', 'number', 'string', 'object'].includes(typeof b.settings[k])) Store.set(k, b.settings[k]);
      if (b.save && typeof b.save === 'object') Store.set('save', b.save);
      for (const k of SLOT_KEYS) if (b.slots?.[k] && typeof b.slots[k] === 'object') Store.set(k, b.slots[k]);
      this.save();
      return '';
    },
    reset() { data = blank(); Store.set('profile', null); for (const k of [...SETTING_KEYS, ...SLOT_KEYS, 'save', 'account']) Store.set(k, null); }
  };
})();

/**
 * Accounts. Progress lives in this browser; an online service can be plugged in later with
 * kutaraja.useAccount(adapter), where adapter is
 *   { label, signIn(): Promise<{ id, name }>, signOut(): Promise, pull(): Promise<bundle|null>, push(bundle): Promise }.
 * The game never shows a password field and never stores credentials or service keys: signing in
 * happens in the adapter's own page or popup, and only the returned { id, name } is kept.
 */
const Account = {
  adapter: null,
  user: Store.get('account'),
  get online() { return !!(this.adapter && this.user); },
  async signIn() {
    if (!this.adapter) throw new Error('Layanan akun belum tersambung.');
    const user = await this.adapter.signIn();
    this.user = { id: String(user?.id ?? '').slice(0, 80), name: String(user?.name ?? '').slice(0, 40) };
    Store.set('account', this.user);
    const remote = await this.adapter.pull().catch(() => null);
    // The newer of the two profiles wins; the other is not lost, because the adapter keeps its own copy.
    if (remote?.profile && (remote.profile.updated || 0) > (Profile.data.updated || 0)) Profile.restore(remote);
    else this.sync();
    return this.user;
  },
  async signOut() { try { await this.adapter?.signOut(); } finally { this.user = null; Store.set('account', null); } },
  sync() { if (this.online) this.adapter.push(Profile.bundle()).catch(() => {}); }
};

/** Short entries for the chronicle on the home screen, in the order they happened. */
const CHRONICLE = [
  ['1292', 'Raden Wijaya membuka hutan Tarik di tepi Brantas. Buah maja yang pahit di sana memberi nama kerajaan baru: Majapahit, atau Wilwatikta.'],
  ['1293', 'Pasukan Yuan yang datang menghukum Singhasari dipakai Raden Wijaya untuk menumbangkan Jayakatwang di Daha, lalu diusir dari Jawa.'],
  ['1293', 'Raden Wijaya dinobatkan sebagai Kertarajasa Jayawardhana, raja pertama Majapahit.'],
  ['1295', 'Ranggalawe, adipati Tuban, memberontak karena kecewa pada pembagian jabatan. Ia gugur di tepi Sungai Tambak Beras.'],
  ['1316', 'Nambi, rakryan patih, bertahan di Lamajang dan ditumpas pasukan Jayanegara.'],
  ['1319', 'Ra Kuti merebut ibu kota. Gajah Mada dan pasukan Bhayangkara menyelamatkan Jayanegara ke Badander, lalu merebut kembali keraton.'],
  ['1331', 'Ratu Tribhuwana Tunggadewi sendiri memimpin pasukan menumpas pemberontakan Sadeng dan Keta.'],
  ['1336', 'Gajah Mada bersumpah tidak akan menikmati palapa sebelum Nusantara bersatu: Sumpah Palapa.'],
  ['1343', 'Bali di bawah Bedahulu ditundukkan oleh Gajah Mada dan Adityawarman.'],
  ['1365', 'Mpu Prapanca menulis Nagarakretagama, memuji kebesaran Hayam Wuruk dan ibu kota Majapahit.'],
  ['1404', 'Perang Paregreg pecah antara Wikramawardhana di barat dan Bhre Wirabhumi di timur. Majapahit melemah.'],
  ['1478', 'Sirna ilang kertaning bumi: sengkalan yang dikenang sebagai tanda runtuhnya kejayaan Majapahit.']
];
/** Avatars for the two leaders, drawn for a 40-unit square. */
const AVATAR = {
  raja: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="none" stroke="#e3b341" stroke-width="1.4" opacity=".7"/><path d="M11 25h18l2-11-6 5-5-8-5 8-6-5z" fill="#e3b341" stroke="#3a2210" stroke-width="1.4" stroke-linejoin="round"/><path d="M11 28h18" stroke="#3a2210" stroke-width="2.4"/><circle cx="20" cy="17" r="1.6" fill="#c2272d"/></svg>',
  ratu: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="none" stroke="#e3b341" stroke-width="1.4" opacity=".7"/><path d="M10 26c2-7 5-11 10-15 5 4 8 8 10 15z" fill="#e3b341" stroke="#3a2210" stroke-width="1.4" stroke-linejoin="round"/><circle cx="20" cy="18" r="2.6" fill="#fff4dc" stroke="#3a2210"/><circle cx="14.5" cy="22" r="1.6" fill="#fff4dc" stroke="#3a2210"/><circle cx="25.5" cy="22" r="1.6" fill="#fff4dc" stroke="#3a2210"/><path d="M10 29h20" stroke="#3a2210" stroke-width="2.4"/></svg>'
};

/** Cursors drawn for the game: a brass gauntlet pointer, and one per kind of action. [svg body, hotspot x, y, fallback] */
const CURSOR_ART = {
  hand: ['<path d="M5 3l18 11-8 1.6 5 9.4-3.6 1.8-5-9.4L5 24z" fill="#e8c35a" stroke="#2a1708" stroke-width="2" stroke-linejoin="round"/><path d="M8 8.5l10.5 6.4" stroke="#fff4c8" stroke-width="1.4" opacity=".7"/>', 4, 3, 'default'],
  build: ['<path d="M18 4l9 9-4 4-9-9z" fill="#a7a9ad" stroke="#20160d" stroke-width="2" stroke-linejoin="round"/><path d="M16 12L5 26" stroke="#20160d" stroke-width="6" stroke-linecap="round"/><path d="M16 12L5 26" stroke="#b77a3d" stroke-width="3" stroke-linecap="round"/><circle cx="4" cy="27" r="2.6" fill="#e3b341" stroke="#20160d" stroke-width="1.5"/>', 3, 28, 'crosshair'],
  demolish: ['<path d="M7 5c8-3 16 0 21 7-6-3-11-3-14-1z" fill="#8d9096" stroke="#1d1209" stroke-width="2" stroke-linejoin="round"/><path d="M14 9l-9 18" stroke="#1d1209" stroke-width="6" stroke-linecap="round"/><path d="M14 9l-9 18" stroke="#9c6430" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="24" r="6" fill="#c8372d" stroke="#1d1209" stroke-width="2"/><path d="M21 21l6 6M27 21l-6 6" stroke="#fff" stroke-width="2"/>', 5, 27, 'not-allowed'],
  attack: ['<path d="M4 4l4 1 15 15-3 3L5 8z" fill="#d6d8dc" stroke="#1d1209" stroke-width="2" stroke-linejoin="round"/><path d="M19 23l5-5 3 3-5 5z" fill="#e3b341" stroke="#1d1209" stroke-width="2" stroke-linejoin="round"/><path d="M24 24l4 4" stroke="#1d1209" stroke-width="4" stroke-linecap="round"/><path d="M6 6l13 13" stroke="#c8372d" stroke-width="1.6"/>', 4, 4, 'crosshair'],
  move: ['<path d="M5 3l18 11-8 1.6 5 9.4-3.6 1.8-5-9.4L5 24z" fill="#e8c35a" stroke="#2a1708" stroke-width="2" stroke-linejoin="round"/><path d="M22 16v13" stroke="#2a1708" stroke-width="2.4"/><path d="M22 16h8l-2.5 3 2.5 3h-8z" fill="#c8372d" stroke="#2a1708" stroke-width="1.6" stroke-linejoin="round"/><path d="M22 22h8" stroke="#fff" stroke-width="1"/>', 4, 3, 'pointer'],
  rotate: ['<path d="M24 11a10 10 0 1 0 2 9" fill="none" stroke="#2a1708" stroke-width="5" stroke-linecap="round"/><path d="M24 11a10 10 0 1 0 2 9" fill="none" stroke="#e8c35a" stroke-width="2.4" stroke-linecap="round"/><path d="M27 4l-1 9-8-2z" fill="#e8c35a" stroke="#2a1708" stroke-width="1.6" stroke-linejoin="round"/>', 16, 16, 'move'],
  grab: ['<path d="M9 15V8a2 2 0 0 1 4 0v6V6a2 2 0 0 1 4 0v8V7a2 2 0 0 1 4 0v8-5a2 2 0 0 1 4 0v9c0 6-4 10-9 10-4 0-6-2-8-5l-4-6a2 2 0 0 1 3-2z" fill="#e8c35a" stroke="#2a1708" stroke-width="2" stroke-linejoin="round"/>', 16, 14, 'grabbing']
};
const CURSORS = Object.fromEntries(Object.entries(CURSOR_ART).map(([k, [body, x, y, fallback]]) => [k, `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' viewBox='0 0 32 32'>${body}</svg>`)}") ${x} ${y}, ${fallback}`]));
const $ = id => document.getElementById(id);
/** English when the player chose it (lang.js); every text the game writes goes through here. */
const Lang = { english: false };
const say = text => (Lang.english ? tr(text) : text);
const setText = (el, text) => { const shown = say(text); if (el.textContent !== shown) el.textContent = shown; };
const MATERIALS = [['wood', 'Kayu'], ['brick', 'Bata'], ['gold', 'Kepeng']];
/** weapon: the weapon a troop takes from the armory, shown after the price. */
function costNode(c, weapon) {
  const box = document.createElement('span');
  box.className = 'cost';
  for (const [key, name] of MATERIALS) if (c[key]) {
    const part = document.createElement('span');
    part.className = key; part.textContent = c[key]; part.title = name; part.setAttribute('aria-label', `${c[key]} ${name.toLowerCase()}`);
    box.append(part);
  }
  if (weapon) { const part = document.createElement('span'); part.className = 'weapon'; part.textContent = weapon; part.title = 'Dari gudang senjata'; box.append(part); }
  return box;
}

/** The castle shown on the title screen, also offered as a starting point. */
/** The building categories of the bottom panel, after the old castle-builders. */
const CATEGORIES = { fort: BUILD_MENU, industry: ['logger', 'kiln', 'mine', 'store', 'market', 'saltpan', 'cotton', 'weaver', 'dermaga'], farm: ['farm', 'orchard', 'fishery', 'duck', 'hunter', 'tapper'], village: ['house', 'well', 'inn', 'candi', 'stage', 'pendopo', 'garden', 'pool', 'statue', 'stocks', 'cage'], weapons: ['armory', 'spears', 'bows', 'shields', 'smithy', 'stable'], army: ['barracks'] };
const WEAPON_NAME = { tombak: 'tombak', busur: 'busur', keris: 'keris', tameng: 'tameng', kuda: 'kuda' };

function buildSample(session) {
  const { castle } = session, free = castle.unlimited, o = (session.map.size - 64) >> 1, n = session.map.size;
  castle.unlimited = true;
  const single = (kind, x, y) => { x += o; y += o; castle.commit(castle.planSingle(kind, x, y, castle.suggestRotation(x, y) ?? false)); };
  castle.commit(castle.planLine('wall', rectOutline(24 + o, 24 + o, 37 + o, 37 + o)));
  single('gate', 31, 24); single('gate', 37, 31);
  for (const [x, y] of [[24, 24], [36, 24], [24, 36], [36, 36]]) single('tower', x, y);
  for (const [x, y] of [[28, 24], [36, 27], [34, 24], [30, 36], [24, 30]]) single('bastion', x, y);
  castle.commit(castle.planLine('moat', straightLine(21 + o, 20 + o, 29 + o, 20 + o)));
  castle.commit(castle.planLine('moat', straightLine(33 + o, 20 + o, 41 + o, 20 + o)));
  castle.commit(castle.planLine('moat', straightLine(41 + o, 21 + o, 41 + o, 29 + o)));
  castle.commit(castle.planLine('trap', rectFilled(30 + o, 20 + o, 32 + o, 22 + o)));
  single('bridge', 36, 20);
  single('stairs', 33, 25); single('stairs', 25, 27); single('stairs', 36, 34);
  // Each building goes to the nearest legal spot, so the village suits any map.
  const near = (kind, tx, ty) => {
    let best = null;
    tx += o; ty += o;
    for (let y = Math.max(1, ty - 30); y < Math.min(n - 2, ty + 30); y++) for (let x = Math.max(1, tx - 30); x < Math.min(n - 2, tx + 30); x++) {
      const d = Math.hypot(x - tx, y - ty);
      if (best && d >= best.d) continue;
      const plan = castle.planSingle(kind, x, y, false);
      if (plan.count) best = { d, plan };
    }
    if (best) castle.commit(best.plan);
  };
  near('farm', 21, 14); near('farm', 22, 20); near('farm', 20, 8); near('kiln', 16, 30); near('store', 18, 25); near('logger', 45, 20);
  for (const [x, y] of [[27, 28], [27, 34], [34, 35]]) near('house', x, y);
  near('stage', 35, 28); near('barracks', 29, 35); near('orchard', 40, 32); near('fishery', 14, 26);
  near('armory', 31, 33); near('spears', 44, 26); near('bows', 45, 30); near('market', 40, 38); near('candi', 18, 34);
  Object.assign(session.village.goods, { tombak: 6, busur: 6, keris: 1, tuak: 0 });
  for (let i = 0; i < 20; i++) session.village.arrive();
  // A small guard on the open side of the moat, with archers on the wall above them.
  const guard = ['tombak', 'tombak', 'tombak', 'tombak', 'bhayangkara', 'panah', 'panah', 'panah'].map((kind, i) => session.army.add(kind, 29.5 + o + i % 4, 21.5 + o + (i >> 2)));
  session.army.send(guard.slice(0, 5), 27 + o, 22 + o);
  session.army.send(guard.slice(5), 33 + o, 24 + o, 1);
  castle.unlimited = free; castle.history = [];
}

function start(hot) {
  const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let view;
  try { view = new View($('view')); }
  catch { $('title-text').textContent = 'Perangkat atau peramban ini tidak bisa menampilkan grafis 3D (WebGL), jadi gamenya tidak dapat dijalankan di sini.'; $('title-buttons').remove(); return; }

  let session, playing = false, paused = false, speed = 1, clock = 0, saved = null;
  let tab = 'fort', peek = null, warned = false, lastToast = 0;
  let tool = null, rotated = false, square = false, drag = null, hover = null, plan = null, targets = null, previewKey = '';
  let toastTimer = 0, dialog = null;
  const mini = new MiniMap($('mini')), small = matchMedia('(max-width: 700px), (max-height: 520px)').matches;
  let showMini = Store.get('mini') ?? !small;
  const keys = new Set(), shift = () => keys.has('Shift');

  // ---------------------------------------------------------------- Day and night
  let chosen = Store.get('night');
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const isNight = () => chosen ?? (root.dataset.theme ? root.dataset.theme === 'dark' : dark.matches);
  view.cycle = Store.get('cycle') !== false;
  function applyLight() { root.classList.toggle('night', isNight()); root.classList.toggle('day', !isNight()); view.setLight(isNight()); $('o-night').setAttribute('aria-pressed', isNight()); }
  dark.addEventListener('change', applyLight);
  const themeWatcher = new MutationObserver(applyLight);
  themeWatcher.observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  // ---------------------------------------------------------------- Session
  function use(next, real) {
    session = next; playing = real; paused = false; clock = 0; tool = null; drag = null; peek = null; warned = false; plan = targets = null; previewKey = '';
    $('manage').hidden = $('report').hidden = $('market').hidden = $('event').hidden = true; $('rivals').replaceChildren(); rivalKey = '';
    if (!next.editor && editing) { editing = null; $('editor').hidden = true; }
    view.show(next);
    if (real) for (const t of TABS) if (CATEGORIES[t].includes('farm') && !next.castle.structures.length) tab = tab; box.hidden = true;
    view.ghosts = []; view.preview.begin(); view.preview.end();
    view.showRoutes = real && Store.get('routes') !== false && !next.peaceful;
    root.classList.toggle('playing', real);
    if (!real) return;
    // The panel covers the bottom of the screen, so the keraton is framed above it.
    view.shiftTo = [0, $('panel').offsetHeight / innerHeight]; view.yawTo = 315; view.home();
    const { castle, siege } = next, mine = fn => (...args) => { if (session === next) fn(...args); };
    const { village } = next;
    castle.on('layout', mine(keep));
    village.on('dawn', mine(keep));
    village.on('left', mine(() => { if (quiet()) { warn('Seorang warga pergi karena tidak puas.'); Sound.voice('seru-pergi', 240); } }));
    village.on('killed', mine(() => { if (quiet()) warn('Seorang warga gugur di luar tembok.'); }));
    village.on('looted', mine(n => { warn(`Lumbung dijarah, ${n} bahan pangan hilang.`); Sound.voice('seru-jarah'); }));
    village.on('delivered', mine(goods => { const el = $('s-' + (FOODS.some(([k]) => k === goods) ? 'rice' : goods)); if (!el) return; el.classList.remove('up'); void el.offsetWidth; el.classList.add('up'); }));
    castle.on('removed', mine((s, destroyed) => { if (destroyed) Sound.play('collapse', .6, [s.cx, s.cy]); }));
    siege.on('started', mine((wave, owner) => { $('report').hidden = true; Sound.play('gong', .9); Sound.play('horn', .55); if (!owner) Sound.voice('seru-gelombang', 30); if (!owner) toast(`${siege.skin ? SKINS[siege.skin].name[0].toUpperCase() + SKINS[siege.skin].name.slice(1) : 'Gelombang ' + siege.wave} datang dari ${SIDE_NAME[siege.side]}`); }));
    for (const r of next.rivals) {
      r.on('warn', mine(days => { Sound.play('gong', .35); Sound.voice('seru-kabar', 30); toast(`Paduka, ${r.name} menghimpun pasukan. Mereka bergerak ${days > 1 ? days + ' hari lagi' : 'besok'}.`, 4200, true); }));
      r.on('march', mine(kinds => { const [hx, hy] = r.home; Sound.voice('seru-serang', 30); toast(`${r.lord.realm} menyerang! ${kinds.length} orang bergerak dari ${sideOf({ x: hx, y: hy })}.`, 4200, true); view.alerts.push({ x: hx, y: hy, t: 0 }); }));
      r.on('tribute', mine(gold => { next.castle.stock.gold += gold; Sound.play('coin', .5); toast(`Upeti ${gold} kepeng dari sekutu ${r.lord.realm}.`, 2600); }));
      r.on('betrayed', mine(() => { warn(`Persekutuan dengan ${r.lord.realm} putus. Mereka bersiap menyerang.`); }));
      r.on('fallen', mine(loot => { Sound.play('chime', .9); Sound.voice('seru-jatuh', 0); Profile.count('rivals'); toast(`Keraton ${r.lord.realm} jatuh! ${r.name} takluk. Rampasan ${loot.gold} kepeng, ${loot.wood} kayu, ${loot.brick} bata.`, 6000); keep(); if (next.won) setTimeout(mine(victory), 1400); }));
    }
    siege.on('cleared', mine((wave, r) => { Sound.play('chime', .7); Sound.play('cheer', .45); Sound.voice('seru-mundur', 30); if (!next.war && !next.castle.unlimited) Profile.best('best', wave); warned = false; report(wave, r); keep(); }));
    siege.on('climbed', mine(() => { if (quiet()) warn('Musuh naik ke tembok!'); Sound.voice('seru-tembok', 60); }));
    next.nature.on('season', mine(season => { Sound.voice(season === 'hujan' ? 'seru-hujan' : 'seru-kemarau', 0); toast(season === 'hujan' ? 'Musim hujan tiba. Sawah lebih subur, ikan cepat pulih, tetapi tambak garam berhenti saat hujan.' : 'Kemarau tiba. Garam mudah dijemur, tetapi panen padi berkurang.', 5200); }));
    siege.on('defeated', mine(reason => { Sound.play('gong', 1); Sound.sting('gugur'); Sound.voice('seru-kalah', 0); Profile.count('losses'); saved = null; Store.set('save', null); const n = siege.wave - 1; const gap = next.log?.breach, beaten = next.rivals.filter(r => r.fallen).length; $('defeat-text').textContent = reason === 'ruler' ? `${next.leader.title} ${next.leader.name} gugur di medan laga. Tanpa pemimpinnya, Wilwatikta tercerai-berai.` : (next.war ? `Keraton Wilwatikta direbut ${next.log?.from ? 'pasukan ' + next.log.from : 'musuh'} pada hari ${next.village.day + 1}. ${beaten ? `Anda sempat menundukkan ${beaten} dari ${next.rivals.length} kerajaan.` : 'Belum satu kerajaan pun tertunduk.'}` : (n ? `Benteng Anda menahan ${n} gelombang.` : 'Benteng jebol pada gelombang pertama.')) + (gap ? ` Pertahanan pertama kali ditembus di sisi ${sideOf(gap)}.` : ''); const ch = chapterOf(next); setText($('defeat-again'), ch ? 'Ulangi babak' : 'Coba lagi di peta ini'); setText($('defeat-new'), ch ? 'Kembali ke Jejak' : 'Pertempuran baru'); open('defeat'); }));
    next.navy.on('trade', mine((gold, s) => { Sound.play('coin', .6, [s.cx, s.cy]); toast(`Perahu dagang singgah di dermaga: +${gold} kepeng.`, 2600); }));
    next.navy.on('landing', mine(n => { Sound.play('horn', .5); toast(`Perahu musuh membawa ${n} orang menuju pantai!`, 4200, true); }));
    next.navy.on('landed', mine(n => { if (quiet()) warn(`${n} penyerbu mendarat di pantai.`); }));
    next.navy.on('sunk', mine(b => { if (b.kind === 'musuh') { Sound.play('collapse', .5); toast('Jong perang menenggelamkan perahu musuh!', 3000); } }));
    session.army.on('deserted', mine(() => { warn('Kepeng habis. Seorang prajurit pulang karena tidak diupah.'); Sound.voice('seru-kas', 240); }));
    session.army.on('fallen', mine(() => { if (quiet()) warn('Seorang prajurit gugur.'); }));
    session.army.on('enlisted', mine(() => Sound.play('place', .5)));
    siege.on('effect', mine((kind, x, y) => { const at = Number.isFinite(x) ? [x, y] : null; if (kind === 'clash') Sound.play('clash', .22, at); else if (kind === 'arrow') Sound.play('arrow', .25, at); else if (kind === 'cannon') Sound.play('cannon', .6, at); else if (kind === 'hit') Sound.play('place', .2, at); else if (kind === 'impact') Sound.play('collapse', .25, at); else if (kind === 'throw') Sound.play('remove', .5, at); else if (kind === 'ladder') { Sound.play('place', .7, at); if (quiet()) warn('Musuh memasang tangga di tembok!'); } else if (kind === 'pushed') { Sound.play('remove', .7); if (quiet()) toast('Tangga musuh didorong jatuh.'); } }));
    keep();
  }
  const sideOf = p => { const k = session.castle.keraton, dx = p.x - k.cx, dy = p.y - k.cy; return Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'timur' : 'barat' : dy > 0 ? 'utara' : 'selatan'; };
  const tally = (counts, name) => Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${n} ${name(k)}`.replaceAll(' ', '\u00a0')).join(', ');
  /** What the last attack cost, and where the defence gave way first. */
  function report(wave, r) {
    const { log, siege, newcomers } = session, lost = [log.fallen && `${log.fallen} prajurit`, log.killed && `${log.killed} warga`].filter(Boolean).join(', ');
    $('report-title').textContent = log.from ? `Pasukan ${log.from} dipukul mundur` : `Gelombang ${wave} dipukul mundur`;
    $('report-gain').textContent = `+${r.wood} kayu, +${r.brick} bata, +${r.gold} kepeng`;
    const rows = [['Musuh tumbang', tally(log.slain, k => FOE_NAMES[k])], ['Bangunan hilang', tally(log.lost, k => DEFS[k].name.toLowerCase()) || 'tidak ada'], ['Gugur', lost || 'tidak ada']];
    if (log.climbed) rows.push(['Naik ke tembok', `${log.climbed} musuh`]);
    if (log.breach) rows.push(['Pertama ditembus', `sisi ${sideOf(log.breach)}, ${log.breach.kind === 'climbed' ? 'lewat tangga' : DEFS[log.breach.kind].name.toLowerCase() + ' runtuh'}`]);
    const nextRival = session.nextRival;
    if (session.war) { if (nextRival) rows.push(['Berikutnya', `${nextRival.lord.realm}, sekitar ${nextRival.eta} hari lagi`]); }
    else rows.push(['Berikutnya', `dari ${SIDE_NAME[siege.side]}` + (newcomers.length ? `, kini disertai ${newcomers.map(k => FOE_NAMES[k]).join(' dan ')}` : '')]);
    $('report-list').replaceChildren(...rows.flatMap(([a, b]) => { const dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = a; dd.textContent = b; return [dt, dd]; }));
    $('report-go').hidden = !log.breach;
    $('report-go').onclick = () => { view.focusTo = [log.breach.x, log.breach.y]; view.sizeTo = Math.min(view.sizeTo, 9); view.alerts.push({ ...log.breach, y: log.breach.y, t: 0 }); view.ping(log.breach.x, log.breach.y, [1, .3, .2]); $('report').hidden = true; };
    $('toast').classList.remove('show'); lastToast = performance.now();
    $('report').hidden = false;
  }
  /** Remembers the last peaceful moment; a battle in progress restarts from there. */
  function keep() { if (playing && !session.tutorial && !session.editor && session.siege.phase === 'peace') { saved = session.save(); Store.set('save', saved); } }

  const freshSeed = () => 1 + Math.floor(Math.random() * 60000);
  const SAMPLE_WORLD = { size: 96, kind: 'lembah' };
  const made = (seed, world, stock, war, leader = LEADERS[Profile.data.leader]) => new Session(seed, world ? generateWorld(seed, world.size, world.kind, war ? war.lords.length : 0) : undefined, stock, war, leader);
  function play(seed, sample, world = sample ? SAMPLE_WORLD : setup.world, war = sample ? null : setup.war) {
    const next = made(seed, world, sample ? { wood: 120, brick: 160, gold: 80 } : undefined, war);
    if (sample) buildSample(next);
    use(next, true);
    Profile.count('games');
    if (next.war) toast(`Paduka, ${next.rivals.map(r => r.lord.realm).join(', ')} tidak mengakui Wilwatikta. Bangun kampung dan tembok; serangan pertama datang dalam ${next.nextRival.eta} hari.`, 7000);
    else if (!Store.get('seen')) { Store.set('seen', true); toast(sample ? 'Titik kuning menunjukkan rute musuh. Perkuat benteng sebelum mereka tiba.' : 'Musuh tiba 15 hari lagi. Hidupi kampung dan bangun tembok di sekeliling keraton.', 6000); }
  }
  function demo() {
    const next = made(4, SAMPLE_WORLD);
    buildSample(next);
    next.siege.wave = 7;
    use(next, false);
    next.siege.startWave();
    // Open in the middle of the fight rather than on an empty field.
    for (let i = 0; i < 30 * 13; i++) next.tick(1 / 30);
    view.yaw = view.yawTo = 315;
    view.resize(); view.home(true); aimTitle(); view.shift = [...view.shiftTo];
  }
  function aimTitle() { const wide = view.canvas.clientWidth >= 760; view.shiftTo = wide ? [.3, 0] : [0, .46]; view.sizeTo = view.homeSize * (wide ? 1.05 : 1.22); }
  /** Back to the main menu; the castle is kept for Lanjutkan. */
  function toTitle() { keep(); close(); demo(); offerResume(); }
  function offerResume() {
    paintHome();
    const ok = usable(saved);
    $('t-resume').hidden = !ok;
    if (ok) setText($('t-resume-note'), describe(saved));
    const kept = SLOT_KEYS.filter(k => valid(Store.get(k)?.save)).length;
    $('t-load').hidden = !kept;
    setText($('t-load-note'), `${kept} dari ${SLOT_KEYS.length} slot terisi`);
  }
  /** Whether a saved game can be loaded. */
  const valid = s => (s?.v === 1 || s?.v === 2) && Array.isArray(s.built);
  /** Whether the automatic save is worth offering (something built, a wave behind, or a drawn map). */
  const usable = s => valid(s) && (s.built.length || s.wave || s.map);
  /** One line about a saved game: the chapter, or the war, or the waves held, and the map. */
  function describe(s) {
    const ch = CHAPTERS.find(x => x.id === s?.story);
    if (ch) return `Kisah: ${ch.title}, ${ch.year}`;
    return (s.war ? `Perang melawan ${s.war.lords.map(id => LORDS[id]?.realm).join(', ')}` : s.wave ? `Setelah gelombang ${s.wave}` : 'Benteng terakhir') + (s.world ? `, ${WORLDS[s.world.kind]?.name.toLowerCase() || 'medan'} ${s.world.size}\u00d7${s.world.size}` : ', peta klasik');
  }

  // ---------------------------------------------------------------- Save slots
  /** Opens the list of slots; while playing they can be written, from the main menu only loaded. */
  function openSlots() {
    open('slots');
    paintSlots();
  }
  function paintSlots() {
    const list = $('slot-list'), canSave = playing;
    setText($('slots-title'), canSave ? 'Simpan atau muat' : 'Muat simpanan');
    setText($('slots-note'), canSave ? 'Simpan benteng ini ke salah satu slot, atau muat simpanan lain. Menyimpan hanya bisa saat tidak diserang.' : 'Pilih simpanan untuk dilanjutkan.');
    list.replaceChildren();
    const row = (title, entry, key) => {
      const li = document.createElement('li'), info = document.createElement('div'), acts = document.createElement('div');
      li.className = 'slot'; acts.className = 'slot-acts';
      const b = document.createElement('b'), span = document.createElement('span'), small = document.createElement('small');
      b.textContent = title;
      const ok = valid(entry?.save);
      span.textContent = ok ? describe(entry.save) : 'Kosong';
      small.textContent = ok && entry.at ? new Date(entry.at).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
      info.append(b, span, small);
      const act = (label, fn, cls = 'plain') => { const btn = document.createElement('button'); btn.className = cls; btn.textContent = label; btn.onclick = fn; acts.append(btn); return btn; };
      if (key && canSave) act('Simpan di sini', () => saveSlot(key));
      if (ok) act('Muat', () => loadSlot(entry.save));
      if (key && ok) {
        const del = act('Hapus', () => {
          if (del.dataset.sure) { Store.set(key, null); paintSlots(); if (!playing) offerResume(); return; }
          del.dataset.sure = '1'; del.textContent = 'Yakin hapus?';
        });
      }
      li.append(info, acts);
      list.append(li);
    };
    const auto = playing ? null : saved;
    if (auto && usable(auto)) row('Simpanan otomatis', { save: auto, at: null }, null);
    SLOT_KEYS.forEach((k, i) => row(`Slot ${i + 1}`, Store.get(k), k));
  }
  function saveSlot(key) {
    if (session.siege.phase !== 'peace') { warn('Tidak bisa menyimpan saat diserang'); return; }
    const entry = { at: new Date().toISOString(), save: session.save() };
    Store.set(key, entry);
    keep();
    Sound.play('chime', .5);
    toast(`Tersimpan di Slot ${SLOT_KEYS.indexOf(key) + 1}.`);
    paintSlots();
  }
  function loadSlot(save) {
    try { const s = Session.load(save); close(); applyChapter(s, false); use(s, true); }
    catch { warn('Simpanan ini tidak bisa dimuat'); }
  }

  // ---------------------------------------------------------------- Choosing a world
  const prior = Store.get('world') || {};
  const setup = {
    kind: WORLDS[prior.kind] ? prior.kind : 'lembah', size: WORLD_SIZES.some(([n]) => n === prior.size) ? prior.size : 128, seed: freshSeed(),
    mode: prior.mode === 'survival' ? 'survival' : 'war', lords: Array.isArray(prior.lords) && prior.lords.some(id => PICKABLE.includes(id)) ? prior.lords.filter(id => PICKABLE.includes(id)) : ['daha', 'tuban'], level: DIFFICULTY[prior.level] ? prior.level : 'sedang',
    /** Larger maps for more rivals, so every kingdom has room for its castle and lands. */
    get least() { return this.mode === 'war' ? [96, 96, 128, 128, 160][this.lords.length] : 64; },
    get world() { return { size: Math.max(this.size, this.least), kind: this.kind }; },
    get war() { return this.mode === 'war' ? { lords: LORD_IDS.filter(id => this.lords.includes(id)), difficulty: this.level } : null; },
    get stored() { return { ...this.world, mode: this.mode, lords: this.lords, level: this.level }; }
  };
  const worldCards = Object.entries(WORLDS).map(([kind, w]) => {
    const b = document.createElement('button'), c = document.createElement('canvas'), name = document.createElement('b'), text = document.createElement('span');
    c.width = c.height = 160; name.textContent = w.name; text.textContent = w.text; b.append(c, name, text); b.id = 'world-' + kind;
    b.onclick = () => { setup.kind = kind; paintSetup(); };
    $('worlds').append(b);
    return [kind, b, c];
  });
  const sizeButtons = WORLD_SIZES.map(([n, label]) => {
    const b = document.createElement('button'), name = document.createElement('b'), note = document.createElement('span');
    name.textContent = label; note.textContent = `${n}\u00d7${n} petak`; b.append(name, note); b.id = 'size-' + n;
    b.onclick = () => { setup.size = n; paintSetup(); };
    $('sizes').append(b);
    return [n, b];
  });
  const lordCards = PICKABLE.map(id => {
    const L = LORDS[id], b = document.createElement('button'), flag = document.createElement('i'), name = document.createElement('b'), who = document.createElement('small'), text = document.createElement('span');
    flag.style.background = `linear-gradient(${L.colors[0]} 50%, ${L.colors[1]} 50%)`;
    name.textContent = L.realm; who.textContent = `${L.title} ${L.name}, ${L.year}`; text.textContent = L.text;
    b.append(flag, name, who, text); b.id = 'lord-' + id;
    b.onclick = () => { const on = setup.lords.includes(id); if (on && setup.lords.length === 1) return; setup.lords = on ? setup.lords.filter(x => x !== id) : [...setup.lords, id]; paintSetup(); };
    $('lords').append(b);
    return [id, b];
  });
  const levelButtons = [['mudah', 'Mudah', 'Lambat dan miskin'], ['sedang', 'Sedang', 'Seimbang'], ['sulit', 'Sulit', 'Cepat dan kaya']].map(([id, label, note]) => {
    const b = document.createElement('button'), name = document.createElement('b'), small = document.createElement('span');
    name.textContent = label; small.textContent = note; b.append(name, small); b.id = 'level-' + id;
    b.onclick = () => { setup.level = id; paintSetup(); };
    $('levels').append(b);
    return [id, b];
  });
  function paintSetup() {
    const war = setup.mode === 'war', rivals = war ? setup.lords.length : 0, { size } = setup.world;
    $('mode-war').setAttribute('aria-pressed', war); $('mode-survival').setAttribute('aria-pressed', !war);
    $('war-setup').hidden = !war;
    setText($('setup-title'), war ? 'Perang Kerajaan' : 'Pertempuran Bebas');
    setText($('setup-go'), war ? 'Mulai berperang' : 'Mulai bertempur');
    for (const [id, b] of lordCards) b.setAttribute('aria-pressed', setup.lords.includes(id));
    for (const [id, b] of levelButtons) b.setAttribute('aria-pressed', id === setup.level);
    setText($('lords-note'), `${rivals} dipilih. Mereka hidup pada masa berbeda; di sini mereka bertemu.`);
    for (const [kind, b, c] of worldCards) {
      b.setAttribute('aria-pressed', kind === setup.kind);
      const key = `${setup.seed}:${size}:${rivals}:${setup.lords.join()}`;
      if (c.dataset.key !== key) { c.dataset.key = key; const map = generateWorld(setup.seed, size, kind, rivals); MiniMap.preview(map, c, war ? LORD_IDS.filter(id => setup.lords.includes(id)).map((id, i) => map.homes[i] && [...map.homes[i], LORDS[id].colors]).filter(Boolean) : []); }
    }
    for (const [n, b] of sizeButtons) { b.setAttribute('aria-pressed', n === size); b.disabled = n < setup.least; b.title = b.disabled ? `Terlalu sempit untuk ${rivals} kerajaan saingan` : ''; }
    setText($('seed-text'), `Peta nomor ${setup.seed}`);
    $('setup-warn').hidden = !playing;
  }
  function openSetup() { open('setup'); paintSetup(); }

  // ---------------------------------------------------------------- Home screen
  let chron = Math.floor(Date.now() / 864e5) % CHRONICLE.length;
  function paintChronicle() {
    const [year, text] = CHRONICLE[chron];
    setText($('chron-year'), year); setText($('chron-text'), text); setText($('chron-count'), `${chron + 1} dari ${CHRONICLE.length}`);
  }
  const STATS = [['games', 'Permainan'], ['wins', 'Menang'], ['best', 'Gelombang terbaik'], ['rivals', 'Kerajaan takluk']];
  function paintStats(id) {
    const s = Profile.data.stats;
    $(id).replaceChildren(...STATS.map(([k, name]) => { const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = name; dd.textContent = s[k]; d.append(dt, dd); return d; }));
  }
  function paintHome() {
    const p = Profile.data;
    setText($('h-name'), Profile.name); setText($('h-who'), Profile.name);
    setText($('h-account'), Account.online ? `Tersambung: ${Account.adapter.label || 'akun'}` : 'Progres di perangkat ini');
    $('h-avatar').innerHTML = AVATAR[p.leader];
    $('h-sound').setAttribute('aria-pressed', !Sound.muted);
    paintChronicle(); paintStats('h-stats');
    const done = p.trail.done.length, nextCh = CHAPTERS.find(ch => !p.trail.done.includes(ch.id));
    setText($('t-story-note'), !done ? 'Dari Alas Tarik 1292 sampai Sirna 1478' : nextCh ? `Babak ${CHAPTERS.indexOf(nextCh) + 1}: ${nextCh.title}, ${nextCh.year}` : 'Seluruh jejak telah ditempuh');
    $('h-trail-bar').style.width = (done / 12 * 100) + '%'; setText($('h-trail-text'), `${done}/12 babak`);
  }
  // ---------------------------------------------------------------- Settings
  let settingsTab = 'sound';
  const SETTING_TABS = ['sound', 'view', 'control', 'model', 'data'];
  const VOLUMES = ['master', 'music', 'ambience', 'effects', 'voice'];
  /** The chosen quality; until the player chooses, the level the game settled on by itself (high to begin with). */
  const quality = () => Store.get('quality') || Store.get('quality-auto') || 'high';
  function openSettings(tabName = settingsTab) { open('settings'); showSettings(tabName); }
  function showSettings(name) {
    settingsTab = name;
    for (const t of SETTING_TABS) { $('stab-' + t).setAttribute('aria-selected', t === name); $('spane-' + t).hidden = t !== name; }
    paintSettings();
  }
  function paintSettings() {
    for (const k of VOLUMES) { const v = Math.round(Sound.volume(k) * 100), el = $('vol-' + k); if (document.activeElement !== el) el.value = v; setText(el.nextElementSibling, v + '%'); }
    $('s-mute').setAttribute('aria-pressed', Sound.muted);
    const theme = chosen === true ? 'dark' : chosen === false ? 'light' : 'auto';
    for (const b of $('s-theme').children) b.setAttribute('aria-pressed', b.dataset.v === theme);
    for (const b of $('s-quality').children) b.setAttribute('aria-pressed', b.dataset.v === quality());
    for (const b of $('s-text').children) b.setAttribute('aria-pressed', +b.dataset.v === (Store.get('textSize') || 1));
    for (const b of $('s-lang').children) b.setAttribute('aria-pressed', b.dataset.v === (Lang.english ? 'en' : 'id'));
    $('s-colorblind').setAttribute('aria-pressed', Store.get('colorblind') === true);
    $('s-cycle').setAttribute('aria-pressed', !!view.cycle); $('s-routes').setAttribute('aria-pressed', view.showRoutes); $('s-mini').setAttribute('aria-pressed', showMini);
    $('s-cursor').setAttribute('aria-pressed', Controls.cursor); $('s-invert').setAttribute('aria-pressed', Controls.turnSign < 0); $('s-edge').setAttribute('aria-pressed', Controls.edge);
    paintModelTab();
    const z = Math.round(Controls.zoomSpeed * 100); if (document.activeElement !== $('s-zoom')) $('s-zoom').value = z; setText($('s-zoom').nextElementSibling, z + '%');
  }
  function setQuality(q) { Store.set('quality', q); view.setQuality(q); }
  // ---------------------------------------------------------------- Language
  // Static texts of the page are swapped in place (the Indonesian kept to switch back); texts the game writes go through say().
  const ORIGINAL = new WeakMap(), ATTRS = ['title', 'aria-label', 'placeholder'];
  function translateTree(node) {
    if (node.nodeType === 3) { swapText(node); return; }
    if (node.nodeType !== 1 || node.closest?.('script,style,svg')) return;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) swapText(n);
    for (const el of [node, ...node.querySelectorAll('[title],[aria-label],[placeholder]')]) for (const a of ATTRS) {
      if (!el.hasAttribute?.(a)) continue;
      const key = 'data-id-' + a, src = el.getAttribute(key) ?? el.getAttribute(a), out = Lang.english ? tr(src) : src;
      if (out !== src && !el.hasAttribute(key)) el.setAttribute(key, src);
      if (el.getAttribute(a) !== out) el.setAttribute(a, out);
    }
  }
  function swapText(n) {
    if (n.parentElement?.closest('script,style,#story-text')) return;
    const src = ORIGINAL.get(n) ?? n.data, t = src.trim();
    if (!t || !/[a-z]/i.test(t)) return;
    const out = Lang.english ? src.replace(t, tr(t)) : src;
    if (out !== src) ORIGINAL.set(n, src);
    if (n.data !== out) n.data = out;
  }
  function setLanguage(english) {
    Lang.english = english;
    root.lang = english ? 'en' : 'id';
    translateTree(document.body);
    paintSettings(); if (!playing) paintHome();
  }
  new MutationObserver(list => {
    if (!Lang.english) return;
    for (const m of list) { if (m.type === 'characterData') swapText(m.target); else for (const n of m.addedNodes) translateTree(n); }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });

  /** Text size for the cards and dialogs, and the colour-blind team colours. */
  function applyAccess() {
    const zoom = [1, 1.15, 1.3].includes(Store.get('textSize')) ? Store.get('textSize') : 1;
    if (zoom === 1) delete root.dataset.text; else root.dataset.text = '';
    root.style.setProperty('--text-zoom', zoom);
    setTeamColors(Store.get('colorblind') === true);
  }
  // ---------------------------------------------------------------- Models edited in Blender
  /** A small key-value store in IndexedDB, for files too big for localStorage. Fails quietly. */
  const Vault = {
    db: null,
    open() {
      return this.db ||= new Promise((ok, fail) => {
        const r = indexedDB.open('stronghold-nusantara', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('files');
        r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
      });
    },
    async run(mode, fn) { const db = await this.open(); return new Promise((ok, fail) => { const t = db.transaction('files', mode), q = fn(t.objectStore('files')); t.oncomplete = () => ok(q?.result); t.onerror = () => fail(t.error); }); },
    get(k) { return this.run('readonly', s => s.get(k)).catch(() => null); },
    put(k, v) { return this.run('readwrite', s => s.put(v, k)).catch(() => null); },
    del(k) { return this.run('readwrite', s => s.delete(k)).catch(() => null); }
  };
  let modelNote = '';
  /** Puts a .glb from Blender in use. Returns a sentence for the player; throws when the file cannot be read. */
  function applyModels(buffer, from, pictures = {}) {
    const { models, skipped, frames } = ModelLibrary.fromGLB(buffer, pictures);
    if (!models.size) throw new Error('Tidak ada objek bernama kunci model (misalnya s:house:0:0) di berkas ini.');
    ModelLibrary.use(models, from, frames);
    view.resetModels(); paintIcons();
    const unknown = [...models.keys()].filter(k => !ModelLibrary.known().has(k));
    return `${models.size} model dimuat dari ${from.name}${frames.size ? `, ${frames.size} beranimasi` : ''}.` + (unknown.length ? ` Nama tidak dikenal, diabaikan: ${unknown.slice(0, 4).join(', ')}${unknown.length > 4 ? ', ...' : ''}.` : '') + (skipped.length ? ` ${skipped.length} objek tanpa nama kunci dilewati.` : '');
  }
  /** At start: the player's own file from this browser, else the site's models/library.glb, else the built-in models. */
  async function loadModels() {
    try {
      const own = await Vault.get('models');
      if (own?.data) { modelNote = applyModels(own.data, { kind: 'local', name: own.name }, await ModelLibrary.texturesOf(own.data)); return; }
    } catch { /* a broken stored file falls through to the site's library */ }
    try {
      const r = await fetch('models/library.glb', { cache: 'no-cache' });
      if (r.ok) { const data = await r.arrayBuffer(); modelNote = applyModels(data, { kind: 'site', name: 'models/library.glb' }, await ModelLibrary.texturesOf(data)); }
    } catch { /* built-in models */ }
  }
  async function loadModelFile(file) {
    if (!/\.glb$/i.test(file.name)) { modelSay('Pilih berkas .glb (glTF Binary) hasil ekspor Blender.'); return; }
    if (file.size > 60e6) { modelSay('Berkas terlalu besar (lebih dari 60 MB).'); return; }
    try {
      const data = await file.arrayBuffer();
      modelNote = applyModels(data, { kind: 'local', name: file.name }, await ModelLibrary.texturesOf(data));
      await Vault.put('models', { name: file.name, data, at: Date.now() });
      modelSay(modelNote); toast(`Model dari ${file.name} dipakai`);
    } catch (err) { modelSay(`Berkas tidak bisa dipakai: ${err.message || err}`); }
  }
  function modelSay(text) { modelNote = text; if (dialog === 'settings') paintModelTab(); }
  function paintModelTab() {
    const src = ModelLibrary.source;
    setText($('m-source'), !src ? 'Sumber model: bawaan permainan.' : src.kind === 'local' ? `Sumber model: ${src.name}, berkas Anda sendiri yang tersimpan di peramban ini (${ModelLibrary.count} model).` : `Sumber model: ${src.name} di situs ini (${ModelLibrary.count} model).`);
    $('m-reset').hidden = src?.kind !== 'local';
    setText($('m-note'), modelNote);
  }
  /** A zip (stored, not compressed) of named Uint8Arrays. */
  function zip(files) {
    const crcTable = zip.table ||= Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = d => { let c = -1; for (let i = 0; i < d.length; i++) c = crcTable[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
    const enc = new TextEncoder(), parts = [], dir = [];
    let at = 0;
    for (const [name, data] of files) {
      const n = enc.encode(name), h = new DataView(new ArrayBuffer(30)), c = crc(data);
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint32(14, c, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, n.length, true);
      const d = new DataView(new ArrayBuffer(46));
      d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint16(8, 0x800, true); d.setUint32(16, c, true); d.setUint32(20, data.length, true); d.setUint32(24, data.length, true); d.setUint16(28, n.length, true); d.setUint32(42, at, true);
      parts.push(new Uint8Array(h.buffer), n, data); dir.push(new Uint8Array(d.buffer), n);
      at += 30 + n.length + data.length;
    }
    const size = dir.reduce((s, p) => s + p.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
    return new Blob([...parts, ...dir, new Uint8Array(end.buffer)], { type: 'application/zip' });
  }
  const MODEL_GUIDE = `STRONGHOLD: NUSANTARA - MENGEDIT MODEL DI BLENDER

1. Buka stronghold-nusantara-models.blend di Blender 5 atau lebih baru; model sudah dikelompokkan per koleksi.
   Jika berkas .blend tidak ada di paket ini, atau Blender Anda lebih lama: buat berkas baru,
   File > Import > glTF 2.0, lalu pilih library.glb. Model tersusun rapi di bawah 12 empty kelompok.
2. Setiap objek adalah satu model; nama objek adalah kuncinya, jangan diganti.
   Panduan lengkap ada di Text Editor Blender, teks PANDUAN.
3. Ubah bentuk di Edit Mode. Warna mengikuti NAMA material: nama palet (Brick, Wood, Gold, ...)
   memakai warna palet; nama baru memakai Base Color.
   Tekstur gambar (Image Texture ke Base Color, dengan UV) juga dibaca: warnanya diambil di
   setiap titik sudut, jadi detail di antara titik hilang. Tambah potongan (Subdivide) untuk detail.
   Animasi (keyframe posisi, rotasi, skala pada objek model atau anaknya) dibakar menjadi
   8 pose yang diputar berulang di dalam game.
4. File > Export > glTF 2.0, Format glTF Binary (.glb), pengaturan bawaan. Simpan sebagai library.glb.
5. Di permainan: Pengaturan > Model 3D > Muat .glb dari Blender, atau seret berkasnya ke halaman.
   Untuk dipasang permanen di situs: taruh di public/models/library.glb pada repo.

library.glb di paket ini berisi model yang sedang dipakai saat paket diunduh.
`;
  let downloadsCap = null;
  window.claude?.use?.('downloads').then(d => { downloadsCap = d; }).catch(() => {});
  /** Saves a file through the artifact viewer when there is one, else through a plain link. */
  async function offerFile(filename, blob) {
    if (downloadsCap) { await downloadsCap.save({ filename, data: blob }); return; }
    if (window.claude) throw { code: 'unavailable' };
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob); link.download = filename;
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 4000);
  }
  async function downloadModelKit() {
    modelSay('Menyiapkan paket...');
    const files = [];
    try { const r = await fetch('models/stronghold-nusantara-models.blend'); if (r.ok) files.push(['stronghold-nusantara-models.blend', new Uint8Array(await r.arrayBuffer())]); } catch { /* the .glb is enough to start */ }
    files.push(['library.glb', new Uint8Array(ModelLibrary.exportCurrent())], ['PANDUAN.txt', new TextEncoder().encode(MODEL_GUIDE)]);
    try {
      await offerFile('stronghold-nusantara-blender.zip', zip(files));
      modelSay(`Paket disimpan: ${files.map(f => f[0]).join(', ')}.`);
    } catch (err) { modelSay(err?.code === 'declined' ? 'Unduhan dibatalkan.' : 'Berkas tidak bisa disimpan di tampilan ini. Buka permainan di peramban, lalu coba lagi.'); }
  }

  // ---------------------------------------------------------------- Profile
  function openProfile() { open('profile'); paintProfile(); }
  function paintProfile() {
    const p = Profile.data;
    if (document.activeElement !== $('pf-name')) $('pf-name').value = p.name;
    $('pf-avatar').innerHTML = AVATAR[p.leader];
    for (const b of $('pf-leader').children) b.setAttribute('aria-pressed', b.dataset.v === p.leader);
    paintStats('pf-stats');
    setText($('pf-account'), Account.online ? `Masuk sebagai ${Account.user.name || Account.user.id} melalui ${Account.adapter.label || 'layanan akun'}. Progres disalin ke akun setiap kali berubah.` : Account.adapter ? `Anda bermain sebagai tamu. Masuk melalui ${Account.adapter.label || 'layanan akun'} untuk menyimpan progres di akun.` : 'Anda bermain sebagai tamu; progres tersimpan di peramban ini. Masuk dengan akun akan tersedia setelah layanan akun permainan tersambung. Sementara itu, pindahkan progres lewat Ekspor di Pengaturan.');
    $('pf-signin').hidden = Account.online; $('pf-signout').hidden = !Account.online;
  }

  // ---------------------------------------------------------------- The story: trail, wayang screen, chapters
  /** A drawn map plays like a chapter, with the goal its maker chose. */
  const customChapter = s => s?.custom && { custom: true, id: 'custom', title: s.custom.name, year: 'peta buatan', leader: s.leader, mode: s.custom.mode, wait: s.custom.wait, goals: [s.custom.mode === 'peace' ? ['pop', s.custom.goal] : ['waves', s.custom.goal]], brief: 'Peta buatan sendiri, dari Penyunting Peta.', after: 'Tujuan peta ini tercapai.', names: {}, scene: [] };
  const chapterOf = s => customChapter(s) || CHAPTERS.find(ch => ch.id === s?.story) || null;
  const unlocked = i => i === 0 || Profile.data.trail.done.includes(CHAPTERS[i - 1].id);
  /** Puts a chapter's rules on a session: no attacks in peaceful chapters, the enemy's colours on its waves. */
  function applyChapter(s, fresh) {
    const ch = chapterOf(s);
    if (!ch) return;
    s.peaceful = ch.mode === 'peace';
    s.siege.skin = ch.skin || null;
    if (fresh && ch.wait) s.siege.wait = ch.wait * DAY;
    if (fresh && ch.from) s.siege.wave = ch.from;
    if (ch.every) s.siege.on('cleared', () => { s.siege.wait = ch.every * DAY; });
  }
  function startChapter(ch) {
    const war = ch.mode === 'war' ? { lords: ch.lords, difficulty: ch.level || 'sedang', pace: ch.pace } : null;
    const next = made(ch.world.seed, ch.world, ch.stock, war, { ...ch.leader });
    next.story = ch.id;
    applyChapter(next, true);
    // Troops given at the start stand in front of the keraton.
    const k = next.castle.keraton;
    (ch.troops || []).forEach((kind, i) => next.army.add(kind, k.cx + (i % 4) - 1.5, k.cy + 3.5 + (i >> 2)));
    use(next, true);
    Profile.count('games');
    goalsKey = '';
    toast(`${ch.title}, ${ch.year}. Tujuan: ${chapterProgress(ch, next).list.map(g => g.label.toLowerCase()).join(', ')}.`, 6500);
  }
  let goalsKey = '', goalsClock = 0;
  /** What each wayang figure is called in a chapter. */
  function figureNames(ch) {
    return { ...{ dalang: 'Ki Dalang', wijaya: 'Raden Wijaya', raja: `${ch.leader.title} ${ch.leader.name}`, ratu: `${ch.leader.title} ${ch.leader.name}`, patih: 'Gajah Mada', musuh: ch.mode === 'war' ? LORDS[ch.lords[0]].title + ' ' + LORDS[ch.lords[0]].name : ch.skin ? SKINS[ch.skin].name[0].toUpperCase() + SKINS[ch.skin].name.slice(1) : 'Musuh', tartar: 'Panglima Yuan', rakyat: 'Rakyat', pendeta: 'Mpu Prapanca' }, ...ch.names };
  }

  // ---------------------------------------------------------------- Tutorial
  /** The tab whose panel holds a building. */
  const tabOf = kind => Object.keys(CATEGORIES).find(t => CATEGORIES[t].includes(kind));
  const countOf = kind => session.castle.structures.filter(s => s.kind === kind).length;
  /** Points at a building: its tab first, then its button; nothing once it is in hand. */
  const pointAt = kind => (tool === kind ? null : tab !== tabOf(kind) ? '#tab-' + tabOf(kind) : '#tool-' + kind);
  const build = (voice, kind, n = 1) => ({ voice, target: () => pointAt(kind), done: () => countOf(kind) >= n, need: () => `${Math.min(countOf(kind), n)} dari ${n}` });
  /** Each step: a line (VOICE id), what to point at, and when it is done (or a Lanjut button). */
  const TUTORIAL = [
    { voice: 'tutor-halo', manual: true },
    { voice: 'tutor-kamera', enter: t => { t.from = { f: [...view.focusTo], yaw: view.yawTo, size: view.sizeTo }; }, done: t => Math.hypot(view.focusTo[0] - t.from.f[0], view.focusTo[1] - t.from.f[1]) > 3 || Math.abs(view.yawTo - t.from.yaw) > 15 || Math.abs(view.sizeTo / t.from.size - 1) > .15 },
    { voice: 'tutor-industri', target: () => '#tab-industry', done: () => tab === 'industry' || countOf('logger') > 0 },
    build('tutor-penebang', 'logger'),
    build('tutor-tani', 'farm'),
    build('tutor-rumah', 'house'),
    build('tutor-lumbung', 'store'),
    build('tutor-tembok', 'wall', 6),
    build('tutor-gapura', 'gate'),
    build('tutor-menara', 'tower'),
    build('tutor-barak', 'barracks'),
    { voice: 'tutor-latih', target: () => (tab !== 'army' ? '#tab-army' : '#train-tombak'), done: () => session.army.soldiers.length + session.army.recruits.length >= 2, need: () => `${Math.min(2, session.army.soldiers.length + session.army.recruits.length)} dari 2` },
    { voice: 'tutor-serbu', enter: () => { session.siege.wait = Math.min(session.siege.wait, 45); }, target: () => '#attack', done: () => session.siege.phase !== 'peace' },
    { voice: 'tutor-bertahan', done: () => session.siege.phase === 'peace' && session.siege.wave >= 1 },
    { voice: 'tutor-selesai', manual: true, last: true }
  ];
  let tutorial = null;
  function startTutorial() {
    const next = made(77, { kind: 'lembah', size: 64, seed: 77 }, { wood: 400, brick: 320, gold: 320 }, null);
    next.tutorial = true;
    next.siege.wait = 1e9;   // no attack until the lesson calls for one
    next.siege.on('started', () => { if (next.tutorial) next.siege.queue.length = Math.min(next.siege.queue.length, 3); });   // and then a small one
    Object.assign(next.village.goods, { tombak: 6, busur: 4 });
    for (let i = 0; i < 10; i++) next.village.arrive();
    close();
    use(next, true);
    tutorial = { i: -1 };
    $('coach').hidden = false;
    tutorialNext();
  }
  /** Moves to the next step (or stays when a step with a button is not confirmed). */
  function tutorialNext(confirmed = false) {
    const step = TUTORIAL[tutorial.i];
    if (step?.last) { endTutorial(); return; }
    if (step?.manual && !confirmed) return;
    tutorial.i++;
    const now = TUTORIAL[tutorial.i], line = VOICE[now.voice];
    now.enter?.(tutorial);
    setText($('coach-text'), line.say);
    setText($('coach-step'), `${tutorial.i + 1} / ${TUTORIAL.length}`);
    $('coach-next').hidden = !now.manual;
    setText($('coach-next'), now.last ? 'Lanjut bermain' : 'Lanjut');
    $('coach-menu').hidden = !now.last;
    $('coach-skip').hidden = !!now.last;
    $('coach-need').hidden = true;
    $('coach').classList.remove('show'); void $('coach').offsetWidth; $('coach').classList.add('show');
    Sound.hush();
    Sound.voice(now.voice, 0);
    if (now.last) { Store.set('tutored', true); Sound.play('chime', .8); }
    else if (tutorial.i) Sound.play('place', .4);
  }
  /** Closes the lesson. keep: the map stays as an ordinary game (Lanjut bermain, Lewati); not when leaving for the menu. */
  function endTutorial(keepPlaying = true) {
    tutorial = null;
    $('coach').hidden = $('coach-ring').hidden = true;
    Sound.hush();
    // What was built stays: the lesson becomes an ordinary game, saved like any other.
    if (keepPlaying && playing && session.tutorial) { session.tutorial = false; session.siege.wait = Math.min(session.siege.wait, 15 * DAY); keep(); }
  }
  /** Every frame of the tutorial: checks the step and keeps the ring on what to press. */
  function coach() {
    if (!tutorial) return;
    if (!playing || !session.tutorial) { endTutorial(); return; }
    const step = TUTORIAL[tutorial.i];
    // A lesson cannot be lost: the keraton and the ruler hold on at a third of their strength.
    const k = session.castle.keraton, ruler = session.army.soldiers.find(s => s.def.ruler);
    if (k.hp < k.def.hp / 3) k.hp = k.def.hp / 3;
    if (ruler && ruler.hp < ruler.def.hp / 3) ruler.hp = ruler.def.hp / 3;
    if (!step.manual && step.done?.(tutorial)) { tutorialNext(); return; }
    const need = step.need?.();
    $('coach-need').hidden = !need;
    if (need) setText($('coach-need'), need);
    const target = step.target?.(), el = target && document.querySelector(target), ring = $('coach-ring');
    const r = el?.getBoundingClientRect();
    if (!r || !r.width || dialog) { ring.hidden = true; return; }
    ring.hidden = false;
    Object.assign(ring.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
  }

  // ---------------------------------------------------------------- Map editor
  /** Brushes: the terrain each paints (forest and clear change only the trees). */
  const BRUSHES = { grass: [GRASS, 'Rumput'], dry: [DRY, 'Tanah kering'], sand: [SAND, 'Pasir'], marsh: [MARSH, 'Rawa'], ford: [FORD, 'Air dangkal'], river: [RIVER, 'Sungai'], sea: [SEA, 'Laut'], rock: [ROCK, 'Batu'], ore: [ORE, 'Bijih'], peak: [PEAK, 'Bukit'], forest: [null, 'Hutan'], clear: [null, 'Tebang'] };
  let editing = null;
  /** The map being drawn, kept in this browser so it survives a test game or a reload. */
  const draft = () => { const d = Store.get('editor-draft'); return d && unpackMap(d.map) ? d : null; };
  const builtOf = s => s.castle.structures.filter(t => t !== s.castle.keraton).map(t => [SAVED_KINDS.indexOf(t.kind), t.x, t.y, +t.rot]);
  function placeBuilt(s, built = []) {
    const { castle } = s, free = castle.unlimited;
    castle.unlimited = true;
    for (const [k, x, y, rot] of Array.isArray(built) ? built.slice(0, 4000) : []) { const kind = SAVED_KINDS[k]; if (kind && DEFS[kind]) { const plan = castle.planSingle(kind, x | 0, y | 0, !!rot); if (plan.count) castle.commit(plan); } }
    castle.unlimited = free; castle.history = [];
  }
  function saveDraft() { if (editing && session.editor) Store.set('editor-draft', { map: packMap(session.map), rules: editing.rules, built: builtOf(session) }); }
  /** Opens the editor on a map (the last draft, or a blank one). */
  function openEditor(data = draft()) {
    const map = (data && unpackMap(data.map)) || blankWorld(96);
    const next = new Session(freshSeed(), map, cost(), null, LEADERS[Profile.data.leader]);
    next.editor = true; next.peaceful = true; next.siege.wait = 1e9;
    placeBuilt(next, data?.built);
    next.castle.unlimited = true;
    editing = { brush: null, size: 3, rules: customRules(data?.rules), stroke: null };
    close(); use(next, true);
    $('editor').hidden = false;
    paintEditor();
  }
  function closeEditor() { saveDraft(); editing = null; $('editor').hidden = true; }
  function paintEditor() {
    if (!editing) return;
    for (const b of $('ed-brushes').children) b.setAttribute('aria-pressed', b.dataset.t === editing.brush);
    for (const b of $('ed-size').children) b.setAttribute('aria-pressed', +b.dataset.v === editing.size);
    for (const b of $('ed-mode').children) b.setAttribute('aria-pressed', b.dataset.v === editing.rules.mode);
    const r = editing.rules;
    if (document.activeElement !== $('ed-name')) $('ed-name').value = r.name;
    for (const [id, v] of [['ed-wait', r.wait], ['ed-goal', r.goal], ['ed-wood', r.stock.wood], ['ed-brick', r.stock.brick], ['ed-gold', r.stock.gold]]) if (document.activeElement !== $(id)) $(id).value = v;
    setText($('ed-goal-label'), r.mode === 'peace' ? 'Menang saat warga mencapai' : 'Menang setelah gelombang ke-');
    $('ed-wait-row').hidden = r.mode === 'peace';
    const sides = session.map.sides.length;
    setText($('ed-note'), r.mode === 'waves' && !sides ? 'Musuh tidak punya jalan darat ke keraton. Buka satu tepi peta.' : editing.brush ? `Kuas ${BRUSHES[editing.brush][1].toLowerCase()}: klik dan seret di peta. Klik kuas lagi untuk berhenti.` : 'Pilih kuas untuk menggambar medan. Bangunan awal dipasang gratis dari panel bawah.');
  }
  function readRules() {
    const v = id => +$(id).value;
    editing.rules = customRules({ ...editing.rules, name: $('ed-name').value, wait: v('ed-wait'), goal: v('ed-goal'), stock: { wood: v('ed-wood'), brick: v('ed-brick'), gold: v('ed-gold') } });
  }
  /** Paints the brush around a cell; the keraton's ground and built cells stay as they are. */
  function paintCells(cell) {
    if (!cell || !editing?.brush) return;
    const map = session.map, n = map.size, k = session.castle.keraton, [t] = BRUSHES[editing.brush], r = editing.size >> 1;
    for (let y = cell[1] - r; y <= cell[1] + r; y++) for (let x = cell[0] - r; x <= cell[0] + r; x++) {
      const i = y * n + x;
      if (!map.inside(x, y) || map.structure(x, y) || editing.stroke.has(i)) continue;
      if (x >= k.x - 3 && x < k.x + 8 && y >= k.y - 3 && y < k.y + 8) continue;
      editing.stroke.add(i);
      if (editing.brush === 'forest') { if (map.buildable(x, y)) map.trees[i] = FLORA.forest; continue; }
      if (editing.brush === 'clear') { map.trees[i] = 0; continue; }
      // A hill grows a little with each stroke over it.
      map.elev[i] = t === PEAK ? (map.terrain[i] === PEAK ? Math.min(5, map.elev[i] + .6) : 1.4) : 0;
      map.terrain[i] = t;
      if (!map.buildable(x, y)) map.trees[i] = 0;
    }
    view.terrainDirty = view.sceneryDirty = true;
  }
  function endStroke() {
    if (!editing?.stroke) return;
    editing.stroke = null;
    session.map.sides = findSides(session.map);
    session.navy.field = null;
    session.castle.emit('layout');
    saveDraft(); paintEditor();
  }
  /** Plays the drawn map, as a fresh game. */
  function playDraft() {
    if (editing) closeEditor();
    const d = draft();
    if (!d) { openEditor(); return; }
    const rules = customRules(d.rules), next = new Session(freshSeed(), unpackMap(d.map), { ...rules.stock }, null, LEADERS[Profile.data.leader]);
    placeBuilt(next, d.built);
    next.custom = rules; next.story = 'custom';
    applyChapter(next, true);
    close(); use(next, true);
    toast(`${rules.name}. Tujuan: ${rules.mode === 'peace' ? `${rules.goal} warga` : `tahan ${rules.goal} gelombang`}.`, 5000);
  }
  async function saveMapFile() {
    readRules(); saveDraft();
    const d = draft(), name = (editing.rules.name || 'peta').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'peta';
    const blob = new Blob([JSON.stringify({ game: 'stronghold-nusantara', type: 'map', v: 1, ...d })], { type: 'application/json' });
    try { await offerFile(`${name}.json`, blob); toast('Berkas peta disimpan.'); } catch { warn('Berkas tidak bisa disimpan di sini.'); }
  }
  async function openMapFile(file) {
    try {
      const d = JSON.parse(await file.text());
      if (d?.game !== 'stronghold-nusantara' || d.type !== 'map' || !unpackMap(d.map)) throw 0;
      Store.set('editor-draft', { map: d.map, rules: customRules(d.rules), built: d.built || [] });
      openEditor();
      toast(`Peta ${customRules(d.rules).name} dibuka.`);
    } catch { warn('Berkas ini bukan peta Stronghold: Nusantara.'); }
  }

  // ---------------------------------------------------------------- Chapter events
  /** Whether an event's moment has come. */
  function eventDue(when, s) {
    if (!when) return false;
    if (when.day !== undefined) return s.village.day >= when.day;
    if (when.wave !== undefined) return s.siege.wave >= when.wave && s.siege.phase === 'peace';
    if (when.march !== undefined) return s.rivals.reduce((n, r) => n + r.attacks, 0) >= when.march;
    if (when.pop !== undefined) return s.village.population >= when.pop;
    if (when.army !== undefined) return s.army.soldiers.length >= when.army;
    return false;
  }
  /** What an event brings: goods, people, troops, a change of mood, or an earlier attack. */
  function applyEvent(effect, s) {
    const { castle, village, army, siege } = s, k = castle.keraton;
    for (const key of ['gold', 'wood', 'brick']) if (effect[key]) castle.stock[key] = Math.max(0, (castle.stock[key] || 0) + effect[key]);
    if (effect.food) village.rice += effect.food;
    for (let i = 0; i < (effect.people || 0); i++) village.arrive();
    (effect.troops || []).forEach((kind, i) => army.add(kind, k.cx + (i % 4) - 1.5, k.cy + 3.5 + (i >> 2)));
    if (effect.mood) village.mood = clamp(village.mood + effect.mood, 0, 100);
    if (effect.hurry) {
      if (s.war) for (const r of s.rivals) { if (!r.fallen) r.next = Math.min(r.next, r.clock + DAY); }
      else if (siege.phase === 'peace') siege.wait = Math.min(siege.wait, DAY);
    }
  }
  let eventsClock = 0, eventTimer = 0;
  /** Fires the chapter's events whose moment has come, each once (kept in the save). */
  function chapterEvents() {
    const ch = playing && chapterOf(session);
    if (!ch?.events || session.siege.phase === 'defeat' || performance.now() < eventsClock) return;
    eventsClock = performance.now() + 500;
    const fired = session.events || (session.events = []);
    ch.events.forEach((e, i) => {
      if (fired.includes(i) || !eventDue(e.when, session)) return;
      fired.push(i);
      applyEvent(e.do || {}, session);
      showEvent(figureNames(ch)[e.who] || 'Ki Dalang', e.say, `babak-${ch.id}-${i + 1}`);
      keep();
    });
  }
  /** A line from a figure of the story, with its recording when there is one. */
  function showEvent(who, text, voice) {
    setText($('event-who'), who); setText($('event-text'), text);
    $('event').hidden = false;
    $('event').classList.remove('show'); void $('event').offsetWidth; $('event').classList.add('show');
    if (!Sound.voice(voice, 0)) Sound.play('gong', .35);
    clearTimeout(eventTimer);
    eventTimer = setTimeout(hideEvent, Math.max(7000, text.length * 75));
  }
  function hideEvent() { clearTimeout(eventTimer); $('event').hidden = true; Sound.hush(); }

  function paintGoals() {
    const ch = playing && chapterOf(session);
    $('goals').hidden = !ch;
    root.classList.toggle('story-on', !!ch);
    if (!ch) { $('rivals').style.top = ''; return; }
    if (performance.now() < goalsClock) return;
    goalsClock = performance.now() + 400;
    const p = chapterProgress(ch, session), key = p.list.map(g => g.have + '/' + g.need).join();
    if (key !== goalsKey) {
      goalsKey = key;
      setText($('goals-title'), `${ch.title}, ${ch.year}`);
      fillGoals($('goals-list'), p.list);
      if (!$('goals-sheet').hidden) fillGoals($('goals-sheet-list'), p.list);
    }
    // The rival plaques move down below the goals on wide screens.
    const g = $('goals');
    $('rivals').style.top = g.offsetParent ? (g.offsetTop + g.offsetHeight + 6) + 'px' : '';
    if (p.done) chapterCheck();
  }
  function fillGoals(list, goals) {
    list.replaceChildren(...goals.map(g => { const li = document.createElement('li'), t = document.createElement('i'), n = document.createElement('span'); li.className = g.done ? 'done' : ''; t.textContent = g.label; t.style.fontStyle = 'normal'; n.textContent = g.need === 1 && g.have <= 1 ? (g.done ? 'ya' : 'belum') : `${Math.min(g.have, g.need)}/${g.need}`; li.append(t, n); return li; }));
  }
  /** Ends the chapter once every goal is met (war chapters also end when the last keraton falls). */
  function chapterCheck(force) {
    const ch = chapterOf(session);
    if (!ch || session.storyWon || dialog || session.siege.phase === 'defeat') return;
    if (!force && !chapterProgress(ch, session).done) return;
    session.storyWon = true;
    if (!ch.custom) Profile.finish(ch.id);
    Sound.play('chime', 1); Sound.sting('menang');
    const last = ch === CHAPTERS[CHAPTERS.length - 1];
    setText($('victory-title'), last ? 'Akhir Jejak Wilwatikta' : `Babak selesai: ${ch.title}`);
    setText($('victory-text'), ch.after + (last ? '' : ` Babak berikutnya terbuka di Jejak Wilwatikta: ${CHAPTERS[CHAPTERS.indexOf(ch) + 1].title}.`));
    setText($('victory-stay'), 'Tetap di sini'); setText($('victory-new'), last ? 'Kembali ke menu' : 'Lanjut ke Jejak');
    if (ch.custom) { setText($('victory-title'), `Peta selesai: ${ch.title}`); setText($('victory-text'), ch.after); setText($('victory-new'), 'Kembali ke penyunting'); }
    keep(); open('victory');
  }
  function openGoalsSheet() {
    const ch = chapterOf(session);
    if (!ch) return;
    setText($('goals-sheet-title'), `${ch.title}, ${ch.year}`); setText($('goals-sheet-brief'), ch.brief);
    fillGoals($('goals-sheet-list'), chapterProgress(ch, session).list);
    open('goals-sheet');
  }

  // The trail map: built once, painted whenever it opens.
  let picked = 0, trailBuilt = false;
  function openTrail() {
    if (!trailBuilt) {
      trailBuilt = true;
      $('trail-map').innerHTML = TrailArt.board();
      $('trail-pins').replaceChildren(...CHAPTERS.map((ch, i) => {
        // A flag on a pole stands up from the tilted board; only its cloth takes clicks, so close flags stay reachable.
        const pin = document.createElement('div'), stand = document.createElement('div'), b = document.createElement('button');
        pin.className = 'pin'; pin.style.left = ch.at[0] / 10 + '%'; pin.style.top = ch.at[1] / 5 + '%';
        stand.className = 'stand'; stand.innerHTML = '<span class="pole"></span><span class="base"></span><span class="year"></span>';
        stand.querySelector('.year').textContent = ch.year;
        b.className = 'cloth'; b.textContent = i + 1;
        b.onclick = () => { Sound.unlock(); Sound.play('place', .35); picked = i; paintTrail(); };
        stand.append(b); pin.append(stand);
        return pin;
      }));
    }
    // The first chapter not yet finished is chosen when the trail opens.
    const done = Profile.data.trail.done;
    picked = Math.max(0, CHAPTERS.findIndex(ch => !done.includes(ch.id)));
    if (picked < 0 || !unlocked(picked)) picked = 0;
    if (done.length === CHAPTERS.length) picked = CHAPTERS.length - 1;
    open('trail');
    paintTrail();
  }
  function paintTrail() {
    const done = Profile.data.trail.done;
    // The table leans toward the chosen chapter, as if the player bent over the sand map.
    const at = CHAPTERS[picked]?.at;
    if (at) { const board = $('trail-board').style; board.setProperty('--pan-x', `${(500 - at[0]) / 1000 * 22}%`); board.setProperty('--pan-y', `${(250 - at[1]) / 500 * 14}%`); board.setProperty('--pan-zoom', 1.08); }
    [...$('trail-pins').children].forEach((pin, i) => {
      const ch = CHAPTERS[i], b = pin.querySelector('button'), state = done.includes(ch.id) ? 'done' : unlocked(i) ? 'open' : 'locked';
      pin.className = `pin ${state}${i === picked ? ' picked' : ''}`;
      b.setAttribute('aria-label', `${i + 1}. ${ch.title}, ${ch.year}${state === 'done' ? ', selesai' : state === 'locked' ? ', terkunci' : ''}`);
      b.setAttribute('aria-pressed', i === picked);
    });
    const ch = CHAPTERS[picked], open_ = unlocked(picked);
    setText($('trail-count'), `${done.length} dari ${CHAPTERS.length} babak selesai`);
    $('trail-board').style.setProperty('--fx', (ch.at[0] / 1000).toFixed(3));
    setText($('tc-year'), `Babak ${picked + 1} \u00b7 ${ch.year}`); setText($('tc-title'), ch.title); setText($('tc-place'), ch.place);
    setText($('tc-brief'), open_ ? ch.brief : 'Selesaikan babak sebelumnya untuk membuka babak ini.');
    $('tc-goals').replaceChildren(...ch.goals.map(([kind, n, k]) => { const li = document.createElement('li'), t = document.createElement('i'); t.style.fontStyle = 'normal'; t.textContent = goalText(kind, n, k); li.append(t); if (done.includes(ch.id)) li.className = 'done'; return li; }));
    const mode = ch.mode === 'war' ? `Perang melawan ${ch.lords.map(id => LORDS[id].realm).join(' dan ')}` : ch.mode === 'waves' ? `Bertahan dari ${ch.skin ? SKINS[ch.skin].name : 'gelombang penyerbu'}` : 'Membangun, tanpa serangan';
    setText($('tc-leader'), `${mode}. Dipimpin ${ch.leader.title} ${ch.leader.name}. Medan ${WORLDS[ch.world.kind].name.toLowerCase()} ${ch.world.size}\u00d7${ch.world.size}.`);
    $('tc-play').disabled = !open_;
    setText($('tc-play'), done.includes(ch.id) ? 'Mainkan lagi' : 'Mulai babak');
  }
  function goalText(kind, n, k) {
    return { pop: `${n} warga`, gold: `${n} kepeng di kas`, food: `${n} pangan di lumbung`, build: `${n} ${DEFS[k]?.name.toLowerCase()}`, closed: 'Keraton dikelilingi tembok', army: `${n} prajurit terlatih`, mood: `Popularitas ${n}`, waves: `Tahan ${n} gelombang`, subdue: 'Tundukkan semua kerajaan lawan', day: `Bertahan ${n} hari`, goods: `${n} ${k} di gudang`, foods: `${n} jenis pangan` }[kind];
  }

  // The wayang screen: line by line, typed out, then the chapter starts.
  const story = { ch: null, i: 0, shown: 0, timer: 0, full: '' };
  function playStory(ch) {
    story.ch = ch; story.i = -1;
    $('kayon').innerHTML ||= Wayang.gunungan();
    $('fig-L').className = $('fig-R').className = 'fig'; $('fig-R').classList.add('right');
    $('fig-L').dataset.kind = $('fig-R').dataset.kind = '';
    setText($('story-year'), `${ch.year}`); setText($('story-name'), ch.title);
    open('story');
    Sound.play('gong', .8);
    nextLine();
    $('story-next').focus({ preventScroll: true });
  }
  function nextLine() {
    const ch = story.ch;
    if (story.shown < story.full.length) { story.shown = story.full.length; setText($('story-text'), story.full); return; }
    story.i++;
    if (story.i >= ch.scene.length) { endStory(); return; }
    const [who, text] = ch.scene[story.i], [kind, side] = who.split(':');
    const NAMES = figureNames(ch);
    $('story').classList.toggle('dalang', kind === 'dalang');
    for (const s of ['L', 'R']) {
      const el = $('fig-' + s), mine = side === s && kind !== 'dalang';
      if (mine && el.dataset.kind !== kind) { el.dataset.kind = kind; el.innerHTML = Wayang.figure(kind); }
      if (mine) el.classList.add('on');
      el.classList.toggle('talk', mine);
    }
    if (kind === 'dalang') for (const s of ['L', 'R']) $('fig-' + s).classList.remove('talk');
    setText($('story-who'), NAMES[kind] || kind);
    story.full = say(text); story.shown = 0; $('story-text').textContent = '';
    setText($('story-next'), story.i === ch.scene.length - 1 ? 'Mulai babak' : 'Lanjut');
  }
  function typeStory(dt) {
    if (dialog !== 'story' || story.shown >= story.full.length) return;
    story.shown = Math.min(story.full.length, story.shown + dt * (calm ? 1e4 : 42));
    $('story-text').textContent = story.full.slice(0, Math.floor(story.shown));
  }
  function endStory() { const ch = story.ch; story.full = ''; close(); startChapter(ch); }

  // ---------------------------------------------------------------- Dialogs and messages
  function open(id) { close(); $('options').hidden = true; dialog = id; $(id).hidden = false; root.classList.add('dialog'); $(id).querySelector('button')?.focus({ preventScroll: true }); }
  function openOptions() {
    open('options');
    for (const id of ['o-free', 'o-map', 'o-quit', 'o-routes', 'o-slots']) $(id).hidden = !playing;
    if (playing && session.tutorial) $('o-slots').hidden = true;
    setText($('options-title'), playing ? 'Menu permainan' : 'Pengaturan'); setText($('o-close'), playing ? 'Lanjutkan permainan' : 'Kembali');
  }
  function close() { if (dialog) $(dialog).hidden = true; dialog = null; root.classList.remove('dialog'); if (!playing) paintHome(); }
  function toast(text, time = 3400, warn = false) {
    const el = $('toast');
    lastToast = performance.now();
    el.textContent = say(text); el.classList.toggle('warn', warn); el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), time);
  }
  const warn = text => toast(text, 2600, true);
  const quiet = () => performance.now() - lastToast > 6000;

  // ---------------------------------------------------------------- Commands
  function select(next) { tool = tool === next ? null : next; drag = null; peek = null; $('report').hidden = $('manage').hidden = $('market').hidden = true; }
  function showTab(next) { if (tab === next) return; tab = next; if (tool && tool !== 'demolish') tool = null; drag = null; }
  const menuOf = () => CATEGORIES[tab];
  const TABS = Object.keys(CATEGORIES);
  function cancel() { if (drag) drag = null; else if (tool) tool = null; else view.selected.clear(); }
  function undo() {
    if (session.siege.phase !== 'peace') warn('Tidak bisa dibatalkan saat diserang');
    else if (!session.castle.history.length) warn('Tidak ada yang bisa dibatalkan');
    else if (!session.castle.undo()) warn('Bahan tidak cukup untuk membatalkan pembongkaran');
    else Sound.play('remove');
  }
  function attack() { if (session.siege.phase === 'peace' && !session.war) { paused = false; tool = null; drag = null; session.summon(); } }
  function repair() {
    if (!session.castle.hurt) toast('Tidak ada yang rusak');
    else if (session.castle.repairAll()) { Sound.play('place'); keep(); }
    else warn('Bahan tidak cukup untuk memperbaiki semuanya');
  }
  const commands = {
    routes() { view.showRoutes = !view.showRoutes; Store.set('routes', view.showRoutes); },
    free() { session.castle.unlimited = !session.castle.unlimited; keep(); },
    night() { chosen = !isNight(); Store.set('night', chosen); applyLight(); },
    sound() { Sound.setMuted(!Sound.muted); Store.set('muted', Sound.muted); },
    map() { openSetup(); },
    menu() { if (dialog === 'options') close(); else openOptions(); },
    help() { open('help'); },
    cycle() { view.cycle = !view.cycle; Store.set('cycle', view.cycle); view.lightKey = null; toast(view.cycle ? 'Siang dan malam bergulir' : 'Waktu berhenti'); },
    turn() { view.yawTo = Math.round((view.yawTo + 90) / 90 - .5) * 90 + 45; },
    turnBack() { view.yawTo = Math.round((view.yawTo - 90) / 90 - .5) * 90 + 45; },
    pause() { if (session.siege.phase !== 'defeat') paused = !paused; },
    speed() { speed = speed === 4 ? 1 : speed * 2; },
    tab() { showTab(TABS[(TABS.indexOf(tab) + 1) % TABS.length]); },
    manage() { $('manage').hidden = !$('manage').hidden; $('market').hidden = true; },
    mini() { showMini = !showMini; Store.set('mini', showMini); },
    alarm() {
      const { village } = session;
      village.sound(!village.alarm); Sound.play('knock', .8);
      toast(village.alarm ? 'Kentongan dipukul. Warga berlindung di keraton, penjaga menara tetap bertugas.' : 'Keadaan aman. Warga kembali bekerja.');
    },
    undo, attack, repair
  };

  // ---------------------------------------------------------------- Commanding soldiers
  const box = $('box'), chosen2 = () => [...view.selected];
  function pickUnits(list) { view.selected = new Set(list); if (list.length) { if (tab !== 'army') showTab('army'); tool = null; Sound.play('place', .25); } }
  /** The unit drawn closest to a point of the canvas, or null. Works on soldiers, attackers and villagers alike. */
  function unitAt(list, x, y, reach = pointer.touch ? 30 : 18) {
    let best = null, limit = reach;
    for (const u of list) { if (u.hidden || u.act === 'home' || u.act === 'guard') continue; const [sx, sy] = view.toScreen(u.x, .5 + (view.heights.get(u) ?? 0), u.y), d = Math.hypot(sx - x, sy - y); if (d < limit) { limit = d; best = u; } }
    return best;
  }
  /** One click does what the thing under it suggests: attack, select, or go there. */
  function command(x, y) {
    const { army, siege } = session, list = chosen2(), foe = list.length ? unitAt(siege.attackers, x, y) : null;
    if (foe) { army.attack(list, foe); view.ping(foe.x, foe.y, [1, .3, .2], view.heights.get(foe) ?? 0); Sound.play('clash', .3); return true; }
    const mate = unitAt(army.soldiers, x, y);
    if (mate) { pickUnits(list.length === 1 && list[0] === mate ? army.soldiers.filter(s => s.kind === mate.kind) : [mate]); return true; }
    const hit = view.buildingAt(x, y), rival = hit && session.rivals.find(r => r.castle === hit.s.owner);
    if (rival && list.length) {
      army.assault(list, hit.s);
      view.ping(hit.s.cx, hit.s.cy, [1, .3, .2], hit.s.def.tall * .5); Sound.play('clash', .4);
      toast(`${list.length} prajurit menyerbu ${hit.s.def.name.toLowerCase()} ${rival.lord.realm}.` + (!list.some(s => s.def.siege) && (hit.s.def.joins || hit.s.kind === 'keraton') ? ' Pendobrak menjebol jauh lebih cepat.' : ''));
      return true;
    }
    const up = hit?.s.def.top && hit.s.kind !== 'gate' && hit.s.owner === session.castle, cell = up ? hit.cell : cellAt(x, y);
    if (!list.length || !cell) return false;
    const n = army.send(list, ...cell, up ? 1 : 0);
    if (!n) warn(up ? 'Belum ada jalan naik. Pasang tangga di sisi dalam tembok.' : 'Tidak ada jalan ke sana');
    else {
      view.ping(cell[0] + .5, cell[1] + .5, [1, .9, .4], up ? hit.s.def.top : 0); Sound.play('place', .3);
      if (n < list.length) toast(`${n} dari ${list.length} prajurit berangkat. Sisanya tidak kebagian tempat atau jalan.`);
    }
    return true;
  }
  function drawBox(a, b) {
    box.hidden = !a;
    if (a) Object.assign(box.style, { left: Math.min(a[0], b[0]) + 'px', top: Math.min(a[1], b[1]) + 'px', width: Math.abs(a[0] - b[0]) + 'px', height: Math.abs(a[1] - b[1]) + 'px' });
  }
  function selectBox(a, b) {
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
    pickUnits(session.army.soldiers.filter(s => { const [x, y] = view.toScreen(s.x, .5 + (view.heights.get(s) ?? 0), s.y); return x >= x0 && x <= x1 && y >= y0 && y <= y1; }));
  }
  function train(kind) { const problem = session.army.train(kind); if (problem) warn(problem); else { Sound.play('place'); keep(); } }
  const everyone = () => pickUnits(session.army.soldiers);
  /** Selects the ruler and brings the camera to them. */
  function pickRuler() {
    const r = session.ruler;
    if (!r || r.hp <= 0 || !session.army.soldiers.includes(r)) { warn('Pemimpin telah gugur'); return; }
    pickUnits([r]); view.focusTo = [r.x, r.y]; view.sizeTo = Math.min(view.sizeTo, 11);
  }
  function stance() { const list = chosen2(); if (!list.length) warn('Pilih prajurit dulu'); else session.army.setChase(list, !list.every(s => s.chase)); }
  function disband() { const list = chosen2(); if (!list.length) warn('Pilih prajurit dulu'); else if (session.siege.phase !== 'peace') warn('Tidak bisa saat diserang'); else { session.army.disband(list); view.selected.clear(); Sound.play('remove'); keep(); } }

  // ---------------------------------------------------------------- Building
  const isLine = () => tool === 'demolish' || DEFS[tool].line;
  const area = () => rectFilled(...(drag || hover), ...hover);
  function makePlan() {
    const { castle } = session;
    if (!DEFS[tool].line) return castle.planSingle(tool, ...hover, castle.suggestRotation(...hover) ?? rotated);
    if (!drag) return castle.planLine(tool, [hover]);
    return castle.planLine(tool, (square !== shift() ? rectOutline : straightLine)(...drag, ...hover));
  }
  function release() {
    if (!drag || !hover) { drag = null; return; }
    if (tool === 'demolish') { if (session.castle.demolish(area())) Sound.play('remove'); }
    else {
      const p = makePlan(), built = session.castle.commit(p);
      if (built) Sound.play('place');
      if (built && p.missing) warn(`Bahan habis, ${p.missing} petak belum terbangun`);
      else if (!built && p.problem) warn(p.problem);
    }
    drag = null;
  }
  function updatePreview() {
    const active = playing && !dialog && tool && hover;
    const stock = session.castle.stock, key = active ? [tool, rotated, square !== shift(), drag, hover, stock.wood, stock.brick, stock.gold, session.castle.unlimited, session.castle.structures.length].join() : '';
    if (key === previewKey && !(active && session.siege.phase === 'attack')) return;
    previewKey = key;
    plan = targets = null; view.ghosts = [];
    const o = view.preview;
    o.begin();
    if (active && tool === 'demolish') {
      targets = session.castle.demolishable(area());
      if (drag) o.tile((drag[0] + hover[0] + 1) / 2, (drag[1] + hover[1] + 1) / 2, .05, Math.abs(drag[0] - hover[0]) + 1, Math.abs(drag[1] - hover[1]) + 1, [1, .3, .2, .25]);
      for (const s of targets) o.box(s.cx, s.cy, s.sx + .08, s.sy + .08, s.def.tall + .08, [1, .15, .1, .4]);
    } else if (active) {
      plan = makePlan();
      const { def, rot } = plan, sx = rot ? def.d : def.w, sy = rot ? def.w : def.d;
      const planned = new Set(plan.pieces.filter(p => p.verdict === 'build').map(p => p.x + ',' + p.y));
      for (const p of plan.pieces) {
        if (p.verdict === 'skip') continue;
        const good = p.verdict === 'build', x = p.x + sx / 2, z = p.y + sy / 2;
        o.tile(x, z, .04, sx, sy, good ? [.5, 1, .55, .35] : [1, .2, .15, .55]);
        if (!good && def.line) continue;
        let mask = 0;
        if (def.joins && def.line) { mask = session.castle.mask(p.x, p.y); CARDINALS.forEach(([dx, dy], i) => { if (planned.has((p.x + dx) + ',' + (p.y + dy))) mask |= 1 << i; }); }
        view.ghosts.push({ key: `${good ? 'ok' : 'bad'}:${def.kind}:${mask}`, x, z, rot, yaw: def.kind === 'stairs' ? stairsYaw(session.map, p.x, p.y) : def.kind === 'bridge' ? bridgeYaw(session.map, p.x, p.y, session.castle.keraton) : undefined });
      }
      if (JOBS[def.kind] && REACH[def.kind]) {
        const { village } = session, x = plan.pieces[0].x + sx / 2, z = plan.pieces[0].y + sy / 2;
        o.ring(x, z, .07, REACH[def.kind], .1, [1, .95, .6, .8]);
        if (def.kind === 'farm') for (const [px, py] of village.freePaddies(x, z)) o.tile(px + .5, py + .5, .12, .9, .9, [1, .9, .3, .55]);
      }
      if (def.weapon && plan.pieces[0].verdict !== 'skip') o.ring(plan.pieces[0].x + 1, plan.pieces[0].y + 1, .07, def.weapon.range, .1, [1, .95, .6, .8]);
    }
    o.end();
    updateTip();
  }
  /** What a workplace would get out of the spot under the pointer. */
  function siteNote({ def, pieces: [p] }) {
    const { village, map } = session, cx = p.x + def.w / 2, cy = p.y + def.d / 2;
    if (def.kind === 'farm') return `${village.freePaddies(cx, cy).length} petak sawah`;
    if (def.kind === 'logger') return `${village.nearby(cx, cy, REACH.logger, (x, y) => map.tree(x, y)).length} pohon terjangkau`;
    if (def.kind === 'kiln') return `${Math.round(village.nearby(cx, cy, REACH.kiln, (x, y) => village.isBank(x, y))[0]?.[0] ?? 0)} petak dari sungai`;
    return def.name;
  }
  /** Without a tool the pointer asks about buildings. */
  function inspect() {
    const tip = $('tip');
    if (tool || !playing || dialog) return;
    if (!$('market').hidden || !$('manage').hidden) { tip.hidden = true; return; }
    const held = peek && performance.now() < peek.until ? peek : null, live = !gesture && hover && !pointer.touch;
    const { village, army, siege } = session, soldier = held ? held.soldier : live ? unitAt(army.soldiers, pointer.x, pointer.y, 14) : null, person = soldier ? null : held ? held.person : live ? unitAt(village.people, pointer.x, pointer.y, 14) : null;
    if (soldier && soldier.hp > 0 || person && village.people.includes(person)) {
      const u = soldier || person, doing = soldier ? (u.order ? 'mengejar sasaran' : u.target ? 'sedang bertempur' : u.march ? 'menuju tempat tugas' : u.l ? `berjaga di atas, jangkauan ${army.reach(u).toString().replace('.', ',')} petak` : u.chase ? 'berjaga' : 'menahan posisi') : DOING[village.doing(u)];
      const job = person && u.job ? { farm: 'Petani', logger: 'Penebang', kiln: 'Pembuat bata', stage: 'Dalang', tower: 'Penjaga menara', bastion: 'Penjaga meriam', orchard: 'Pekebun', fishery: 'Nelayan', mine: 'Penambang', tapper: 'Penyadap', inn: 'Pemilik warung', candi: 'Pendeta', spears: 'Pande tombak', bows: 'Pembuat busur', smithy: 'Pande besi' }[u.job.kind] || 'Warga' : 'Warga';
      showTip(soldier ? (u.def.ruler ? `${session.leader.title} ${session.leader.name}` : u.def.name) : job, soldier ? `Kekuatan ${Math.ceil(u.hp / u.def.hp * 100)}%, ${doing}` : `Sedang ${doing}`, view.toScreen(u.x, 1.1 + (view.heights.get(u) ?? 0), u.y));
      return;
    }
    const foe = live ? unitAt(siege.attackers, pointer.x, pointer.y, 16) : null;
    if (foe) { const name = foe.def.kind === 'lord' ? foe.owner.name : FOE_NAMES[foe.def.kind]; showTip(name[0].toUpperCase() + name.slice(1) + (foe.owner && foe.def.kind !== 'lord' ? ` ${foe.owner.lord.realm}` : ''), `Kekuatan ${Math.ceil(foe.hp / foe.maxHp * 100)}%` + (foe.guard ? ', penjaga' : ''), view.toScreen(foe.x, 1.1, foe.y)); return; }
    const found = held ? held.building : live ? view.buildingAt(pointer.x, pointer.y)?.s : null, rival = found && !gesture && session.rivals.find(r => r.castle === found.owner);
    if (rival) { showTip(`${found.kind === 'keraton' ? 'Keraton' : found.def.name} ${rival.lord.realm}`, `Milik ${rival.name}. Kekuatan ${Math.ceil(found.health * 100)}%.` + (view.selected.size ? ' Klik untuk menyerbu.' : ''), view.toScreen(found.cx, found.def.tall, found.cy)); return; }
    const s = found && !gesture && session.castle.structures.includes(found) ? found : null;
    const note = s && [s.health < 1 && `Kekuatan ${Math.ceil(s.health * 100)}%`, session.village.status(s) || (s.health === 1 && s.def.text)].filter(Boolean).join('. ');
    tip.hidden = !s;
    if (!s) return;
    showTip(s.def.name, note || 'Pusat kerajaan', view.toScreen(s.cx, s.def.tall, s.cy));
  }
  function showTip(title, text, anchor) {
    const tip = $('tip'), name = document.createElement('b'), line = document.createElement('span');
    tip.hidden = false; name.textContent = title; line.textContent = text;
    if (tip.textContent !== name.textContent + line.textContent) tip.replaceChildren(name, line);
    tip.classList.remove('bad');
    const [x, y] = pointer.touch ? anchor : [pointer.x, pointer.y], w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.transform = `translate(${clamp(pointer.touch ? x - w / 2 : x + 20, 8, view.w - w - 8)}px, ${clamp(pointer.touch ? y - h - 14 : y + 22, 8, view.h - h - 8)}px)`;
  }
  /** The cursor tells what a click will do: build, pull down, attack, march, or just point. */
  let cursorKind = '';
  function pickCursor() {
    let kind = 'hand';
    if (gesture?.turn?.moved) kind = 'rotate';
    else if (gesture?.from || gesture?.pinch) kind = 'grab';
    else if (tool === 'demolish') kind = 'demolish';
    else if (tool) kind = 'build';
    else if (tab === 'army' && view.selected.size) {
      const foe = unitAt(session.siege.attackers, pointer.x, pointer.y, 18), b = view.buildingAt(pointer.x, pointer.y)?.s;
      kind = foe || (b && b.owner !== session.castle && b.owner?.lord) ? 'attack' : 'move';
    }
    if (kind === cursorKind) return;
    cursorKind = kind;
    canvas.style.cursor = Controls.cursor ? CURSORS[kind] : CURSOR_ART[kind][3] === 'default' ? '' : CURSOR_ART[kind][3];
  }
  function updateTip() {
    const tip = $('tip');
    let text = '', price = null, bad = false;
    if (plan && (plan.count || plan.problem)) {
      text = plan.count ? (plan.def.line ? `${plan.count} petak` : siteNote(plan)) : plan.problem;
      bad = !!plan.problem; price = plan.count ? plan.cost : null;
    } else if (targets?.length) { text = `Bongkar ${targets.length} bangunan`; price = session.castle.refund(targets); }
    tip.hidden = !text;
    if (!text) return;
    tip.classList.toggle('bad', bad);
    tip.replaceChildren(document.createTextNode(text), ...(price && !isFree(price) ? [costNode(price)] : []));
    const w = tip.offsetWidth, h = tip.offsetHeight, above = pointer.touch;
    tip.style.transform = `translate(${clamp(pointer.x + (above ? -w / 2 : 20), 8, view.w - w - 8)}px, ${clamp(pointer.y + (above ? -h - 46 : 22), 8, view.h - h - 8)}px)`;
  }

  // ---------------------------------------------------------------- Pointer: mouse, pen and fingers
  const canvas = view.canvas, pointers = new Map(), pointer = { x: 0, y: 0, touch: false };
  let gesture = null, pressed = [0, 0];
  const cellAt = (x, y) => { const g = view.ground(x, y).map(Math.floor); return session.map.inside(...g) ? g : null; };
  const spot = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  function aim(x, y) { pointer.x = x; pointer.y = y; const c = cellAt(x, y); if (c) hover = c; else if (!drag) hover = null; }
  function grab(x, y) { const a = view.ground(x, y, view.sizeTo, view.focusTo); return a; }
  function dragMap(from, x, y) { const now = grab(x, y); view.move(from[0] - now[0], from[1] - now[1]); view.focus = [...view.focusTo]; }

  canvas.addEventListener('pointerdown', e => {
    Sound.unlock();
    if (!playing || dialog) return;
    $('manage').hidden = $('market').hidden = true;
    const [x, y] = spot(e);
    pressed = [x, y];
    try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ }
    pointers.set(e.pointerId, [x, y]);
    pointer.touch = e.pointerType === 'touch';
    if (pointers.size === 2) {
      // A second finger always means moving the map, never building.
      drag = null; hover = null; drawBox(null);
      const [a, b] = [...pointers.values()];
      gesture = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
      return;
    }
    if (pointers.size > 2) return;
    // In the editor, a brush paints the ground under a left drag.
    if (editing?.brush && e.button === 0 && !tool) { editing.stroke = new Set(); paintCells(cellAt(x, y)); return; }
    // Right button: a click cancels or gives an order, a drag turns and tilts the camera.
    if (e.button === 2) { gesture = { turn: [x, y], yaw: view.yawTo, pitch: view.pitchTo, moved: false }; return; }
    if (tab === 'army' && !tool && e.button === 0) { gesture = { box: [x, y] }; return; }
    if (e.button === 1 || !tool) { gesture = { from: grab(x, y) }; return; }
    aim(x, y);
    if (hover) drag = [...hover];
  });
  canvas.addEventListener('pointermove', e => {
    if (!playing || dialog) return;
    const [x, y] = spot(e);
    if (editing?.stroke && pointers.has(e.pointerId)) { paintCells(cellAt(x, y)); return; }
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [x, y]);
    if (gesture?.pinch && pointers.size >= 2) {
      const [a, b] = [...pointers.values()], d = Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const from = grab(...gesture.mid);
      view.zoom(gesture.pinch / d, ...gesture.mid); view.size = view.sizeTo;
      dragMap(from, ...mid);
      // Twisting two fingers turns the map.
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      if (gesture.angle !== undefined) view.yawTo = view.yaw = view.yaw + ((angle - gesture.angle + Math.PI * 3) % (Math.PI * 2) - Math.PI) * 180 / Math.PI * Controls.turnSign;
      gesture.angle = angle;
      gesture.pinch = d; gesture.mid = mid;
      return;
    }
    if (gesture?.turn) {
      const dx = x - gesture.turn[0], dy = y - gesture.turn[1];
      if (!gesture.moved && Math.hypot(dx, dy) > 6) gesture.moved = true;
      if (gesture.moved) { view.yawTo = view.yaw = gesture.yaw - dx * .35 * Controls.turnSign; view.pitchTo = clamp(gesture.pitch + dy * .12, ...PITCH_RANGE); }
      return;
    }
    if (gesture?.from) { dragMap(gesture.from, x, y); return; }
    if (gesture?.box) { if (Math.hypot(x - gesture.box[0], y - gesture.box[1]) > 8) drawBox(gesture.box, [x, y]); return; }
    if (gesture) return;
    if (e.pointerType !== 'touch') pointer.touch = false;
    aim(x, y);
    if (plan || targets) updateTip();
    pickCursor();
  });
  const lift = e => {
    if (!pointers.delete(e.pointerId)) return;
    if (editing?.stroke) { endStroke(); return; }
    const up = spot(e);
    const still = Math.hypot(up[0] - pressed[0], up[1] - pressed[1]) < 8;
    if (gesture?.turn) { if (!gesture.moved && e.type === 'pointerup') { if (tool || !view.selected.size) cancel(); else command(...up); } gesture = null; return; }
    if (gesture?.box && e.type === 'pointerup' && !still) selectBox(gesture.box, up);
    drawBox(null);
    if (!tool && e.type === 'pointerup' && e.button === 0 && still && !gesture?.pinch) {
      const touch = e.pointerType === 'touch', until = performance.now() + (touch ? 3500 : 0);
      peek = null;
      const mate = tab === 'army' ? null : unitAt(session.army.soldiers, ...up);
      if (mate) pickUnits([mate]);
      else if (tab !== 'army' || !command(...up)) {
        const person = unitAt(session.village.people, ...up, touch ? 24 : 14);
        const building = view.buildingAt(...up)?.s;
        // As in the old games: the keep sets taxes, the granary sets rations.
        if (building?.owner === session.castle && (building.kind === 'keraton' || building.kind === 'store')) { $('manage').hidden = false; $('market').hidden = true; Sound.play('place', .3); }
        const panel = building?.owner === session.castle && ['keraton', 'store', 'market'].includes(building.kind);
        if (panel && building.kind === 'market') { $('market').hidden = false; $('manage').hidden = true; marketKey = ''; Sound.play('place', .3); }
        if ((person || building) && !panel) peek = { person, building, until };
      }
    }
    if (gesture) { if (!pointers.size) gesture = null; if (e.pointerType === 'touch') hover = null; return; }
    if (e.type === 'pointercancel') drag = null; else release();
    if (e.pointerType === 'touch') hover = null;
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('pointerleave', e => { if (!pointers.has(e.pointerId)) hover = null; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => {
    if (!playing || dialog) return;
    e.preventDefault();
    // Shift and the wheel turn the camera; Alt and the wheel tilt it; the wheel alone zooms.
    if (e.shiftKey) { view.yawTo += clamp(e.deltaY || e.deltaX, -60, 60) * .5 * Controls.turnSign; return; }
    if (e.altKey) { view.pitchTo = clamp(view.pitchTo + clamp(e.deltaY, -60, 60) * .06, ...PITCH_RANGE); return; }
    view.zoom(Math.exp(clamp(e.deltaY, -60, 60) * .0024 * Controls.zoomSpeed), ...spot(e));
  }, { passive: false });
  // A double click on open ground brings the camera there.
  canvas.addEventListener('dblclick', e => { if (!playing || dialog || tool) return; const g = view.ground(...spot(e)); view.focusTo = [clamp(g[0], 0, session.map.size), clamp(g[1], 0, session.map.size)]; });

  // ---------------------------------------------------------------- Keyboard
  const SHORTCUTS = { y: 'cycle', v: 'routes', b: 'free', t: 'night', m: 'sound', n: 'map', h: 'help', Escape: 'menu', g: 'attack', f: 'repair', q: 'turn', e: 'turnBack', c: 'tab', k: 'manage', l: 'alarm', j: 'mini', ' ': 'pause' };
  addEventListener('keydown', e => {
    Sound.unlock();
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (dialog === 'story') { if (key === ' ' || key === 'Enter') { e.preventDefault(); nextLine(); } else if (key === 'Escape') endStory(); return; }
    if (dialog === 'trail' && (key === 'ArrowRight' || key === 'ArrowLeft')) { const step = key === 'ArrowRight' ? 1 : -1; picked = (picked + step + CHAPTERS.length) % CHAPTERS.length; paintTrail(); return; }
    if (dialog === 'trail' && key === 'Escape') { leaveTrail(); return; }
    if (dialog) { if (key === 'Escape' && dialog !== 'defeat') { close(); if (!playing) offerResume(); } return; }
    if (!playing) return;
    if (key === 'Escape' && (!$('manage').hidden || !$('market').hidden || !$('report').hidden || tool || drag || view.selected.size)) { $('manage').hidden = $('report').hidden = $('market').hidden = true; cancel(); return; }
    if (e.ctrlKey || e.metaKey) { if (key === 'z') { e.preventDefault(); undo(); } if (key === 'a') { e.preventDefault(); everyone(); } return; }
    if (e.altKey) return;
    if (key === ' ') e.target.blur?.();
    keys.add(key);
    if (e.repeat) return;
    if (key >= '1' && key <= '9') { if (tab === 'army') armyButtons[key - 1]?.click(); else if (menuOf()[key - 1]) select(menuOf()[key - 1]); }
    else if (key === '0' && tab === 'army') orders.disband.b.click();
    else if (key === 'r' || key === 'R') pickRuler();
    else if (key === 'x') select('demolish');
    else if (key === 'r') rotated = !rotated;
    else if (SHORTCUTS[key]) { e.preventDefault(); commands[SHORTCUTS[key]](); }
    if (key.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
  addEventListener('blur', () => keys.clear());
  function steer(dt) {
    const on = (...k) => +k.some(x => keys.has(x)), right = on('d', 'ArrowRight') - on('a', 'ArrowLeft'), up = on('w', 'ArrowUp') - on('s', 'ArrowDown');
    if (right || up) view.pan(right * view.sizeTo * 1.4 * dt, up * view.sizeTo * 1.4 * dt);
  }

  // ---------------------------------------------------------------- Interface
  const tools = [...BUILD_MENU, ...VILLAGE_MENU, 'barracks', 'demolish'].map(kind => {
    const i = Math.max(0, Object.values(CATEGORIES).find(list => list.includes(kind))?.indexOf(kind) ?? 0);
    const b = document.createElement('button'), def = DEFS[kind], name = document.createElement('b');
    b.className = 'tool'; b.id = 'tool-' + kind; b.title = `${def ? def.name : 'Bongkar'} (${def ? i + 1 : 'X'})`;
    name.textContent = def ? def.short || def.name : 'Bongkar';
    if (def) b.append(name, costNode(def.cost));
    else { const note = document.createElement('span'); note.className = 'cost'; note.textContent = 'kembali 50%'; b.append(name, note); }
    b.setAttribute('aria-label', b.title);
    b.onclick = () => select(kind);
    if (kind === 'demolish') $('cats').append(b); else $('tools').append(b);
    return [kind, b];
  });
  const trainers = TRAINABLE.map((kind, i) => {
    const b = document.createElement('button'), name = document.createElement('b'), badge = document.createElement('i'), def = TROOPS[kind];
    b.className = 'tool'; b.id = 'train-' + kind; b.title = `${def.name} (${i + 2}). ${def.text} Upah ${String(def.wage).replace('.', ',')} kepeng per hari.`;
    name.textContent = def.name; badge.className = 'badge';
    b.append(name, costNode(def.cost, gearOf(def).join(' + ')), badge);
    b.onclick = () => { Sound.unlock(); train(kind); };
    $('tools').append(b);
    return [kind, b, badge];
  });
  const COMMANDS = [['all', 'Pilih semua', 'Ctrl+A', everyone, '<path d="M9 9h30v30H9z" stroke-dasharray="6 5"/><path d="M18 32v-6a6 6 0 0112 0v6M24 17v.1" stroke-width="6"/>'], ['stance', 'Kejar', '9', stance, '<path d="M24 7l15 5v11c0 9-6 15-15 18C15 38 9 32 9 23V12z"/>'], ['disband', 'Bubarkan', '0', disband, '<path d="M10 24h22M24 14l10 10-10 10M38 10v28"/>']];
  const orders = Object.fromEntries(COMMANDS.map(([id, label, key, fn, icon]) => {
    const b = document.createElement('button'), name = document.createElement('b'), note = document.createElement('span');
    b.className = 'tool order'; b.id = 'order-' + id; b.title = `${label} (${key})`; b.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true">${icon}</svg>`;
    name.textContent = label; note.className = 'cost'; b.append(name, note);
    b.onclick = () => { Sound.unlock(); fn(); };
    $('tools').append(b);
    return [id, { b, name, note }];
  }));
  const armyButtons = [$('tool-barracks'), ...trainers.map(t => t[1]), orders.stance.b, orders.disband.b, orders.all.b];
  /** Pictures on the build and army buttons; painted again when the models change. */
  function paintIcons() {
    try {
      const icons = view.icons([...BUILD_MENU, ...VILLAGE_MENU, 'barracks', ...TRAINABLE.map(k => 'troop:' + k)], 128);
      for (const [kind, b] of [...tools, ...trainers.map(([k, b]) => ['troop:' + k, b])]) if (icons[kind]) { b.querySelector('canvas')?.remove(); b.prepend(icons[kind]); }
    } catch { /* names are enough */ }
  }
  paintIcons();
  $('tool-demolish').insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M13 13l22 22M35 13L13 35" stroke="currentColor" stroke-width="7" stroke-linecap="round"/></svg>');

  const click = (id, fn) => { $(id).onclick = () => { Sound.unlock(); fn(); }; };
  click('t-new', () => { setup.mode = 'survival'; openSetup(); });
  click('t-war', () => { setup.mode = 'war'; openSetup(); });
  click('mode-war', () => { setup.mode = 'war'; paintSetup(); });
  click('mode-survival', () => { setup.mode = 'survival'; paintSetup(); });
  click('t-sample', () => play(4, true));
  click('t-tutorial', startTutorial);
  click('t-editor', () => openEditor());
  for (const [t, [, label]] of Object.entries(BRUSHES)) {
    const b = document.createElement('button'); b.dataset.t = t; b.textContent = label; b.className = 'plain';
    b.onclick = () => { editing.brush = editing.brush === t ? null : t; tool = null; paintEditor(); };
    $('ed-brushes').append(b);
  }
  for (const b of $('ed-size').children) b.onclick = () => { editing.size = +b.dataset.v; paintEditor(); };
  for (const b of $('ed-mode').children) b.onclick = () => { editing.rules.mode = b.dataset.v; editing.rules = customRules({ ...editing.rules, goal: b.dataset.v === 'peace' ? 40 : 5 }); saveDraft(); paintEditor(); };
  for (const id of ['ed-name', 'ed-wait', 'ed-goal', 'ed-wood', 'ed-brick', 'ed-gold']) $(id).addEventListener('change', () => { readRules(); saveDraft(); paintEditor(); });
  click('ed-play', () => { readRules(); saveDraft(); playDraft(); });
  click('ed-save', saveMapFile);
  click('ed-open', () => $('ed-file').click());
  $('ed-file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) openMapFile(f); });
  click('ed-blank', () => { const size = +$('ed-blank-size').value || 96; Store.set('editor-draft', { map: packMap(blankWorld(size)), rules: customRules({ name: editing?.rules.name }), built: [] }); openEditor(); });
  click('ed-quit', () => { closeEditor(); toTitle(); });
  click('coach-next', () => tutorial && tutorialNext(true));
  click('coach-skip', () => endTutorial(true));
  click('coach-menu', () => { endTutorial(false); toTitle(); });
  click('t-help', commands.help); click('t-settings', () => openSettings('sound'));
  click('t-credits', () => open('credits')); click('credits-close', close);
  click('event-close', hideEvent);
  click('diplo-close', close);
  click('t-load', openSlots); click('o-slots', openSlots); click('slots-close', () => (playing ? openOptions() : close()));
  click('t-story', openTrail);
  click('h-settings', () => openSettings('sound')); click('o-settings', () => openSettings('sound'));
  click('h-sound', () => { commands.sound(); paintHome(); });
  click('h-profile', openProfile); click('profile-close', () => { close(); paintHome(); });
  click('chron-prev', () => { chron = (chron + CHRONICLE.length - 1) % CHRONICLE.length; paintChronicle(); });
  click('chron-next', () => { chron = (chron + 1) % CHRONICLE.length; paintChronicle(); });
  click('setup-back', close); click('seed-new', () => { setup.seed = freshSeed(); paintSetup(); });
  click('setup-go', () => { Store.set('world', setup.stored); close(); play(setup.seed, false); setup.seed = freshSeed(); });
  click('o-close', close); click('o-quit', toTitle);
  click('t-resume', () => { try { const s = Session.load(saved); applyChapter(s, false); use(s, true); } catch { play(freshSeed(), false); } });
  click('undo', undo); click('turn', commands.turn); click('menu', openOptions);
  click('ruler', pickRuler);
  click('o-cycle', () => { view.cycle = !view.cycle; Store.set('cycle', view.cycle); view.lightKey = null; });
  click('o-cursor', () => { Controls.set('cursor', !Controls.cursor); cursorKind = ''; pickCursor(); });
  click('o-invert', () => Controls.set('invert', Controls.turnSign > 0));
  click('people', commands.manage); click('alarm', commands.alarm); click('o-mini', commands.mini); click('report-close', () => { $('report').hidden = true; }); click('market-close', () => { $('market').hidden = true; });
  $('mini').addEventListener('pointerdown', e => {
    const go = q => { const r = $('mini').getBoundingClientRect(), b = $('mini').clientLeft; view.focusTo = mini.point(q.clientX - r.left - b, q.clientY - r.top - b, view.yaw, session.map.size); };
    Sound.unlock(); go(e); $('mini').setPointerCapture(e.pointerId); $('mini').onpointermove = go;
    $('mini').onpointerup = $('mini').onpointercancel = () => { $('mini').onpointermove = null; };
  });
  for (const t of TABS) click('tab-' + t, () => showTab(t));
  const choices = (id, list, key, note) => list.map((item, i) => {
    const b = document.createElement('button'), name = document.createElement('b'), small = document.createElement('span');
    name.textContent = item.name; small.textContent = note(item); b.append(name, small);
    b.onclick = () => { Sound.unlock(); session.village[key] = i; keep(); };
    $(id).append(b);
    return b;
  });
  const signed = n => (n > 0 ? '+' : n < 0 ? '\u2212' : '') + Math.abs(n);
  const rationButtons = choices('rations', RATIONS, 'ration', r => signed(r.mood)), taxButtons = choices('taxes', TAXES, 'tax', t => signed(t.mood));
  for (const id of ['routes', 'free', 'night', 'sound']) click('o-' + id, commands[id]);
  for (const id of ['map', 'help']) click('o-' + id, () => commands[id]());
  click('attack', attack); click('repair', repair); click('pause', commands.pause); click('speed', commands.speed);
  click('square', () => { square = !square; }); click('rotate', () => { rotated = !rotated; }); click('drop', () => { drag = null; if (tool) tool = null; else view.selected.clear(); });
  click('help-close', close);
  const leaveTrail = () => { if (playing) toTitle(); else { close(); offerResume(); } };
  click('trail-back', leaveTrail);
  click('tc-play', () => { if (unlocked(picked)) playStory(CHAPTERS[picked]); });
  click('story-next', nextLine); click('story-skip', endStory);
  $('story').addEventListener('click', e => { if (!e.target.closest('button')) nextLine(); });
  click('goals', openGoalsSheet); click('goals-sheet-close', close);
  $('status').addEventListener('click', e => { if (chapterOf(session) && !e.target.closest('#ruler') && (innerWidth <= 700 || innerHeight <= 520)) openGoalsSheet(); });
  click('defeat-again', () => { const ch = chapterOf(session); close(); if (ch?.custom) playDraft(); else if (ch) startChapter(ch); else play(session.seed, false, session.world, session.war); });
  click('defeat-new', () => { const ch = chapterOf(session); if (ch?.custom) { close(); openEditor(); } else if (ch) { close(); openTrail(); } else openSetup(); });
  click('victory-stay', close);
  click('victory-new', () => { if (chapterOf(session)?.custom) { close(); openEditor(); return; } if (chapterOf(session)) { close(); if (session.story === CHAPTERS[CHAPTERS.length - 1].id) toTitle(); else openTrail(); } else { setup.mode = 'war'; openSetup(); } });

  for (const t of SETTING_TABS) click('stab-' + t, () => showSettings(t));
  $('set-tabs').addEventListener('keydown', e => {
    const order = SETTING_TABS, i = order.indexOf(settingsTab), step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (step) { const t = order[(i + step + order.length) % order.length]; showSettings(t); $('stab-' + t).focus(); e.preventDefault(); }
  });
  for (const k of VOLUMES) $('vol-' + k).addEventListener('input', e => { Sound.unlock(); const v = e.target.value / 100; Sound.volume(k, v); Store.set('vol-' + k, v); paintSettings(); });
  click('s-mute', () => { commands.sound(); paintSettings(); });
  for (const b of $('s-theme').children) b.onclick = () => { chosen = b.dataset.v === 'auto' ? null : b.dataset.v === 'dark'; Store.set('night', chosen); applyLight(); paintSettings(); };
  for (const b of $('s-quality').children) b.onclick = () => { setQuality(b.dataset.v); paintSettings(); };
  for (const b of $('s-lang').children) b.onclick = () => { Store.set('lang', b.dataset.v); setLanguage(b.dataset.v === 'en'); };
  for (const b of $('s-text').children) b.onclick = () => { Store.set('textSize', +b.dataset.v); applyAccess(); paintSettings(); };
  click('s-colorblind', () => { Store.set('colorblind', Store.get('colorblind') !== true); applyAccess(); paintSettings(); });
  click('s-cycle', () => { view.cycle = !view.cycle; Store.set('cycle', view.cycle); view.lightKey = null; paintSettings(); });
  click('s-routes', () => { commands.routes(); paintSettings(); });
  click('s-mini', () => { commands.mini(); paintSettings(); });
  click('s-cursor', () => { Controls.set('cursor', !Controls.cursor); cursorKind = ''; pickCursor(); paintSettings(); });
  click('s-invert', () => { Controls.set('invert', Controls.turnSign > 0); paintSettings(); });
  click('s-edge', () => { Controls.set('edge', !Controls.edge); paintSettings(); });
  $('s-zoom').addEventListener('input', e => { Controls.set('zoomSpeed', e.target.value / 100); paintSettings(); });
  click('settings-close', () => { close(); if (!playing) paintHome(); });
  click('m-load', () => $('m-file').click());
  $('m-file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) loadModelFile(f); });
  click('m-reset', async () => { await Vault.del('models'); ModelLibrary.use(null); view.resetModels(); paintIcons(); modelSay('Kembali ke model bawaan.'); await loadModels(); paintModelTab(); });
  click('m-get', downloadModelKit);
  // A .glb dropped anywhere on the page is taken as models from Blender.
  addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
  addEventListener('drop', e => { const f = [...(e.dataTransfer?.files || [])].find(x => /\.glb$/i.test(x.name)); if (f) { e.preventDefault(); loadModelFile(f); } });
  const dataNote = text => setText($('d-note'), text);
  // Inside the Claude artifact viewer files are saved through its downloads capability; elsewhere through a plain link.
  let downloads = null;
  window.claude?.use?.('downloads').then(d => { downloads = d; }).catch(() => {});
  click('d-export', async () => {
    const text = JSON.stringify(Profile.bundle(), null, 1), filename = `stronghold-nusantara-${new Date().toISOString().slice(0, 10)}.json`;
    if (downloads) {
      try { await downloads.save({ filename, data: text }); dataNote('Berkas progres disimpan. Impor berkas itu di perangkat lain.'); }
      catch (err) { dataNote(err?.code === 'declined' ? 'Ekspor dibatalkan.' : err?.code === 'rate_limited' ? 'Tunggu sebentar, lalu coba lagi.' : 'Berkas tidak bisa disimpan di tampilan ini. Buka permainan di peramban, lalu coba lagi.'); }
      return;
    }
    if (window.claude) { dataNote('Ekspor tidak tersedia di tampilan ini. Buka permainan di peramban, lalu coba lagi.'); return; }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); link.download = filename;
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 4000);
    dataNote('Berkas progres diunduh. Impor berkas itu di perangkat lain.');
  });
  click('d-import', () => $('d-file').click());
  $('d-file').addEventListener('change', async e => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    if (file.size > 2e6) { dataNote('Berkas terlalu besar untuk progres permainan.'); return; }
    let problem;
    try { problem = Profile.restore(JSON.parse(await file.text())); } catch { problem = 'Berkas tidak bisa dibaca.'; }
    if (problem) { dataNote(problem); return; }
    // Settings take effect on the next visit; the profile and the saved castle at once.
    saved = Store.get('save'); offerResume();
    dataNote(`Progres ${Profile.name} dipulihkan. Pengaturan berlaku penuh setelah halaman dimuat ulang.`);
  });
  let resetArmed = 0;
  click('d-reset', () => {
    if (performance.now() - resetArmed > 4000) { resetArmed = performance.now(); dataNote('Tekan sekali lagi dalam 4 detik untuk menghapus profil, catatan, kisah, dan benteng yang tersimpan.'); return; }
    Profile.reset(); saved = null; offerResume(); resetArmed = 0; dataNote('Semua progres di perangkat ini dihapus.');
  });
  $('pf-name').addEventListener('change', e => { Profile.set({ name: e.target.value }); paintProfile(); paintHome(); });
  $('pf-name').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); });
  for (const b of $('pf-leader').children) b.onclick = () => { Profile.set({ leader: b.dataset.v }); paintProfile(); paintHome(); };
  click('pf-signin', async () => {
    try { await Account.signIn(); toast(`Selamat datang, ${Account.user.name || 'Paduka'}`); } catch (err) { toast(err?.message || 'Gagal masuk', 4200, true); }
    paintProfile(); paintHome();
  });
  click('pf-signout', async () => { await Account.signOut(); paintProfile(); paintHome(); });

  let adviceClock = 0, advice = null, panelKey = '';
  function refreshPanel(village) {
    rationButtons.forEach((b, i) => b.setAttribute('aria-pressed', village.ration === i));
    taxButtons.forEach((b, i) => b.setAttribute('aria-pressed', village.tax === i));
    const list = village.factors(), census = village.census(), { army } = session, key = JSON.stringify([list, census, army.soldiers.length, village.day, village.people.length, village.idle, Math.floor(village.food), village.variety, village.tax, village.ration, village.goods]);
    if (key === panelKey) return;
    panelKey = key;
    setText($('calendar'), `Hari ${village.day + 1}, ${PASARAN[village.day % 5]}`);
    $('factors').replaceChildren(...list.flatMap(f => { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = f.name; b.textContent = signed(f.value); b.className = f.value < 0 ? 'minus' : f.value > 0 ? 'plus' : ''; return [a, b]; }));
    const days = village.appetite ? Math.floor(village.food / village.appetite) : Infinity;
    setText($('census'), census.map(([k, n]) => `${n} ${DOING[k]}`).join(', ') + '.');
    setText($('larder'), FOODS.map(([k, name]) => `${name} ${Math.floor(village[k])}`).join(', ') + (village.variety > 1 ? `. Ragam ${village.variety} jenis menaikkan popularitas.` : '. Tambah kebun buah atau nelayan untuk ragam makanan.'));
    setText($('goods'), GOODS.map(([k, name]) => `${name} ${Math.floor(village.goods[k])}`).join(', ') + '.' + (village.fear ? ` Rasa ${village.fear > 0 ? 'senang' : 'takut'} ${signed(village.fear)}: kerja ${Math.abs(village.fear * 7)}% lebih ${village.fear > 0 ? 'santai' : 'giat'}.` : ''));
    setText($('supply'), `${village.people.length - village.idle - army.recruits.length} bekerja, ${village.idle} menganggur, ${army.soldiers.length} prajurit. ` + (days === Infinity ? 'Pangan tidak dibagikan.' : `Pangan cukup untuk ${days} hari.`) + ` Pajak ${village.income.toFixed(1).replace('.', ',')} kepeng per hari` + (army.wages ? `, upah prajurit ${army.wages.toFixed(1).replace('.', ',')}.` : '.'));
  }
  let marketKey = '';
  /** The market: buy and sell in batches for kepeng. */
  function refreshMarket(village) {
    const { castle } = session, key = JSON.stringify([village.day, castle.stock, village.goods, Math.floor(village.rice), castle.unlimited]);
    if (key === marketKey) return;
    marketKey = key;
    setText($('market-day'), `Hari ${PASARAN[village.day % 5]}`);
    setText($('market-note'), village.marketDay ? 'Hari pasaran Legi: pedagang membayar seperempat lebih mahal.' : 'Harga jual naik seperempat pada hari pasaran Legi.');
    const head = ['Barang', 'Ada', 'Beli', 'Jual'].map(t => { const s = document.createElement('span'); s.className = 'head'; s.textContent = t; return s; });
    const rows = Object.entries(TRADE).flatMap(([item, [batch, , , name]]) => {
      const label = document.createElement('span'), b = document.createElement('b'), small = document.createElement('small'), have = document.createElement('span');
      b.textContent = name; small.textContent = `\u00d7${batch}`; label.append(b, ' ', small);
      have.textContent = String(Math.floor(village.have(item)));
      const button = buying => {
        const el = document.createElement('button'), price = village.price(item, buying);
        el.className = buying ? 'plain' : 'main'; el.append(costNode(cost(0, 0, price)));
        el.disabled = buying ? !castle.affords(cost(0, 0, price)) : village.have(item) < batch;
        el.title = `${buying ? 'Beli' : 'Jual'} ${batch} ${name.toLowerCase()}`;
        el.onclick = () => { Sound.unlock(); const problem = village.trade(item, buying); if (problem) warn(problem); else { Sound.play('coin', .6); keep(); } marketKey = ''; };
        return el;
      };
      return [label, have, button(true), button(false)];
    });
    $('trade').replaceChildren(...head, ...rows);
  }
  /** One plaque per rival kingdom: when its army marches, and how its keraton stands. Click to look at it. */
  let rivalKey = '';
  function paintRivals() {
    const list = session.rivals, key = JSON.stringify(list.map(r => [r.fallen, r.eta, Math.ceil(r.castle.keraton.health * 20), r.attacks, r.allied]));
    if (key === rivalKey) return;
    rivalKey = key;
    $('rivals').replaceChildren(...list.map(r => {
      const b = document.createElement('button'), flag = document.createElement('i'), name = document.createElement('b'), when = document.createElement('em'), note = document.createElement('small');
      flag.style.background = `linear-gradient(${r.lord.colors[0]} 50%, ${r.lord.colors[1]} 50%)`;
      name.textContent = r.lord.realm;
      when.textContent = r.fallen ? 'takluk' : r.allied ? 'sekutu' : r.eta ? `${r.eta} hari` : 'bergerak';
      note.textContent = r.fallen ? `${r.name} telah tunduk` : `${r.name}, keraton ${Math.ceil(r.castle.keraton.health * 100)}%`;
      b.className = r.fallen ? 'fallen' : r.allied ? 'ally' : r.eta <= 2 ? 'soon' : '';
      b.title = `Lihat ${r.lord.realm}`;
      b.append(flag, name, when, note);
      b.onclick = () => { Sound.unlock(); view.focusTo = [...r.home]; view.sizeTo = Math.min(view.sizeTo, 14); };
      return b;
    }));
    if (list.some(r => !r.fallen)) {
      const d = document.createElement('button');
      d.id = 'diplo-open'; d.className = 'diplo-open'; d.textContent = 'Diplomasi'; d.title = 'Kirim utusan: upeti, dagang, persekutuan';
      d.onclick = () => { Sound.unlock(); open('diplo'); paintDiplo(); };
      $('rivals').append(d);
    }
  }
  /** The envoys' table: each rival's mood, with tribute, trade and alliance. */
  function paintDiplo() {
    const { castle } = session;
    $('diplo-list').replaceChildren(...session.rivals.filter(r => !r.fallen).map(r => {
      const li = document.createElement('li'), head = document.createElement('div'), flag = document.createElement('i'), name = document.createElement('b'), mood = document.createElement('span'), meter = document.createElement('div'), acts = document.createElement('div');
      li.className = 'diplo';
      flag.style.background = `linear-gradient(${r.lord.colors[0]} 50%, ${r.lord.colors[1]} 50%)`;
      name.textContent = `${r.lord.realm}, ${r.name}`;
      mood.textContent = r.mood; mood.className = 'mood';
      meter.className = 'meter'; meter.style.setProperty('--v', r.relation / 100); meter.setAttribute('role', 'meter'); meter.setAttribute('aria-label', `Sikap ${r.mood}`); meter.setAttribute('aria-valuenow', Math.round(r.relation));
      head.append(flag, name, mood);
      const act = (label, fn, off = false) => { const b = document.createElement('button'); b.className = 'plain'; b.textContent = label; b.disabled = off; b.onclick = () => { const problem = fn(); if (problem) warn(problem); else { Sound.play('coin', .6); keep(); } paintDiplo(); rivalKey = ''; }; acts.append(b); };
      acts.className = 'acts';
      if (r.allied) { const p = document.createElement('p'); p.textContent = session.story ? 'Sekutu: tidak menyerang dan mengirim 25 kepeng tiap lima hari.' : 'Sekutu: tidak menyerang, mengirim 25 kepeng tiap lima hari, dan dihitung tunduk.'; acts.append(p); }
      else act('Upeti 100 kepeng', () => r.gift(castle.stock));
      act('Beli 50 bata (60 kepeng)', () => r.trade(castle.stock, 'brick'));
      act('Jual 50 kayu (+35 kepeng)', () => r.trade(castle.stock, 'wood'));
      if (!r.allied) act('Ajak bersekutu', () => { const p = r.ally(); if (!p) toast(`${r.lord.realm} kini sekutu Wilwatikta.`, 4200); return p; }, r.relation < 70);
      li.append(head, meter, acts);
      return li;
    }));
    setText($('diplo-note'), 'Upeti dan dagang menambah kepercayaan, yang perlahan pudar. Menyerang prajurit atau bangunan mereka merusaknya dan membatalkan persekutuan.');
  }
  function victory() {
    if (chapterOf(session)) { chapterCheck(true); return; }
    if (!session.won || dialog) return;
    Sound.play('chime', 1); Sound.sting('menang'); Sound.voice('seru-menang', 0); Profile.count('wins'); saved = null; Store.set('save', null);
    setText($('victory-title'), 'Nusantara bersatu'); setText($('victory-stay'), 'Lihat kerajaan'); setText($('victory-new'), 'Perang baru');
    setText($('victory-text'), `Pada hari ${session.village.day + 1}, ${session.rivals.map(r => r.name).join(', ')} telah tunduk kepada Wilwatikta. Seperti cita-cita Sumpah Palapa, Nusantara bersatu di bawah gula kelapa.`);
    open('victory');
  }
  function refresh() {
    const { castle, siege } = session, peace = siege.phase === 'peace', attacking = siege.phase === 'attack';
    const war = session.war, foe = session.nextRival;
    setText($('phase'), session.won ? 'Nusantara bersatu' : peace ? 'Masa damai' : attacking ? (war ? 'Diserang' : `Gelombang ${siege.wave}`) : 'Keraton runtuh');
    setText($('phase-note'), paused && peace ? 'Dijeda, boleh membangun' : session.won ? 'Semua kerajaan tunduk' : peace ? (war ? (foe ? (innerWidth <= 700 ? `${foe.lord.realm}: ${foe.eta ? foe.eta + ' hari' : 'hari ini'}` : `${foe.lord.realm} bergerak ${foe.eta ? foe.eta + ' hari lagi' : 'hari ini'}`) : '') : innerWidth <= 600 ? `Gelombang ${siege.wave + 1}, ${SIDE_NAME[siege.side]}` : `Gelombang ${siege.wave + 1} dari ${SIDE_NAME[siege.side]}`) : attacking ? `Sisa musuh: ${siege.remaining}` : war ? `Hari ${session.village.day + 1}` : `Pada gelombang ${siege.wave}`);
    const ch = chapterOf(session);
    if (ch && session.peaceful) { setText($('phase'), session.storyWon ? 'Babak selesai' : 'Masa membangun'); setText($('phase-note'), 'Tanpa serangan musuh'); }
    // Phones have no room for the goals plaque: the next goal stands in the status leaf instead.
    if (ch && ch.mode !== 'war' && (innerWidth <= 700 || innerHeight <= 520) && peace) { const g = chapterProgress(ch, session).list.find(x => !x.done); if (g) setText($('phase-note'), g.need === 1 ? g.label : `${g.label} ${g.have}/${g.need}`); }
    if (war) paintRivals();
    paintGoals();
    chapterEvents();
    coach();
    $('status').classList.toggle('alarm', !peace);
    const hp = Math.ceil(castle.keraton.health * 100);
    setText($('hp'), `Keraton ${hp}%`);
    $('hp-bar').style.width = hp + '%';
    $('hp-bar').className = hp > 60 ? '' : hp > 30 ? 'mid' : 'low';
    for (const [key] of MATERIALS) setText($('s-' + key), castle.unlimited ? 'bebas' : String(castle.stock[key]));
    const { village } = session, trend = village.trend, mood = Math.round(village.mood);
    setText($('s-rice'), String(Math.floor(village.food)));
    $('s-food').title = FOODS.map(([k, name]) => `${name} ${Math.floor(village[k])}`).join(', ');
    setText($('mood'), String(mood));
    setText($('trend'), castle.unlimited ? 'tanpa ransum dan pajak' : `${signed(trend)} per hari`);
    setText($('folk'), `${village.population}/${village.room} jiwa`); setText($('idle'), `${village.idle} menganggur`);
    $('people').className = mood < 50 ? 'sad' : mood < 70 ? 'calm' : 'glad';
    const k = clamp((mood - 50) / 50, -1, 1);
    $('mouth').setAttribute('d', `M35 ${(73 - k * 1.5).toFixed(1)} Q42 ${(73 + k * 6).toFixed(1)} 49 ${(73 - k * 1.5).toFixed(1)}`);
    if (!$('manage').hidden) refreshPanel(village);
    if (!$('market').hidden) refreshMarket(village);
    const e = session.enclosure;
    $('wall').className = 'leaf holes ' + (e.closed ? 'good' : 'gap');
    setText($('wall-title'), e.closed ? 'Benteng tertutup' : 'Benteng terbuka');
    setText($('wall-note'), e.closed ? `${e.cells} petak terlindungi` : 'Masih ada celah');
    const nature = session.nature, seasonText = session.map.kind ? `${nature.wet ? 'Musim hujan' : 'Kemarau'}, ${nature.left} hari lagi${nature.rain > .3 ? ', hujan turun' : ''}` : '';
    setText($('season'), seasonText); $('season').hidden = !seasonText;
    const ruler = session.ruler, alive = ruler && ruler.hp > 0 && session.army.soldiers.includes(ruler);
    $('ruler').classList.toggle('gone', !alive); $('ruler').classList.toggle('low', !!alive && ruler.hp < ruler.def.hp * .35);
    $('ruler').style.setProperty('--hp', alive ? (ruler.hp / ruler.def.hp).toFixed(3) : 0);
    $('ruler').title = `${session.leader.title} ${session.leader.name} (R)`;
    pickCursor();

    for (const [kind, b] of tools) {
      b.hidden = kind !== 'demolish' && !menuOf().includes(kind);
      b.setAttribute('aria-pressed', tool === kind);
      b.classList.toggle('poor', kind !== 'demolish' && !castle.affords(DEFS[kind].cost));
    }
    const def = DEFS[tool];
    $('tools').className = tab;
    $('alarm').setAttribute('aria-pressed', village.alarm); $('map-slot').classList.toggle('off', !showMini); $('o-mini').setAttribute('aria-pressed', showMini);
    for (const t of TABS) $('tab-' + t).setAttribute('aria-selected', tab === t);
    const { army } = session, chosenUnits = view.selected, inArmy = tab === 'army';
    for (const s of chosenUnits) if (s.hp <= 0 || !army.soldiers.includes(s)) chosenUnits.delete(s);
    for (const b of armyButtons.slice(1)) b.hidden = !inArmy;
    if (inArmy) {
      const hall = army.barracks.length > 0;
      for (const [kind, b, badge] of trainers) { const n = army.count(kind), coming = army.recruits.filter(p => p.recruit === kind).length, gear = gearOf(TROOPS[kind]); b.classList.toggle('poor', !hall || !village.idle || !castle.affords(TROOPS[kind].cost) || (!castle.unlimited && gear.some(g => village.goods[g] < 1))); const wn = b.querySelector('.weapon'); if (wn) setText(wn, gear.map(g => castle.unlimited ? g : `${g} ${Math.floor(village.goods[g])}`).join(' + ')); badge.hidden = !n && !coming; setText(badge, coming ? `${n}+${coming}` : String(n)); }
      const chase = [...chosenUnits].every(s => s.chase);
      setText(orders.all.note, `${army.soldiers.length} prajurit`); setText(orders.stance.name, chase ? 'Kejar musuh' : 'Tahan posisi'); setText(orders.stance.note, chosenUnits.size ? 'klik untuk ganti' : 'pilih dulu'); setText(orders.disband.note, 'jadi warga lagi');
      for (const id of ['stance', 'disband']) orders[id].b.classList.toggle('poor', !chosenUnits.size);
    }
    canvas.style.cursor = inArmy && !tool && chosenUnits.size ? 'crosshair' : '';
    if (performance.now() > adviceClock) {
      adviceClock = performance.now() + 400;
      const before = advice;
      advice = session.advice();
      // The advisor says a new piece of advice aloud (each at most every four minutes), except in the tutorial.
      if (advice && advice !== before && !session.tutorial) Sound.voice(adviceVoice(advice), 240);
    }
    const verb = pointer.touch ? 'Sentuh' : 'Klik', orders2 = !tool && inArmy && (chosenUnits.size ? [`${chosenUnits.size} prajurit dipilih`, pointer.touch ? 'Sentuh tanah, atas tembok, atau musuh.' : 'Klik tanah, atas tembok, atau musuh untuk memberi perintah.'] : army.soldiers.length ? ['Perintah', `Seret kotak di peta atau ${verb.toLowerCase()} seorang prajurit untuk memilih.`] : army.barracks.length ? ['Latihan', village.idle ? 'Pilih jenis prajurit. Seorang warga yang menganggur akan berangkat ke barak.' : 'Semua warga bekerja. Bangun rumah supaya ada yang bisa dilatih.'] : ['Barak', 'Dirikan barak dulu untuk melatih prajurit.']);
    const line = orders2 || (advice && !session.tutorial && !session.editor && ['Juru tulis:', advice]);
    const panelOpen = !$('market').hidden || !$('manage').hidden;
    $('hud').classList.toggle('open', panelOpen);
    $('hint').hidden = (!tool && !line) || (panelOpen && !tool);
    $('hint').classList.toggle('advice', !tool);
    $('drop').hidden = !tool && !(inArmy && chosenUnits.size);
    if (!tool && line) { setText($('hint-name'), line[0]); setText($('hint-text'), line[1]); if ($('hint').dataset.tool) { $('hint').dataset.tool = ''; $('hint-cost').replaceChildren(); } }
    if (tool) {
      setText($('hint-name'), def ? def.name : 'Bongkar');
      setText($('hint-text'), def ? def.text : 'Klik bangunan, atau seret untuk membongkar satu area.');
      if ($('hint').dataset.tool !== tool) { $('hint').dataset.tool = tool; $('hint-cost').replaceChildren(...(def ? [costNode(def.cost)] : [])); }
    }
    $('square').hidden = !def?.line; $('square').setAttribute('aria-pressed', square !== shift());
    $('rotate').hidden = !def || def.w === def.d;
    $('attack').hidden = !peace || !!war || !!session.peaceful || (!!session.tutorial && session.siege.wait > 1e6) || !!session.editor;
    const days = Math.ceil(siege.wait / DAY);
    setText($('attack-name'), castle.unlimited ? 'Mulai serangan' : 'Hadapi sekarang');
    setText($('attack-note'), castle.unlimited ? 'tanpa batas waktu' : `${days} hari lagi, bonus ${session.bonus} kepeng`);
    $('attack').classList.toggle('soon', !castle.unlimited && days <= 3);
    if (!war && peace && !castle.unlimited && siege.wait < 22 && !warned && !paused) { warned = true; Sound.play('gong', .35); toast(`Pasukan musuh terlihat di ${SIDE_NAME[siege.side]}!`, 3400, true); }
    $('repair').hidden = !peace || !castle.hurt;
    if (!$('repair').hidden) { const c = castle.repairCost(), key = JSON.stringify(c); if ($('repair').dataset.key !== key) { $('repair').dataset.key = key; $('repair-cost').replaceChildren(costNode(c)); } }
    $('pause').setAttribute('aria-pressed', paused); $('pause').setAttribute('aria-label', paused ? 'Lanjutkan waktu' : 'Jeda waktu');
    setText($('speed'), speed + 'x');
    $('o-routes').setAttribute('aria-pressed', view.showRoutes); $('o-cycle').setAttribute('aria-pressed', !!view.cycle); $('o-cursor').setAttribute('aria-pressed', Controls.cursor); $('o-invert').setAttribute('aria-pressed', Controls.turnSign < 0); $('o-free').setAttribute('aria-pressed', castle.unlimited); $('o-sound').setAttribute('aria-pressed', !Sound.muted);
  }

  // ---------------------------------------------------------------- Soundscape: music by mood, ambience by what the camera sees
  let soundClock = 0, waterKey = '', waterNear = [0, 0];
  function soundscape(dt) {
    if ((soundClock -= dt) > 0 || !Sound.ready) return;
    soundClock = .3;
    const { siege, nature, village, map } = session;
    Sound.music(dialog === 'story' || dialog === 'trail' ? 'story' : !playing ? 'title' : dialog === 'defeat' ? 'story' : dialog === 'victory' ? 'title' : siege.phase === 'attack' ? 'battle' : 'peace');
    const dark = view.cycle ? view.daylight() : isNight() ? 1 : 0, rain = nature?.rain || 0;
    // Close views hear the village; far views hear the wind.
    Sound.listen(view.focus[0], view.focus[1], view.yaw, view.size);
    const near = clamp(1.25 - view.size / 40, .15, 1);
    const [fx, fy] = view.focus, key = `${Math.round(fx / 3)}:${Math.round(fy / 3)}:${Math.round(view.size / 4)}`;
    if (key !== waterKey) {
      // Water within earshot of the middle of the view, sampled on a coarse grid.
      waterKey = key;
      let river = 0, sea = 0, n = 0;
      const r = Math.min(30, view.size * 1.2);
      for (let dy = -r; dy <= r + 1e-6; dy += r / 5) for (let dx = -r; dx <= r + 1e-6; dx += r / 5) {
        const x = Math.floor(fx + dx), y = Math.floor(fy + dy);
        if (x < 0 || y < 0 || x >= map.size || y >= map.size) continue;
        const t = map.at(x, y); n++;
        if (t === SEA) sea++; else if (t === RIVER || t === FORD || t === MARSH) river++;
      }
      waterNear = [Math.min(1, river / Math.max(1, n) * 6), Math.min(1, sea / Math.max(1, n) * 3)];
    }
    const fighting = siege.phase === 'attack' ? Math.min(1, .35 + siege.remaining / 40) : 0;
    const busy = Math.min(1, village.population / 30) * (fighting ? .3 : 1);
    Sound.ambience({
      siang: (1 - dark) * (1 - rain * .7) * .9,
      malam: dark * (1 - rain * .5) * .9,
      angin: .2 + (1 - near) * .6 + rain * .2,
      sungai: waterNear[0] * near * .8,
      laut: waterNear[1] * (.4 + near * .6) * .9,
      hujan: rain,
      warga: busy * near * (1 - dark * .6) * (playing ? .75 : .4),
      perang: fighting * (.5 + near * .5) * (playing ? 1 : .5)
    });
  }

  // With no quality chosen, the game steps down by itself while frames stay slow (under about 32 per second).
  const frames = { times: [], wait: 6 };
  function watchFrames(dt) {
    if (Store.get('quality') || !playing || paused || dialog || document.hidden) { frames.times.length = 0; return; }
    if ((frames.wait -= dt) > 0) return;          // the first seconds build models and shadows
    frames.times.push(dt);
    if (frames.times.length < 240) return;
    const median = frames.times.sort((a, b) => a - b)[120], now = quality();
    frames.times.length = 0; frames.wait = 4;
    if (median <= 1 / 32 || now === 'low') return;
    const next = now === 'high' ? 'mid' : 'low';
    Store.set('quality-auto', next); view.setQuality(next);
    toast(`Grafis diturunkan ke ${next === 'mid' ? 'Sedang' : 'Hemat'} agar permainan lancar. Ubah di Pengaturan.`, 5200);
  }

  // ---------------------------------------------------------------- Loop
  const STEP = 1 / 30;
  let before = performance.now();
  /** Everything that walks, rides, flies or swims: drawn between its last two simulation steps. */
  const movers = () => [session.village.people, session.army.soldiers, session.siege.attackers, session.nature?.animals || [], ...session.rivals.map(r => r.folk), session.navy?.boats || []];
  function rememberPositions() {
    for (const list of movers()) for (const e of list) { e._px = e.x; e._py = e.y; }
  }
  /** Moves every mover to where it is between steps (alpha 0..1), and returns a function that puts them back. */
  function between(alpha) {
    const moved = [];
    for (const list of movers()) for (const e of list) {
      if (e._px === undefined || (e._px === e.x && e._py === e.y)) continue;
      const dx = e.x - e._px, dy = e.y - e._py;
      if (dx * dx + dy * dy > 4) continue;            // a jump (into a building, a respawn) is not drawn as a slide
      moved.push(e, e.x, e.y);
      e.x = e._px + dx * alpha; e.y = e._py + dy * alpha;
    }
    const flying = session.siege.projectiles;
    for (const p of flying) { moved.push(p, p.time, null); p.time = Math.min(p.duration, p.time + alpha * STEP); }
    return () => { for (let i = 0; i < moved.length; i += 3) { const e = moved[i]; if (moved[i + 2] === null) e.time = moved[i + 1]; else { e.x = moved[i + 1]; e.y = moved[i + 2]; } } };
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = clamp((now - before) / 1000, 0, .1);
    before = now;
    if (playing && !dialog) steer(dt);
    watchFrames(dt);
    if (session.siege.phase !== 'defeat' && !paused && !dialog && (playing || !calm)) {
      clock += dt * (playing ? speed : .8);
      while (clock >= STEP) { clock -= STEP; rememberPositions(); session.tick(STEP); }
    }
    if (!playing) {
      aimTitle();
      if (!calm) view.yawTo = view.yaw += dt * 1.6;
      if (session.siege.phase !== 'attack') { const yaw = view.yaw; demo(); view.yaw = view.yawTo = yaw; }
    }
    updatePreview();
    inspect();
    if (playing) refresh();
    const running = session.siege.phase !== 'defeat' && !paused && !dialog && (playing || !calm);
    const restore = running && Controls.smooth !== false ? between(clamp(clock / STEP, 0, 1)) : null;
    try { view.render(calm && !playing ? 0 : dt); } finally { restore?.(); }
    soundscape(dt);
    typeStory(dt);
    if (playing && showMini) mini.draw(view, session, isNight(), dt);
  }

  // Made for PC: a phone or small touch screen is told so first, and may carry on anyway.
  {
    const small = Math.min(screen.width, screen.height) < 600 || matchMedia('(max-width: 759px)').matches;
    const touchOnly = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
    let seen = false;
    try { seen = sessionStorage.getItem('kutaraja.pc-ok') === '1'; } catch {}
    if ((small || touchOnly) && !seen) {
      $('pc-only').hidden = false;
      $('pc-go').focus();
      $('pc-go').onclick = () => { $('pc-only').hidden = true; try { sessionStorage.setItem('kutaraja.pc-ok', '1'); } catch {} };
    }
  }
  Sound.muted = Store.get('muted') === true;
  for (const k of VOLUMES) { const v = Store.get('vol-' + k); if (typeof v === 'number') Sound.volume(k, v); }
  applyLight();
  applyAccess();
  if (Store.get('lang') === 'en') setLanguage(true);
  view.setQuality(quality());
  loadModels();
  saved = hot?.save || Store.get('save');
  demo();
  offerResume();
  if (hot?.playing && saved) { try { const s = Session.load(saved); applyChapter(s, false); use(s, true); view.shift = [0, 0]; view.home(true); } catch { demo(); } }
  window.claude?.hot?.snapshot?.(() => ({ save: saved, playing }));
  window.kutaraja = { get session() { return session; }, get view() { return view; }, get state() { return { tool, drag, hover, plan, paused, speed, dialog, playing, square, rotated, tab }; }, get offset() { return (session.map.size - 64) >> 1; },
    /** For checks: shows a generated world without playing it. */
    look(seed, size, kind) { const s = new Session(seed, generateWorld(seed, size, kind)); view.show(s); return s; },
    /** Plugs in an online account service; see Account. */
    useAccount(adapter) { Account.adapter = adapter; paintHome(); }, profile: Profile, sound: Sound, models: ModelLibrary, between, loadModels: async (buffer, name = 'tes.glb') => applyModels(buffer, { kind: 'local', name }, await ModelLibrary.texturesOf(buffer)) };
  requestAnimationFrame(frame);
}
