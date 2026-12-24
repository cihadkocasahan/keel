// 0.35.0 — lite projede keel betikleri scripts/ altından .agents/bin/ altına (ADR 0016).
// Dosyaların kendisi yükseltme tablosuyla taşınır: eski yol kilitte olup yükte yok (değişmemişse silinir),
// yeni yol yükte (eklenir). Bu adım proje malı metinlerdeki keel yollarını yeni yere çevirir.
// Ayrıca lite .agents/rules/audit.rules (seed, bir kez yazılır) Keel’in şablonundaki eksik kuralları alır (ör. R34 dal
// stratejisi, ADR 0017); projenin değiştirdiği veya eklediği satırlara dokunulmaz.
// Tekrar çalıştırılabilir: çevrilecek yol ve eksik kural kalmadıysa hiçbir şey yazmaz.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { rewriteProjectText } from '../scripts/lib/align.mjs';

export const description = 'proje metinlerinde keel yolları scripts/ → .agents/bin/; lite audit.rules eksik kuralları alır';

export function after({ keelRoot, target, dryRun, has, lock, manifest }) {
  if (lock?.profile && lock.profile !== 'lite') return [];
  // Keel dosyaları tabloyla zaten yenilenir; burada yalnız proje malı metinler.
  const skip = (rel) => manifest?.files?.[rel]?.owner === 'keel';
  return [...rewriteProjectText(keelRoot, target, { dryRun, has, skip }), ...addMissingRules(keelRoot, target, { dryRun })];
}

const ruleId = (line) => (/^(R\d+)\t/.exec(line) ?? [])[1];

export function addMissingRules(keelRoot, target, { dryRun = false } = {}) {
  const file = path.join(target, '.agents/rules/audit.rules');
  const tpl = path.join(keelRoot, 'payload/lite/audit.rules.tpl');
  if (!existsSync(file) || !existsSync(tpl)) return [];
  const text = readFileSync(file, 'utf8');
  const have = new Set(text.split(/\r?\n/).map(ruleId).filter(Boolean));
  const missing = readFileSync(tpl, 'utf8').split(/\r?\n/).filter((l) => ruleId(l) && !have.has(ruleId(l)));
  if (!missing.length) return [];
  if (!dryRun) {
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    const sep = text === '' || text.endsWith('\n') ? '' : eol;
    writeFileSync(file, text + sep + missing.join(eol) + eol);
  }
  return ['.agents/rules/audit.rules'];
}
