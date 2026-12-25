// rebuild.test.mjs — keel.mjs rebuild (eski rebuild-project.ps1) ve production-converge (eski production-converge.ps1).
// Geçici bir keel kopyasında tarifli bir proje kurar; tariften yeniden üretimi ve tekrar üretimin aynılığını sınar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { copyKeel } from '../scripts/lib/flow-test.mjs';
import { alignmentAnswers } from '../scripts/lib/alignment-test.mjs';
import { initFullProject } from '../scripts/lib/init-full.mjs';
import { rebuildProject, productionConverge, artifactHash } from '../scripts/lib/rebuild.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const quiet = () => {};

async function recipeKeel(tmp) {
  const root = copyKeel(keel, path.join(tmp, 'keel'));
  const proj = path.join(root, 'projects/tarif-demo');
  const recipe = path.join(proj, 'recipe');
  mkdirSync(recipe, { recursive: true });
  writeFileSync(path.join(recipe, 'project.json'), JSON.stringify({ ...alignmentAnswers('2026-12-12'), PROJECT_NAME: 'Tarif Demo' }, null, 2));
  const r = await initFullProject(root, { name: 'Tarif Demo', target: proj, answers: path.join(recipe, 'project.json'), nonInteractive: true, log: quiet });
  assert.equal(r.fail, 0);
  writeFileSync(path.join(recipe, 'prd.json'), JSON.stringify({
    PROJECT_NAME: 'Tarif Demo', OWNER: 'Test', DATE: '2026-12-12', PROBLEM: 'Tekrar üretim sınanır.', USERS: '- Keel bakımcısı',
    SUCCESS: '- Aynı tarif aynı çıktı', SCOPE_IN: '- Tarif', SCOPE_OUT: '- Ürün kodu', FR_LIST: '- FR1: üret', NFR_LIST: '- NFR1: deterministik',
    RISKS: '- Yok', OPEN_QUESTIONS: '- [?] (yok)',
  }, null, 2));
  writeFileSync(path.join(recipe, 'manifest.json'), JSON.stringify({
    name: 'Tarif Demo',
    documents: [{ schema: 'prd', answers: 'prd.json', out: 'docs/prd.md' }],
    skills: [{ from: 'quality-review', name: 'tarif-review', context: 'Tarif demo projesi', delta: 'Tarif çıktısını da denetle.' }],
    carry: ['src'],
  }, null, 2));
  mkdirSync(path.join(proj, 'src'), { recursive: true });
  writeFileSync(path.join(proj, 'src/main.txt'), 'kod\n');
  return { root, proj };
}

test('rebuild: plan, güvenlik, geçici hedefe ve yerinde yeniden üretim', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-rebuild-'));
  try {
    const { root, proj } = await recipeKeel(tmp);
    const plan = [];
    assert.equal(await rebuildProject(root, { project: 'projects/tarif-demo', dryRun: true }, (l) => plan.push(l)), 0);
    assert.ok(plan.some((l) => l.includes('fill : prd → docs/prd.md')));
    assert.ok(plan.some((l) => l.includes('taşı : src')));
    assert.equal(await rebuildProject(root, { project: 'projects/tarif-demo' }, quiet), 2, '--force olmadan yıkmaz');
    assert.equal(await rebuildProject(root, { project: 'projects/tarif-demo', target: 'projects/gercek', force: true }, quiet), 2, 'hedef _ ile başlamalı');

    assert.equal(await rebuildProject(root, { project: 'projects/tarif-demo', target: 'projects/_x', force: true }, quiet), 0);
    const x = path.join(root, 'projects/_x');
    assert.equal(readFileSync(path.join(x, 'src/main.txt'), 'utf8'), 'kod\n');
    assert.ok(existsSync(path.join(x, 'skills/tarif-review/SKILL.md')));
    assert.match(readFileSync(path.join(x, 'docs/prd.md'), 'utf8'), /Tekrar üretim sınanır/);
    assert.ok(existsSync(path.join(x, 'recipe/manifest.json')));
    rmSync(x, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });

    assert.equal(await rebuildProject(root, { project: 'projects/tarif-demo', force: true }, quiet), 0);
    assert.equal(readFileSync(path.join(proj, 'src/main.txt'), 'utf8'), 'kod\n', 'yerinde üretimde carry yedekten gelir');
    assert.ok(existsSync(path.join(proj, 'recipe/prd.json')));
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('production-converge: tarif yoksa atlar; iki tur aynı çıktı', async () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-prodconv-'));
  try {
    const empty = copyKeel(keel, path.join(tmp, 'bos'));
    const skip = [];
    assert.equal(await productionConverge(empty, {}, (l) => skip.push(l)), 0);
    assert.ok(skip.some((l) => l.includes('atlandı')));

    const { root, proj } = await recipeKeel(tmp);
    const before = artifactHash(proj);
    const lines = [];
    assert.equal(await productionConverge(root, { runs: 2 }, (l) => lines.push(l)), 0, lines.join('\n'));
    assert.ok(lines.some((l) => l.includes('OLGUN')));
    assert.ok(!existsSync(path.join(root, 'projects/_uretim-kontrol')), 'geçici klasör temizlenir');
    assert.equal(artifactHash(proj), before, 'kaynak proje değişmez');
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
