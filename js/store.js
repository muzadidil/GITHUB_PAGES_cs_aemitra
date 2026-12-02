// Penyimpanan jawaban: Firestore bila firebase-config.js sudah diisi,
// kalau belum (atau Firestore gagal) memakai data/jawaban.json dalam mode baca-saja.

import { firebaseConfig } from "./firebase-config.js";

const SDK = "https://www.gstatic.com/firebasejs/11.10.0";
export const KOLEKSI = "jawaban";

const tunda = (ms) => new Promise((r) => setTimeout(r, ms));

export const firestoreDiisi = () =>
  Boolean(firebaseConfig.projectId && firebaseConfig.apiKey && firebaseConfig.appId);

/** Hanya bidang yang dikenal, dengan tipe yang pasti (sama dengan yang diizinkan firestore.rules). */
export function bersihkan(r) {
  return {
    key: String(r.key ?? ""),
    kategori: String(r.kategori || "Lain-lain"),
    judul: String(r.judul || ""),
    alias: Array.isArray(r.alias) ? r.alias.map(String) : [],
    tg: String(r.tg ?? ""),
    otomax: String(r.otomax ?? ""),
    urut: Number.isFinite(r.urut) ? r.urut : 0,
  };
}

export async function bacaDataRepo() {
  const res = await fetch("./data/jawaban.json", { cache: "no-cache" });
  if (!res.ok) throw new Error(`data/jawaban.json: HTTP ${res.status}`);
  const daftar = await res.json();
  return daftar.map(bersihkan).filter((i) => i.key).sort((a, b) => a.urut - b.urut);
}

const bacaSaja = () => {
  throw new Error("Mode baca-saja: sambungkan Firestore dulu (lihat README).");
};

/**
 * Membuka penyimpanan. `onData(items)` dipanggil tiap data berubah,
 * `onStatus(status)` tiap keadaan sambungan berubah.
 */
export async function bukaStore({ onData, onStatus }) {
  const modeRepo = async (alasan) => {
    try {
      const items = await bacaDataRepo();
      onData(items);
      onStatus({ mode: "repo", canEdit: false, jumlah: items.length, alasan });
    } catch (e) {
      onData([]);
      onStatus({ mode: "galat", canEdit: false, jumlah: 0, alasan: String(e.message || e) });
    }
    return { canEdit: false, save: bacaSaja, remove: bacaSaja, seed: bacaSaja, dataRepo: bacaDataRepo };
  };

  if (!firestoreDiisi()) return modeRepo("");

  let fs, db;
  try {
    const [{ initializeApp }, firestore] = await Promise.all([
      import(`${SDK}/firebase-app.js`),
      import(`${SDK}/firebase-firestore.js`),
    ]);
    fs = firestore;
    const app = initializeApp(firebaseConfig);
    try {
      db = fs.initializeFirestore(app, {
        localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
      });
    } catch {
      db = fs.getFirestore(app); // penyimpanan offline tidak tersedia (mis. mode privat)
    }
  } catch (e) {
    return modeRepo(`Firebase tidak bisa dimuat: ${e.message || e}`);
  }

  let adaData = false;
  fs.onSnapshot(
    fs.collection(db, KOLEKSI),
    (snap) => {
      const items = snap.docs.map((d) => bersihkan(d.data())).filter((i) => i.key).sort((a, b) => a.urut - b.urut);
      adaData = true;
      onData(items);
      onStatus({
        mode: "firestore",
        canEdit: true,
        jumlah: items.length,
        dariCache: snap.metadata.fromCache,
        tertunda: snap.metadata.hasPendingWrites,
        kosong: snap.empty && !snap.metadata.fromCache,
      });
    },
    async (err) => {
      if (adaData) {
        onStatus({ mode: "galat", canEdit: false, alasan: err.code || String(err.message || err) });
        return;
      }
      await modeRepo(`Firestore menolak (${err.code || err.message}) - periksa firestore.rules`);
    },
  );

  const kirim = (janji) => {
    janji.catch(() => {});
    return Promise.race([janji.then(() => "ok"), tunda(6000).then(() => "tertunda")]);
  };

  return {
    canEdit: true,
    dataRepo: bacaDataRepo,
    save: (item) => {
      const b = bersihkan(item);
      return kirim(fs.setDoc(fs.doc(db, KOLEKSI, b.key), b));
    },
    remove: (key) => kirim(fs.deleteDoc(fs.doc(db, KOLEKSI, key))),
    seed: async (items) => {
      const daftar = items.map(bersihkan).filter((i) => i.key);
      for (let i = 0; i < daftar.length; i += 400) {
        const batch = fs.writeBatch(db);
        for (const it of daftar.slice(i, i + 400)) batch.set(fs.doc(db, KOLEKSI, it.key), it);
        await batch.commit();
      }
      return daftar.length;
    },
  };
}
