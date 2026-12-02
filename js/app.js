import { MODE, RESERVED, buatIndeks, drafSatuBaris, render as susun, rujukanKe, teksMode, tokenTakDikenal } from "./expand.js";
import { cari, daftarKategori } from "./search.js";
import { bersihkan, bukaStore } from "./store.js";

const $ = (s) => document.querySelector(s);
const html = document.documentElement;
const el = {
  q: $("#q"), daftar: $("#daftar"), kategori: $("#kategori"), banner: $("#banner"), status: $("#status"),
  toast: $("#toast"), catatan: $("#catatan-mode"), menu: $("#menu"), btnMenu: $("#btn-menu"), btnBaru: $("#btn-baru"),
  berkas: $("#berkas"), dlg: $("#dlg"), form: $("#form"), galat: $("#galat"), pvTg: $("#pv-tg"), pvOx: $("#pv-ox"),
  hitung: $("#hitung"), btnHapus: $("#btn-hapus"), btnSimpan: $("#btn-simpan"), btnDraf: $("#btn-draf"),
  dlgJudul: $("#dlg-judul"), dlKategori: $("#dl-kategori"),
};

const LABEL = { [MODE.TG]: "Telegram/WhatsApp", [MODE.OTOMAX]: "OtomaX" };
const CATATAN = {
  [MODE.TG]: "Telegram / WhatsApp: jawaban bertingkat, baris baru ikut tersalin.",
  [MODE.OTOMAX]: "OtomaX: satu baris. Jawaban yang tersalin tidak memuat Enter sama sekali.",
};

const state = {
  items: [], indeks: new Map(), store: null, status: {},
  mode: localStorage.getItem("csaemitra.mode") === MODE.OTOMAX ? MODE.OTOMAX : MODE.TG,
  kueri: "", kategori: null, aktif: 0, tampil: [], edit: null,
};

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const katDari = (it) => it.kategori || "Lain-lain";
const bisaUbah = () => Boolean(state.store && state.store.canEdit);

/* ---------- toast & clipboard ---------- */

let timerToast;
function toast(pesan, galat = false) {
  el.toast.textContent = pesan;
  el.toast.classList.toggle("galat", galat);
  el.toast.classList.add("tampil");
  clearTimeout(timerToast);
  timerToast = setTimeout(() => el.toast.classList.remove("tampil"), galat ? 4200 : 1900);
}

async function keClipboard(teks) {
  try {
    await navigator.clipboard.writeText(teks);
    return true;
  } catch { /* lanjut ke cara lama */ }
  const ta = document.createElement("textarea");
  ta.value = teks;
  ta.style.cssText = "position:fixed;opacity:0;top:0;left:0";
  document.body.append(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { /* ok tetap false */ }
  ta.remove();
  return ok;
}

async function salin(it, kartu) {
  const teks = susun(it, state.mode, state.indeks);
  const ok = await keClipboard(teks);
  if (ok) {
    toast(`✓ Tersalin: ${it.key} · ${LABEL[state.mode]} · ${teks.length} karakter`);
    if (kartu) {
      kartu.classList.add("tersalin");
      setTimeout(() => kartu.classList.remove("tersalin"), 700);
    }
  } else {
    toast("✗ Gagal menyalin. Izinkan akses clipboard untuk situs ini.", true);
  }
  fokusCari();
}

function fokusCari() {
  el.q.focus({ preventScroll: true });
  el.q.select();
}

/* ---------- tampilan ---------- */

// Hanya untuk dilihat di kartu: baris kosong dibuang supaya isi yang penting tidak terpotong.
const ringkas = (teks) => teks.replace(/^\s+/, "").replace(/\n\s*\n+/g, "\n");
const pratinjau = (teks) =>
  esc(ringkas(teks)).replace(/\{([^{}]*)\}/g, (_, n) => `<span class="tok">${n}</span>`);

function hitungTampil() {
  const semua = state.kategori ? state.items.filter((i) => katDari(i) === state.kategori) : state.items;
  if (state.kueri) return cari(semua, state.kueri);
  return daftarKategori(semua).flatMap((k) =>
    semua.filter((i) => katDari(i) === k.nama).sort((a, b) => a.urut - b.urut));
}

function kartuHtml(it, idx) {
  const alias = it.alias && it.alias.length ? `<span class="alias" title="Kode lama">${it.alias.map(esc).join(" · ")}</span>` : "";
  const ubah = bisaUbah() ? `<button type="button" class="ubah" data-aksi="ubah" aria-label="Ubah ${esc(it.key)}">Ubah</button>` : "";
  const kat = state.kueri ? `<span class="kat">${esc(katDari(it))}</span>` : "";
  const aktif = state.kueri && idx === state.aktif ? " aktif" : "";
  const panjang = teksMode(it, state.mode).length;
  return `<article class="kartu${aktif}" data-key="${esc(it.key)}" data-idx="${idx}" tabindex="0" role="button" aria-label="Salin ${esc(it.key)}">
    <div class="kepala"><code class="kunci">${esc(it.key)}</code><span class="judul">${esc(it.judul || "")}</span>${alias}<span class="ruang"></span>${kat}<span class="panjang">${panjang}</span>${ubah}</div>
    <p class="isi">${pratinjau(teksMode(it, state.mode))}</p>
  </article>`;
}

function gambarDaftar() {
  state.tampil = hitungTampil();
  state.aktif = Math.max(0, Math.min(state.aktif, state.tampil.length - 1));
  if (!state.items.length && !state.status.mode) {
    el.daftar.innerHTML = `<p class="kosong">Memuat jawaban&hellip;</p>`;
    return;
  }
  if (!state.tampil.length) {
    const baru = bisaUbah() && state.kueri
      ? ` <button type="button" class="utama" data-aksi="baru-kueri">Buat jawaban &ldquo;${esc(state.kueri.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, ""))}&rdquo;</button>` : "";
    el.daftar.innerHTML = `<p class="kosong">${state.kueri ? `Tidak ada jawaban untuk &ldquo;${esc(state.kueri)}&rdquo;.` : "Belum ada jawaban."}${baru}</p>`;
    return;
  }
  let keluar = "";
  let grup = null;
  state.tampil.forEach((it, idx) => {
    if (!state.kueri && katDari(it) !== grup) {
      grup = katDari(it);
      const n = state.tampil.filter((x) => katDari(x) === grup).length;
      keluar += `<h2 class="grup">${esc(grup)} <span>${n}</span></h2>`;
    }
    keluar += kartuHtml(it, idx);
  });
  el.daftar.innerHTML = keluar;
}

function gambarKategori() {
  const daftar = daftarKategori(state.items);
  const chip = (nama, label, jumlah) =>
    `<button type="button" class="chip" data-kat="${esc(nama)}" aria-pressed="${(state.kategori || "") === nama}">${esc(label)} <span>${jumlah}</span></button>`;
  el.kategori.innerHTML = state.items.length
    ? chip("", "Semua", state.items.length) + daftar.map((k) => chip(k.nama, k.nama, k.jumlah)).join("")
    : "";
  el.dlKategori.innerHTML = daftar.map((k) => `<option value="${esc(k.nama)}">`).join("");
}

function gambarBanner() {
  const s = state.status;
  let isi = "";
  if (s.mode === "firestore" && s.kosong) {
    isi = `<div class="banner info">Database masih kosong. <button type="button" class="utama" data-aksi="impor-repo">Impor jawaban dari data repo</button></div>`;
  } else if (s.mode === "repo") {
    isi = s.alasan
      ? `<div class="banner peringatan">${esc(s.alasan)}. Menampilkan data dari repo (baca-saja).</div>`
      : `<div class="banner info">Mode baca-saja: data dari repo. Sambungkan Firestore (lihat README) supaya perubahan tersimpan di semua komputer.</div>`;
  } else if (s.mode === "galat") {
    isi = `<div class="banner peringatan">Gagal memuat data: ${esc(s.alasan || "tidak diketahui")}</div>`;
  }
  el.banner.innerHTML = isi;
}

function gambarStatus() {
  const s = state.status;
  const n = state.items.length;
  let teks = "";
  let kelas = "";
  if (s.mode === "firestore") {
    teks = s.dariCache ? `Memakai salinan di perangkat (offline?) · ${n} jawaban` : `Tersambung ke Firestore · ${n} jawaban`;
    if (s.tertunda) teks += " · perubahan menunggu terkirim";
    kelas = s.dariCache ? "tengah" : "baik";
  } else if (s.mode === "repo") {
    teks = `Data dari repo (baca-saja) · ${n} jawaban`;
    kelas = "tengah";
  } else if (s.mode === "galat") {
    teks = "Tidak tersambung";
    kelas = "buruk";
  }
  el.status.innerHTML = teks ? `<span class="titik ${kelas}"></span>${esc(teks)}` : "";
  el.btnBaru.disabled = !bisaUbah();
  el.btnBaru.title = bisaUbah() ? "Tambah jawaban baru" : "Mode baca-saja";
  $("#mn-impor").disabled = !bisaUbah();
  $("#mn-repo").disabled = !bisaUbah();
}

function gambarSemua() {
  gambarKategori();
  gambarBanner();
  gambarStatus();
  gambarDaftar();
}

function setMode(mode) {
  state.mode = mode;
  localStorage.setItem("csaemitra.mode", mode);
  html.dataset.mode = mode;
  document.title = `[${mode === MODE.OTOMAX ? "OtomaX" : "TG/WA"}] CS Aemitra`;
  el.catatan.textContent = CATATAN[mode];
  document.querySelectorAll(".mode button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.mode === mode)));
  gambarDaftar();
}

function geserAktif(arah) {
  if (!state.tampil.length) return;
  state.aktif = (state.aktif + arah + state.tampil.length) % state.tampil.length;
  el.daftar.querySelectorAll(".kartu").forEach((k) => k.classList.toggle("aktif", Number(k.dataset.idx) === state.aktif));
  const k = el.daftar.querySelector(`.kartu[data-idx="${state.aktif}"]`);
  if (k) k.scrollIntoView({ block: "nearest" });
}

/* ---------- dialog ubah / baru ---------- */

const F = (nama) => el.form.elements[nama];

function bacaForm() {
  return {
    key: F("key").value.trim().toLowerCase(),
    kategori: F("kategori").value.trim() || "Lain-lain",
    judul: F("judul").value.trim(),
    alias: F("alias").value.split(/[,\s]+/).map((a) => a.trim().toLowerCase()).filter(Boolean),
    tg: F("tg").value.replace(/\r\n/g, "\n").replace(/\s+$/, ""),
    otomax: F("otomax").value.replace(/\s*[\r\n]+\s*/g, " ").trim(),
  };
}

function periksa(d) {
  const galat = [];
  const peringatan = [];
  const polaNama = /^[a-z0-9_]+$/;
  const lain = state.items.filter((i) => i.key !== d.key);
  const dipakai = (nama) => lain.find((i) => i.key === nama || (i.alias || []).includes(nama));

  if (!d.key) galat.push("Singkatan wajib diisi.");
  else if (!polaNama.test(d.key)) galat.push("Singkatan hanya boleh huruf kecil a-z, angka, dan garis bawah (_).");
  else if (RESERVED.includes(d.key)) galat.push(`"${d.key}" dipakai untuk token tanggal, pilih singkatan lain.`);
  else if (!state.edit && state.indeks.has(d.key)) galat.push(`Singkatan "${d.key}" sudah ada.`);

  for (const a of d.alias) {
    if (!polaNama.test(a)) galat.push(`Alias "${a}" tidak valid (hanya a-z, angka, garis bawah).`);
    else if (a === d.key) galat.push(`Alias "${a}" sama dengan singkatan.`);
    else if (RESERVED.includes(a)) galat.push(`Alias "${a}" dipakai untuk token tanggal.`);
    else if (dipakai(a)) galat.push(`Alias "${a}" sudah dipakai oleh "${dipakai(a).key}".`);
  }
  if (!d.tg.trim()) galat.push("Versi Telegram/WhatsApp masih kosong.");
  if (!d.otomax) galat.push("Versi OtomaX masih kosong (setiap jawaban perlu dua bentuk).");

  const indeksBaru = buatIndeks([...lain, { ...d, key: d.key || "_baru" }]);
  for (const [nama, teks] of [["Telegram/WhatsApp", d.tg], ["OtomaX", d.otomax]]) {
    const tak = tokenTakDikenal(teks, indeksBaru);
    if (tak.length) peringatan.push(`Versi ${nama}: token tidak dikenal ${tak.map((t) => `{${t}}`).join(", ")} (akan tampil apa adanya).`);
  }
  return { galat, peringatan, indeksBaru };
}

function segarkanDialog() {
  const d = bacaForm();
  const { galat, peringatan, indeksBaru } = periksa(d);
  const contoh = { ...d, key: d.key || "_baru" };
  el.pvTg.textContent = susun(contoh, MODE.TG, indeksBaru);
  el.pvOx.textContent = susun(contoh, MODE.OTOMAX, indeksBaru);
  el.hitung.textContent = `${d.otomax.length} karakter`;
  el.galat.innerHTML = galat.map((g) => `<li class="g">${esc(g)}</li>`).join("") + peringatan.map((g) => `<li class="p">${esc(g)}</li>`).join("");
  el.btnSimpan.disabled = galat.length > 0;
}

function bukaDialog(it, awal = {}) {
  state.edit = it;
  el.dlgJudul.textContent = it ? `Ubah: ${it.key}` : "Jawaban baru";
  F("key").value = it ? it.key : awal.key || "";
  F("key").readOnly = Boolean(it);
  F("kategori").value = it ? katDari(it) : state.kategori || "";
  F("alias").value = it ? (it.alias || []).join(", ") : "";
  F("judul").value = it ? it.judul || "" : "";
  F("tg").value = it ? it.tg : "";
  F("otomax").value = it ? it.otomax : "";
  el.btnHapus.hidden = !it;
  segarkanDialog();
  el.dlg.showModal();
  (it ? F("tg") : F("key")).focus();
}

async function simpan(e) {
  e.preventDefault();
  const d = bacaForm();
  if (periksa(d).galat.length) return;
  const urut = state.edit ? state.edit.urut : Math.max(0, ...state.items.map((i) => i.urut)) + 1;
  el.btnSimpan.disabled = true;
  try {
    const hasil = await state.store.save({ ...d, urut });
    el.dlg.close();
    toast(hasil === "tertunda" ? `Tersimpan di perangkat, akan terkirim saat online: ${d.key}` : `✓ Tersimpan: ${d.key}`);
  } catch (err) {
    toast(`✗ Gagal menyimpan: ${err.code || err.message}`, true);
    el.btnSimpan.disabled = false;
  }
}

async function hapus() {
  const it = state.edit;
  if (!it) return;
  const pakai = rujukanKe(state.items, it.key);
  const peringatan = pakai.length ? `\n\nDipanggil lewat {${it.key}} oleh: ${pakai.join(", ")}. Token itu akan tampil apa adanya.` : "";
  if (!confirm(`Hapus jawaban "${it.key}"?${peringatan}\n\nUnduh cadangan dulu kalau ragu.`)) return;
  try {
    await state.store.remove(it.key);
    el.dlg.close();
    toast(`Dihapus: ${it.key}`);
  } catch (err) {
    toast(`✗ Gagal menghapus: ${err.code || err.message}`, true);
  }
}

/* ---------- menu: cadangan, impor, pulihkan ---------- */

function unduhCadangan() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  const nama = `cs-aemitra-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
  const blob = new Blob([JSON.stringify(state.items.map(bersihkan), null, 2) + "\n"], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`✓ Cadangan diunduh: ${nama}`);
}

async function imporDaftar(daftar, sumber) {
  if (!Array.isArray(daftar) || !daftar.length || !daftar.every((i) => i && typeof i.key === "string" && typeof i.tg === "string" && typeof i.otomax === "string")) {
    toast("✗ Berkas tidak dikenali: harus daftar jawaban dengan key, tg, dan otomax.", true);
    return;
  }
  const bersih = daftar.map(bersihkan).filter((i) => /^[a-z0-9_]{1,40}$/.test(i.key));
  if (bersih.length !== daftar.length) {
    toast("✗ Ada singkatan yang tidak valid di berkas itu; tidak ada yang diimpor.", true);
    return;
  }
  if (!confirm(`Impor ${bersih.length} jawaban dari ${sumber}?\nJawaban dengan singkatan yang sama akan ditimpa.`)) return;
  try {
    const n = await state.store.seed(bersih);
    toast(`✓ ${n} jawaban diimpor`);
  } catch (err) {
    toast(`✗ Gagal mengimpor: ${err.code || err.message}`, true);
  }
}

async function imporDariRepo() {
  try {
    await imporDaftar(await state.store.dataRepo(), "data repo");
  } catch (err) {
    toast(`✗ Data repo tidak terbaca: ${err.message}`, true);
  }
}

/* ---------- pasang kejadian ---------- */

el.q.addEventListener("input", () => {
  state.kueri = el.q.value.trim();
  state.aktif = 0;
  gambarDaftar();
});

el.q.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown") { e.preventDefault(); geserAktif(1); }
  else if (e.key === "ArrowUp") { e.preventDefault(); geserAktif(-1); }
  else if (e.key === "Enter") {
    e.preventDefault();
    const it = state.kueri && state.tampil[state.aktif];
    if (it) salin(it, el.daftar.querySelector(`.kartu[data-idx="${state.aktif}"]`));
  } else if (e.key === "Escape" && el.q.value) {
    el.q.value = "";
    state.kueri = "";
    gambarDaftar();
  }
});

el.daftar.addEventListener("click", (e) => {
  const aksi = e.target.closest("[data-aksi]");
  if (aksi) {
    const a = aksi.dataset.aksi;
    if (a === "ubah") bukaDialog(state.items.find((i) => i.key === aksi.closest(".kartu").dataset.key));
    else if (a === "baru-kueri") bukaDialog(null, { key: state.kueri.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") });
    return;
  }
  const k = e.target.closest(".kartu");
  if (k) salin(state.items.find((i) => i.key === k.dataset.key), k);
});

el.daftar.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("kartu")) {
    e.preventDefault();
    salin(state.items.find((i) => i.key === e.target.dataset.key), e.target);
  }
});

el.banner.addEventListener("click", (e) => {
  if (e.target.closest('[data-aksi="impor-repo"]')) imporDariRepo();
});

el.kategori.addEventListener("click", (e) => {
  const c = e.target.closest(".chip");
  if (!c) return;
  state.kategori = c.dataset.kat || null;
  state.aktif = 0;
  gambarKategori();
  gambarDaftar();
});

document.querySelectorAll(".mode button").forEach((b) => b.addEventListener("click", () => { setMode(b.dataset.mode); fokusCari(); }));

document.addEventListener("keydown", (e) => {
  if (el.dlg.open) return;
  if (e.altKey && (e.code === "Digit1" || e.code === "Digit2")) {
    e.preventDefault();
    setMode(e.code === "Digit1" ? MODE.TG : MODE.OTOMAX);
  } else if (e.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    e.preventDefault();
    fokusCari();
  }
});

window.addEventListener("focus", () => { if (!el.dlg.open) fokusCari(); });

// menu
el.btnMenu.addEventListener("click", (e) => {
  e.stopPropagation();
  el.menu.hidden = !el.menu.hidden;
  el.btnMenu.setAttribute("aria-expanded", String(!el.menu.hidden));
});
document.addEventListener("click", () => { el.menu.hidden = true; el.btnMenu.setAttribute("aria-expanded", "false"); });
$("#mn-unduh").addEventListener("click", unduhCadangan);
$("#mn-impor").addEventListener("click", () => el.berkas.click());
$("#mn-repo").addEventListener("click", imporDariRepo);
el.berkas.addEventListener("change", async () => {
  const f = el.berkas.files[0];
  el.berkas.value = "";
  if (!f) return;
  try {
    await imporDaftar(JSON.parse(await f.text()), `berkas ${f.name}`);
  } catch {
    toast("✗ Berkas bukan JSON yang valid.", true);
  }
});

// dialog
el.btnBaru.addEventListener("click", () => bukaDialog(null));
$("#btn-batal").addEventListener("click", () => el.dlg.close());
el.btnHapus.addEventListener("click", hapus);
el.form.addEventListener("submit", simpan);
el.form.addEventListener("input", segarkanDialog);
F("otomax").addEventListener("keydown", (e) => { if (e.key === "Enter") e.preventDefault(); });
F("otomax").addEventListener("input", () => {
  const ta = F("otomax");
  const baru = ta.value.replace(/\s*[\r\n]+\s*/g, " ");
  if (baru !== ta.value) {
    const pos = Math.min(ta.selectionStart, baru.length);
    ta.value = baru;
    ta.setSelectionRange(pos, pos);
  }
});
el.btnDraf.addEventListener("click", () => {
  const tg = F("tg").value;
  if (!tg.trim()) { toast("Isi versi Telegram/WhatsApp dulu.", true); return; }
  if (F("otomax").value.trim() && !confirm("Isi versi OtomaX akan ditimpa dengan draf baru. Lanjut?")) return;
  F("otomax").value = drafSatuBaris(tg);
  segarkanDialog();
});

// tinggi header dipakai untuk scroll-margin kartu
new ResizeObserver(([e]) => html.style.setProperty("--tinggi-atas", `${Math.ceil(e.target.getBoundingClientRect().height)}px`))
  .observe($(".atas"));

/* ---------- mulai ---------- */

setMode(state.mode);
gambarDaftar();
fokusCari();

state.store = await bukaStore({
  onData: (items) => {
    state.items = items;
    state.indeks = buatIndeks(items);
    if (state.kategori && !items.some((i) => katDari(i) === state.kategori)) state.kategori = null;
    gambarSemua();
  },
  onStatus: (s) => {
    state.status = s;
    gambarBanner();
    gambarStatus();
    gambarDaftar();
  },
});
