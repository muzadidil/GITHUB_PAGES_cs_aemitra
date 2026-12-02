# CS Aemitra: jawaban siap salin

Kumpulan jawaban CS Aemitra dalam satu halaman web. Bisa dibuka dari komputer
mana pun tanpa memasang apa-apa. Halamannya di GitHub Pages, jawabannya
disimpan di Firestore.

Situs: https://muzadidil.github.io/GITHUB_PAGES_cs_aemitra/

Pengganti Auto Text (Go) untuk dua tempat membalas saja:

| Mode | Dipakai di | Bentuk jawaban |
| --- | --- | --- |
| **Telegram / WhatsApp** | Telegram CS, WhatsApp CS | bertingkat, baris baru ikut tersalin |
| **OtomaX** | chat CS bawaan OtomaX | **satu baris, tanpa Enter sama sekali** (Enter memotong jawaban) |

## Cara pakai

1. Pilih mode di kiri atas (atau tekan **Alt+1** / **Alt+2**). Seluruh halaman
   berganti warna: hijau-teal untuk Telegram/WhatsApp, kuning-tua untuk OtomaX.
   Judul tab juga memuat mode aktif, dan pilihan diingat per komputer.
2. Ketik singkatan di kotak cari (`tiket`, `id_agen`, atau kode lama seperti
   `31`) lalu tekan **Enter**: jawaban teratas langsung tersalin.
   Bisa juga klik kartunya, atau pilih dengan panah atas/bawah.
3. Tempel dengan Ctrl+V di chat.

Jawaban yang tersalin sudah lengkap: `{ttd}` menjadi tanda tangan, `{jam}` dan
`{tanggal}` terisi waktu saat itu. Di mode OtomaX, hasilnya dijamin tanpa
baris baru walau datanya keliru.

Pintasan: `/` ke kotak cari, `Esc` mengosongkan pencarian, panah atas/bawah
memilih hasil. Kembali ke jendela ini otomatis menyorot kotak cari.

## Tab Tabel: memeriksa semua jawaban

Tab **Tabel** (atau alamat `.../#tabel`) menampilkan seluruh jawaban dalam satu
tabel: singkatan, kode lama, keterangan, kategori, versi Telegram/WhatsApp dan
versi OtomaX berdampingan, panjang tiap versi, dan hasil pemeriksaan otomatis.

- Kotak cari dan tombol kategori ikut menyaring tabel.
- Klik judul kolom untuk mengurutkan (Singkatan, Kategori, Panjang). Klik lagi
  untuk membalik, klik ketiga kembali ke urutan bawaan.
- Teks dipotong lima baris. Klik barisnya, atau centang *Teks lengkap*, untuk
  melihat semuanya apa adanya; `{token}` diberi tanda.
- Kolom **Cek**: `OK`; `Cek n` untuk peringatan (misalnya token tidak dikenal);
  `Galat n` untuk kesalahan (versi kosong, OtomaX berisi Enter, kode lama
  bentrok dengan jawaban lain). Penjelasannya muncul di bawah barisnya. Centang
  *Hanya yang perlu dicek* untuk menyaring, dan tanda `!` muncul di tombol tab
  bila ada yang bermasalah.
- Tombol **Ubah** di tiap baris (bila Firestore tersambung).

Alt+1 atau Alt+2 membawa kembali ke tab Salin.

## Mengubah jawaban

Tombol **Ubah** di tiap kartu dan **+ Jawaban** di kanan atas. Setiap jawaban
punya dua teks yang ditulis sendiri-sendiri (tidak digabung otomatis):

- **Telegram/WhatsApp**: boleh banyak baris.
- **OtomaX**: kolomnya menolak Enter. Tombol *Buat draf dari versi
  Telegram/WA* membantu mengisi, tetapi hasilnya tetap perlu dibaca ulang.

Token yang dikenal: `{ttd}` (tanda tangan), `{tanggal:dd/MM/yyyy}`, `{jam}`,
`{hari}`, dan `{nama}` untuk memanggil jawaban lain. Token yang salah tulis
tetap tampil apa adanya, supaya kesalahannya kelihatan. Singkatan hanya boleh
huruf kecil, angka, dan garis bawah; `jam`, `tanggal`, `hari` tidak boleh
dipakai karena itu nama token.

Nama CS dan gaya tanda tangan ada di satu jawaban saja, yaitu `ttd`. Mengubahnya
di situ mengubah semua jawaban.

Menu `...` di kanan atas: **Unduh cadangan** (JSON), **Impor dari berkas**, dan
**Pulihkan dari data repo**.

## Menyambungkan Firestore (sekali saja)

**Status:** sudah dilakukan pada 2 Desember 2026. Project Firebase `cs-aemitra`
(Firestore edisi Standard di `asia-southeast2`/Jakarta) dibuat di akun
`aemitra.id@gmail.com`, aturannya sudah dipublikasikan, dan config-nya sudah
ada di `js/firebase-config.js`. Langkah di bawah dipertahankan untuk membuat
ulang bila perlu.

Kalau `js/firebase-config.js` dikosongkan, situs berjalan baca-saja memakai
`data/jawaban.json`. Supaya perubahan tersimpan dan terlihat di semua komputer:

1. Buka <https://console.firebase.google.com>, **Create a project**, beri nama
   misalnya `cs-aemitra`. Google Analytics boleh dimatikan.
2. **Build > Firestore Database > Create database**. Pilih lokasi
   `asia-southeast2` (Jakarta), mulai dalam **production mode**.
3. Tab **Rules**: ganti seluruh isinya dengan isi [firestore.rules](firestore.rules),
   lalu **Publish**.
4. **Project settings** (ikon roda gigi) > **Your apps** > ikon `</>` (Web) >
   daftarkan aplikasi > salin objek `firebaseConfig`.
5. Tempel isinya ke [js/firebase-config.js](js/firebase-config.js), commit, push.
6. Buka situs. Spanduk *Database masih kosong* muncul: klik **Impor jawaban dari
   data repo**. Selesai.

`firebaseConfig` bukan rahasia (memang dibaca browser).

### Soal keamanan

Sesuai keputusan pemilik, situs ini **tanpa login**: siapa pun yang tahu alamat
situsnya bisa membaca **dan mengubah atau menghapus** jawaban. `firestore.rules`
hanya menjaga bentuk datanya. Karena itu:

- Jangan menaruh password, PIN, atau data pribadi di jawaban.
- Unduh cadangan sesekali (menu `...`), atau perbarui `data/jawaban.json` dari
  cadangan itu dan commit. Isi bawaan repo selalu bisa dipulihkan lewat menu.
- Kalau nanti ingin dikunci, cukup tambahkan Firebase Authentication dan ubah
  aturan tulisnya; strukturnya sudah siap.

## Berkas

```
index.html            halaman
css/style.css         tampilan (terang/gelap, ponsel)
js/app.js             antarmuka
js/expand.js          mengubah jawaban jadi teks siap salin ({token}, satu baris)
js/search.js          pencarian
js/store.js           Firestore (atau data repo bila belum tersambung)
js/firebase-config.js firebaseConfig (isi sendiri)
data/jawaban.json     data awal / cadangan
firestore.rules       aturan Firestore
test/                 pengujian (node --test)
```

Tanpa langkah build: HTML, CSS, dan JavaScript biasa; Firebase SDK dimuat dari CDN.

## Uji

```
node --test "test/*.test.mjs"
```

Memeriksa pemformatan waktu, pengisian token, pencarian, aturan pemeriksaan
jawaban (yang dipakai dialog Ubah dan tab Tabel), dan kesehatan
`data/jawaban.json` (tidak ada Enter di versi OtomaX, tidak ada nama ganda,
semua token dikenal).

## Asal data

`data/jawaban.json` dibangun dari profil `1-cs.json` dan `5-cs-otomax.json`
beserta tabel kategori di `docs/CS-AEMITRA.md` pada repo Auto Text lama
([DESKTOP_autotext_golang](https://github.com/muzadidil/DESKTOP_autotext_golang)),
per 2 Desember 2026: 132 jawaban, 41 kode lama, 13 kategori. Repo itu tetap ada
dan tidak diubah.
