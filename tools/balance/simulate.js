// Balance check for the story chapters and the war difficulties, run without a browser.
//
// Every chapter with fighting is played on its own map twice:
//   open    - no walls, only the troops the chapter gives: how hard the enemy presses (days until the keraton falls).
//   modest  - a plain brick ring with two gates and two towers, the same village, six soldiers: an average first castle.
//   castle  - the Benteng Contoh layout around the keraton, with its village and garrison: whether a sound castle holds.
// War chapters are also played at each war difficulty (mudah, sedang, sulit).
//
// Usage: node tools/balance/simulate.js [src-dir] [days] [chapter-id ...]
// Prints a table, and writes balance.json next to this file.
const fs = require('fs'), path = require('path'), vm = require('vm');
const [dir = path.join(__dirname, '..', '..', 'src'), daysArg = '36', ...only] = process.argv.slice(2);
const DAYS = +daysArg;
const files = ['core.js', 'world.js', 'village.js', 'nature.js', 'army.js', 'rivals.js', 'campaign.js', 'session.js', 'naval.js'];
const code = files.map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/^if \(typeof module.*\n/gm, '');
const sandbox = { console, Math, JSON };
vm.createContext(sandbox);
vm.runInContext(code + '\n;Object.assign(globalThis, { Session, CHAPTERS, generateWorld, DAY, rectOutline, rectFilled, straightLine });', sandbox);
const { Session, CHAPTERS, generateWorld, DAY, rectOutline, rectFilled, straightLine } = sandbox;

/** Where the keraton stands on the classic map, which the sample castle was drawn around. */
const HOME = (() => { const s = new Session(4); return [s.castle.keraton.x, s.castle.keraton.y]; })();

/** The Benteng Contoh castle and village (as on the title screen), moved to wherever this keraton stands. */
function referenceCastle(session, modest = false) {
  const { castle } = session, k = castle.keraton, ox = k.x - HOME[0], oy = k.y - HOME[1], n = session.map.size;
  castle.unlimited = true;
  const at = (x, y) => [x + ox, y + oy];
  const single = (kind, x, y) => { [x, y] = at(x, y); castle.commit(castle.planSingle(kind, x, y, castle.suggestRotation(x, y) ?? false)); };
  const line = (kind, cells) => castle.commit(castle.planLine(kind, cells));
  line('wall', rectOutline(...at(24, 24), ...at(37, 37)));
  single('gate', 31, 24); single('gate', 37, 31);
  if (modest) { single('tower', 24, 24); single('tower', 36, 36); single('stairs', 33, 25); }
  else castleWorks();
  function castleWorks() {
  for (const [x, y] of [[24, 24], [36, 24], [24, 36], [36, 36]]) single('tower', x, y);
  for (const [x, y] of [[28, 24], [36, 27], [34, 24], [30, 36], [24, 30]]) single('bastion', x, y);
  line('moat', straightLine(...at(21, 20), ...at(29, 20)));
  line('moat', straightLine(...at(33, 20), ...at(41, 20)));
  line('moat', straightLine(...at(41, 21), ...at(41, 29)));
  line('trap', rectFilled(...at(30, 20), ...at(32, 22)));
  single('bridge', 36, 20);
  single('stairs', 33, 25); single('stairs', 25, 27); single('stairs', 36, 34);
  }
  const near = (kind, tx, ty) => {
    let best = null;
    [tx, ty] = at(tx, ty);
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
  const kinds = modest ? ['tombak', 'tombak', 'tombak', 'tombak', 'panah', 'panah'] : ['tombak', 'tombak', 'tombak', 'tombak', 'bhayangkara', 'panah', 'panah', 'panah'];
  const guard = kinds.map((kind, i) => session.army.add(kind, ...at(29.5 + i % 4, 21.5 + (i >> 2)))), archers = modest ? 4 : 5;
  session.army.send(guard.slice(0, archers), ...at(modest ? 31 : 27, modest ? 26 : 22));
  session.army.send(guard.slice(archers), ...at(33, 24), 1);
  castle.unlimited = false; castle.history = [];
}

/** One chapter, set up as the game does (startChapter and applyChapter in app.js). */
function chapterSession(ch, level, setup) {
  const war = ch.mode === 'war' ? { lords: ch.lords, difficulty: level || ch.level || 'sedang', pace: ch.pace } : null;
  const s = new Session(ch.world.seed, generateWorld(ch.world.seed, ch.world.size, ch.world.kind, war ? war.lords.length : 0), ch.stock, war, { ...ch.leader });
  s.story = ch.id;
  s.peaceful = ch.mode === 'peace';
  s.siege.skin = ch.skin || null;
  if (ch.wait) s.siege.wait = ch.wait * DAY;
  if (ch.from) s.siege.wave = ch.from;
  if (ch.every) s.siege.on('cleared', () => { s.siege.wait = ch.every * DAY; });
  const k = s.castle.keraton;
  (ch.troops || []).forEach((kind, i) => s.army.add(kind, k.cx + (i % 4) - 1.5, k.cy + 3.5 + (i >> 2)));
  if (setup !== 'open') referenceCastle(s, setup === 'modest');
  return s;
}

function play(ch, level, setup) {
  const s = chapterSession(ch, level, setup), out = { chapter: ch.id, mode: ch.mode, level: ch.mode === 'war' ? level : '-', setup };
  let fell = null, cleared = 0, marches = 0, enemies = 0, firstAttack = null, lowest = 1;
  const soldiers0 = s.army.soldiers.length;
  s.siege.on('defeated', reason => { if (fell === null) fell = { day: s.village.day + s.village.clock / DAY, reason: reason || 'keraton' }; });
  s.siege.on('cleared', () => { cleared++; });
  for (const r of s.rivals) r.on('march', kinds => { marches++; enemies += kinds.length; if (firstAttack === null) firstAttack = s.village.day; });
  const waveSizes = [];
  let lastWave = s.siege.wave;
  const steps = DAYS * DAY * 30;
  for (let i = 0; i < steps && fell === null; i++) {
    s.tick(1 / 30);
    if (s.siege.wave !== lastWave) { lastWave = s.siege.wave; waveSizes.push(s.siege.attackers.length + s.siege.queue.length); if (firstAttack === null) firstAttack = s.village.day; }
    if (i % 30 === 0) lowest = Math.min(lowest, s.castle.keraton.hp / s.castle.keraton.def.hp);
  }
  Object.assign(out, {
    fell: fell ? +fell.day.toFixed(1) : null, reason: fell?.reason || '', firstAttack, waves: cleared, marches, enemies,
    waveSizes: waveSizes.slice(0, 6).join('/'), keraton: Math.round(lowest * 100), lost: soldiers0 + s.army.soldiers.length ? Math.max(0, soldiers0 - s.army.soldiers.length) : 0,
    pop: s.village.people.length
  });
  return out;
}

const rows = [];
for (const ch of CHAPTERS) {
  if (ch.mode === 'peace' || (only.length && !only.includes(ch.id))) continue;
  const levels = ch.mode === 'war' ? ['mudah', 'sedang', 'sulit'] : [null];
  for (const level of levels) for (const setup of ['open', 'modest', 'castle']) {
    const t = Date.now(), row = play(ch, level, setup);
    row.ms = Date.now() - t;
    rows.push(row);
    console.log([row.chapter.padEnd(9), (ch.level === level ? '*' : ' ') + String(row.level).padEnd(7), row.setup.padEnd(6), 'fell ' + String(row.fell ?? '-').padStart(5) + (row.reason === 'ruler' ? 'r' : row.fell ? 'k' : ' '), 'first ' + String(row.firstAttack ?? '-').padStart(3), 'waves ' + row.waves, 'marches ' + row.marches, 'enemies ' + String(row.enemies).padStart(3), 'sizes ' + (row.waveSizes || '-'), 'keraton ' + row.keraton + '%', 'pop ' + row.pop, (row.ms / 1000).toFixed(1) + 's'].join('  '));
  }
}
fs.writeFileSync(path.join(__dirname, 'balance.json'), JSON.stringify({ days: DAYS, rows }, null, 1));
