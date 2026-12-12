#!/usr/bin/env node
// kit.mjs — kitin tek giriş noktası. Tek bağımlılık: Node (>=18), npm paketi yok.
//
//   node scripts/kit.mjs verify [--root <klasör>] [--strict] [--compact]
//   node scripts/kit.mjs open [--root <klasör>] [--task "<görev>"] [--json]
//   node scripts/kit.mjs manifest [--profile lite|full] [--out <dosya>]
//   node scripts/kit.mjs lock --project <klasör> [--profile lite|full]
//   node scripts/kit.mjs status [--root <proje>] [--json]
//   node scripts/kit.mjs index [--root <klasör>] [--check] [--json]
//   node scripts/kit.mjs init "<Ad>" [--path <klasör>] [--stack ...] [--git] [--align]
//   node scripts/kit.mjs workflow-init --root <proje> [--stack generic]
//   node scripts/kit.mjs help
//
// PowerShell betikleri (scripts/*.ps1) geçiş süresince çalışmaya devam eder; taşınan
// komutlar burada aynı çıktı ve çıkış koduyla sunulur (0 geçti, 1 FAIL, 2 fark var).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runVerifyCli } from './lib/verify.mjs';
import { runOpenCli } from './lib/open.mjs';

// Kit kökünde çalışan komutlar (manifest, lock) projeye kopyalanmayan modülleri kullanır;
// bu yüzden yalnız çağrıldıklarında yüklenir.
const lazy = (mod, fn) => async (o) => (await import(mod))[fn](o);

const here = path.dirname(fileURLToPath(import.meta.url));
const defaultRoot = path.resolve(here, '..');

// PowerShell alışkanlığı da kabul edilir: -Root x / --root x, -Strict / --strict.
function parseArgs(argv) {
  const opts = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const m = a.match(/^--?([A-Za-z][\w-]*)(?:=(.*))?$/);
    if (!m) { opts._.push(a); continue; }
    const key = m[1].toLowerCase();
    if (m[2] !== undefined) opts[key] = m[2];
    else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('-')) opts[key] = argv[++i];
    else opts[key] = true;
  }
  return opts;
}

const COMMANDS = {
  verify: (o) => runVerifyCli({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, strict: !!o.strict, compact: !!o.compact }),
  open: (o) => runOpenCli({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, task: o.task ? String(o.task) : '', asJson: !!o.json }),
  manifest: (o) => lazy('./lib/manifest.mjs', 'runManifestCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, profile: o.profile ? String(o.profile) : 'lite', out: o.out ? path.resolve(String(o.out)) : '' }),
  lock: (o) => lazy('./lib/lock.mjs', 'runLockCli')({ kitRoot: defaultRoot, project: o.project ? path.resolve(String(o.project)) : '', profile: o.profile }),
  init: (o) => lazy('./lib/init.mjs', 'runInitCli')({ kitRoot: defaultRoot, name: o._[0] ?? o.name, target: o.path ? path.resolve(String(o.path)) : '', profile: o.profile ? String(o.profile) : 'lite', stack: o.stack ? String(o.stack) : 'auto', initGit: !!o.git, force: !!o.force, docs: !!o.docs, align: !!o.align }),
  'workflow-init': (o) => lazy('./lib/init.mjs', 'runWorkflowInitCli')({ kitRoot: defaultRoot, root: o.root ? path.resolve(String(o.root)) : '', stack: o.stack ? String(o.stack) : 'generic' }),
  index: (o) => lazy('./lib/index.mjs', 'runIndexCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, check: !!o.check, asJson: !!o.json, out: o.out ? String(o.out) : 'INDEX.md' }),
  status: (o) => lazy('./lib/lock.mjs', 'runStatusCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, asJson: !!o.json }),
  help: () => {
    console.log(`kullanım: node scripts/kit.mjs <komut> [seçenekler]

komutlar:
  open     oturum açılış raporu: Stack / Skill / Ekip / Mod / Eksik + denetim  (--root --task "<görev>" --json)
  verify   audit.rules kurallarını uygular  (--root <klasör> --strict --compact)
  init     [kit] yeni proje kurar: lite, etkileşimsiz  ("<Ad>" --path <klasör> --stack auto --git)
           --align: mevcut projeyi kayıpsız hizalar (proje malı korunur, .agents/kit-alignment.json)
  workflow-init [kit] projeye ekip ve kapı profilini yazar, varsa korur  (--root <proje> --stack generic)
  index    INDEX.md üretir; --check güncel mi (0 güncel, 1 bayat)  (--root <klasör> --check --json)
  status   projenin kit kilidine göre sapması: 0 temiz, 2 sapma, 1 kilit yok  (--root <proje> --json)
  manifest [kit] projeye yazılan dosyaların haritası + SHA-256  (--profile lite|full --out <dosya>)
  lock     [kit] projeye .agents/kit.lock.json yazar; kit dosyaları birebir aynı değilse yazmaz  (--project <klasör>)
  help     bu metin

Taşınmamış komutlar için scripts/*.ps1 kullanılır (bkz. AGENTS.md §3).`);
    return 0;
  },
};

const [cmd = 'help', ...rest] = process.argv.slice(2);
const fn = COMMANDS[cmd.toLowerCase()];
if (!fn) { console.error(`bilinmeyen komut: ${cmd}  (node scripts/kit.mjs help)`); process.exit(2); }
process.exit(await fn(parseArgs(rest)));
