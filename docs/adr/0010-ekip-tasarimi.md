# ADR 0010 — Kit geliştirme ekibi: dallanma, devir sözleşmesi ve ölçülebilir kapılar

- **Tarih:** 2026-11-16
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kitin kendisini geliştirecek bir ekip gerekiyordu: keşif, plan, spec, alt dilim, şablon tasarımı, üretim, denetim, kapanış. Bugünkü `TEAM.md` şablonu sıralı iki üye ve metin kapıları tanımlıyor; paralel dallanma kuralı, devir sözleşmesi ve efor bütçesi yok. Sekiz kaynağın taraması (`research/2026-11-16-ekip-tasarimi.md`) üç boşluğu doğruladı: (1) paralel dal kuralı yok, (2) kapı tanımı metinde yaşıyor ve denetlenemiyor, (3) efor bütçesi yok.
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Ekip sekiz üye ve on skill olarak kurulur; üyelik skill sayısına değil **çıktı artefaktına** göre tanımlanır (bir üye birden çok skill taşıyabilir). Çalışma 'paralel oku, seri yaz' kuralına bağlanır: salt-okunur dallar paralel (Kâşif içinde iki araştırma; Tasarımcı ile Sözleşmeci ayrı yollar; denetim kökte/kopyalarda), yazma tek yazarlı dosyalarda (`CONTEXT.md`, `INDEX.md`, `CHANGELOG.md`, `agent.config.json`, `.agents/VERSION`) yalnız birleştirme anında Konduktör'de. Devir altı alanlı sözleşmeyle yapılır (girdi yolları, çıktı+şablon, kabul komutu, dokunulmayacak yollar, bütçe S/M/L, dönüş biçimi); alıcı kabul komutunu kendi çalıştırır. Kapılar makine denetimine bağlanır: yeni R23 kuralı, `teams/*/TEAM.md` içindeki her kapı satırında komut/artefakt ve '→ beklenen' arar; metin-only kapı FAIL.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
1) Her skill'e ayrı ajan açmak: kaynakların ortak sonucu tersi — önce tek ajanı büyüt; ayrı ajanın gerekçesi bağlam/izin/artefakt sınırıdır, skill sayısı değil. 2) Yalnız sıralı çalışmak: keşif ve denetimde paralellik kaybı; okuma dalları güvenli olduğu hâlde kullanılmaz. 3) Kapıları metinde bırakmak: AutoGen'in `APPROVE` metni gibi taklit edilebilir; bizim `TEAM.md` §5'inde bir kapı zaten komutsuz kalmıştı. 4) Ayrı `gate.rules` dosyası + `verify` kind=gate: komut çalıştırma riski ve yeni motor maliyeti; bunun yerine kapı satırı biçimi denetlendi (R23), komutun kendisi ekip tarafından çalıştırılıyor.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Olumlu: ekip 8 üye/10 skill ile uçtan uca akışı kapsıyor; dallar ve tek yazar kuralı çakışmayı önceden kesiyor; R23 ölçülemeyen kapıyı FAIL'e çeviriyor (kendi ekibimizin 4. kapısını yakaladı ve düzelttik); bütçe sınıfı sessiz büyümeyi engelliyor. Olumsuz: üye sayısı arttıkça devir vergisi artar; bütçe sınıfları henüz makine tarafından ölçülmüyor (yalnız metin). Geri dönüş maliyeti düşük: ekip silinir, R23 satırı kaldırılır.
<!-- @end -->
