import test from "node:test";
import assert from "node:assert/strict";
import { buatIndeks, drafSatuBaris, formatWaktu, jadikanSatuBaris, render, rujukanKe, tokenTakDikenal } from "../js/expand.js";

const SEKARANG = new Date(2026, 9, 13, 1, 7, 5); // Selasa, 13 Oktober 2026 01:07:05

const items = [
  { key: "ttd", alias: ["f"], tg: "\n______\nCS : #FUAD\nWAKTU : {tanggal:dd/MM/yyyy} {jam}", otomax: ": CS #FUAD WAKTU : {tanggal:dd/MM/yyyy} {jam} :-)" },
  { key: "halo", alias: ["1", "1t"], tg: "Hi kak\n{ttd}", otomax: "Hi kak {ttd}" },
  { key: "was", alias: ["wass"], tg: "wa'alaikum", otomax: "wa'alaikum" },
  { key: "penutup", alias: [], tg: "Terima kasih.\n\nSampai jumpa. {wass}", otomax: "Terima kasih. Sampai jumpa. {wass}" },
  { key: "a", alias: [], tg: "{b}", otomax: "{b}" },
  { key: "b", alias: [], tg: "{a}", otomax: "{a}" },
];
const indeks = buatIndeks(items);
const ambil = (k) => items.find((i) => i.key === k);

test("format waktu mengikuti Auto Text", () => {
  assert.equal(formatWaktu("dd/MM/yyyy", SEKARANG), "13/10/2026");
  assert.equal(formatWaktu("HH:mm:ss", SEKARANG), "01:07:05");
  assert.equal(formatWaktu("dddd, d MMMM yyyy", SEKARANG), "Selasa, 13 Oktober 2026");
  assert.equal(formatWaktu("d/M/yy H.m", SEKARANG), "13/10/26 1.7");
});

test("token {jam} {tanggal} {hari} memakai bentuk bawaan", () => {
  const it = { key: "x", alias: [], tg: "{jam} | {tanggal} | {hari}", otomax: "{jam} | {tanggal} | {hari}" };
  assert.equal(render(it, "tg", buatIndeks([it]), SEKARANG), "01.07 | 13 Oktober 2026 | Selasa");
});

test("mode Telegram/WA mempertahankan baris baru dan memanggil {ttd}", () => {
  assert.equal(render(ambil("halo"), "tg", indeks, SEKARANG), "Hi kak\n\n______\nCS : #FUAD\nWAKTU : 13/10/2026 01.07");
});

test("mode OtomaX selalu satu baris", () => {
  assert.equal(render(ambil("halo"), "otomax", indeks, SEKARANG), "Hi kak : CS #FUAD WAKTU : 13/10/2026 01.07 :-)");
  // walau data salah memuat baris baru, hasil salin tetap tanpa Enter
  const kotor = { key: "k", alias: [], tg: "x", otomax: "satu\ndua\r\ntiga  \n" };
  assert.equal(render(kotor, "otomax", buatIndeks([kotor]), SEKARANG), "satu dua tiga");
});

test("kode lama bisa dipanggil lewat token", () => {
  const it = { key: "z", alias: [], tg: "{wass}", otomax: "{wass}" };
  assert.equal(render(it, "tg", buatIndeks([...items, it]), SEKARANG), "wa'alaikum");
});

test("jawaban yang saling memanggil tidak menggantung", () => {
  const hasil = render(ambil("a"), "tg", indeks, SEKARANG);
  assert.equal(typeof hasil, "string");
  assert.match(hasil, /\{a\}|\{b\}/); // sisa dibiarkan tampil
});

test("token salah tulis tidak hilang diam-diam", () => {
  const it = { key: "y", alias: [], tg: "halo {tidakada}", otomax: "halo {tidakada}" };
  const idx = buatIndeks([it]);
  assert.equal(render(it, "tg", idx, SEKARANG), "halo {tidakada}");
  assert.deepEqual(tokenTakDikenal("{tidakada} {jam} {tanggal:dd} {y}", idx), ["tidakada"]);
});

test("rujukanKe menemukan jawaban yang memanggil lewat nama atau kode lama", () => {
  assert.deepEqual(rujukanKe(items, "was"), ["penutup"]);
  assert.deepEqual(rujukanKe(items, "ttd"), ["halo"]);
});

test("jadikanSatuBaris", () => {
  assert.equal(jadikanSatuBaris("a\n\nb\r\nc"), "a b c");
});

test("draf satu baris: titik ditambah di akhir baris berhuruf, token dan emoji dibiarkan", () => {
  assert.equal(
    drafSatuBaris("Selamat malam\nDeposit tutup 22.00 WIB 🚫\n\n{ttd}"),
    "Selamat malam. Deposit tutup 22.00 WIB 🚫 {ttd}",
  );
});

/* ---- periksaJawaban (dipakai dialog dan tab Tabel) ---- */
import { periksaJawaban } from "../js/expand.js";

const dasar = [
  { key: "halo", alias: ["1"], tg: "Hi\n{ttd}", otomax: "Hi {ttd}" },
  { key: "ttd", alias: [], tg: "ttd", otomax: "ttd" },
];
const baik = { key: "baru", alias: ["b1"], tg: "a\nb", otomax: "a b" };

test("periksaJawaban: jawaban yang benar lolos tanpa galat dan peringatan", () => {
  const r = periksaJawaban(baik, dasar, { baru: true });
  assert.deepEqual([r.galat, r.peringatan], [[], []]);
  // jawaban yang sudah ada tidak dianggap bentrok dengan dirinya sendiri
  assert.deepEqual(periksaJawaban(dasar[0], dasar).galat, []);
});

test("periksaJawaban: singkatan", () => {
  const galat = (d, baru = true) => periksaJawaban({ ...baik, ...d }, dasar, { baru }).galat.join(" | ");
  assert.match(galat({ key: "" }), /wajib diisi/);
  assert.match(galat({ key: "a b" }), /huruf kecil/);
  assert.match(galat({ key: "Halo" }), /huruf kecil/);
  assert.match(galat({ key: "jam" }), /token tanggal/);
  assert.match(galat({ key: "halo" }), /sudah ada/);
  assert.match(galat({ key: "1" }), /sudah ada/); // bentrok dengan kode lama
  assert.equal(galat({ key: "halo" }, false).includes("sudah ada"), false); // mengubah yang sudah ada
});

test("periksaJawaban: alias", () => {
  const galat = (alias) => periksaJawaban({ ...baik, alias }, dasar, { baru: true }).galat.join(" | ");
  assert.match(galat(["1"]), /sudah dipakai oleh "halo"/);
  assert.match(galat(["ttd"]), /sudah dipakai oleh "ttd"/);
  assert.match(galat(["baru"]), /sama dengan singkatan/);
  assert.match(galat(["x y"]), /tidak valid/);
  assert.match(galat(["hari"]), /token tanggal/);
});

test("periksaJawaban: teks kosong, OtomaX berbaris baru, token tak dikenal", () => {
  const r = (d) => periksaJawaban({ ...baik, ...d }, dasar, { baru: true });
  assert.match(r({ tg: "  " }).galat.join(), /Telegram\/WhatsApp masih kosong/);
  assert.match(r({ otomax: "" }).galat.join(), /OtomaX masih kosong/);
  assert.match(r({ otomax: "satu\ndua" }).galat.join(), /baris baru/);
  const p = r({ tg: "x {salah}", otomax: "y {salah2}" });
  assert.deepEqual(p.galat, []);
  assert.equal(p.peringatan.length, 2);
  assert.match(p.peringatan[0], /\{salah\}/);
});
