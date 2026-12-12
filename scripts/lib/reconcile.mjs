// reconcile.mjs — yükseltmenin sürümden bağımsız hizalama adımları. Kit dosya tablosu ve göçler sürüme bağlıdır;
// buradakiler her `upgrade`/`adopt`ta denetlenir ve yalnız eksik olanı yazar (tekrar çalıştırılabilir):
//   - .gitignore: oturum kayıtları ve yerel bellek (.zwork/memory) git dışında
//   - .githooks: hook'lar çalıştırılabilir (dosya izni + git dizini kipi)
// Dönen dizi değişen (dryRun: değişecek) yolları ve kısa nedeni taşır.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeHooksExecutable } from './util.mjs';

// init.mjs → initCoordination ile aynı liste (yeni projede orası yazar).
export const COORDINATION_IGNORES = ['.agents/sessions.json', '.agents/sessions.json.*.tmp', '.agents/logs/sessions.jsonl', '.agents/kit-alignment.json.*.tmp',
  '/.devin/developer.local.json', '/.devin/developer.local.json.*.tmp'];
export const ZWORK_IGNORES = ['/.zwork/workflow-runs/', '/.zwork/memory/'];

export function missingIgnores(lines) {
  const wanted = [...COORDINATION_IGNORES];
  if (!lines.includes('.zwork/') && !lines.includes('/.zwork/')) wanted.push(...ZWORK_IGNORES);
  return wanted.filter((l) => !lines.includes(l));
}

function ignores(target, dryRun) {
  const file = path.join(target, '.gitignore');
  const lines = existsSync(file) ? readFileSync(file, 'utf8').split(/\r?\n/) : [];
  const missing = missingIgnores(lines);
  if (!missing.length) return [];
  if (!dryRun) appendFileSync(file, os.EOL + missing.join(os.EOL) + os.EOL);
  return [{ path: '.gitignore', reason: `git dışı: ${missing.join(', ')}` }];
}

export function reconcile(kitRoot, target, { dryRun = false } = {}) {
  return [
    ...ignores(target, dryRun),
    ...makeHooksExecutable(target, { dryRun }).map((p) => ({ path: p, reason: 'çalıştırılabilir (git hook)' })),
  ];
}
