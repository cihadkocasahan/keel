// doc-check.mjs — doküman gerçeklik ve kod-doküman senkron (drift) denetimi.
// Ajanın kodu değiştirip dokümanı unutmasını (geriden gelme) ya da diskte olmayan dosya adı yazmasını
// (hayali doküman) yakalar.
//
//   node scripts/kit.mjs doc-check [--root <proje>] [--strict]
//
// Çıkış: 0 TAMAM; --strict ile uyarı varsa 1. scripts/doc-check.ps1 bu modüle devreden ince sarmalayıcıdır.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { readText } from './util.mjs';

const isFile = (p) => { try { return statSync(p).isFile(); } catch { return false; } };
const lines = (s) => String(s).split(/\r\n|\n|\r/);

const CODE = /^(src|scripts|templates|\.agents|webui|frontend|src-tauri)\/|^(Cargo\.toml|package\.json|pyproject\.toml)$/;
const DOCS = /^(README\.md|CONTEXT\.md|CHANGELOG\.md|AGENTS\.md|docs\/|specs\/)/;
const REF = /`((?:\.?agents|scripts|src|docs|teams|templates|skills)\/[A-Za-z0-9_.\-/]+\.[A-Za-z0-9]+)`/g;
const PLACEHOLDER = /<|>|\*|NNN|example|foo|bar|baz|\/x\.|\/X\.|sessions\.json|sessions\.jsonl/i;
const KIT_ONLY = /^src\/|project-workflow\.json|teams\/project-delivery\/|docs\/index\.md|docs\/nasil-guncellenir\.md/i;

export function docCheck(root, { strict = false } = {}, log = console.log) {
  let warns = 0;
  const fails = 0;
  log(`doc-check: ${root}`);

  // 1) Kod değişti ama doküman güncellenmedi mi? (Git çalışma ağacı)
  if (existsSync(path.join(root, '.git'))) {
    const r = spawnSync('git', ['-C', root, 'status', '--porcelain'], { encoding: 'utf8' });
    const dirty = r.status === 0 ? lines(r.stdout).filter((l) => l.length > 3).map((l) => l.slice(3).trim()) : [];
    const code = dirty.filter((f) => CODE.test(f));
    const docs = dirty.filter((f) => DOCS.test(f));
    if (code.length && !docs.length) {
      log(`  [DRIFT] Kod/script degisti (${code.length} dosya) ama hicbir dokuman (CONTEXT/CHANGELOG/README/docs) guncellenmedi.`);
      warns++;
    }
  }

  // 2) Dokümanlardaki somut dosya yolu referansları diskte var mı?
  const docFiles = ['README.md', 'CONTEXT.md', 'AGENTS.md'].map((n) => path.join(root, n)).filter(isFile);
  try {
    docFiles.push(...readdirSync(path.join(root, 'docs'), { withFileTypes: true })
      .filter((d) => d.isFile() && d.name.toLowerCase().endsWith('.md'))
      .map((d) => d.name).sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
      .map((n) => path.join(root, 'docs', n)));
  } catch { /* docs/ yok */ }

  let kitRoot = false;
  try { kitRoot = JSON.parse(readText(path.join(root, 'agent.config.json'))).kind === 'kit'; } catch { /* künye yok */ }

  const checked = new Set();
  const broken = [];
  for (const file of docFiles) {
    let inFence = false;
    for (const line of lines(readText(file))) {
      if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; continue; }
      if (inFence) continue;
      // "varsa"/"yoksa" diyen satır isteğe bağlı yolu anar (verify R33 ile aynı kural).
      if (/\b(varsa|yoksa)\b/i.test(line)) continue;
      for (const m of line.matchAll(REF)) {
        const rel = m[1];
        if (PLACEHOLDER.test(rel)) continue;
        if (kitRoot && KIT_ONLY.test(rel)) continue;
        const key = `${path.basename(file)} -> ${rel}`;
        if (checked.has(key)) continue;
        checked.add(key);
        if (!existsSync(path.join(root, ...rel.split('/')))) broken.push(key);
      }
    }
  }
  if (broken.length) {
    for (const b of broken.slice(0, 15)) log(`  [HAYALI/KIRIK REF] ${b} (diskte yok)`);
    if (broken.length > 15) log(`  ... +${broken.length - 15} kirik referans`);
    warns += broken.length;
  } else {
    log(`  [OK] Somut dokuman dosya referanslari dogrulandi (${checked.size} kontrol).`);
  }

  // 3) mkdocs.yml varsa nav hedefleri docs_dir altında var mı?
  const mkdocs = path.join(root, 'mkdocs.yml');
  if (isFile(mkdocs)) {
    const mk = lines(readText(mkdocs));
    let docsDir = 'docs';
    for (const l of mk) {
      const m = /^\s*docs_dir:\s*(.+)$/i.exec(l);
      if (m) docsDir = m[1].trim().replace(/^["']+|["']+$/g, '');
    }
    const bad = [];
    let count = 0;
    for (const l of mk) {
      const m = /:\s*([A-Za-z0-9_.\-/]+\.md)\s*$/i.exec(l);
      if (!m) continue;
      count++;
      if (!isFile(path.join(root, docsDir, ...m[1].trim().split('/')))) bad.push(m[1].trim());
    }
    if (bad.length) {
      for (const b of bad) log(`  [MKDOCS KIRIK NAV] mkdocs.yml -> ${docsDir}/${b} (diskte yok)`);
      warns += bad.length;
    } else {
      log(`  [OK] mkdocs.yml nav hedefleri dogrulandi (${count} sayfa).`);
    }
  }

  if (strict && (warns > 0 || fails > 0)) {
    log(`doc-check: BASARISIZ (uyari=${warns}, hata=${fails})`);
    return 1;
  }
  log(`doc-check: TAMAM (uyari=${warns})`);
  return 0;
}

export function runDocCheckCli({ root, strict = false }) {
  if (!existsSync(root)) { console.error(`doc-check: Proje klasörü yok: ${root}`); return 1; }
  return docCheck(root, { strict });
}
