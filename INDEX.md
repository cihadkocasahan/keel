# INDEX — agent-env-setup

> Otomatik üretildi: `scripts/index.ps1` · Sürüm `0.35.0` · **elle düzenlenmez**.
> Güncellik kapısı: `.\scripts\index.ps1 -Check` (0 = güncel, 1 = bayat).

## 1. Nerede ne var

| Aranan | Yer |
|---|---|
| Ajan sözleşmesi | `AGENTS.md` |
| Canlı durum / açık iş | `CONTEXT.md` |
| Devir notu | `docs/handoff.md` |
| Kararlar | `docs/adr/` |
| Şablon + soru listesi | `templates/` + `.agents/schemas/` |
| Üretim komutları | `scripts/` |
| Yetenekler | `skills/` |
| Ekipler | `teams/` |
| Tarama raporları | `research/` |
| Denetim kuralları | `.agents/rules/audit.rules` |

## 2. Şablonlar ve şemalar

| Şablon | Başlık | Şema | Çıktı | Blok |
|---|---|---|---|---:|
| `adr` | ADR {{ANS:NUMBER}} — {{ANS:TITLE}} | `adr` | `docs/adr/0002-yeni-karar.md` | 4 |
| `arch` | Mimari — {{ANS:PROJECT_NAME}} | `arch` | `docs/arch.md` | 6 |
| `changelog` | Changelog | `changelog` | `CHANGELOG.md` | 4 |
| `context` | CONTEXT — {{ANS:PROJECT_NAME}} | `project` | `(çoklu)` | 4 |
| `handoff` | Handoff — {{ANS:PROJECT_NAME}} | `handoff` | `docs/handoff.md` | 5 |
| `kit-agents` | AGENTS.md — {{ANS:KIT_NAME}} | `kit-agents` | `AGENTS.md` | 7 |
| `prd` | PRD — {{ANS:PROJECT_NAME}} | `prd` | `docs/prd.md` | 9 |
| `project-agents` | AGENTS.md — {{ANS:PROJECT_NAME}} | `project` | `(çoklu)` | 3 |
| `research` | Araştırma — {{ANS:TOPIC}} | `research` | `docs/research.md` | 7 |
| `skill` | {{ANS:TITLE}} | `skill` | `` | 8 |
| `spec` | Spec — {{ANS:FEATURE}} | `spec` | `docs/spec.md` | 6 |
| `sprint` | Sprint — {{ANS:SPRINT_NO}} · {{ANS:GOAL}} | `sprint` | `docs/sprint.md` | 5 |
| `story` | Story — {{ANS:STORY_TITLE}} | `story` | `docs/stories/STORY-001.md` | 5 |
| `tasks` | Uygulama Planı — {{ANS:FEATURE}} | `tasks` | `docs/tasks.md` | 5 |
| `team` | {{ANS:TITLE}} | `team` | `` | 6 |

## 3. Skill'ler

Tür `.agents/rules/skills.rules`ten gelir: **component** = kitin kendi bileşeni, **capability** = üretilmiş yetenek.

### 3.1 Kit bileşenleri (17)

| Skill | Ne zaman / ne yapar (ilk 110) | Blok |
|---|---|---:|
| `audit-triage` | `verify.ps1` FAIL/WARN çıktısını kök nedene indirir: kural → dosya → düzeltme sırası çıkarır, düzeltmeyi önce … | 8 |
| `checkpoint-commit` | Her biten adımı kapılardan geçirip commitler: verify, index, handoff denetimi, seçili dosyalar, İngilizce mesa… | 7 |
| `dal-stratejisi` | Projenin dal stratejisini (develop-master, trunk, gitflow) okur ve uygular: günlük işin hangi dalda yapılacağı… | 7 |
| `docs-sync` | Kod ile dokümanı aynı adımda senkron tutar: hangi dokümanın güncelleneceğini seçer, doküman düzenini (varsayıl… | 7 |
| `kit-akis` | Kitin iş akışı orkestratörü: oturum başından kapanışa hangi durumda hangi skill'in okunacağını söyler (açılış,… | 7 |
| `kit-upgrade` | Projeyi kaynak kitin güncel sürümüne kayıpsız hizalar: önce plan (upgrade --dry-run), sonra uygulama, elle değ… | 7 |
| `kit-yonetimi` | agent-env-setup kökünde çalışan ajanın işletim kuralı: hangi katmanda değişiklik yapılacağını, hangi komutun h… | 9 |
| `local-skill-scout` | Bu makinedeki AI editör/ajan mağazalarını (codex, codebuddy, kiro, trae, gemini, qoder, workbuddy, mimocode, a… | 8 |
| `platform-adapter` | Her platformun okuduğu talimat/hook/steering yüzeyini tespit eder ve yalnız işaretçi adaptör tasarlar (kopya d… | 8 |
| `project-bootstrap` | Yeni bir projeyi kurmak veya mevcut/eski bir projeyi agentic harness standardina hizalamak icin kullanilir; ag… | 6 |
| `quality-review` | Üretilen artefaktın türüne (skill, ekip, şablon+şema, spec, alt dilim, PRD, ADR, araştırma, proje/kit) göre ka… | 8 |
| `repo-research` | Bir soruyu önce yerel kaynaklarda (repo `research/`, `docs/adr`, git log, SkillHub API, kurulu mağazalar) tara… | 8 |
| `session-bootstrap` | Her oturum başında hangi AI platformunda (Claude Code, Codex, Copilot, Gemini, Kiro, Cursor, Windsurf, Zed, Tr… | 8 |
| `session-close` | Oturum kapanışında çalışır: doğrulamayı yeşile alır, canlı durumu, changelog'u ve devir notunu yazar, oturum k… | 7 |
| `session-openup` | Her oturumun başında çalışır: açılış raporunu (open) alır, kit hizasını ve denetimi okur, canlı durumu ve son … | 7 |
| `skill-uretici` | Projede tekrar eden bir iş, projeye özel bir kural ya da birlikte çalışan roller için kit standardında yeni sk… | 9 |
| `template-designer` | Yeni doküman tipini designer brifiyle tasarlar: `designer/briefs/<id>.json` yazar, `new-template.ps1` ile `tem… | 8 |

### 3.2 Üretilen yetenekler (9)

| Skill | Ne zaman / ne yapar (ilk 110) | Blok |
|---|---|---:|
| `coding-work-plan` | Bir kodlama hedefini doğrulanabilir dilimlere böler: kapsam sınırı, bağımlılık sırası, risk, dosya dokunuşu ve… | 8 |
| `plan-to-spec` | İş planındaki bir dilimi koddan önce uygulanabilir spec'e çevirir: kapsam sınırı, davranış, arayüz sözleşmesi,… | 8 |
| `rust-api` | axum + tower ile HTTP katmanı kurar: DTO ayrımı, hata→durum kodu eşlemesi, tracing ve sayfalama. Yeni endpoint… | 8 |
| `rust-core` | Idiyomatik Rust yazar ve inceler: tip-önce tasarım, ownership/borrow disiplini, tipli hata yönetimi ve clippy … | 8 |
| `rust-db` | sqlx ile PostgreSQL erişimini kurar: migration, transaction sınırı, bağlantı havuzu, N+1 önleme. Veritabanı iş… | 8 |
| `rust-pro-coder` | Rust'un tüm yüzeyini (ownership/lifetime, trait sistemi, async, unsafe/FFI, makrolar, performans, API/semver, … | 8 |
| `rust-testing` | Rust test katmanını kurar: birim, entegrasyon, özellik tabanlı testler ve DB fixture'ları. Yeni davranış test … | 8 |
| `spec-to-slices` | Kabul edilmiş bir spec'i, her biri tek doğrulama komutuyla test edilebilen alt dilimlere böler; AC→alt dilim e… | 8 |
| `sprint-plan` | Alt dilimleri sprintlere böler: her sprintin hedefi, kapsamı, kapasitesi (S/M/L), kapıları ve demo anı ayrı bi… | 8 |

## 4. Ekipler

| Ekip | Başlık | Üyeler |
|---|---|---|
| `kit-gelistirme` | Kit Geliştirme — kitin kendi organizasyonu | kit-yonetimi, session-bootstrap, repo-research, local-skill-scout, coding-work-plan, plan-to-spec, spec-to-slices, template-designer, audit-triage, quality-review, session-close |
| `ozellik-teslimi` | Özellik Teslimi Ekibi | spec-yazimi, uygulama-kontrolu |
| `rust-backend` | Rust Backend Ekibi | rust-core, rust-db, rust-api, rust-testing |

## 5. Komutlar

| Komut | İş |
|---|---|
| `alignment-test` | alignment-test.ps1 — "taze ajan hizalanma" testi: hafızasız bir ajan yalnız proje dosyalarından |
| `align-project` | align-project.ps1 — Mevcut / eski bir projeyi kayipsiz olarak agentic harness standardina hizalar. |
| `ask` | ask.ps1 — Şemadan soru sorar, cevapları .answers/<id>.json dosyasına yazar. |
| `checkpoint` | checkpoint.ps1 — Kapıları koşar, sonra commit atar. "Bitti" ile "kaydedildi" arasındaki boşluğu kapatır. |
| `doc-check` | doc-check.ps1 — Dokuman gerceklik ve kod-dokuman senkron (drift) denetimi. |
| `docs-site` | docs-site.ps1 — Standart MkDocs dokumantasyon iskeleti, build ve canli onizleme. |
| `extend-skill` | extend-skill.ps1 — Var olan bir skillden projeye özel türev üretir. |
| `fill` | fill.ps1 — Cevapları şablondaki anchor'lara basar, anchor'lı markdown üretir. |
| `flow-converge` | flow-converge.ps1 — flow-test'i tekrar koşar; hat ardışık yeşil turlarla olgunlaşmalı. |
| `flow-test` | flow-test.ps1 — uçtan uca akış testi: MCP ile proje doğuşu, şablon/skill/ekip üretimi ve kapılar (R14, R24, R23). |
| `index` | index.ps1 — Deponun makine üretimli dizini: ne nerede + tekrar raporu. |
| `init-project` | init-project.ps1 — Evrensel iskeleti o projeye özel doldurur (lite veya full profil). |
| `install-global-bootstrap` | install-global-bootstrap.ps1 — project-bootstrap skill'ini bu PC'deki tum ajan dizinlerine kurar. |
| `link-skills` | link-skills.ps1 — Zed/Cursor/Antigravity gibi `.agents/skills` okuyan platformlar için köprü kurar. |
| `memory-sink` | memory-sink.ps1 — Tur notunu belleğe yazar: her zaman yerel JSONL, mem0 yapılandırıldıysa oraya da. |
| `new-kit` | new-kit.ps1 — Bu kittten yeni bir fabrika kopyası üretir (kits/<slug>/). |
| `new-project` | new-project.ps1 — Kitten yeni bir full proje türetir (kit dosyalarını kopyalar, dokümanları varsayılanlarla doldurur). |
| `new-skill` | new-skill.ps1 — Şablon + sorularla yeni skill üretir (skills/<slug>/SKILL.md). |
| `new-skills` | new-skills.ps1 — Bir "paket brifi"nden birden çok skill üretir (ör. rust paketi). |
| `new-team` | new-team.ps1 — Şablon + sorularla yeni ekip üretir (teams/<slug>/TEAM.md + members/). |
| `new-template` | new-template.ps1 — Briften şablon + şema üretir (designer katmanı). |
| `production-converge` | production-converge.ps1 — "Sil → üret → doğrula" hattını tekrarlar ve çıktının aynı olduğunu kanıtlar. |
| `project-workflow` | project-workflow.ps1 - Inspect project roles and verify delivery evidence. |
| `project-workflow-test` | project-workflow-test.ps1 — projelere giden PowerShell giriş noktalarının duman testi. |
| `rebuild-project` | rebuild-project.ps1 — Bir projeyi kendi recipe/ tarifinden sıfırdan yeniden üretir. |
| `session` | session.ps1 — Paralel ve sıralı AI ajan oturum takibi, kapsam kilidi ve devir kaydı. |
| `session-retro` | session-retro.ps1 — Yerel oturum izleri ve doğrulama çıktılarından tekrarlayan tuzakları/iyileştirmeleri çıkarır. |
| `sync-context` | sync-context.ps1 - oturum acilis (Open) ve kapanis (Close) kontrolu. |
| `sync-kit` | sync-kit.ps1 — Kiti kopyalara taşır: künyeli proje kit.mjs upgrade/adopt (ADR 0016), kit kopyası klasör kopyası. |
| `team` | team.ps1 — Ekip kapılarını sıraya bağlar: bir sonraki adım, önceki geçmeden "geçti" sayılmaz. |
| `verify` | verify.ps1 — .agents/rules/audit.rules dosyasındaki kuralları uygular. |
| `workflow` | workflow.ps1 - PowerShell entry point for the persistent workflow runner. |

## 6. Dokümanlar

| Yol | Başlık |
|---|---|
| `docs/adr/0001-kit-ve-projects-birlikte.md` | ADR 0001 — Kit kökü ve projeler aynı klasörde, tek araç bağımsız sözleşme |
| `docs/adr/0002-fabrika-skill-team-proje.md` | ADR 0002 — Klasör bir fabrika: şablon + sorular ile skill, ekip ve proje üretimi |
| `docs/adr/0003-designer-katmani.md` | ADR 0003 — Şablonları üreten initiator/designer katmanı |
| `docs/adr/0004-kalici-init-ve-kit-uretimi.md` | ADR 0004 — Kalıcı init kaydı ve kit üreten kit |
| `docs/adr/0005-skill-kompozisyonu.md` | ADR 0005 — Skill kompozisyonu: paket → türetme → ekip |
| `docs/adr/0006-sync-kit.md` | ADR 0006 — Kit tazelemesinin tek komuta indirilmesi |
| `docs/adr/0007-denetim-sikilastirma.md` | ADR 0007 — Zorunlu blok ve kopya farkı denetiminin sıkılaştırılması |
| `docs/adr/0008-coklu-spec.md` | ADR 0008 — Çoklu spec çıktısı: dilim başına klasör, PRD yolu şemadan |
| `docs/adr/0009-skill-hiyerarsisi.md` | ADR 0009 — Skill hiyerarşisi: kapsam, kompozisyon, türetme, delegasyon |
| `docs/adr/0010-ekip-tasarimi.md` | ADR 0010 — Kit geliştirme ekibi: dallanma, devir sözleşmesi ve ölçülebilir kapılar |
| `docs/adr/0011-skill-turu.md` | ADR 0011 — Skill türü: kit bileşeni ve üretilen kapasite |
| `docs/adr/0012-delegasyon-agaci.md` | ADR 0012 — Delegasyon ağacı: sınırı ekip sözleşmesi çizer, ağacı çalışma zamanı kurar |
| `docs/adr/0013-mcp-adaptoru.md` | ADR 0013 — Kit yönetimi MCP adaptörü: scriptler tek kaynak, MCP gözlem yüzeyi |
| `docs/adr/0014-mcp-yazma.md` | ADR 0014 — MCP yazma araçları: onay, doğrulama ve kütük kapısı |
| `docs/adr/0015-tek-bagimlilik-node.md` | ADR 0015 — Tek bağımlılık: Node çekirdeği |
| `docs/adr/0016-kit-yuku-ve-yukseltme.md` | ADR 0016 — Kit yükü, proje içi ad alanı ve kilit dosyalı yükseltme |
| `docs/adr/0017-dal-stratejisi.md` | ADR 0017 — Proje dal stratejisi seçimi |
| `docs/adr/0018-ajan-arac-tanimlari.md` | ADR 0018 — Ajan araçlarının tanımları kit tarafından kurulur |
| `docs/adr/0019-agents-skill-dizini.md` | ADR 0019 — AGENTS.md kısa kural ve skill dizini, ayrıntı skill'lerde |
| `docs/handoff.md` | Handoff — agent-env-setup |
| `docs/handoffs/2026-12-05-v0-34-0.md` | Milestone Handoff — v0.34.0 |
| `docs/index.md` | agent-env-setup — Dokümantasyon |
| `docs/nasil-guncellenir.md` | Dokümantasyon Güncelleme Rehberi |
| `docs/project-workflow.md` | Proje ekibi ve kabul kanıtı |
| `research/2026-11-16-ekip-tasarimi.md` | Ekip Tasarımı — Çok Ajanlı Organizasyon Desenleri |
| `research/2026-11-16-forge-alternatifleri.md` | Forge Alternatifleri — Şablon ve Ajan Kiti Taraması |
| `research/2026-11-16-github.md` | GitHub Taraması — `agent-env-setup` kitine benzer hazır repo/şablon var mı? |
| `research/2026-11-16-local-skill-envanteri.md` | Yerel Skill Envanteri — 2026-11-16 |
| `research/2026-11-16-platform-dortlu.md` | Platform Dörtlüsü — Oturum Açılışı, Talimat Dosyası, Skill Dizini |
| `research/2026-11-16-platform-editorler.md` | Araştırma — Editör/IDE ajanlarında oturum başlatma, talimat ve skill yüzeyi |
| `research/2026-11-16-uretim-motorlari.md` | Üretim motorları taraması — 2026-11-16 |

## 7. Tekrar raporu

- Tekrar yok: skill adları, açıklamalar ve dosya içerikleri benzersiz.

## 8. Bileşen denetimi

| Bileşen | Yol | Durum |
|---|---|---|
| Sözleşme | `AGENTS.md` | var |
| Durum | `CONTEXT.md` | var |
| Devir notu | `docs/handoff.md` | var |
| Değişiklik kaydı | `CHANGELOG.md` | var |
| Denetim kuralları | `.agents/rules/audit.rules` | var |
| Terminoloji | `.agents/rules/terminology.md` | var |
| Şablonlar | `templates` | var |
| Şemalar | `.agents/schemas` | var |
| Komutlar | `scripts` | var |
| Skill'ler | `skills` | var |
| Ekipler | `teams` | var |
| Personalar | `.agents/personas` | var |
| İş akışı | `.agents/workflows/lifecycle.md` | var |
| Designer | `designer/DESIGNER.md` | var |
| Dizin | `INDEX.md` | var |
| CI | `.github/workflows/verify.yml` | var |
| MCP sunucusu | `mcp/kit-server.mjs` | var |
| Hook (Claude Code) | `.claude/settings.json` | var |
| Steering (Kiro) | `.kiro/steering` | yok — gerekmez |
| Rules (Cursor) | `.cursor/rules` | yok — gerekmez |
| Instructions (Copilot) | `.github/copilot-instructions.md` | yok — gerekmez |
| Context (Gemini) | `GEMINI.md` | yok — gerekmez |

## 9. Sayılar

- Şablon: 15 · Şema: 14 · Skill: 26 · Ekip: 3 · Script: 32 · Doküman: 31
