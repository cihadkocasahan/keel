// commands.test.mjs — .ps1 komutlarının node keel.mjs komutlarına çevrilmesi, uyum denetimi (conform) ve
// yükseltme sonrası denetim/onarım (ADR 0020). Fikstür tests/fixtures/lite-0.34.0 geçici kopyada çalışır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findPsCommands, retagFences, rewriteCommands, rewriteProjectCommands } from '../scripts/lib/commands.mjs';
import { conform } from '../scripts/lib/conform.mjs';
import { adoptProject } from '../scripts/lib/adopt.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = path.join(keel, 'tests/fixtures/lite-0.34.0');

function withCopy(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-cmd-'));
  const project = path.join(tmp, 'p');
  cpSync(fixture, project, { recursive: true });
  return Promise.resolve(fn(project, tmp)).finally(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}

test('PowerShell çağrıları node keel.mjs komutuna çevrilir', () => {
  const bin = '.agents/bin';
  const cases = [
    ['`.\\scripts\\verify.ps1 -Strict`', '`node .agents/bin/keel.mjs verify --strict`'],
    ['pwsh -NoProfile -File scripts/index.ps1 -Check', 'node .agents/bin/keel.mjs index --check'],
    ['& .\\scripts\\sync-context.ps1 -Mode close -Compact', 'node .agents/bin/keel.mjs context close --compact'],
    ['.\\scripts\\init-project.ps1 -Name "Demo" -Path "D:\\p" -Profile lite -Stack rust -InitGit -NonInteractive',
      'node .agents/bin/keel.mjs init "Demo" --path "D:/p" --profile lite --stack rust --git --non-interactive'],
    ['scripts/new-skill.ps1 -Name "Sürüm Notu" -Force', 'node .agents/bin/keel.mjs new-skill "Sürüm Notu" --force'],
    ['scripts/session.ps1 -Action start -Scope docs', 'node .agents/bin/keel.mjs session start --scope docs'],
  ];
  for (const [from, to] of cases) assert.equal(rewriteCommands(from, { bin }), to, from);
  // Başka Keel’in önekli yolu korunur: <keel>/scripts/keel.mjs
  assert.equal(rewriteCommands('<keel>/scripts/verify.ps1 -Strict'), 'node <keel>/scripts/keel.mjs verify --strict');
  // Düz dosya adı (komut değil) ve çevrilmiş metin değişmez: idempotent.
  const once = rewriteCommands('Koş: `scripts/verify.ps1`', { bin });
  assert.equal(rewriteCommands(once, { bin }), once);
});

test('JSON içinde kaçışlı yol ve kod çiti bozulmadan çevrilir', () => {
  const src = JSON.stringify({ steps: ['```powershell\n.\\scripts\\verify.ps1 -Strict\n```', 'sonra .\\scripts\\index.ps1 -Check'] });
  const out = rewriteCommands(src, { bin: 'scripts', json: true });
  const parsed = JSON.parse(out);
  assert.equal(parsed.steps[0], '```bash\nnode scripts/keel.mjs verify --strict\n```', 'PowerShell kalmayan çit bash olur');
  assert.equal(parsed.steps[1], 'sonra node scripts/keel.mjs index --check');
  assert.equal(retagFences('```powershell\nnode scripts/keel.mjs verify\n```'), '```bash\nnode scripts/keel.mjs verify\n```');
  assert.equal(retagFences('```powershell\n$env:X = 1\n```'), '```powershell\n$env:X = 1\n```', 'PowerShell sözdizimi kalırsa çit korunur');
  assert.deepEqual(findPsCommands('a `verify.ps1` b scripts/index.ps1'), ['verify', 'index']);
});

test('proje metinleri çevrilir; keel malı dosya ve AGENTS.md keel bloğu atlanır', () => withCopy((project) => {
  mkdirSync(path.join(project, 'skills/benim-isim'), { recursive: true });
  writeFileSync(path.join(project, 'skills/benim-isim/SKILL.md'), 'Kapı: `.\\scripts\\verify.ps1 -Strict`\n');
  writeFileSync(path.join(project, 'docs/handoff.md'), 'Kapanış: scripts/sync-context.ps1 -Mode close\n');
  const changed = rewriteProjectCommands(project, { skip: (rel) => rel === 'docs/handoff.md' });
  assert.ok(changed.includes('skills/benim-isim/SKILL.md'));
  assert.ok(!changed.includes('docs/handoff.md'), 'atlanan dosyaya dokunulmaz');
  assert.match(readFileSync(path.join(project, 'skills/benim-isim/SKILL.md'), 'utf8'), /node \.agents\/bin\/keel\.mjs verify --strict/);
  assert.deepEqual(rewriteProjectCommands(project, { skip: (rel) => rel === 'docs/handoff.md' }), [], 'ikinci çağrı boş');
}));

test('yükseltme eski keel .ps1 kopyalarını kaldırır, proje metnini çevirir, sonra denetler', () => withCopy(async (project) => {
  mkdirSync(path.join(project, 'skills/benim-isim'), { recursive: true });
  writeFileSync(path.join(project, 'skills/benim-isim/SKILL.md'), '---\nname: benim-isim\ndescription: "Projeye özgü iş; kapıları çalıştırır ve sonucu raporlar, yalnız bu projede kullanılır."\n---\n\n# Benim\n\nKapı: `.\\scripts\\verify.ps1 -Strict`\n');
  writeFileSync(path.join(project, 'docs/handoff.md'), readFileSync(path.join(project, 'docs/handoff.md'), 'utf8') + '\nKapanış: `scripts/sync-context.ps1 -Mode close -Compact`\n');
  const { plan } = await adoptProject(keel, project, { git: false });
  assert.ok(!existsSync(path.join(project, 'scripts')), 'eski scripts/*.ps1 ve _lib.ps1 kalkar');
  assert.ok(existsSync(path.join(project, '.agents/bin/verify.ps1')), 'Windows sarmalayıcısı yeni yerinde kalır');
  assert.equal(plan.check.fail, 0, JSON.stringify(plan.check.findings));
  assert.match(readFileSync(path.join(project, 'skills/benim-isim/SKILL.md'), 'utf8'), /`node \.agents\/bin\/keel\.mjs verify --strict`/);
  assert.match(readFileSync(path.join(project, 'docs/handoff.md'), 'utf8'), /`node \.agents\/bin\/keel\.mjs context close --compact`/);
  assert.deepEqual(conform(project).findings, [], 'yükseltilmiş proje uyumlu');
}));

test('conform uzun AGENTS.md proje bölümünü bildirir, keel bloğunu saymaz', () => withCopy(async (project) => {
  await adoptProject(keel, project, { git: false });
  const f = path.join(project, 'AGENTS.md');
  const base = readFileSync(f, 'utf8');
  assert.ok(!conform(project).findings.some((x) => x.kind === 'uzunluk'));
  writeFileSync(f, base + '\n' + '- uzun proje kuralı satırı\n'.repeat(400));
  const hit = conform(project).findings.find((x) => x.kind === 'uzunluk');
  assert.ok(hit && /docs\//.test(hit.message), JSON.stringify(hit));
}));

test('conform bulguları sınıflar, --fix güvenle onarılabileni onarır', () => withCopy(async (project) => {
  await adoptProject(keel, project, { git: false });
  writeFileSync(path.join(project, 'README.md'), '# P\n\nDoğrula: `.\\scripts\\verify.ps1 -Strict`\n');
  mkdirSync(path.join(project, 'scripts'));
  writeFileSync(path.join(project, 'scripts/verify.ps1'), '# eski kopya\n');
  writeFileSync(path.join(project, 'INDEX.md'), '# eski\n');
  const kinds = conform(project).findings.map((f) => f.kind).sort();
  assert.deepEqual(kinds, ['eski-kopya', 'index', 'ps1']);
  const cli = spawnSync(process.execPath, [path.join(project, '.agents/bin/keel.mjs'), 'conform', '--fix'], { encoding: 'utf8', cwd: project });
  assert.equal(cli.status, 2, cli.stdout + cli.stderr);
  assert.match(cli.stdout, /\[onarıldı\] ps1 README\.md/);
  assert.match(cli.stdout, /\[onarıldı\] index INDEX\.md/);
  assert.match(cli.stdout, /\[eski-kopya\] scripts\/verify\.ps1/);
  assert.match(readFileSync(path.join(project, 'README.md'), 'utf8'), /node \.agents\/bin\/keel\.mjs verify --strict/);
  rmSync(path.join(project, 'scripts'), { recursive: true });
  assert.equal(spawnSync(process.execPath, [path.join(project, '.agents/bin/keel.mjs'), 'conform'], { encoding: 'utf8', cwd: project }).status, 0);
}));

test('keel kökü uyumlu; open tarifi eksik projeye proje-tarifi önerir', () => withCopy(async (project) => {
  assert.deepEqual(conform(keel).findings, []);
  const index = readFileSync(path.join(keel, 'INDEX.md'), 'utf8');
  assert.match(index, /Otomatik üretildi: `node scripts\/keel\.mjs index`/, 'INDEX başlığı tek dilde');
  assert.match(index, /`node scripts\/keel\.mjs conform`/, 'Komutlar bölümü keel.mjs yardımından gelir');
  assert.doesNotMatch(index, /\.ps1`/, 'INDEX .ps1 komutu listelemez');
  await adoptProject(keel, project, { git: false });
  const run = () => spawnSync(process.execPath, [path.join(project, '.agents/bin/keel.mjs'), 'open'], { encoding: 'utf8', cwd: project, env: { ...process.env, AGENT_KIT_DIR: '', KEEL_HOME: '', KEEL_KIT_DIR: '' } });
  assert.match(run().stdout, /Proje tarifi: eksik — skills\/proje-tarifi\/SKILL\.md/);
  const card = path.join(project, 'agent.config.json');
  writeFileSync(card, JSON.stringify({ ...JSON.parse(readFileSync(card, 'utf8')), brief: { goal: 'deneme', recordedAt: '2026-12-12' } }, null, 2));
  assert.doesNotMatch(run().stdout, /Proje tarifi: eksik/);
}));
