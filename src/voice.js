// ---------- Spoken lines: what the advisor and the story figures say aloud. No DOM.
// Each id is one recording, audio/voice/<id>.mp3. A recording is used once its id is listed in audio/voice/voices.json
// (tools/voice/manifest.py writes that list from the files present). Until then the text shows without sound.
// tools/voice/naskah.js turns this list and the chapter events into the recording script, docs/naskah-suara.md.

/** who: the speaker (see VOICE_PEOPLE). when: where the line plays. say: the line to record and show. tone: a note for the actor. */
const VOICE = {
  // The tutorial: the advisor guides a new ruler.
  'tutor-halo': { who: 'penasihat', when: 'Tutorial, langkah 1', say: 'Sembah bakti, Gusti. Hamba penasihat keraton. Izinkan hamba menunjukkan cara membangun dan mempertahankan kastel.', tone: 'hangat, penuh hormat' },
  'tutor-kamera': { who: 'penasihat', when: 'Tutorial, kamera', say: 'Tengoklah wilayah Gusti. Seret tanah kosong atau tekan W, A, S, D untuk bergeser. Seret dengan klik kanan untuk memutar, dan putar roda tetikus untuk mendekat.', tone: 'tenang, menjelaskan' },
  'tutor-industri': { who: 'penasihat', when: 'Tutorial, kayu', say: 'Segala bangunan butuh kayu. Bukalah tab Industri.', tone: 'mantap' },
  'tutor-penebang': { who: 'penasihat', when: 'Tutorial, penebang', say: 'Pilih Penebang kayu, lalu letakkan di dekat pepohonan.', tone: 'mantap' },
  'tutor-tani': { who: 'penasihat', when: 'Tutorial, pangan', say: 'Rakyat perlu makan. Di tab Pangan, dirikan pondok tani di dekat tanah subur.', tone: 'peduli' },
  'tutor-rumah': { who: 'penasihat', when: 'Tutorial, rumah', say: 'Rumah menampung warga baru. Bangunlah satu di tab Kota.', tone: 'ringan' },
  'tutor-lumbung': { who: 'penasihat', when: 'Tutorial, lumbung', say: 'Lumbung menyimpan hasil panen. Letakkan di dekat sawah agar pekerja tak berjalan jauh. Ada di tab Industri.', tone: 'menjelaskan' },
  'tutor-tembok': { who: 'penasihat', when: 'Tutorial, tembok', say: 'Kini pertahanan. Di tab Benteng, pilih Tembok lalu seret satu garis panjang di depan keraton.', tone: 'serius' },
  'tutor-gapura': { who: 'penasihat', when: 'Tutorial, gapura', say: 'Tembok tanpa pintu mengurung rakyat sendiri. Pasang gapura pada tembok itu.', tone: 'sedikit jenaka' },
  'tutor-menara': { who: 'penasihat', when: 'Tutorial, menara', say: 'Tembok hanya menahan. Menara panah yang melawan. Pasang satu menara.', tone: 'serius' },
  'tutor-barak': { who: 'penasihat', when: 'Tutorial, barak', say: 'Prajurit ditempa di barak. Buka tab Militer dan dirikan barak.', tone: 'tegas' },
  'tutor-latih': { who: 'penasihat', when: 'Tutorial, prajurit', say: 'Latihlah dua prajurit tombak dari warga yang menganggur.', tone: 'tegas' },
  'tutor-serbu': { who: 'penasihat', when: 'Tutorial, serangan', say: 'Gusti, penyerbu terlihat di cakrawala! Tekan Hadapi sekarang bila sudah siap.', tone: 'waspada, mendesak' },
  'tutor-bertahan': { who: 'penasihat', when: 'Tutorial, bertahan', say: 'Pilih prajurit dengan klik, lalu klik musuh untuk menyerang. Pertahankan keraton!', tone: 'bersemangat' },
  'tutor-selesai': { who: 'penasihat', when: 'Tutorial, selesai', say: 'Luar biasa, Gusti! Kastel berdiri dan musuh mundur. Kini Gusti siap menulis kisah Wilwatikta.', tone: 'bangga, lega' },

  // The scribe's advice, spoken by the advisor (matched to the advice text in ADVICE_VOICE).
  'saran-senjata': { who: 'penasihat', when: 'Saran: ada barak tetapi belum ada gudang senjata', say: 'Prajurit butuh senjata, Gusti. Dirikan gudang senjata dan pande tombak.', tone: 'menyarankan' },
  'saran-gapura': { who: 'penasihat', when: 'Saran: pekerja terhalang tembok', say: 'Pekerja terhalang tembok. Pasanglah gapura supaya mereka bisa lewat.', tone: 'menyarankan' },
  'saran-pangan': { who: 'penasihat', when: 'Saran: pangan hampir habis', say: 'Gusti, pangan hampir habis! Tambah pondok tani, kebun buah, atau nelayan.', tone: 'cemas' },
  'saran-ragam': { who: 'penasihat', when: 'Saran: makanan kurang beragam', say: 'Rakyat bosan makan nasi saja. Kebun buah atau nelayan akan menyenangkan mereka.', tone: 'ringan' },
  'saran-pergi': { who: 'penasihat', when: 'Saran: kepuasan turun', say: 'Warga mulai pergi, Gusti. Turunkan pajak atau tambah ransum.', tone: 'prihatin' },
  'saran-mulai': { who: 'penasihat', when: 'Saran: belum ada pondok tani', say: 'Hidupi kampung dahulu. Bangun pondok tani, lalu rumah warga.', tone: 'menyarankan' },
  'saran-kerja': { who: 'penasihat', when: 'Saran: tempat kerja kosong', say: 'Ada tempat kerja yang kosong. Bangun rumah supaya warga bertambah.', tone: 'menyarankan' },
  'saran-terbuka': { who: 'penasihat', when: 'Saran: musuh dekat, benteng terbuka', say: 'Musuh sebentar lagi tiba dan benteng kita masih terbuka!', tone: 'mendesak' },
  'saran-lumbung': { who: 'penasihat', when: 'Saran: belum ada lumbung', say: 'Bangunlah lumbung di dekat tempat kerja supaya setoran lebih cepat.', tone: 'menyarankan' },
  'saran-menara': { who: 'penasihat', when: 'Saran: belum ada menara', say: 'Tembok hanya menahan musuh. Pasang menara panah untuk melawan.', tone: 'menyarankan' },
  'saran-gelombang': { who: 'penasihat', when: 'Saran: gelombang berikutnya membawa pasukan khusus', say: 'Gelombang berikutnya membawa pasukan khusus. Perhatikan jalur mereka.', tone: 'waspada' },
  'saran-serbu': { who: 'penasihat', when: 'Saran: pasukan sudah cukup untuk menyerbu', say: 'Pasukan kita sudah cukup, Gusti. Pilih prajurit lalu klik bangunan lawan untuk menyerbu.', tone: 'bersemangat' },
  'saran-tangga': { who: 'penasihat', when: 'Saran: belum ada tangga tembok', say: 'Pasang tangga di sisi dalam tembok supaya prajurit bisa naik.', tone: 'menyarankan' },
  'saran-barak': { who: 'penasihat', when: 'Saran: belum ada barak', say: 'Dirikan barak. Pasukan bisa menjaga sawah dari pembakar.', tone: 'menyarankan' },
  'saran-latih': { who: 'penasihat', when: 'Saran: barak kosong', say: 'Latihlah warga yang menganggur menjadi prajurit.', tone: 'menyarankan' },
  'saran-wayang': { who: 'penasihat', when: 'Saran: kampung ramai tanpa panggung', say: 'Kampung makin ramai. Panggung wayang akan menjaga rakyat tetap puas.', tone: 'ringan' },

  // Alerts during play.
  'seru-gelombang': { who: 'penasihat', when: 'Gelombang penyerbu datang', say: 'Musuh datang! Semua ke pos masing-masing!', tone: 'lantang' },
  'seru-kabar': { who: 'penasihat', when: 'Kerajaan lawan menghimpun pasukan', say: 'Gusti, telik sandi melapor: kerajaan lawan menghimpun pasukan.', tone: 'waspada, pelan' },
  'seru-serang': { who: 'penasihat', when: 'Kerajaan lawan menyerang', say: 'Pasukan lawan bergerak menyerang kita!', tone: 'lantang' },
  'seru-mundur': { who: 'penasihat', when: 'Serangan dipukul mundur', say: 'Musuh dipukul mundur! Jaya Wilwatikta!', tone: 'gembira' },
  'seru-jatuh': { who: 'penasihat', when: 'Keraton lawan jatuh', say: 'Keraton lawan telah jatuh, Gusti! Mereka takluk.', tone: 'gembira, khidmat' },
  'seru-tembok': { who: 'penasihat', when: 'Musuh naik ke tembok', say: 'Musuh naik ke tembok!', tone: 'lantang, cepat' },
  'seru-pergi': { who: 'penasihat', when: 'Warga pergi', say: 'Seorang warga pergi karena tidak puas.', tone: 'prihatin' },
  'seru-jarah': { who: 'penasihat', when: 'Lumbung dijarah', say: 'Lumbung kita dijarah!', tone: 'marah' },
  'seru-kas': { who: 'penasihat', when: 'Kas kosong', say: 'Kas kosong, Gusti. Prajurit pulang karena tidak diupah.', tone: 'cemas' },
  'seru-hujan': { who: 'penasihat', when: 'Musim hujan tiba', say: 'Musim hujan tiba. Sawah lebih subur.', tone: 'tenang' },
  'seru-kemarau': { who: 'penasihat', when: 'Kemarau tiba', say: 'Kemarau tiba. Panen padi akan berkurang.', tone: 'tenang' },
  'seru-menang': { who: 'dalang', when: 'Kemenangan', say: 'Kemenangan! Nama Wilwatikta harum sampai ke seberang lautan.', tone: 'agung' },
  'seru-kalah': { who: 'dalang', when: 'Kekalahan', say: 'Keraton jatuh. Wilwatikta berduka.', tone: 'sedih, pelan' }
};

/** The speakers, with a note for casting. Chapter events use the story figures of campaign.js. */
const VOICE_PEOPLE = {
  penasihat: 'Ki Penasihat, abdi keraton yang memandu pemain: lelaki dewasa, berwibawa, hormat kepada pemimpinnya',
  dalang: 'Ki Dalang, pencerita: suara wayang, berirama, agak berat',
  wijaya: 'Raden Wijaya: muda, tegas, cerdik',
  raja: 'Raja yang sedang memimpin: agung, tenang',
  ratu: 'Ratu yang sedang memimpin: agung, tegas',
  patih: 'Gajah Mada (atau patih babak itu): lantang, penuh tekad',
  musuh: 'Pemimpin lawan: angkuh, mengancam',
  tartar: 'Panglima Yuan: asing, kaku',
  rakyat: 'Rakyat: sederhana, polos',
  pendeta: 'Mpu Prapanca: pujangga, lembut'
};

/** The advisor line for each kind of advice, by how the advice text begins. */
const ADVICE_VOICE = [
  ['saran-senjata', 'Prajurit butuh senjata'], ['saran-gapura', 'Pekerja terhalang'], ['saran-pangan', 'Pangan hampir habis'],
  ['saran-ragam', 'Rakyat bosan'], ['saran-pergi', 'Warga mulai pergi'], ['saran-mulai', 'Hidupi kampung'],
  ['saran-kerja', 'Ada tempat kerja'], ['saran-terbuka', 'Musuh sebentar lagi'], ['saran-lumbung', 'Bangun lumbung'],
  ['saran-menara', 'Tembok hanya menahan'], ['saran-gelombang', 'Gelombang berikutnya'], ['saran-serbu', 'Pilih prajurit lalu klik bangunan lawan'],
  ['saran-tangga', 'Pasang tangga'], ['saran-barak', 'Dirikan barak'], ['saran-latih', 'Latih warga'], ['saran-wayang', 'Kampung makin ramai']
];
const adviceVoice = text => (text && ADVICE_VOICE.find(([, start]) => text.startsWith(start))?.[0]) || null;

if (typeof module !== 'undefined') module.exports = { VOICE, VOICE_PEOPLE, ADVICE_VOICE, adviceVoice };
