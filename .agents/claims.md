# Oturum Kapsamları

Aktif kapsamı `node scripts/keel.mjs session list` ile öğren. Başlamadan `session start`, kapanırken `session end --id <kimlik>` kullan. Başka oturum aktifken açılan oturum kendi çalışma ağacında ve dalında çalışır; bitince `session end --id <kimlik> --merge`. Güncel kapsam ve devir kaydı yerel oturum dosyasında tutulur; uzak dal modunda (`session remote on`) kayıt uzaktaki `refs/Keel/sessions` başvurusunda klonlar arasında paylaşılır.

[Orkestrasyon kuralları](workflows/orchestration.md)
