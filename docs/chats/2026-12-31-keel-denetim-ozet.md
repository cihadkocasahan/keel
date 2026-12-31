<!-- sohbet:ec210301-339f-4e51-850d-96b14a21a72d -->
<!-- islendi:2026-12-31T15:00:47.368Z 60e7abea76b2 -->
# Sohbet özeti — keel-denetim

- **Tam döküm:** `.agentwork/chats/2026-12-31-ec210301-dokum.md`
- **Talimatlar:** T-20261231-10 … T-20261231-14

## 1. Konu ve akış
<!-- @id:KONU @required:true -->
v0.63.1 sonrası GitHub CI'ın kırmızı kalmasıyla açıldı; yarım kalan oturum devralındı. Kullanıcı testlerin hep GitHub'da takılmasından yakındı ve Docker'da koşulup emin olunmasını istedi. İş, Keel'in baştan sona denetimine genişledi: kapılar, karar kayıtları, belge ile kodun iki yönlü uyumu ve bunların ürünlere yansıması. Kullanıcı uzaktayken işlevsiz seçenekler işler hale getirildi, testler hızlandırıldı, kapılar gerçek projede denendi ve bağlı projelerde `upgrade` komutunun hiç çalışmadığı bulunup düzeltildi.
<!-- @end -->

## 2. Kararlar
<!-- @id:KARAR @required:true -->
- Kullanıcı: "dockerda koşup emin olalım gitte takılmasın" → push öncesi tam paket Docker'da koşulur.
- Kullanıcı: "tüm kapılar karar mekanizmaları amaca uygun olsun doc<>gerçek çift yönlü doğrulama" ve "ürünlere yansıması gerek" → Q-119…Q-123.
- Kullanıcı: önce kapılar düzeltilsin, sonra skill, şablon ve kılavuz denetimi yapılsın.
- Kullanıcı: "yani işlevsizleri işlevli hale getirsek", retrofit yapılsın → Q-124, ADR 0055.
- Kullanıcı: testin süresine, kırıklara, notlara ve karar sistemlerine bakılsın → Q-125, Q-126.
- Kullanıcı: "işin bitince testler de geçerse commitle merge le pushla oturumunu kapat local keeli güncellersin" → push ve birleştirme izni testlerin geçmesine bağlı; iş sırası atlanmadan yürür, kritik karar zorunlu olmadıkça sorulmaz.
- Ajan kararı: toplu yazan komut tanımadığı seçenekte durur, öbürleri uyarır (K-059).
- Ajan kararı: `keel upgrade` bağlı projelerde sürüm kaydını, `AGENTS.md` bloğunu ve hook'ları yeniler; kirli ağaçlı thin proje atlanır (Q-118).
<!-- @end -->

## 3. Öneriler
<!-- @id:ONERI @required:true -->
- Yeni sürüm: `keel release` yeni bir numara öneriyor; numarayı ve onayı kullanıcı verir, kritik yüzey değiştiği için yazandan başka birinin incelemesi de gerekir. Onaylanmadı.
- Dal stratejisi (develop-master) kaydı hâlâ kullanıcı onayı bekliyor.
<!-- @end -->

## 4. Vazgeçilenler
<!-- @id:VAZGECILEN @required:true -->
- "Pushla" ile "pushlama" art arda söylendi; son söz push'suz ilerlemekti. Bu, sonraki açık push izniyle değişti.
- Testleri Windows'ta kısa süre sınırıyla koşmak: makine başka işlerle doluyken sağlam test yarıda kesiliyor.
- Bağlı projeleri `adopt` ile içeri almak: motor dosyalarını projeye yazardı, thin ve attached kipinin amacına aykırı.
<!-- @end -->

## 5. Açık sorular
<!-- @id:ACIK @required:true -->
- Açık soru kalmadı; sürüm kararı verildi (v0.64.0).
<!-- @end -->

## 6. Kaldığımız yer
<!-- @id:KALDIGIMIZ @required:true -->
Kullanıcı küçük eksiklerin (Q-128) ve hook'un (Q-129) düzeltilmesini, ardından testler geçerse gönderim, kurulum, proje yenileme, birleştirme ve sürümü istedi. Bağımsız inceleme yapıldı, bulduğu üç önemli hata düzeltildi, v0.64.0 hazırlandı. Kullanıcı worktree kaydı notunu da düzelttirdi ve sürümden önce yeni sürümün bağlı projelerde (Süzek V2 dahil) denenmesini, kullanımdaki projelerde sorun çıkmamasını istedi. Sıradaki adım: atlanan bağlı projeleri çalışma ağaçları temizlenince yükseltmek.
<!-- @end -->
