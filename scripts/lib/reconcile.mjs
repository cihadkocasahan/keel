// reconcile.mjs — yükseltmenin sürümden bağımsız hizalama adımları. Keel dosya tablosu ve göçler sürüme bağlıdır;
// buradakiler her `upgrade`/`adopt`ta denetlenir ve yalnız eksik olanı yazar (tekrar çalıştırılabilir):
//   - .gitignore: oturum kayıtları ve yerel bellek (.agentwork/memory) git dışında
//   - .githooks: hook'lar çalıştırılabilir (dosya izni + git dizini kipi)
//   - ajan araçlarının tanımları: skill köprüleri ve oturum açılış hook'u (tools.mjs, ADR 0018); köprüler git dışı
// Dönen dizi değişen (dryRun: değişecek) yolları ve kısa nedeni taşır.
import { appendFileSync, existsSync, lstatSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeHooksExecutable } from './util.mjs';
import { BRIDGES, toolSurfaces } from './tools.mjs';

// init.mjs → initCoordination ile aynı liste (yeni projede orası yazar).
export const COORDINATION_IGNORES = ['.agents/sessions.json', '.agents/sessions.json.*.tmp', '.agents/logs/sessions.jsonl', '.agents/keel-alignment.json.*.tmp', '.agents/kit-alignment.json.*.tmp',
  '/.devin/developer.local.json', '/.devin/developer.local.json.*.tmp'];
// Çalışma alanının tamamı yereldir (workspace.mjs); eski ad .zwork da göç bitene dek git dışında kalır.
export const WORKSPACE_IGNORES = ['/.agentwork/', '/.zwork/'];
export const ZWORK_IGNORES = WORKSPACE_IGNORES;

// bridges: köprü olan (ya da kurulacak) skill dizinleri; gerçek dizin git dışına alınmaz.
export function missingIgnores(lines, bridges = []) {
  const wanted = [...COORDINATION_IGNORES];
  for (const w of WORKSPACE_IGNORES) if (!lines.includes(w) && !lines.includes(w.slice(1))) wanted.push(w);
  for (const b of bridges) if (!lines.includes(b) && !lines.includes('/' + b) && !lines.includes('**/' + b)) wanted.push('/' + b);
  return wanted.filter((l) => !lines.includes(l));
}

const isLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };

function ignores(target, dryRun, planned = []) {
  const file = path.join(target, '.gitignore');
  const lines = existsSync(file) ? readFileSync(file, 'utf8').split(/\r?\n/) : [];
  const bridges = BRIDGES.filter((b) => isLink(path.join(target, b)) || planned.includes(b));
  const missing = missingIgnores(lines, bridges);
  if (!missing.length) return [];
  if (!dryRun) appendFileSync(file, os.EOL + missing.join(os.EOL) + os.EOL);
  return [{ path: '.gitignore', reason: `git dışı: ${missing.join(', ')}` }];
}

export function reconcile(keelRoot, target, { dryRun = false } = {}) {
  const tools = toolSurfaces(target, { dryRun });
  return [
    ...tools,
    ...ignores(target, dryRun, tools.map((c) => c.path)),
    ...makeHooksExecutable(target, { dryRun }).map((p) => ({ path: p, reason: 'çalıştırılabilir (git hook)' })),
  ];
}
