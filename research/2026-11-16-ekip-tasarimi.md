# Ekip Tasarımı — Çok Ajanlı Organizasyon Desenleri

**Soru:** Keel'in kendisini geliştirecek bir ekip kurulurken dallanma, çoklu iş bölümü, alt ajan delegasyonu ve kalite kapıları hangi desenle kurulmalı; yedi kaynağın önerdiği mekanizmalardan hangisi `agent-env-setup` kitine uyarlanabilir?
**Kapsam:** 7 kaynak / 8 belge — Anthropic orchestrator-worker, OpenAI ajan rehberi, LangChain–LangGraph çok ajanlı desenleri, CrewAI crew/flow, AutoGen konuşma desenleri, Team Topologies, BMAD-METHOD, github/spec-Keel. Yerel referans: Keel'in bugünkü `teams/`, `templates/team.md`, `.agents/rules/audit.rules`.
**Yöntem:** Her kaynak birinci elden okundu (URL'ler §8). Yerel kanıt `dosya:satır` ile verildi. Kaynakla çelişen yerel durum ayrıca yazıldı. Doğrulanamayanlar §7'de.
**Erişim tarihi:** 2026-11-16.
**Kanıt düzeyi:** Birincil (resmî doküman) + yerel kod. Anthropic'teki yüzdelik ve token sayıları şirket içi değerlendirmedir, bağımsız tekrarı yoktur.

---

## 1. Referans: Keel'in bugünkü durumu (yerel kanıt)

| Katman | Yer | Bugünkü davranış |
|---|---|---|
| Skill ≠ ajan | [ADR 0009](../docs/)adr/0009-skill-hiyerarsisi.md) | Dört eksen ayrı: kapsam · kompozisyon · türetme · delegasyon. "Alt skill" yok; ajan skill yükler. |
| Ekip sözleşmesi | [teams/ozellik-teslimi/TEAM.md](../teams/)ozellik-teslimi/TEAM.md) | 5 blok: misyon, üyeler, devir, kapılar, eskalasyon. |
| Devir kuralı | `TEAM.md:36` | "AC'si olmayan spec devredilmez" — kabul koşulu yazılı. |
| Kapılar | `TEAM.md:43-46` | 4 kapı; 3'ü komut içeriyor (`grep -c 'AC-'`, test komutu, `verify` → 0 FAIL), 4.'sü metin ("CHANGELOG → Unreleased güncel"). |
| Denetim motoru | [.agents/rules/audit.rules](../.agents/)rules/audit.rules) | TSV: `id · severity · kind · arg1 · arg2 · mesaj`; 7 kind; severity `FAIL\|WARN`. Tek makine kaynağı. |
| Çıkış kodu | [scripts/verify.ps1](../scripts/)verify.ps1):353-356 | `failCount > 0` → `exit 1`; `-Strict` ve WARN → `exit 1`; yoksa `exit 0`. Kapı olarak kullanılabilir. |
| Üye sayısı | `teams/` | `ozellik-teslimi` 2 üye, `rust-backend` 4 üye. Üye başına tek skill. |

**Keel'in üç boşluğu (bu araştırmanın hedefi):**

1. **Paralel dallanma kuralı yok.** `TEAM.md` sıralı iki üye tanımlıyor; iki işin aynı anda yürüyüp yürümeyeceğine dair ölçüt metinde yok. `sync-keel` kopyala-ez çalıştığı için (`research/2026-11-16-uretim-motorlari.md` §4.1) iki dalın aynı dosyaya yazması sessiz kayıp üretir.
2. **Kapı tanımı metinde yaşıyor.** `audit.rules` makine dosyası; `TEAM.md` §5 ise serbest metin. İkisi arasında bağ yok, yani 4. kapı denetlenemez.
3. **Efor bütçesi yok.** Bir dilimin kaç üye, kaç tur, kaç dosya ile bitmesi gerektiği yazılı değil.

---

## 2. Karşılaştırma tablosu

| Desen | Dallanma nasıl | Devir / handoff | Kapı / doğrulama | Tipik hata |
|---|---|---|---|---|
| **Anthropic — orchestrator-worker** ([kaynak](https://www.anthropic.com/engineering/multi-agent-research-system)) | Lider ajan planı hafızaya yazar, 3–5 alt ajanı **paralel** açar; alt ajanlar 3+ aracı paralel çağırır. Karmaşık soruda 10+ alt ajan. | Alt ajana **hedef + çıktı biçimi + araç/kaynak + görev sınırı** verilir; sonuç **dosyaya** yazılır, lidere yalnız hafif referans döner. | Değerlendirme **son durum** üzerinden; karmaşık işte ara kontrol noktaları. LLM yargıç 5 kriter (olgu, atıf, bütünlük, kaynak kalitesi, araç verimliliği) + 0–1 + geçti/kaldı. | Basit soruya 50 alt ajan açmak; iki alt ajanın aynı işi yapması (2021 çip krizi vs 2025 tedarik zinciri); **senkron** yürütme → lider alt ajanı yönlendiremiyor. |
| **OpenAI — manager / decentralized** ([kaynak](https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf)) | Manager: merkezî ajan uzmanları **araç olarak** çağırır, kontrol onda kalır. Decentralized: eşler birbirine devreder. | Handoff "**tek yönlü** transfer"; SDK'da bir araç türü; çağrılınca yeni ajan başlar ve **son konuşma durumu** taşınır. | Guardrail katmanları; **araç risk derecesi** (düşük/orta/yüksek: salt-okunur mu, geri alınabilir mi, izin, mali etki) → duraklat veya insana devret. | Tek ajanı büyütmeden çok ajana geçmek. Araç sayısı değil **benzerlik** sorun: 15 ayrık araç çalışır, 10 örtüşen araç çalışmaz. |
| **LangChain/LangGraph — subagents · handoffs · skills · router** ([kaynak](https://docs.langchain.com/oss/python/langchain/multi-agent)) | Subagents: paralellik 5/5, dağıtık geliştirme 5/5, **kullanıcıyla doğrudan etkileşim 1/5**. Handoffs: paralellik **yok**, çok adım 5/5, kullanıcı 5/5. Skills: tek ajan kontrolde, bağlam isteğe göre yüklenir. Router: sınıflandır → uzmanlara dağıt. | Handoff = araç çağrısı; davranışı **durum değişkeni** değiştirir. Alt ajanlar tasarım gereği **durumsuz**; ana ajan bağlamı tutar. | Ayrı kapı kavramı yok; doğrulama kullanıcıya/üst katmana bırakılmış. Maliyet tablosu tek ölçüt. | Handoff ile paralellik beklemek ("executes sequentially—can't research all three languages in parallel"). Çok alanlı işte handoff 7+ çağrı / 14K+ token; subagents 5 çağrı / 9K. |
| **CrewAI — crew vs flow** ([crew](https://docs.crewai.com/en/concepts/crews) · [flow](https://docs.crewai.com/en/concepts/flows)) | Crew: `sequential` (varsayılan) veya `hierarchical` (manager zorunlu). Flow: `@start()` ile **birden çok giriş paralel** ateşlenir; `@listen()` bir metodun çıktısına bağlanır. | Crew'de görev→ajan ataması; Flow'da **paylaşılan durum** (yapılı Pydantic veya sözlük) + UUID; `@persist` ile SQLite'a kayıt, `restore_from_state_id` ile çatallanma. | Hierarchical süreçte manager "görevleri devreder ve **ilerlemeden önce sonuçları doğrular**". CrewOutput yapılı çıktı (pydantic/json) verir. | Crew'de durum paylaşımı zayıf; Flow'da `or_`/`and_` ile kurulan dallanma okunaksızlaşır. Paralel `@start`'lar aynı durum anahtarına yazarsa yarış. |
| **AutoGen — konu (topic) / takım ön ayarları** ([concurrent](https://microsoft.github.io/autogen/stable/user-guide/core-user-guide/design-patterns/concurrent-agents.html) · [teams](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/tutorial/teams.html)) | Core: yayın-abone. Tek mesaj **tüm abonelere aynı anda** gider (paralel); `type_subscription` ile mesaj tipi ilgili ajana yönlenir. AgentChat: `RoundRobin`, `Selector` (LLM sıradaki konuşmacıyı seçer), `Swarm` (`HandoffMessage`), `MagenticOne`. | Mesaj tabanlı; `AgentId` ile doğrudan mesaj, gönderen yanıt bekleyebilir. Delegator iki işçiye `asyncio.gather` ile dağıtıp sonucu birleştirir. | **Sonlandırma koşulu**: `TextMentionTermination("APPROVE")`, `ExternalTermination`; `stop_reason` kaydedilir. Yansıma deseni: birincil + eleştirmen. | Grup sohbeti **ortak bağlam** kullanır → turlar sıralı, paralellik yok. "APPROVE" metni kapı yerine geçer: eleştirmen yazarsa geçer, yani taklit edilebilir. |
| **Team Topologies** ([kaynak](https://teamtopologies.com/key-concepts)) | Ekip **tipi** dallanmayı belirler: stream-aligned (değer akışı), platform (iç ürün), enabling (geçici yetkinlik), complicated-subsystem (uzmanlık). | Stream-aligned "**hiçbir amaçla başka ekibe devir yapmaz**" — dilimi uçtan uca sahiplenir. Üç etkileşim modu: collaboration (yüksek bant, yüksek maliyet), X-as-a-Service (düşük maliyet, net sınır), facilitation (geçici). | Kapı kavramı yok; ölçüt **akış hızı** ve **bilişsel yük**. Thinnest Viable Platform: yeter kadar platform. | Yalnız ekip tiplerini alıp modları almamak ("if you only use one part … unlikely to achieve much"). Devirleri azaltmadan ekip sayısını artırmak ("Fix the handoffs, not just the teams"). |
| **BMAD-METHOD** ([README](https://github.com/bmad-code-org/BMAD-METHOD) · [skills/agents](https://docs.bmad-method.org/reference/skills-and-agents)) | 6 persona (Analyst, PM, PO, Architect, Dev, UX) + iş akışı skill'leri. Skill üçünden birini yapar: **persona yükler**, çok adımlı **iş akışı** çalıştırır, tek **görev** çalıştırır. Menü kodları persona içinde kapsanır (`CR` analistte rekabet analizi, geliştiricide kod incelemesi). | Agent skill'i persona + workflow'u ayırır; `bmad-research` çıktısı "`bmad-build` tarafından **kanıt olarak** okunur". Teslim döngüsü: Clarify → Plan → Build and verify → Learn and adjust. | `bmad-code-review`: bağımsız inceleyiciler + **lens** (adversarial, edge case, verification gap, structure, prose), bulgular JSON/markdown, "**sıfır bulgu geçerli sonuçtur, asla dolgun görünmek için şişirmez**". `bmad-retrospective`: epiği **kanıtına karşı** değerlendirip kabul kararı verir. | Süreç "right-sized" olmazsa küçük işe ağır ritüel; persona sayısı arttıkça bağlam taşıma yükü artar. |
| **github/spec-Keel** ([kaynak](https://github.com/github/spec-Keel)) | Anayasa bir kez, sonra her özellik için specify → plan → tasks → implement → converge. Skill'ler **tek tek**, her sonuç gözden geçirilerek çalıştırılır. | `decision.md`'deki **handoff özeti** `/speckit-specify`'a girdi olur. Hata düzeltme ve fikir değerlendirme ayrı giriş noktaları (zorunlu faz değil). | **Enum kararlar**: `Converged` olana kadar implement+converge tekrarı; hata düzeltmede `verified\|partial\|failed` ("yalnız `verified` başarıyı doğrular"); fikir değerlendirmede `go\|needs-clarification\|kill`. | Sürecin tamamını devralmak; kendi sürecini katmanlamak yerine çatallamak. Katalog kayıtları "denetim veya onay değildir". |

---

## 3. Ortak zemin: altı kaynağın birleştiği yerler

Bunlar tek tek alıntı değil, **bağımsız kaynakların aynı yöne bakması**; bu yüzden en yüksek güvenilirlikli bulgular.

### 3.1 Önce tek ajan büyütülür, sonra bölünür
- OpenAI: "Our general recommendation is to **maximize a single agent's capabilities first**."
- LangChain: "not every complex task requires this approach—**a single agent with the right tools and prompt can often achieve similar results**."
- AutoGen: "**start with a single agent for simpler tasks**, and transition to a multi-agent team when a single agent proves inadequate."
- BMAD: "**Right-sized process** — go directly to implementation for clear changes or add deeper planning for larger initiatives."
- Anthropic: iş bölümü sabit değil, **sorunun karmaşıklığına göre ölçeklenir**.

**Çıkarım:** "Her skill'e bir ajan" varsayılan değil, istisna olmalı.

### 3.2 Paralellik bağlam ayrılabildiği yerde kâr eder
- Anthropic: alt ajanlar **kendi bağlam pencerelerinde** çalışır; çok ajanlı sistem sohbetin ~15 katı, tek ajan ~4 katı token yakar; "**most coding tasks involve fewer truly parallelizable tasks than research**".
- LangChain: çok alanlı işte subagents ~9K token, skills ~15K ("**67% fewer tokens** overall due to context isolation"); handoffs paralel çalışamaz.
- AutoGen: grup sohbeti ortak bağlam → turlar sıralı.
- CrewAI: paralellik yalnız `@start()` ile **açıkça** ilan edilir.

**Çıkarım:** paralellik "daha hızlı" değil, "bağlamı ayırma" kararı. Ayrılamıyorsa sıralı kalır.

### 3.3 Devir, sohbet dökümü değil dosya referansıdır
- Anthropic (ek): "Subagent output to a filesystem to minimize the 'game of telephone' … **pass lightweight references back to the coordinator**."
- OpenAI: handoff "transferring the **latest conversation state**" — durum taşınmazsa devir eksik.
- spec-Keel: `decision.md` → handoff özeti.
- BMAD: araştırma çıktısı sonraki adımda **kanıt** olarak okunur.

**Çıkarım:** devir mesajı bir *yol* taşır, içeriği taşımaz.

### 3.4 Ajan çatılarının kapıları zayıf, süreç çatılarının kapıları güçlü
Bu, tablonun en keskin ayrımı ve Keel için en kullanışlı bulgu.

| Çatı türü | Kapı örneği | Ölçülebilir mi |
|---|---|---|
| Ajan çatısı (AutoGen) | `TextMentionTermination("APPROVE")` | Biçimsel olarak evet, **anlamca hayır**: eleştirmen "APPROVE" yazarsa geçer |
| Ajan çatısı (LangGraph) | yok; handoff bir araç çağrısı | — |
| Ajan çatısı (CrewAI) | manager "sonuçları doğrular" | LLM yargısı; çıktı şeması yok |
| Ajan çatısı (OpenAI SDK) | çıkış koşulları: son çıktı aracı, araçsız yanıt, hata, **maksimum tur** | Tur sayısı ilerlemeyi ölçmez |
| Süreç çatısı (spec-Keel) | `Converged` · `verified\|partial\|failed` · `go\|needs-clarification\|kill` | **Evet**: sabit sözlük, tek anlam |
| Süreç çatısı (BMAD) | lens'li inceleme + "sıfır bulgu geçerli"; retrospective "kanıta karşı" | **Evet**: bulgu biçimi + kanıt |

**Çıkarım:** Keel bir *süreç* çatısıdır; kapı biçimini LangGraph'tan değil spec-Keel/BMAD'den almalı. Ajan çatılarından alınacak olan kapı değil, **yürütme** mekanizması.

### 3.5 Paylaşılan durumun tek yazarı olur
- LangChain: "All routing passes through the main agent."
- AutoGen: sonuçlar tek bir `ClosureAgent` konusunda toplanır.
- CrewAI Flow: durum tek `state` nesnesi + UUID.
- Team Topologies: "**Fix the handoffs, not just the teams**."

**Çıkarım:** `CONTEXT.md`, `INDEX.md`, `CHANGELOG.md`, `agent.config.json`, `.agents/VERSION` tek yazarlı olmalı; dallar bunlara doğrudan yazmaz.

### 3.6 Ekip tipi ve etkileşim modu beyan edilmezse desen yarım kalır
Team Topologies: "There is no single part of the approach, which is more important than the others. **If you only use one part, e.g. team types, you are unlikely to achieve much.**" Tipler tek başına süs; mod (collaboration / X-as-a-Service / facilitation) devrin maliyetini belirler.

---

## 4. Özel sorular

### (a) Bir ajana birden fazla skill mi, her skill'e ayrı ajan mı?

**Cevap: varsayılan "bir ajana çok skill"; ayrı ajan üç tetikten biriyle.**

Kanıt üç ayrı yerden aynı yöne bakıyor:

1. **Platform katmanı bunu zaten ayırıyor.** BMAD'de bir skill üç işten birini yapar: persona yükler, iş akışı çalıştırır, görev çalıştırır. Persona `bmad-agent-dev`, iş akışı `bmad-build` — ayrı ID'ler. Persona yüklendikten sonra menü kodu ile **aynı persona içinde** farklı iş akışları çalışır: "The agent starts the matching workflow **while staying in character**." Yani "bir ajan = bir skill" BMAD'in modeli değil.
2. **Skill deseni tam bu soru için var.** LangChain "Skills" deseni: "Specialized prompts and knowledge loaded on-demand. **A single agent stays in control** while loading context from skills as needed." Ölçüt tablosunda skills: dağıtık geliştirme 5/5, çok adım 5/5, kullanıcıyla doğrudan etkileşim 5/5 — yalnız paralellik 3/5.
3. **Ayrı ajanın gerekçesi skill sayısı değil.** OpenAI: sorun araç **sayısı** değil **örtüşmesi** ("more than 15 well-defined, distinct tools" çalışabilir, "fewer than 10 overlapping tools" çalışmaz). Anthropic: alt ajanın gerekçesi **bağlam ayrımı**, iş bölümü değil.

**Üç tetik (ayrı ajan haklı):**
- Bağlam sığmıyor veya kirleniyor (Anthropic: ayrı bağlam penceresi).
- Farklı izin/araç sınırı var (OpenAI araç risk derecesi: salt-okunur vs yazma).
- Farklı çıktı artefaktı **ve** farklı kapı var (spec-Keel: her adım ayrı artefakt + ayrı karar).

**Tipik hata:** skill sayısına göre ajan çoğaltmak → her sınırda devir vergisi (LangChain: subagents tek istekte 4 çağrı, diğerleri 3; çok alanlı işte handoff 7+ çağrıya şişer). Tersi hata: 10+ örtüşen skill'i tek ajana yığmak → yanlış araç seçimi.

**Keel karşılığı:** `TEAM.md` §3 "Skill yolu" tek değer taşıyor; üye = persona + N skill olacak şekilde genişletilmeli. Üyelik **çıktı dosyasına** göre tanımlanır.

### (b) Paralel dallanma nerede güvenli, nerede çakışır?

| Güvenli | Çakışır | Kanıt |
|---|---|---|
| Salt-okunur keşif: farklı kaynakları tarama, farklı sorular | Aynı dosyaya yazan iki dal | Anthropic dosya sistemi deseni; `sync-keel` kopyala-ez |
| Yazma alanı ayrık: `research/<konu>.md`, `specs/NNN-*/` | Paylaşılan durum: `CONTEXT.md`, `INDEX.md`, `CHANGELOG.md`, `agent.config.json` | LangChain "all routing through main agent"; AutoGen tek toplayıcı |
| Bağımsız değerlendirme (iki ayrı denetçi, iki lens) | Sıralı bağımlılık: birinin çıktısı diğerinin girdisi | LangChain: handoffs "executes sequentially" |
| Birleştirmeyi tek yazar yapar, dallar yalnız referans üretir | Çalışma anında yönlendirme (bir dal diğerini "steer" edecekse) | Anthropic: senkron yürütmede "the lead agent can't steer subagents" |
| Farklı bağlam gerektiren işler (her dal kendi penceresi) | Ortak konuşma bağlamı (grup sohbeti) | AutoGen: grup sohbeti ortak bağlam → sıralı |

**Kural hâli:** *Paralel oku, seri yaz.* Dal brief'i "dokunulan yollar" listesi taşır; iki listenin kesişimi boş değilse dallar seri çalışır. Paylaşılan dosyaya yazma yetkisi yalnız birleştirme anında, tek kişide.

### (c) Devir için minimum sözleşme ne olmalı?

**Altı alan. Eksik alanla devir kabul edilmez.**

| # | Alan | Neden bu alan | Kaynak |
|---|---|---|---|
| 1 | **Girdi dosyaları** (yol listesi) | Alıcı sohbet dökümü okumaz, dosyayı açar | Anthropic "lightweight references"; spec-Keel `decision.md` |
| 2 | **Çıktı yolu + şablon id** | Çıktı önceden belliyse kapı yazılabilir | spec-Keel adım artefaktları; BMAD workflow çıktısı |
| 3 | **Kabul koşulu** (komut + beklenen çıktı) | "İyi yazılmış" denetlenemez; `grep`/`exit` denetlenir | `TEAM.md:36` "AC'si olmayan spec devredilmez"; `verify.ps1:354` |
| 4 | **Dokunulmayacak yollar** | Paralel dal çakışmasını önceden keser | Anthropic "clear task boundaries"; `sync-keel` istisnaları |
| 5 | **Bütçe** (tur/araç üst sınırı) | Aksi hâlde alt ajan sınırsız genişler | Anthropic efor ölçekleme kuralları; OpenAI "max turns" |
| 6 | **Dönüş biçimi** (tek satır özet + dosya yolu) | Lidere dönen şey kısa olmalı, yoksa bağlam şişer | Anthropic "pass lightweight references back" |

**Biçim:** sohbet mesajı değil **dosya** — `docs/handoff.md` bugün "Sıradaki komut" satırı tutuyor (`TEAM.md:37`); bu satır altı alanın 6.'sıdır, diğer beşi eklenmeli.

**Kabul koşulu kimin işi:** alıcı, kapı komutunu **kendi çalıştırır**. Devir, "dosya geldi" anında değil "kapı geçti" anında tamamlanır. Bu, Anthropic'in "subagent returns findings, lead verifies" akışının dosya karşılığıdır.

### (d) Kapılar nasıl ölçülebilir kalır?

**Üç geçerli biçim — dördüncüsü yok:**

1. **Çıkış kodu.** `verify.ps1` → 0/1 (`scripts/verify.ps1:354-356`). `sync-keel -DryRun` → fark varsa `exit 2` (ADR 0007).
2. **Sayısal eşik.** `grep -c 'AC-' docs/spec.md` > 0 (`TEAM.md:43`); `verify` FAIL sayısı = 0.
3. **Sabit sözlüklü karar (enum).** spec-Keel: `Converged`, `verified|partial|failed`, `go|needs-clarification|kill`. Sözlük sabit olduğu için "kısmen geçti" gibi ara hâller uydurulamaz.

**Ölçülebilirliği bozan dört kalıp** (hepsi kaynaklarda gözlemlendi):

| Kalıp | Neden bozuk | Kaynak |
|---|---|---|
| Metin işareti (`"APPROVE"`) | Üreten ajan da yazabilir | AutoGen `TextMentionTermination` |
| "Denetçi onayladı" | Onayın kendisi ölçülmüyor | OpenAI: "validating outcomes" (mekanizma tarifi yok) |
| Tur sayısı | Tur sayısı ilerlemeyi değil çabayı ölçer | OpenAI "maximum number of turns" çıkış koşulu |
| Kapı tanımının metinde yaşaması | Metin denetlenmez; makine dosyası denetlenir | bizim `TEAM.md` §5 vs `audit.rules` |

**Kural hâli:** kapı üç biçimden birine indirgenemiyorsa kapı değildir, temennidir. İnsan veya LLM yalnız **şiddet yükseltebilir** (WARN→FAIL), düşüremez. Bu, OpenAI'ın guardrail katmanlamasıyla aynı mantık: otomatik kapı geçerse insan yine de durdurabilir, tersi olmaz.

**Son durum, tur anlatısı değil.** Anthropic: "focusing on **end-state evaluation** rather than turn-by-turn analysis … break evaluation into discrete checkpoints where specific state changes should have occurred." Kapanışta "ne yaptım" anlatısı değil, "hangi dosya var, hangi komut yeşil" listesi.

---

## 5. Keel'e uyarlanabilir sekiz kural

Her kural: **ne**, **kanıt**, **nereye oturur**, **nasıl ölçülür**.

### K1 — Ekip üyeliği çıktı artefaktına göre tanımlanır, skill sayısına göre değil
- **Ne:** Üye = persona + N skill. Aynı çıktı dosyasını üreten iki skill ayrı üye olamaz; aynı üyenin iki skill'i olur. Ayrı üye yalnız üç tetikten biriyle (§4a).
- **Kanıt:** BMAD persona/iş akışı ayrımı; LangChain Skills deseni (§4a).
- **Nereye:** [templates/team.md](../templates/)team.md) §3 tablosu "Skill yolu" → "Skill yolları" (virgüllü liste); [scripts/new-team.ps1](../scripts/)new-team.ps1) `-Members` aynı üyeye çoklu skill alsın.
- **Ölçüm:** `TEAM.md` §3'te iki satırın çıktı yolu aynıysa FAIL (yeni denetim kuralı, ör. R23 `team-output-unique`).

### K2 — Paralel oku, seri yaz
- **Ne:** Dal brief'i "dokunulan yollar" taşır. İki dalın yolu kesişiyorsa dallar seri çalışır. `CONTEXT.md`, `INDEX.md`, `CHANGELOG.md`, `agent.config.json`, `.agents/VERSION` paylaşılan sayılır; yalnız birleştirme anında tek yazar.
- **Kanıt:** Anthropic dosya sistemi deseni + senkron darboğaz; LangChain handoff sıralılığı; AutoGen ortak bağlam; §3.2 ve §3.5.
- **Nereye:** `templates/team.md` §4'e "dokunulmayacak yollar" alanı; `docs/handoff.md` başlığına "Dallar" bölümü.
- **Ölçüm:** Birleştirme öncesi `git status --porcelain` + yol kesişimi; kesişim varsa birleştirme reddedilir. `sync-keel -DryRun` exit 0 şartı korunur.

### K3 — Devir sözleşmesi altı alan
- **Ne:** §4c'deki altı alan. Eksik alanla devir kabul edilmez; alıcı kapı komutunu kendi çalıştırır.
- **Kanıt:** Anthropic alt ajan talimatı + dosya referansı; OpenAI "latest conversation state"; spec-Keel handoff özeti; `TEAM.md:36`.
- **Nereye:** `templates/team.md` §4 (bugün 3 madde) → altı alanlık tablo; `docs/handoff.md` şablonu.
- **Ölçüm:** Denetçi altı alanı sayar; eksikse `[FAIL]`. Kabul koşulu komut içermiyorsa `[FAIL]`.

### K4 — Kapı üç biçimden biri olur ve makine dosyasında yaşar
- **Ne:** Çıkış kodu / sayısal eşik / enum karar. `TEAM.md` §5 insan okumasıdır; gerçek kapı `.agents/rules/gate.rules` (TSV: `id · team · command · expect · severity`) olur ve `verify.ps1` yeni `kind=gate` ile çalıştırır.
- **Kanıt:** spec-Keel enum kararları; `audit.rules` deseni; `verify.ps1:354-356`; zayıf kapı karşı örneği AutoGen (§3.4).
- **Nereye:** `.agents/rules/gate.rules` (yeni), `scripts/verify.ps1` yeni kind, `TEAM.md` §5 satırları `komut → beklenen` biçimine.
- **Ölçüm:** Komut içermeyen kapı satırı sayısı = 0. Bugün `TEAM.md:46` (Kapı 4) bu kuralı ihlal ediyor: `Select-String CHANGELOG.md 'Unreleased'` gibi bir komuta bağlanmalı.

### K5 — Denetçi sıfır bulguyla dönebilir; bulgu biçimi sabit
- **Ne:** Bulgu = `[FAIL|WARN|OK]` + `dosya:satır` + tek cümle kanıt + **lens adı**. Lens yazılmayan rapor geçersiz. Sıfır bulgu geçerli sonuçtur; dolgun görünmek için bulgu üretilmez.
- **Kanıt:** BMAD `bmad-code-review` ("Zero findings is a valid outcome; it never pads to look thorough") + 5 lens; Anthropic LLM yargıç 5 kriteri.
- **Nereye:** [teams/ozellik-teslimi/members/uygulama-kontrolu/SKILL.md](../teams/)ozellik-teslimi/members/uygulama-kontrolu/SKILL.md) — biçim zaten var, lens alanı eklenir.
- **Ölçüm:** Rapor satırlarının %100'ü biçime uyar; lens alanı boş satır = 0.

### K6 — Efor bütçesi sınıfla gelir, sessizce büyümez
- **Ne:** Dilim planı bütçe sınıfı taşır. S = 1 üye, ≤3 tur, ≤2 dosya. M = 2 üye, ≤6 tur, ≤5 dosya. L = 3+ üye; tur sınırı yazılı gerekçeyle. Sınıf yükseltmesi tek satır gerekçeyle `CONTEXT.md`'ye yazılır.
- **Kanıt:** Anthropic efor ölçekleme kuralları (1 ajan 3–10 çağrı; 2–4 alt ajan 10–15; 10+ alt ajan) ve "50 subagents for simple queries" hatası; token çarpanları 4×/15×; BMAD "right-sized process"; spec-Keel "smallest change".
- **Nereye:** `templates/plan.md` (varsa) veya `TEAM.md` misyon bloğu; `docs/handoff.md`.
- **Ölçüm:** Planda `bütçe: S|M|L` satırı var mı; tur sayısı sınıfı aştıysa `[WARN]`.

### K7 — Her ekip bir tip ve bir etkileşim modu beyan eder
- **Ne:** `TEAM.md` frontmatter'a `type:` ve `interaction:`. Eşleme: Keel kökü = platform; `ozellik-teslimi` = stream-aligned (dilimi uçtan uca sahiplenir, devretmez); araştırma/şablon tasarımı = enabling (geçici); `fill`/`verify` motoru = complicated-subsystem. Mod: collaboration / x-as-a-service / facilitation.
- **Kanıt:** Team Topologies 4 tip + 3 mod + "if you only use one part … unlikely to achieve much" + stream-aligned için "no hand-offs".
- **Nereye:** [templates/team.md](../templates/)team.md) frontmatter; `scripts/new-team.ps1` iki alanı sorsun.
- **Ölçüm:** Yeni denetim kuralı: `TEAM.md` frontmatter'da `type` ve `interaction` yoksa FAIL. Aynı çıktı yolunda iki stream-aligned ekip varsa FAIL.

### K8 — Kapanış, son durum kanıtıdır
- **Ne:** Kapanış listesi beş maddeden oluşur ve her madde komut/dosya ile doğrulanır: (1) çıktı dosyaları var, (2) `verify` 0 FAIL, (3) `CHANGELOG` satırı, (4) `CONTEXT.md` "Son kararlar", (5) `docs/handoff.md` "Sıradaki komut". Anlatı kanıt sayılmaz.
- **Kanıt:** Anthropic "end-state evaluation" + ayrık kontrol noktaları; BMAD retrospective "against its evidence"; spec-Keel "until convergence reports Converged".
- **Nereye:** [skills/session-close/SKILL.md](../skills/)session-close/SKILL.md) kontrol listesi; `AGENTS.md` §6 DoD ile hizala.
- **Ölçüm:** Beş maddenin beşi komut/dosya ile gösterilebilir; gösterilemeyen madde sayısı = 0.

---

## 6. Bizde kalması gerekenler (bilinçli farklar)

1. **Bölüm sözleşmesi artefaktın içinde.** Anchor + `@required` + R14 şablon–şema paritesi. Sekiz kaynağın hiçbirinde "dokümanın içinde makine okunur bölüm sözleşmesi" yok; spec-Keel ve BMAD şablon üretir ama üretilen dokümanın bölümlerini denetlemez. (`research/2026-11-16-uretim-motorlari.md` §3 aynı sonuca bağımsız olarak varmıştı.)
2. **Tek kök kapı.** `verify.ps1` + `sync-keel -DryRun`. spec-Keel ve BMAD kapıları skill'lere dağıtır; bizde tek komut bütün ağacı yargılar. Bu, K4'ün uygulanmasını kolaylaştıran avantaj.
3. **Dil politikası.** Türkçe doküman / İngilizce kod + terminology kartı. Hiçbir kaynakta dil politikası yok.
4. **`TEAM.md` §5 zaten komut içeriyor.** Dört kapının üçü makine tarafından çalıştırılabilir; çoğu kaynaktan ileride. Eksik olan yalnız makine dosyasına bağlanma (K4).
5. **Fabrika kopyası modeli.** `keels/` + `projects/` kopyaları hiçbir kaynakta yok; en yakın akraba copier (`research/2026-11-16-uretim-motorlari.md` §4.1). Bu, ekip tasarımına değil Keel tazelemeye ait bir fark; burada yalnız kayda geçiyor.

---

## 7. Doğrulanamayanlar / açık noktalar

| Konu | Durum | Nasıl kapatılır |
|---|---|---|
| LangGraph verilen URL | **Doğrulandı: taşınmış.** `langchain-ai.github.io/langgraph/concepts/multi_agent/` yalnız "Redirecting..." döndü; `docs.langchain.com/oss/python/langgraph/multi-agent` ve `.../multi_agent` 404. Kanonik sayfa `docs.langchain.com/oss/python/langchain/multi-agent` olarak alındı. | Eski URL'ler için yönlendirme haritası; `docs.langchain.com/llms.txt` |
| AutoGen tasarım desenleri dizini | **Doğrulanamadı.** `.../design-patterns/index.html` ve `.../design-patterns/` üç denemede geçersiz yanıt döndü. Yerine `concurrent-agents.html` ve `agentchat-user-guide/tutorial/teams.html` okundu. Eksik kalan desenler: Mixture of Agents, Core Group Chat, Graph-based workflow. | Tek tek desen sayfaları; `.../design-patterns/mixture-of-agents.html` |
| OpenAI PDF metni | Metin katmanı harf aralıklı geldi; alıntılar **boşluk normalizasyonuyla** verildi. Sayfa numaraları PDF iç işaretlerinden (4, 16, 24, 26, 31). | PDF'in düz metin sürümü veya HTML karşılığı |
| BMAD sürüm belirsizliği | README: stable **v6.12**, V7 preview alpha (ETA 16 Ekim 2026). `docs.bmad-method.org` sayfası hangi sürüme ait olduğunu yazmıyor; skill ID'leri v7 olabilir. | `docs.bmad-method.org` sürüm seçici; v6.12 branch dokümanı |
| spec-Keel sürüm numarası | Doğrulanmadı; rozet dinamik. README 2026-11-16 tarihli hâliyle okundu. | `specify --version`; GitHub releases |
| Team Topologies "Nine Principles" | Sayfa resmî ama bu bölüm kitaptan birebir alıntı değil, site yorumu gibi okunuyor. Tabloda yalnız **4 tip + 3 mod + TVP + bilişsel yük** kullanıldı; bunlar kanonik. | Kitap 2. baskı, bölüm 3 ve 5 |
| Anthropic sayıları | %90,2 iyileşme ve 4×/15× token çarpanı **şirket içi değerlendirme**; bağımsız tekrar yok. | Dış çoğaltma çalışması; kendi ölçümümüz |
| "Her skill'e bir ajan kötüdür" iddiası | Bu bir **çıkarım**, kaynaklarda bu cümle yok. Kaynaklar "önce tek ajanı büyüt" diyor; bizim bağlamda bunun karşılığı "skill başına ajan açma" olarak yorumlandı. | Kendi dilimimizde A/B: 2 üye × N skill vs N üye × 1 skill, aynı çıktı kalitesinde tur sayısı |

---

## 8. Kaynaklar (hepsi 2026-11-16'da erişildi)

- Anthropic, "How we built our multi-agent research system" — https://www.anthropic.com/engineering/multi-agent-research-system
- OpenAI, "A practical guide to building agents" (PDF, 32 s.) — https://cdn.openai.com/business-guides-and-resources/a-practical-guide-to-building-agents.pdf
- LangChain, "Multi-agent" (subagents · handoffs · skills · router + maliyet tabloları) — https://docs.langchain.com/oss/python/langchain/multi-agent
- LangGraph eski kavram sayfası (artık yönlendirme) — https://langchain-ai.github.io/langgraph/concepts/multi_agent/
- CrewAI, "Crews" — https://docs.crewai.com/en/concepts/crews
- CrewAI, "Flows" — https://docs.crewai.com/en/concepts/flows
- AutoGen, "Concurrent Agents" — https://microsoft.github.io/autogen/stable/user-guide/core-user-guide/design-patterns/concurrent-agents.html
- AutoGen, "Teams" — https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/tutorial/teams.html
- Team Topologies, "Key concepts" — https://teamtopologies.com/key-concepts
- BMAD-METHOD, README — https://github.com/bmad-code-org/BMAD-METHOD
- BMAD, "Skills and Agents" — https://docs.bmad-method.org/reference/skills-and-agents
- github/spec-Keel, README — https://github.com/github/spec-Keel
- Yerel: [ADR 0009](../docs/)adr/0009-skill-hiyerarsisi.md) · [TEAM.md](../teams/)ozellik-teslimi/TEAM.md) · [audit.rules](../.agents/)rules/audit.rules) · [verify.ps1](../scripts/)verify.ps1) · [üretim motorları](../research/)2026-11-16-uretim-motorlari.md)

---

## 9. Sıradaki adım (bu dosyadan çıkan iş)

1. **K1 + K3:** `templates/team.md` §3 ve §4'ü yeniden yaz (çoklu skill, altı alanlı devir), `scripts/new-team.ps1` sorularını güncelle.
2. **K4:** `.agents/rules/gate.rules` + `verify.ps1` `kind=gate`; `TEAM.md:46` kapısını komuta bağla.
3. **K7:** `TEAM.md` frontmatter'ına `type` / `interaction`; denetim kuralı ekle.
4. **Terminoloji:** "kapı", "dal", "bütçe sınıfı", "lens" terimleri `.agents/rules/terminology.md`'ye kart olarak eklenmeli (R5) — bu dosya `research/` dışına yazmadığı için eklenmedi.
5. **Kayıt:** `CONTEXT.md` "Araştırma" satırı + karar niteliğindeki maddeler için `docs/adr/0010-ekip-tasarimi.md`; `INDEX.md` yeniden üretilmeli (makine üretimli).
