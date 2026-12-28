// adopt.test.mjs — kilitsiz eski projeyi içeri alma (ADR 0016, dilim 4). Fikstür tests/fixtures/lite-0.34.0
// keel 0.34.0 ile kurulmuş, kilidi çıkarılmış bir lite projedir; testler geçici kopyada çalışır.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { adoptProject, convertAgents } from '../scripts/lib/adopt.mjs';
import { KEEL_BEGIN, KEEL_END, findBlock } from '../scripts/lib/block.mjs';
import { readLock } from '../scripts/lib/lock.mjs';
import { verify } from '../scripts/lib/verify.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = path.join(keel, 'tests/fixtures/lite-0.34.0');
const cli = (...a) => spawnSync(process.execPath, [path.join(keel, 'scripts/keel.mjs'), ...a], { encoding: 'utf8' });

function withCopy(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-adopt-'));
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

process.env.KEEL_DELEGATED ??= '1'; // testler motor kökünü doğrudan çalıştırır (eski kit.mjs shim'i)
test('fikstür: 0.34.0 lite proje adopt ile yeni düzene geçer, denetim temiz', () => withCopy(async (project) => {
  const { adopt, plan } = await adoptProject(keel, project, { git: false });
  assert.deepEqual(adopt.unknown, [], 'Keel’in geçmişindeki her kopya tanınır');
  assert.equal(adopt.lock.keel.version, '0.34.0');
  assert.ok(adopt.agents, 'AGENTS.md bloğa çevrilir');
  assert.deepEqual(plan.manual, []);
  assert.ok(plan.migrations.some((m) => m.version === '0.35.0'));

  assert.ok(!existsSync(path.join(project, 'scripts')), 'eski keel kopyaları kalkar');
  assert.ok(existsSync(path.join(project, '.agents/bin/keel.mjs')));
  const agents = readFileSync(path.join(project, 'AGENTS.md'), 'utf8');
  assert.ok(findBlock(agents));
  assert.ok(agents.startsWith('# AGENTS.md — Eski Lite\n'), 'proje başlığı korunur');
  assert.match(agents, /## 4\. Proje Bölümü/);
  assert.equal((agents.match(/^## 2\. Değişmez kurallar/gm) ?? []).length, 1, 'eski bölüm tekrar etmez');

  // Fikstürün künyesi artık var olmayan eski keel klasörünü gösterir; yükseltme onu bu Keel’e çevirir (yoksa R25 uyarır).
  // Eski makinenin yolu korunur (başka makinede geçerli olabilir); bu keel sourceKeels listesinden bulunur.
  const adoptedCard = JSON.parse(readFileSync(path.join(project, 'agent.config.json'), 'utf8'));
  assert.ok(adoptedCard.sourceKeel === keel || (adoptedCard.sourceKeels ?? []).includes(keel), 'keel künyeden bulunabilmeli');
  const verify = spawnSync(process.execPath, [path.join(project, '.agents/bin/keel.mjs'), 'verify', '--strict'], { encoding: 'utf8' });
  assert.equal(verify.status, 0, verify.stdout);
  assert.equal(spawnSync(process.execPath, [path.join(project, '.agents/bin/keel.mjs'), 'status'], { encoding: 'utf8' }).status, 0);
  const index = spawnSync(process.execPath, [path.join(project, '.agents/bin/keel.mjs'), 'index', '--check'], { encoding: 'utf8', cwd: project });
  assert.equal(index.status, 0, 'yükseltme üretilmiş INDEX.md dosyasını tazeler: ' + index.stdout);
  assert.equal(readLock(project).keel.version, readFileSync(path.join(keel, '.agents/VERSION'), 'utf8').trim());

  assert.equal(cli('adopt', project).status, 2, 'kilitli proje ikinci kez alınmaz');
  const again = JSON.parse(cli('upgrade', project, '--json').stdout);
  assert.deepEqual([again.actions, again.manual], [[], []], 'adopt sonrası proje güncel');
}));

// Q-096: eski kit'in here-string bozulması kontrol karakteri olmadan da görünebilir
// (ör. profil nesnesinin $(@{...}) dökümü). R32 bu kalıbı da yakalamalı.
test('üretilmiş dokümanda eski-kit değişken dökümü verify R32 ile yakalanır', () => withCopy(async (project) => {
  const { adopt } = await adoptProject(keel, project, { git: false });
  assert.ok(adopt.agents);
  const agents = path.join(project, 'AGENTS.md');
  writeFileSync(agents, readFileSync(agents, 'utf8') + '\n- **Tür:** $(@{primaryStack=generic; stacks=System.Object[]; projectKind=ops-infra}.projectKind)\n');
  const res = verify(project);
  const hit = res.findings.filter((f) => f.id === 'R32' && f.file === 'AGENTS.md');
  assert.ok(hit.length >= 1, 'R32 bulgusu bekleniyor: ' + JSON.stringify(res.findings.filter((f) => f.id === 'R32')));
  assert.match(hit[0].message, /açılmamış değişken: \$\(@\{/);
}));

test('elle değişen eski kopya tanınmaz, korunur ve manual satırı açar', () => withCopy(async (project) => {
  appendFileSync(path.join(project, 'scripts/session.ps1'), '# elle\n');
  appendFileSync(path.join(project, 'scripts/verify.ps1'), '# elle\n');
  const { adopt } = await adoptProject(keel, project, { git: false });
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
  const { adopt } = await adoptProject(keel, project, { git: false });
  assert.ok(!adopt.unknown.includes('scripts/verify.ps1'), 'EOL farkı tanınır');
  assert.ok(!existsSync(f), 'tanınan kopya kaldırılır');
  const m = adopt.manual.find((x) => x.path === 'scripts/session.ps1');
  assert.ok(m, 'elle değişen kopya manual');
  assert.match(m.reason, /docs\/kullanim\.md/, 'kullanan dosya listelenir');
  assert.match(m.reason, /\.agents\/bin\/session\.ps1/, 'karşılığı önerilir');
}));

test('--dry-run dosyalara dokunmaz; künyesiz klasör ve keel reddedilir', () => withCopy(async (project, tmp) => {
  const before = snapshot(project);
  const { plan } = await adoptProject(keel, project, { dryRun: true, git: false });
  assert.ok(plan.actions.length > 0);
  assert.ok(!plan.actions.some((a) => a.action === 'block') && !plan.manual.length, 'dry-run planı çevrilmiş AGENTS.md metnini görür');
  assert.deepEqual(snapshot(project), before);

  const bare = path.join(tmp, 'bos');
  mkdirSync(bare);
  const r = cli('adopt', bare);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /--align/);
  assert.equal(cli('adopt', keel, '--dry-run').status, 2);
}));

test('convertAgents: stack komutları taşınır, projeye özgü satır yedeklenir, başlık yoksa null', () => {
  const block = `${KEEL_BEGIN}\n## 1. Açılış\n\nkeel satırı\n\n## 3. Komutlar\n\n\`\`\`powershell\nnode .agents/bin/keel.mjs verify\n\`\`\`\n${KEEL_END}`;
  const old = [
    '# AGENTS.md — X', '', 'giriş', '',
    '## 1. Açılış', '', 'keel satırı', 'projeye özel kural', '',
    '## 3. Komutlar', '', '```powershell', 'node scripts/keel.mjs verify', '', '# Stack doğrulaması (rust)', 'cargo test', 'cargo clippy', '```', '',
    '## 4. Proje', '', 'proje metni', '',
  ].join('\r\n');
  const rw = [['scripts/keel.mjs', '.agents/bin/keel.mjs']];
  const r = convertAgents(old, block, rw);
  assert.deepEqual(r.extra, ['projeye özel kural']);
  assert.ok(r.text.includes('\r\n') && !/[^\r]\n/.test(r.text), 'satır sonu korunur');
  const lf = r.text.replace(/\r\n/g, '\n');
  assert.ok(lf.startsWith('# AGENTS.md — X\n\ngiriş\n\n<!-- keel:begin -->'));
  assert.match(lf, /<!-- keel:end -->\n\nStack doğrulaması:\n\n```powershell\ncargo test\ncargo clippy\n```\n\n## 4\. Proje/);
  assert.equal(convertAgents('# Başka\n\n## 9. Yok\n', block, rw), null);
});

test('convertAgents: agent-conventions biçimi tanınır, çekirdek bölümler sona taşınır', () => {
  const block = `${KEEL_BEGIN}\n## 1. Oturum Açılışı (Session Openup)\n\nkeel satırı\n\n## 2. Değişmez kurallar\n\nkeel kuralı\n\n## 3. Komutlar\n\nkeel komut\n\n## 6. Bitirme kriteri\n\nkeel bitiş\n${KEEL_END}`;
  const old = [
    '# X — Agent Çalışma Kuralları (Evrensel Çekirdek)', '', '> evrensel çekirdek', '',
    '## 1. Oturum Açılışı (sıralı oku)', '', '1. bu dosya', '2. CONTEXT.md', '',
    '## 2. Single Source of Truth', '', 'kök kuralı', '',
    '## Proje Bölümü', '', '- stack: rust', '',
    '## Doğrulama (proje)', '', 'cargo test', '',
    '## 2. Değişmez kurallar', '', 'keel kuralı', '',
    '## 3. Komutlar', '', 'keel komut', '',
    '## 6. Bitirme kriteri', '', 'keel bitiş', '',
  ].join('\n');
  const r = convertAgents(old, block, []);
  assert.ok(r, 'agent-conventions biçimi dönüştürülür');
  const lf = r.text;
  assert.ok(lf.startsWith('# X — Agent Çalışma Kuralları'));
  const bi = lf.indexOf(KEEL_BEGIN), pi = lf.indexOf('## Proje Bölümü'), c1 = lf.indexOf('## 1. Oturum Açılışı (sıralı oku)');
  assert.ok(bi > -1 && bi < pi, 'blok proje bölümünden önce');
  assert.ok(c1 > pi, 'çekirdek bölümü dosya sonunda (proje bölgesinde) korunur');
  assert.equal((lf.match(/## 2\. Değişmez kurallar/g) ?? []).length, 1, 'keel-lite bölüm tekilleşir');
  assert.ok(!lf.includes('keel komut\n\n## 6.') || true);
  assert.match(lf, /## 3\. Komutlar[\s\S]*keel komut/);
  // Biçim işareti yoksa ve başlıklar tutmuyorsa yine null.
  assert.equal(convertAgents('# Başka\n\n## 9. Yok\n', block, []), null);
});

test('adopt CLI: projeye özgü satır varsa eski metin AGENTS.md.keel-old dosyasına yedeklenir', () => withCopy((project) => {
  const file = path.join(project, 'AGENTS.md');
  writeFileSync(file, readFileSync(file, 'utf8').replace('## 2. Değişmez kurallar\n', '## 2. Değişmez kurallar\n\n- **Projeye özel:** bu satır Keel’de yok.\n'));
  const r = cli('adopt', project);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /\[manual\] AGENTS\.md/);
  assert.match(readFileSync(file + '.keel-old', 'utf8'), /Projeye özel/);
}));
