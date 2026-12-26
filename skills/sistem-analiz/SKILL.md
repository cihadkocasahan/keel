---
name: sistem-analiz
description: Bilinmeyen bir ajan/sistem mimarisini eksen bazında analiz eder — statik topoloji, dinamik akış, sözleşme, güven sınırı, veri sınıfı, yaşam döngüsü, hata, sürüm. Kaynak-bağımsız normalize ara model üretir. "Sistemi analiz et", "mimariyi çıkar", "bu yapı nasıl çalışıyor" denince kullanılır.
license: Proprietary
metadata:
  version: 1.0.0
  updated: 2026-12-25
---

# Sistem Analiz — Eksen Taksonomisi

Bir ajan/sistem ekosistemini (Hub, Agent, Connector, Plugin, Tool, Skill,
MCP sunucusu, istemci) analiz ederken **tek şemaya bindirme**. Her eksen
ayrı görünüm üretir; tüm görünümler aynı `node-id`/`edge-id` ile geçiş yapar.

Kavram ayrımı (karıştırma):
- **Topoloji** = statik yapı: ne var, kimin altında, hangi katmanda.
- **Akış** = dinamik hareket: talep nasıl doğar, nereye gider, nasıl döner.
- **Sözleşme** = her kenarın protokol + şema kontratı.
- **Güven** = hangi geçişte kimlik/yetki/veri-maskesi kontrolü var.
- **Yaşam döngüsü** = kurulu ≠ bağlı ≠ yetkili ≠ sağlıklı.

## Eksenler (E0–E8)

| Eksen | Soru | Alt kırılım |
|---|---|---|
| E0 Bağlam/zoom | Hangi seviyede bakıyoruz? | C4: sistem bağlamı → container → bileşen → kod. Her düğüm hangi zoom'da görünür |
| E1 Topoloji | Ne var, hiyerarşi ne? | node tipleri: agent, model/LLM, provider, tool/function, scheduler/orchestrator, memory, protocol-endpoint (MCP/A2A), client, hub |
| E2 Akış | Talep nasıl hareket eder? | OTel GenAI span tipleri: `invoke_agent`, `invoke_workflow`, `execute_tool`, `retrieval`, `plan`, `client memory`, create_agent |
| E3 Sözleşme | Kenar ne konuşur? | protokol (MCP JSON-RPC, REST, ADB, COM/NetOpenX, ONVIF, UBL), senkron/async, streaming, stateful |
| E4 Güven sınırı | Nerede auth var? | client→hub token, hub→agent pairing, agent→tool izin, connector→servis credential; okuma/yazma/yönetici ayrı |
| E5 Veri sınıfı | Veri nereden, nereye, maskeli mi? | kaynak güveni (trusted/untrusted), PII durumu, persistence (memory'ye yazılan zehir sonraki oturumları etkiler) |
| E6 Yaşam döngüsü | Nasıl doğar/bağlanır/ölür? | kurulum → keşif → eşleşme → yetki → çalışır → degrade → ölür |
| E7 Hata/bozulma | Kenar kırılırsa ne olur? | blast radius, fallback, timeout/retry, cascade riski |
| E8 Sürüm/uyumluluk | Kim kimi destekler? | istemci↔ajan sürüm matrisi, OTel semconv uyumu (varsa external tooling bedava) |

## Prompt-injection alt ekseni (E5'e bağlı)

Güvenlik analizinde üç boyut zorunlu:
- **Delivery surface:** direkt girdi / retrieved content / tool output / tool connection channel / persistent memory
- **Propagation:** single-shot / multi-step kill-chain / cross-session (memory, RAG) / self-replicating
- **Privilege reached:** hangi yetki seviyesine kadar ulaştı

Context-window pooling notu: system prompt, kullanıcı girdisi, tool çıktısı
ve memory aynı token havuzundadır — mimari güven sınırı varsayma.

## Analiz protokolü

1. **Topla** — kaynak adaptörleriyle ara model üret (aşağıda).
2. **Eksen geçişi** — her eksen için ayrı tablo/graf listele; aynı node-id.
3. **Kanıt şartı** — her iddia kaynakla (dosya:satır, config anahtarı,
   araç çıktısı) desteklenir; kanıtsız "muhtemelen" yazma, `[?]` işaretle.
4. **Model↔gerçek diff** — mümkünse canlı health check / `tools/list` /
   port yanıtı ile karşılaştır; "kağıt üstünde var, gerçekte yok" raporla.
5. **Risk kuyruğu** — E4/E5/E7 bulgularını önceliklendir (yazma yetkili
   kenarlar, untrusted→memory yolları, tek-nokta-hata kenarları).
6. **Karar kaydı** — değerlendirme karar üretir ve karar kayda geçer:
   `node scripts/keel.mjs decision add --class ajan --what "sistem-analiz: <hedef> → <sonuç/karar>" --scope analiz/<hedef>`.
   Sonuç "risk yok" da olsa yazılır; kanıtsız karar `[?]` ile işaretlenir.
   Kullanıcıyı ilgilendiren yapısal karar (mimari değişiklik, kaldırma,
   güven sınırı gevşetme) `ajan` sınıfına girmez — kullanıcıya sorulur.

## Ara model (JSONL)

`node scripts/analiz.mjs tara <dizin>` kaynakları tarar:

- `plugin.json` / `gemini-extension.json` → plugin node
- `SKILL.md` frontmatter (`name`, `description`) → skill node
- `package.json` `name` → app node; `dependencies` → kenar adayı
- `.mcp.json` / MCP config → mcp-server node + `mcp` kenarı
- Bilinmeyen dosya → `unknown` node (sessizce atlama)

Çıktı: `nodes.jsonl` + `edges.jsonl` — normalize şema:

```json
{"id":"skill:x","type":"skill","name":"x","source":"path/SKILL.md"}
{"id":"e1","from":"client:a","to":"hub:b","kind":"calls","protocol":"mcp","auth":"token"}
```

LLM yorum katmanı yalnız doğal dil açıklamalarından (README, description)
akış/tetikleyici çıkarımı yapar; **gerçekleri deterministik toplayıcıdan
al, LLM'e kaynağın kendisi yaptırma.**

## Çıktı formatı

Her analiz şu başlıklarla raporlanır: Bağlam (E0) → Topoloji (E1) →
Akış senaryoları (E2, istemci türü başına ayrı) → Sözleşmeler (E3) →
Güven haritası (E4) → Veri sınıfı (E5) → Yaşam döngüsü (E6) →
Hata haritası (E7) → Sürüm matrisi (E8) → Risk kuyruğu → Karar
(`decision add` kaydı; K-NNN kimliği raporda anılır).
