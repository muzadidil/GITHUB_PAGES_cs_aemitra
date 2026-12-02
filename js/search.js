// Pencarian jawaban. Logika murni (tanpa DOM).

export const normal = (s) =>
  String(s || "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

function siapkan(it) {
  return {
    key: normal(it.key),
    kata: normal(it.key).split("_"),
    alias: (it.alias || []).map(normal),
    judul: normal(it.judul),
    kategori: normal(it.kategori),
    isi: normal(`${it.tg}\n${it.otomax}`),
  };
}

function skor(n, t) {
  if (n.key === t) return 100;
  if (n.alias.includes(t)) return 95;
  if (n.key.startsWith(t)) return 70;
  if (n.alias.some((a) => a.startsWith(t))) return 60;
  if (n.kata.some((k) => k.startsWith(t))) return 50;
  if (n.key.includes(t)) return 40;
  if (n.judul.includes(t)) return 30;
  if (n.kategori.includes(t)) return 15;
  if (n.isi.includes(t)) return 8;
  return -1;
}

/** Semua kata pencarian harus cocok di suatu tempat; hasil diurutkan menurut kecocokan. */
export function cari(items, kueri) {
  const kata = normal(kueri).split(/\s+/).filter(Boolean);
  if (!kata.length) return [...items];
  const hasil = [];
  for (const it of items) {
    const n = siapkan(it);
    let total = 0;
    let cocok = true;
    for (const t of kata) {
      const s = skor(n, t);
      if (s < 0) { cocok = false; break; }
      total += s;
    }
    if (cocok) hasil.push({ it, total });
  }
  hasil.sort((a, b) => b.total - a.total || (a.it.urut ?? 0) - (b.it.urut ?? 0));
  return hasil.map((h) => h.it);
}

/** Kategori menurut urutan kemunculan pertama (berdasar nomor urut jawaban). */
export function daftarKategori(items) {
  const peta = new Map();
  for (const it of items) {
    const u = it.urut ?? 0;
    const k = it.kategori || "Lain-lain";
    if (!peta.has(k) || u < peta.get(k).min) peta.set(k, { min: u, n: 0 });
  }
  for (const it of items) peta.get(it.kategori || "Lain-lain").n++;
  return [...peta.entries()]
    .sort((a, b) => a[1].min - b[1].min)
    .map(([nama, v]) => ({ nama, jumlah: v.n }));
}
