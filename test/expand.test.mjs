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
