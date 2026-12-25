// ---------- The story: Jejak Wilwatikta, twelve chapters from the clearing of Tarik (1292) to the fall (1478).
// Data only, plus the goal checks; no DOM. Each chapter sets up a Session and says what wins it.

/** Armies that are not rival kingdoms: their waves wear these colours. */
const SKINS = {
  tartar: { name: 'pasukan Tartar', colors: ['#2e4a7d', '#d9b23a'] },
  kuti: { name: 'pasukan Ra Kuti', colors: ['#6e2b2b', '#cbb68a'] },
  girindra: { name: 'pasukan Girindrawardhana', colors: ['#3d3d3d', '#b8862e'] }
};

/**
 * Goal kinds. Each returns [have, need, label]; a goal is met when have >= need.
 * n is the target; k an extra key (a building kind or a good).
 */
const GOALS = {
  pop: (s, n) => [s.village.population, n, 'Warga'],
  gold: (s, n) => [Math.floor(s.castle.stock.gold), n, 'Kepeng di kas'],
  food: (s, n) => [Math.floor(s.village.food), n, 'Pangan di lumbung'],
  build: (s, n, k) => [s.castle.structures.filter(b => b.kind === k).length, n, DEFS[k].name],
  closed: s => [s.enclosure.closed ? 1 : 0, 1, 'Keraton dikelilingi tembok'],
  army: (s, n) => [s.army.soldiers.filter(x => !x.def.ruler).length, n, 'Prajurit terlatih'],
  mood: (s, n) => [Math.round(s.village.mood), n, 'Popularitas'],
  waves: (s, n) => [s.siege.wave - (s.siege.phase === 'attack' ? 1 : 0), n, 'Gelombang ditahan'],
  subdue: s => [s.rivals.filter(r => r.fallen).length, s.rivals.length, 'Kerajaan ditundukkan'],
  day: (s, n) => [s.village.day, n, 'Hari bertahan'],
  goods: (s, n, k) => [Math.floor(s.village.goods[k] || 0), n, `${k[0].toUpperCase()}${k.slice(1)} di gudang`],
  foods: (s, n) => [FOODS.filter(([k]) => s.village[k] >= 1).length, n, 'Jenis pangan']
};

/**
 * The chapters. Fields:
 *   id, year, title, place, at: [x, y] on the trail map (0..1000, 0..500), leader: { name, title, female }
 *   world: { kind, size, seed }, mode: 'peace' (no attacks) | 'waves' (attack waves) | 'war' (rival kingdoms)
 *   lords (war), level (war difficulty), pace (war: below 1 the rivals march sooner and more often),
 *   skin (waves), wait (days before the first wave), every (days between waves),
 *   from (waves already behind, so the first one comes stronger), stock, troops (soldiers at the start), names (speakers)
 *   goals: [[kind, n, k]], brief: one paragraph for the trail, scene: lines for the wayang screen, after: the closing line
 *   events: what happens during the chapter, each once: { when, who, say, do }
 *     when: { day } | { wave } (waves beaten) | { march } (rival attacks) | { pop } | { army } (soldiers)
 *     who: a figure as in scene lines; say: the line (also recorded as audio/voice/babak-<id>-<n>.mp3)
 *     do: { gold, wood, brick, food, people, troops: [kinds], mood, hurry } (hurry: the next attack comes within a day)
 * Scene lines: [who, text], who is 'dalang' (narration) or a figure from FIGURES, with 'L' or 'R' for the side.
 */
const CHAPTERS = [
  {
    id: 'tarik', year: 1292, title: 'Alas Tarik', place: 'Hutan Tarik, tepi Brantas', at: [350, 204],
    names: { rakyat: 'Pembuka hutan' },
    leader: { name: 'Raden Wijaya', title: 'Raden' }, world: { kind: 'lembah', size: 96, seed: 1292 }, mode: 'peace',
    stock: { wood: 160, brick: 120, gold: 120 },
    events: [
      { when: { day: 3 }, who: 'dalang', say: 'Arya Wiraraja mengirim orang-orang Madura untuk membantu membuka hutan Tarik.', do: { people: 4 } },
      { when: { pop: 16 }, who: 'rakyat', say: 'Paduka, panen pertama berhasil! Sebagian kami persembahkan untuk kas keraton.', do: { gold: 40 } }
    ],
    goals: [['pop', 24], ['build', 3, 'farm'], ['build', 1, 'store'], ['gold', 220]],
    brief: 'Singhasari runtuh. Dengan restu Jayakatwang, Raden Wijaya membuka hutan Tarik di tepi Brantas. Buah maja yang dimakan para pembuka hutan terasa pahit: dari situ lahir nama Majapahit.',
    scene: [
      ['dalang', 'Tahun 1292. Kertanagara, raja terakhir Singhasari, gugur diserbu Jayakatwang dari Gelang-gelang. Menantunya, Raden Wijaya, selamat dan menyeberang ke Madura.'],
      ['wijaya:L', 'Arya Wiraraja menasihatiku: mohon ampun kepada Jayakatwang, lalu minta tanah di hutan Tarik. Di sana kita bangun kekuatan diam-diam.'],
      ['rakyat:R', 'Paduka, buah di hutan ini pahit sekali. Buah maja yang pahit.'],
      ['wijaya:L', 'Maka desa ini kita namai Majapahit. Tebang hutan, buka sawah, dirikan lumbung. Kelak namanya akan terdengar sampai ke seberang lautan.'],
      ['dalang', 'Bangun desa yang makmur. Belum ada musuh yang datang; waktunya membangun.']
    ],
    after: 'Desa Majapahit tumbuh. Orang-orang Madura dan pelarian Singhasari berdatangan ke Tarik.'
  },
  {
    id: 'daha', year: 1293, title: 'Runtuhnya Daha', place: 'Daha (Kadiri)', at: [252, 284],
    names: { musuh: 'Jayakatwang' },
    leader: { name: 'Raden Wijaya', title: 'Raden' }, world: { kind: 'lembah', size: 128, seed: 12931 }, mode: 'war', lords: ['daha'], level: 'mudah',
    events: [
      { when: { day: 5 }, who: 'tartar', say: 'Kaisar Kubilai mengutus kami menghukum raja Jawa. Tunjukkan jalan ke Daha, kami bantu dengan pasukan.', do: { troops: ['tombak', 'tombak', 'panah', 'panah'] } },
      { when: { march: 1 }, who: 'wijaya', say: 'Jayakatwang sudah mencium rencana kita. Tahan serangannya di balik tembok!' }
    ],
    goals: [['subdue']],
    brief: 'Pasukan Yuan mendarat untuk menghukum Kertanagara, yang sudah wafat. Raden Wijaya bersekutu dengan mereka untuk menumbangkan Jayakatwang di Daha.',
    scene: [
      ['dalang', 'Awal 1293. Kapal-kapal Kubilai Khan tiba di pantai utara Jawa, datang menuntut Kertanagara yang dulu menghina utusannya.'],
      ['wijaya:L', 'Kertanagara sudah tiada. Yang kalian cari kini duduk di Daha. Bantu kami, dan kami tunjukkan jalannya.'],
      ['tartar:R', 'Kami datang untuk menghukum raja Jawa. Siapa pun dia, pasukan Yuan akan menundukkannya.'],
      ['musuh:R', 'Wijaya yang dulu bersujud kepadaku kini membawa orang asing. Daha tidak akan jatuh!'],
      ['dalang', 'Rebut keraton Daha. Kalahkan Jayakatwang yang berjaga di depan keratonnya.']
    ],
    after: 'Daha jatuh dan Jayakatwang ditawan. Tetapi sekutu dari seberang lautan belum pulang.'
  },
  {
    id: 'tartar', year: 1293, title: 'Mengusir Tartar', place: 'Ujung Galuh, muara Kali Mas', at: [396, 164],
    every: 9,
    leader: { name: 'Raden Wijaya', title: 'Raden' }, world: { kind: 'pesisir', size: 128, seed: 12932 }, mode: 'waves', skin: 'tartar', wait: 12,
    stock: { wood: 200, brick: 220, gold: 160 },
    events: [
      { when: { wave: 1 }, who: 'wijaya', say: 'Pasukan Tartar terkejut. Rampasan dari perkemahan mereka kita bagikan.', do: { gold: 60 } },
      { when: { day: 20 }, who: 'dalang', say: 'Angin muson segera berbalik. Tartar tergesa ingin pulang dan menyerang lebih cepat.', do: { hurry: true } }
    ],
    goals: [['waves', 4]],
    brief: 'Setelah Daha jatuh, Raden Wijaya berbalik melawan pasukan Yuan. Pasukan Tartar terdesak ke pantai dan akhirnya berlayar pulang.',
    scene: [
      ['dalang', 'Pasukan Yuan menunggu upeti yang dijanjikan. Raden Wijaya meminta izin pulang ke Majapahit untuk menyiapkannya, dikawal dua ratus prajurit Tartar.'],
      ['wijaya:L', 'Upeti untuk mereka adalah ujung tombak kita. Sergap pengawal itu, lalu hadang pasukan mereka di jalan menuju pantai.'],
      ['tartar:R', 'Pengkhianat! Pasukan Yuan tidak pernah kalah di daratan.'],
      ['dalang', 'Tahan empat gelombang pasukan Tartar sampai mereka lari ke kapal di Ujung Galuh.']
    ],
    after: 'Pasukan Yuan naik ke kapal dan berlayar pulang. Pada bulan Kartika 1215 Saka, Raden Wijaya dinobatkan sebagai Kertarajasa Jayawardhana.'
  },
  {
    id: 'tuban', year: 1295, title: 'Tuban Membara', place: 'Tuban', at: [260, 100],
    names: { wijaya: 'Sri Kertarajasa' },
    leader: { name: 'Kertarajasa', title: 'Sri' }, world: { kind: 'pesisir', size: 128, seed: 1295 }, mode: 'war', lords: ['tuban'], level: 'sedang',
    events: [
      { when: { day: 5 }, who: 'dalang', say: 'Ranggalawe kecewa tidak diangkat menjadi patih. Pasukannya membakar desa di perbatasan.', do: { hurry: true } },
      { when: { march: 2 }, who: 'raja', say: 'Pasukan dari kota raja telah tiba. Api di Tuban harus dipadamkan sebelum menjalar.', do: { troops: ['bhayangkara', 'tombak', 'tombak'] } }
    ],
    goals: [['subdue']],
    brief: 'Ranggalawe, adipati Tuban dan sahabat lama sang raja, kecewa karena jabatan patih diberikan kepada Nambi. Ia mengangkat senjata.',
    scene: [
      ['dalang', 'Tahun 1295. Jabatan rakryan patih jatuh kepada Nambi. Di Tuban, Ranggalawe yang berjasa besar di Tarik merasa dilangkahi.'],
      ['musuh:R', 'Nambi tak pernah memanggul senjata di Tarik! Kalau Paduka tak mau mendengar, biar tombak Tuban yang bicara.'],
      ['wijaya:L', 'Ranggalawe, saudaraku. Aku tak ingin melawanmu, tetapi kerajaan tak boleh terbelah.'],
      ['dalang', 'Tundukkan Tuban. Ranggalawe menyerang cepat dan membakar kampung; jaga warga Anda.']
    ],
    after: 'Ranggalawe gugur di tepi Sungai Tambak Beras. Pemberontakan pertama Majapahit berakhir dengan duka.'
  },
  {
    id: 'lamajang', year: 1316, title: 'Lamajang', place: 'Lamajang', at: [494, 346],
    leader: { name: 'Jayanegara', title: 'Sri' }, world: { kind: 'gunung', size: 128, seed: 1316 }, mode: 'war', lords: ['lamajang'], level: 'sedang', pace: .75,
    events: [
      { when: { day: 8 }, who: 'dalang', say: 'Mahapati berbisik di telinga raja. Fitnah menyebar dan warga gelisah.', do: { mood: -10 } },
      { when: { march: 1 }, who: 'dalang', say: 'Nambi membawa pelontar batu. Tukang bata dari kota raja datang membantu memperbaiki tembok.', do: { brick: 80 } }
    ],
    goals: [['subdue']],
    brief: 'Kertarajasa telah wafat. Di masa putranya, Jayanegara, fitnah merebak dan patih Nambi bertahan di Lamajang.',
    scene: [
      ['dalang', 'Tahun 1316. Kertarajasa telah wafat, putranya Jayanegara bertakhta. Bisik-bisik Mahapati menuduh Nambi hendak memberontak.'],
      ['musuh:R', 'Aku hanya pulang menjenguk ayahku yang wafat di Lamajang. Tapi bila Majapahit datang membawa pasukan, Lamajang akan bertahan.'],
      ['raja:L', 'Benteng Lamajang harus runtuh sebelum yang lain ikut membangkang.'],
      ['dalang', 'Nambi rajin membangun menara dan membawa pelontar batu. Rebut keratonnya.']
    ],
    after: 'Lamajang jatuh. Belakangan orang tahu tuduhan itu fitnah Mahapati, tetapi Nambi sudah gugur.'
  },
  {
    id: 'badander', year: 1319, title: 'Badander', place: 'Badander (Dander, Bojonegoro)', at: [220, 170],
    names: { musuh: 'Ra Kuti' }, every: 7,
    leader: { name: 'Jayanegara', title: 'Sri' }, world: { kind: 'lembah', size: 96, seed: 1319 }, mode: 'waves', skin: 'kuti', wait: 6, from: 1,
    stock: { wood: 160, brick: 260, gold: 260 }, troops: ['bhayangkara', 'bhayangkara', 'bhayangkara', 'bhayangkara', 'bhayangkara', 'panah', 'panah'],
    events: [
      { when: { wave: 1 }, who: 'patih', say: 'Hamba Gajah Mada. Selama Paduka di Badander, para Bhayangkara menjaga setiap pintu.', do: { troops: ['bhayangkara', 'bhayangkara'] } },
      { when: { wave: 2 }, who: 'dalang', say: 'Kabar dari ibu kota: Ra Kuti mulai dibenci rakyat. Para bekel diam-diam mengirim perbekalan.', do: { gold: 80, food: 40 } }
    ],
    goals: [['waves', 3]],
    brief: 'Ra Kuti merebut ibu kota. Gajah Mada, bekel pasukan Bhayangkara, membawa Jayanegara mengungsi ke desa Badander.',
    scene: [
      ['dalang', 'Tahun 1319. Ra Kuti, salah satu dharmaputra, menyerbu keraton. Jayanegara lolos lewat pintu belakang.'],
      ['patih:R', 'Hamba Gajah Mada, bekel Bhayangkara. Lima belas prajurit kami akan mengawal Paduka ke Badander.'],
      ['raja:L', 'Bila mereka menemukan kita, tamatlah Majapahit.'],
      ['musuh:R', 'Cari raja itu sampai ke lubang tikus!'],
      ['dalang', 'Bertahan dari tiga gelombang pasukan Kuti. Raja tidak boleh gugur.']
    ],
    after: 'Gajah Mada menyelinap kembali ke ibu kota, menghimpun para pembesar, dan Ra Kuti ditumpas. Namanya mulai dikenal.'
  },
  {
    id: 'sadeng', year: 1331, title: 'Sadeng dan Keta', place: 'Sadeng, pesisir selatan', at: [550, 386],
    leader: { name: 'Tribhuwana Tunggadewi', title: 'Sri Maharani', female: true }, world: { kind: 'sabana', size: 160, seed: 1331 }, mode: 'war', lords: ['sadeng', 'keta'], level: 'sedang',
    events: [
      { when: { day: 8 }, who: 'dalang', say: 'Ra Kembar mendahului perintah dan menyerbu sendirian. Sadeng dan Keta murka.', do: { hurry: true } },
      { when: { march: 3 }, who: 'ratu', say: 'Aku sendiri yang akan memimpin pasukan ke Sadeng!', do: { troops: ['tombak', 'tombak', 'panah', 'panah'] } }
    ],
    goals: [['subdue']],
    brief: 'Sadeng dan Keta memberontak. Ratu Tribhuwana Tunggadewi sendiri memimpin pasukan ke medan perang.',
    scene: [
      ['dalang', 'Tahun 1331. Jayanegara telah wafat. Takhta dipegang putri Kertarajasa, Tribhuwana Tunggadewi, dengan Gajah Mada sebagai patih.'],
      ['ratu:L', 'Sadeng di selatan dan Keta di utara menolak tunduk. Siapkan pasukan; aku sendiri yang memimpin.'],
      ['patih:R', 'Hamba akan berada di sisi Paduka, di depan barisan.'],
      ['dalang', 'Tundukkan kedua kerajaan. Bila sang Ratu gugur, semuanya sia-sia.']
    ],
    after: 'Sadeng dan Keta takluk. Kewibawaan Majapahit kembali tegak di ujung timur Jawa.'
  },
  {
    id: 'palapa', year: 1336, title: 'Sumpah Palapa', place: 'Trowulan', at: [296, 226],
    names: { rakyat: 'Seorang pembesar' },
    leader: { name: 'Tribhuwana Tunggadewi', title: 'Sri Maharani', female: true }, world: { kind: 'lembah', size: 128, seed: 1336 }, mode: 'peace',
    stock: { wood: 300, brick: 300, gold: 200 },
    events: [
      { when: { day: 5 }, who: 'patih', say: 'Hamba bersumpah tidak akan menikmati palapa sebelum Nusantara bersatu!', do: { mood: 10 } },
      { when: { army: 8 }, who: 'dalang', say: 'Para adipati dari pesisir mengirim upeti, tanda setia kepada Wilwatikta.', do: { gold: 100 } }
    ],
    goals: [['pop', 50], ['army', 16], ['gold', 500], ['build', 1, 'pendopo']],
    brief: 'Di hadapan ratu dan para pembesar, Gajah Mada bersumpah tidak akan menikmati palapa sebelum Nusantara bersatu.',
    scene: [
      ['dalang', 'Tahun 1336. Di paseban Majapahit, Gajah Mada diangkat menjadi mahapatih amangkubhumi.'],
      ['patih:R', 'Lamun huwus kalah Nusantara, isun amukti palapa. Sebelum Gurun, Seran, Tanjungpura, Haru, Pahang, Dompo, Bali, Sunda, Palembang, dan Tumasik tunduk, hamba tak akan beristirahat.'],
      ['rakyat:L', 'Banyak yang menertawakan sumpah itu, Paduka.'],
      ['ratu:L', 'Biar mereka tertawa. Sumpah besar butuh kerajaan yang kuat. Isi kas, latih prajurit, ramaikan kota.'],
      ['dalang', 'Siapkan Majapahit untuk sumpah itu. Belum ada musuh yang menyerang.']
    ],
    after: 'Kas penuh, pasukan siap. Kapal-kapal Majapahit mulai berlayar ke seberang.'
  },
  {
    id: 'bali', year: 1343, title: 'Bali', place: 'Bedahulu, Bali', at: [910, 426],
    leader: { name: 'Tribhuwana Tunggadewi', title: 'Sri Maharani', female: true }, world: { kind: 'pulau', size: 160, seed: 1343 }, mode: 'war', lords: ['bedahulu'], level: 'sulit',
    events: [
      { when: { day: 6 }, who: 'patih', say: 'Adityawarman mendarat dari barat. Kita jepit Bedahulu dari dua arah.', do: { troops: ['tombak', 'tombak', 'panah', 'panah'] } },
      { when: { march: 1 }, who: 'dalang', say: 'Kebo Iwa, patih Bedahulu yang perkasa, memimpin serangan sendiri.' }
    ],
    goals: [['subdue']],
    brief: 'Kerajaan Bedahulu di Bali menolak tunduk. Gajah Mada dan Adityawarman menyeberangi selat.',
    scene: [
      ['dalang', 'Tahun 1343. Bali di bawah raja Bedahulu, dengan patih Kebo Iwa yang perkasa, menolak kekuasaan Majapahit.'],
      ['patih:L', 'Kita mendarat dari beberapa arah sekaligus. Bedahulu tak akan sempat mengumpulkan pasukannya.'],
      ['musuh:R', 'Pulau Dewata tidak pernah tunduk kepada raja dari seberang!'],
      ['dalang', 'Medan ini kepulauan: perhatikan pantai dan tempat dangkal. Rebut keraton Bedahulu.']
    ],
    after: 'Bedahulu jatuh. Bali menjadi bagian Majapahit, dan kelak menjadi tempat berlindung terakhirnya.'
  },
  {
    id: 'puncak', year: 1365, title: 'Puncak Wilwatikta', place: 'Ibu kota Majapahit', at: [352, 262],
    leader: { name: 'Hayam Wuruk', title: 'Sri Rajasanagara' }, world: { kind: 'delta', size: 160, seed: 1365 }, mode: 'waves', wait: 20, from: 1,
    stock: { wood: 300, brick: 300, gold: 300 },
    events: [
      { when: { day: 8 }, who: 'pendeta', say: 'Hamba menulis Nagarakretagama. Pedagang dan pujangga berdatangan ke ibu kota.', do: { people: 5 } },
      { when: { wave: 1 }, who: 'dalang', say: 'Peristiwa Bubat menodai kejayaan. Sunda menyimpan luka, dan rakyat ikut berduka.', do: { mood: -8 } }
    ],
    goals: [['pop', 70], ['foods', 3], ['build', 2, 'candi'], ['waves', 2]],
    brief: 'Masa Hayam Wuruk dan Gajah Mada: Majapahit di puncak kejayaannya. Mpu Prapanca menulis Nagarakretagama tentang ibu kota yang megah.',
    scene: [
      ['dalang', 'Tahun 1365. Mpu Prapanca menulis tentang kota yang dikelilingi tembok bata merah, candi-candi, dan pasar yang ramai.'],
      ['raja:L', 'Kerajaan yang besar bukan hanya tembok yang tinggi. Rakyat harus kenyang, pura harus megah.'],
      ['pendeta:R', 'Hamba akan mencatat semuanya, Paduka, agar anak cucu tahu.'],
      ['dalang', 'Jadikan ibu kota makmur dan saleh, dan tahan dua gelombang perompak yang tergiur kekayaannya.']
    ],
    after: 'Nagarakretagama selesai ditulis. Majapahit berdiri di puncaknya, tetapi puncak selalu diikuti turunan.'
  },
  {
    id: 'paregreg', year: 1404, title: 'Perang Paregreg', place: 'Kedaton Wetan', at: [690, 370],
    leader: { name: 'Wikramawardhana', title: 'Sri' }, world: { kind: 'gunung', size: 160, seed: 1404 }, mode: 'war', lords: ['wirabhumi'], level: 'sulit',
    events: [
      { when: { day: 8 }, who: 'dalang', say: 'Bhre Wirabhumi menolak tunduk. Perang saudara pecah di ujung timur Jawa.', do: { hurry: true } },
      { when: { march: 1 }, who: 'dalang', say: 'Armada Cheng Ho berlabuh di pantai utara. Para pedagang membawa kepeng untuk keraton.', do: { gold: 120 } }
    ],
    goals: [['subdue']],
    brief: 'Sepeninggal Hayam Wuruk, kerajaan terbelah: Wikramawardhana di kedaton barat, Bhre Wirabhumi di kedaton timur.',
    scene: [
      ['dalang', 'Tahun 1404. Hayam Wuruk telah lama wafat. Menantunya, Wikramawardhana, bertakhta di barat; putranya, Bhre Wirabhumi, berkuasa di timur.'],
      ['musuh:R', 'Aku darah Hayam Wuruk. Kedaton timur tidak akan tunduk kepada barat.'],
      ['raja:L', 'Dua matahari tak bisa bersinar di satu langit. Perang ini harus diakhiri.'],
      ['dalang', 'Perang saudara ini disebut Paregreg, perang yang berjalan perlahan. Wirabhumi lambat bergerak, tetapi datang dengan menara kepung.']
    ],
    after: 'Wirabhumi kalah pada 1406, tetapi luka perang saudara tak pernah sembuh. Daerah-daerah pesisir mulai berjalan sendiri.'
  },
  {
    id: 'sirna', year: 1478, title: 'Sirna Ilang Kertaning Bumi', place: 'Ibu kota Majapahit', at: [300, 282],
    names: { musuh: 'Girindrawardhana' }, every: 4, from: 3,
    leader: { name: 'Kertabhumi', title: 'Bhre' }, world: { kind: 'lembah', size: 128, seed: 1478 }, mode: 'waves', skin: 'girindra', wait: 4,
    stock: { wood: 260, brick: 400, gold: 260 },
    events: [
      { when: { day: 6 }, who: 'musuh', say: 'Girindrawardhana datang dari segala penjuru. Wilwatikta tinggal kenangan!', do: { hurry: true } },
      { when: { day: 12 }, who: 'dalang', say: 'Tinggal sedikit lagi. Bhayangkara terakhir datang membela keraton.', do: { troops: ['bhayangkara', 'bhayangkara', 'panah'] } }
    ],
    goals: [['day', 18]],
    brief: 'Tahun 1478. Ibu kota diserang Girindrawardhana. Kejayaan Majapahit berakhir; yang bisa dilakukan hanyalah bertahan selama mungkin.',
    scene: [
      ['dalang', 'Tahun 1400 Saka, 1478 Masehi. Kerajaan sudah lama retak oleh perebutan takhta.'],
      ['musuh:R', 'Keraton Kertabhumi akan menjadi milikku. Serbu!'],
      ['raja:L', 'Tahan gerbang selama mungkin. Selama tembok berdiri, keluarga keraton masih bisa menyelamatkan diri.'],
      ['dalang', 'Bertahanlah delapan belas hari. Serangan datang setiap empat hari, makin lama makin kuat. Raja tidak boleh gugur.']
    ],
    after: 'Sirna ilang kertaning bumi: hilang lenyap kemakmuran dunia. Sengkalan itu menandai tahun 1400 Saka. Banyak keluarga bangsawan dan pendeta menyingkir ke Bali, membawa tradisi Majapahit. Nama Majapahit masih bertahan sampai Demak menguasai sisa-sisanya sekitar tahun 1527. Sumpah dan namanya hidup sampai hari ini: Wilwatikta.'
  }
];

/** Chapter state: the goals with their progress, and whether all are met. */
function chapterProgress(chapter, session) {
  const list = chapter.goals.map(([kind, n, k]) => { const [have, need, label] = GOALS[kind](session, n, k); return { kind, have, need, label, done: have >= need }; });
  return { list, done: list.every(g => g.done) };
}

if (typeof module !== 'undefined') module.exports = { SKINS, GOALS, CHAPTERS, chapterProgress };
