# DESIGNER — şablon tasarlayan Keel

> Bu dosya, kökteki **initiator/designer** katmanının sözleşmesidir. Amacı: doküman şablonlarını elle yazmak yerine **brif → şablon + şema** hattından üretmek.
> Ürünler `templates/` altında durur: kökün alt öğeleri şablonlardır.

## 1. Ne üretir

Tek bir komut iki dosya yazar:

```
designer/briefs/<id>.json  ──node scripts/keel.mjs new-template──▶  templates/<id>.md
                                                 .agents/schemas/<id>.json
```

- `templates/<id>.md` — anchor'lı markdown (başlıklar sabit, gövde boş)
- `.agents/schemas/<id>.json` — aynı bölümlerin soru listesi + çıktı yolu

Böylece şablon ile şema **yapısal olarak ayrışamaz**: `node scripts/keel.mjs verify` → R14 parite kuralı her `@id`/`{{ANS:}}` için şemada soru arar.

## 2. Tasarım kuralları (brif yazarken)

1. **Tek sorumluluk.** Bir şablon tek bir doküman tipi üretir (PRD, ADR, handoff…). İki tip birleşecekse iki şablon.
2. **5–9 bölüm.** Daha azı denetlenemez, daha çoğu doldurulmaz.
3. **Bölüm = soru.** Her `@id` bloğunun şemada tam olarak bir sorusu olur; aynı bilgiyi iki bölümde sorma.
4. **`required` yalnızca doğrulanabiliyorsa `true`.** "İyi yazılmış olsun" doğrulanamaz; "her FR'nin AC'si var" doğrulanır.
5. **Anchor adları `BÜYÜK_HARF`**, kısa ve kararlı. Yeniden adlandırma, üretilmiş dokümanları kırar.
6. **Çıktı yolu `docs/` altında** (ADR hariç: `docs/adr/NNNN-*.md`). Proje köküne doküman üretme.
7. **Şablon tek başına okunabilir.** Ajan dosyayı açtığında komutu bilmese de ne isteyeceğini anlamalı: başlık + tek cümle ipucu.

## 3. Brif formatı

```json
{
  "id": "research",
  "title": "Araştırma Notu",
  "output": "docs/research.md",
  "purpose": "Bir soruyu kaynaklı biçimde yanıtlayıp karar önerisi çıkarmak.",
  "docTitle": "# Araştırma — {{ANS:TOPIC}}",
  "meta": [
    { "id": "TOPIC", "prompt": "Araştırma konusu", "type": "text", "required": true }
  ],
  "sections": [
    { "id": "QUESTION", "heading": "Araştırma sorusu", "required": true,
      "type": "multiline", "prompt": "Yanıtlanacak tek soru", "hint": "tek cümle, ölçülebilir" }
  ]
}
```

Alanlar: `id` (kebab-case, dosya adı), `title`, `output`, `purpose`, `docTitle`, `meta[]` (satır içi alanlar), `sections[]` (anchor blokları).
`type`: `text` · `multiline` · `date`. `hint`: `(doldurulacak: …)` metni.

## 4. Komut

```bash
node scripts/keel.mjs new-template designer/briefs/research.json
node scripts/keel.mjs new-template designer/briefs/research.json --force # üzerine yaz
```

Üretimden sonra:

```bash
node scripts/keel.mjs ask research
node scripts/keel.mjs fill research
node scripts/keel.mjs verify
```

## 5. Mevcut şablonlar

| Şablon | Şema | Çıktı |
|---|---|---|
| `prd.md` | `prd.json` | `docs/prd.md` |
| `spec.md` | `spec.json` | `docs/spec.md` |
| `arch.md` | `arch.json` | `docs/arch.md` |
| `adr.md` | `adr.json` | `docs/adr/0002-yeni-karar.md` |
| `story.md` | `story.json` | `docs/stories/STORY-001.md` |
| `context.md` | `project.json` | `CONTEXT.md` |
| `project-agents.md` | `project.json` | `AGENTS.md` |
| `changelog.md` | `project.json` | `CHANGELOG.md` |
| `handoff.md` | `project.json` | `docs/handoff.md` |
| `skill.md` | `skill.json` | `skills/<slug>/SKILL.md` |
| `team.md` | `team.json` | `teams/<slug>/TEAM.md` |
| `research.md` | `research.json` | `docs/research.md` |
| `keel-agents.md` | `keel-agents.json` | `AGENTS.md` (yeni Keel'in sözleşmesi) |
| `tasks.md` | `tasks.json` | `docs/tasks.md` (çoklu spec: `specs/NNN-<slug>/tasks.md`) |
| `readme.md` | `readme.json` | `README.md` (İngilizce kanonik) |
| `readme-tr.md` | `readme-tr.json` | `README.tr.md` (opsiyonel Türkçe) |

Yeni şablon eklerken bu tabloya satır ekle (R14 parite denetimi dosya düzeyinde çalışır, tablo insan içindir).
