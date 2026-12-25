# Naskah suara: Stronghold: Nusantara

Daftar ini dibuat otomatis dari `src/voice.js` dan peristiwa babak di `src/campaign.js` (`node tools/voice/naskah.js`). Jumlahnya 68 kalimat. Kalimat tutorial dan peristiwa babak sama persis dengan teks di layar; saran dan seruan adalah versi ucapan yang lebih pendek dari teks di layar.

## Cara merekam dan memasang

1. Rekam setiap kalimat sebagai satu berkas. Beri jeda hening paling lama seperempat detik di awal dan akhir.
2. Simpan sebagai MP3, mono, 44,1 kHz, 128 sampai 192 kbps. Samakan kerasnya, sekitar -16 LUFS dengan puncak di bawah -1 dBTP.
3. Beri nama persis seperti kolom Berkas, lalu taruh di `public/audio/voice/`.
4. Jalankan `python3 tools/voice/manifest.py`. Skrip ini menulis `public/audio/voice/voices.json`, daftar rekaman yang dipakai game.
5. Commit dan push. Kalimat yang belum direkam tetap tampil sebagai teks tanpa suara, jadi rekaman boleh dicicil.

Saat seseorang berbicara, musik melembut sendiri. Volumenya diatur di Pengaturan → Suara → *Suara penasihat*.

## Para pembicara

- **penasihat**: Ki Penasihat, abdi keraton yang memandu pemain: lelaki dewasa, berwibawa, hormat kepada pemimpinnya
- **dalang**: Ki Dalang, pencerita: suara wayang, berirama, agak berat
- **wijaya**: Raden Wijaya: muda, tegas, cerdik
- **raja**: Raja yang sedang memimpin: agung, tenang
- **ratu**: Ratu yang sedang memimpin: agung, tegas
- **patih**: Gajah Mada (atau patih babak itu): lantang, penuh tekad
- **musuh**: Pemimpin lawan: angkuh, mengancam
- **tartar**: Panglima Yuan: asing, kaku
- **rakyat**: Rakyat: sederhana, polos
- **pendeta**: Mpu Prapanca: pujangga, lembut

## Tutorial

| Berkas | Pembicara | Kapan | Naskah | Arahan |
|---|---|---|---|---|
| `tutor-halo.mp3` | Ki Penasihat | Tutorial, langkah 1 | Sembah bakti, Gusti. Hamba penasihat keraton. Izinkan hamba menunjukkan cara membangun dan mempertahankan kastel. | hangat, penuh hormat |
| `tutor-kamera.mp3` | Ki Penasihat | Tutorial, kamera | Tengoklah wilayah Gusti. Seret tanah kosong atau tekan W, A, S, D untuk bergeser. Seret dengan klik kanan untuk memutar, dan putar roda tetikus untuk mendekat. | tenang, menjelaskan |
| `tutor-industri.mp3` | Ki Penasihat | Tutorial, kayu | Segala bangunan butuh kayu. Bukalah tab Industri. | mantap |
| `tutor-penebang.mp3` | Ki Penasihat | Tutorial, penebang | Pilih Penebang kayu, lalu letakkan di dekat pepohonan. | mantap |
| `tutor-tani.mp3` | Ki Penasihat | Tutorial, pangan | Rakyat perlu makan. Di tab Pangan, dirikan pondok tani di dekat tanah subur. | peduli |
| `tutor-rumah.mp3` | Ki Penasihat | Tutorial, rumah | Rumah menampung warga baru. Bangunlah satu di tab Kota. | ringan |
| `tutor-lumbung.mp3` | Ki Penasihat | Tutorial, lumbung | Lumbung menyimpan hasil panen. Letakkan di dekat sawah agar pekerja tak berjalan jauh. Ada di tab Industri. | menjelaskan |
| `tutor-tembok.mp3` | Ki Penasihat | Tutorial, tembok | Kini pertahanan. Di tab Benteng, pilih Tembok lalu seret satu garis panjang di depan keraton. | serius |
| `tutor-gapura.mp3` | Ki Penasihat | Tutorial, gapura | Tembok tanpa pintu mengurung rakyat sendiri. Pasang gapura pada tembok itu. | sedikit jenaka |
| `tutor-menara.mp3` | Ki Penasihat | Tutorial, menara | Tembok hanya menahan. Menara panah yang melawan. Pasang satu menara. | serius |
| `tutor-barak.mp3` | Ki Penasihat | Tutorial, barak | Prajurit ditempa di barak. Buka tab Militer dan dirikan barak. | tegas |
| `tutor-latih.mp3` | Ki Penasihat | Tutorial, prajurit | Latihlah dua prajurit tombak dari warga yang menganggur. | tegas |
| `tutor-serbu.mp3` | Ki Penasihat | Tutorial, serangan | Gusti, penyerbu terlihat di cakrawala! Tekan Hadapi sekarang bila sudah siap. | waspada, mendesak |
| `tutor-bertahan.mp3` | Ki Penasihat | Tutorial, bertahan | Pilih prajurit dengan klik, lalu klik musuh untuk menyerang. Pertahankan keraton! | bersemangat |
| `tutor-selesai.mp3` | Ki Penasihat | Tutorial, selesai | Luar biasa, Gusti! Kastel berdiri dan musuh mundur. Kini Gusti siap menulis kisah Wilwatikta. | bangga, lega |

## Saran juru tulis (dibacakan penasihat)

| Berkas | Pembicara | Kapan | Naskah | Arahan |
|---|---|---|---|---|
| `saran-senjata.mp3` | Ki Penasihat | Saran: ada barak tetapi belum ada gudang senjata | Prajurit butuh senjata, Gusti. Dirikan gudang senjata dan pande tombak. | menyarankan |
| `saran-gapura.mp3` | Ki Penasihat | Saran: pekerja terhalang tembok | Pekerja terhalang tembok. Pasanglah gapura supaya mereka bisa lewat. | menyarankan |
| `saran-pangan.mp3` | Ki Penasihat | Saran: pangan hampir habis | Gusti, pangan hampir habis! Tambah pondok tani, kebun buah, atau nelayan. | cemas |
| `saran-ragam.mp3` | Ki Penasihat | Saran: makanan kurang beragam | Rakyat bosan makan nasi saja. Kebun buah atau nelayan akan menyenangkan mereka. | ringan |
| `saran-pergi.mp3` | Ki Penasihat | Saran: kepuasan turun | Warga mulai pergi, Gusti. Turunkan pajak atau tambah ransum. | prihatin |
| `saran-mulai.mp3` | Ki Penasihat | Saran: belum ada pondok tani | Hidupi kampung dahulu. Bangun pondok tani, lalu rumah warga. | menyarankan |
| `saran-kerja.mp3` | Ki Penasihat | Saran: tempat kerja kosong | Ada tempat kerja yang kosong. Bangun rumah supaya warga bertambah. | menyarankan |
| `saran-terbuka.mp3` | Ki Penasihat | Saran: musuh dekat, benteng terbuka | Musuh sebentar lagi tiba dan benteng kita masih terbuka! | mendesak |
| `saran-lumbung.mp3` | Ki Penasihat | Saran: belum ada lumbung | Bangunlah lumbung di dekat tempat kerja supaya setoran lebih cepat. | menyarankan |
| `saran-menara.mp3` | Ki Penasihat | Saran: belum ada menara | Tembok hanya menahan musuh. Pasang menara panah untuk melawan. | menyarankan |
| `saran-gelombang.mp3` | Ki Penasihat | Saran: gelombang berikutnya membawa pasukan khusus | Gelombang berikutnya membawa pasukan khusus. Perhatikan jalur mereka. | waspada |
| `saran-serbu.mp3` | Ki Penasihat | Saran: pasukan sudah cukup untuk menyerbu | Pasukan kita sudah cukup, Gusti. Pilih prajurit lalu klik bangunan lawan untuk menyerbu. | bersemangat |
| `saran-tangga.mp3` | Ki Penasihat | Saran: belum ada tangga tembok | Pasang tangga di sisi dalam tembok supaya prajurit bisa naik. | menyarankan |
| `saran-barak.mp3` | Ki Penasihat | Saran: belum ada barak | Dirikan barak. Pasukan bisa menjaga sawah dari pembakar. | menyarankan |
| `saran-latih.mp3` | Ki Penasihat | Saran: barak kosong | Latihlah warga yang menganggur menjadi prajurit. | menyarankan |
| `saran-wayang.mp3` | Ki Penasihat | Saran: kampung ramai tanpa panggung | Kampung makin ramai. Panggung wayang akan menjaga rakyat tetap puas. | ringan |

## Seruan saat bermain

| Berkas | Pembicara | Kapan | Naskah | Arahan |
|---|---|---|---|---|
| `seru-gelombang.mp3` | Ki Penasihat | Gelombang penyerbu datang | Musuh datang! Semua ke pos masing-masing! | lantang |
| `seru-kabar.mp3` | Ki Penasihat | Kerajaan lawan menghimpun pasukan | Gusti, telik sandi melapor: kerajaan lawan menghimpun pasukan. | waspada, pelan |
| `seru-serang.mp3` | Ki Penasihat | Kerajaan lawan menyerang | Pasukan lawan bergerak menyerang kita! | lantang |
| `seru-mundur.mp3` | Ki Penasihat | Serangan dipukul mundur | Musuh dipukul mundur! Jaya Wilwatikta! | gembira |
| `seru-jatuh.mp3` | Ki Penasihat | Keraton lawan jatuh | Keraton lawan telah jatuh, Gusti! Mereka takluk. | gembira, khidmat |
| `seru-tembok.mp3` | Ki Penasihat | Musuh naik ke tembok | Musuh naik ke tembok! | lantang, cepat |
| `seru-pergi.mp3` | Ki Penasihat | Warga pergi | Seorang warga pergi karena tidak puas. | prihatin |
| `seru-jarah.mp3` | Ki Penasihat | Lumbung dijarah | Lumbung kita dijarah! | marah |
| `seru-kas.mp3` | Ki Penasihat | Kas kosong | Kas kosong, Gusti. Prajurit pulang karena tidak diupah. | cemas |
| `seru-hujan.mp3` | Ki Penasihat | Musim hujan tiba | Musim hujan tiba. Sawah lebih subur. | tenang |
| `seru-kemarau.mp3` | Ki Penasihat | Kemarau tiba | Kemarau tiba. Panen padi akan berkurang. | tenang |
| `seru-menang.mp3` | Ki Dalang | Kemenangan | Kemenangan! Nama Wilwatikta harum sampai ke seberang lautan. | agung |
| `seru-kalah.mp3` | Ki Dalang | Kekalahan | Keraton jatuh. Wilwatikta berduka. | sedih, pelan |

## Peristiwa babak

Setiap babak Kisah Wilwatikta punya peristiwa di tengah permainan. Nama pembicara mengikuti babaknya.

### Alas Tarik, 1292

| Berkas | Pembicara | Kapan | Naskah | Arahan |
|---|---|---|---|---|
| `babak-tarik-1.mp3` | Ki Dalang | hari 3 | Arya Wiraraja mengirim orang-orang Madura untuk membantu membuka hutan Tarik. | bercerita |
| `babak-tarik-2.mp3` | Pembuka hutan | warga 16 | Paduka, panen pertama berhasil! Sebagian kami persembahkan untuk kas keraton. | dalam peran |

### Runtuhnya Daha, 1293

| Berkas | Pembicara | Kapan | Naskah | Arahan |
|---|---|---|---|---|
| `babak-daha-1.mp3` | Panglima Yuan | hari 5 | Kaisar Kubilai mengutus kami menghukum raja Jawa. Tunjukkan jalan ke Daha, kami bantu dengan pasukan. | dalam peran |
| `babak-daha-2.mp3` | Raden Wijaya | serangan lawan ke-1 | Jayakatwang sudah mencium rencana kita. Tahan serangannya di balik tembok! | dalam peran |

### Mengusir Tartar, 1293

| Berkas | Pembicara | Kapan | Naskah | Arahan |
|---|---|---|---|---|
| `babak-tartar-1.mp3` | Raden Wijaya | setelah gelombang 1 | Pasukan Tartar terkejut. Rampasan dari perkemahan mereka kita bagikan. | dalam peran |
| `babak-tartar-2.mp3` | Ki Dalang | hari 20 | Angin muson segera berbalik. Tartar tergesa ingin pulang dan menyerang lebih cepat. | bercerita |

### Tuban Membara, 1295

| Berkas | Pembicara | Kapan | Naskah | Arahan |
|---|---|---|---|---|
| `babak-tuban-1.mp3` | Ki Dalang | hari 5 | Ranggalawe kecewa tidak diangkat menjadi patih. Pasukannya membakar desa di perbatasan. | bercerita |
| `babak-tuban-2.mp3` | Sri Kertarajasa | serangan lawan ke-2 | Pasukan dari kota raja telah tiba. Api di Tuban harus dipadamkan sebelum menjalar. | dalam peran |

### Lamajang, 1316

| Berkas | Pembicara | Kapan | Naskah | Arahan |
|---|---|---|---|---|
| `babak-lamajang-1.mp3` | Ki Dalang | hari 8 | Mahapati berbisik di telinga raja. Fitnah menyebar dan warga gelisah. | bercerita |
| `babak-lamajang-2.mp3` | Ki Dalang | serangan lawan ke-1 | Nambi membawa pelontar batu. Tukang bata dari kota raja datang membantu memperbaiki tembok. | bercerita |

### Badander, 1319

| Berkas | Pembicara | Kapan | Naskah | Arahan |
|---|---|---|---|---|
| `babak-badander-1.mp3` | Gajah Mada | setelah gelombang 1 | Hamba Gajah Mada. Selama Paduka di Badander, para Bhayangkara menjaga setiap pintu. | dalam peran |
| `babak-badander-2.mp3` | Ki Dalang | setelah gelombang 2 | Kabar dari ibu kota: Ra Kuti mulai dibenci rakyat. Para bekel diam-diam mengirim perbekalan. | bercerita |

### Sadeng dan Keta, 1331

| Berkas | Pembicara | Kapan | Naskah | Arahan |
|---|---|---|---|---|
| `babak-sadeng-1.mp3` | Ki Dalang | hari 8 | Ra Kembar mendahului perintah dan menyerbu sendirian. Sadeng dan Keta murka. | bercerita |
| `babak-sadeng-2.mp3` | Sri Maharani Tribhuwana Tunggadewi | serangan lawan ke-3 | Aku sendiri yang akan memimpin pasukan ke Sadeng! | dalam peran |

### Sumpah Palapa, 1336

| Berkas | Pembicara | Kapan | Naskah | Arahan |
|---|---|---|---|---|
| `babak-palapa-1.mp3` | Gajah Mada | hari 5 | Hamba bersumpah tidak akan menikmati palapa sebelum Nusantara bersatu! | dalam peran |
| `babak-palapa-2.mp3` | Ki Dalang | prajurit 8 | Para adipati dari pesisir mengirim upeti, tanda setia kepada Wilwatikta. | bercerita |

### Bali, 1343

| Berkas | Pembicara | Kapan | Naskah | Arahan |
|---|---|---|---|---|
| `babak-bali-1.mp3` | Gajah Mada | hari 6 | Adityawarman mendarat dari barat. Kita jepit Bedahulu dari dua arah. | dalam peran |
| `babak-bali-2.mp3` | Ki Dalang | serangan lawan ke-1 | Kebo Iwa, patih Bedahulu yang perkasa, memimpin serangan sendiri. | bercerita |

### Puncak Wilwatikta, 1365

| Berkas | Pembicara | Kapan | Naskah | Arahan |
|---|---|---|---|---|
| `babak-puncak-1.mp3` | Mpu Prapanca | hari 8 | Hamba menulis Nagarakretagama. Pedagang dan pujangga berdatangan ke ibu kota. | dalam peran |
| `babak-puncak-2.mp3` | Ki Dalang | setelah gelombang 1 | Peristiwa Bubat menodai kejayaan. Sunda menyimpan luka, dan rakyat ikut berduka. | bercerita |

### Perang Paregreg, 1404

| Berkas | Pembicara | Kapan | Naskah | Arahan |
|---|---|---|---|---|
| `babak-paregreg-1.mp3` | Ki Dalang | hari 8 | Bhre Wirabhumi menolak tunduk. Perang saudara pecah di ujung timur Jawa. | bercerita |
| `babak-paregreg-2.mp3` | Ki Dalang | serangan lawan ke-1 | Armada Cheng Ho berlabuh di pantai utara. Para pedagang membawa kepeng untuk keraton. | bercerita |

### Sirna Ilang Kertaning Bumi, 1478

| Berkas | Pembicara | Kapan | Naskah | Arahan |
|---|---|---|---|---|
| `babak-sirna-1.mp3` | Girindrawardhana | hari 6 | Girindrawardhana datang dari segala penjuru. Wilwatikta tinggal kenangan! | dalam peran |
| `babak-sirna-2.mp3` | Ki Dalang | hari 12 | Tinggal sedikit lagi. Bhayangkara terakhir datang membela keraton. | bercerita |

## Rekaman gamelan (pilihan)

Gamelan di musik saat ini disintesis. Rekaman asli bisa menggantikannya lewat `tools/audio`: satu pukulan per nada (saron, demung, bonang, kenong, kempul, gong ageng) dan beberapa pukulan kendang (dhah, tak, tung, ket). Formatnya WAV 48 kHz, dengan dengung yang dibiarkan habis.
