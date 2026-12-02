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
