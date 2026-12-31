// Bütün para ve stok hesapları burada. Ekranla ilgili hiçbir şey yok, tek başına test edilebilir.
globalThis.Hesap = (() => {
  const r2 = x => { const y = Math.round((x + Number.EPSILON) * 100) / 100; return y === 0 ? 0 : y; };
  const s0 = x => Number.isFinite(+x) ? +x : 0;

  // "1.250,50" -> 1250.5 ; "1250.5" -> 1250.5 ; "1.250" -> 1250 ; boş -> 0 ; geçersiz -> NaN
  function sayi(m) {
    if (typeof m === 'number') return m;
    let t = String(m ?? '').replace(/[\s₺%]/g, '');
    if (!t) return 0;
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    return /^-?\d*\.?\d+$|^-?\d+\.$/.test(t) ? parseFloat(t) : NaN;
  }

  const iki = n => String(n).padStart(2, '0');
  const gunYaz = d => d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate());
  function ayEkle(tarih, n) {
    const [y, a, g] = tarih.split('-').map(Number);
    const son = new Date(y, a - 1 + n + 1, 0).getDate();
    return gunYaz(new Date(y, a - 1 + n, Math.min(g, son)));
  }

  // KDV dahil bir tutarın içindeki KDV
  const kdvIc = (tutar, oran) => tutar * oran / (100 + oran);

  const AYAR = {
    marka: '', kasaBas: 0, kargoGider: 0, kargoAlinan: 0, paket: 0,
    kdvAcik: true, satisKdv: 10, alisKdv: 10, hizmetKdv: 20,
    kanallar: [
      { ad: 'Instagram', oran: 0 }, { ad: 'WhatsApp', oran: 0 }, { ad: 'Web sitesi', oran: 0 },
      { ad: 'Trendyol', oran: 0 }, { ad: 'Hepsiburada', oran: 0 }, { ad: 'Elden satış', oran: 0 }],
    firmalar: ['Yurtiçi Kargo', 'Aras Kargo', 'MNG Kargo', 'Sürat Kargo', 'PTT Kargo', 'Trendyol Express', 'HepsiJET'],
    giderKat: ['Reklam', 'Influencer ödemesi', 'Fotoğraf çekimi', 'Ambalaj', 'Kira', 'Fatura', 'Maaş', 'Muhasebeci', 'Vergi ve SGK', 'Yazılım ve site', 'Ulaşım', 'Diğer']
  };

  function satisTop(s) {
    const k = s.kalemler || [];
    const ara = r2(k.reduce((t, x) => t + s0(x.fiyat) * s0(x.adet), 0));
    const brut = r2(k.reduce((t, x) => t + Math.max(s0(x.liste), s0(x.fiyat)) * s0(x.adet), 0));
    const ind = r2(Math.min(ara, s.indTip === '%' ? ara * s0(s.ind) / 100 : s0(s.ind)));
    const net = r2(ara - ind);
    const kom = r2(net * s0(s.kom) / 100 + s0(s.komSabit));
    return { ara, brut, ind, net, indirim: r2(brut - net), kom, kargoAl: s0(s.kargoAl), toplam: r2(net + s0(s.kargoAl)) };
  }

  // Seçilen adetler için müşteriye geri ödenecek tutar ve geri gelecek komisyon (öneri)
  function iadeOner(s, adetler) {
    const t = satisTop(s);
    const p = s.kalemler.reduce((a, x, i) => a + s0(x.fiyat) * s0(adetler[i]), 0);
    const oran = t.ara ? p / t.ara : 0;
    return { tutar: r2(t.net * oran), kom: r2(t.net * oran * s0(s.kom) / 100) };
  }

  function alisTop(a) {
    const ara = r2((a.kalemler || []).reduce((t, x) => t + s0(x.fiyat) * s0(x.adet), 0));
    const toplam = r2(Math.max(0, ara - s0(a.ind)) + s0(a.nakliye));
    return { ara, toplam, borc: r2(toplam - s0(a.odenen)) };
  }

  const vkey = (u, v) => u + '\u0001' + (v || '|');

  // veri: {urunler, alislar, satislar, hareketler, stoklar} (dizi; her kayıtta id) + ayar
  function defter(veri, ayar, bugun) {
    const kdv = (t, o) => ayar.kdvAcik ? kdvIc(t, s0(o)) : 0;
    const stok = new Map(), havuz = new Map(), kullan = new Set(), satirlar = [], urunSatir = [], satisKar = new Map(), satisMal = new Map();
    const hv = u => { if (!havuz.has(u)) havuz.set(u, { q: 0, t: 0, k: 0, son: 0, sonK: 0 }); return havuz.get(u); };
    const stokEkle = (u, v, n) => stok.set(vkey(u, v), (stok.get(vkey(u, v)) || 0) + n);
    // Ortalama maliyet havuzu: giriş maliyeti artırır, çıkış o anki ortalamadan düşer
    const giris = (p, q, t, k) => {
      if (q <= 0) return;
      p.son = t / q; p.sonK = k / q;
      const onceki = p.q; p.q += q;
      if (onceki > 0) { p.t += t; p.k += k; } else { const n = Math.max(0, p.q); p.t = n * p.son; p.k = n * p.sonK; }
    };
    const cikis = (p, q) => {
      const b = p.q > 0 ? p.t / p.q : p.son, bk = p.q > 0 ? p.k / p.q : p.sonK;
      p.son = b; p.sonK = bk; p.q -= q;
      const n = Math.max(0, p.q); p.t = n * b; p.k = n * bk;
      return { b, bk };
    };

    for (const u of veri.urunler) {
      const p = hv(u.id); p.son = s0(u.alis); p.sonK = kdv(p.son, ayar.alisKdv);
      for (const v of u.varyantlar || []) {
        stokEkle(u.id, v.k, s0(v.bas));
        giris(p, s0(v.bas), s0(v.bas) * s0(u.alis), s0(v.bas) * kdv(s0(u.alis), ayar.alisKdv));
      }
    }
    const ol = [];
    for (const a of veri.alislar) ol.push({ d: a.tarih, r: 0, a });
    for (const x of veri.stoklar) ol.push({ d: x.tarih, r: 1, x });
    for (const s of veri.satislar) {
      for (const k of s.kalemler) kullan.add(vkey(k.u, k.v));
      if (s.durum === 'iptal') continue;
      ol.push({ d: s.tarih, r: 2, s });
      if (s.iade) ol.push({ d: s.iade.tarih > s.tarih ? s.iade.tarih : s.tarih, r: 3, i: s });
    }
    ol.sort((p, q) => p.d < q.d ? -1 : p.d > q.d ? 1 : p.r - q.r);

    const bos = (tarih, tur) => ({ tarih, tur, siparis: 0, adet: 0, brut: 0, indirim: 0, net: 0, iade: 0, iadeAdet: 0, kargoAl: 0, smm: 0, kargo: 0, kom: 0, paket: 0, gider: 0, gelir: 0, fire: 0, kdvH: 0, kdvI: 0, kdvS: 0, kdvA: 0, alis: 0 });
    const ekle = r => { r.kar = karHesapla(r); satirlar.push(r); return r; };

    for (const o of ol) {
      if (o.a) {
        const t = alisTop(o.a), r = bos(o.d, 'alis');
        r.alis = t.toplam; r.kdvA = kdv(t.toplam, o.a.kdv); r.ref = o.a; ekle(r);
        const top = o.a.kalemler.reduce((n, k) => n + k.adet, 0);
        for (const k of o.a.kalemler) {
          kullan.add(vkey(k.u, k.v));
          // Nakliye ve indirim, kalemlere tutarları oranında dağıtılır
          const pay = t.ara ? t.toplam * (k.fiyat * k.adet / t.ara) : t.toplam * k.adet / top;
          stokEkle(k.u, k.v, k.adet); giris(hv(k.u), k.adet, pay, kdv(pay, o.a.kdv));
        }
      } else if (o.x) {
        const x = o.x, p = hv(x.u); kullan.add(vkey(x.u, x.v)); stokEkle(x.u, x.v, x.adet);
        const r = bos(o.d, 'fire'); r.ref = x;
        if (x.adet > 0) { const b = p.q > 0 ? p.t / p.q : p.son, bk = p.q > 0 ? p.k / p.q : p.sonK; giris(p, x.adet, b * x.adet, bk * x.adet); r.fire = -b * x.adet; }
        else r.fire = cikis(p, -x.adet).b * -x.adet;
        ekle(r);
      } else if (o.s) {
        const s = o.s, t = satisTop(s), r = bos(o.d, 'satis'), mal = [];
        r.ref = s; r.siparis = 1; r.brut = t.brut; r.indirim = t.indirim; r.net = t.net; r.kargoAl = t.kargoAl;
        r.kargo = s0(s.kargo); r.kom = t.kom; r.paket = s0(s.paket);
        for (const k of s.kalemler) {
          const { b, bk } = cikis(hv(k.u), k.adet); mal.push({ b, bk }); stokEkle(k.u, k.v, -k.adet);
          r.adet += k.adet; r.smm += b * k.adet; r.kdvS += bk * k.adet;
          const ciro = t.ara ? t.net * (k.fiyat * k.adet / t.ara) : 0;
          urunSatir.push({ tarih: o.d, u: k.u, v: k.v, adet: k.adet, iade: 0, ciro, smm: b * k.adet, kdv: kdv(ciro, ayar.satisKdv) - bk * k.adet, kom: t.ara ? t.kom * (k.fiyat * k.adet / t.ara) : 0 });
        }
        r.kdvH = kdv(t.toplam, ayar.satisKdv); r.kdvI = kdv(r.kargo + r.kom + r.paket, ayar.hizmetKdv);
        satisMal.set(s.id, mal); ekle(r); satisKar.set(s.id, r.kar);
      } else {
        const s = o.i, i = s.iade, r = bos(o.d, 'iade'), mal = satisMal.get(s.id), t = satisTop(s);
        const pTop = s.kalemler.reduce((a, k, n) => a + k.fiyat * s0(i.adet[n]), 0);
        r.ref = s; r.iade = s0(i.tutar); r.kom = -s0(i.kom); r.kargo = s0(i.kargo);
        s.kalemler.forEach((k, n) => {
          const q = s0(i.adet[n]); if (!q) return;
          const { b, bk } = mal[n]; r.iadeAdet += q;
          if (i.stoga) { stokEkle(k.u, k.v, q); giris(hv(k.u), q, b * q, bk * q); r.smm -= b * q; r.kdvS -= bk * q; }
          const ciro = pTop ? -r.iade * (k.fiyat * q / pTop) : 0;
          urunSatir.push({ tarih: o.d, u: k.u, v: k.v, adet: 0, iade: q, ciro, smm: i.stoga ? -b * q : 0, kdv: kdv(ciro, ayar.satisKdv) + (i.stoga ? bk * q : 0), kom: pTop ? -s0(i.kom) * (k.fiyat * q / pTop) : 0 });
        });
        r.kdvH = -kdv(r.iade, ayar.satisKdv); r.kdvI = kdv(r.kargo + r.kom, ayar.hizmetKdv);
        ekle(r); satisKar.set(s.id, satisKar.get(s.id) + r.kar);
      }
    }
    for (const h of veri.hareketler) for (const d of tekrarlar(h, bugun)) {
      const r = bos(d, h.tur); r.ref = h;
      if (h.tur === 'gider') { r.gider = s0(h.tutar); r.kdvI = kdv(r.gider, h.kdv); }
      else if (h.tur === 'gelir') { r.gelir = s0(h.tutar); r.kdvH = kdv(r.gelir, h.kdv); }
      ekle(r);
    }
    let stokDeger = 0, stokAdet = 0;
    for (const p of havuz.values()) { stokDeger += p.t; stokAdet += Math.max(0, p.q); }
    return { stok, satirlar, urunSatir, satisKar, kullan, stokDeger: r2(stokDeger), stokAdet,
      stokOf: (u, v) => stok.get(vkey(u, v)) || 0,
      maliyet: u => { const p = havuz.get(u); return p ? r2(p.q > 0 ? p.t / p.q : p.son) : 0; },
      kullanildi: (u, v) => kullan.has(vkey(u, v)) };
  }

  const karHesapla = r => r.net - r.iade + r.kargoAl + r.gelir - r.smm - r.kargo - r.kom - r.paket - r.gider - r.fire - (r.kdvH - r.kdvI - r.kdvS);

  function tekrarlar(h, bugun) {
    if (!h.aylik) return [h.tarih];
    const c = [h.tarih];
    for (let i = 1; i < 600; i++) { const d = ayEkle(h.tarih, i); if (d > bugun || (h.bitis && d > h.bitis)) break; c.push(d); }
    return c;
  }

  function ozet(satirlar, bas, son) {
    const t = { siparis: 0, adet: 0, brut: 0, indirim: 0, net: 0, iade: 0, iadeAdet: 0, kargoAl: 0, smm: 0, kargo: 0, kom: 0, paket: 0, gider: 0, gelir: 0, fire: 0, kdvH: 0, kdvI: 0, kdvS: 0, kdvA: 0, alis: 0 };
    for (const r of satirlar) if (r.tarih >= bas && r.tarih <= son) for (const k in t) t[k] += r[k];
    for (const k in t) t[k] = r2(t[k]);
    t.ciro = r2(t.net - t.iade + t.kargoAl);
    t.kdv = r2(t.kdvH - t.kdvI - t.kdvS);
    t.kdvOde = r2(t.kdvH - t.kdvI - t.kdvA);
    t.kar = r2(karHesapla(t));
    t.brutKar = r2(t.ciro - t.smm);
    t.marj = t.ciro > 0 ? t.kar / t.ciro * 100 : 0;
    return t;
  }

  // Bugüne kadar elde olması gereken para, bekleyen alacak ve tedarikçi borcu
  function kasa(veri, ayar, bugun) {
    let para = s0(ayar.kasaBas), alacak = 0, borc = 0;
    for (const s of veri.satislar) {
      if (s.durum === 'iptal' || s.tarih > bugun) continue;
      const t = satisTop(s); let gelen = t.toplam - t.kom;
      para -= s0(s.kargo) + s0(s.paket);
      if (s.iade && s.iade.tarih <= bugun) { gelen -= s0(s.iade.tutar) - s0(s.iade.kom); para -= s0(s.iade.kargo); }
      if (s.tahsil) para += gelen; else alacak += gelen;
    }
    for (const a of veri.alislar) { if (a.tarih > bugun) continue; const t = alisTop(a); para -= s0(a.odenen); borc += Math.max(0, t.borc); }
    for (const h of veri.hareketler) for (const d of tekrarlar(h, bugun)) if (d <= bugun)
      para += (h.tur === 'gelir' || h.tur === 'sermaye' ? 1 : -1) * s0(h.tutar);
    return { para: r2(para), alacak: r2(alacak), borc: r2(borc) };
  }

  // Tek ürünlük fiyat hesabı. Oranlar yüzde, tutarlar KDV dahil.
  function fiyat(f, ayar) {
    const pay = o => ayar.kdvAcik ? o / (100 + o) : 0;
    const vs = pay(s0(ayar.satisKdv)), va = pay(s0(ayar.alisKdv)), vh = pay(s0(ayar.hizmetKdv));
    const c = f.kom / 100, sabit = f.alis * (1 - va) + (f.kargo + f.paket + f.reklam) * (1 - vh);
    const kar = R => r2(R * (1 - vs - c * (1 - vh)) - sabit);
    const gerek = m => { const b = 1 - vs - c * (1 - vh) - m / 100; return b > 0 ? r2(sabit / b) : null; };
    return { kar, gerek };
  }

  return { r2, sayi, gunYaz, ayEkle, AYAR, satisTop, iadeOner, alisTop, defter, ozet, kasa, tekrarlar, fiyat };
})();
