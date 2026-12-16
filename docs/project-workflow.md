# Proje ekibi ve kabul kanıtı

Init her iki profilde `.agents/project-workflow.json` dosyasını ve `teams/project-delivery/TEAM.md` sözleşmesini ilk kez oluşturur. İkisini de Node yazar: lite'ta `node scripts/kit.mjs init`, full'da `init-project.ps1` içinden `kit.mjs workflow-init`; ekip metninin tek kaynağı `payload/lite/team.md.tpl`. `align-project.ps1 -DryRun` öneriyi gösterir. `-Apply` eksikleri tamamlar. `sync-context.ps1 -Mode Open` aktif ekibi gösterir. Proje sahibi profilin ekip yolunu mevcut bir ekibe çevirebilir. Tekrar init profili ve ekip sözleşmesini korur.

## Review ve Release

İşi yaparken ekip dosyasından sorumluluğu, spec ve görev listesinden kapsamı öğren. proje-e gibi özelleştirilmiş projelerde kabul checklist’ini kullan. Gerekli tasarım veya ürün yönetimi belgelerini ilgili projeler belirler.

Aynı revizyona ait kanıtı projedeki göreli bir yolda JSON olarak tut. İşlem kimliği ve test kanıtı örnek şeması:

~~~json
{
  "revision": "0123456789abcdef0123456789abcdef01234567",
  "implementer": "builder-id",
  "results": [
    { "id": "scope", "status": "passed", "artifact": "specs/example/tasks.md" },
    { "id": "verification", "status": "passed", "artifact": "evidence/tests.txt" },
    { "id": "independent-review", "status": "passed", "artifact": "evidence/review.md", "reviewer": "reviewer-id" }
  ]
}
~~~

`Review` kapsam, doğrulama, bağımsız inceleme kanıtını ister. `Release` bunlara ürün kabulünü ve profildeki ilgili yüzeyleri ekler. Profilde tespit edilen yüzeyler varsayılan olarak dahil edilir. Kapsamı daraltacaksa `-Area` değerini yayın iş akışında güvenilir biçimde belirle. Genel `Inspect` çağrısı profil ve adım kimliklerini gösterir.

~~~powershell
$revision = git rev-parse HEAD
.\scripts\project-workflow.ps1 -Mode Verify -Stage Review -Revision $revision -Evidence evidence/review.json
~~~

Bir dağıtım adayı doğrulanıyorsa `-Candidate` ile proje içindeki dosyayı ver. Betik onun SHA-256 değerini kanıttaki `candidateSha256` ile karşılaştırır.

Birleştirme veya yayın koşulu istiyorsan bu komutu ilgili CI işinden çağır ve kontrol sonucunu depo veya yayın kurallarında zorunlu tut. Çalıştırılmamış senaryoların durumunu açık bırak. Betik kimliklerin ve revizyonun kayıt içinde tutarlı ve kanıt dosyalarının mevcut olmasını denetler. Gerçek inceleyen kimliği ve test çıktısı için CI veya inceleme sistemi kendi güvenilir kayıtlarını sağlamalıdır. Betik test, editör, alt ajan, servis veya dağıtım başlatmaz.

## Kalıcı iş akışı çalıştırma

Kit, Lite ve Full projelerde aynı PowerShell komutu çalışır. PowerShell giriş noktası Node.js 20+ ile aynı yürütücüyü çağırır. PowerShell olmayan bir kabukta `node scripts/workflow.mjs help` kullanılabilir. Başlatma sırasında tarifin kopyası çalıştırma kaydına alınır.

~~~powershell
$wf = './scripts/workflow.ps1'
$run = (& $wf -Action Start -Recipe full | ConvertFrom-Json).id
& $wf -Action Inspect -RunId $run
$claim = (& $wf -Action Claim -RunId $run -Step prepare -Role coordinator -Actor planner | ConvertFrom-Json).claim
# Tanımlı kapsamda hazırlık adımını yap ve kanıtı kaydet.
& $wf -Action Complete -RunId $run -Claim $claim -Result ok
& $wf -Action Follow -RunId $run -Seconds 30
~~~

- **Lite:** hazırlık → doğrulama.
- **Full:** hazırlık → uygulama → paralel doğrulama ve doküman kontrolü → bağımsız inceleme. İnceleme `approved` ile bitirir, `changes_requested` ile uygulamadan yeniden başlar. İki turdan sonra `resume --extra 1` gibi açık bir karar gerektirir.
- **Handoff pilotu:** `start --recipe handoffs` ile iki bağımsız denetim adımı açılır. Çalışanlar `kit` ve `relay` adımlarına ayrılır. Her çalışan ilgili depoda teslimat dosyasını ve Git revizyonunu okur, sonucu `complete --evidence <referans>` ile kaydeder.

| İşlem | Davranış |
| --- | --- |
| `list`, `inspect --run <run>` | Güncel durum, adımlar, denemeler, kanıt referansları ve canlılık. |
| `follow --run <run>` | Durum değişikliklerini JSON satırları olarak yayınlar. Terminal durumda veya süre sonunda çıkar. |
| `pause`, `resume` | Yeni sahiplenmeleri bekletir, mevcut adımlar sonuçlandığında duraklar. Devam aynı kayıttan yapılır. |
| `stop` | Sonraki adımları ve geç sonuç bildirimlerini engeller. Dış yürütücüdeki iş ayrıca kapatılır, mevcut dosyalar diskte kalır. |
| `heartbeat --claim <kimlik>` | Aktif adımın süreli sahipliğini uzatır. Süresi dolmuş adımı yeniden açmak için önce önceki yürütücüyü ve yan etkileri kontrol et, ardından `retry --step <adım> --confirm` kullan. |
| `complete --result retryable --evidence <hata-kodu>` | İki ardışık aynı hata `stalled` beklemesi üretir. `input_required` ve `quota` ayrı nedenlerdir. Giderildiğinde `resume --confirm` ile devam edilir. |

Orkestratör ile çalışan aynı terminali, iç içe oturumları veya farklı istemcileri kullanabilir. Ana ajan çalışanı kendi istemcisinden başlatır ve kapsamı iletir. CLI adımı sahiplenir, durum ve teslimat referansı tutar. MCP istemcisi `kit_workflow_status` ile kit kökündeki durumları salt okunur sorgulayabilir. Mevcut `session.ps1` kapsam kilidini, `project-workflow.ps1` kanıt doğrulamasını sağlar. `claim` değerini yalnızca o adımın çalışanına ilet. Yerel işletim sistemi/dosya erişimi güven sınırıdır.

Proje tarifi `.devin/workflows/` altında sürüm kontrolüne girebilir. `start --file .devin/workflows/teslim.json` ile açıkça seçilir. Tarif `schema: 1` ve `stages` içerir. Her aşama bir `[{"id":"verify","role":"verifier"}]` dizisidir. Aynı aşamadaki adımlar paralel alınabilir. İsteğe bağlı `repeat`, `from`, `review` ve `max` alanlarını alır. Yerel kayıtlar `.agentwork/workflow-runs/` altında, birbirini izleyen atomik dosya revizyonlarıdır. Dosya sistemi sabit bağlantı (hard link) desteklemelidir. Kullanıcı oturumu, credential veya hassas çıktı yerine kanıtın proje içindeki yolunu kaydet.
