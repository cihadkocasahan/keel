// sir.test.mjs — commit'e giren sır (R7): bilinen anahtar biçimleri her projede durur, örnek değerler geçer.
// Örnek anahtarlar parçalardan kurulur; bu dosyanın kendisi taramaya takılmaz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { findSecrets, stagedSecrets } from '../scripts/lib/gizli.mjs';
import { runAdimCli } from '../scripts/lib/adim.mjs';

const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mix = 'aB3dE5gH7jK9mN1pQ3sT5vX7zA9cE1gH3jK5';
const samples = {
  github: ['gh', 'p_', mix].join(''),
  githubFine: ['github', '_pat_', mix].join(''),
  openai: ['sk', '-proj-', mix].join(''),
  anthropic: ['sk', '-ant-', mix].join(''),
  aws: ['AK', 'IA', 'Q3EGR7T5YU2WXC4V'].join(''),
  google: ['AI', 'za', mix].join(''),
  gitlab: ['gl', 'pat-', mix.slice(0, 20)].join(''),
  npm: ['np', 'm_', mix].join(''),
  slack: ['xo', 'xb-', '123456789012-', mix].join(''),
  stripe: ['sk', '_live_', mix].join(''),
  rsa: ['-----BEGIN RSA', 'PRIVATE KEY-----'].join(' '),
  openssh: ['-----BEGIN OPENSSH', 'PRIVATE KEY-----'].join(' '),
  pkcs8: ['-----BEGIN', 'PRIVATE KEY-----'].join(' '),
};
const git = (root, ...a) => { const r = spawnSync('git', ['-C', root, '-c', 'user.name=Ad', '-c', 'user.email=ad@example.com', ...a], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr); return r.stdout; };

test('bilinen anahtar biçimleri bulunur, değerin kendisi yazılmaz', () => {
  for (const [ad, v] of Object.entries(samples)) {
    const f = findSecrets(`const k = "${v}";`);
    assert.equal(f.length, 1, ad);
    if (v.length > 30 && !v.startsWith('---')) assert.ok(!JSON.stringify(f).includes(v), `${ad}: değer çıktıya yazılmaz`);
  }
});

test('örnek değer, CSS sınıfı ve işaretli satır sır sayılmaz', () => {
  for (const s of [
    ['gh', 'p_', 'x'.repeat(36)].join(''),
    ['AK', 'IAIOSFODNN7EXAMPLE'].join(''),
    '.sk-fading-circle-animation-1 { color: red }',
    'process.env.GITHUB_TOKEN',
    `${samples.github} // gitleaks:allow`,
  ]) assert.deepEqual(findSecrets(s), [], s.slice(0, 12));
});

test('pre-commit: özel projede de sır durur; örnek dosya ve silinen satır geçer', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'kit-sir-'));
  try {
    git(root, 'init', '-q');
    writeFileSync(path.join(root, 'agent.config.json'), JSON.stringify({ kind: 'project' }));
    mkdirSync(path.join(root, 'src'));
    writeFileSync(path.join(root, 'src/a.js'), `// giriş\n++ ek\nconst k = "${samples.github}";\n`);
    git(root, 'add', '.');
    const hit = stagedSecrets(root);
    assert.equal(hit.length, 1);
    assert.match(hit[0], /^src\/a\.js:3 /);
    const lines = [];
    const env = { ...process.env };
    process.env.KEEL_ALLOW_AGENT_COMMITTER = '1';
    try { assert.equal(await runAdimCli({ root, _: ['commit-oncesi'], log: (l) => lines.push(l), err: (l) => lines.push(l) }), 1); }
    finally { process.env = env; }
    assert.match(lines.join('\n'), /\[BLOCKED\] sır: src\/a\.js:3/);
    git(root, 'commit', '-qm', 'x');
    writeFileSync(path.join(root, 'src/a.js'), '// temiz\n');
    writeFileSync(path.join(root, '.env.example'), `K=${samples.github}\n`);
    git(root, 'add', '.');
    assert.deepEqual(stagedSecrets(root), []);
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('Node olmadan da hook özel anahtar başlığını durdurur', { skip: process.platform === 'win32' && !process.env.MSYSTEM && 'sh yok' }, () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'kit-sir-sh-'));
  try {
    git(root, 'init', '-q');
    cpSync(path.join(kit, '.githooks'), path.join(root, '.githooks'), { recursive: true });
    for (const k of ['rsa', 'openssh', 'pkcs8']) {
      writeFileSync(path.join(root, 'k.txt'), samples[k] + '\n');
      git(root, 'add', 'k.txt');
      const r = spawnSync('sh', ['.githooks/pre-commit'], { cwd: root, encoding: 'utf8' });
      assert.equal(r.status, 1, k);
      assert.match(r.stdout, /gizli anahtar/, k);
    }
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
