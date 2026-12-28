// mode.test.mjs — proje modu (mode.mjs), keşif görüşmesi (discover.mjs), mobil algılama ve skill başlık standardı.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadModes, resolveMode, validateMode } from '../scripts/lib/mode.mjs';
import { openQuestions, readDecisions, recordDecisions } from '../scripts/lib/discover.mjs';
import { projectProfile } from '../scripts/lib/profile.mjs';
import { detectPacks } from '../scripts/lib/packs.mjs';
import { checkSkillFrontmatter, toStandardFrontmatter } from '../scripts/lib/skill-frontmatter.mjs';
import { workflowProfile } from '../scripts/lib/project-workflow.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const put = (root, rel, text = '') => { const a = path.join(root, rel); mkdirSync(path.dirname(a), { recursive: true }); writeFileSync(a, text); };
function withTmp(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-mode-'));
  try { return fn(tmp); } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}
function mobileProject(root) {
  put(root, 'pubspec.yaml', 'name: app\n');
  put(root, 'lib/main.dart', 'void main() {}\n');
  put(root, 'android/app/build.gradle.kts', 'plugins {}\n');
  put(root, 'android/app/src/main/AndroidManifest.xml', '<manifest/>\n');
  put(root, 'ios/Runner/AppDelegate.swift', 'import UIKeel\n');
  mkdirSync(path.join(root, 'ios/Runner.xcodeproj'), { recursive: true });
  put(root, 'agent.config.json', JSON.stringify({ kind: 'project', name: 'app' }, null, 2) + '\n');
}

test('Keel’deki her mod tanımı geçerli; generic ve üç arketip var', () => {
  const modes = loadModes(keel);
  for (const id of ['generic', 'desktop-delphi', 'web-fullstack', 'mobile-flutter']) assert.ok(modes[id], id);
  for (const m of Object.values(modes)) assert.deepEqual(validateMode(m), [], m.id);
});

test('Flutter + Android + iOS projesi mobile-app türü, flutter/kotlin/swift paketi ve mobile-flutter modu alır', () => withTmp((root) => {
  mobileProject(root);
  const prof = projectProfile(root);
  assert.equal(prof.projectKind, 'mobile-app');
  assert.equal(prof.primaryStack, 'flutter');
  const packs = detectPacks(root);
  for (const p of ['flutter', 'kotlin', 'swift']) assert.ok(packs.includes(p), p);
  const r = resolveMode(root, { keelRoot: keel });
  assert.equal(r.id, 'mobile-flutter');
  assert.equal(r.source, 'detected');
}));

test('künyedeki mod algılananı ezer; bilinmeyen mod algılanana düşer', () => withTmp((root) => {
  mobileProject(root);
  put(root, 'agent.config.json', JSON.stringify({ kind: 'project', mode: 'web-fullstack' }));
  assert.equal(resolveMode(root, { keelRoot: keel }).id, 'web-fullstack');
  put(root, 'agent.config.json', JSON.stringify({ kind: 'project', mode: 'yok-boyle' }));
  const r = resolveMode(root, { keelRoot: keel });
  assert.equal(r.id, 'mobile-flutter');
  assert.equal(r.unknownChoice, 'yok-boyle');
}));

test('iş akışı profili modun rollerini ve kapılarını içerir', () => withTmp((root) => {
  mobileProject(root);
  mkdirSync(path.join(root, 'modes'));
  for (const f of ['generic', 'mobile-flutter']) writeFileSync(path.join(root, 'modes', `${f}.json`), readFileSync(path.join(keel, 'modes', `${f}.json`)));
  const wf = workflowProfile(root, 'flutter', projectProfile(root));
  assert.equal(wf.mode, 'mobile-flutter');
  for (const r of ['android', 'ios', 'platform-review']) assert.ok(wf.roles.includes(r), r);
  assert.ok(wf.gates.some((g) => g.id === 'mode-flutter-test' && g.stages[0] === 'Review' && g.command === 'flutter test'));
}));

test('keşif: açık sorular, kim seçti kaydı, geçersiz seçenek reddi, tekrar yazmaz', () => withTmp((root) => {
  mobileProject(root);
  const opts = { keelRoot: keel };
  const first = openQuestions(root, opts);
  assert.equal(first.mode, 'mobile-flutter');
  assert.equal(first.open.length, 3);
  assert.throws(() => recordDecisions(root, { decidedBy: 'user', answers: { 'platform-order': 'windows' } }, opts), /geçersiz seçenek/);
  assert.throws(() => recordDecisions(root, { decidedBy: 'biri', answers: {} }, opts), /decidedBy/);
  assert.deepEqual(recordDecisions(root, { decidedBy: 'user', answers: { 'platform-order': 'android' } }, opts), ['platform-order']);
  assert.deepEqual(recordDecisions(root, { decidedBy: 'agent', answers: { 'store-policy': { value: 'sideload', note: 'ilk deneme' } } }, opts), ['store-policy']);
  assert.deepEqual(recordDecisions(root, { decidedBy: 'user', answers: { 'platform-order': 'android' } }, opts), [], 'aynı karar tekrar yazılmaz');
  const d = readDecisions(root);
  assert.deepEqual(d['platform-order'], { value: 'android', decidedBy: 'user' });
  const after = openQuestions(root, opts);
  assert.deepEqual(after.open.map((q) => q.id), ['permission-model']);
  assert.deepEqual(after.agentDecided, ['store-policy']);
  const log = readFileSync(path.join(root, 'docs/decisions.md'), 'utf8');
  assert.match(log, /Önce Android \(önerilen\)/);
  assert.match(log, /ajan — kullanıcıya sunulacak/);
  assert.match(log, /Gerekçe:\*\* ilk deneme/);
}));

test('SKILL.md başlığı: keel alanları metadata altına taşınır, satır sonu korunur; denetim standart dışını bulur', () => {
  const old = '---\r\nname: a-b\r\ndescription: "x"\r\nversion: 0.1.0\r\nupdated: 2026-01-01\r\nbased_on: y\r\n---\r\n\r\n# A\n';
  const next = toStandardFrontmatter(old);
  assert.equal(next, '---\r\nname: a-b\r\ndescription: "x"\r\nmetadata:\r\n  version: 0.1.0\r\n  updated: 2026-01-01\r\n  based_on: y\r\n---\r\n\r\n# A\n');
  assert.equal(toStandardFrontmatter(next), next, 'tekrar çalıştırılabilir');
  assert.deepEqual(checkSkillFrontmatter(next, 'a-b'), []);
  assert.match(checkSkillFrontmatter(old, 'a-b').join(), /version, updated, based_on/);
  assert.match(checkSkillFrontmatter(next, 'baska').join(), /klasör adıyla aynı değil/);
  assert.match(checkSkillFrontmatter('---\nname: A_B\ndescription: x\n---\n', 'A_B').join(), /standart dışı/);
});

test('thin profil: mod tanımı motordan gelir, step apply kapıları state içine işler', () => withTmp((root) => {
  put(root, 'keel.json', JSON.stringify({ schema: 1, kind: 'project', profile: 'thin', id: 't1', name: 't', slug: 't', keelVersion: '^0.59.0', vcs: 'git', stack: 'generic', sdlc: { enforce: true, since: '2026-01-01' } }));
  const r = resolveMode(root);
  assert.equal(r.id, 'generic', 'thin projede mod motor tanımlarından çözülmeli');
  assert.ok(r.mode?.gates?.length, 'mod kapıları boş');
}));
