// Mengubah satu jawaban menjadi teks yang siap disalin.
// Logika murni (tanpa DOM) supaya bisa diuji dengan `node --test`.

export const MODE = { TG: "tg", OTOMAX: "otomax" };

// Nama yang dipakai token tanggal; tidak boleh jadi singkatan jawaban.
export const RESERVED = ["jam", "tanggal", "hari"];

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const p2 = (n) => String(n).padStart(2, "0");

/** Format ala Auto Text: dddd MMMM yyyy dd MM yy HH mm ss d M H m s. */
export function formatWaktu(fmt, d) {
  return fmt.replace(/dddd|MMMM|yyyy|dd|MM|yy|HH|mm|ss|d|M|H|m|s/g, (t) => {
    switch (t) {
      case "dddd": return HARI[d.getDay()];
      case "MMMM": return BULAN[d.getMonth()];
      case "yyyy": return String(d.getFullYear());
      case "yy": return p2(d.getFullYear() % 100);
      case "dd": return p2(d.getDate());
      case "MM": return p2(d.getMonth() + 1);
      case "HH": return p2(d.getHours());
      case "mm": return p2(d.getMinutes());
      case "ss": return p2(d.getSeconds());
      case "d": return String(d.getDate());
      case "M": return String(d.getMonth() + 1);
      case "H": return String(d.getHours());
      case "m": return String(d.getMinutes());
      default: return String(d.getSeconds());
    }
  });
}

const DEFAULT_FMT = { jam: "HH.mm", tanggal: "d MMMM yyyy", hari: "dddd" };
const WAKTU_TOKEN = /^(jam|tanggal|hari)(?::(.*))?$/;

/** Peta nama (singkatan + kode lama) -> jawaban. */
export function buatIndeks(items) {
  const peta = new Map();
  for (const it of items) peta.set(it.key, it);
  for (const it of items) {
    for (const a of it.alias || []) if (!peta.has(a)) peta.set(a, it);
  }
  return peta;
}

export const teksMode = (it, mode) => (mode === MODE.OTOMAX ? it.otomax : it.tg) || "";

/** OtomaX tidak mengenal Enter: setiap baris baru menjadi satu spasi. */
export function jadikanSatuBaris(teks) {
  return teks.replace(/\s*[\r\n]+\s*/g, " ").trim();
}

function isi(teks, mode, indeks, now, kedalaman, tumpukan) {
  return teks.replace(/\{([^{}]*)\}/g, (utuh, nama) => {
    const w = WAKTU_TOKEN.exec(nama);
    if (w) return formatWaktu(w[2] ?? DEFAULT_FMT[w[1]], now);
    const rujukan = indeks.get(nama);
    if (rujukan && kedalaman < 6 && !tumpukan.includes(rujukan.key)) {
      return isi(teksMode(rujukan, mode), mode, indeks, now, kedalaman + 1, [...tumpukan, rujukan.key]);
    }
    return utuh; // salah tulis tetap kelihatan, tidak hilang diam-diam
  });
}

/** Teks akhir yang masuk clipboard. */
export function render(item, mode, indeks, now = new Date()) {
  const hasil = isi(teksMode(item, mode), mode, indeks, now, 0, [item.key]);
  return mode === MODE.OTOMAX ? jadikanSatuBaris(hasil) : hasil;
}

/** Token `{...}` yang tidak dikenal (bukan waktu, bukan singkatan/kode lama). */
export function tokenTakDikenal(teks, indeks) {
  const hasil = new Set();
  for (const m of teks.matchAll(/\{([^{}]*)\}/g)) {
    if (!WAKTU_TOKEN.test(m[1]) && !indeks.has(m[1])) hasil.add(m[1]);
  }
  return [...hasil];
}

/** Nama jawaban lain yang dipanggil lewat `{nama}` (untuk peringatan saat menghapus). */
export function rujukanKe(items, nama) {
  const target = items.find((it) => it.key === nama);
  const semua = new Set([nama, ...((target && target.alias) || [])]);
  return items
    .filter((it) => it.key !== nama)
    .filter((it) => [it.tg, it.otomax].some((t) => [...(t || "").matchAll(/\{([^{}]*)\}/g)].some((m) => semua.has(m[1]))))
    .map((it) => it.key);
}

/**
 * Draf versi OtomaX dari versi Telegram/WA: baris disambung spasi, baris yang
 * berakhir huruf/angka diberi titik. Hanya bantuan menulis; selalu perlu dibaca ulang.
 */
export function drafSatuBaris(tg) {
  const baris = tg.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  return baris
    .map((b) => (/[\p{L}\p{N}]$/u.test(b) ? b + "." : b))
    .join(" ");
}

const POLA_NAMA = /^[a-z0-9_]+$/;

/**
 * Memeriksa satu jawaban terhadap seluruh daftar. `galat` berarti tidak boleh disimpan,
 * `peringatan` hanya pemberitahuan. `baru`: singkatannya sedang dibuat (tidak boleh sudah ada).
 * Dipakai bersama oleh dialog ubah dan tab Tabel.
 */
export function periksaJawaban(d, items, { baru = false } = {}) {
  const galat = [];
  const peringatan = [];
  const alias = d.alias || [];
  const lain = items.filter((i) => i.key !== d.key);
  const dipakai = (nama) => lain.find((i) => i.key === nama || (i.alias || []).includes(nama));

  if (!d.key) galat.push("Singkatan wajib diisi.");
  else if (!POLA_NAMA.test(d.key)) galat.push("Singkatan hanya boleh huruf kecil a-z, angka, dan garis bawah (_).");
  else if (RESERVED.includes(d.key)) galat.push(`"${d.key}" dipakai untuk token tanggal, pilih singkatan lain.`);
  else if (baru && items.some((i) => i.key === d.key || (i.alias || []).includes(d.key))) galat.push(`Singkatan "${d.key}" sudah ada.`);

  for (const a of alias) {
    if (!POLA_NAMA.test(a)) galat.push(`Alias "${a}" tidak valid (hanya a-z, angka, garis bawah).`);
    else if (a === d.key) galat.push(`Alias "${a}" sama dengan singkatan.`);
    else if (RESERVED.includes(a)) galat.push(`Alias "${a}" dipakai untuk token tanggal.`);
    else if (dipakai(a)) galat.push(`Alias "${a}" sudah dipakai oleh "${dipakai(a).key}".`);
  }

  if (!(d.tg || "").trim()) galat.push("Versi Telegram/WhatsApp masih kosong.");
  if (!(d.otomax || "").trim()) galat.push("Versi OtomaX masih kosong (setiap jawaban perlu dua bentuk).");
  else if (/[\r\n]/.test(d.otomax)) galat.push("Versi OtomaX berisi baris baru (Enter); OtomaX harus satu baris.");

  const indeksBaru = buatIndeks([...lain, { ...d, alias, key: d.key || "_baru" }]);
  for (const [nama, teks] of [["Telegram/WhatsApp", d.tg || ""], ["OtomaX", d.otomax || ""]]) {
    const tak = tokenTakDikenal(teks, indeksBaru);
    if (tak.length) peringatan.push(`Versi ${nama}: token tidak dikenal ${tak.map((t) => `{${t}}`).join(", ")} (akan tampil apa adanya).`);
  }
  return { galat, peringatan, indeksBaru };
}
