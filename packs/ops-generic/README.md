# Genel İşletme ve Operasyon — Keel Domain Pack (`ops-generic`)

> Alan: `operations` · VCS: `none` (Git gerekmez) · Keel motoru: `^0.57.0`

Yazılım dışı işletme ve operasyon klasörlerini Keel harness ile yönetmek için yerleşik referans pakettir.

## Kullanım
```bash
keel attach <isletme-klasoru> --pack ops-generic
keel open --task "<talep>"
keel instruction add --said "..." --understood "..." --plan "..." --done-when "..."
keel verify
keel deliver --summary "<teslim özeti>" --approved-by "<onaylayan>"
```
