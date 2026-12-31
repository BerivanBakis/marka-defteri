{
const H = globalThis.Hesap, { sayi, r2 } = H;
const $ = i => document.getElementById(i);
const e = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const nf = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), nf0 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }), nf1 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 });
const tl = x => nf.format(r2(x)) + ' ₺', tl0 = x => nf0.format(r2(x)) + ' ₺';
const yz = (n) => n ? String(r2(n)).replace('.', ',') : '';
const bugun = () => H.gunYaz(new Date());
const trh = t => t.split('-').reverse().join('.');
const kucuk = s => String(s ?? '').toLocaleLowerCase('tr');
const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const eksi = x => x < 0 ? ' class="eksi"' : '';
const kimlik = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---- Veri ---- */
// Siparişler çeyrek yıllık koleksiyonlarda durur (kimliğin başı çeyreği söyler); böylece yıllarca büyüyebilir.
const ILK = 2026 * 4 + 3;
const ceyrekNo = () => { const d = new Date(); return Math.max(ILK, d.getFullYear() * 4 + Math.floor(d.getMonth() / 3)); };
const ceyrekAd = n => Math.floor(n / 4) + 'q' + (n % 4 + 1);
const yol = (tur, id) => tur === 'satislar' ? `satislar/${id.split('-')[0]}/kayit/${id}` : `${tur}/${id}`;
const TURLER = ['urunler', 'alislar', 'satislar', 'hareketler', 'stoklar'];
const veri = Object.fromEntries(TURLER.map(t => [t, []]));
let ayar = { ...H.AYAR }, D = null, db = null, indir = null;
const depo = {}, durumlar = {};
let zaman, gecikti = false, ceyrekSon = ILK - 1;

function hesapla() {
  for (const t of TURLER) veri[t] = [];
  for (const k in depo) veri[k.split('/')[0]].push(...depo[k]);
  D = H.defter(veri, ayar, bugun());
}
const geldi = () => Object.keys(durumlar).length > 0 && Object.values(durumlar).every(Boolean);
const onayli = () => geldi() && Object.values(durumlar).every(x => x === 2);
function tazele() { clearTimeout(zaman); zaman = setTimeout(() => { hesapla(); if (geldi()) { uyar(); ciz(); if (F) canliCiz(); } }, 25); }
function uyar(m) {
  const x = m || (gecikti && !onayli() ? 'Kayıtlara tam ulaşılamıyor, gördüklerin güncel olmayabilir. Sayfayı yenile.' : '');
  $('uyari').hidden = !x; $('uyari').textContent = x;
}
const kopma = h => { uyar(h.code === 'revoked' ? 'Kayıt bağlantısı kesildi. Sayfayı yenile.' : 'Kayıtlar okunamadı. Sayfayı yenileyip tekrar dene.'); };
function dinle(anahtar, ref) {
  durumlar[anahtar] = 0;
  ref.onSnapshot(s => {
    durumlar[anahtar] = s.metadata.fromCache ? Math.max(1, durumlar[anahtar]) : 2;
    if (anahtar === 'ayar') ayar = { ...H.AYAR, ...(s.exists ? s.data() : {}) };
    else depo[anahtar] = s.docs.map(d => ({ ...d.data(), id: d.id }));
    tazele();
  }, kopma);
}
function ceyrekler() { for (const n = ceyrekNo(); ceyrekSon < n;) { ceyrekSon++; const q = ceyrekAd(ceyrekSon); dinle('satislar/' + q, db.collection(`satislar/${q}/kayit`)); } }

const sira = {};
function yaz(p, d) { // aynı kayda yazmalar sıraya girer; d null ise siler
  const is = () => d ? db.doc(p).set(d) : db.doc(p).delete();
  const s = (sira[p] || Promise.resolve()).catch(() => {}).then(is).catch(h => {
    if (h.code !== 'unavailable') throw h;
    return new Promise(r => setTimeout(r, 600 + Math.random() * 600)).then(is);
  });
  sira[p] = s; return s;
}
const hataMetni = h => ({ quota_exceeded: 'Kayıt alanı doldu. Eski kayıtları yedekleyip sil.', resource_exhausted: 'Çok hızlı işlem yapıldı. Birkaç saniye sonra tekrar dene.', invalid_argument: 'Kaydedilemedi. Bu defterde yazma yetkin olmayabilir.' })[h && h.code] || 'Kaydedilemedi. Sayfayı yenileyip tekrar dene.';
const govde = ({ id, ...d }) => JSON.parse(JSON.stringify(d));
async function kaydet(tur, k) { if (!db) throw {}; if (tur === 'satislar') ceyrekler(); await yaz(yol(tur, k.id), govde(k)); }
const yeniId = tur => tur === 'satislar' ? ceyrekAd(ceyrekNo()) + '-' + kimlik() : kimlik();
async function silGeri(tur, k, ad) {
  try { await yaz(yol(tur, k.id), null); bildir(ad + ' silindi.', () => kaydet(tur, k)); } catch (h) { bildir(hataMetni(h)); }
}
let notZ;
function bildir(m, geri) {
  const n = $('not'); n.textContent = m; n.hidden = false; clearTimeout(notZ);
  if (geri) { const b = document.createElement('button'); b.textContent = 'Geri al'; b.onclick = async () => { n.hidden = true; try { await geri(); } catch (h) { bildir(hataMetni(h)); } }; n.append(b); }
  notZ = setTimeout(() => n.hidden = true, geri ? 9000 : 4500);
}

/* ---- Yardımcılar ---- */
const bul = (tur, id) => veri[tur].find(x => x.id === id);
const urunAd = u => bul('urunler', u)?.ad ?? 'Silinmiş ürün';
const varAd = v => (v || '|').split('|').filter(Boolean).join(' / ') || 'Standart';
const DURUM = { hazir: 'Hazırlanıyor', kargoda: 'Kargoda', teslim: 'Teslim edildi', iptal: 'İptal' };
const ODEME = ['Havale / EFT', 'Kredi kartı', 'Kapıda ödeme', 'Pazaryeri', 'Nakit'];
const HTUR = { gider: 'Gider', gelir: 'Diğer gelir', sermaye: 'Kasaya koyduğum para', cekim: 'Kasadan aldığım para' };
const STOKN = ['Fire / defolu', 'Hediye / influencer', 'Numune', 'Sayım farkı'];
const kalemYaz = s => s.kalemler.map(k => `${k.adet} × ${urunAd(k.u)}${k.v && k.v !== '|' ? ' (' + varAd(k.v) + ')' : ''}`).join(', ');
const urunStok = u => (u.varyantlar || []).reduce((t, v) => t + D.stokOf(u.id, v.k), 0);
const azalan = () => veri.urunler.filter(u => !u.pasif).flatMap(u => u.varyantlar.map(v => ({ u, v: v.k, n: D.stokOf(u.id, v.k) })).filter(x => x.n <= (u.min || 0)));
const eskiYeni = (a, b) => a.tarih < b.tarih ? 1 : a.tarih > b.tarih ? -1 : (b.no || 0) - (a.no || 0);
const kopyala = async m => { try { await navigator.clipboard.writeText(m); bildir('Kopyalandı.'); } catch { bildir('Kopyalanamadı.'); } };

/* ---- Dönem ---- */
const S = { donem: 'ay', b: '', s: '', suz: 'hepsi', ara: '', uara: '', pasif: false, kac: 60, fiyat: { u: '', alis: '', satis: '', kargo: '', paket: '', kom: '', reklam: '', hedef: '30' }, ayar: null };
const DONEM = { ay: 'Bu ay', gecen: 'Geçen ay', '30': 'Son 30 gün', yil: 'Bu yıl', hep: 'Tüm zamanlar', ozel: 'Tarih seç' };
function aralik() {
  const t = bugun(), ay = t.slice(0, 8) + '01';
  if (S.donem === 'ay') return [ay, H.ayEkle(ay, 1).slice(0, 7) + '-00'];
  if (S.donem === 'gecen') return [H.ayEkle(ay, -1), ay.slice(0, 7) + '-00'];
  if (S.donem === '30') { const d = new Date(); d.setDate(d.getDate() - 29); return [H.gunYaz(d), t]; }
  if (S.donem === 'yil') return [t.slice(0, 4) + '-01-01', t.slice(0, 4) + '-12-31'];
  if (S.donem === 'ozel') return [S.b || ay, S.s || t];
  return ['0000', '9999'];
}
const donemSec = () => `<select id="donem" aria-label="Dönem" style="width:auto">${sec(DONEM, S.donem)}</select>` + (S.donem === 'ozel' ? `<input type="date" id="d-b" aria-label="Başlangıç" style="width:auto" value="${e(S.b)}"><input type="date" id="d-s" aria-label="Bitiş" style="width:auto" value="${e(S.s)}">` : '');
const sec = (o, s) => (Array.isArray(o) ? o.map(x => [x, x]) : Object.entries(o)).map(([k, v]) => `<option value="${e(k)}"${k === s ? ' selected' : ''}>${e(v)}</option>`).join('');
const cubuk = (ad, deger, en, metin, kar) => `<div class="cub"><span>${e(ad)}</span><span class="y"><i style="width:${en ? Math.max(0, deger) / en * 100 : 0}%"></i>${kar === undefined ? '' : `<i class="${kar < 0 ? 'z' : ''}" style="width:${en ? Math.min(100, Math.abs(kar) / en * 100) : 0}%"></i>`}</span><span class="d">${metin}</span></div>`;
const bosKutu = (m, act, b) => `<div class="bos"><p>${m}</p>${act ? `<button class="ana" data-a="${act}">${b}</button>` : ''}</div>`;
const ust = (ad, sag = '') => `<div class="ust"><h1>${ad}</h1><div class="sag">${sag}</div></div>`;
const sayilar = l => `<div class="sayilar">${l.map(([a, d, n]) => `<div><small>${a}</small><b${typeof d === 'number' ? eksi(d) : ''}>${typeof d === 'number' ? tl0(d) : e(d)}</b>${n ? `<small>${n}</small>` : ''}</div>`).join('')}</div>`;

/* ---- Ekranlar ---- */
const E = {};
E.ozet = ['Özet', () => {
  if (!veri.urunler.length && !veri.satislar.length) return `<div class="band"><h1>Defterin hazır, ilk kayıtları gir</h1><p style="margin-top:10px">Üç adımdan sonra kârını, stoğunu ve kasanı burada göreceksin.</p>
    <div class="adim"><button data-a="git" data-id="ayarlar">Oranlarını ayarla<span>Kanal komisyonları, kargo ücreti, KDV ve kasadaki para</span></button><button data-a="urun">Ürünlerini ekle<span>Alış ve satış fiyatı, renk, beden ve eldeki stok</span></button><button data-a="satis">İlk siparişi gir<span>Gerisini uygulama hesaplar</span></button></div></div>`;
  const [b, s] = aralik(), o = H.ozet(D.satirlar, b, s), k = H.kasa(veri, ayar, bugun()), top = o.ciro + o.gelir;
  const p = [['Ürün maliyeti', o.smm, 1], ['Kargo ve ambalaj', o.kargo + o.paket, 2], ['Komisyon', o.kom, 3], ['Giderler', o.gider + o.fire, 4], ['KDV payı', o.kdv, 5], ['Sana kalan', o.kar, 6]].filter(x => x[1] > 0.004);
  const pt = p.reduce((a, x) => a + x[1], 0);
  const hazir = veri.satislar.filter(x => x.durum === 'hazir').length, tahsil = veri.satislar.filter(x => x.durum !== 'iptal' && !x.tahsil).length, az = azalan();
  const is = [[hazir, `${hazir} sipariş kargolanmayı bekliyor`, 'kargolar'], [tahsil, `${tahsil} siparişin parası bekleniyor: ${tl0(k.alacak)}`, 'tahsil'], [az.length, `${az.length} renk/beden bitti ya da azaldı`, 'azalan'], [k.borc > 0, `Tedarikçilere ${tl0(k.borc)} borcun var`, 'alislar']].filter(x => x[0]);
  const ay0 = bugun().slice(0, 8) + '01', aylar = [5, 4, 3, 2, 1, 0].map(n => { const a = H.ayEkle(ay0, -n); return { ad: AYLAR[+a.slice(5, 7) - 1] + ' ' + a.slice(0, 4), ...H.ozet(D.satirlar, a, a.slice(0, 7) + '-31') }; });
  const en = Math.max(1, ...aylar.map(a => Math.max(a.ciro, Math.abs(a.kar))));
  const son = [...veri.satislar].sort(eskiYeni).slice(0, 5);
  return `<div class="band"><div class="ust" style="margin:0"><h1>${o.kar < 0 ? 'Zarar' : 'Net kâr'}</h1><div class="sag">${donemSec()}<button class="ana" data-a="satis">Sipariş ekle</button></div></div>
    <p class="buyuk${o.kar < 0 ? ' eksi' : ''}">${tl0(o.kar)}</p>
    <p>${tl0(o.ciro)} ciro, ${o.siparis} sipariş${top > 0 ? `. Her 100&nbsp;₺ gelirin ${o.kar < 0 ? 'üstüne ' + nf0.format(-o.kar / top * 100) + ' ₺ cebinden gitti' : nf0.format(o.kar / top * 100) + ' ₺’si sana kaldı'}.` : ''}</p>
    ${pt && top > 0 ? `<div class="serit" aria-hidden="true">${p.map(x => `<i style="width:${x[1] / pt * 100}%;background:var(--c${x[2]})"></i>`).join('')}</div><div class="pay">${p.map(x => `<span><i style="background:var(--c${x[2]})"></i>${x[0]} <b>${tl0(x[1])}</b></span>`).join('')}</div>` : ''}</div>
  <div class="ic">${sayilar([['Kasada olması gereken', k.para], ['Bekleyen tahsilat', k.alacak], ['Tedarikçi borcu', k.borc], ['Stoktaki mal (maliyet)', D.stokDeger, nf0.format(D.stokAdet) + ' adet'], ['Yapılan indirim', o.indirim]])}
  <div class="iki"><section><h2>Yapılacaklar</h2>${is.length ? is.map(x => `<div class="satir"><span>${x[1]}</span><button data-a="git" data-id="${x[2]}">Aç</button></div>`).join('') : '<p class="k">Bekleyen iş yok.</p>'}</section>
  <section><h2>Son 6 ay: ciro ve içindeki kâr</h2>${aylar.map(a => cubuk(a.ad, a.ciro, en, `${tl0(a.ciro)}<br><small${eksi(a.kar)}>${a.kar < 0 ? 'zarar' : 'kâr'} ${tl0(Math.abs(a.kar))}</small>`, a.kar)).join('')}</section></div>
  <h2>Son siparişler</h2>${son.length ? son.map(siparisSatir).join('') : bosKutu('Henüz sipariş yok.', 'satis', 'Sipariş ekle')}</div>`;
}];

function siparisSatir(s) {
  const t = H.satisTop(s), kar = D.satisKar.get(s.id), a = [];
  if (s.durum === 'hazir') a.push(`<button data-a="kargola" data-id="${e(s.id)}">Kargola</button>`);
  if (s.durum === 'kargoda') a.push(`<button data-a="teslim" data-id="${e(s.id)}">Teslim edildi</button>`);
  if (s.durum !== 'iptal' && !s.tahsil) a.push(`<button data-a="tahsil" data-id="${e(s.id)}">Para geldi</button>`);
  if (s.durum !== 'iptal' && s.durum !== 'hazir') a.push(`<button data-a="iade" data-id="${e(s.id)}">${s.iade ? 'İadeyi düzenle' : 'İade al'}</button>`);
  a.push(`<button data-a="satis" data-id="${e(s.id)}">Düzenle</button>`);
  return `<div class="satir"><div><div class="t">#${e(s.no)} ${e(s.musteri || 'İsimsiz müşteri')}</div><small>${trh(s.tarih)}, ${e(s.kanal)}</small><div>${e(kalemYaz(s))}</div></div>
    <div class="r">${tl(t.toplam)}${kar === undefined ? '' : `<br><small${eksi(kar)}>${kar < 0 ? 'zarar' : 'kâr'} ${tl(Math.abs(kar))}</small>`}</div>
    <div class="alt"><span class="et ${s.durum === 'hazir' ? 'u' : s.durum === 'iptal' ? 's' : ''}">${DURUM[s.durum] || ''}</span>${s.iade ? `<span class="et s">İade ${tl(s.iade.tutar)}</span>` : ''}${s.durum !== 'iptal' && !s.tahsil ? '<span class="et s">Para bekleniyor</span>' : ''}${s.takip ? `<span class="et s">${e(s.firma)} ${e(s.takip)}</span>` : ''}${a.join('')}</div></div>`;
}
const SUZ = { hepsi: ['Hepsi', () => true], hazir: ['Kargolanacak', s => s.durum === 'hazir'], kargoda: ['Kargoda', s => s.durum === 'kargoda'], teslim: ['Teslim edildi', s => s.durum === 'teslim'], tahsil: ['Para bekleyen', s => s.durum !== 'iptal' && !s.tahsil], iade: ['İade', s => s.iade], iptal: ['İptal', s => s.durum === 'iptal'] };
const dahaFazla = n => n > S.kac ? `<p style="margin-top:16px"><button data-a="daha">Daha fazla göster (${n - S.kac})</button></p>` : '';
E.siparisler = ['Siparişler', () => {
  const q = kucuk(S.ara).trim(), l = veri.satislar.filter(SUZ[S.suz][1]).filter(s => !q || kucuk([s.no, s.musteri, s.tel, s.takip, s.kanal, s.kupon, kalemYaz(s)].join(' ')).includes(q)).sort(eskiYeni);
  return `<div class="ic">${ust('Siparişler', '<button class="ana" data-a="satis">Sipariş ekle</button>')}
  <input type="search" id="ara" data-s="ara" placeholder="Müşteri, ürün, sipariş ya da takip no ara" aria-label="Sipariş ara" value="${e(S.ara)}" style="margin-bottom:10px">
  <div class="cip">${Object.entries(SUZ).map(([k, v]) => `<button data-a="suz" data-id="${k}" aria-pressed="${k === S.suz}">${v[0]} ${veri.satislar.filter(v[1]).length}</button>`).join('')}</div>
  ${l.length ? l.slice(0, S.kac).map(siparisSatir).join('') + dahaFazla(l.length) : veri.satislar.length ? bosKutu('Bu aramaya uyan sipariş yok.') : bosKutu('Henüz sipariş yok.', 'satis', 'İlk siparişi ekle')}</div>`;
}];

E.kargolar = ['Kargolar', () => {
  const [b, s] = aralik(), o = H.ozet(D.satirlar, b, s), ic = veri.satislar.filter(x => x.durum !== 'iptal' && x.tarih >= b && x.tarih <= s && (x.kargo || x.firma));
  const f = {}; for (const x of ic) { const k = x.firma || 'Firma yazılmamış'; (f[k] ??= { n: 0, t: 0 }).n++; f[k].t += x.kargo || 0; }
  const fl = Object.entries(f).sort((x, y) => y[1].t - x[1].t), en = Math.max(1, ...fl.map(x => x[1].t));
  const liste = d => veri.satislar.filter(x => x.durum === d).sort((x, y) => -eskiYeni(x, y));
  const kart = x => `<div class="satir"><div><div class="t">#${e(x.no)} ${e(x.musteri || 'İsimsiz müşteri')}</div><small>${trh(x.tarih)}${x.tel ? ', ' + e(x.tel) : ''}</small><div>${e(kalemYaz(x))}</div>${x.adres ? `<div class="k">${e(x.adres)}</div>` : ''}</div><div class="r">${x.odeme === 'Kapıda ödeme' && !x.tahsil ? 'Kapıda ' + tl(H.satisTop(x).toplam) : ''}</div>
    <div class="alt">${x.durum === 'hazir' ? `<button class="ana" data-a="kargola" data-id="${e(x.id)}">Kargola</button>` : `<span class="et s">${e(x.firma || 'Kargo')} ${e(x.takip || '')}</span>${x.takip ? `<button data-a="takipkop" data-id="${e(x.id)}">Takip no kopyala</button>` : ''}<button class="ana" data-a="teslim" data-id="${e(x.id)}">Teslim edildi</button>`}${x.adres ? `<button data-a="adreskop" data-id="${e(x.id)}">Adresi kopyala</button>` : ''}</div></div>`;
  const h = liste('hazir'), y = liste('kargoda');
  return `<div class="ic">${ust('Kargolar', donemSec())}${sayilar([['Kargoya ödediğin', o.kargo, 'iade kargoları dahil'], ['Müşteriden aldığın kargo', o.kargoAl], ['Senin üstünde kalan', r2(o.kargo - o.kargoAl)], ['Sipariş başına kargo', o.siparis ? r2(o.kargo / o.siparis) : 0]])}
  <div class="iki"><section><h2>Hazırlanacak (${h.length})</h2>${h.map(kart).join('') || '<p class="k">Bekleyen paket yok.</p>'}</section><section><h2>Yolda (${y.length})</h2>${y.map(kart).join('') || '<p class="k">Yolda paket yok.</p>'}</section></div>
  ${fl.length ? `<h2>Firmalara göre</h2>${fl.map(([k, v]) => cubuk(k, v.t, en, `${tl0(v.t)}<br><small>${v.n} paket</small>`)).join('')}` : ''}</div>`;
}];

E.urunler = ['Ürünler ve stok', () => {
  const q = kucuk(S.uara).trim(), az = new Set(azalan().map(x => x.u.id));
  const l = veri.urunler.filter(u => S.pasif || !u.pasif).filter(u => !S.az || az.has(u.id)).filter(u => !q || kucuk([u.ad, u.kod, u.kategori, ...u.varyantlar.map(v => v.k)].join(' ')).includes(q)).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
  return `<div class="ic">${ust('Ürünler ve stok', '<button data-a="stok">Stok düzelt</button><button class="ana" data-a="urun">Ürün ekle</button>')}
  ${sayilar([['Stoktaki mal (maliyet)', D.stokDeger], ['Stoktaki adet', nf0.format(D.stokAdet)], ['Hepsi satılırsa ciro', veri.urunler.reduce((t, u) => t + Math.max(0, urunStok(u)) * (u.kampanya || u.satis || 0), 0)]])}
  <input type="search" id="uara" data-s="uara" placeholder="Ürün, kod, renk ara" aria-label="Ürün ara" value="${e(S.uara)}" style="margin-bottom:10px">
  <div class="cip"><button data-a="az" aria-pressed="${!!S.az}">Azalanlar ${az.size}</button><button data-a="pasif" aria-pressed="${S.pasif}">Arşivdekiler de görünsün</button></div>
  ${l.slice(0, S.kac).map(u => { const m = D.maliyet(u.id), f = u.kampanya || u.satis || 0; return `<div class="satir"><div><div class="t">${e(u.ad)}</div><small>${e([u.kategori, u.kod].filter(Boolean).join(', '))}</small><div>Alış ${tl(m)}, satış ${u.kampanya ? `<s>${tl(u.satis)}</s> ` : ''}${tl(f)}${m ? `, fark ${tl(f - m)}` : ''}</div></div><div class="r">${urunStok(u)} adet</div>
    <div class="alt">${u.pasif ? '<span class="et s">Arşivde</span>' : ''}${u.varyantlar.map(v => { const n = D.stokOf(u.id, v.k); return `<span class="et ${n <= (u.min || 0) ? 'u' : 's'}">${e(varAd(v.k))}: ${n}</span>`; }).join('')}<button data-a="urun" data-id="${e(u.id)}">Düzenle</button></div></div>`; }).join('') + dahaFazla(l.length) || bosKutu(veri.urunler.length ? 'Bu aramaya uyan ürün yok.' : 'Henüz ürün yok. Eldeki stoğunla birlikte ekle.', veri.urunler.length ? '' : 'urun', 'İlk ürünü ekle')}
  ${veri.stoklar.length ? `<h2 style="margin-top:36px">Stok düzeltmeleri</h2>${[...veri.stoklar].sort(eskiYeni).slice(0, 30).map(x => `<div class="satir"><div><div class="t">${e(urunAd(x.u))} (${e(varAd(x.v))})</div><small>${trh(x.tarih)}, ${e(x.neden)}${x.not ? ', ' + e(x.not) : ''}</small></div><div class="r">${x.adet > 0 ? '+' : ''}${x.adet} <button data-a="stoksil" data-id="${e(x.id)}" class="sil">Sil</button></div></div>`).join('')}` : ''}</div>`;
}];

E.alislar = ['Alışlar', () => {
  const l = [...veri.alislar].sort(eskiYeni), [b, s] = aralik(), ted = {};
  let don = 0; for (const a of l) { const t = H.alisTop(a); if (a.tarih >= b && a.tarih <= s) don += t.toplam; const x = ted[a.tedarikci || 'İsimsiz tedarikçi'] ??= { t: 0, b: 0 }; x.t += t.toplam; x.b += t.borc; }
  const tl_ = Object.entries(ted).sort((x, y) => y[1].t - x[1].t), en = Math.max(1, ...tl_.map(x => x[1].t));
  return `<div class="ic">${ust('Alışlar', donemSec() + '<button class="ana" data-a="alis">Alış ekle</button>')}
  ${sayilar([['Bu dönemde alınan mal', don], ['Toplam borcun', H.kasa(veri, ayar, bugun()).borc]])}
  ${l.length ? l.slice(0, S.kac).map(a => { const t = H.alisTop(a); return `<div class="satir"><div><div class="t">${e(a.tedarikci || 'İsimsiz tedarikçi')}</div><small>${trh(a.tarih)}${a.belge ? ', fatura ' + e(a.belge) : ''}</small><div>${e(kalemYaz(a))}</div></div><div class="r">${tl(t.toplam)}</div><div class="alt">${t.borc > 0 ? `<span class="et u">Kalan borç ${tl(t.borc)}</span>${a.vade ? `<span class="et s">Vade ${trh(a.vade)}</span>` : ''}<button data-a="odendi" data-id="${e(a.id)}">Tamamı ödendi</button>` : '<span class="et">Ödendi</span>'}<button data-a="alis" data-id="${e(a.id)}">Düzenle</button></div></div>`; }).join('') + dahaFazla(l.length) + `<h2 style="margin-top:36px">Tedarikçilere göre</h2>${tl_.map(([k, v]) => cubuk(k, v.t, en, `${tl0(v.t)}${v.b > 0 ? `<br><small class="eksi">borç ${tl0(v.b)}</small>` : ''}`)).join('')}` : bosKutu('Mal aldıkça buraya gir. Stok artar, ortalama alış maliyetin güncellenir.', 'alis', 'İlk alışı ekle')}</div>`;
}];

E.giderler = ['Gelir ve gider', () => {
  const [b, s] = aralik(), r = D.satirlar.filter(x => HTUR[x.tur] && x.tarih >= b && x.tarih <= s).sort(eskiYeni), kat = {}; let g = 0, gl = 0;
  for (const x of r) { if (x.tur === 'gider') { g += x.gider; kat[x.ref.kat] = (kat[x.ref.kat] || 0) + x.gider; } if (x.tur === 'gelir') gl += x.gelir; }
  const kl = Object.entries(kat).sort((x, y) => y[1] - x[1]);
  return `<div class="ic">${ust('Gelir ve gider', donemSec() + '<button class="ana" data-a="hareket">Kayıt ekle</button>')}
  <p class="k" style="margin-bottom:16px">Satış, kargo, komisyon ve mal alışını buraya yazma; onlar siparişlerden ve alışlardan kendiliğinden gelir.</p>
  ${sayilar([['Gider', g], ['Diğer gelir', gl]])}
  <div class="iki"><section><h2>Kayıtlar</h2>${r.length ? r.slice(0, S.kac).map(x => `<div class="satir"><div><div class="t">${e(x.tur === 'gider' ? x.ref.kat : HTUR[x.tur])}</div><small>${trh(x.tarih)}${x.ref.aylik ? ', her ay' + (x.ref.bitis ? ' (durduruldu)' : '') : ''}${x.ref.not ? ', ' + e(x.ref.not) : ''}</small></div><div class="r">${x.tur === 'gider' || x.tur === 'cekim' ? '−' : '+'}${tl(x.ref.tutar)}</div><div class="alt"><button data-a="hareket" data-id="${e(x.ref.id)}">Düzenle</button>${x.ref.aylik && !x.ref.bitis ? `<button data-a="durdur" data-id="${e(x.ref.id)}">Artık tekrarlama</button>` : ''}</div></div>`).join('') + dahaFazla(r.length) : bosKutu('Bu dönemde kayıt yok.', 'hareket', 'Kayıt ekle')}</section>
  ${kl.length ? `<section><h2>Para nereye gitti</h2>${kl.map(([k, v]) => cubuk(k, v, kl[0][1], tl0(v))).join('')}</section>` : ''}</div></div>`;
}];

function grupla(l, f) { const m = new Map(); for (const x of l) { const k = f(x); if (!m.has(k)) m.set(k, { k, n: 0, i: 0, c: 0, p: 0 }); const g = m.get(k); g.n += x.n; g.i += x.i || 0; g.c += x.c; g.p += x.p; } return [...m.values()].sort((a, b) => b.p - a.p); }
function rapor() {
  const [b, s] = aralik(), ic = x => x.tarih >= b && x.tarih <= s;
  const urun = grupla(D.urunSatir.filter(ic).map(x => ({ u: x.u, n: x.adet, i: x.iade, c: x.ciro, p: x.ciro - x.smm - x.kdv - x.kom })), x => x.u);
  const sat = D.satirlar.filter(x => ic(x) && (x.tur === 'satis' || x.tur === 'iade')).map(x => ({ s: x.ref, n: x.siparis, c: x.net - x.iade + x.kargoAl, p: x.kar, d: x.indirim }));
  return { b, s, o: H.ozet(D.satirlar, b, s), urun, kanal: grupla(sat, x => x.s.kanal), musteri: grupla(sat.filter(x => x.s.musteri), x => kucuk(x.s.musteri).trim() + '\u0001' + (x.s.tel || '').replace(/\D/g, '').slice(-10)).sort((a, z) => z.c - a.c), kupon: grupla(sat.filter(x => x.s.kupon && x.d > 0).map(x => ({ ...x, c: x.d })), x => x.s.kupon) };
}
E.raporlar = ['Raporlar', () => {
  const { o, urun, kanal, musteri, kupon } = rapor();
  const s = (a, x, c) => `<tr${c ? ' class="top"' : ''}><td>${a}</td><td${eksi(x)}>${tl(x)}</td></tr>`;
  const tab = (bas, l, f) => l.length ? `<div class="scroll"><table><thead><tr>${bas.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${l.slice(0, 25).map(f).join('')}</tbody></table></div>` : '<p class="k">Bu dönemde kayıt yok.</p>';
  return `<div class="ic">${ust('Kâr zarar', donemSec())}
  <div class="iki"><section><table><tbody>${s('Liste fiyatıyla satış', o.brut)}${s('İndirimler', -o.indirim)}${s('İadeler', -o.iade)}${s('Müşteriden alınan kargo', o.kargoAl)}${s('Ciro', o.ciro, 1)}${s('Satılan ürünlerin maliyeti', -o.smm)}${s('Kargo', -o.kargo)}${s('Komisyon', -o.kom)}${s('Ambalaj', -o.paket)}${s('Giderler', -o.gider)}${s('Fire ve hediye ürünler', -o.fire)}${s('Diğer gelir', o.gelir)}${ayar.kdvAcik ? s('KDV payı', -o.kdv) : ''}${s(o.kar < 0 ? 'Zarar' : 'Net kâr', o.kar, 1)}</tbody></table></section>
  <section>${sayilar([['Kâr oranı', '%' + nf1.format(o.marj)], ['Ortalama sepet', o.siparis ? r2(o.net / o.siparis) : 0], ['Sipariş', nf0.format(o.siparis)], ['Satılan adet', nf0.format(o.adet)], ['İade oranı', '%' + nf1.format(o.adet ? o.iadeAdet / o.adet * 100 : 0), nf0.format(o.iadeAdet) + ' adet'], ['İndirim oranı', '%' + nf1.format(o.brut ? o.indirim / o.brut * 100 : 0)]])}
  ${ayar.kdvAcik ? `<h2>${o.kdvOde < 0 ? 'Devreden KDV (tahmini)' : 'Ödenecek KDV (tahmini)'}</h2><p class="buyuk" style="font-size:36px">${tl(Math.abs(o.kdvOde))}</p><p class="k">Bu dönemin satışlarındaki KDV’den, alış ve gider faturalarındaki KDV çıkarıldı. Faturasız alımlar indirilemez; beyannameyi muhasebecin verir. Gelir vergisi kâra dahil değildir.</p>` : '<p class="k">KDV hesabı kapalı. Ayarlardan açabilirsin.</p>'}</section></div>
  <h2>Hangi ürün kazandırıyor</h2>${tab(['Ürün', 'Adet', 'İade', 'Ciro', 'Kâr'], urun, x => `<tr><td>${e(urunAd(x.k))}</td><td>${x.n}</td><td>${x.i || ''}</td><td>${tl0(x.c)}</td><td${eksi(x.p)}>${tl0(x.p)}</td></tr>`)}<p class="k" style="margin:8px 0 36px">Ürün kârı; maliyet, komisyon ve KDV düşülmüş, kargo ve genel giderler düşülmemiş halidir.</p>
  <h2>Hangi kanal kazandırıyor</h2>${tab(['Kanal', 'Sipariş', 'Ciro', 'Kâr'], kanal, x => `<tr><td>${e(x.k)}</td><td>${x.n}</td><td>${tl0(x.c)}</td><td${eksi(x.p)}>${tl0(x.p)}</td></tr>`)}
  <div class="iki" style="margin-top:36px"><section><h2>En iyi müşteriler</h2>${tab(['Müşteri', 'Sipariş', 'Ciro'], musteri.slice(0, 10), x => { const m = veri.satislar.find(q => kucuk(q.musteri).trim() === x.k.split('\u0001')[0]); return `<tr><td>${e(m?.musteri)}</td><td>${x.n}</td><td>${tl0(x.c)}</td></tr>`; })}</section>
  <section><h2>Kupon ve kampanyalar</h2>${tab(['Kod', 'Sipariş', 'İndirim'], kupon, x => `<tr><td>${e(x.k)}</td><td>${x.n}</td><td>${tl0(x.c)}</td></tr>`)}</section></div>
  ${indir ? '<h2>Excel’e aktar</h2><p class="k" style="margin-bottom:12px">Seçili dönemin kayıtları, muhasebecine gönderebileceğin CSV dosyası olarak iner.</p><div class="sag"><button data-a="csv" data-id="siparis">Siparişler</button><button data-a="csv" data-id="gider">Gelir ve gider</button><button data-a="csv" data-id="alis">Alışlar</button><button data-a="csv" data-id="stok">Stok (bugün)</button></div>' : ''}</div>`;
}];

const fiyatSayi = () => Object.fromEntries(Object.entries(S.fiyat).map(([k, v]) => [k, k === 'u' ? v : sayi(v) || 0]));
function fiyatSonuc() {
  const f = fiyatSayi(), h = H.fiyat(f, ayar), g = h.gerek(f.hedef);
  if (!f.alis) return '<p class="k">Alış fiyatını yaz ya da ürün seç.</p>';
  return `<div class="canli"><div><small>%${nf1.format(f.hedef)} kâr için satış fiyatı</small><b>${g ? tl(g) : 'Bu oranla mümkün değil'}</b></div><div><small>Zarar etmeyeceğin en düşük fiyat</small><b>${h.gerek(0) ? tl(h.gerek(0)) : 'Yok'}</b></div></div>
  ${f.satis ? `<h2 style="margin-top:28px">${tl(f.satis)} fiyata indirim yaparsan</h2><table><thead><tr><th>İndirim</th><th>Satış</th><th>Kalan kâr</th><th>Kâr oranı</th></tr></thead><tbody>${[0, 10, 15, 20, 30, 40, 50].map(i => { const R = f.satis * (1 - i / 100), k = h.kar(R); return `<tr><td>${i ? '%' + i : 'Yok'}</td><td>${tl(R)}</td><td${eksi(k)}><b>${tl(k)}</b></td><td${eksi(k)}>%${nf1.format(k / R * 100)}</td></tr>`; }).join('')}</tbody></table>` : '<p class="k">Satış fiyatını da yazarsan indirimlerde ne kalacağını gösteririm.</p>'}`;
}
E.fiyat = ['Fiyat hesapla', () => {
  const f = S.fiyat, a = (k, t) => `<label class="al"><span>${t}</span><input id="p-${k}" data-p="${k}" inputmode="decimal" value="${e(f[k])}"></label>`;
  return `<div class="ic">${ust('Fiyat ve indirim hesapla')}<p class="k">Bir ürünü kaça satman gerektiğini ve indirimde ne kalacağını gör. Buradaki sayılar deftere yazılmaz.</p>
  <div class="f"><label class="al gen"><span>Ürün</span><select id="p-u" data-p="u"><option value="">Elle yazacağım</option>${urunSec(f.u)}</select></label>${a('alis', 'Alış maliyeti (₺)')}${a('satis', 'Satış fiyatı (₺)')}${a('kargo', 'Senin ödediğin kargo (₺)')}${a('paket', 'Ambalaj (₺)')}${a('kom', 'Komisyon (%)')}${a('reklam', 'Sipariş başına reklam (₺)')}${a('hedef', 'Hedef kâr oranı (%)')}</div><div id="p-son">${fiyatSonuc()}</div></div>`;
}];

E.ayarlar = ['Ayarlar', () => {
  const a = S.ayar ??= { marka: ayar.marka, kasaBas: yz(ayar.kasaBas), kargoGider: yz(ayar.kargoGider), kargoAlinan: yz(ayar.kargoAlinan), paket: yz(ayar.paket), kdvAcik: ayar.kdvAcik, satisKdv: String(ayar.satisKdv), alisKdv: String(ayar.alisKdv), hizmetKdv: String(ayar.hizmetKdv), kanallar: ayar.kanallar.map(k => ({ ad: k.ad, oran: yz(k.oran) })), firmalar: ayar.firmalar.join(', '), giderKat: ayar.giderKat.join(', ') };
  const i = (k, t, n = '', para = 1) => `<label class="al"><span>${t}</span><input id="a-${k}" data-y="${k}"${para ? ' inputmode="decimal"' : ''} value="${e(a[k])}">${n ? `<small>${n}</small>` : ''}</label>`;
  return `<div class="ic">${ust('Ayarlar')}
  <div class="f">${i('marka', 'Marka adı', '', 0)}${i('kasaBas', 'Başlangıçta kasadaki para (₺)', 'Deftere başlamadan önceki banka ve nakit toplamın')}</div>
  <fieldset><legend>Yeni siparişlerde hazır gelsin</legend><div class="f">${i('kargoGider', 'Kargoya ödediğin (₺)')}${i('kargoAlinan', 'Müşteriden aldığın kargo (₺)')}${i('paket', 'Paket başına ambalaj (₺)', 'Ambalajı toplu gider olarak yazıyorsan boş bırak, yoksa iki kez düşer')}</div></fieldset>
  <fieldset><legend>Satış kanalları ve komisyonları</legend><p class="k">Oranlar başlangıçta sıfır. Pazaryeri ve sanal POS sözleşmendeki oranı yaz; yeni siparişlere otomatik gelir.</p>
  ${a.kanallar.map((k, n) => `<div class="kal" style="grid-template-columns:minmax(0,1fr) 110px 44px"><input id="a-ka${n}" data-y="kanallar.${n}.ad" aria-label="Kanal adı" value="${e(k.ad)}"><input id="a-ko${n}" data-y="kanallar.${n}.oran" aria-label="Komisyon yüzdesi" inputmode="decimal" placeholder="% 0" value="${e(k.oran)}"><button data-a="kanalsil" data-id="${n}" aria-label="Kanalı sil">✕</button></div>`).join('')}<p style="margin:12px 0 20px"><button data-a="kanalekle">Kanal ekle</button></p></fieldset>
  <fieldset><legend>KDV</legend><label class="tik"><input type="checkbox" id="a-kdv" data-y="kdvAcik"${a.kdvAcik ? ' checked' : ''}>Kârı hesaplarken KDV’yi düş</label><p class="k">Bütün tutarları KDV dahil gir. Şirketin yoksa ya da KDV mükellefi değilsen kapat.</p><div class="f">${i('satisKdv', 'Satış (%)')}${i('alisKdv', 'Mal alışı (%)', 'Eldeki stok ve yeni alışlar için')}${i('hizmetKdv', 'Kargo, komisyon, ambalaj (%)')}</div></fieldset>
  <fieldset><legend>Listeler</legend><div class="f"><label class="al gen"><span>Kargo firmaları</span><textarea id="a-firmalar" data-y="firmalar" rows="2">${e(a.firmalar)}</textarea></label><label class="al gen"><span>Gider türleri</span><textarea id="a-giderKat" data-y="giderKat" rows="2">${e(a.giderKat)}</textarea><small>Virgülle ayır</small></label></div></fieldset>
  <p class="hata" id="a-hata" role="alert"></p><p><button class="ana" data-a="ayarkaydet">Ayarları kaydet</button></p>
  <fieldset style="margin-top:32px"><legend>Yedek</legend><p class="k" style="margin-bottom:12px">Kayıtların yalnızca bu cihazda, bu tarayıcıda durur; kimse göremez, bize de gelmez. Tarayıcı verilerini silersen ya da telefonun bozulursa geri gelmez. Haftada bir yedek indirip başka bir yerde sakla. Başka cihaza geçerken de yedeği orada yükle.</p><div class="sag">${indir ? '<button data-a="yedek">Yedek indir</button>' : ''}<label class="dosya">Yedekten yükle<input type="file" id="yukle-o" accept=".json" style="position:absolute;width:1px;height:1px;opacity:0"></label></div><div id="yuk"></div></fieldset></div>`;
}];

/* ---- Formlar ---- */
let F = null; // açık formun taslağı: hepsi metin
const get = (o, p) => p.split('.').reduce((a, k) => a?.[k], o), koy = (o, p, v) => { const k = p.split('.'), s = k.pop(); k.reduce((a, x) => a[x], o)[s] = v; };
const al = (k, t, o = {}) => `<label class="al ${o.c || ''}"><span>${t}</span>${o.sec ? `<select id="f-${k}" data-f="${k}"${o.y ? ' data-yen' : ''}>${o.sec}</select>` : o.alan ? `<textarea id="f-${k}" data-f="${k}" rows="2">${e(get(F, k))}</textarea>` : `<input id="f-${k}" data-f="${k}" type="${o.tip || 'text'}"${o.para ? ' inputmode="decimal"' : ''}${o.liste ? ` list="${o.liste}"` : ''}${o.y ? ' data-yen' : ''} placeholder="${e(o.ph || '')}" value="${e(get(F, k))}" autocomplete="off">`}${o.n ? `<small>${o.n}</small>` : ''}</label>`;
const tik = (k, t, y) => `<label class="tik"><input type="checkbox" id="f-${k}" data-f="${k}"${y ? ' data-yen' : ''}${get(F, k) ? ' checked' : ''}>${t}</label>`;
const tarihAl = (t = 'Tarih') => al('tarih', t, { tip: 'date' });
const urunSec = s => veri.urunler.filter(u => !u.pasif || u.id === s).sort((a, b) => a.ad.localeCompare(b.ad, 'tr')).map(u => `<option value="${e(u.id)}"${u.id === s ? ' selected' : ''}>${e(u.ad)}${u.kod ? ' (' + e(u.kod) + ')' : ''}</option>`).join('');
const varSec = (u, s) => { const x = bul('urunler', u); return x ? (x.varyantlar.length > 1 ? '<option value="">Seç</option>' : '') + x.varyantlar.map(v => `<option value="${e(v.k)}"${v.k === s ? ' selected' : ''}>${e(varAd(v.k))}, stok ${D.stokOf(u, v.k)}</option>`).join('') : '<option value="">Önce ürün seç</option>'; };
const kalemler = fiyatAd => F.kalemler.map((k, i) => `<div class="kal"><label class="al gu"><span>Ürün</span><select id="f-ku${i}" data-f="kalemler.${i}.u" data-yen><option value="">Seç</option>${urunSec(k.u)}</select></label><label class="al gv"><span>Renk / beden</span><select id="f-kv${i}" data-f="kalemler.${i}.v">${varSec(k.u, k.v)}</select></label><label class="al"><span>Adet</span><input id="f-ka${i}" data-f="kalemler.${i}.adet" inputmode="numeric" value="${e(k.adet)}"></label><label class="al"><span>${fiyatAd}</span><input id="f-kf${i}" data-f="kalemler.${i}.fiyat" inputmode="decimal" value="${e(k.fiyat)}"></label><button type="button" data-a="kalemsil" data-id="${i}" aria-label="Satırı sil"${F.kalemler.length < 2 ? ' disabled' : ''}>✕</button></div>`).join('') + '<p style="margin:12px 0"><button type="button" data-a="kalemekle">Ürün satırı ekle</button></p>';
const bosKalem = () => ({ u: '', v: '', adet: '1', fiyat: '' });
const kalemYz = k => ({ u: k.u, v: k.v, adet: String(k.adet), fiyat: yz(k.fiyat), ...(k.liste === undefined ? {} : { liste: k.liste }) });

class Hata extends Error {}
const p = (k, t, min = 0) => { const n = sayi(get(F, k)); if (Number.isNaN(n)) throw new Hata(`${t} için geçerli bir sayı yaz.`); if (n < min) throw new Hata(`${t} ${min ? 'sıfırdan büyük olmalı' : 'eksi olamaz'}.`); return r2(n); };
const adetAl = (m, t, eksiOk) => { const n = sayi(m); if (!Number.isInteger(n) || (!eksiOk && n < 0)) throw new Hata(`${t} tam sayı olmalı.`); return n; };
const gun = () => { if (F.id || F.tarihD) { if (!/^\d{4}-\d\d-\d\d$/.test(F.tarih)) throw new Hata('Tarih seç.'); return F.tarih; } return bugun(); };
const kalemAl = satis => F.kalemler.map((k, i) => {
  if (!k.u) throw new Hata(`${i + 1}. satırda ürün seç.`); if (!k.v) throw new Hata(`${i + 1}. satırda renk / beden seç.`);
  const adet = adetAl(k.adet, 'Adet'); if (adet < 1) throw new Hata('Adet en az 1 olmalı.');
  const fiyat = p(`kalemler.${i}.fiyat`, 'Fiyat');
  return { u: k.u, v: k.v, adet, fiyat, ...(satis ? { liste: k.liste ?? bul('urunler', k.u)?.satis ?? fiyat } : {}) };
});

const FORM = {
  satis: { tur: 'satislar', ad: s => s ? 'Siparişi düzenle' : 'Yeni sipariş', silAd: 'Sipariş',
    ac: s => s ? { tarih: s.tarih, kanal: s.kanal, musteri: s.musteri || '', tel: s.tel || '', adres: s.adres || '', kalemler: s.kalemler.map(kalemYz), ind: yz(s.ind), indTip: s.indTip || '₺', kupon: s.kupon || '', kom: yz(s.kom), komSabit: yz(s.komSabit), kargoAl: yz(s.kargoAl), kargo: yz(s.kargo), paket: yz(s.paket), firma: s.firma || '', takip: s.takip || '', odeme: s.odeme || ODEME[0], tahsil: !!s.tahsil, durum: s.durum, not: s.not || '' }
      : { tarih: bugun(), kanal: ayar.kanallar[0]?.ad || '', musteri: '', tel: '', adres: '', kalemler: [bosKalem()], ind: '', indTip: '₺', kupon: '', kom: yz(ayar.kanallar[0]?.oran), komSabit: '', kargoAl: yz(ayar.kargoAlinan), kargo: yz(ayar.kargoGider), paket: yz(ayar.paket), firma: '', takip: '', odeme: ODEME[0], tahsil: true, durum: 'hazir', not: '' },
    ciz: () => `<div class="f">${tarihAl()}${al('kanal', 'Nereden satıldı', { sec: sec([...new Set([...ayar.kanallar.map(k => k.ad), F.kanal].filter(Boolean))], F.kanal), y: 1 })}${al('musteri', 'Müşteri')}${al('tel', 'Telefon', { tip: 'tel' })}${al('adres', 'Adres', { c: 'gen', alan: 1 })}</div>
      <fieldset><legend>Ürünler</legend>${veri.urunler.length ? kalemler('Fiyat (₺)') : '<p class="k">Önce Ürünler bölümünden ürün ekle.</p>'}</fieldset>
      <fieldset><legend>İndirim</legend><div class="f">${al('ind', 'Sepet indirimi', { para: 1 })}${al('indTip', 'Türü', { sec: sec({ '₺': 'Tutar (₺)', '%': 'Yüzde (%)' }, F.indTip) })}${al('kupon', 'Kupon / kampanya adı')}</div></fieldset>
      <fieldset><legend>Kargo ve kesintiler</legend><div class="f">${al('kargo', 'Kargoya ödediğin (₺)', { para: 1 })}${al('kargoAl', 'Müşteriden alınan kargo (₺)', { para: 1 })}${al('paket', 'Ambalaj (₺)', { para: 1 })}${al('kom', 'Komisyon (%)', { para: 1 })}${al('komSabit', 'Sabit kesinti (₺)', { para: 1 })}${al('firma', 'Kargo firması', { sec: '<option value="">Seçilmedi</option>' + sec([...new Set([...ayar.firmalar, F.firma].filter(Boolean))], F.firma) })}${al('takip', 'Takip no')}</div></fieldset>
      <fieldset><legend>Durum ve ödeme</legend><div class="f">${al('durum', 'Durum', { sec: sec(DURUM, F.durum) })}${al('odeme', 'Ödeme şekli', { sec: sec(ODEME, F.odeme), y: 1 })}${tik('tahsil', 'Para elime geçti')}${al('not', 'Not', { c: 'gen' })}</div></fieldset><div class="canli" id="canli"></div>`,
    degis: k => {
      if (k === 'kanal') F.kom = yz(ayar.kanallar.find(x => x.ad === F.kanal)?.oran);
      if (k === 'odeme') F.tahsil = !['Kapıda ödeme', 'Pazaryeri'].includes(F.odeme);
      const m = /^kalemler\.(\d+)\.u$/.exec(k); if (m) { const x = F.kalemler[m[1]], u = bul('urunler', x.u); x.v = u?.varyantlar.length === 1 ? u.varyantlar[0].k : ''; x.fiyat = yz(u?.kampanya || u?.satis); x.liste = u?.satis || 0; }
    },
    yap: (esk, dene) => {
      const s = { ...(esk || {}), tarih: gun(), kanal: F.kanal, musteri: F.musteri.trim(), tel: F.tel.trim(), adres: F.adres.trim(), kalemler: kalemAl(1), ind: p('ind', 'İndirim'), indTip: F.indTip, kupon: F.kupon.trim(), kom: p('kom', 'Komisyon'), komSabit: p('komSabit', 'Sabit kesinti'), kargoAl: p('kargoAl', 'Kargo ücreti'), kargo: p('kargo', 'Kargo'), paket: p('paket', 'Ambalaj'), firma: F.firma, takip: F.takip.trim(), odeme: F.odeme, tahsil: F.tahsil, durum: F.durum, not: F.not.trim(), no: esk?.no || Math.max(1000, ...veri.satislar.map(x => x.no || 0)) + 1 };
      if (s.indTip === '%' && s.ind > 100) throw new Hata('İndirim yüzde 100’ü geçemez.'); if (s.kom > 100) throw new Hata('Komisyon yüzde 100’ü geçemez.');
      const iz = x => JSON.stringify(x.kalemler.map(k => [k.u, k.v, k.adet]));
      if (!dene && esk?.iade && iz(esk) !== iz(s)) throw new Hata('Bu siparişte iade var. Ürünleri değiştirmek için önce iadeyi sil.');
      return s;
    },
    canli: () => {
      const s = { ...FORM.satis.yap(F.id && bul('satislar', F.id), 1), id: 'taslak' }, t = H.satisTop(s);
      const d = H.defter({ ...veri, satislar: [...veri.satislar.filter(x => x.id !== F.id), s] }, ayar, bugun()), kar = d.satisKar.get('taslak');
      const ek = s.kalemler.filter(k => d.stokOf(k.u, k.v) < 0);
      return `<div><small>Müşteri öder</small><b>${tl(t.toplam)}</b></div><div><small>Toplam indirim</small><b>${tl(t.indirim)}</b></div>${kar === undefined ? '' : `<div><small>Bu siparişten ${kar < 0 ? 'zararın' : 'kârın'}</small><b${eksi(kar)}>${tl(Math.abs(kar))}</b></div>`}${ek.length ? `<p class="hata">Stok yetmiyor: ${ek.map(k => e(urunAd(k.u) + ' ' + varAd(k.v))).join(', ')}. Yine de kaydedebilirsin.</p>` : ''}`;
    } },
  iade: { tur: 'satislar', ad: () => 'İade', silAd: 'İade kaydı',
    ac: s => { const i = s.iade; return i ? { tarih: i.tarih, adet: i.adet.map(String), tutar: yz(i.tutar), kom: yz(i.kom), kargo: yz(i.kargo), stoga: i.stoga, not: i.not || '' } : (() => { const o = H.iadeOner(s, s.kalemler.map(k => k.adet)); return { tarih: bugun(), adet: s.kalemler.map(k => String(k.adet)), tutar: yz(o.tutar), kom: yz(o.kom), kargo: yz(ayar.kargoGider), stoga: true, not: '' }; })(); },
    ciz: () => { const s = bul('satislar', F.id); return `<p class="k">#${e(s.no)} ${e(s.musteri)}</p><div class="f">${s.kalemler.map((k, i) => al('adet.' + i, `${e(urunAd(k.u))} (${e(varAd(k.v))}): ${k.adet} adetten kaçı döndü`, { c: 'gen', y: 1 })).join('')}${tarihAl('İade tarihi')}${al('tutar', 'Müşteriye geri ödenen (₺)', { para: 1 })}${al('kom', 'Geri gelen komisyon (₺)', { para: 1 })}${al('kargo', 'İade kargo ücretin (₺)', { para: 1 })}${al('not', 'İade nedeni', { c: 'gen' })}</div>${tik('stoga', 'Ürün sağlam, stoğa geri koy')}<p class="k" style="margin:8px 0 16px">Değişimde bu iadeyi kaydet, yeni ürünü ayrı sipariş olarak gir.</p>`; },
    degis: k => { if (k.startsWith('adet')) { const o = H.iadeOner(bul('satislar', F.id), F.adet.map(x => sayi(x) || 0)); F.tutar = yz(o.tutar); F.kom = yz(o.kom); } },
    yap: s => {
      const adet = F.adet.map((x, i) => { const n = adetAl(x, 'İade adedi'); if (n > s.kalemler[i].adet) throw new Hata('İade adedi satılandan fazla olamaz.'); return n; });
      if (!adet.some(Boolean)) throw new Hata('En az bir ürün için iade adedi yaz.');
      const tarih = s.iade || F.tarihD ? F.tarih : bugun(); if (!tarih) throw new Hata('Tarih seç.'); if (tarih < s.tarih) throw new Hata('İade tarihi sipariş tarihinden önce olamaz.');
      return { ...s, durum: s.durum === 'kargoda' ? 'teslim' : s.durum, iade: { tarih, adet, tutar: p('tutar', 'Geri ödenen'), kom: p('kom', 'Komisyon'), kargo: p('kargo', 'Kargo'), stoga: F.stoga, not: F.not.trim() } };
    } },
  kargola: { tur: 'satislar', ad: () => 'Kargoya ver', silYok: 1,
    ac: s => ({ firma: s.firma || S.sonFirma || '', takip: s.takip || '', kargo: yz(s.kargo) }),
    ciz: () => `<div class="f">${al('firma', 'Kargo firması', { sec: '<option value="">Seçilmedi</option>' + sec([...new Set([...ayar.firmalar, F.firma].filter(Boolean))], F.firma) })}${al('takip', 'Takip no')}${al('kargo', 'Kargoya ödediğin (₺)', { para: 1 })}</div>`,
    yap: s => { S.sonFirma = F.firma; return { ...s, firma: F.firma, takip: F.takip.trim(), kargo: p('kargo', 'Kargo'), durum: 'kargoda' }; } },
  urun: { tur: 'urunler', ad: u => u ? 'Ürünü düzenle' : 'Yeni ürün', silAd: 'Ürün',
    ac: u => { const v = u?.varyantlar || [], r = n => [...new Set(v.map(x => x.k.split('|')[n]).filter(Boolean))].join(', '); return { ad: u?.ad || '', kod: u?.kod || '', kategori: u?.kategori || '', alis: yz(u?.alis), satis: yz(u?.satis), kampanya: yz(u?.kampanya), min: u?.min ? String(u.min) : '', renk: r(0), beden: r(1), bas: Object.fromEntries(v.map(x => [x.k, x.bas ? String(x.bas) : ''])), pasif: !!u?.pasif }; },
    ciz: () => { const { renk, beden } = varListe(); return `<div class="f">${al('ad', 'Ürün adı', { c: 'gen', ph: 'Örneğin: Düğmeli ferace' })}${al('kategori', 'Kategori', { liste: 'dl-kat', ph: 'Ferace, tunik, şal' })}${al('kod', 'Ürün kodu')}${al('alis', 'Alış fiyatı (₺)', { para: 1, n: 'Eldeki stok için. Yeni aldığın malı Alışlar’dan gir.' })}${al('satis', 'Satış fiyatı (₺)', { para: 1 })}${al('kampanya', 'İndirimli fiyat (₺)', { para: 1, n: 'Doluysa siparişe bu fiyat gelir' })}${al('min', 'Kaç adede düşünce uyarayım', { ph: '0' })}</div><datalist id="dl-kat">${[...new Set(['Ferace', 'Tunik', 'Elbise', 'Takım', 'Etek', 'Pantolon', 'Şal', 'Eşarp', 'Kap', ...veri.urunler.map(u => u.kategori)].filter(Boolean))].map(x => `<option value="${e(x)}">`).join('')}</datalist>
      <fieldset><legend>Renk, beden ve eldeki stok</legend><div class="f">${al('renk', 'Renkler', { y: 1, ph: 'Siyah, vizon, haki', n: 'Virgülle ayır. Yoksa boş bırak.' })}${al('beden', 'Bedenler', { y: 1, ph: '36, 38, 40', n: 'Virgülle ayır. Yoksa boş bırak.' })}</div>
      <p class="k">Deftere başladığın gün elinde olan adetler:</p><div class="scroll" style="margin:10px 0 16px"><table style="min-width:${90 + beden.length * 74}px"><thead><tr><th></th>${beden.map(b => `<th>${e(b || 'Adet')}</th>`).join('')}</tr></thead><tbody>${renk.map((r, i) => `<tr><td>${e(r || 'Standart')}</td>${beden.map((b, j) => `<td><input id="f-b${i}-${j}" data-bas="${e(r + '|' + b)}" inputmode="numeric" style="min-width:60px;padding:8px" aria-label="${e(varAd(r + '|' + b))} adedi" placeholder="0" value="${e(F.bas[r + '|' + b])}"></td>`).join('')}</tr>`).join('')}</tbody></table></div></fieldset>${F.id ? tik('pasif', 'Arşivle (yeni siparişlerde çıkmasın)') : ''}`; },
    yap: u => {
      if (!F.ad.trim()) throw new Hata('Ürün adını yaz.');
      const { renk, beden } = varListe(), varyantlar = renk.flatMap(r => beden.map(b => ({ k: r + '|' + b, bas: adetAl(F.bas[r + '|' + b], 'Stok adedi') })));
      const yok = u?.varyantlar.find(v => D.kullanildi(u.id, v.k) && !varyantlar.some(x => x.k === v.k));
      if (yok) throw new Hata(`${varAd(yok.k)} için sipariş ya da alış kaydı var; listeden çıkarılamaz.`);
      return { ad: F.ad.trim(), kod: F.kod.trim(), kategori: F.kategori.trim(), alis: p('alis', 'Alış fiyatı'), satis: p('satis', 'Satış fiyatı'), kampanya: p('kampanya', 'İndirimli fiyat'), min: adetAl(F.min, 'Uyarı adedi'), varyantlar, pasif: F.pasif };
    } },
  alis: { tur: 'alislar', ad: a => a ? 'Alışı düzenle' : 'Yeni alış', silAd: 'Alış',
    ac: a => a ? { tarih: a.tarih, tedarikci: a.tedarikci || '', belge: a.belge || '', kalemler: a.kalemler.map(kalemYz), ind: yz(a.ind), nakliye: yz(a.nakliye), hepsi: H.alisTop(a).borc <= 0, odenen: yz(a.odenen), vade: a.vade || '', kdv: String(a.kdv ?? ayar.alisKdv), not: a.not || '' } : { tarih: bugun(), tedarikci: '', belge: '', kalemler: [bosKalem()], ind: '', nakliye: '', hepsi: true, odenen: '', vade: '', kdv: String(ayar.alisKdv), not: '' },
    ciz: () => `<div class="f">${tarihAl()}${al('tedarikci', 'Tedarikçi / atölye', { liste: 'dl-ted' })}${al('belge', 'Fatura no')}</div><datalist id="dl-ted">${[...new Set(veri.alislar.map(a => a.tedarikci).filter(Boolean))].map(x => `<option value="${e(x)}">`).join('')}</datalist>
      <fieldset><legend>Alınan ürünler</legend>${veri.urunler.length ? kalemler('Birim alış (₺)') : '<p class="k">Önce Ürünler bölümünden ürün ekle.</p>'}</fieldset>
      <fieldset><legend>Ödeme</legend><div class="f">${al('ind', 'Alış indirimi (₺)', { para: 1 })}${al('nakliye', 'Nakliye (₺)', { para: 1, n: 'Ürün maliyetine eklenir' })}${al('kdv', 'KDV (%)', { para: 1, n: 'Faturasızsa 0 yaz' })}${tik('hepsi', 'Tamamını ödedim', 1)}${F.hepsi ? '' : al('odenen', 'Ödediğin (₺)', { para: 1 }) + al('vade', 'Kalanın vadesi', { tip: 'date' })}${al('not', 'Not', { c: 'gen' })}</div></fieldset><div class="canli" id="canli"></div>`,
    degis: k => { const m = /^kalemler\.(\d+)\.u$/.exec(k); if (m) { const x = F.kalemler[m[1]], u = bul('urunler', x.u); x.v = u?.varyantlar.length === 1 ? u.varyantlar[0].k : ''; x.fiyat = yz(u?.alis); } },
    yap: () => { const a = { tarih: gun(), tedarikci: F.tedarikci.trim(), belge: F.belge.trim(), kalemler: kalemAl(), ind: p('ind', 'İndirim'), nakliye: p('nakliye', 'Nakliye'), kdv: p('kdv', 'KDV'), vade: F.hepsi ? '' : F.vade, not: F.not.trim() }; a.odenen = F.hepsi ? H.alisTop(a).toplam : p('odenen', 'Ödenen'); if (H.alisTop(a).borc < 0) throw new Hata('Ödenen, toplamdan fazla olamaz.'); return a; },
    canli: () => { const t = H.alisTop(FORM.alis.yap()); return `<div><small>Toplam</small><b>${tl(t.toplam)}</b></div><div><small>Kalan borç</small><b>${tl(t.borc)}</b></div>`; } },
  hareket: { tur: 'hareketler', ad: h => h ? 'Kaydı düzenle' : 'Yeni kayıt', silAd: 'Kayıt',
    ac: h => ({ tur: h?.tur || 'gider', tarih: h?.tarih || bugun(), tutar: yz(h?.tutar), kat: h?.kat || ayar.giderKat[0] || 'Diğer', kdv: String(h?.kdv ?? 0), aylik: !!h?.aylik, bitis: h?.bitis || '', not: h?.not || '' }),
    ciz: () => `<div class="f">${al('tur', 'Ne kaydı', { sec: sec(HTUR, F.tur), y: 1 })}${F.tur === 'gider' ? al('kat', 'Gider türü', { sec: sec([...new Set([...ayar.giderKat, F.kat])], F.kat) }) : ''}${al('tutar', 'Tutar (₺)', { para: 1 })}${tarihAl()}${['gider', 'gelir'].includes(F.tur) ? al('kdv', 'İçindeki KDV (%)', { para: 1, n: 'Faturasızsa ya da KDV yoksa 0' }) : ''}${al('not', 'Açıklama', { c: 'gen' })}</div>${tik('aylik', 'Her ay tekrarla (kira, maaş, abonelik)', 1)}${F.aylik ? `<div class="f">${al('bitis', 'Bitiş tarihi', { tip: 'date', n: 'Sürüyorsa boş bırak' })}</div>` : ''}${['sermaye', 'cekim'].includes(F.tur) ? '<p class="k">Kasayı etkiler, kâr hesabını etkilemez.</p>' : ''}<br>`,
    yap: () => { const t = { tur: F.tur, tarih: gun(), tutar: p('tutar', 'Tutar', 0.01), kat: F.tur === 'gider' ? F.kat : '', kdv: ['gider', 'gelir'].includes(F.tur) ? p('kdv', 'KDV') : 0, aylik: F.aylik, bitis: F.aylik ? F.bitis : '', not: F.not.trim() }; if (t.bitis && t.bitis < t.tarih) throw new Hata('Bitiş, başlangıçtan önce olamaz.'); return t; } },
  stok: { tur: 'stoklar', ad: () => 'Stok düzelt',
    ac: () => ({ tarih: bugun(), kalemler: [{ u: '', v: '' }], yon: 'az', adet: '1', neden: STOKN[0], not: '' }),
    ciz: () => { const k = F.kalemler[0]; return `<p class="k">Defolu, hediye ya da kayıp ürünler ve sayım farkları için. Mal alışını Alışlar’dan gir.</p><div class="f">${al('kalemler.0.u', 'Ürün', { sec: '<option value="">Seç</option>' + urunSec(k.u), y: 1 })}${al('kalemler.0.v', 'Renk / beden', { sec: varSec(k.u, k.v) })}${al('yon', 'İşlem', { sec: sec({ az: 'Stoktan düş', art: 'Stoğa ekle' }, F.yon) })}${al('adet', 'Adet')}${al('neden', 'Neden', { sec: sec(STOKN, F.neden) })}${tarihAl()}${al('not', 'Not', { c: 'gen', ph: 'Örneğin: gönderilen influencer' })}</div>`; },
    degis: k => { if (k === 'kalemler.0.u') { const u = bul('urunler', F.kalemler[0].u); F.kalemler[0].v = u?.varyantlar.length === 1 ? u.varyantlar[0].k : ''; } },
    yap: () => { const k = F.kalemler[0], n = adetAl(F.adet, 'Adet'); if (!k.u || !k.v) throw new Hata('Ürün ve renk / beden seç.'); if (n < 1) throw new Hata('Adet en az 1 olmalı.'); return { tarih: gun(), u: k.u, v: k.v, adet: F.yon === 'az' ? -n : n, neden: F.neden, not: F.not.trim() }; } }
};
function varListe() { const l = t => { const x = [...new Set(t.split(/[,\n]/).map(s => s.replace(/\|/g, '/').trim()).filter(Boolean))]; return x.length ? x : ['']; }; return { renk: l(F.renk), beden: l(F.beden) }; }

function formAc(tip, id) {
  const k = id ? bul(FORM[tip].tur, id) : null; if (id && !k) return;
  F = { ...FORM[tip].ac(k), tip, id: id || '' }; formCiz(); $('dlg').showModal(); $('dlg').scrollTop = 0;
}
function formCiz() {
  const f = FORM[F.tip], k = F.id ? bul(f.tur, F.id) : null, od = document.activeElement?.id;
  $('dlg').innerHTML = `<form novalidate><h1>${f.ad(k)}</h1>${f.ciz()}<div class="dip"><p class="hata" id="f-hata" role="alert"></p><div>${k && !f.silYok && (F.tip !== 'iade' || k.iade) ? '<button type="button" class="sil" data-a="formsil">Sil</button>' : ''}</div><div class="sag"><button type="button" data-a="kapat">Vazgeç</button><button class="ana" id="f-kaydet">Kaydet</button></div></div></form>`;
  if (od) $(od)?.focus(); canliCiz();
}
function canliCiz() { const c = $('canli'); if (!c || !F) return; try { c.innerHTML = FORM[F.tip].canli(); c.hidden = false; } catch (h) { if (!(h instanceof Hata)) throw h; c.hidden = true; } }
function formKapat() { F = null; $('dlg').close(); $('dlg').innerHTML = ''; }
async function formKaydet() {
  const f = FORM[F.tip], b = $('f-kaydet'), esk = F.id ? bul(f.tur, F.id) : null;
  try {
    if (!db || !geldi()) throw new Hata('Kayıt alanı açılamadı. Sayfayı yenileyip tekrar dene.');
    const k = { ...f.yap(esk), id: F.id || (F.yeniId ??= yeniId(f.tur)) };
    b.disabled = true; $('f-hata').textContent = ''; await kaydet(f.tur, k); formKapat(); bildir('Kaydedildi.');
  } catch (h) { b.disabled = false; if ($('f-hata')) $('f-hata').textContent = h instanceof Hata ? h.message : hataMetni(h); }
}

/* ---- İşlemler ---- */
const degistir = async (tur, id, d, m) => { const k = bul(tur, id); try { await kaydet(tur, { ...k, ...d }); bildir(m, () => kaydet(tur, k)); } catch (h) { bildir(hataMetni(h)); } };
const git = v => { if (v === 'tahsil') { S.suz = 'tahsil'; v = 'siparisler'; } if (v === 'azalan') { S.az = true; v = 'urunler'; } location.hash = v; };
const listeAyir = t => [...new Set(t.split(/[,\n]/).map(x => x.trim()).filter(Boolean))];
const A = {
  git, suz: id => { S.suz = id; S.kac = 60; ciz(); }, az: () => { S.az = !S.az; ciz(); }, pasif: () => { S.pasif = !S.pasif; ciz(); }, daha: () => { S.kac += 100; ciz(); },
  ...Object.fromEntries(Object.keys(FORM).map(t => [t, id => formAc(t, id)])),
  kapat: formKapat, kalemekle: () => { F.kalemler.push(bosKalem()); formCiz(); $('f-ku' + (F.kalemler.length - 1))?.focus(); }, kalemsil: i => { F.kalemler.splice(i, 1); formCiz(); },
  formsil: async () => {
    const f = FORM[F.tip], k = bul(f.tur, F.id), iade = F.tip === 'iade';
    if (F.tip === 'urun' && k.varyantlar.some(v => D.kullanildi(k.id, v.k))) { $('f-hata').textContent = 'Bu ürünün sipariş ya da alış kaydı var, silinirse eski kârlar bozulur. Bunun yerine arşivle.'; return; }
    formKapat(); if (iade) { const { iade: _, ...s } = k; try { await kaydet('satislar', s); bildir('İade kaydı silindi.', () => kaydet('satislar', k)); } catch (h) { bildir(hataMetni(h)); } } else await silGeri(f.tur, k, f.silAd);
  },
  stoksil: id => silGeri('stoklar', bul('stoklar', id), 'Stok düzeltmesi'),
  teslim: id => degistir('satislar', id, { durum: 'teslim' }, 'Teslim edildi olarak işaretlendi.'), tahsil: id => degistir('satislar', id, { tahsil: true }, 'Tahsil edildi.'),
  odendi: id => degistir('alislar', id, { odenen: H.alisTop(bul('alislar', id)).toplam, vade: '' }, 'Borç kapatıldı.'), durdur: id => degistir('hareketler', id, { bitis: bugun() }, 'Bundan sonra tekrarlanmayacak.'),
  takipkop: id => kopyala(bul('satislar', id).takip), adreskop: id => { const s = bul('satislar', id); kopyala([s.musteri, s.tel, s.adres].filter(Boolean).join('\n')); },
  kanalekle: () => { S.ayar.kanallar.push({ ad: '', oran: '' }); ciz(); $('a-ka' + (S.ayar.kanallar.length - 1))?.focus(); }, kanalsil: i => { S.ayar.kanallar.splice(i, 1); ciz(); },
  ayarkaydet: async () => {
    const a = S.ayar, n = (m, t) => { const x = sayi(m); if (Number.isNaN(x) || (x < 0 && t !== 'Kasa')) throw new Hata(`${t} için geçerli bir sayı yaz.`); return r2(x); };
    try {
      if (!db || durumlar.ayar !== 2) throw new Hata('Ayarlar henüz yüklenmedi. Birkaç saniye sonra tekrar dene.');
      const kanallar = a.kanallar.filter(k => k.ad.trim()).map(k => ({ ad: k.ad.trim(), oran: n(k.oran, k.ad) })); if (!kanallar.length) throw new Hata('En az bir satış kanalı olmalı.'); if (kanallar.some(k => k.oran > 100)) throw new Hata('Komisyon yüzde 100’ü geçemez.');
      await yaz('ayarlar/genel', { marka: a.marka.trim(), kasaBas: n(a.kasaBas, 'Kasa'), kargoGider: n(a.kargoGider, 'Kargo'), kargoAlinan: n(a.kargoAlinan, 'Kargo'), paket: n(a.paket, 'Ambalaj'), kdvAcik: a.kdvAcik, satisKdv: n(a.satisKdv, 'KDV'), alisKdv: n(a.alisKdv, 'KDV'), hizmetKdv: n(a.hizmetKdv, 'KDV'), kanallar, firmalar: listeAyir(a.firmalar), giderKat: listeAyir(a.giderKat) });
      S.ayar = null; bildir('Ayarlar kaydedildi.'); tazele();
    } catch (h) { $('a-hata').textContent = h instanceof Hata ? h.message : hataMetni(h); }
  },
  yedek: () => dosya(`marka-defteri-yedek-${bugun()}.json`, JSON.stringify({ surum: 1, ayar, ...veri })),
  yukleonay: async () => {
    const y = S.yedek, is = TURLER.flatMap(t => y[t].map(k => [t, k])); S.yedek = null; let n = 0;
    try { if (!db || !onayli()) throw {}; for (const [t, k] of is) { await kaydet(t, k); if (++n % 10 === 0) { $('yuk').textContent = `${n} / ${is.length} kayıt yüklendi`; await new Promise(r => setTimeout(r, 400)); } } if (y.ayar) await yaz('ayarlar/genel', y.ayar); S.ayar = null; bildir(`${n} kayıt yüklendi.`); ciz(); }
    catch (h) { $('yuk').textContent = `${n} kayıt yüklendi, sonra durdu. ${hataMetni(h)} Aynı dosyayı yeniden yükleyebilirsin.`; }
  },
  csv: id => {
    const { b, s } = rapor(), ic = x => x.tarih >= b && x.tarih <= s, sirala = l => l.filter(ic).sort((x, y) => -eskiYeni(x, y)); let t;
    if (id === 'siparis') t = [['No', 'Tarih', 'Kanal', 'Müşteri', 'Ürünler', 'Durum', 'İndirim', 'Müşteri ödedi', 'Komisyon', 'Kargo', 'Ambalaj', 'İade tutarı', 'Kâr', 'Tahsil edildi', 'Kupon'], ...sirala(veri.satislar).map(x => { const q = H.satisTop(x); return [x.no, trh(x.tarih), x.kanal, x.musteri, kalemYaz(x), DURUM[x.durum], q.indirim, q.toplam, q.kom, x.kargo, x.paket, x.iade?.tutar || 0, r2(D.satisKar.get(x.id) ?? 0), x.tahsil ? 'Evet' : 'Hayır', x.kupon]; })];
    if (id === 'gider') t = [['Tarih', 'Tür', 'Gider türü', 'Tutar', 'KDV %', 'Açıklama'], ...sirala(D.satirlar.filter(x => HTUR[x.tur])).map(x => [trh(x.tarih), HTUR[x.tur], x.ref.kat, x.ref.tutar, x.ref.kdv, x.ref.not])];
    if (id === 'alis') t = [['Tarih', 'Tedarikçi', 'Fatura no', 'Ürünler', 'Toplam', 'Ödenen', 'Kalan borç', 'KDV %'], ...sirala(veri.alislar).map(x => { const q = H.alisTop(x); return [trh(x.tarih), x.tedarikci, x.belge, kalemYaz(x), q.toplam, x.odenen, q.borc, x.kdv]; })];
    if (id === 'stok') t = [['Ürün', 'Kod', 'Kategori', 'Renk / beden', 'Stok', 'Ortalama maliyet', 'Satış fiyatı'], ...veri.urunler.flatMap(u => u.varyantlar.map(v => [u.ad, u.kod, u.kategori, varAd(v.k), D.stokOf(u.id, v.k), D.maliyet(u.id), u.satis]))];
    const h = x => typeof x === 'number' ? String(x).replace('.', ',') : `"${String(x ?? '').replace(/^[=+\-@\t]/, "'$&").replace(/"/g, '""')}"`;
    return dosya(`${id}-${bugun()}.csv`, '\ufeff' + t.map(r => r.map(h).join(';')).join('\r\n'));
  }
};
async function dosya(filename, data) { try { await indir.save({ filename, data }); } catch (h) { if (h.code !== 'declined') bildir('Dosya indirilemedi. Tekrar dene.'); } }
async function yedekOku(f) {
  try {
    const y = JSON.parse(await f.text()); if (y.surum !== 1 || !TURLER.every(t => Array.isArray(y[t]) && y[t].every(k => /^[\w-]+$/.test(k.id))) || !y.satislar.every(k => /^\d{4}q[1-4]-/.test(k.id))) throw 0;
    S.yedek = y; $('yuk').innerHTML = `<p style="margin:14px 0 8px">${TURLER.reduce((t, x) => t + y[x].length, 0)} kayıt ve ayarlar yüklenecek. Aynı kayıtlar yedekteki haline döner, sonradan eklediklerin kalır.</p><button class="ana" data-a="yukleonay">Yedeği yükle</button>`;
  } catch { $('yuk').textContent = 'Bu dosya bir Marka defteri yedeği değil.'; }
}

/* ---- Çizim ve olaylar ---- */
const simdi = () => { const v = location.hash.slice(1); return E[v] ? v : 'ozet'; };
function ciz() {
  const v = simdi(), od = document.activeElement, id = $('g').contains(od) ? od.id : '', sel = id && od.selectionStart;
  $('ad').textContent = ayar.marka || 'Marka defteri';
  $('menu').innerHTML = Object.entries(E).map(([k, x]) => `<a href="#${k}"${k === v ? ' aria-current="page"' : ''}>${x[0]}</a>`).join('');
  if (!D || !geldi()) return;
  $('g').innerHTML = E[v][1]();
  if (id && $(id)) { $(id).focus(); try { if (sel != null) $(id).setSelectionRange(sel, sel); } catch {} }
}
addEventListener('hashchange', () => { S.kac = 60; ciz(); scrollTo(0, 0); document.querySelector('nav [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); });
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a]'); if (b) { ev.preventDefault(); A[b.dataset.a]?.(b.dataset.id); } });
document.addEventListener('input', ev => {
  const t = ev.target, d = t.dataset, v = t.type === 'checkbox' ? t.checked : t.value;
  if (d.s) { S[d.s] = v; S.kac = 60; ciz(); }
  else if (d.y) koy(S.ayar, d.y, v);
  else if (d.p) { S.fiyat[d.p] = v; if (d.p === 'u') { const u = bul('urunler', v); if (u) Object.assign(S.fiyat, { alis: yz(D.maliyet(u.id)), satis: yz(u.satis), kargo: yz(ayar.kargoGider - ayar.kargoAlinan > 0 ? ayar.kargoGider - ayar.kargoAlinan : 0), paket: yz(ayar.paket) }); ciz(); } else $('p-son').innerHTML = fiyatSonuc(); }
  else if (F && d.bas !== undefined) F.bas[d.bas] = v;
  else if (F && d.f) { koy(F, d.f, v); if (d.f === 'tarih') F.tarihD = true; canliCiz(); }
});
document.addEventListener('change', ev => {
  const t = ev.target, i = t.id;
  if (i === 'donem') { S.donem = t.value; ciz(); } else if (i === 'd-b') { S.b = t.value; ciz(); } else if (i === 'd-s') { S.s = t.value; ciz(); }
  else if (i === 'yukle-o') { if (t.files[0]) yedekOku(t.files[0]); t.value = ''; }
  else if (F && t.dataset.yen !== undefined) { FORM[F.tip].degis?.(t.dataset.f); setTimeout(() => F && formCiz()); }
});
$('dlg').addEventListener('submit', ev => { ev.preventDefault(); formKaydet(); });
$('dlg').addEventListener('cancel', ev => { ev.preventDefault(); if ($('f-kaydet')?.disabled !== true) formKapat(); });

const basla = async eski => {
  ciz();
  window.claude?.use('downloads').then(x => { indir = x; if (D) ciz(); });
  db = window.claude ? await window.claude.use('db') : null;
  if (!db) { $('g').innerHTML = '<div class="band"><h1>Kayıtlara ulaşılamıyor</h1><p style="margin-top:10px">Tarayıcın bu sayfanın cihazda kayıt tutmasına izin vermiyor. Gizli sekmedeysen normal sekmede aç.</p></div>'; return; }
  setTimeout(() => { gecikti = true; if (!onayli()) uyar(); }, 10000);
  dinle('ayar', db.doc('ayarlar/genel'));
  for (const t of TURLER) if (t !== 'satislar') dinle(t, db.collection(t));
  ceyrekler();
  if (eski?.F || eski?.ayar) { const bek = setInterval(() => { if (!D || !geldi()) return; clearInterval(bek); if (eski.ayar) S.ayar = eski.ayar; ciz(); if (eski.F && FORM[eski.F.tip] && !F && (!eski.F.id || bul(FORM[eski.F.tip].tur, eski.F.id))) { F = eski.F; formCiz(); $('dlg').showModal(); } }, 100); }
};
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ F, ayar: S.ayar }));
hot?.ready ? hot.ready(basla) : basla(hot?.data ?? {});
}
