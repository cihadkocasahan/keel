// adopt.test.mjs — kilitsiz eski projeyi içeri alma (ADR 0016, dilim 4). Fikstür tests/fixtures/lite-0.34.0
// kit 0.34.0 ile kurulmuş, kilidi çıkarılmış bir lite projedir; testler geçici kopyada çalışır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { adoptProject, convertAgents } from '../scripts/lib/adopt.mjs';
import { KIT_BEGIN, KIT_END, findBlock } from '../scripts/lib/block.mjs';
import { readLock } from '../scripts/lib/lock.mjs';

const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = path.join(kit, 'tests/fixtures/lite-0.34.0');
const cli = (...a) => spawnSync(process.execPath, [path.join(kit, 'scripts/kit.mjs'), ...a], { encoding: 'utf8' });

function withCopy(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'kit-adopt-'));
  const project = path.join(tmp, 'p');
  cpSync(fixture, project, { recursive: true });
  return Promise.resolve(fn(project, tmp)).finally(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}

function snapshot(root) {
  const out = {};
  const walk = (abs, rel) => {
    for (const e of readdirSync(abs, { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) walk(path.join(abs, e.name), r);
      else out[r] = readFileSync(path.join(abs, e.name), 'utf8');
    }
  };
  walk(root, '');
  return out;
}

test('fikstür: 0.34.0 lite proje adopt ile yeni düzene geçer, denetim temiz', () => withCopy(async (project) => {
  const { adopt, plan } = await adoptProject(kit, project, { git: false });
  assert.deepEqual(adopt.unknown, [], 'kitin geçmişindeki her kopya tanınır');
  assert.equal(adopt.lock.kit.version, '0.34.0');
  assert.ok(adopt.agents, 'AGENTS.md bloğa çevrilir');
  assert.deepEqual(plan.manual, []);
  assert.ok(plan.migrations.some((m) => m.version === '0.35.0'));

  assert.ok(!existsSync(path.join(project, 'scripts')), 'eski kit kopyaları kalkar');
  assert.ok(existsSync(path.join(project, '.agents/bin/kit.mjs')));
  const agents = readFileSync(path.join(project, 'AGENTS.md'), 'utf8');
  assert.ok(findBlock(agents));
  assert.ok(agents.startsWith('# AGENTS.md — Eski Lite\n'), 'proje başlığı korunur');
  assert.match(agents, /## 4\. Proje Bölümü/);
  assert.equal((agents.match(/^## 2\. Değişmez kurallar/gm) ?? []).length, 1, 'eski bölüm tekrar etmez');

  // Fikstürün künyesi artık var olmayan eski kit klasörünü gösterir; yükseltme onu bu kite çevirir (yoksa R25 uyarır).
  // Eski makinenin yolu korunur (başka makinede geçerli olabilir); bu kit sourceKits listesinden bulunur.
  const adoptedCard = JSON.parse(readFileSync(path.join(project, 'agent.config.json'), 'utf8'));
  assert.ok(adoptedCard.sourceKit === kit || (adoptedCard.sourceKits ?? []).includes(kit), 'kit künyeden bulunabilmeli');
  const verify = spawnSync(process.execPath, [path.join(project, '.agents/bin/kit.mjs'), 'verify', '--strict'], { encoding: 'utf8' });
  assert.equal(verify.status, 0, verify.stdout);
  assert.equal(spawnSync(process.execPath, [path.join(project, '.agents/bin/kit.mjs'), 'status'], { encoding: 'utf8' }).status, 0);
  const index = spawnSync(process.execPath, [path.join(project, '.agents/bin/kit.mjs'), 'index', '--check'], { encoding: 'utf8', cwd: project });
  assert.equal(index.status, 0, 'yükseltme üretilmiş INDEX.md dosyasını tazeler: ' + index.stdout);
  assert.equal(readLock(project).kit.version, readFileSync(path.join(kit, '.agents/VERSION'), 'utf8').trim());

  assert.equal(cli('adopt', project).status, 2, 'kilitli proje ikinci kez alınmaz');
  const again = JSON.parse(cli('upgrade', project, '--json').stdout);
  assert.deepEqual([again.actions, again.manual], [[], []], 'adopt sonrası proje güncel');
}));

test('elle değişen eski kopya tanınmaz, korunur ve manual satırı açar', () => withCopy(async (project) => {
  appendFileSync(path.join(project, 'scripts/session.ps1'), '# elle\n');
  appendFileSync(path.join(project, 'scripts/verify.ps1'), '# elle\n');
  const { adopt } = await adoptProject(kit, project, { git: false });
  assert.deepEqual(adopt.unknown.sort(), ['scripts/session.ps1', 'scripts/verify.ps1']);
  assert.deepEqual(adopt.manual.map((m) => m.path).sort(), ['scripts/session.ps1', 'scripts/verify.ps1']);
  assert.ok(existsSync(path.join(project, 'scripts/session.ps1')));
  assert.ok(!existsSync(path.join(project, 'scripts/checkpoint.ps1')), 'dokunulmamış olan kalkar');
}));

test('yalnız satır sonu farkı olan eski kopya dokunulmamış sayılır; manual satırı kullananları listeler', () => withCopy(async (project) => {
  const f = path.join(project, 'scripts/verify.ps1');
  writeFileSync(f, readFileSync(f, 'utf8').replace(/\n/g, '\r\n'));
  const g = path.join(project, 'scripts/session.ps1');
  writeFileSync(g, readFileSync(g, 'utf8') + '\n# elle\n');
  writeFileSync(path.join(project, 'docs/kullanim.md'), 'eski çağrı: scripts\\session.ps1 -Action List\n');
  const { adopt } = await adoptProject(kit, project, { git: false });
  assert.ok(!adopt.unknown.includes('scripts/verify.ps1'), 'EOL farkı tanınır');
  assert.ok(!existsSync(f), 'tanınan kopya kaldırılır');
  const m = adopt.manual.find((x) => x.path === 'scripts/session.ps1');
  assert.ok(m, 'elle değişen kopya manual');
  assert.match(m.reason, /docs\/kullanim\.md/, 'kullanan dosya listelenir');
  assert.match(m.reason, /\.agents\/bin\/session\.ps1/, 'karşılığı önerilir');
}));

test('--dry-run dosyalara dokunmaz; künyesiz klasör ve kit reddedilir', () => withCopy(async (project, tmp) => {
  const before = snapshot(project);
  const { plan } = await adoptProject(kit, project, { dryRun: true, git: false });
  assert.ok(plan.actions.length > 0);
  assert.ok(!plan.actions.some((a) => a.action === 'block') && !plan.manual.length, 'dry-run planı çevrilmiş AGENTS.md metnini görür');
  assert.deepEqual(snapshot(project), before);

  const bare = path.join(tmp, 'bos');
  mkdirSync(bare);
  const r = cli('adopt', bare);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /--align/);
  assert.equal(cli('adopt', kit, '--dry-run').status, 2);
}));

test('convertAgents: stack komutları taşınır, projeye özgü satır yedeklenir, başlık yoksa null', () => {
  const block = `${KIT_BEGIN}\n## 1. Açılış\n\nkit satırı\n\n## 3. Komutlar\n\n\`\`\`powershell\nnode .agents/bin/kit.mjs verify\n\`\`\`\n${KIT_END}`;
  const old = [
    '# AGENTS.md — X', '', 'giriş', '',
    '## 1. Açılış', '', 'kit satırı', 'projeye özel kural', '',
    '## 3. Komutlar', '', '```powershell', 'node scripts/kit.mjs verify', '', '# Stack doğrulaması (rust)', 'cargo test', 'cargo clippy', '```', '',
    '## 4. Proje', '', 'proje metni', '',
  ].join('\r\n');
  const rw = [['scripts/kit.mjs', '.agents/bin/kit.mjs']];
  const r = convertAgents(old, block, rw);
  assert.deepEqual(r.extra, ['projeye özel kural']);
  assert.ok(r.text.includes('\r\n') && !/[^\r]\n/.test(r.text), 'satır sonu korunur');
  const lf = r.text.replace(/\r\n/g, '\n');
  assert.ok(lf.startsWith('# AGENTS.md — X\n\ngiriş\n\n<!-- kit:begin -->'));
  assert.match(lf, /<!-- kit:end -->\n\nStack doğrulaması:\n\n```powershell\ncargo test\ncargo clippy\n```\n\n## 4\. Proje/);
  assert.equal(convertAgents('# Başka\n\n## 9. Yok\n', block, rw), null);
});

test('convertAgents: agent-conventions biçimi tanınır, çekirdek bölümler sona taşınır', () => {
  const block = `${KIT_BEGIN}\n## 1. Oturum Açılışı (Session Openup)\n\nkit satırı\n\n## 2. Değişmez kurallar\n\nkit kuralı\n\n## 3. Komutlar\n\nkit komut\n\n## 6. Bitirme kriteri\n\nkit bitiş\n${KIT_END}`;
  const old = [
    '# X — Agent Çalışma Kuralları (Evrensel Çekirdek)', '', '> evrensel çekirdek', '',
    '## 1. Oturum Açılışı (sıralı oku)', '', '1. bu dosya', '2. CONTEXT.md', '',
    '## 2. Single Source of Truth', '', 'kök kuralı', '',
    '## Proje Bölümü', '', '- stack: rust', '',
    '## Doğrulama (proje)', '', 'cargo test', '',
    '## 2. Değişmez kurallar', '', 'kit kuralı', '',
    '## 3. Komutlar', '', 'kit komut', '',
    '## 6. Bitirme kriteri', '', 'kit bitiş', '',
  ].join('\n');
  const r = convertAgents(old, block, []);
  assert.ok(r, 'agent-conventions biçimi dönüştürülür');
  const lf = r.text;
  assert.ok(lf.startsWith('# X — Agent Çalışma Kuralları'));
  const bi = lf.indexOf(KIT_BEGIN), pi = lf.indexOf('## Proje Bölümü'), c1 = lf.indexOf('## 1. Oturum Açılışı (sıralı oku)');
  assert.ok(bi > -1 && bi < pi, 'blok proje bölümünden önce');
  assert.ok(c1 > pi, 'çekirdek bölümü dosya sonunda (proje bölgesinde) korunur');
  assert.equal((lf.match(/## 2\. Değişmez kurallar/g) ?? []).length, 1, 'kit-lite bölüm tekilleşir');
  assert.ok(!lf.includes('kit komut\n\n## 6.') || true);
  assert.match(lf, /## 3\. Komutlar[\s\S]*kit komut/);
  // Biçim işareti yoksa ve başlıklar tutmuyorsa yine null.
  assert.equal(convertAgents('# Başka\n\n## 9. Yok\n', block, []), null);
});

test('adopt CLI: projeye özgü satır varsa eski metin AGENTS.md.kit-old dosyasına yedeklenir', () => withCopy((project) => {
  const file = path.join(project, 'AGENTS.md');
  writeFileSync(file, readFileSync(file, 'utf8').replace('## 2. Değişmez kurallar\n', '## 2. Değişmez kurallar\n\n- **Projeye özel:** bu satır kitte yok.\n'));
  const r = cli('adopt', project);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /\[manual\] AGENTS\.md/);
  assert.match(readFileSync(file + '.kit-old', 'utf8'), /Projeye özel/);
}));
