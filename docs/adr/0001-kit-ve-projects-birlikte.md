# ADR 0001 — Kit kökü ve projeler aynı klasörde, tek araç bağımsız sözleşme

- **Tarih:** 2026-11-15
- **Durum:** Kabul edildi; "projeler kit deposunda" ve "kit kopyalanır" kısımlarının yerini [ADR 0016](0016-kit-yuku-ve-yukseltme.md) aldı (2026-12-12)

## 1. Bağlam

Agentic AI ile geliştirme yapılacak projelerde her ajanın (Claude Code, Copilot, Codex, Gemini CLI, Cursor) ek açıklama olmadan aynı düzeni anlaması gerekiyor. Hazır framework'ler (Spec Kit, Agent OS, BMAD) tek bir evrensel şablon sunmuyor; her biri farklı klasör adı ve akış dayatıyor. Ek olarak, hiçbiri şablonun gerçekten doldurulduğunu makine tarafından denetlemiyor.

Üç seçenek değerlendirildi:

1. **Yalnızca kit kökü** — şablonlar tek yerde, projeler ayrı repolarda. Güncelleme kolay, ama kit ile üretilen iş arasındaki bağ kopuk kalıyor.
2. **Yalnızca monorepo** — tüm projeler `projects/` altında. Tek yerden yönetim, ama şablonlar proje çıktılarıyla karışıyor.
3. **İkisi birlikte** — kit kökü `AGENTS.md` + `.agents/` + `templates/` + `scripts/` barındırır; `projects/` altındaki projeler bu kittten türetilir.

## 2. Karar

Üçüncü seçenek uygulanır. Buna ek olarak:

- Ajan sözleşmesi tek dosyadır: **`AGENTS.md`**. Araç-özel dosya (`.cursor/rules`, `.github/copilot-instructions.md`, `CLAUDE.md`) üretilmez; [AGENTS.md](https://agents.md/) biçimi bu araçların çoğu tarafından zaten okunuyor.
- Şablonlar `@id` anchor'ları taşır; `scripts/verify.ps1` bunları `.agents/rules/audit.rules` üzerinden denetler. Böylece "doldurulmuş görünen ama boş" doküman üretilemez.
- Üretilen projeye kit **kopyalanır** (symlink değil), çünkü her proje kendi `CONTEXT.md`'siyle bağımsız ilerlemeli.

## 3. Alternatifler

- **Symlink / junction ile tek kaynak:** Windows'ta izin ve taşınabilirlik sorunları; proje repoları bağımsız klonlanamaz. Seçilmedi.
- **`git subtree` / paket olarak dağıtım:** Doğru çözüm ama şu an tek kullanıcı ve tek makine için aşırı mühendislik. `CONTEXT.md` → Açık sorular'da bekliyor.
- **Hazır framework'ü (BMAD/Spec Kit) doğrudan kullanmak:** Klasör adları ve akış bizim ihtiyaca göre değil; ayrıca anchor denetimi yok. Kavramları alındı, araç bağımlılığı alınmadı.

## 4. Sonuçlar

**Olumlu:** Tek okuma sözleşmesi; yeni proje tek komutla açılıyor; denetim makine tarafından yapılıyor; hiçbir ajana kilitlenme yok.

**Olumsuz:** Kit güncellemesi projelere otomatik akmıyor — elle veya `git subtree` ile taşınacak. İki katmanlı yapı, "hangi dosya doğru kaynak" sorusunu doğuruyor; cevabı `AGENTS.md` §0'da yazılı.

**Geri dönüş maliyeti:** Düşük — `projects/` silinse kit bozulmaz.
