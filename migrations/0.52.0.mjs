// 0.52.0 — kit → keel tam geçişi: iç tanım, dosya ve komut adları keel'e çevrildi.
// - Proje metinlerindeki keel tanımlayıcıları yeni adlara çevrilir: betik yolu (.agents/bin/kit.mjs,
//   scripts/kit.mjs), kilit (.agents/kit.lock.json), hizalama kaydı (.agents/kit-alignment.json),
//   AGENTS.md blok işaretleri (kit:begin/kit:end), skill/ekip/şablon/payload adları (kit-akis,
//   kit-yonetimi, kit-upgrade, kit-kurulum, kit-gelistirme, kit-agents, kit-server.mjs,
//   new-kit.ps1, sync-kit.ps1, kit-dev-team-pack) ve kalan `kit.mjs` geçişleri.
// - Skill/ekip adları yalnız tam profilde (ya da skills/keel-akis kuruluysa) çevrilir: lite projede
//   aynı adlı proje skill'i olabilir, dokunulmaz.
// - Lite audit.rules tohum dosyası olduğu için dosya tablosu yazmaz; R33 bilinen yolları yeni
//   kilit/hizalama adlarıyla genişletilir (0.39/0.43/0.44/0.45 ile aynı yöntem).
// - Tarih kayıtları (CHANGELOG, docs/adr, INDEX.md) bilerek taranmaz: eski ad orada doğruluk kaydıdır.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const description = 'kit → keel geçişi: proje metinleri yeni adlara çevrilir; R33 bilinen yolları genişler';

const TEXT_FILES = ['AGENTS.md', 'CONTEXT.md', 'README.md', 'README.en.md', 'README.tr.md', 'docs/handoff.md', '.agents/rules/audit.rules', '.agents/user-profile.md'];
const TEXT_DIRS = ['teams', 'skills', '.agents/adapters', '.agents/workflows', '.agents/rules'];
// docs/adr ve CHANGELOG taranmaz: oralardaki kit adı tarih kaydıdır, düzeltilmez.

function* mdFiles(target, dir) {
  const abs = path.join(target, dir);
  if (!existsSync(abs)) return;
  for (const e of readdirSync(abs, { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) yield* mdFiles(target, rel);
    else if (e.isFile() && e.name.toLowerCase().endsWith('.md')) yield rel;
  }
}

export function after({ target, dryRun, lock, has = () => false }) {
  const changed = [];
  const lite = (lock?.profile ?? 'lite') === 'lite';
  const fullSkills = has('skills/keel-akis/SKILL.md');
  const pairs = [
    ['.agents/bin/kit.mjs', '.agents/bin/keel.mjs'],
    ['scripts/kit.mjs', lite ? '.agents/bin/keel.mjs' : 'scripts/keel.mjs'],
    ['kit:begin', 'keel:begin'], ['kit:end', 'keel:end'],
    ['.agents/kit-alignment.json', '.agents/keel-alignment.json'],
    ['.agents/kit.lock.json', '.agents/keel.lock.json'],
    ['kit-agents', 'keel-agents'],
    ['kit-dev-team-pack', 'keel-dev-team-pack'],
    ['kit-server.mjs', 'keel-server.mjs'],
    ['new-kit', 'new-keel'], ['sync-kit', 'sync-keel'],
    ...(fullSkills ? [
      ['kit-akis', 'keel-akis'], ['kit-kurulum', 'keel-kurulum'],
      ['kit-upgrade', 'keel-upgrade'], ['kit-yonetimi', 'keel-yonetimi'],
      ['kit-gelistirme', 'keel-gelistirme'],
    ] : []),
    ['kit.mjs', 'keel.mjs'],
  ];
  const files = TEXT_FILES.map((p) => path.join(target, p)).filter((p) => existsSync(p) && statSync(p).isFile());
  for (const dir of TEXT_DIRS) for (const rel of mdFiles(target, dir)) files.push(path.join(target, rel));
  for (const file of [...new Set(files)]) {
    const text = readFileSync(file, 'utf8');
    let next = text;
    for (const [from, to] of pairs) next = next.split(from).join(to);
    if (next === text) continue;
    if (!dryRun) writeFileSync(file, next);
    changed.push(path.relative(target, file).split(path.sep).join('/'));
  }

  // R33 bilinen yollar: tohum audit.rules eski adları bilir; yeni üretilen metinler yeni adları anar.
  const rulesFile = path.join(target, '.agents/rules/audit.rules');
  if (existsSync(rulesFile)) {
    const text = readFileSync(rulesFile, 'utf8');
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    const known = ['.agents/keel-alignment.json', '.agents/kit-alignment.json', '.agents/keel.lock.json', '.agents/kit.lock.json'];
    let hit = false;
    const lines = text.split(/\r?\n/).map((l) => {
      const c = l.split('\t');
      if (c[0] !== 'R33' || c[2] !== 'path-refs' || c.length < 5) return l;
      const have = c[4].split(',').map((x) => x.trim()).filter(Boolean);
      const add = known.filter((x) => !have.includes(x));
      if (!add.length) return l;
      hit = true;
      c[4] = [...have, ...add].join(',');
      return c.join('\t');
    });
    if (hit) {
      if (!dryRun) writeFileSync(rulesFile, lines.join(eol));
      changed.push('.agents/rules/audit.rules (R33 bilinen yollar: keel/kit kilit ve hizalama)');
    }
  }
  return changed;
}
