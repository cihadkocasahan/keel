// doc-commands.test.mjs — belgelerin öğrettiği komut ve seçenek `help` metninde var mı; ürüne yazılan thin talimatı çalışıyor mu (Q-120).
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { thinAgentsBlock } from '../scripts/lib/harness.mjs';
import { normalizeOpts } from '../scripts/lib/aliases.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(path.join(keel, f), 'utf8');
const run = spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), 'help', '--full'], { cwd: keel, encoding: 'utf8' });
const HELP = Object.fromEntries(run.stdout.split(/\n(?=  \S)/).map((x) => [x.trim().split(/\s+/)[0], x]));

// Canlı talimat: tarihçe (ADR, sprint, devir, defterler) o günün komutunu anlatır, taranmaz.
const DIRS = ['skills', 'teams', 'payload', 'templates', 'designer', 'mcp', '.agents/workflows', '.agents/roles', '.agents/personas', '.agents/adapters'];
const FILES = ['AGENTS.md', 'BOOTSTRAP.md', 'README.md', 'README.tr.md', 'docs/working-guide.md', 'docs/harness-runtime.md', 'docs/project-workflow.md', 'docs/how-to-update.md'];
function live() {
  const out = FILES.filter((f) => existsSync(path.join(keel, f)));
  const walk = (d) => { for (const e of readdirSync(path.join(keel, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (/\.(md|tpl)$/.test(e.name)) out.push(p); } };
  DIRS.filter((d) => existsSync(path.join(keel, d))).forEach(walk);
  return out;
}

// Kod parçası ya da kod bloğu satırı içindeki `keel <komut> …` çağrıları.
function problems(text, name) {
  const bad = [];
  text.split(/\r?\n/).forEach((line, i) => {
    for (const m of line.matchAll(/(?:keel\.mjs|`keel|^\s*keel) ([a-z][a-z-]*[a-z])(?![\w-])((?:(?!keel(?:\.mjs)? )[^`·])*)/g)) {
      const at = `${name}:${i + 1}`;
      if (!HELP[m[1]]) { bad.push(`${at} komut yok: ${m[1]}`); continue; }
      for (const f of m[2].split(/ -- |&&|#|;/)[0].matchAll(/(?<![\w-])--?[A-Za-z][\w-]*/g)) {
        if (!new RegExp(`${f[0]}(?![\\w-])`).test(HELP[m[1]])) bad.push(`${at} ${m[1]} ${f[0]}`);
      }
    }
  });
  return bad;
}

test('belgelerdeki her keel komutu ve seçeneği help metninde vardır', () => {
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(problems('`keel checkpoint --yok "x"`\n`keel yokboyle`\n`keel queue add "a" --p P1`', 'x'), ['x:1 checkpoint --yok', 'x:2 komut yok: yokboyle']);
  const files = live();
  assert.ok(files.length > 60, `${files.length} belge tarandı`);
  assert.deepEqual(files.flatMap((f) => problems(read(f), f)), []);
});

test('thin projeye yazılan talimat yalnız var olan seçenekleri öğretir; eski -m yazımı da mesajdır', () => {
  for (const vcs of ['git', 'none']) assert.deepEqual(problems(thinAgentsBlock({ name: 'x', id: 'x-1', keelVersion: '1.0.0', vcs }), vcs), []);
  assert.equal(normalizeOpts('checkpoint', { _: [], m: 'fix: a' }).message, 'fix: a');
  assert.equal(normalizeOpts('checkpoint', { _: [], m: 'eski', message: 'fix: a' }).message, 'fix: a');
  assert.equal(normalizeOpts('queue', { _: [], m: 'a' }).message, undefined);
});

test('conform bulgu türlerinin her biri uyum-denetimi tablosunda anlatılır', () => {
  const kinds = new Set([...read('scripts/lib/conform.mjs').matchAll(/kind: '([a-z0-9-]+)'/g)].map((m) => m[1]));
  const doc = read('skills/uyum-denetimi/SKILL.md');
  assert.ok(kinds.size > 5);
  assert.deepEqual([...kinds].filter((k) => !doc.includes(`| \`${k}\` |`)), []);
});

// ── Seçenek denetimi (Q-124, ADR 0055) ──
const cli = (cwd, ...a) => spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), ...a], { cwd, encoding: 'utf8', env: { ...process.env, KEEL_DELEGATED: '1' } });

test('<komut> --help yalnız yardım yazar: aktif iş kapanmaz, kayıt oluşmaz', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-help-'));
  try {
    cli(root, 'queue', 'add', 'iş', '--root', root); cli(root, 'queue', 'start', '--root', root);
    const file = path.join(root, '.agents/queue.md'), before = readFileSync(file, 'utf8');
    for (const h of ['--help', '-h']) {
      const r = cli(root, 'queue', 'done', '--root', root, h);
      assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /^ {2}queue /m);
    }
    assert.equal(readFileSync(file, 'utf8'), before);
    assert.match(cli(root, 'karar', '--help').stdout, /^ {2}decision /m, 'eski ad da yardım verir');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('tanınmayan seçenek: toplu yazan komut durur, öbürü uyarır; PowerShell yazımı tanınır', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'keel-flag-'));
  try {
    const stop = cli(root, 'upgrade', root, '--dry-rn');
    assert.equal(stop.status, 2); assert.match(stop.stderr, /tanınmayan seçenek: --dry-rn — hiçbir şey yazılmadı/);
    const warn = cli(root, 'queue', '--root', root, '--yok');
    assert.equal(warn.status, 0); assert.match(warn.stderr, /yok sayıldı: --yok/);
    const quiet = cli(root, 'queue', 'add', 'iş', '--root', root, '-DryRun');
    assert.equal(quiet.stderr, ''); assert.equal(existsSync(path.join(root, '.agents/queue.md')), false, '-DryRun yazmaz');
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('takma adlar: session --session-id kimliktir, sync --check yazmaz', () => {
  assert.equal(normalizeOpts('session', { _: ['heartbeat'], 'session-id': 'a-1' }).id, 'a-1');
  assert.equal(normalizeOpts('checkpoint', { _: [], 'session-id': 'a-1' })['session-id'], 'a-1');
  assert.deepEqual(normalizeOpts('sync', { _: [], check: true }), { _: [], 'dry-run': true });
});
