// docs-site.mjs — standart MkDocs doküman iskeleti, derleme ve canlı önizleme.
//
//   node scripts/kit.mjs docs-site init  [--root <proje>]
//   node scripts/kit.mjs docs-site build [--root <proje>] [--strict]
//   node scripts/kit.mjs docs-site serve [--root <proje>] [--port 8899]
//
// MkDocs bir Python aracıdır; kurulu değilse build uyarır (--strict ile 1), serve durur.
// scripts/docs-site.ps1 bu modüle devreden ince sarmalayıcıdır.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { docCheck } from './doc-check.mjs';
import { readText } from './util.mjs';

const fail = (message, exitCode = 1) => Object.assign(new Error(message), { exitCode });

const GUIDE = `# Dokümantasyon Güncelleme Rehberi

Kod veya kontrat değişikliği yapan her ajan ilgili \`docs/*.md\` sayfasını **aynı commit'te** günceller.

## Adımlar

1. Değişen modül/kontratın \`docs/\` altındaki ilgili sayfasını güncelle (yoksa \`mkdocs.yml\` \`nav:\` altına ekle).
2. Gerçeklik ve drift kontrolünü çalıştır:
   \`\`\`powershell
   .\\scripts\\doc-check.ps1 -Strict
   \`\`\`
3. MkDocs derlemesini doğrula:
   \`\`\`powershell
   .\\scripts\\docs-site.ps1 -Action Build
   \`\`\`
4. Canlı önizleme için:
   \`\`\`powershell
   .\\scripts\\docs-site.ps1 -Action Serve -Port 8899
   \`\`\``;

// mkdocs komutu: PATH'te mkdocs, yoksa python -m mkdocs.
export function findMkDocs() {
  const ok = (bin, args) => { const r = spawnSync(bin, args, { stdio: 'ignore' }); return !r.error && r.status === 0; };
  if (ok('mkdocs', ['--version'])) return { bin: 'mkdocs', prefix: [] };
  for (const py of ['python', 'python3']) if (ok(py, ['-m', 'mkdocs', '--version'])) return { bin: py, prefix: ['-m', 'mkdocs'] };
  return null;
}

export function docsInit(root, log = console.log) {
  const docsDir = path.join(root, 'docs');
  mkdirSync(docsDir, { recursive: true });
  let name = path.basename(root);
  try { const card = JSON.parse(readText(path.join(root, 'agent.config.json'))); if (card.name) name = String(card.name); } catch { /* künye yok */ }

  const files = [
    ['docs/index.md', `# ${name} — Dokümantasyon\n\nBu dokümantasyon \`mkdocs.yml\` üzerinden üretilir ve kod değişiklikleriyle eşzamanlı güncellenir.\n\n## Bölümler\n- [Nasıl Güncellenir?](nasil-guncellenir.md)\n- [Handoff](handoff.md)`],
    ['docs/nasil-guncellenir.md', GUIDE],
    ['mkdocs.yml', `site_name: ${name}\ndocs_dir: docs\nsite_dir: site\nnav:\n  - Ana Sayfa: index.md\n  - Nasıl Güncellenir: nasil-guncellenir.md`],
  ];
  for (const [rel, text] of files) {
    const file = path.join(root, rel);
    if (existsSync(file)) { log(`[korundu] ${rel}`); continue; }
    writeFileSync(file, text + os.EOL);
    log(`[eklendi] ${rel}`);
  }
  return 0;
}

export function docsBuild(root, { strict = false } = {}, log = console.log) {
  const yml = path.join(root, 'mkdocs.yml');
  if (!existsSync(yml)) throw fail(`mkdocs.yml bulunamadi (${root}). Once .\\scripts\\docs-site.ps1 -Action Init calistirin.`);
  if (existsSync(path.join(root, 'scripts/doc-check.ps1')) || existsSync(path.join(root, 'scripts/kit.mjs'))) {
    const code = docCheck(root, { strict }, log);
    if (code !== 0) return code;
  }
  const mk = findMkDocs();
  if (!mk) {
    log('[UYARI] mkdocs kurulu degil (pip install mkdocs mkdocs-material).');
    return strict ? 1 : 0;
  }
  const r = spawnSync(mk.bin, [...mk.prefix, 'build', '-f', yml, ...(strict ? ['--strict'] : [])], { stdio: 'inherit' });
  return r.status ?? 1;
}

export function docsServe(root, { port = 8899 } = {}) {
  const yml = path.join(root, 'mkdocs.yml');
  if (!existsSync(yml)) throw fail(`mkdocs.yml bulunamadi (${root}). Once .\\scripts\\docs-site.ps1 -Action Init calistirin.`);
  const mk = findMkDocs();
  if (!mk) throw fail('mkdocs kurulu degil. Kurulum: pip install mkdocs mkdocs-material');
  const r = spawnSync(mk.bin, [...mk.prefix, 'serve', '-f', yml, '-a', `127.0.0.1:${port}`], { stdio: 'inherit' });
  return r.status ?? 1;
}

export function runDocsSiteCli({ root, action, strict = false, port }) {
  try {
    if (!existsSync(root)) throw fail(`Proje klasörü yok: ${root}`);
    const a = String(action ?? '').toLowerCase();
    if (a === 'init') return docsInit(root);
    if (a === 'build') return docsBuild(root, { strict });
    if (a === 'serve') {
      const p = Number(port ?? 8899);
      if (!Number.isInteger(p) || p < 1 || p > 65535) throw fail('--port 1-65535 arasında bir sayı olmalı.', 2);
      return docsServe(root, { port: p });
    }
    throw fail('işlem init, build veya serve olmalı.', 2);
  } catch (e) {
    console.error(`docs-site: ${e.message}`);
    return e.exitCode ?? 1;
  }
}
