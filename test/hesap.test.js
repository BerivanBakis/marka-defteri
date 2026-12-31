require('../marka-defteri/hesap.js');
const H = globalThis.Hesap, assert = require('assert');
const esit = (a, b, m) => assert(Math.abs(a - b) < 0.011, `${m}: ${a} != ${b}`);
esit(H.sayi('1.250,50'), 1250.5, 's'); esit(H.sayi('1.250'), 1250, 's'); esit(H.sayi('12.5'), 12.5, 's'); assert(Number.isNaN(H.sayi('abc')));
assert.equal(H.ayEkle('2026-01-31', 1), '2026-02-28');
const ay = { ...H.AYAR, kdvAcik: false };
const urun = { id: 'u1', ad: 'Ferace', alis: 400, satis: 1000, varyantlar: [{ k: 'Siyah|38', bas: 10 }] };
const alis = { id: 'a1', tarih: '2026-12-02', kalemler: [{ u: 'u1', v: 'Siyah|38', adet: 10, fiyat: 500 }], ind: 100, nakliye: 300, odenen: 2000, kdv: 10 };
const satis = { id: 's1', tarih: '2026-12-05', durum: 'teslim', tahsil: true, kalemler: [{ u: 'u1', v: 'Siyah|38', adet: 2, fiyat: 900, liste: 1000 }], ind: 10, indTip: '%', kom: 20, komSabit: 0, kargoAl: 50, kargo: 90, paket: 10 };
const v = { urunler: [urun], alislar: [alis], satislar: [satis], stoklar: [], hareketler: [] };
let d = H.defter(v, ay, '2026-12-31'), o = H.ozet(d.satirlar, '2026-12-01', '2026-12-31');
// alış 5200, havuz (4000+5200)/20=460 ; net 1620 ; ciro 1670 ; kom 324 ; kar = 1670-920-324-90-10 = 326
esit(d.maliyet('u1'), 460, 'ort'); esit(o.ciro, 1670, 'ciro'); esit(o.indirim, 380, 'ind'); esit(o.kar, 326, 'kar');
assert.equal(d.stokOf('u1', 'Siyah|38'), 18); esit(d.stokDeger, 18 * 460, 'deger');
let k = H.kasa(v, ay, '2026-12-31'); esit(k.para, 1670 - 324 - 100 - 2000, 'kasa'); esit(k.borc, 3200, 'borc');
// 1 adet iade, stoğa döner
const on = H.iadeOner(satis, [1]); esit(on.tutar, 810, 'iade'); esit(on.kom, 162, 'ikom');
const s2 = { ...satis, iade: { tarih: '2026-12-10', adet: [1], tutar: 810, kom: 162, kargo: 80, stoga: true } };
d = H.defter({ ...v, satislar: [s2] }, ay, '2026-12-31'); o = H.ozet(d.satirlar, '2026-12-01', '2026-12-31');
esit(o.kar, 326 - 810 + 162 - 80 + 460, 'iade kar'); assert.equal(d.stokOf('u1', 'Siyah|38'), 19); esit(d.satisKar.get('s1'), o.kar, 'satisKar');
// tam nakit mutabakatı: her şey tahsil ve ödenince kasa = kar - stok artışı
const tam = { ...v, alislar: [{ ...alis, odenen: 5200 }], satislar: [s2] }; k = H.kasa(tam, ay, '2026-12-31'); esit(k.para, o.kar - (d.stokDeger - 4000), 'mutabakat');
// KDV: kar(KDV'li) = her kalemin KDV'siz hali
const ak = { ...H.AYAR }; d = H.defter(v, ak, '2026-12-31'); o = H.ozet(d.satirlar, '2026-12-01', '2026-12-31');
esit(o.kar, 1670 / 1.1 - 920 / 1.1 - 424 / 1.2, 'kdvli kar'); esit(o.kdvOde, 1670 / 11 - 424 / 6 - 5200 / 11, 'kdvOde');
// iptal hiçbir şeyi etkilemez; fire maliyeti kardan düşer; aylık gider tekrarlanır
d = H.defter({ ...v, satislar: [{ ...satis, durum: 'iptal' }], stoklar: [{ id: 'x', tarih: '2026-12-06', u: 'u1', v: 'Siyah|38', adet: -1 }], hareketler: [{ id: 'g', tur: 'gider', tarih: '2026-10-15', aylik: true, tutar: 1000, kdv: 0 }] }, ay, '2026-12-31');
o = H.ozet(d.satirlar, '2026-12-01', '2026-12-31'); esit(o.kar, -1460, 'fire+gider'); esit(H.ozet(d.satirlar, '2026-01-01', '2026-12-31').gider, 3000, 'aylik');
// stok girilmeden satış: ürünün alış fiyatı kullanılır, eksiye düşer
d = H.defter({ ...v, urunler: [{ ...urun, varyantlar: [{ k: 'Siyah|38', bas: 0 }] }], alislar: [], }, ay, '2026-12-31'); assert.equal(d.stokOf('u1', 'Siyah|38'), -2);
esit(H.ozet(d.satirlar, '2026-12-01', '2026-12-31').smm, 800, 'stoksuz');
// fiyat hesabı: bulunan fiyatta hedef marj tutar; tek satış defterle aynı
const f = { alis: 460, kargo: 90, paket: 10, reklam: 0, kom: 20 }, p = H.fiyat(f, ak), R = p.gerek(25); esit(p.kar(R) / R * 100, 25, 'marj');
console.log('tüm testler geçti');
