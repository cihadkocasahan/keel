// doc-commands.test.mjs — belgelerin öğrettiği komut ve seçenek `help` metninde var mı; ürüne yazılan thin talimatı çalışıyor mu (Q-120).
import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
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
  assert.deepEqual(problems('`keel checkpoint -m "x"`\n`keel yokboyle`\n`keel queue add "a" --p P1`', 'x'), ['x:1 checkpoint -m', 'x:2 komut yok: yokboyle']);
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
