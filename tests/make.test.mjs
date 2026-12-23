// make.test.mjs — üreticiler Node'da (kit.mjs new-skill, new-team, extend-skill, new-template,
// new-skills, new-kit, team): kökü hedef alır, kit standardındaki dosyaları yazar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { team } from '../scripts/lib/team.mjs';

const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(kit, 'scripts/kit.mjs');
const run = (args, cwd = kit) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd });

// Full proje kitin üreticilerini ve şablonlarını taşır; testler onun içinde üretir.
function withProject(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'kit-make-'));
  const root = path.join(tmp, 'p');
  try {
    const r = run(['init', 'P', '--profile', 'full', '--path', root, '--non-interactive']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    return fn(root, tmp);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

test('new-team üye tablosuyla, new-skill --team ekibe satır ekler', () => withProject((root) => {
  const t = run(['new-team', 'Teslim Ekibi', '--members', 'audit-triage,yok-skill', '--non-interactive', '--root', root]);
  assert.equal(t.status, 0, t.stdout + t.stderr);
  const teamFile = path.join(root, 'teams/teslim-ekibi/TEAM.md');
  assert.match(readFileSync(teamFile, 'utf8'), /\| audit-triage \| `skills\/audit-triage\/SKILL.md`/);
  assert.match(readFileSync(teamFile, 'utf8'), /\(skills\/yok-skill yok\)/);

  const s = run(['new-skill', 'Üye Bir', '--team', 'teslim-ekibi', '--non-interactive', '--root', root]);
  assert.equal(s.status, 0, s.stdout + s.stderr);
  assert.ok(existsSync(path.join(root, 'teams/teslim-ekibi/members/uye-bir/SKILL.md')));
  assert.match(readFileSync(teamFile, 'utf8'), /\| uye-bir \| `members\/uye-bir\/SKILL.md`/);
  assert.equal(run(['new-skill', 'Üye Bir', '--team', 'teslim-ekibi', '--non-interactive', '--root', root]).status, 1, 'var olan skill --force ister');
}));

test('extend-skill temel skillden türev yazar ve türünü kaydeder', () => withProject((root) => {
  const r = run(['extend-skill', 'audit-triage', 'Denetim Özel', '--delta=- yalnız bu projede', '--non-interactive', '--root', root]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const text = readFileSync(path.join(root, 'skills/denetim-ozel/SKILL.md'), 'utf8');
  assert.match(text, /^---\r?\nname: denetim-ozel\r?\n/);
  assert.match(text, /based_on: audit-triage/);
  assert.match(text, /- yalnız bu projede/);
  assert.equal((text.match(/^# /gm) ?? []).length, 1, 'temel skillin başlığı taşınmaz');
  // Proje türevi projenin kendi kütüğüne yazılır; skills.rules kitindir ve upgrade ile tazelenir.
  assert.match(readFileSync(path.join(root, '.agents/rules/skills.local.rules'), 'utf8'), /^denetim-ozel\tcapability\t/m);
}));

test('new-template briften şablon + şema yazar, künyeye ekler', () => withProject((root, tmp) => {
  const brief = path.join(tmp, 'olay.json');
  writeFileSync(brief, JSON.stringify({ id: 'olay', title: 'Olay raporu', output: 'docs/olay.md',
    meta: [{ id: 'DATE', prompt: 'Tarih', type: 'date' }],
    sections: [{ id: 'SUMMARY', heading: 'Özet', prompt: 'Ne oldu' }, { id: 'ACTIONS', heading: 'Aksiyonlar', prompt: 'Ne yapılacak', required: false }] }));
  const r = run(['new-template', brief, '--root', root]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const tpl = readFileSync(path.join(root, 'templates/olay.md'), 'utf8');
  assert.match(tpl, /<!-- @id:ACTIONS @required:false -->/);
  const schema = JSON.parse(readFileSync(path.join(root, '.agents/schemas/olay.json'), 'utf8'));
  assert.deepEqual(schema.questions.map((q) => q.id), ['DATE', 'SUMMARY', 'ACTIONS']);
  assert.ok(JSON.parse(readFileSync(path.join(root, 'agent.config.json'), 'utf8')).templates.includes('olay'));
  assert.equal(run(['new-template', brief, '--root', root]).status, 1, 'var olan şablon --force ister');
}));

test('new-skills paketten skill üretir, var olanı atlar', () => withProject((root) => {
  const r = run(['new-skills', 'rust-pack', '--destination', 'paket', '--non-interactive', '--root', root]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const pack = JSON.parse(readFileSync(path.join(kit, 'designer/briefs/rust-pack.json'), 'utf8'));
  assert.match(r.stdout, new RegExp(`Üretilen: ${pack.skills.length}`));
  const again = run(['new-skills', 'rust-pack', '--destination', 'paket', '--non-interactive', '--root', root]);
  assert.match(again.stdout, new RegExp(`Atlanan: ${pack.skills.length}`));
}));

test('team kapıları sırayla: önceki geçmeden sonraki geçmez, kırmızı komut adımı açmaz', () => withProject((root) => {
  const log = () => {};
  assert.equal(team(root, 'kit-gelistirme', { pass: 2, log }), 2);
  assert.equal(team(root, 'kit-gelistirme', { pass: 1, run: true, log, runner: () => ({ code: 3, out: 'kırmızı' }) }), 1);
  const ledger = () => JSON.parse(readFileSync(path.join(root, 'docs/team/kit-gelistirme.json'), 'utf8'));
  assert.equal(ledger().steps[0].status, 'failed');
  assert.equal(team(root, 'kit-gelistirme', { pass: 1, run: true, log, runner: () => ({ code: 0, out: '' }) }), 0);
  assert.equal(team(root, 'kit-gelistirme', { pass: 2, note: 'elle', log }), 0);
  assert.deepEqual(ledger().steps.slice(0, 3).map((s) => s.status), ['passed', 'passed', 'pending']);
}));

test('üçüncü kuşak: türeyen kitin ürünü kapılarıyla kurulur, denetimden geçer ve kendini ürün bilir', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'kit-kusak-'));
  try {
    const sub = path.join(tmp, 'alt-kit'), child = path.join(tmp, 'torun');
    let r = run(['new-kit', 'Alt Kit', '--destination', tmp, '--non-interactive']);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const files = JSON.parse(readFileSync(path.join(sub, 'payload/payload.json'), 'utf8')).lite.files;
    assert.deepEqual(Object.values(files).filter((f) => existsSync(path.join(kit, f)) && !existsSync(path.join(sub, f))), [], 'ürüne giden her kaynak türeyen kitte var');
    r = spawnSync(process.execPath, [path.join(sub, 'scripts/kit.mjs'), 'init', 'Torun', '--path', child, '--stack', 'ts', '--non-interactive'], { encoding: 'utf8', cwd: sub });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.ok(existsSync(path.join(child, '.githooks/commit-msg')));
    const card = (d) => JSON.parse(readFileSync(path.join(d, 'agent.config.json'), 'utf8'));
    assert.deepEqual([card(sub).kind, card(child).kind, card(child).sdlc.enforce], ['kit', 'project', true]);
    // Kimlik miras alınmaz: köken bir üst kuşaktır, aynı komut her kuşakta kendini doğru tanır (ADR 0044).
    assert.deepEqual([card(sub).parent.name, card(child).parent.name], ['Keel', 'Alt Kit']);
    const kim = (d, bin) => JSON.parse(spawnSync(process.execPath, [path.join(d, bin, 'kit.mjs'), 'kimlik', '--json'], { encoding: 'utf8', cwd: d }).stdout);
    const a = kim(sub, 'scripts'), b = kim(child, '.agents/bin');
    assert.deepEqual([a.kimlik.tur, a.kimlik.ad, a.durum], ['kit', 'Alt Kit', 'turetme']);
    assert.deepEqual([b.kimlik.tur, b.kimlik.ad, b.kimlik.koken.ad, b.durum], ['ürün', 'Torun', 'Alt Kit', 'sifirdan']);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('new-kit fabrika kopyası üretir (kind=kit)', () => withProject((root, tmp) => {
  const r = run(['new-kit', 'Veri Kiti', '--destination', path.join(tmp, 'kits'), '--non-interactive', '--root', root]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const target = path.join(tmp, 'kits/veri-kiti');
  const card = JSON.parse(readFileSync(path.join(target, 'agent.config.json'), 'utf8'));
  assert.equal(card.kind, 'kit');
  assert.ok(card.templates.includes('adr'));
  assert.ok(existsSync(path.join(target, 'scripts/kit.mjs')));
  assert.ok(existsSync(path.join(target, 'INDEX.md')));
  assert.ok(!existsSync(path.join(target, '.agents/kit.lock.json')), 'yerel dosya kopyalanmaz');
}));
