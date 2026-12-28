// project-skills.test.mjs — Keel’in ürettiği lite projede skill/türev/ekip üretimi (skill-uretici):
// proje kendi .agents/bin/keel.mjs'iyle üretir, keel standardında kalır, eski projeye upgrade ile ulaşır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { upgradeProject } from '../scripts/lib/upgrade.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const keelCli = path.join(keel, 'scripts/keel.mjs');
const node = (cli, args, cwd) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd });

async function withLite(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-pskill-'));
  const root = path.join(tmp, 'lp');
  try {
    const r = node(keelCli, ['init', 'Lite Proje', '--path', root, '--non-interactive'], keel);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return await fn(root, (args) => node(path.join(root, '.agents/bin/keel.mjs'), args, root));
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

const answers = (root, slug, title) => {
  const file = path.join(root, '.answers', `skill-${slug}.json`);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({
    SKILL_NAME: slug, TITLE: title, VERSION: '0.1.0', DATE: '2026-12-12',
    DESCRIPTION: 'Sürüm notunu projeye özel düzenle yazar.', WHEN: '- Sürüm çıkarken',
    INPUTS: '- Değişiklik listesi', STEPS: '1. Listeyi oku.\n2. Notu yaz.', OUTPUTS: '- Sürüm notu',
    CHECKLIST: '- [ ] Not yazıldı',
  }));
};

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('lite proje skill-uretici ve üretici modüllerini taşır', () => withLite((root) => {
  for (const rel of ['skills/skill-uretici/SKILL.md', '.agents/bin/lib/make.mjs', '.agents/bin/lib/team.mjs',
    '.agents/templates/skill.md', '.agents/templates/team.md', '.agents/schemas/skill.json', '.agents/schemas/team.json']) {
    assert.ok(existsSync(path.join(root, rel)), rel);
  }
  const skill = readFileSync(path.join(root, 'skills/skill-uretici/SKILL.md'), 'utf8');
  assert.match(skill, /\.agents\/bin\/keel\.mjs/, 'komutlar proje yoluna yazılır');
  assert.match(readFileSync(path.join(root, 'AGENTS.md'), 'utf8'), /skill-uretici/);
}));

test('projede new-skill, extend-skill, new-team, team çalışır; verify temiz kalır', () => withLite((root, run) => {
  answers(root, 'surum-notu', 'Sürüm Notu');
  let r = run(['new-skill', 'Sürüm Notu', '--non-interactive']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(existsSync(path.join(root, 'skills/surum-notu/SKILL.md')));

  r = run(['extend-skill', 'quality-review', 'Proje İnceleme', '--delta=- yalnız bu projede', '--non-interactive']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const derived = readFileSync(path.join(root, 'skills/proje-inceleme/SKILL.md'), 'utf8');
  assert.match(derived, /based_on: quality-review/);
  // quality-review lite projede de var (ADR 0020): temel projedeki kopyadır, Keel’e dönmez.
  assert.match(derived, /Temel: `skills\/quality-review\/SKILL\.md`/);
  assert.doesNotMatch(derived, /`scripts\//, 'keel yolları projede sarkmaz');

  const local = readFileSync(path.join(root, '.agents/rules/skills.local.rules'), 'utf8');
  assert.match(local, /^surum-notu\tcapability\t/m);
  assert.match(local, /^proje-inceleme\tcapability\t/m);

  r = run(['new-team', 'Teslim', '--members', 'surum-notu,proje-inceleme', '--non-interactive']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(existsSync(path.join(root, 'teams/teslim/TEAM.md')));
  r = run(['team', 'teslim']);
  assert.equal(r.status, 0, r.stdout + r.stderr);

  r = run(['verify', '--strict']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
}));

test('briften üreticiler projede reddedilir', () => withLite((root, run) => {
  const r = run(['new-template', 'yok-brif', '--non-interactive']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /yalnız keel kökünde/);
}));

test('eski lite proje upgrade ile skill-uretici ve üreticileri alır', () => withLite(async (root) => {
  const lockFile = path.join(root, '.agents/keel.lock.json');
  const lock = JSON.parse(readFileSync(lockFile, 'utf8'));
  for (const rel of ['skills/skill-uretici/SKILL.md', '.agents/bin/lib/make.mjs', '.agents/templates/skill.md']) {
    rmSync(path.join(root, rel));
    delete lock.files[rel];
  }
  writeFileSync(lockFile, JSON.stringify(lock, null, 2) + '\n');
  const plan = await upgradeProject(keel, root, { git: false });
  const added = plan.actions.filter((a) => a.action === 'add').map((a) => a.path);
  for (const rel of ['skills/skill-uretici/SKILL.md', '.agents/bin/lib/make.mjs', '.agents/templates/skill.md']) {
    assert.ok(added.includes(rel), rel);
    assert.ok(existsSync(path.join(root, rel)), rel);
  }
}));

test('lite proje sprint planlar: sprint-plan, şablon ve şema gelir, docs/sprint-NNN.md üretilir', () => withLite((root, run) => {
  for (const rel of ['skills/sprint-plan/SKILL.md', '.agents/templates/sprint.md', '.agents/schemas/sprint.json']) {
    assert.ok(existsSync(path.join(root, rel)), rel);
  }
  const skill = readFileSync(path.join(root, 'skills/sprint-plan/SKILL.md'), 'utf8');
  assert.doesNotMatch(skill, /@profile:full|skills\/spec-to-slices/, 'full bölümleri lite skill\'den çıkar');
  assert.match(readFileSync(path.join(root, 'AGENTS.md'), 'utf8'), /keel\.mjs fill sprint/);

  const ans = path.join(root, '.answers/sprint-001.json');
  mkdirSync(path.dirname(ans), { recursive: true });
  writeFileSync(ans, JSON.stringify({
    SPRINT_NO: '001', GOAL: 'Giriş sayfası çalışır', DATE: '2026-12-12', SCOPE: '- D1 — giriş formu',
    CAPACITY: '- 1 dilim, S, 1 dal', GATES: '- `npm test` → yeşil', DEMO: '- `npm start` → giriş sayfası açılır',
  }));
  let r = run(['ask', 'sprint', '--answers', '.answers/sprint-001.json', '--non-interactive']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  r = run(['fill', 'sprint', '--answers', '.answers/sprint-001.json', '--out', 'docs/sprint-001.md']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(readFileSync(path.join(root, 'docs/sprint-001.md'), 'utf8'), /^# Sprint — 001 · Giriş sayfası çalışır/m);
  r = run(['verify', '--strict']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
}));
