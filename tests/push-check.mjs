// push-check.mjs — gönderilecek commit'i temiz bir kopyada CI'ın hızlı kapılarından geçirir (.githooks/pre-push.local).
// Çalışma ağacına bakılmaz: commit'lenmemiş düzeltme yerelde yeşil, GitHub'da kırmızı verir (v0.63.1).
//   node tests/push-check.mjs [<commit>]     elle; verilmezse HEAD
//   … | node tests/push-check.mjs --stdin    git'in pre-push satırları; etiket ve dal silme atlanır
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Hook içinde git, GIT_DIR gibi değişkenleri miras bırakır; kopyadaki git komutları asıl depoya gitmesin.
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const run = (cwd, cmd, ...args) => spawnSync(cmd, args, { cwd, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const GATES = [['verify', '--strict'], ['index', '--check']];

export const pushedShas = (stdin) => [...new Set(stdin.split('\n').map((l) => l.trim().split(/\s+/))
  .filter(([, sha, ref]) => ref?.startsWith('refs/heads/') && !/^0+$/.test(sha)).map(([, sha]) => sha))];

export function checkCommit(root, commit) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-push-'));
  const copy = path.join(tmp, 'keel');
  try {
    for (const args of [['clone', '-q', '--shared', '--no-checkout', root, copy], ['-C', copy, 'checkout', '-q', '--detach', commit]]) {
      const r = run(root, 'git', ...args);
      if (r.status !== 0) return [`git ${args[0]}: ${r.stderr.trim()}`];
    }
    return GATES.flatMap((gate) => {
      const r = run(copy, process.execPath, 'scripts/keel.mjs', ...gate);
      return r.status === 0 ? [] : [`${gate.join(' ')}\n${(r.stdout + r.stderr).trim()}`];
    });
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const arg = process.argv[2] ?? 'HEAD';
  let failed = false;
  for (const sha of arg === '--stdin' ? pushedShas(readFileSync(0, 'utf8')) : [arg]) {
    const problems = checkCommit(root, sha);
    for (const p of problems) console.error(`[BLOCKED] push-check ${sha.slice(0, 7)}: ${p}`);
    if (problems.length) failed = true; else console.error(`[keel] push-check ${sha.slice(0, 7)}: verify ve index temiz`);
  }
  process.exitCode = failed ? 1 : 0;
}
