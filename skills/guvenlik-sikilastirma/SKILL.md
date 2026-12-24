---
name: guvenlik-sikilastirma
description: "Güvenilmeyen girdi alan, kimlik doğrulama/yetkilendirme, hassas veri saklama/iletme veya harici servisle bütünleşen her özellik için kullanılır; kodu zafiyetlere karşı sertleştirir."
metadata:
  version: 1.0.0
  updated: 2026-12-21
  based_on: addyosmani/agent-skills security-and-hardening (MIT)
---

# Güvenlik ve Sertleştirme

> Şablon: `templates/skill.md` · Kaynak: addyosmani/agent-skills `security-and-hardening` (MIT, Addy Osmani) — Türkçeye uyarlanmış ve Keel formatına dökülmüş sürüm.

## 1. Ne zaman kullanılır
<!-- @id:WHEN @required:true -->
- Kullanıcı girdisi kabul eden her şey kurulurken
- Kimlik doğrulama/yetkilendirme implemente edilirken
- Hassas veri saklanırken veya iletilirken
- Harici API/servis entegrasyonu, webhook, callback, dosya yükleme eklenirken
- Ödeme veya Kişisel Veri (PII) işlenirken; bağımlılık audit'i ve supply-chain riski değerlendirirken; KVKK/GDPR tipi gizlilik uyumu söz konusuysa
<!-- @end -->

## 2. Girdiler
<!-- @id:INPUTS @required:true -->
- Sertleştirilecek yüzey: girdi noktaları, veri akışları, güven sınırları
- Varlıklar: ne çalınmaya/değiştirilmeye değer (kimlik bilgisi, PII, ödeme, admin eylemi)
- Mevcut kontroller ve bağımlılık durumu (lockfile, audit çıktısı)
<!-- @end -->

## 3. Adımlar
<!-- @id:STEPS @required:true -->
**Önce tehdit modeli (5 dakika, saldırgan gibi düşün):**
1. Güven sınırlarını haritala: güvenilmeyen veri nereden içeri giriyor — HTTP istekleri, form alanları, dosya yükleme, webhook, üçüncü parti API, mesaj kuyruğu, LLM çıktısı; ayrıca OS'in verdiği görünen ama yazarı bilinmeyen değerler (başka sürecin komut satırı/ortamı, paylaşımlı volum dosya adları, job payload'ındaki yol). Güven, değeri hangi kanalın getirdiğine değil kim yazdığına bağlıdır.
2. Varlıkları adlandır.
3. Her sınıra STRIDE uygula: Spoofing (kimliğe bürünme → auth/imza), Tampering (değiştirme → parametreli sorgu/HTTPS/bütünlük), Repudiation (inkar → güvenlik olayı logu), Information disclosure (sızıntı → şifreleme, alan allowlist'i, genel hata), Denial of service (bastırma → rate limit, boyut sınırı, timeout), Elevation of privilege (yetki yükseltme → authz kontrolü, en az yetki).
4. Her özellik için kötüye kullanım senaryosu yaz ("bunu nasıl suistimal ederim?") ve ilk test yap.

Sınırları adlandıramıyorsan özelliği güvenli hale getirmeye hazır değilsin (OWASP A06:2025 Insecure Design).

**Üç katmanlı sınır sistemi:**
- **Her zaman (istisnasız):** tüm dış girdiyi sınırda doğrula; tüm sorguları parametrele (asla string birleştirme yok); çıktıyı encode et (framework auto-escaping'i bypass etme); HTTPS; şifreleri bcrypt/scrypt/argon2 ile hash'le; güvenlik başlıkları (CSP, HSTS, X-Frame-Options, X-Content-Type-Options); oturum çerezleri httpOnly+secure+sameSite; her release öncesi native audit'i committed lockfile'a karşı koş.
- **Önce sor (insan onayı):** yeni auth akışı, yeni hassas veri kategorisi, yeni harici entegrasyon, CORS değişikliği, dosya yükleme handler'ı, rate-limit değişikliği, yetki/rol verme.
- **Asla:** secret'ı VCS'e commit'leme; hassas veriyi log'lama; istemci-taraflı doğrulamayı güvenlik sınırı sayma; kolaylık için güvenlik başlığını kapatma; kullanıcı verisiyle `eval`/`innerHTML`; auth token'ı localStorage'a koyma; stack trace/iç hata detayını kullanıcıya gösterme.

**Sertleştirme kontrolleri:**
- **Injection/XSS/erişim kontrolü:** sorgu parametreli; çıktı framework escape'iyle; her istekte authorization (IDOR — auth ≠ authz).
- **Auth/oturum:** session secret ortamdan; çerez `httpOnly, secure, sameSite: 'lax'|'strict'`, sınırlı maxAge.
- **Başlıklar/CORS/yanıt:** CSP `default-src 'self'`'ten sıkılaştır; CORS açık origin listesi, asla `*`+credentials; yanıttan `passwordHash`/token alanlarını soy; hata gövdeleri genel, iç detay yalnız logda.
- **Girdi doğrulama/yükleme:** sınırda şema ile doğrula (allowlist şekil, uzunluk, enum, format); reddet 422 + yapılandırılmış detay; yüklemelerde MIME allowlist + boyut sınırı + magic-byte doğrulaması (uzantı kanıt değildir).
- **SSRF:** kullanıcının etkilediği her URL (webhook, import, proxy, önizleme) allowlist scheme+host; TÜM DNS kayıtlarını çöz, private/reserved adresleri reddet (loopback, 169.254.169.254, private, unique-local — IPv4+IPv6); redirect yasak. DNS-rebinding TOCTOU açığı kalır — yüksek riskli yüzeyde IP'yi sabitle ya da filtreli agent koy.
- **Türetilmiş yollarda yıkıcı işlem:** silme/taşıma/üzerine yazmada üç şart: çözümlenmiş hedef (symlink çözülmüş) allowlist kök altında; kökün en az bir seviye altında; işlem öncesi sahiplik kanıtı. Reddetmede hedefi logla ve dur — asla daha geniş varsayılan yola düşme.
- **Rate limiting:** genel API + auth endpoint'lerinde sıkı (~10 deneme/15 dk); birden çok instance'ta bellek içi sayaç `max × instance` olur veya serverless'te hiç çalışmaz — paylaşımlı store kullan.
- **Secret'lar:** ortamdan gelir; `.env.example` placeholder'lı commit'lenir; gerçek `.env*` gitignore; commit öncesi staged diff'i grep'le. **Remote'a ulaşan secret anında compromised'dır: önce rotate, sonra history temizle.**
- **Bağımlılık/supply chain:** kurulum sınırını ve package manager'ı bul (lockfile sahibi workspace kökü); bağımlılık script'lerini ilk çalıştırmadan blokla, minimumu onayla, politikayı commit'le; her release öncesi committed lockfile'a native audit; critical/high'ı reachability'ye göre triage et; `audit fix --force` otomatik uygulama; audit'ler yalnız bilinen advisory'leri yakalar — yeni bağımlılıkta sahiplik/bakım/yaş/provenance/transitive graph'i elle incele; imza doğrulamasını destekleyen yerde kullan.
- **Kişisel veri/gizlilik:** alanları sınıflandır (kişisel değil/PII/hassas); yalnız beyanlı amaç için topla; baştan retention + gerçek silme yolu (yedek, cache, arama indeksi, analytics kopyaları dahil); veri sahibi hakları (export/düzelt/sil) şemada bulunabilir ve silinebilir olsun; consent toplama ve üçüncü taraf paylaşımını denetlenebilir kılar.
- **AI/LLM özellikleri (OWASP LLM Top 10 2025):** model çıktısı güvenilmez girdidir — `eval`/SQL/shell/innerHTML/yol içine sokma; prompt enjeksiyonuna karşı sistem prompt'u güvenlik sınırı sayma, izinleri kodda uygula; context'e secret/başka tenant verisi/tam sistem prompt'u koyma; araç argümanlarını doğrula, yıkıcı eylemleri onaylat; token/rate/recursion sınırı; RAG embedding'lerini tenant başına böl.
<!-- @end -->

## 4. Çıktılar
<!-- @id:OUTPUTS @required:true -->
- Tehdit modeli özeti: güven sınırları + varlıklar + STRIDE bulguları + kötüye kullanım senaryoları
- Uygulanan kontroller listesi (katman bazında) ve "önce sor" listesine giren kararlar
- Kalan riskler + erteleme gerekçeleri (varsa review tarihiyle)
<!-- @end -->

## 5. Kontrol listesi
<!-- @id:CHECKLIST @required:true -->
- [ ] Güven sınırları ve varlıklar adlandırıldı; STRIDE her sınıra uygulandı
- [ ] Tüm dış girdiler sınırda doğrulanıyor; sorgular parametreli; çıktılar encode
- [ ] AuthN ve authZ her korumalı uçta; secret'lar ortamda, history'de yok
- [ ] Yıkıcı dosya işlemleri üç şartı (kök, derinlik, sahiplik) sağlıyor
- [ ] SSRF yüzeyi allowlist'li; rate limit paylaşımlı store'da
- [ ] Native audit koşuldu; critical/high bulgular triage edildi
- [ ] Kişisel veri sınıflandırıldı, amaç/retention/silme yolu var
<!-- @end -->

## 6. Yapma
<!-- @id:ANTI @required:false -->
- Tehdit modeli olmadan kontrol eklemek — varsayımlarla dikilen duvar
- "Sonra ekleriz" — güvenlik sonradan 10 kat pahalıdır
- "Internal araç, önemli değil" — otomatik tarayıcılar bulur; zayıf halka hedeflenir
- "Framework halleder" — araç verir, garanti vermez; doğru kullanmak sana kalmış
- "Audit geçti, bağımlılık güvenli" — audit yalnız bilinenleri bilir; yeni yayınlanan zararlı paketi yakalamaz
- "Şimdilik toplayalım, lazım olur" — tutmadığın veri breach edilemez; ihtimal amaç değildir
- LLM çıktısını "sadece metin" saymak — SQL/shell/HTML olabilir
<!-- @end -->

## 7. Kaynaklar (mix)
<!-- @id:SOURCES @required:false -->
1. addyosmani/agent-skills `security-and-hardening` (MIT) — tehdit modeli, üç katman, OWASP eşlemeleri, supply-chain ve gizlilik bölümleri
2. Keel `kod-incelemesi` — güvenlik ekseni bu skill'e yönlendirir
3. Keel `komut-ciktisi-ayristirma` — dış komut çıktısı da güvenilmeyen veri olarak işlenebilir
<!-- @end -->

## 8. Referanslar
<!-- @id:REFS @required:false -->
- `skills/kod-incelemesi/SKILL.md`
- OWASP Top 10 (2025): https://owasp.org/Top10/ · LLM Top 10: https://genai.owasp.org/llm-top-10/
- Kaynak depo: https://github.com/addyosmani/agent-skills (MIT)
<!-- @end -->
