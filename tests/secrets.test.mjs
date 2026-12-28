// sir.test.mjs — commit'e giren sır (R7): bilinen anahtar biçimleri her projede durur, örnek değerler geçer.
// Örnek anahtarlar parçalardan kurulur; bu dosyanın kendisi taramaya takılmaz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { findSecrets, privateNames, stagedSecrets } from '../scripts/lib/secrets.mjs';
import { runAdimCli } from '../scripts/lib/step.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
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

test('sağlayıcıların diğer biçimleri ve bitişik yazım da bulunur', () => {
  const up = 'QWERTYUIOPASDFGH';
  for (const [ad, v] of Object.entries({
    awsGecici: ['AS', 'IA', 'Q3EGR7T5YU2WXC4V'].join(''), awsRakamsiz: ['AK', 'IA', up].join(''),
    slackApp: ['xa', 'pp-1-', mix].join(''), slackYenileme: ['xo', 'xe-1-', mix].join(''), slackWebhook: ['https://hooks.slack', '.com/services/T0AB12CD3/B0AB12CD3/', mix].join(''),
    gitlabRunner: ['gl', 'rt-', mix.slice(0, 20)].join(''), googleIstemci: ['GOC', 'SPX-', mix].join(''), googleErisim: ['ya', '29.', mix].join(''),
    stripeWebhook: ['wh', 'sec_', mix].join(''), natsHesap: ['SA', 'ABCDEFGHJKMNPQRSTUVWXYZ234567ABCDEFGHJKMNPQRSTUVWXYZ2345'.slice(0, 56)].join(''),
    kucukHarfliSk: ['sk', '-', 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6'].join(''),
    kisaSk: ['sk', '-', 'aB3dE5-H7jK9mN1_Q3sT5v'].join(''), yoneticiSk: ['sk', '-admin-', 'aB3dE5-H7jK9mN1_Q3sT5v'].join(''),
    githubUygulama: ['gh', 's_12345_', 'ey', 'J', mix, '.', mix].join(''), slackAkis: ['https://hooks.slack', '.com/workflows/T0AB12CD3/A0AB12CD3/', mix].join(''),
    unicodeKacis: `\\u0022${samples.github}`, jsonIcinde: `"x\\n${samples.github}"`, adresIcinde: `%20${samples.github}`, altCizgili: `token_${samples.github}`,
  })) assert.equal(findSecrets(v).length, 1, ad);
});

test('uzun ve tekrarlı satırda tarama kilitlenmez', () => {
  const t0 = process.cpuUsage(); // işlemci süresi: yüklü makinede duvar saati yanıltır
  for (const x of [`${['ey', 'J'].join('')}${'a'.repeat(30)}-`.repeat(12000), 'sk-'.repeat(100000), 'xoxb-'.repeat(60000), 'a'.repeat(1e6)]) findSecrets(x);
  const ms = process.cpuUsage(t0).user / 1000;
  assert.ok(ms < 3000, `${Math.round(ms)} ms`);
});

test('örnek değer, CSS sınıfı ve işaretli satır sır sayılmaz', () => {
  for (const s of [
    ['gh', 'p_', 'x'.repeat(36)].join(''),
    ['AK', 'IAIOSFODNN7EXAMPLE'].join(''),
    '.sk-fading-circle-animation-1 { color: red }', 'sk-loadingIndicator-item2x', 'sk-SK-2026-dictionary-data', ['gh', 'p_', 'X'.repeat(35), '1'].join(''),
    'process.env.GITHUB_TOKEN', ['gh', 'p_yourPersonalAccessTokenHere'].join(''), ['sk', '_test_yourSecretKeyGoesHere'].join(''), ['gl', 'pat-your-Personal-Access-Token'].join(''),
    'ghs_token_for_app_installation_id_2',
    `${samples.github} // gitleaks:allow`,
  ]) assert.deepEqual(findSecrets(s), [], s.slice(0, 12));
});

test('pre-commit: özel projede de sır durur; örnek dosya ve silinen satır geçer', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-sir-'));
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

test('git\'in ikili saydığı, yeniden adlandırılan ve okunamayan içerik de temiz sayılmaz', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-sir-git-'));
  const put = (f, x) => { writeFileSync(path.join(root, f), x); git(root, 'add', '-A'); };
  const only = (f) => { const h = stagedSecrets(root); assert.equal(h.length, 1, `${f}: ${h}`); assert.ok(h[0].startsWith(`${f}:`), h[0]); git(root, 'commit', '-qm', 'x'); };
  try {
    git(root, 'init', '-q');
    put('u16.txt', Buffer.from(`\ufeffK=${samples.github}\r\n`, 'utf16le')); only('u16.txt');
    put('ikili.json', Buffer.concat([Buffer.from([0, 1]), Buffer.from(samples.github)])); only('ikili.json');
    put('.gitattributes', '*.env -diff\n*.bin binary\n'); git(root, 'commit', '-qm', 'x');
    put('prod.env', `K=${samples.github}\n`); only('prod.env');
    put('.env.example', `K=${samples.github}\n`.repeat(3)); assert.deepEqual(stagedSecrets(root), []); git(root, 'commit', '-qm', 'x');
    git(root, 'mv', '.env.example', 'canli.txt'); assert.equal(stagedSecrets(root).length, 3); git(root, 'commit', '-qm', 'x');
    put('b.txt', `K=${samples.github}\n`);
    git(root, 'config', 'diff.algorithm', 'boyle-bir-sey-yok');
    assert.throws(() => stagedSecrets(root), /taranamadı/);
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('privateNames: kardeş ve proje olmayan kapsayıcının bir seviye altındaki iç içe projeleri yakalar', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-isim-'));
  try {
    const parent = path.join(tmp, 'parent');
    const root = path.join(parent, 'repo');
    mkdirSync(path.join(parent, 'kardes'), { recursive: true });
    writeFileSync(path.join(parent, 'kardes', 'agent.config.json'), JSON.stringify({ kind: 'project' }));
    mkdirSync(path.join(parent, 'kapsayici', 'icproje'), { recursive: true });
    writeFileSync(path.join(parent, 'kapsayici', 'icproje', 'agent.config.json'), JSON.stringify({ kind: 'project' }));
    mkdirSync(path.join(parent, 'kapsayici', 'node_modules', 'sahte'), { recursive: true });
    writeFileSync(path.join(parent, 'kapsayici', 'node_modules', 'sahte', 'agent.config.json'), JSON.stringify({ kind: 'project' }));
    mkdirSync(path.join(parent, '.gizli-proje'), { recursive: true });
    writeFileSync(path.join(parent, '.gizli-proje', 'agent.config.json'), JSON.stringify({ kind: 'project' }));
    mkdirSync(root, { recursive: true });
    const names = privateNames(root, { config: { gizli: { adlar: [], haric: [] } } });
    assert.ok(names.includes('kardes'));
    assert.ok(names.includes('icproje'), 'iç içe proje adı da listeye girer');
    assert.ok(!names.includes('kapsayici'), 'proje olmayan klasörün adı eklenmez');
    assert.ok(!names.includes('sahte'), 'node_modules altı taranmaz');
    assert.ok(!names.includes('.gizli-proje'), 'nokta klasörler taranmaz');
    assert.ok(!names.includes('repo'), 'kendi deposu eklenmez');
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('commit-oncesi: tarama yapılamıyorsa commit durur', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-sir-err-'));
  try {
    writeFileSync(path.join(root, 'agent.config.json'), JSON.stringify({ kind: 'project' })); // git deposu değil
    const lines = [];
    assert.equal(await runAdimCli({ root, _: ['commit-oncesi'], log: () => {}, err: (l) => lines.push(l) }), 1);
    assert.match(lines.join('\n'), /\[BLOCKED\] .*taranamadı/);
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('Node olmadan da hook özel anahtar başlığını durdurur', { skip: process.platform === 'win32' && !process.env.MSYSTEM && 'sh yok' }, () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-sir-sh-'));
  try {
    git(root, 'init', '-q');
    cpSync(path.join(keel, '.githooks'), path.join(root, '.githooks'), { recursive: true });
    for (const k of ['rsa', 'openssh', 'pkcs8']) {
      writeFileSync(path.join(root, 'k.txt'), samples[k] + '\n');
      git(root, 'add', 'k.txt');
      const r = spawnSync('sh', ['.githooks/pre-commit'], { cwd: root, encoding: 'utf8' });
      assert.equal(r.status, 1, k);
      assert.match(r.stdout, /gizli anahtar/, k);
    }
    git(root, 'config', 'color.ui', 'always');
    assert.equal(spawnSync('sh', ['.githooks/pre-commit'], { cwd: root, encoding: 'utf8' }).status, 1, 'renkli git çıktısı taramayı kör etmez');
    // Anahtarı silmek ve işaretli satır durmaz.
    git(root, 'commit', '-qm', 'x', '--no-verify');
    writeFileSync(path.join(root, 'k.txt'), `${samples.rsa} gitleaks:allow\n`);
    git(root, 'add', 'k.txt');
    const ok = spawnSync('sh', ['.githooks/pre-commit'], { cwd: root, encoding: 'utf8' });
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
