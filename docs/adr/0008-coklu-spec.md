# ADR 0008 — Çoklu spec çıktısı: dilim başına klasör, PRD yolu şemadan

- **Tarih:** 2026-11-16
- **Durum:** Kabul edildi

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Çoklu spec akışı (`specs/NNN-<slug>/spec.md`) açık soru olarak duruyordu. `templates/spec.md` içindeki sabit `prd.md` bağlantısı yazılıydı: spec `docs/spec.md` konumunda doğru çalışıyor, ancak `specs/000-smoke/spec.md` gibi bir alt klasöre üretildiğinde `verify` R09 kırık link veriyordu (gerçek test: `[FAIL] R09 Kırık link: 'prd.md'`).
<!-- @end -->

## 2. Karar
<!-- @id:DECISION @required:true -->
Spec çıktısı dilim başına `specs/NNN-<slug>/spec.md` olarak üretilir. Şablondaki PRD bağlantısının hedefi `{{ANS:PRD_PATH}}` olur; şemaya `PRD_PATH` sorusu eklenir (opsiyonel, varsayılan `prd.md`). Alt klasöre üretimde cevap `../../docs/prd.md` verilir. Böylece hem `docs/spec.md` hem `specs/NNN/` konumu kırık link üretmez; yolu doküman değil şema taşır.
<!-- @end -->

## 3. Alternatifler
<!-- @id:ALTERNATIVES @required:true -->
1) Sabit `../../docs/prd.md` yazmak: `docs/spec.md` çıktısında yol yanlış olur. 2) Mutlak yol (`/docs/prd.md`): GitHub'da depo köküne göre çalışır ama yerel markdown görüntüleyicide ve `file://` açılışında kırılır. 3) R09'u `specs/` için kapatmak: gerçek kırık linkleri de gizler; denetim zayıflar. 4) PRD bağlantısını spec'ten tamamen kaldırmak: dilim ile üst sözleşme arasındaki iz kaybolur.
<!-- @end -->

## 4. Sonuçlar
<!-- @id:CONSEQUENCES @required:true -->
Olumlu: çoklu spec hattı uçtan uca çalıştı — `specs/000-smoke/spec.md` üretildi, PRD bağlantısı `../../docs/prd.md` hedefini buldu, `verify` 0 FAIL. Yol tek yerden (şema) yönetiliyor. Olumsuz: `PRD_PATH` sorusu sonradan eklendiği için eski cevap dosyalarıyla doğrudan `fill` çalıştırılırsa placeholder çözülmez; `ask.ps1` bir kez çalıştırılıp varsayılanın yazılması gerekir. Geri dönüş maliyeti düşük: şablon satırı eski hâline alınır, şema sorusu silinir.
<!-- @end -->
