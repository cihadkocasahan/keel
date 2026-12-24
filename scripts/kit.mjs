#!/usr/bin/env node
// kit.mjs — eski ad; geriye uyum shim'i. scripts/keel.mjs ile aynı CLI'yi koşar ama
// makine komutunun proje-yönlendirme kapısı olmadan (eski kit.mjs davranışı):
// `node scripts/kit.mjs ...` çağrıları ve testler olduğu gibi çalışır.
// Üretilen projelerde .agents/bin/kit.mjs de aynı shim'i taşır (payload).
process.env.KEEL_DELEGATED ??= '1';
await import('./keel.mjs');
