# ADR 0002 — Klasör bir fabrika: şablon + sorular ile skill, ekip ve proje üretimi

- **Tarih:** 2026-11-15
- **Durum:** Kabul edildi

## 1. Bağlam

Kullanıcı bu klasöre gelip "şu iş için skill lazım", "şu iş için ekip lazım, ekibin altına da skiller lazım" diyor. Ardından belirli bir alanda proje açarken **aynı universal iskeletin** (AGENTS / CONTEXT / CHANGELOG / HANDOFF) o projeye özel doldurulmasını istiyor. Kurulum başka makinelerde de tekrarlanabilmeli: harici servis, paket veya araç bağımlılığı olmamalı.

Üç yaklaşım değerlendirildi:

1. **Her seferinde elle dosya yazmak** — hızlı ama sözleşme kayıyor, başlık/anchor disiplini tutmuyor.
2. **Hazır framework (BMAD / Spec Kit / Agent OS) kurmak** — güçlü, ama klasör adları ve akış bize göre değil; anchor denetimi yok; başka makinede kurulum adımı gerekiyor.
3. **Şablon + şema + soru-cevap hattı (bu ADR)** — markdown + PowerShell dışında bağımlılık yok, her şey dosyada, `verify.ps1` ile makine denetimi var.

## 2. Karar

Klasör bir **fabrika** olarak çalışır. Üç üretim hattı vardır ve üçü de aynı mekanizmayı kullanır (`templates/` + `.agents/schemas/` + `ask.ps1` → `fill.ps1` → `verify.ps1`):

| Hat | Komut | Çıktı |
|---|---|---|
| Yetenek | `new-skill.ps1 -Name "..." [-Team <slug>]` | `skills/<slug>/SKILL.md` veya `teams/<team>/members/<slug>/SKILL.md` |
| Ekip | `new-team.ps1 -Name "..."` | `teams/<slug>/TEAM.md` + `members/` |
| Proje | `init-project.ps1 -Name "..."` | `AGENTS.md`, `CONTEXT.md`, `CHANGELOG.md`, `docs/handoff.md` (tek görüşme, 4 dosya) |

Ek kurallar:

- **Skill ve ekip dosyaları frontmatter taşır** (`name`, `description`) — [SKILL.md](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview) standardı. `verify.ps1` bunu R12/R13 ile denetler; böylece üretilen yetenek, farklı ajan araçları tarafından da keşfedilebilir.
- **Ekip büyümesi otomatik:** `new-skill.ps1 -Team X`, `TEAM.md` içindeki `@id:MEMBERS` bloğuna üye satırını ekler (aynı üye iki kez eklenmez).
- **Kit sahipliği ayrımı:** `scripts/`, `templates/`, `.agents/`, `skills/`, `teams/` kitin malıdır ve `init-project.ps1` her çalışmada tazeler. `AGENTS.md`, `CONTEXT.md`, `CHANGELOG.md`, `docs/` projenin malıdır; yalnızca yoksa oluşturulur.
- **Tek görüşme, çok çıktı:** `project` şeması `outputs` dizisi tanımlar; `fill.ps1` bu diziyi gezerek dört dosyayı aynı cevap setinden üretir.

## 3. Alternatifler

- **Skill'i her projeye ayrı yazmak:** aynı bilgi kopyalanır, sürüm kayar. Kütüphane (kit kökü) + kopyalama seçildi.
- **Team'i sadece bir markdown liste olarak tutmak:** üyelerin kendi sözleşmesi (girdi/çıktı/adımlar) kaybolur. Her üye gerçek bir SKILL.md olarak üretiliyor.
- **`init-project` için şablonu doldurmak yerine ajanın serbest metin yazması:** her seferinde farklı başlık düzeni çıkar, `verify` denetleyemez. Anchor zorunlu tutuldu.

## 4. Sonuçlar

**Olumlu:** Üç hat da aynı komut deseninde; yeni makinede kurulum yok (PowerShell 5.1 + dosyalar); üretilen her artefakt makine denetiminden geçiyor; aynı cevap dosyası yeniden çalıştırıldığında cevaplar korunuyor.

**Olumsuz:** `project` şeması 20 soru soruyor — ilk init uzun. Sorular şablona bağlı olduğu için şablon değişince cevap dosyası elle güncellenmeli.

**Geri dönüş maliyeti:** Düşük — hat dosya tabanlı; `templates/` + `scripts/` eski hâline dönerse önceki üretimler çalışmaya devam eder.
