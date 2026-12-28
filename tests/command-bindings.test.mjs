// baglar.test.mjs — komut bağları (ADR 0043): her komutun satırı var, gösterdiği skill ve kapı gerçek; liste bir kez çıkar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { steps } from '../scripts/lib/step.mjs';
import { BAGLAR, bind, checklist, readBag } from '../scripts/lib/command-bindings.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(path.join(keel, 'scripts/keel.mjs'), 'utf8');
const commands = [...src.slice(src.indexOf('const COMMANDS = {'), src.indexOf('\n};', src.indexOf('const COMMANDS = {'))).matchAll(/^ {2}'?([a-z][\w-]*)'?(?:: |\(\) ?\{|: *\()/gm)].map((m) => m[1]);

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('her komutun bağı var; bağ gerçek komutu, skill\'i, kontrol listesini ve kapıyı gösterir', () => {
  assert.ok(commands.length > 45, `komutlar okunamadı: ${commands.length}`);
  assert.deepEqual(commands.filter((c) => !BAGLAR[c]), [], 'bağı olmayan komut');
  assert.deepEqual(Object.keys(BAGLAR).map((k) => k.split(' ')[0]).filter((c) => !commands.includes(c)), [], 'olmayan komuta bağ');
  const gates = new Set(steps(keel).map((s) => s.id));
  for (const [k, b] of Object.entries(BAGLAR)) {
    assert.ok(Boolean(b.skill) !== Boolean(b.neden), `${k}: skill ya da neden, ikisi birden değil`);
    if (b.skill) assert.ok(existsSync(path.join(keel, 'skills', b.skill, 'SKILL.md')), `${k}: ${b.skill} yok`);
    if (b.skill && !b.sessiz) assert.ok(checklist(keel, b.skill).length, `${k}: ${b.skill} kontrol listesi boş`);
    for (const g of b.kapi ?? []) assert.ok(gates.has(g), `${k}: ${g} adımı yok`);
  }
});

test('adımların hepsi en az bir komuta bağlı', () => {
  const bound = new Set(Object.values(BAGLAR).flatMap((b) => b.kapi ?? []));
  const free = steps(keel).map((s) => s.id).filter((id) => !bound.has(id));
  assert.deepEqual(free, ['push', 'sunum'].filter((id) => free.includes(id)), 'yalnız git push ve sunum komutsuzdur');
});

function withRoot(fn) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-bag-'));
  try {
    writeFileSync(path.join(root, 'agent.config.json'), '{}');
    mkdirSync(path.join(root, 'skills/odak-sira'), { recursive: true });
    writeFileSync(path.join(root, 'skills/odak-sira/SKILL.md'), `<!-- @id:CHECKLIST @required:true -->\n${Array.from({ length: 9 }, (_, i) => `- [ ] madde ${i} ${'x'.repeat(300)}`).join('\n')}\n<!-- @end -->`);
    const call = (cmd, o, env = {}, rc = 0) => { const out = []; bind(root, cmd, o, { env: { ...env }, err: (x) => out.push(x) })(rc); return out; };
    return fn({ root, call });
  } finally { rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

test('kontrol listesi oturumda bir kez, kısa çıkar; json, hook ve iç çağrıda susar; iz kalır', () => withRoot(({ root, call }) => {
  const a = { CLAUDE_CODE_SESSION_ID: 'a' };
  assert.deepEqual(call('queue', { _: ['add'], json: true }, a), []);
  const first = call('queue', { _: ['add'] }, a);
  assert.match(first[0], /\[bağ\] queue → skills\/odak-sira/);
  assert.equal(first.length, 7);
  assert.ok(first.every((l) => l.length <= 170));
  assert.deepEqual(call('queue', { _: ['done'] }, a, 1), [], 'ikinci kullanımda susar');
  assert.equal(call('queue', { _: [] }, { CLAUDE_CODE_SESSION_ID: 'b' }).length, 7, 'yeni oturumda yeniden');
  call('open', { _: [], hook: true }, { CLAUDE_CODE_SESSION_ID: 'b' });
  assert.equal(call('queue', { _: [] }, { CLAUDE_CODE_SESSION_ID: 'b' }).length, 7, 'bağlam sıkışınca yeniden');
  assert.deepEqual(call('queue', { _: [] }, { CLAUDE_CODE_SESSION_ID: 'c', KEEL_BAG_IC: '1' }), []);
  assert.deepEqual(call('queue', { _: [] }, { CLAUDE_CODE_SESSION_ID: 'c', KEEL_BAG: '0' }), []);
  assert.match(call('talimat', { _: ['add'] }, a)[0], /sonraki: .*queue add/);
  assert.deepEqual(call('talimat', { _: ['add'] }, a, 1), [], 'başarısız komut sonraki adımı söylemez');
  const iz = readBag(root).iz;
  assert.deepEqual(iz.slice(0, 3).map((x) => [x.komut, x.rc]), [['queue add', 0], ['queue add', 0], ['queue done', 1]]);
}));

test('keel.mjs girişi bağı uygular; komutun stdout çıktısı değişmez', () => withRoot(({ root }) => {
  const env = { ...process.env, CLAUDE_CODE_SESSION_ID: 'z' };
  delete env.KEEL_BAG_IC; delete env.KEEL_BAG;
  const run = () => spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), 'queue', '--root', root], { encoding: 'utf8', env, input: '' });
  const r1 = run(), r2 = run();
  assert.match(r1.stderr, /\[bağ\] queue/);
  assert.doesNotMatch(r2.stderr, /\[bağ\]/);
  assert.equal(r1.stdout, r2.stdout);
}));
