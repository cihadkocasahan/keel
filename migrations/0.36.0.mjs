// 0.36.0 — talimat metinlerinde PowerShell komutları tek dile (Node) çevrilir (ADR 0020).
// Keel malı dosyalar (skill, şablon, workflow) yükseltme tablosuyla zaten yeni metni alır; bu adım proje malı
// metinlerdeki (AGENTS.md'nin blok dışı, CONTEXT.md, README.md, docs/handoff.md, projenin kendi skill ve ekipleri,
// .agents/rules, adaptörler) `powershell -File .agents/bin/verify.ps1 -Strict` gibi satırları
// `node .agents/bin/keel.mjs verify --strict` biçimine çevirir. Full projede komut yolu scripts/keel.mjs.
// Windows sarmalayıcıları (.agents/bin/*.ps1, full'de scripts/*.ps1) keel yükündeyse yerinde kalır.
// Tekrar çalıştırılabilir: çevrilecek komut kalmadıysa hiçbir şey yazmaz.
import { rewriteProjectCommands } from '../scripts/lib/commands.mjs';

export const description = 'proje metinlerinde .ps1 komutları node keel.mjs komutlarına çevrilir';

export function after({ target, dryRun, lock, manifest }) {
  const bin = lock?.profile === 'full' ? 'scripts' : '.agents/bin';
  const skip = (rel) => manifest?.files?.[rel]?.owner === 'keel';
  return rewriteProjectCommands(target, { bin, dryRun, skip });
}
