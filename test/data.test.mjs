// Menjaga data/jawaban.json tetap sehat setiap kali diperbarui (dari cadangan atau skrip).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MODE, RESERVED, buatIndeks, periksaJawaban, render, tokenTakDikenal } from "../js/expand.js";

const data = JSON.parse(readFileSync(new URL("../data/jawaban.json", import.meta.url), "utf8"));
const indeks = buatIndeks(data);
const POLA = /^[a-z0-9_]{1,40}$/;

test("bentuk setiap jawaban", () => {
  assert.ok(data.length > 100, "jumlah jawaban terlalu sedikit");
  for (const d of data) {
    assert.deepEqual(Object.keys(d).sort(), ["alias", "judul", "kategori", "key", "otomax", "tg", "urut"], d.key);
    assert.match(d.key, POLA);
    assert.ok(Array.isArray(d.alias));
    assert.ok(d.tg.trim(), `${d.key}: versi Telegram/WA kosong`);
    assert.ok(d.otomax.trim(), `${d.key}: versi OtomaX kosong`);
    assert.ok(d.kategori, `${d.key}: tanpa kategori`);
  }
});

test("singkatan dan kode lama tidak ada yang ganda atau memakai nama token tanggal", () => {
  const nama = data.flatMap((d) => [d.key, ...d.alias]);
  assert.equal(new Set(nama).size, nama.length, "ada nama ganda");
  for (const n of nama) {
    assert.match(n, POLA);
    assert.ok(!RESERVED.includes(n), `${n} dicadangkan untuk token tanggal`);
  }
});

test("nomor urut unik", () => {
  const urut = data.map((d) => d.urut);
  assert.equal(new Set(urut).size, urut.length);
});

test("versi OtomaX tidak memuat Enter sama sekali", () => {
  for (const d of data) assert.ok(!/[\r\n]/.test(d.otomax), `${d.key}: OtomaX berisi baris baru`);
});

test("semua token {...} dikenal", () => {
  for (const d of data) {
    assert.deepEqual(tokenTakDikenal(d.tg, indeks), [], `${d.key} (Telegram/WA)`);
    assert.deepEqual(tokenTakDikenal(d.otomax, indeks), [], `${d.key} (OtomaX)`);
  }
});

test("hasil salin: tanpa token tersisa, OtomaX satu baris", () => {
  const now = new Date(2026, 9, 13, 1, 7);
  for (const d of data) {
    for (const mode of [MODE.TG, MODE.OTOMAX]) {
      const hasil = render(d, mode, indeks, now);
      assert.ok(hasil.trim(), `${d.key}/${mode}: kosong`);
      assert.ok(!/\{[^{}]*\}/.test(hasil), `${d.key}/${mode}: token tersisa -> ${hasil.match(/\{[^{}]*\}/)}`);
      if (mode === MODE.OTOMAX) assert.ok(!/[\r\n]/.test(hasil), `${d.key}: hasil OtomaX berisi baris baru`);
    }
  }
});

test("tidak ada jawaban yang bermasalah menurut periksaJawaban (yang dipakai tab Tabel)", () => {
  for (const d of data) {
    const { galat, peringatan } = periksaJawaban(d, data);
    assert.deepEqual([galat, peringatan], [[], []], d.key);
  }
});
