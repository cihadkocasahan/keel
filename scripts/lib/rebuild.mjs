// rebuild.mjs — bir projeyi kendi recipe/ tarifinden sıfırdan yeniden üretir (eski rebuild-project.ps1)
// ve "sil → üret → doğrula" hattını tekrarlayıp çıktının aynı olduğunu kanıtlar (eski production-converge.ps1).
//   node scripts/keel.mjs rebuild <projects/proje> [--target projects/_x] [--force] [--dry-run]
//   node scripts/keel.mjs production-converge [--project projects/proje] [--runs 2] [--scratch projects/_uretim-kontrol] [--keep]
// rebuild çıkışı: 0 yeniden üretildi ve kapılar yeşil · 1 FAIL · 2 kullanım hatası.
// production-converge: 0 olgun · 1 FAIL · 2 kararsız (çıktı değişti) ya da tarif yok.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { readText, stamp } from './util.mjs';
import { initFullProject } from './init-full.mjs';
import { extendSkill } from './make.mjs';
import { alignmentTest } from './alignment-test.mjs';

const fail = (message, exitCode = 1) => Object.assign(new Error(message), { exitCode });
const inside = (parent, child) => {
  const rel = path.relative(parent, child);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
};
const posix = (p) => p.replace(/\\/g, '/');
const WORKFLOW_RECIPES = '.devin/workflows';

// Klasörü hedefin içine değil, hedefin kendisine kopyalar (iç içe kopya üretmez: teams/teams).
function copyCarry(from, to) {
  mkdirSync(path.dirname(to), { recursive: true });
  cpSync(from, to, { recursive: true, force: true });
}

// Projenin kendi keel.mjs'ini koşturur; çıktı log'a akar.
function runProjectKeel(project, args, log) {
  const r = spawnSync(process.execPath, [path.join(project, 'scripts/keel.mjs'), ...args], { cwd: project, encoding: 'utf8' });
  for (const line of `${r.stdout ?? ''}${r.stderr ?? ''}`.split(/\r?\n/)) if (line.trim()) log(line);
  return r.status ?? 1;
}

export function readRecipe(srcAbs) {
  const manifestPath = path.join(srcAbs, 'recipe/manifest.json');
  if (!existsSync(manifestPath)) return null;
  const manifest = JSON.parse(readText(manifestPath));
  // carry: cevaplarla üretilemeyen ama projenin parçası olan yollar (kod, test, araç); kaynaktan birebir taşınır.
  const carry = (manifest.carry ?? []).filter(Boolean).map(String);
  // Proje tarifleri paylaşılır; çalıştırma kayıtları yerel .agentwork altında kalır.
  const covered = carry.some((c) => ['.devin', WORKFLOW_RECIPES].includes(posix(c.trim()).replace(/\/+$/, '')));
  if (!covered && existsSync(path.join(srcAbs, WORKFLOW_RECIPES)) && statSync(path.join(srcAbs, WORKFLOW_RECIPES)).isDirectory()) carry.push(WORKFLOW_RECIPES);
  return { manifest, carry, documents: manifest.documents ?? [], skills: manifest.skills ?? [] };
}

export async function rebuildProject(keelRoot, { project, target = '', force = false, dryRun = false } = {}, log = console.log) {
  if (!project) throw fail('Kullanım: node scripts/keel.mjs rebuild <projects/proje> [--target projects/_x] [--force] [--dry-run]', 2);
  const projectsRoot = path.join(keelRoot, 'projects');
  const srcAbs = path.resolve(keelRoot, project);
  if (!existsSync(srcAbs)) throw fail(`Proje yok: ${srcAbs}`);
  if (!inside(projectsRoot, srcAbs)) throw fail(`Tarif yalnız projects/ altındaki bir projeden okunur: ${srcAbs}`);

  let buildAbs = srcAbs;
  if (target) {
    buildAbs = path.resolve(keelRoot, target);
    if (!inside(projectsRoot, buildAbs)) throw fail(`Üretim yeri projects/ altında olmalı: ${buildAbs}`);
    if (!path.basename(buildAbs).startsWith('_')) {
      log(`GÜVENLİK: --target yalnız "_" ile başlayan geçici klasör olabilir (hedef: ${path.basename(buildAbs)}).`);
      log('  Gerçek projeyi yeniden üretmek için --target vermeden --force kullan.');
      return 2;
    }
    if (buildAbs === srcAbs) throw fail('--target ile proje aynı olamaz.');
  }

  const recipe = readRecipe(srcAbs);
  if (!recipe) throw fail(`Tarif yok: ${path.join(srcAbs, 'recipe/manifest.json')} — bu proje yeniden üretilemez. Önce tarifi yaz.`);
  const { manifest, carry, documents, skills } = recipe;
  const cardPath = path.join(srcAbs, 'agent.config.json');
  if (existsSync(cardPath)) {
    const kind = JSON.parse(readText(cardPath)).kind;
    if (kind !== 'project') throw fail(`kind=${kind} — yalnız proje kopyası yeniden üretilir`);
  }
  if (!String(manifest.name ?? '').trim()) throw fail('Tarifte "name" alanı yok.');

  log('');
  log(`rebuild: ${buildAbs}`);
  if (buildAbs !== srcAbs) log(`  tarif : ${srcAbs}`);
  log(`  plan  : ${documents.length} doküman · ${skills.length} skill`);

  if (dryRun) {
    log('');
    log('Plan (hiçbir şey silinmedi):');
    log(`  1. yedek: ${path.join(os.tmpdir(), 'rebuild-baseline-*')}`);
    log(`  2. sil  : ${buildAbs}`);
    log(`  3. init : keel.mjs init "${manifest.name}" --profile full (recipe/project.json)`);
    for (const d of documents) log(`  4. fill : ${d.schema} → ${d.out}`);
    for (const s of skills) log(`  5. skill: ${s.from} → ${s.name}`);
    for (const c of carry) log(`  6. taşı : ${c}`);
    log('  7. kapı : index + verify --strict + alignment-test --audit-only');
    if (!carry.length && existsSync(path.join(srcAbs, 'src'))) log('  UYARI: tarif kod taşımıyor (carry boş) — src/ yeniden üretilmez.');
    return 0;
  }
  if (!force) {
    log('');
    log('YIKICI İŞLEM: hedef klasörün içeriği silinip tariften yeniden üretilecek.');
    log('  Onaylamak için: --force');
    return 2;
  }
  for (const c of carry) {
    const rel = c.trim();
    if (path.isAbsolute(rel) || rel.includes('..')) throw fail(`carry yolu proje köküne göreli olmalı: ${rel}`);
  }

  const when = stamp();
  const slug = path.basename(buildAbs);
  const baseline = path.join(os.tmpdir(), `rebuild-baseline-${slug}-${when}`);
  const recipeTmp = path.join(os.tmpdir(), `rebuild-recipe-${slug}-${when}`);
  if (existsSync(buildAbs)) cpSync(buildAbs, baseline, { recursive: true });
  const carrySource = buildAbs === srcAbs ? baseline : srcAbs;
  cpSync(path.join(srcAbs, 'recipe'), recipeTmp, { recursive: true });
  log(`  yedek : ${baseline}`);

  // Klasörün kendisini silmek Windows'ta kilitlenebilir (editör/MCP süreci tutar); içeriği silmek yeter.
  // Kabuk her zaman var olsun: init mevcut klasörü doldurur, ad slug'ı gerçek projeyle çakışmaz.
  if (existsSync(buildAbs)) for (const name of readdirSync(buildAbs)) rmSync(path.join(buildAbs, name), { recursive: true, force: true });
  mkdirSync(buildAbs, { recursive: true });
  log('  içerik silindi (klasör kabuğu korunur)');

  // init, CONTEXT/AGENTS içindeki ADR ve proje skill bağlantılarını (R33) ve skill türünü (R24) denetler:
  // hedefler init'ten önce yerinde olmalı.
  for (const c of carry) {
    const rel = c.trim();
    if (!/^(docs[/\\]adr|skills[/\\]|\.agents[/\\]rules[/\\]skills\.local\.rules$)/.test(rel)) continue;
    const from = path.join(carrySource, rel);
    if (existsSync(from)) { copyCarry(from, path.join(buildAbs, rel)); log(`  init öncesi taşındı: ${rel}`); }
  }

  let init;
  try { init = await initFullProject(keelRoot, { name: String(manifest.name), target: buildAbs, answers: path.join(recipeTmp, 'project.json'), nonInteractive: true, log }); }
  catch (e) { throw fail(`init FAIL: ${e.message}`); }
  if (init.fail) throw fail('init FAIL (denetim)');
  cpSync(recipeTmp, path.join(buildAbs, 'recipe'), { recursive: true });

  for (const d of documents) {
    mkdirSync(path.dirname(path.join(buildAbs, String(d.out))), { recursive: true });
    const code = runProjectKeel(buildAbs, ['fill', String(d.schema), '--answers', path.join(recipeTmp, String(d.answers)), '--out', String(d.out)], log);
    if (code !== 0) throw fail(`fill ${d.schema} FAIL (exit ${code})`);
  }
  for (const s of skills) {
    try {
      await extendSkill(keelRoot, String(s.from), String(s.name), { project: buildAbs, context: String(s.context ?? ''), delta: String(s.delta ?? ''), nonInteractive: true, force: true, log });
    } catch (e) { throw fail(`extend-skill ${s.name} FAIL: ${e.message}`); }
  }

  // Tarifin taşıdığı kod/test/araç yolları: init onları üretemez, kaynaktan kopyalanır.
  for (const c of carry) {
    const rel = c.trim();
    if (!rel) continue;
    const from = path.join(carrySource, rel);
    if (!existsSync(from)) { log(`UYARI: carry: kaynakta yok, atlandı → ${rel}`); continue; }
    copyCarry(from, path.join(buildAbs, rel));
    log(`  taşındı: ${rel}`);
  }
  // Aynı projenin yerel yürütme kayıtlarını koru; test kopyasına taşıma.
  if (buildAbs === srcAbs) {
    const runs = path.join(baseline, '.agentwork/workflow-runs');
    if (existsSync(runs)) copyCarry(runs, path.join(buildAbs, '.agentwork/workflow-runs'));
  }

  runProjectKeel(buildAbs, ['index'], () => {});
  const verifyCode = runProjectKeel(buildAbs, ['verify', '--strict'], log);
  const alignLines = [];
  const alignCode = alignmentTest(keelRoot, { project: buildAbs, auditOnly: true }, (l) => alignLines.push(l));
  const alignFails = alignLines.filter((l) => l.startsWith('[FAIL]'));
  const alignVerdict = alignCode !== 0 || alignFails.length ? `FAIL (${alignFails.length})` : 'TAMAM';
  for (const l of alignFails) log(`  ${l}`);

  log('');
  log(`  yedek : ${baseline}`);
  log(`  verify: exit ${verifyCode} · hizalama: ${alignVerdict}`);
  if (verifyCode !== 0 || alignVerdict !== 'TAMAM') { log('REBUILD: FAIL'); return 1; }
  log('REBUILD: TAMAM — proje tariften yeniden üretildi, kapılar yeşil.');
  return 0;
}

// Karşılaştırma kümesi: üretilen içerik. Zaman damgası taşıyanlar (agent.config.json, INDEX.md, PROJE.md)
// dışarıda — determinizm iddiası içerik hakkındadır.
const FILES = ['AGENTS.md', 'CONTEXT.md', 'CHANGELOG.md', 'README.md', 'docs/handoff.md', 'docs/prd.md', 'docs/sprint-001.md', '.agents/rules/skills.local.rules'];

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.isFile()) out.push(p);
  }
  return out;
}

export function artifactHash(base) {
  const files = FILES.map((f) => path.join(base, f)).filter((f) => existsSync(f));
  files.push(...walk(path.join(base, 'specs')).filter((f) => f.endsWith('.md')));
  const skillsDir = path.join(base, 'skills');
  if (existsSync(skillsDir)) for (const s of readdirSync(skillsDir)) {
    const f = path.join(skillsDir, s, 'SKILL.md');
    if (existsSync(f)) files.push(f);
  }
  const sha = (b) => createHash('sha256').update(b).digest('hex').toUpperCase();
  const lines = files.map((f) => `${posix(path.relative(base, f))}:${sha(readFileSync(f))}`).sort();
  return sha(Buffer.from(lines.join('\n'), 'utf8'));
}

export async function productionConverge(keelRoot, { project = '', runs = 2, scratch = 'projects/_uretim-kontrol', keep = false } = {}, log = console.log) {
  // --project verilmezse projects/ altındaki ilk tarifli proje alınır; hiç yoksa ölçülecek şey yoktur.
  if (!project) {
    const projects = path.join(keelRoot, 'projects');
    const found = existsSync(projects)
      ? readdirSync(projects, { withFileTypes: true }).filter((e) => e.isDirectory() && existsSync(path.join(projects, e.name, 'recipe/manifest.json'))).map((e) => e.name).sort()
      : [];
    if (!found.length) { log('ÜRETİM: atlandı — projects/ altında tarifli (recipe/manifest.json) proje yok.'); return 0; }
    project = `projects/${found[0]}`;
  }
  const srcAbs = path.resolve(keelRoot, project);
  if (!existsSync(path.join(srcAbs, 'recipe/manifest.json'))) { log(`Tarif yok: ${project}/recipe/manifest.json — önce tarif yaz.`); return 2; }
  const scratchAbs = path.resolve(keelRoot, scratch);

  const rows = [];
  const hashes = [];
  let verdict = 0;
  let lastFail = '';
  log('');
  log(`üretim kontrolü: ${project}`);
  log(`  geçici: ${scratchAbs}  · tur: ${runs}`);
  for (let i = 1; i <= runs; i++) {
    const started = Date.now();
    const lines = [];
    let code;
    try { code = await rebuildProject(keelRoot, { project, target: scratch, force: true }, (l) => lines.push(l)); }
    catch (e) { lines.push(`[FAIL] ${e.message}`); code = 1; }
    const secs = Math.round((Date.now() - started) / 100) / 10;
    let hash = '';
    if (code !== 0) {
      lastFail = lines.filter((l) => /FAIL/.test(l)).slice(0, 3).join(' | ');
      verdict = 1;
    } else {
      hash = artifactHash(scratchAbs);
      hashes.push(hash);
    }
    const state = code === 0 ? 'TAMAM' : 'FAIL';
    rows.push({ run: i, state, secs, hash: hash ? hash.slice(0, 12) : '-' });
    log(`  tur ${i}: ${state}  ${secs} sn  ${hash ? 'sha ' + hash.slice(0, 12) : ''}`);
    if (code !== 0) break;
  }
  if (verdict === 0 && hashes.length === runs && new Set(hashes).size !== 1) {
    verdict = 2;
    log('  KARARSIZ: aynı tariften farklı çıktı.');
  }
  log('');
  log('──── özet ────');
  for (const r of rows) log(`  tur ${r.run}: ${r.state.padEnd(6)} ${String(r.secs).padStart(5)} sn  sha ${r.hash}`);
  if (!keep) {
    rmSync(scratchAbs, { recursive: true, force: true });
    spawnSync(process.execPath, [path.join(keelRoot, 'scripts/keel.mjs'), 'index'], { cwd: keelRoot, encoding: 'utf8' });
    log('  geçici klasör temizlendi');
  } else log(`  korundu: ${scratchAbs}`);

  if (verdict === 0) { log(`ÜRETİM: OLGUN — ${runs} tur yeşil, çıktı birebir aynı.`); return 0; }
  if (verdict === 2) { log('ÜRETİM: KARARSIZ — aynı tarif farklı çıktı verdi; zaman damgası veya sıra bağımlılığı ara.'); return 2; }
  log(`ÜRETİM: FAIL — son hata: ${lastFail}`);
  return 1;
}

const str = (v) => (v && v !== true ? String(v) : '');
const int = (v, d) => (v === undefined || v === true ? d : Number.parseInt(String(v), 10) || d);

export async function runRebuildCli({ keelRoot, ...o }) {
  try {
    return await rebuildProject(keelRoot, { project: str(o.project) || (o._?.[0] ?? ''), target: str(o.target), force: !!o.force, dryRun: !!o['dry-run'] });
  } catch (e) { console.error(`rebuild: ${e.message}`); return e.exitCode ?? 1; }
}

export const runProductionConvergeCli = ({ keelRoot, ...o }) => productionConverge(keelRoot, {
  project: str(o.project) || (o._?.[0] ?? ''), runs: int(o.runs, 2), scratch: str(o.scratch) || 'projects/_uretim-kontrol', keep: !!o.keep,
});
