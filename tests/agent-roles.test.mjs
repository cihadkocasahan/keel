// agent-roles.test.mjs — Q-086: rol sözleşmesi enjeksiyonu, çoklu runtime alt ajan dosyaları,
// birleşik iş panosu (board) ve sürüm komutunun dosya üretimi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { agentFileBody, devinAgentFileBody, kiroAgentFileBody, antigravityAgentFileBody, roleBody, runAgentCli } from '../scripts/lib/agent.mjs';
import { runBoardCli } from '../scripts/lib/board.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function withTmp(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-ar-'));
  return Promise.resolve(fn(tmp)).finally(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}
const cli = (root, args, extra = {}) => {
  const out = [], err = [];
  const code = runAgentCli({ root, args, log: (l) => out.push(l), err: (l) => err.push(l), ...extra });
  return { code, out: out.join('\n'), err: err.join('\n') };
};

test('rol gövdesi proje .agents/roles öncelikli, motor fallback, yoksa boş', () => withTmp((root) => {
  mkdirSync(path.join(root, '.agents/roles'), { recursive: true });
  writeFileSync(path.join(root, '.agents/roles/ozel.md'), '# Özel rol\n');
  assert.equal(roleBody(root, 'ozel'), '# Özel rol');
  // Projede olmayan rol motordan (keel kökü) çözülür.
  const motor = roleBody(root, 'builder');
  assert.ok(motor.length > 20, 'motor rolü bulunmalı');
  assert.equal(roleBody(root, 'boyle-rol-yok'), '');
  assert.equal(roleBody(root, ''), '');
}));

test('ajan dosyası gövdeleri rol bölümünü enjekte eder', () => {
  const ortak = { name: 'arastirmaci', desc: 'araştırır', role: 'reviewer', roleText: 'İnceleme sözleşmesi' };
  for (const body of [agentFileBody, devinAgentFileBody, kiroAgentFileBody, antigravityAgentFileBody]) {
    const t = body(ortak);
    assert.match(t, /## Rol: reviewer/);
    assert.match(t, /İnceleme sözleşmesi/);
    assert.match(t, /name: arastirmaci/);
  }
  // Rolsüz çağrıda Rol bölümü olmaz.
  assert.doesNotMatch(agentFileBody({ name: 'x' }), /## Rol:/);
});

test('agent new --runtime: dört runtime dosya yolu, codex yalnız kayıt', () => withTmp((root) => {
  const beklenti = {
    'claude-code': '.claude/agents',
    devin: '.devin/agents',
    kiro: '.kiro/agents',
    antigravity: '.agents/agents',
  };
  for (const [rt, dir] of Object.entries(beklenti)) {
    const r = cli(root, ['new', `aj-${rt}`, '--runtime', rt, '--role', 'builder', '--desc', 'yapar']);
    assert.equal(r.code, 0, `${rt}: ${r.err}`);
    const f = path.join(root, dir, `aj-${rt}.md`);
    assert.ok(existsSync(f), `${dir} dosyası yazılmalı`);
    const t = readFileSync(f, 'utf8');
    assert.match(t, /## Rol: builder/, `${rt} rol bölümü`);
    assert.match(t, /yapar/);
  }
  // Mekanizması olmayan runtime: dosya yok, yetenek 'onerildi'.
  const c = cli(root, ['new', 'aj-codex', '--runtime', 'codex']);
  assert.equal(c.code, 0);
  assert.ok(!existsSync(path.join(root, '.codex')));
  const cap = JSON.parse(readFileSync(path.join(root, '.agents/capabilities.json'), 'utf8'));
  const kayit = JSON.stringify(cap);
  assert.match(kayit, /aj-codex/);
  assert.match(kayit, /onerildi/);
  // Bilinmeyen rol: hata, dosya yazılmaz.
  const y = cli(root, ['new', 'aj-yok', '--runtime', 'devin', '--role', 'olmayan-rol']);
  assert.equal(y.code, 2);
  assert.ok(!existsSync(path.join(root, '.devin/agents/aj-yok.md')));
}));

test('board: kuyruk, oturum, akış ve posta tek çıktıda', () => withTmp((root) => {
  mkdirSync(path.join(root, '.agents/sessions'), { recursive: true });
  writeFileSync(path.join(root, '.agents/queue.md'),
    '# Kuyruk\n\n## Aktif\n\n- [P1] Q-001 örnek iş · not deneme\n\n## Sırada\n\n<!-- öncelik -->\n\n- [P2] ikinci iş\n');
  writeFileSync(path.join(root, '.agents/sessions.json'), JSON.stringify({ schema: 1, sessions: [
    { id: 'ot-1', agent: 'devin', scope: ['src'], status: 'active', branch: 'b', stage: '', summary: '', next: '', startedAt: '', heartbeatAt: '', endedAt: '' },
  ] }));
  writeFileSync(path.join(root, '.agents/sessions/mail.jsonl'),
    JSON.stringify({ id: 'm1', from: 'a', to: '*', kind: 'note', status: 'new', body: 'selam' }) + '\n');
  const out = [];
  const code = runBoardCli({ root, log: (l) => out.push(l) });
  assert.equal(code, 0);
  const t = out.join('\n');
  assert.match(t, /İş panosu/);
  assert.match(t, /aktif Q-001 örnek iş/);
  assert.match(t, /sırada 1 iş/);
  assert.match(t, /Oturum : ot-1 · devin · src/);
  assert.match(t, /project-workflow\.json yok/);
  assert.match(t, /Posta  : 1 okunmamış/);
}));

test('board: boş projede de çökmeden özet basar', () => withTmp((root) => {
  const out = [];
  assert.equal(runBoardCli({ root, log: (l) => out.push(l) }), 0);
  const t = out.join('\n');
  assert.match(t, /aktif iş yok/);
  assert.match(t, /aktif oturum yok/);
  assert.match(t, /Posta  : 0 okunmamış/);
}));
