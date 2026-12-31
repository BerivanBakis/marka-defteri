# Marka defteri

Küçük markalar için Türkçe ön muhasebe: sipariş, kargo, iade, stok, alış, gider, indirim, net kâr, kasa ve tahmini KDV.

**Uygulama:** https://berivanbakis.github.io/marka-defteri/

Üyelik yoktur. Kayıtlar yalnızca kullanan kişinin cihazında durur, bu yüzden Ayarlar'dan düzenli yedek alınmalıdır. E-fatura kesmez, muhasebecinin yerini tutmaz.

- `docs/`: herkese açık sürüm (kayıtlar tarayıcıda, IndexedDB)
- `marka-defteri/`: Claude'da çalışan sürüm (kayıtlar Claude hesabında)
- `test/`: hesap testleri (`node test/hesap.test.js`) ve yerel sunucular (`node test/docs-sunucu.js`, http://localhost:4174)
