# Talimat defteri

> Kullanıcı talimatlarının niyet kaydı. Ajan işe başlamadan önce her talimatı buraya yazar: söylenen, anlaşılan, plan ve bitti ölçütü (`kit.mjs talimat add`).
> İş bitince kayda sonuç ve kanıt eklenir (`talimat done`). Commit ve CHANGELOG satırı kimliği (`T-YYYYMMDD-NN`) taşır.
> Söylenen alanı kullanıcının sözüdür; sır, token ve parola yazılmaz.

## T-20261221-01 · bitti

- **Tarih:** 2026-12-21
- **Söylenen:** skillhuba gerek yok onu kapat kite kaldır
- **Anlaşılan:** SkillHub tüm canlı katmandan (skill'ler, şema, brief'ler, SOURCES, şablon, CONTEXT) çıkarılacak; tarihî anmalar kalacak
- **Plan:** repo-research/kit-yonetimi skill'leri, research şeması + brief'ler, SOURCES karışımları, project-agents R8, CONTEXT güncellenecek; verify + index
- **Bitti ölçütü:** git grep SkillHub yalnız CHANGELOG + eski handoff'ta; verify 0 FAIL
- **Sonuç:** SkillHub tüm canlı katmandan çıkarıldı (commit e4088c5)
- **Kanıt:** git grep SkillHub → yalnız CHANGELOG + 2026-12-05 handoff; verify 0 FAIL

## T-20261221-02 · bitti

- **Tarih:** 2026-12-21
- **Söylenen:** delphi-core/pascal-fpc skill'lerini kaldır, genel skill'leri awesome/popüler kaynaklardan kategorilere göre ekle
- **Anlaşılan:** Kişisel repo linkli 2 skill + delphi/pascal paketleri çıksın; MIT'li popüler kaynaklardan (superpowers, agent-skills) 5 genel skill base pakete Türkçe uyarlanarak eklensin
- **Plan:** skills.rules, payload, PACKS, algılama, README, mod packs temizlenecek; 5 skill + LICENSE/NOTICE; detectPacks .mjs bug'ı fix
- **Bitti ölçütü:** verify 0 FAIL, testler yeşil, INDEX güncel
- **Sonuç:** 2 skill + 2 paket kaldırıldı, 5 community skill eklendi, detectPacks bug'ı fix (commit 5cbe032)
- **Kanıt:** 220/220 test, verify 0 FAIL

## T-20261221-03 · bitti

- **Tarih:** 2026-12-21
- **Söylenen:** iyi bir readme lazım amaç yapı kullanım türkçe ingilizce logo
- **Anlaşılan:** README.md TR + README.en.md EN, logo.svg, LICENSE eklenecek
- **Plan:** logo SVG tasarımı, iki README, AGENTS.md §4 haritası, CONTEXT notu
- **Bitti ölçütü:** verify + alignment-test temiz, commit
- **Sonuç:** README.md TR + README.en.md EN + assets/logo.svg + LICENSE; commit 76b361d
- **Kanıt:** verify 0 FAIL, alignment-test TAMAM

## T-20261221-04 · bitti

- **Tarih:** 2026-12-21
- **Söylenen:** git geçmişini rewrite edip committerleri elden geçir, hepsi D:\profiles\github\cihadkocasahan
- **Anlaşılan:** 97 commit'in author+committer'ı Cihan Örnek <gelistirici@ornek.com> olacak; force-push
- **Plan:** git filter-repo --mailmap, remote geri ekle, force-push develop/master/tag
- **Bitti ölçütü:** ls-remote yeni SHA'lar, tek kimlik
- **Sonuç:** 97 commit tek kimlik, tagger dahil; mesajlardaki bot imzaları söküldü; Conventional Commits normalize; force-push yapıldı
- **Kanıt:** git log tek yazar, ls-remote yeni SHA'lar

## T-20261221-05 · bitti

- **Tarih:** 2026-12-21
- **Söylenen:** commit mesajlarında standart, feat/fix, ADR/sprint pattern, dal açma kuralı, changelog/handoff pattern
- **Anlaşılan:** Conventional Commits zorunlu + type(scope): summary + (ADR/SPR/sprint) referansları; agent dal açmaz; CHANGELOG/handoff düzenli pattern
- **Plan:** checkpoint-commit SKILL.md + checkpoint.mjs UYARI + dal-stratejisi maddesi; CHANGELOG/CONTEXT/queue çapraz ref
- **Bitti ölçütü:** verify 0 FAIL, commit'ler push'lu
- **Sonuç:** checkpoint-commit + checkpoint.mjs UYARI + dal-stratejisi 2b maddesi; CHANGELOG/CONTEXT/queue güncellendi; push'lu
- **Kanıt:** verify 0 FAIL; commit'ler develop+master'da
