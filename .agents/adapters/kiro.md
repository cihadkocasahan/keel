# Adaptör: Kiro

> Kaynak: Keel deposu research/2026-11-16-platform-editorler.md (kiro.dev/docs/steering, kiro.dev/docs/skills). İçerik kopyalanmaz (ADR 0001).

## 1. Runtime Kimliği ve Otomatik Yükleme

- **Çalışma ortamı:** Kiro (AWS). Kullanıcı dizini `~/.kiro/`.
- **Kök yönlendirme dosyası:** `AGENTS.md` **otomatik ve her zaman** eklenir (alt dizinlerdeki de keşfedilir; `inclusion` modları `AGENTS.md` için geçerli değil). Kiro `.kiro/steering/` kullanıyorsa steering dosyası içeriği kopyalamaz, yalnız `AGENTS.md`'yi işaret eder.
- **Yetenek keşfi:** `.kiro/skills/` ve `~/.kiro/skills/`. `.agents/skills` bu araştırmada Kiro için **kayıtlı değil**; köprüyü kurulum ve `upgrade` kendisi kurar (ADR 0018), elle: `node scripts/link-skills.mjs --targets kiro`.
- **Otomatik Hook / Steering:** Steering (`.kiro/steering/*.md`, `inclusion: always/fileMatch/manual/auto`) ve agent hook'ları var.
- **Sohbet kaydı:** `hatırlatmalı` — `Agent Stop` hook'u var (`.kiro/hooks/<ad>.json`) ama belgede ham kaydın yolu yok; döküm alınamaz. Kararları özete ajan yazar, `close` boş özeti geçirmez. Kaynak: kiro.dev/docs/hooks/types (2026-12-23).

## 2. Bu Runtime'a Özel İhtiyaçlar ve Kısıtlar

- **Etkileşimli soru yasağı:** Kiro oturumu, ajanın cevaplayamadığı `Read-Host` soruları yüzünden kilitlendi (21 soruluk init; 19 başarısız araç çağrısı, sayfalarca tekrar). Ajanlar `node scripts/keel.mjs init` ve `node scripts/keel.mjs ask`'i **her zaman** `--non-interactive` ile, `init`'i ayrıca açık `--path` ile çağırır; `--profile` verilmezse varsayılan `lite`'tır.
- `node scripts/keel.mjs init` yalnız Keel kökünden çalışır; proje içinden çağrılırsa exit 2 verir.
- Oturumda `read`/`glob` araçları "not available" dönebilir (oturum ayarı/sürüm); bu durumda kabuk komutlarıyla dosya oku, ve sonucu raporla.

## 3. Subagent / Swarm / Loop Eşlemesi (`.agents/workflows/orchestration.md`)

- **Alt ajan ve paralel yürütme:** Proje düzeyi tanım `.kiro/agents/<ad>.md` ya da `.json` (frontmatter: `name`, `description`, `tools`, `permissions`, `resources`, `prompt`, `model`). `keel.mjs agent new "<ad>" --runtime kiro [--role <rol>]` üretir. Araç yoksa seri ilerle ve raporda yaz.
- **Bağımsız inceleme:** Ayrı oturum/ajan; `implementer != reviewer`.
- **Doğrulama Döngüsü (Loop):** `uygula → test/verify → düzelt`; aynı komut iki kez birebir tekrarlanıyorsa dur ve tek soru sor (tekrar kilidi).
- **Kısıt / Sınır:** derinlik en fazla 3 (ana ajan → takım lideri/usta → çırak; çırak açmaz, ADR 0057).

## 4. Bilinen Ortam Tuzakları

- Takılan oturumda terminal `Exit Code: -1` verdi (kabuğun zaman aşımı mı betiğin çıkışı mı, arşivde ayrım yok); yeniden denemek yerine nedenini (soru bekleyen betik) ara.
- Komutlar Node'dadır (`node scripts/keel.mjs …`); PowerShell gerekmez.

## 5. Diğer Agent'lara Notlar

- Kiro ayrı bir `.kiro/skills` köprüsü ister; diğer platformların köprüsü onun yerine geçmez.
