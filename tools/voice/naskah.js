// Writes the recording script for the spoken lines: docs/naskah-suara.md.
// Usage: node tools/voice/naskah.js [src-dir] [out.md]
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..', '..');
const [dir = path.join(root, 'src'), out = path.join(root, 'docs', 'naskah-suara.md')] = process.argv.slice(2);
const files = ['core.js', 'world.js', 'village.js', 'nature.js', 'army.js', 'rivals.js', 'campaign.js', 'voice.js'];
const code = files.map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/^if \(typeof module.*\n/gm, '');
const sandbox = { console, Math, JSON };
vm.createContext(sandbox);
vm.runInContext(code + '\n;Object.assign(globalThis, { CHAPTERS, VOICE, VOICE_PEOPLE, LORDS, SKINS });', sandbox);
const { CHAPTERS, VOICE, VOICE_PEOPLE, LORDS, SKINS } = sandbox;

/** As figureNames in app.js: who each wayang figure is in a chapter. */
const names = ch => ({ dalang: 'Ki Dalang', wijaya: 'Raden Wijaya', raja: `${ch.leader.title} ${ch.leader.name}`, ratu: `${ch.leader.title} ${ch.leader.name}`, patih: 'Gajah Mada', musuh: ch.mode === 'war' ? LORDS[ch.lords[0]].title + ' ' + LORDS[ch.lords[0]].name : ch.skin ? SKINS[ch.skin].name[0].toUpperCase() + SKINS[ch.skin].name.slice(1) : 'Musuh', tartar: 'Panglima Yuan', rakyat: 'Rakyat', pendeta: 'Mpu Prapanca', ...ch.names });
const cell = s => String(s).replaceAll('|', '\\|');
const speaker = who => ({ penasihat: 'Ki Penasihat', dalang: 'Ki Dalang' }[who] || who);
const table = rows => ['| Berkas | Pembicara | Kapan | Naskah | Arahan |', '|---|---|---|---|---|', ...rows.map(r => '| ' + r.map(cell).join(' | ') + ' |')].join('\n');
const section = (title, prefix) => `## ${title}\n\n` + table(Object.entries(VOICE).filter(([id]) => id.startsWith(prefix)).map(([id, l]) => [`\`${id}.mp3\``, speaker(l.who), l.when, l.say, l.tone]));

const total = Object.keys(VOICE).length + CHAPTERS.reduce((n, ch) => n + (ch.events || []).length, 0);
const md = `# Naskah suara: Stronghold: Nusantara

Daftar ini dibuat otomatis dari \`src/voice.js\` dan peristiwa babak di \`src/campaign.js\` (\`node tools/voice/naskah.js\`). Jumlahnya ${total} kalimat. Kalimat tutorial dan peristiwa babak sama persis dengan teks di layar; saran dan seruan adalah versi ucapan yang lebih pendek dari teks di layar.

## Cara merekam dan memasang

1. Rekam setiap kalimat sebagai satu berkas. Beri jeda hening paling lama seperempat detik di awal dan akhir.
2. Simpan sebagai MP3, mono, 44,1 kHz, 128 sampai 192 kbps. Samakan kerasnya, sekitar -16 LUFS dengan puncak di bawah -1 dBTP.
3. Beri nama persis seperti kolom Berkas, lalu taruh di \`public/audio/voice/\`.
4. Jalankan \`python3 tools/voice/manifest.py\`. Skrip ini menulis \`public/audio/voice/voices.json\`, daftar rekaman yang dipakai game.
5. Commit dan push. Kalimat yang belum direkam tetap tampil sebagai teks tanpa suara, jadi rekaman boleh dicicil.

Saat seseorang berbicara, musik melembut sendiri. Volumenya diatur di Pengaturan → Suara → *Suara penasihat*.

## Para pembicara

${Object.entries(VOICE_PEOPLE).map(([k, v]) => `- **${k}**: ${v}`).join('\n')}

${section('Tutorial', 'tutor-')}

${section('Saran juru tulis (dibacakan penasihat)', 'saran-')}

${section('Seruan saat bermain', 'seru-')}

## Peristiwa babak

Setiap babak Kisah Wilwatikta punya peristiwa di tengah permainan. Nama pembicara mengikuti babaknya.

${CHAPTERS.filter(ch => ch.events?.length).map(ch => `### ${ch.title}, ${ch.year}\n\n` + table(ch.events.map((e, i) => [`\`babak-${ch.id}-${i + 1}.mp3\``, names(ch)[e.who] || e.who, Object.entries(e.when).map(([k, v]) => ({ day: `hari ${v}`, wave: `setelah gelombang ${v}`, march: `serangan lawan ke-${v}`, pop: `warga ${v}`, army: `prajurit ${v}` }[k])).join(', '), e.say, e.who === 'dalang' ? 'bercerita' : 'dalam peran']))).join('\n\n')}

## Rekaman gamelan (pilihan)

Gamelan di musik saat ini disintesis. Rekaman asli bisa menggantikannya lewat \`tools/audio\`: satu pukulan per nada (saron, demung, bonang, kenong, kempul, gong ageng) dan beberapa pukulan kendang (dhah, tak, tung, ket). Formatnya WAV 48 kHz, dengan dengung yang dibiarkan habis.
`;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, md);
console.log(`${total} lines -> ${out}`);
