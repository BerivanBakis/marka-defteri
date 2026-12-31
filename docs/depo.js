// Kayıtları bu cihazdaki tarayıcı deposunda (IndexedDB) tutar ve app.js'in beklediği arayüzü sağlar.
{
const dinleyen = new Set(), kanal = 'BroadcastChannel' in window ? new BroadcastChannel('defter') : null;
const ac = new Promise((ok, hata) => {
  const i = indexedDB.open('marka-defteri', 1);
  i.onupgradeneeded = () => i.result.createObjectStore('kayit');
  i.onsuccess = () => ok(i.result); i.onerror = () => hata(i.error);
});
const cevir = h => ({ code: h?.name === 'QuotaExceededError' ? 'quota_exceeded' : 'depo', message: String(h) });
const degisti = p => { for (const d of dinleyen) if (d.ilgili(p)) d.oku(); };
if (kanal) kanal.onmessage = m => degisti(m.data);
// Söz, işlem diske yazılınca (oncomplete) tutulur.
const yaz = async (p, is) => {
  const db = await ac.catch(h => { throw cevir(h); });
  await new Promise((ok, hata) => {
    const t = db.transaction('kayit', 'readwrite', { durability: 'strict' });
    is(t.objectStore('kayit')); t.oncomplete = ok; t.onabort = t.onerror = () => hata(cevir(t.error));
  });
  degisti(p); kanal?.postMessage(p);
};
const oku = async f => { const db = await ac; return new Promise((ok, hata) => { const i = f(db.transaction('kayit').objectStore('kayit')); i.onsuccess = () => ok(i.result); i.onerror = () => hata(i.error); }); };
const izle = (ilgili, al, ver, hata) => {
  let no = 0; // geç gelen eski okuma yenisinin üstüne yazmasın
  const d = { ilgili, oku: () => { const n = ++no; al().then(s => { if (n === no) ver(s); }, h => hata?.(cevir(h))); } };
  dinleyen.add(d); d.oku(); return () => dinleyen.delete(d);
};
const son = p => p.slice(p.lastIndexOf('/') + 1), anne = p => p.slice(0, p.lastIndexOf('/')), metadata = { fromCache: false };
const db = {
  doc: p => ({
    set: d => yaz(p, s => s.put(d, p)), delete: () => yaz(p, s => s.delete(p)),
    onSnapshot: (ver, hata) => izle(x => x === p, () => oku(s => s.get(p)), v => ver({ id: son(p), exists: v !== undefined, data: () => v, metadata }), hata)
  }),
  collection: c => ({
    onSnapshot: (ver, hata) => izle(x => anne(x) === c, async () => {
      const a = IDBKeyRange.bound(c + '/', c + '0', false, true), db = await ac;
      return new Promise((ok, hata) => { const t = db.transaction('kayit'), s = t.objectStore('kayit'), k = s.getAllKeys(a), v = s.getAll(a); t.oncomplete = () => ok(k.result.map((x, i) => [x, v.result[i]]).filter(x => anne(x[0]) === c)); t.onabort = () => hata(t.error); });
    }, l => ver({ docs: l.map(([k, v]) => ({ id: son(k), data: () => v })), metadata }), hata)
  })
};

/* ---- Yedek hatırlatması ---- */
const HAFTA = 7 * 864e5, bellek = { al: k => { try { return localStorage.getItem(k); } catch { return null; } }, koy: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const hatirlat = async () => {
  const n = await oku(s => s.count()).catch(() => 0), son = +bellek.al('sonYedek') || 0, ilk = +bellek.al('ilkKayit') || 0;
  if (n && !ilk) bellek.koy('ilkKayit', Date.now());
  document.getElementById('yedek-hatirlat').hidden = !(n > 3 && Date.now() - Math.max(son, ilk || Date.now()) > HAFTA);
};
const downloads = { save: async ({ filename, data }) => {
  const a = document.createElement('a'), u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: filename.endsWith('.csv') ? 'text/csv;charset=utf-8' : 'application/json' }));
  a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  if (filename.endsWith('.json')) { bellek.koy('sonYedek', Date.now()); hatirlat(); }
  return { status: 'saved' };
} };
window.claude = { use: async ad => ad === 'db' ? ac.then(() => db, () => null) : ad === 'downloads' ? downloads : null };

/* ---- Telefona kurma ---- */
let kur = null;
const kurulu = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
addEventListener('beforeinstallprompt', o => { o.preventDefault(); kur = o; document.getElementById('kur').hidden = false; });
addEventListener('appinstalled', () => { document.getElementById('kur').hidden = true; });
addEventListener('DOMContentLoaded', () => {
  const b = document.getElementById('kur');
  if (!kurulu && /iPhone|iPad/.test(navigator.userAgent)) b.hidden = false;
  b.onclick = () => { if (kur) { kur.prompt(); kur = null; } else document.getElementById('kur-ios').showModal(); };
  document.getElementById('kur-kapat').onclick = () => document.getElementById('kur-ios').close();
  hatirlat(); dinleyen.add({ ilgili: () => true, oku: hatirlat });
});
// Tarayıcıdan, yer açmak için bu kayıtları silmemesini ister.
addEventListener('pointerdown', () => navigator.storage?.persist?.().catch(() => {}), { once: true });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
