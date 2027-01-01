# Mimari Karar Kayıtları (ADR)

Kilitli kararlar bu klasörde numaralı olarak tutulur. Yeni karar: `node scripts/kit.mjs adr new --title "<başlık>"`; numarayı komut verir, liste kendiliğinden yenilenir.

## Liste

<!-- adr:list:begin -->
- [ADR 0001 — Kit kökü ve projeler aynı klasörde, tek araç bağımsız sözleşme](0001-kit-ve-projects-birlikte.md) · Kabul edildi
- [ADR 0002 — Klasör bir fabrika: şablon + sorular ile skill, ekip ve proje üretimi](0002-fabrika-skill-team-proje.md) · Kabul edildi
- [ADR 0003 — Şablonları üreten initiator/designer katmanı](0003-designer-katmani.md) · Kabul edildi
- [ADR 0004 — Kalıcı init kaydı ve kit üreten kit](0004-kalici-init-ve-kit-uretimi.md) · Kabul edildi
- [ADR 0005 — Skill kompozisyonu: paket → türetme → ekip](0005-skill-kompozisyonu.md) · Kabul edildi
- [ADR 0006 — Kit tazelemesinin tek komuta indirilmesi](0006-sync-kit.md) · Kabul edildi
- [ADR 0007 — Zorunlu blok ve kopya farkı denetiminin sıkılaştırılması](0007-denetim-sikilastirma.md) · Kabul edildi
- [ADR 0008 — Çoklu spec çıktısı: dilim başına klasör, PRD yolu şemadan](0008-coklu-spec.md) · Kabul edildi
- [ADR 0009 — Skill hiyerarşisi: kapsam, kompozisyon, türetme, delegasyon](0009-skill-hiyerarsisi.md) · Kabul edildi
- [ADR 0010 — Kit geliştirme ekibi: dallanma, devir sözleşmesi ve ölçülebilir kapılar](0010-ekip-tasarimi.md) · Kabul edildi
- [ADR 0011 — Skill türü: kit bileşeni ve üretilen kapasite](0011-skill-turu.md) · Kabul edildi
- [ADR 0012 — Delegasyon ağacı: sınırı ekip sözleşmesi çizer, ağacı çalışma zamanı kurar](0012-delegasyon-agaci.md) · Kabul edildi
- [ADR 0013 — Kit yönetimi MCP adaptörü: scriptler tek kaynak, MCP gözlem yüzeyi](0013-mcp-adaptoru.md) · Kabul edildi
- [ADR 0014 — MCP yazma araçları: onay, doğrulama ve kütük kapısı](0014-mcp-yazma.md) · Kabul edildi
- [ADR 0015 — Tek bağımlılık: Node çekirdeği](0015-tek-bagimlilik-node.md) · Kabul edildi
- [ADR 0016 — Kit yükü, proje içi ad alanı ve kilit dosyalı yükseltme](0016-kit-yuku-ve-yukseltme.md) · Kabul edildi
- [ADR 0017 — Proje dal stratejisi seçimi](0017-dal-stratejisi.md) · Kabul edildi
- [ADR 0018 — Ajan araçlarının tanımları kit tarafından kurulur](0018-ajan-arac-tanimlari.md) · Kabul edildi
- [ADR 0019 — AGENTS.md kısa kural ve skill dizini, ayrıntı skill'lerde](0019-agents-skill-dizini.md) · Kabul edildi
- [ADR 0020 — Talimatlarda tek komut dili, yükseltme sonrası denetim ve onarım](0020-tek-komut-dili-upgrade-onarim.md) · Kabul edildi
- [ADR 0021 — Makine kurulumu: kit klasörü kaydı, araçlara global skill, npm paketi](0021-makine-kurulumu.md) · Kabul edildi
- [ADR 0022 — Stack skill paketleri: dil ve teknoloji skill'leri projeye seçimle gider](0022-stack-skill-paketleri.md) · Kabul edildi
- [ADR 0023 — İş sırası ve araç disiplini: odak kalıcı sırada, tekrar eden betik kalıcı araçta](0023-is-sirasi-arac-disiplini.md) · Kabul edildi
- [ADR 0024 — Doküman kapısı, ADR komutu ve eksik proje dokümanları](0024-dokuman-kapisi.md) · Kabul edildi
- [ADR 0025 — Paralel oturumlar için worktree ve kısa ömürlü dal](0025-paralel-oturum-worktree.md) · Kabul edildi
- [ADR 0026 — Ayrı klonlar için uzak dal ve uzak oturum kaydı](0026-uzak-oturum-dali.md) · Kabul edildi
- [ADR 0027 — Talimat defteri](0027-talimat-defteri.md) · Kabul edildi
- [ADR 0028 — Upgrade archives instead of deleting; .agentwork workspace, project modes, discovery, enforced SDLC](0028-upgrade-archive-workspace-modes-sdlc.md) · Kabul edildi
- [ADR 0029 — Generated link graph for queue, sprint, ADR and spec (JSON store, TOON view)](0029-link-graph.md) · Kabul edildi
- [ADR 0030 — Encoding integrity gate with baseline for existing debt](0030-encoding-integrity.md) · Kabul edildi
- [ADR 0031 — Release build size standard per stack](0031-release-size-standard.md) · Kabul edildi
- [ADR 0032 — Rename the kit to Keel](0032-rename-to-keel.md) · Kabul edildi
- [ADR 0033 — Keel self-governance: session traceability, decision rules, self-evolving configuration](0033-self-governance.md) · Kabul edildi
- [ADR 0034 — Committer guard: ajanlar kullanıcı kimliğiyle commit atar](0034-committer-guard.md) · Kabul edildi
- [ADR 0035 — Dirty-write guard: upgrade ve checkpoint kirli dosyaya dokunmaz](0035-dirty-write-guard-upgrade-ve-checkpoint-kirli-dosyaya-dokunmaz.md) · Kabul edildi
- [ADR 0036 — Sohbet kaydı: yerel döküm, git'te özet](0036-sohbet-kaydi.md) · Kabul edildi
- [ADR 0037 — Adım ve seçim denetimi: atlanan adım görünür, zorunlu olan durdurur](0037-adim-denetimi.md) · Kabul edildi
- [ADR 0038 — Oturum kapanış zinciri ve yarım kalan oturum](0038-oturum-kapanis-zinciri.md) · Kabul edildi
- [ADR 0039 — Belge ve paylaşım kapısı](0039-belge-ve-paylasim-kapisi.md) · Kabul edildi
- [ADR 0040 — Yetenek kurulumu: önce ajan karar verir, dış kaynak kullanıcıya sorulur](0040-yetenek-kurulumu.md) · Kabul edildi
- [ADR 0041 — İş birimi ve sürüm kapıları: kayıtsız iş ve onaysız sürüm geçmez](0041-is-birimi-ve-surum-kapilari.md) · Kabul edildi
- [ADR 0042 — Sohbet kaydı: hook ile döküm, eski özet denetimi, araca göre düzey](0042-sohbet-kaydi-hook-ile-dokum-eski-ozet-denetimi-araca-gore-duzey.md) · Kabul edildi
- [ADR 0043 — Komut bağları: komut, skill, kapı ve sonraki adım tek tabloda](0043-komut-baglari-komut-skill-kapi-ve-sonraki-adim-tek-tabloda.md) · Kabul edildi
- [ADR 0044 — Kimlik, durum ve eksik denetimi: aynı kurgu kitte ve üründe](0044-kimlik-durum-ve-eksik-denetimi-ayni-kurgu-kitte-ve-urunde.md) · Kabul edildi
- [ADR 0045 — Ders döngüsü: hata iz bırakır, ders çözümüyle yazılır](0045-ders-dongusu-hata-iz-birakir-ders-cozumuyle-yazilir.md) · Kabul edildi
- [ADR 0046 — Gönderim ve inceleme güvencesi: Linux koşusu, risk ve zayıflayan test](0046-gonderim-ve-inceleme-guvencesi-linux-kosusu-risk-ve-zayiflayan-test.md) · Kabul edildi
- [ADR 0047 — Yeni Keel sürümü uyarısı: açılış günde bir kez etiketlere bakar](0047-yeni-keel-surumu-uyarisi-acilis-gunde-bir-kez-etiketlere-bakar.md) · Kabul edildi
- [ADR 0048 — Oturum başı yük ölçülür ve sınırlanır](0048-oturum-basi-yuk-olculur-ve-sinirlanir.md) · Kabul edildi
- [ADR 0049 — Yetenek denemeleri: skill seçimi, MCP bağlantısı, dış skill taraması](0049-yetenek-denemeleri-skill-secimi-mcp-baglantisi-dis-skill-taramasi.md) · Kabul edildi
- [ADR 0050 — Kapanan kayıtlar sürüme göre arşivlenir](0050-kapanan-kayitlar-surume-gore-arsivlenir.md) · Kabul edildi
- [ADR 0051 — Hazır araçlar isteğe bağlıdır; Keel önerir, kullanıcı seçer](0051-hazir-araclar-istege-baglidir-keel-onerir-kullanici-secer.md) · Kabul edildi
- [ADR 0052 — Trivial sınırı, push kapısı ve birleştirmede sır taraması](0052-trivial-siniri-push-kapisi-ve-birlestirmede-sir-taramasi.md) · Kabul edildi
- [ADR 0053 — Kurulu CLI / Harness Çalışma Zamanı (thin ve attached kipleri)](0053-harness-runtime.md) · Kabul edildi
- [ADR 0054 — Kapı düzeltmeleri: oturumlu CHANGELOG, genişleyen kapsam, küçük iş sınırı](0054-gate-fixes-session-changelog-scope-trivial.md) · Kabul edildi
- [ADR 0055 — Tanınmayan seçenek yutulmaz, --help yalnız yardım yazar](0055-unknown-options-and-help.md) · Kabul edildi
- [ADR 0056 — Kalıcı çalışma tarzı: orkestratör tercihi](0056-calisma-tarzi-orkestrator.md) · Kabul edildi
- [ADR 0057 — Delegasyon derinliği 3: takım lideri → usta → çırak](0057-derinlik-3.md) · Kabul edildi
<!-- adr:list:end -->
