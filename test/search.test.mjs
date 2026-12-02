import test from "node:test";
import assert from "node:assert/strict";
import { cari, daftarKategori } from "../js/search.js";

const items = [
  { key: "halo", kategori: "Sapaan", judul: "sapaan pembuka", alias: ["1", "1t"], tg: "Hi kak", otomax: "Hi kak", urut: 1 },
  { key: "tiket", kategori: "Deposit", judul: "transfer sesuai tiket diproses otomatis", alias: [], tg: "Transfer sesuai tiket", otomax: "Transfer sesuai tiket", urut: 2 },
  { key: "tiket_otomatis", kategori: "Deposit", judul: "sudah kirim sesuai tiket", alias: [], tg: "tunggu", otomax: "tunggu", urut: 3 },
  { key: "id_agen", kategori: "Akun", judul: "cara cek ID Agen", alias: ["ida"], tg: "ketik STOK", otomax: "ketik STOK", urut: 4 },
  { key: "batal", kategori: "Transaksi", judul: "tidak bisa dibatalkan", alias: ["31"], tg: "sedang dicek", otomax: "sedang dicek", urut: 5 },
];

test("kecocokan persis singkatan menang atas awalan", () => {
  assert.deepEqual(cari(items, "tiket").map((i) => i.key), ["tiket", "tiket_otomatis"]);
});

test("kode lama ikut dicari", () => {
  assert.equal(cari(items, "31")[0].key, "batal");
  assert.equal(cari(items, "1")[0].key, "halo");
});

test("kata dalam singkatan bergaris bawah, dengan spasi atau garis bawah", () => {
  assert.equal(cari(items, "agen")[0].key, "id_agen");
  assert.equal(cari(items, "id agen")[0].key, "id_agen");
  assert.equal(cari(items, "id_agen")[0].key, "id_agen");
});

test("semua kata harus cocok; isi jawaban ikut dicari", () => {
  assert.deepEqual(cari(items, "stok agen").map((i) => i.key), ["id_agen"]);
  assert.deepEqual(cari(items, "zzz"), []);
  assert.deepEqual(cari(items, "stok").map((i) => i.key), ["id_agen"]);
});

test("huruf besar dan tanda aksara diabaikan", () => {
  assert.equal(cari(items, "TIKET")[0].key, "tiket");
});

test("kueri kosong mengembalikan semuanya", () => {
  assert.equal(cari(items, "  ").length, items.length);
});

test("kategori diurutkan menurut kemunculan pertama", () => {
  assert.deepEqual(daftarKategori(items), [
    { nama: "Sapaan", jumlah: 1 },
    { nama: "Deposit", jumlah: 2 },
    { nama: "Akun", jumlah: 1 },
    { nama: "Transaksi", jumlah: 1 },
  ]);
});
