<!-- template: spec | schema: spec | üretim: node scripts/keel.mjs fill spec -->
# Spec — Q-086 rol bazli alt ajan stilleri: .agents/roles sozlesmeleri, agent new --role, coklu runtime ajan dosyasi, board ve version komutlari

- **Proje:** keel
- **Tarih:** 2026-12-28
- **Kaynak PRD:** [PRD]()

## 1. Bağlam
<!-- @id:CONTEXT @required:true -->
Kullanici istegi: ise gore hareket tarzi (workflow-runner, spec-writer, plan-author, builder, reviewer), paralel subagent dagitimi, is takibi ve ajanlar arasi haberlesme. Arastirma: dosya tabanli alt ajan mekanizmasi claude-code (.claude/agents), devin (.devin/agents), kiro (.kiro/agents), antigravity (.agents/agents) icin var; codex'te yok (API-only). Mevcut: mail.jsonl, handoff, workflow.mjs inspect/follow, modplan, queue claim/assign, agent new (yalniz claude-code).
<!-- @end -->

## 2. Davranış
<!-- @id:BEHAVIOR @required:true -->
1) .agents/roles/<rol>.md rol sozlesmesi (ne yapar, sinirlar, cikti semasi, kapilar) okunur. 2) keel.mjs agent new "<ad>" --role <rol> rol bolumunu enjekte eder; runtime'a gore dogru dosya bicimi yazilir (claude-code, devin, kiro, antigravity); runtime mekanizmasizsa (codex) yetenek kaydi + rol referansi. 3) keel.mjs board queue+session+workflow+mail ozetini tek ekranda verir. 4) keel version surum bilgisi basar. 5) adaptör §3 dosyalari gercek mekanizmalarla guncellenir.
<!-- @end -->

## 3. Kabul kriterleri
<!-- @id:AC_LIST @required:true -->
AC-01: .agents/roles/ altinda 5 rol dosyasi (workflow-runner, spec-writer, plan-author, builder, reviewer) gecerli semayla durur ve agent new tarafindan okunur.
AC-02: agent new --role spec-writer claude-code icin .claude/agents/<ad>.md icine rol davranis bolumunu enjekte eder; rol yoksa hata verir.
AC-03: agent new --role ayni rol icin devin/kiro/antigravity'de kendi dosya bicimini uretir; codex'te dosya yazmaz, yetenek kaydina rol notu dusulur.
AC-04: keel.mjs board aktif queue isini, aktif oturumlari, workflow adimlarini ve okunmamis mail sayisini tek ciktida listeler; veri yoksa bos durum mesajı verir.
AC-05: keel.mjs version (ve --version) VERSION+package.json surumunu basar, cikis 0.
AC-06: adaptör §3 bolumleri arastirma bulgulariyla guncellenir (codex haric hepsinde dosya mekanizmasi belgelenir).
AC-07: npm test yesil; verify 0 FAIL.
<!-- @end -->

## 4. Etkilenen dosyalar
<!-- @id:FILES @required:false -->
scripts/lib/agent.mjs — rol cozumu + coklu runtime uretimi; scripts/lib/board.mjs (yeni) — birlesik gorunum; scripts/keel.mjs — board/version komut kaydi; .agents/roles/*.md (yeni, 5 dosya); .agents/adapters/{devin,kiro,antigravity,codex,claude-code}.md §3 guncelleme; payload/payload.json + lite/full tasiniyorsa rol dizini; tests/agent-roles.test.mjs (yeni); docs/chats disinda doküman: skills/keel-akis veya orchestration notu
<!-- @end -->

## 5. Test planı
<!-- @id:TEST_PLAN @required:true -->
AC-01/02/03: tests/agent-roles.test.mjs — rol cozumleme/oncelik, rol enjeksiyonu, dort runtime dosya uretimi, codex kayit-only, bilinmeyen rol reddi. AC-04: ayni dosyada board bolumu — fikstur root ile dolu/bos durum. AC-05: keel version / --version ciktisi elle ve commands yoluyla dogrulandi. AC-06: adaptör §3 guncellemeleri bu commit'te. Tum suite: npm test.
<!-- @end -->

## 6. Geri alma
<!-- @id:ROLLBACK @required:false -->
Yeni dosyalar silinir; agent.mjs/keel.mjs degisiklikleri git revert; adaptör metinleri eski haline alinir.
<!-- @end -->

## 7. Bağlar
<!-- @id:REFS @required:false -->
Q-086, T-20261228-05, ADR-0012 (derinlik), ADR-0016 (blok), ADR-0033 (agent new), ADR-0053 (thin), orchestration.md
<!-- @end -->
