// open.test.mjs — `keel.mjs open` skill seçimi ve rapor alanları (PowerShell gerekmez).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { matchSkills, discoverSkills, open, formatOpen } from '../scripts/lib/open.mjs';

const sk = (name, description) => ({ name, description, scope: 'global', file: '' });

test('başka stack adını taşıyan skill aday olmaz', () => {
  const m = matchSkills([sk('rust-patterns', 'Rust idioms, unlike python')], { stack: 'py', task: 'python test' });
  assert.equal(m.length, 0);
});

test('stack ve görev sözcüğü eşleşen skill seçilir', () => {
  const m = matchSkills([sk('python-testing', 'pytest ile test yazımı'), sk('ui', 'arayüz')], { stack: 'py', task: 'order_total için test ekle' });
  assert.deepEqual(m.map((s) => s.name), ['python-testing']);
});

test('uyan yoksa rapor "Skill: yok" der, uydurmaz', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'keel-open-'));
  const home = mkdtempSync(path.join(os.tmpdir(), 'keel-home-'));
  try {
    mkdirSync(path.join(dir, '.agents/rules'), { recursive: true });
    writeFileSync(path.join(dir, '.agents/rules/audit.rules'), 'R01\tFAIL\tfile-exists\tAGENTS.md\t\tyok\n');
    writeFileSync(path.join(dir, 'AGENTS.md'), '# a\n');
    writeFileSync(path.join(dir, 'CONTEXT.md'), '# c\n- **Sıradaki adım:** testleri yaz\n\n## Açık sorular\n\n- [?] müşteri kim\n');
    writeFileSync(path.join(dir, 'agent.config.json'), JSON.stringify({ kind: 'project', profile: 'lite', stack: 'py', keelVersion: '0.0.0' }));
    const r = open(dir, { task: 'Dockerfile ekle', env: {}, home });
    assert.equal(r.stack, 'py');
    assert.equal(r.skills.matches.length, 0);
    assert.equal(r.openQuestions, 1);
    assert.equal(r.next, 'testleri yaz');
    const text = formatOpen(r);
    assert.match(text, /Stack: py \/ Skill: yok/);
    assert.match(text, /Eksik: 1 açık soru/);
    assert.match(text, /Denetim: verify TAMAM/);
  } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('bayat aktif oturum open raporunda karar istemiyle listelenir (Q-007)', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'keel-open-'));
  const home = mkdtempSync(path.join(os.tmpdir(), 'keel-home-'));
  try {
    mkdirSync(path.join(dir, '.agents/rules'), { recursive: true });
    writeFileSync(path.join(dir, '.agents/rules/audit.rules'), 'R01\tFAIL\tfile-exists\tAGENTS.md\t\tyok\n');
    writeFileSync(path.join(dir, 'AGENTS.md'), '# a\n');
    writeFileSync(path.join(dir, 'CONTEXT.md'), '# c\n');
    writeFileSync(path.join(dir, 'agent.config.json'), JSON.stringify({ kind: 'project', profile: 'lite', stack: 'py', keelVersion: '0.0.0' }));
    const old = new Date(Date.now() - 10 * 3600e3).toISOString();
    const now = new Date().toISOString();
    writeFileSync(path.join(dir, '.agents/sessions.json'), JSON.stringify({ schema: 1, sessions: [
      { id: 'bayat-1', agent: 'devin', scope: ['src'], stage: 'build', status: 'active', startedAt: old, heartbeatAt: old, branch: '-', summary: '', next: '', endedAt: '' },
      { id: 'taze-1', agent: 'claude', scope: ['docs'], status: 'active', startedAt: now, heartbeatAt: now, branch: '-', summary: '', next: '', endedAt: '' },
    ] }));
    const r = open(dir, { env: {}, home });
    assert.equal(r.stale.length, 1, 'yalnız bayat oturum');
    assert.equal(r.stale[0].id, 'bayat-1');
    assert.equal(r.stale[0].scope[0], 'src');
    const text = formatOpen(r);
    assert.match(text, /Bayat oturum: 1/);
    assert.match(text, /bayat-1 \| devin/);
    assert.match(text, /session resume --id/);
    assert.match(text, /session release --id/);
  } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('aynı ad iki dizinde varsa proje skill kazanır', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'keel-open-'));
  const home = mkdtempSync(path.join(os.tmpdir(), 'keel-home-'));
  try {
    for (const [base, desc] of [[path.join(dir, 'skills'), 'proje sürümü'], [path.join(home, '.agents/skills'), 'global sürüm']]) {
      mkdirSync(path.join(base, 'x'), { recursive: true });
      writeFileSync(path.join(base, 'x', 'SKILL.md'), `---\nname: x\ndescription: "${desc}"\n---\n`);
    }
    const all = discoverSkills(dir, home);
    assert.equal(all.length, 1);
    assert.equal(all[0].scope, 'proje');
  } finally { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('ikincil stack paketi seçiliyse görevde anılan stack skill önerilir (rust + react)', () => {
  const all = [sk('rust-core', 'Idiyomatik Rust yazar'), sk('react-ui', 'React arayüz bileşeni yazar'), sk('typescript-core', 'TypeScript kodu yazar'), sk('python-testing', 'pytest')];
  const m = matchSkills(all, { stack: 'rust', task: 'portal Ajanlar ekranı React bileşeni', packs: ['base', 'rust', 'ts', 'react'] });
  assert.equal(m[0].name, 'react-ui');
  assert.ok(!m.some((s) => s.name === 'rust-core'), 'görev React diyorsa Rust skill bonusu almaz');
  assert.ok(!m.some((s) => s.name === 'python-testing'));
  const r = matchSkills(all, { stack: 'rust', task: 'ajan spool düzelt', packs: ['ts', 'react'] });
  assert.deepEqual(r.map((s) => s.name), ['rust-core']);
});

test('paket seçili değilse başka stack yine elenir', () => {
  const m = matchSkills([sk('react-ui', 'React arayüz bileşeni')], { stack: 'rust', task: 'React bileşeni' });
  assert.equal(m.length, 0);
});
