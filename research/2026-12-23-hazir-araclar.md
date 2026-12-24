# Hazır araç değerlendirmesi (2026-12-23)

> Soru: Keel'in her ihtiyacı için kendi kodumuz mu, hazır araç mı? Kısıt: dış araç isteğe bağlıdır, Keel kurmaz, hiçbiri seçilmese de eksiksiz çalışır.
> Lisans, son sürüm ve etkinlik GitHub API'sinden aynı gün okundu. Araçlar kurulup denenmedi; yarar iddiaları projelerin kendi sözüdür.

| İhtiyaç | Keel'in yolu | Öneri | Lisans, son sürüm | Neden |
|---|---|---|---|---|
| Komut çıktısının token yükü | kısa çıktı, `keel.mjs yuk` | rtk, isteyene | Apache-2.0, v1.4.0 (2026-12-16) | Uzun derleme ve test çıktısında işe yarayabilir. Komutu araya girip değiştirir; %60–90 oranı doğrulanmadı. Telemetri kapalı gelir (README) |
| Depo haritası | açılış raporu, INDEX.md, bağ haritası | repomix, tek seferlik | MIT, v1.19.0 (2026-11-08) | Bütün depoyu tek dosyaya döker; büyük depoda kendisi token harcar |
| Bellek | defterler ve sohbet özeti, depoda | Keel | mem0: Apache-2.0 | Depodaki kayıt sürümlenir ve incelenir; mem0 projeler arası bilgi için ek |
| Sır taraması | pre-commit'te birkaç kalıp | gitleaks | MIT, v8.30.1 (2026-03-21) | Kalıp kümesi ve geçmiş taraması çok daha geniş; aynısını yazmak anlamsız |
| Ölü kod | yok | knip, vulture | ISC, 6.57.0 (2026-12-19); MIT, v2.16 (2026-03-25) | Dile özel iş |
| Bağımlılık açığı | yok | osv-scanner | Apache-2.0, v2.8.1 (2026-12-22) | Güncel veri kaynağı ister |
| Belge sitesi | iskelet | MkDocs 1.x | BSD-2-Clause, 1.6.1 (2024-08-30) | Aşağıdaki nota bak |
| İş sırası | `keel.mjs queue` | Keel | Backlog.md MIT v2.0.5; beads MIT v1.4.2 | Commit ve kapanış kapıları sıraya bağlı; ikinci sıra çelişki doğurur |
| Sürüm notu | CHANGELOG | Keel | git-cliff: Apache-2.0, v2.14.2 | Commit mesajından üretilen metin kullanıcıya yazılmış not değildir |

## Belge sitesi notu

Material for MkDocs ekibi, desteğin 2027-05-05'te biteceğini ve MkDocs 2.0'ın eklentilerle ve `mkdocs.yml` ile uyumsuz olduğunu, geçiş yolu bulunmadığını yazıyor. Bu yüzden Keel artık `"mkdocs<2"` önerir. Ardıl olarak gösterilen Zensical (MIT, v0.1.7) mevcut `mkdocs.yml` ile denenebiliyor ama ekip "henüz tam değil" diyor. 2027 baharından önce yeniden bakılmalı.

## Keel'i kendisi yerine koyan araçlar

GitHub Spec Keel (MIT, v1.5.1) plan ve spec üretir; Keel'in kapı, defter ve yükseltme katmanı yoktur. Birlikte kullanmak iki ayrı plan düzeni demektir; Keel'in spec şablonu yeter.

## Kaynaklar

- https://api.github.com/repos (rtk-ai/rtk, yamadashy/repomix, ast-grep/ast-grep, gitleaks/gitleaks, webpro-nl/knip, google/osv-scanner, mem0ai/mem0, mkdocs/mkdocs, zensical/zensical, MrLesk/Backlog.md, gastownhall/beads, github/spec-Keel, orhun/git-cliff, jendrikseipp/vulture)
- https://squidfunk.github.io/mkdocs-material/blog/2026/02/18/mkdocs-2.0
- https://github.com/squidfunk/mkdocs-material/issues/8523
- https://pypi.org/project/mkdocs-material/
