// harness.test.mjs — Installed CLI / Harness katmanı testleri (thin, attached, migrate, detach, workspaces).
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hookFallbackDirs } from '../scripts/lib/harness.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KEEL_ROOT = path.resolve(__dirname, '..');
const KEEL_CLI = path.join(KEEL_ROOT, 'scripts', 'keel.mjs');

const tmpRoot = mkdtempSync(path.join(os.tmpdir(), 'keel-harness-test-'));
const stateDir = path.join(tmpRoot, 'state-home');
after(() => { try { rmSync(tmpRoot, { recursive: true, force: true }); } catch {} });

function runKeel(args, { cwd = KEEL_ROOT, env = {} } = {}) {
  return spawnSync(process.execPath, [KEEL_CLI, ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, KEEL_STATE_DIR: stateDir, ...env },
    windowsHide: true,
  });
}

function initGitRepo(dir) {
  mkdirSync(dir, { recursive: true });
  spawnSync('git', ['-C', dir, 'init', '-b', 'develop'], { encoding: 'utf8' });
  spawnSync('git', ['-C', dir, 'config', 'user.name', 'Test User'], { encoding: 'utf8' });
  spawnSync('git', ['-C', dir, 'config', 'user.email', 'test@example.com'], { encoding: 'utf8' });
  writeFileSync(path.join(dir, 'README.md'), '# Demo\n', 'utf8');
  spawnSync('git', ['-C', dir, 'add', '.'], { encoding: 'utf8' });
  spawnSync('git', ['-C', dir, 'commit', '-m', 'init'], { encoding: 'utf8' });
}

describe('Keel Harness (thin & attached)', () => {
  it('thin mode: keeps only keel.json, short AGENTS.md, CONTEXT.md in repo; puts all process state in KEEL_STATE_DIR', () => {
    const proj = path.join(tmpRoot, 'thin-app');
    initGitRepo(proj);

    const att = runKeel(['attach', proj, '--name', 'Thin App', '--json']);
    assert.equal(att.status, 0, att.stderr + att.stdout);
    const info = JSON.parse(att.stdout);
    assert.equal(info.mode, 'thin');
    assert.ok(existsSync(path.join(proj, 'keel.json')));
    assert.ok(existsSync(path.join(proj, 'AGENTS.md')));
    assert.ok(existsSync(path.join(proj, 'CONTEXT.md')));
    assert.ok(!existsSync(path.join(proj, '.agents')), 'thin projede .agents klasörü olmamalı');
    assert.ok(!existsSync(path.join(proj, '.agentwork')), 'thin projede .agentwork klasörü olmamalı');
    assert.ok(existsSync(path.join(proj, '.git', 'hooks', 'pre-commit')));

    // Komutlar hedef klasör içinden doğrudan kurulu motorla çalışır
    const qAdd = runKeel(['queue', 'add', 'İlk özellik', '--p', 'P1'], { cwd: proj });
    assert.equal(qAdd.status, 0, qAdd.stderr + qAdd.stdout);
    assert.ok(!existsSync(path.join(proj, '.agents', 'queue.md')), 'queue.md repoya yazılmamalı');
    assert.ok(existsSync(path.join(info.stateRoot, '.agents', 'queue.md')), 'queue.md stateRoot içinde olmalı');

    const iAdd = runKeel([
      'instruction', 'add',
      '--said', 'test et',
      '--understood', 'harness testi',
      '--plan', 'queue ve verify',
      '--done-when', 'hepsi yeşil',
    ], { cwd: proj });
    assert.equal(iAdd.status, 0, iAdd.stderr + iAdd.stdout);
    assert.ok(existsSync(path.join(info.stateRoot, '.agents', 'instructions.md')));

    const openRes = runKeel(['open', '--task', 'ilk görev', '--json'], { cwd: proj });
    assert.equal(openRes.status, 0, openRes.stderr + openRes.stdout);
    const openJson = JSON.parse(openRes.stdout);
    assert.equal(openJson.verify.fail, 0);
    assert.ok(openJson.skills.total > 0, 'kurulu motordan çekirdek skill keşfedilmeli');

    const verRes = runKeel(['verify'], { cwd: proj });
    assert.equal(verRes.status, 0, verRes.stderr + verRes.stdout);

    // commit-msg hook kapısı stateRoot içindeki Q-001 ve T-YYYYMMDD-01 kayıtlarını görmeli
    const qStart = runKeel(['queue', 'start'], { cwd: proj });
    assert.equal(qStart.status, 0, qStart.stderr + qStart.stdout);
    const tid = /T-\d{8}-\d{2,3}/.exec(iAdd.stdout)?.[0];
    assert.ok(tid, 'talimat kimliği dönmeli');
    const msgFile = path.join(tmpRoot, 'commit-msg.txt');
    writeFileSync(msgFile, `feat(demo): add sample\n\nTalimat: ${tid}\nWork: Q-001\n`, 'utf8');
    const hookRes = runKeel(['hook', 'commit-msg', msgFile], { cwd: proj });
    assert.equal(hookRes.status, 0, hookRes.stderr + hookRes.stdout);
  });

  it('attached mode (zero-footprint): writes ZERO files to project repo while running full Keel workflow', () => {
    const proj = path.join(tmpRoot, 'attached-app');
    initGitRepo(proj);

    const att = runKeel(['attach', proj, '--mode', 'attached', '--name', 'Zero Footprint App', '--json']);
    assert.equal(att.status, 0, att.stderr + att.stdout);
    const info = JSON.parse(att.stdout);
    assert.equal(info.mode, 'attached');
    assert.deepEqual(info.written, []);

    // Git status tamamen temiz olmalı
    const gs = spawnSync('git', ['-C', proj, 'status', '--porcelain'], { encoding: 'utf8' });
    assert.equal(gs.stdout.trim(), '', 'attached projede git status tamamen boş olmalı');

    const qAdd = runKeel(['queue', 'add', 'Sıfır iz görev', '--p', 'P0'], { cwd: proj });
    assert.equal(qAdd.status, 0, qAdd.stderr + qAdd.stdout);

    const verRes = runKeel(['verify'], { cwd: proj });
    assert.equal(verRes.status, 0, verRes.stderr + verRes.stdout);

    const gsAfter = spawnSync('git', ['-C', proj, 'status', '--porcelain'], { encoding: 'utf8' });
    assert.equal(gsAfter.stdout.trim(), '', 'komutlar sonrası da git status boş kalmalı');

    // workspaces list & detach
    const wsRes = runKeel(['workspaces', '--json']);
    assert.equal(wsRes.status, 0);
    const wsList = JSON.parse(wsRes.stdout);
    assert.ok(wsList.some((w) => w.id === info.id && w.mode === 'attached'));

    const det = runKeel(['detach', proj, '--purge-state', '--json']);
    assert.equal(det.status, 0, det.stderr + det.stdout);
    assert.ok(!existsSync(info.stateRoot));
  });

  it('migrate: converts legacy lite project to thin without losing queue, instructions, or custom skills', () => {
    const proj = path.join(tmpRoot, 'legacy-lite');
    const init = runKeel(['init', 'Legacy Lite', '--path', proj, '--stack', 'ts', '--git']);
    assert.equal(init.status, 0, init.stderr + init.stdout);

    // Süreç verileri + projeye özel skill ekle
    runKeel(['queue', 'add', 'Eski projeden kalan iş', '--p', 'P1'], { cwd: proj });
    runKeel([
      'instruction', 'add',
      '--said', 'eski talimat',
      '--understood', 'korunacak',
      '--plan', 'migrate',
      '--done-when', 'taşındı',
    ], { cwd: proj });
    mkdirSync(path.join(proj, 'skills', 'custom-project-skill'), { recursive: true });
    writeFileSync(path.join(proj, 'skills', 'custom-project-skill', 'SKILL.md'), '---\nname: custom-project-skill\ndescription: Project specific skill\n---\n', 'utf8');

    // Kart alanları ince manifest'e taşınmalı: brief (step tarif), secimler (onaylar), conformSkip (istisna)
    const cardFile = path.join(proj, 'agent.config.json');
    const card = JSON.parse(readFileSync(cardFile, 'utf8'));
    card.brief = { goal: 'eski kart amacı', domain: 'test', done: ['taşındı'] };
    card.secimler = { paket: { deger: 'rust', by: 'test', at: '2026-01-01' } };
    card.conformSkip = ['release'];
    writeFileSync(cardFile, JSON.stringify(card, null, 2));

    // Dry-run hiçbir şeyi bozmamalı
    const dry = runKeel(['attach', proj, '--migrate', '--dry-run', '--json']);
    assert.equal(dry.status, 0, dry.stderr + dry.stdout);
    assert.ok(existsSync(path.join(proj, '.agents', 'bin', 'keel.mjs')));

    // Gerçek geçiş
    const mig = runKeel(['attach', proj, '--migrate', '--allow-dirty', '--json']);
    assert.equal(mig.status, 0, mig.stderr + mig.stdout);
    const info = JSON.parse(mig.stdout);

    assert.ok(existsSync(path.join(proj, 'keel.json')));
    assert.ok(!existsSync(path.join(proj, 'agent.config.json')));
    assert.ok(!existsSync(path.join(proj, '.agents', 'bin')), 'eski motor dosyaları temizlenmeli');
    assert.ok(!existsSync(path.join(proj, '.githooks')), 'eski .githooks temizlenmeli');
    assert.ok(existsSync(path.join(proj, 'skills', 'custom-project-skill', 'SKILL.md')), 'projeye özel skill korunmalı');

    const thinCard = JSON.parse(readFileSync(path.join(proj, 'keel.json'), 'utf8'));
    assert.equal(thinCard.brief?.goal, 'eski kart amacı', 'brief taşınmalı');
    assert.equal(thinCard.secimler?.paket?.deger, 'rust', 'secimler taşınmalı');
    assert.deepEqual(thinCard.conformSkip, ['release'], 'conformSkip taşınmalı');

    // Taşınan queue & instruction okunabilmeli
    const qList = runKeel(['queue', 'list'], { cwd: proj });
    assert.equal(qList.status, 0, qList.stderr + qList.stdout);
    assert.match(qList.stdout, /Eski projeden kalan iş/);

    const iList = runKeel(['instruction', 'list'], { cwd: proj });
    assert.equal(iList.status, 0, iList.stderr + iList.stdout);
    assert.match(iList.stdout, /korunacak/);
    assert.doesNotMatch(iList.stdout, /henüz yok/);
  });

  it('re-attach is idempotent: preserves thin manifest fields and normalizes codex hooks', () => {
    const proj = path.join(tmpRoot, 'reattach-app');
    initGitRepo(proj);
    const att = runKeel(['attach', proj, '--name', 'Reattach App', '--json']);
    assert.equal(att.status, 0, att.stderr + att.stdout);

    // Kayıtları ve seçimleri taklit et (packs --add + step approve yerine doğrudan künyeye yaz)
    const mf = path.join(proj, 'keel.json');
    const card = JSON.parse(readFileSync(mf, 'utf8'));
    card.skillPacks = ['base'];
    card.secimler = { paketler: { deger: 'base', by: 'agent', at: '2026-01-01' } };
    card.sdlc = { enforce: true, since: '2026-01-01T00:00:00.000Z', isBirimi: '2026-01-01T00:00:00.000Z' };
    writeFileSync(mf, JSON.stringify(card, null, 2) + '\n', 'utf8');

    // Bayat mutlak yollu codex hook dosyası
    mkdirSync(path.join(proj, '.codex'), { recursive: true });
    writeFileSync(path.join(proj, '.codex', 'hooks.json'), JSON.stringify({
      hooks: { SessionStart: [{ matcher: '*', hooks: [{ type: 'command', command: 'pythonw "C:/Users/User/.agents/hooks/keel-hidden.py" open --hook' }] }] },
    }), 'utf8');

    const re = runKeel(['attach', proj, '--allow-dirty', '--json']);
    assert.equal(re.status, 0, re.stderr + re.stdout);

    const after = JSON.parse(readFileSync(mf, 'utf8'));
    assert.deepEqual(after.skillPacks, ['base'], 'skillPacks korunmalı');
    assert.deepEqual(after.secimler, card.secimler, 'secimler korunmalı');
    assert.equal(after.sdlc.since, '2026-01-01T00:00:00.000Z', 'sdlc zaman damgaları korunmalı');

    const hooks = JSON.parse(readFileSync(path.join(proj, '.codex', 'hooks.json'), 'utf8'));
    const cmd = hooks.hooks.SessionStart[0].hooks[0].command;
    assert.match(cmd, /keel-hidden\.(?:py|js)" open --hook|keel open --hook/, 'codex hook normalize edilmeli (gizli sarmalayıcı varsa wscript/pythonw, yoksa keel)');
    assert.doesNotMatch(cmd, /C:[\\/]/, 'mutlak yol kalmamalı');
  });

  it('mode transition thin↔attached: id+state preserved, repo footprint follows target mode, dirty gate enforced', () => {
    const proj = path.join(tmpRoot, 'mode-switch');
    initGitRepo(proj);
    const att = runKeel(['attach', proj, '--name', 'Mode Switch', '--json']);
    assert.equal(att.status, 0, att.stderr + att.stdout);
    const info = JSON.parse(att.stdout);
    const qAdd = runKeel(['queue', 'add', 'korunacak iş', '--p', 'P1'], { cwd: proj });
    assert.equal(qAdd.status, 0, qAdd.stderr + qAdd.stdout);

    // thin ayak izi commit'sizken geçiş reddedilir (dirty gate)
    const blocked = runKeel(['attach', proj, '--mode', 'attached', '--json']);
    assert.equal(blocked.status, 2, blocked.stdout);
    assert.match(blocked.stderr + blocked.stdout, /kirli/);

    const toAtt = runKeel(['attach', proj, '--mode', 'attached', '--allow-dirty', '--json']);
    assert.equal(toAtt.status, 0, toAtt.stderr + toAtt.stdout);
    const info2 = JSON.parse(toAtt.stdout);
    assert.equal(info2.id, info.id, 'id korunmalı');
    assert.equal(info2.mode, 'attached');
    assert.equal(info2.transitionedFrom, 'thin');
    assert.ok(!existsSync(path.join(proj, 'keel.json')), 'keel.json silinmeli');
    assert.ok(!existsSync(path.join(proj, 'CONTEXT.md')), 'CONTEXT.md stateRoot\'a taşınıp repodan silinmeli');
    assert.ok(!existsSync(path.join(proj, 'AGENTS.md')), 'sadece keel bloğu vardı — dosya silinmeli');
    assert.ok(existsSync(path.join(info.stateRoot, 'CONTEXT.md')), 'CONTEXT stateRoot\'ta olmalı');

    // state korundu: queue okunuyor
    const q = runKeel(['queue', 'list'], { cwd: proj });
    assert.equal(q.status, 0, q.stderr + q.stdout);
    assert.match(q.stdout, /korunacak iş/);

    // attached→thin dönüşü: aynı id, ayak izi geri gelir, state yine korunur
    const toThin = runKeel(['attach', proj, '--mode', 'thin', '--allow-dirty', '--json']);
    assert.equal(toThin.status, 0, toThin.stderr + toThin.stdout);
    const info3 = JSON.parse(toThin.stdout);
    assert.equal(info3.id, info.id, 'dönüşte de id korunmalı');
    assert.equal(info3.transitionedFrom, 'attached');
    assert.ok(existsSync(path.join(proj, 'keel.json')));
    assert.ok(existsSync(path.join(proj, 'CONTEXT.md')));
    assert.ok(existsSync(path.join(proj, 'AGENTS.md')));
    const q2 = runKeel(['queue', 'list'], { cwd: proj });
    assert.equal(q2.status, 0, q2.stderr + q2.stdout);
    assert.match(q2.stdout, /korunacak iş/);
  });
});

describe('bağlı projede upgrade (Q-118)', () => {
  const read = (f) => readFileSync(f, 'utf8');
  // Eski sürümle bağlanmış gibi göster: kayıt, manifest ve AGENTS.md bloğu geri alınır.
  const age = (info, proj) => {
    const reg = path.join(stateDir, 'registry.json'), r = JSON.parse(read(reg));
    r.workspaces[info.id].keelVersion = '0.1.0'; writeFileSync(reg, JSON.stringify(r, null, 2));
    if (info.mode !== 'thin') return;
    const f = path.join(proj, 'AGENTS.md'); writeFileSync(f, `${read(f).replace(/version=\S+/, 'version=0.1.0').replace('## Çalışma düzeni', '## Eski düzen')}\nProje notu\n`);
    spawnSync('git', ['-C', proj, 'add', '-A']); spawnSync('git', ['-C', proj, 'commit', '--no-verify', '-qm', 'old']);
  };
  const entry = (id) => JSON.parse(read(path.join(stateDir, 'registry.json'))).workspaces[id];
  const link = (name, ...x) => { const proj = path.join(tmpRoot, name); initGitRepo(proj); const r = runKeel(['attach', proj, '--json', ...x]); assert.equal(r.status, 0, r.stderr); return { proj, info: JSON.parse(r.stdout) }; };

  it('thin: önizleme yazmaz, kirli ağaç atlanır, temizde blok yenilenir ve not kalır', () => {
    const { proj, info } = link('up-thin'); age(info, proj);
    const agents = path.join(proj, 'AGENTS.md'), old = read(agents);
    const dry = runKeel(['upgrade', proj, '--dry-run']);
    assert.equal(dry.status, 0, dry.stderr); assert.match(dry.stdout, /\[yükseltilecek\].*0\.1\.0 → /);
    assert.equal(read(agents), old); assert.equal(entry(info.id).keelVersion, '0.1.0');
    writeFileSync(path.join(proj, 'yarim.txt'), 'x\n');
    const dirty = runKeel(['upgrade', proj]);
    assert.equal(dirty.status, 1); assert.match(dirty.stdout, /\[atlandı\].*kirli/); assert.equal(read(agents), old);
    rmSync(path.join(proj, 'yarim.txt'));
    const up = runKeel(['upgrade', proj, '--json']);
    assert.equal(up.status, 0, up.stderr); assert.equal(JSON.parse(up.stdout)[0].state, 'upgraded');
    assert.match(read(agents), /## Çalışma düzeni/); assert.match(read(agents), /Proje notu/);
    assert.equal(entry(info.id).keelVersion, info.keelVersion);
    spawnSync('git', ['-C', proj, 'add', '-A']); spawnSync('git', ['-C', proj, 'commit', '--no-verify', '-qm', 'up']);
    assert.match(runKeel(['upgrade', proj]).stdout, /\[güncel\]/);
    assert.equal(spawnSync('git', ['-C', proj, 'status', '--porcelain'], { encoding: 'utf8' }).stdout, '', 'güncel projeye yazılmaz');
  });

  it('attached: kip değişmez, projeye dosya yazılmaz; --no-hooks tercihi ve kip yeniden bağlamada korunur', () => {
    const { proj, info } = link('up-attached', '--mode', 'attached', '--no-hooks'); age(info, proj);
    writeFileSync(path.join(proj, 'yarim.txt'), 'x\n');
    const all = runKeel(['upgrade', '--all']);
    assert.equal(all.status, 0, all.stdout + all.stderr);
    assert.equal(entry(info.id).mode, 'attached'); assert.equal(entry(info.id).keelVersion, info.keelVersion);
    assert.equal(spawnSync('git', ['-C', proj, 'status', '--porcelain'], { encoding: 'utf8' }).stdout.trim(), '?? yarim.txt');
    assert.ok(!existsSync(path.join(proj, '.git/hooks/pre-commit')));
    assert.equal(JSON.parse(runKeel(['attach', proj, '--no-hooks', '--json']).stdout).mode, 'attached');
    const adopt = runKeel(['adopt', proj]);
    assert.equal(adopt.status, 2); assert.match(adopt.stderr, /keel upgrade/);
  });
});

describe('attached projede CONTEXT.md bağlantıları (Q-128)', () => {
  const read = (f) => readFileSync(f, 'utf8');
  const git = (proj, ...a) => spawnSync('git', ['-C', proj, ...a], { encoding: 'utf8' });
  const commit = (proj) => { git(proj, 'add', '-A'); git(proj, 'commit', '--no-verify', '-qm', 'x'); };
  const README = '# Demo\r\n[CONTEXT.md](CONTEXT.md) · [dış](https://example.com/CONTEXT.md) · [alt](sub/CONTEXT.md)\r\n';
  const SPEC = '- [PRD](../CONTEXT.md#now)\n';
  const fill = (proj) => {
    mkdirSync(path.join(proj, 'docs')); mkdirSync(path.join(proj, 'sub'));
    writeFileSync(path.join(proj, 'README.md'), README); writeFileSync(path.join(proj, 'docs/spec.md'), SPEC);
    writeFileSync(path.join(proj, 'sub/CONTEXT.md'), '# Alt\n');
  };
  const checkFixed = (proj) => {
    assert.equal(read(path.join(proj, 'README.md')), README.replace('[CONTEXT.md](CONTEXT.md)', '`CONTEXT.md`'));
    assert.equal(read(path.join(proj, 'docs/spec.md')), '- PRD (`CONTEXT.md`)\n');
  };

  it('thin→attached geçişi bağlantıyı düz metne çevirir; state kopyası özgün kalır', () => {
    const proj = path.join(tmpRoot, 'links-move'); initGitRepo(proj);
    assert.equal(runKeel(['attach', proj]).status, 0); fill(proj); commit(proj);
    const dry = JSON.parse(runKeel(['attach', proj, '--mode', 'attached', '--dry-run', '--json']).stdout);
    assert.equal(dry.unlinked.links, 2); assert.equal(read(path.join(proj, 'README.md')), README);
    const r = runKeel(['attach', proj, '--mode', 'attached', '--json']);
    assert.equal(r.status, 0, r.stderr);
    const info = JSON.parse(r.stdout);
    assert.deepEqual(info.unlinked, { links: 2, files: ['README.md', 'docs/spec.md'] });
    checkFixed(proj); assert.equal(read(path.join(info.stateRoot, 'docs/spec.md')), SPEC);
  });

  it('önceden kırılmış bağlantı: upgrade bildirir, yalnız --fix-links ve temiz ağaçta yazar', () => {
    const proj = path.join(tmpRoot, 'links-old'); initGitRepo(proj); fill(proj); commit(proj);
    assert.equal(runKeel(['attach', proj, '--mode', 'attached', '--no-hooks']).status, 0);
    assert.match(runKeel(['upgrade', proj]).stdout, /2 CONTEXT\.md bağlantısı kırık[\s\S]*--fix-links/);
    assert.equal(runKeel(['upgrade', proj, '--fix-links', '--dry-run']).status, 0);
    assert.equal(read(path.join(proj, 'README.md')), README);
    writeFileSync(path.join(proj, 'yarim.txt'), 'x\n');
    assert.match(runKeel(['upgrade', proj, '--fix-links']).stdout, /kirli/); assert.equal(read(path.join(proj, 'README.md')), README);
    rmSync(path.join(proj, 'yarim.txt'));
    assert.match(runKeel(['upgrade', proj, '--fix-links']).stdout, /onarıldı/); checkFixed(proj);
    assert.doesNotMatch(runKeel(['upgrade', proj]).stdout, /bağlantı\]/);
  });
});

describe('bağlı projede dizin ve bellek notu (Q-128)', () => {
  it('INDEX sürümü ve komutu künyeden gelir; bellek notu motora değil state klasörüne yazılır', () => {
    const proj = path.join(tmpRoot, 'state-notes'); initGitRepo(proj);
    const info = JSON.parse(runKeel(['attach', proj, '--mode', 'attached', '--no-hooks', '--json']).stdout);
    const out = path.join(tmpRoot, 'index-out.md');
    assert.equal(runKeel(['index', '--out', out], { cwd: proj }).status, 0);
    assert.ok(readFileSync(out, 'utf8').includes(`\`keel index\` · Sürüm \`${info.keelVersion}\``));

    runKeel(['open', '--task', 'not'], { cwd: proj });
    writeFileSync(path.join(proj, 'README.md'), '# Demo 2\n');
    const c = runKeel(['checkpoint', '-m', 'docs: note', '--files', 'README.md', '--trivial', 'deneme'], { cwd: proj });
    assert.equal(c.status, 0, c.stdout + c.stderr);
    assert.match(readFileSync(path.join(info.stateRoot, '.agentwork/memory/notes.jsonl'), 'utf8'), /docs: note/);
  });
});

describe('git hook keel araması (Q-129)', () => {
  const hookOf = (proj) => path.join(proj, '.git/hooks/pre-commit');
  // Git for Windows sh'i git'in yanından bulunur; Unix'te /bin/sh.
  const sh = process.platform !== 'win32' ? '/bin/sh' : path.join(spawnSync('git', ['--exec-path'], { encoding: 'utf8' }).stdout.trim(), '../../../usr/bin/sh.exe');
  const run = (proj, home) => {
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(path|home)$/i.test(k)));
    return spawnSync(sh, [hookOf(proj)], { cwd: proj, encoding: 'utf8', windowsHide: true, env: { ...env, HOME: home, PATH: process.platform === 'win32' ? path.dirname(sh) : '/usr/bin:/bin' } });
  };

  it('PATH eksikken kurulum klasöründeki keel çalışır ve çıkış kodu korunur; hiç yoksa uyarır', () => {
    const proj = path.join(tmpRoot, 'hook-path'), home = path.join(tmpRoot, 'hook-home'), bin = path.join(home, '.local/bin');
    initGitRepo(proj);
    assert.equal(runKeel(['attach', proj, '--mode', 'attached']).status, 0);
    // Makinedeki gerçek kurulum testi etkilemesin: sabit sistem klasörleri çıkarılır.
    writeFileSync(hookOf(proj), readFileSync(hookOf(proj), 'utf8').replace(':/usr/local/bin:/opt/homebrew/bin', ''));
    mkdirSync(bin, { recursive: true });
    if (!existsSync(path.join(path.dirname(process.execPath), 'keel'))) {
      const none = run(proj, home);
      assert.equal(none.status, 0, none.stderr); assert.match(none.stderr, /known install folders.*SKIPPED/);
    }
    writeFileSync(path.join(bin, 'keel'), '#!/bin/sh\necho "bulundu $*"\nexit 7\n', { mode: 0o755 });
    const ok = run(proj, home);
    assert.equal(ok.status, 7, ok.stderr); assert.match(ok.stdout, /bulundu hook pre-commit/);
  });

  it('fallback klasörleri sh biçimindedir', () => {
    const dirs = hookFallbackDirs({ nodeDir: 'C:\\Program Files\\nodejs', engine: path.join(tmpRoot, 'npm/node_modules/keel-kit'), win: true });
    assert.equal(dirs[0], '/c/Program Files/nodejs');
    assert.match(dirs[1], /\/npm$/); assert.ok(!dirs.some((d) => /\\|^[A-Za-z]:/.test(d)));
  });

  it('sürüm aynıyken eski hook yenilenir, repo dosyası değişmez', () => {
    const proj = path.join(tmpRoot, 'hook-old'); initGitRepo(proj);
    assert.equal(runKeel(['attach', proj]).status, 0);
    const manifest = readFileSync(path.join(proj, 'keel.json'), 'utf8');
    writeFileSync(hookOf(proj), '#!/bin/sh\n# keel-managed-hook\nexit 0\n');
    assert.match(runKeel(['upgrade', proj, '--dry-run']).stdout, /\[yükseltilecek\].*git hook/);
    assert.match(runKeel(['upgrade', proj]).stdout, /\[yükseltildi\].*git hook/);
    assert.match(readFileSync(hookOf(proj), 'utf8'), /keel-hook-rev/);
    assert.equal(readFileSync(path.join(proj, 'keel.json'), 'utf8'), manifest);
    assert.match(runKeel(['upgrade', proj]).stdout, /\[güncel\]/);
  });
});

describe('upgrade ve attach doğru projeye yazar (bağımsız inceleme)', () => {
  const read = (f) => readFileSync(f, 'utf8');
  const commit = (d) => { spawnSync('git', ['-C', d, 'add', '-A']); spawnSync('git', ['-C', d, 'commit', '--no-verify', '-qm', 'x']); };

  it('değersiz seçenek arkasındaki hedefi yutmaz; daha yeni keel.json geri çekilmez', () => {
    const a = path.join(tmpRoot, 'rev-a'), b = path.join(tmpRoot, 'rev-b');
    for (const d of [a, b]) { initGitRepo(d); assert.equal(runKeel(['attach', d]).status, 0); commit(d); }
    const out = JSON.parse(runKeel(['upgrade', '--allow-dirty', '--json', b], { cwd: a }).stdout);
    assert.equal(path.basename(out[0].projectRoot), 'rev-b');
    const f = path.join(b, 'keel.json'), m = JSON.parse(read(f));
    writeFileSync(f, JSON.stringify({ ...m, keelVersion: '^99.0.0' }, null, 2)); commit(b);
    const r = runKeel(['upgrade', b]);
    assert.equal(r.status, 1); assert.match(r.stdout, /atlandı.*99\.0\.0/); assert.match(read(f), /99\.0\.0/);
  });

  it('iç içe depo üst projenin kipini almaz; taze klonda hook kurulur', () => {
    const up = path.join(tmpRoot, 'rev-up'), inner = path.join(up, 'inner'), clone = path.join(tmpRoot, 'rev-clone');
    initGitRepo(up); assert.equal(runKeel(['attach', up, '--mode', 'attached']).status, 0);
    initGitRepo(inner);
    assert.equal(JSON.parse(runKeel(['attach', inner, '--json']).stdout).mode, 'thin'); commit(inner);
    spawnSync('git', ['clone', '-q', inner, clone]);
    assert.equal(runKeel(['upgrade', clone]).status, 0);
    assert.ok(existsSync(path.join(clone, '.git/hooks/pre-commit')));
    assert.equal(spawnSync('git', ['-C', clone, 'status', '--porcelain'], { encoding: 'utf8' }).stdout, '', 'yalnız hook eksikse repo dosyası yazılmaz');
    const tree = path.join(tmpRoot, 'rev-tree');
    spawnSync('git', ['-C', inner, 'worktree', 'add', '-q', '-b', 'yan', tree]);
    assert.match(runKeel(['upgrade', tree]).stdout, /\[güncel\]/);
    const reg = path.join(stateDir, 'registry.json'), id = JSON.parse(read(path.join(inner, 'keel.json'))).id;
    const old = JSON.parse(read(reg)); old.workspaces[id].keelVersion = '0.1.0';
    old.workspaces[id].projectRoot = inner; writeFileSync(reg, JSON.stringify(old));
    assert.match(runKeel(['upgrade', tree]).stdout, /\[yükseltildi\]/);
    assert.equal(path.basename(JSON.parse(read(reg)).workspaces[id].projectRoot), 'inner', 'eski worktree yükseltmesi kaydı ana klasörde bırakır');
  });

  it('git deposu içindeki gitsiz proje yeniden bağlanınca dış depoya yazılmaz', () => {
    const outer = path.join(tmpRoot, 'rev-outer'), ops = path.join(outer, 'ops');
    initGitRepo(outer); mkdirSync(ops);
    const first = JSON.parse(runKeel(['attach', ops, '--pack', 'ops-generic', '--json']).stdout);
    const again = JSON.parse(runKeel(['attach', '--strict-hooks', ops, '--json'], { cwd: tmpRoot }).stdout);
    assert.equal(again.id, first.id); assert.equal(again.vcs, 'none'); assert.equal(again.pack, 'ops-generic');
    assert.ok(!existsSync(path.join(outer, 'keel.json')) && !existsSync(path.join(outer, '.git/hooks/pre-commit')));
  });
});

describe('bağlı projede oturum kapanışı ve öneriler (gerçek kullanım)', () => {
  it('motorda duran Keel dosyası kırık sayılmaz, gerçekten olmayan yol sayılır; komutlar keel adıyla önerilir', () => {
    const proj = path.join(tmpRoot, 'real-close'); initGitRepo(proj);
    writeFileSync(path.join(proj, 'AGENTS.md'), '# Demo\n`skills/keel-akis/SKILL.md` · `.agents/rules/terminology.md` · `.agents/toolbox.json` · `docs/olmayan-dosya.md` · `docs/how-to-update.md` · `scripts/lib/util.mjs`\n');
    assert.equal(runKeel(['attach', proj, '--mode', 'attached', '--no-hooks']).status, 0);
    const doc = runKeel(['doc-check'], { cwd: proj }).stdout;
    assert.match(doc, /docs\/olmayan-dosya\.md/); assert.doesNotMatch(doc, /keel-akis|terminology|toolbox/);
    // Keel'de aynı adlı dosya olması projenin kendi kırık yolunu gizlemez.
    assert.match(doc, /docs\/how-to-update\.md/); assert.match(doc, /scripts\/lib\/util\.mjs/);
    runKeel(['queue', 'add', 'node scripts/keel.mjs verify dene'], { cwd: proj });
    assert.match(runKeel(['queue', 'list', '--json'], { cwd: proj }).stdout, /node scripts\/keel\.mjs verify dene/);
    const open = runKeel(['open', '--task', 'x'], { cwd: proj }).stdout;
    assert.match(open, /Keel hizası: hizalı/); assert.doesNotMatch(open, /adopt|scripts\/keel\.mjs/);
    const reg = path.join(stateDir, 'registry.json'), r = JSON.parse(readFileSync(reg, 'utf8'));
    for (const w of Object.values(r.workspaces)) if (w.projectRoot.endsWith('real-close')) w.keelVersion = '0.1.0';
    writeFileSync(reg, JSON.stringify(r));
    assert.match(runKeel(['open', '--task', 'x'], { cwd: proj }).stdout, /0\.1\.0 ile bağlı.*keel upgrade --dry-run/);
  });
});

describe('attached projede kapanış zinciri (gerçek kullanım)', () => {
  it('state klasöründeki durum notuna bakar: eskiyse durur, yazılınca oturum kapanır', () => {
    const proj = path.join(tmpRoot, 'real-chain'); initGitRepo(proj);
    const info = JSON.parse(runKeel(['attach', proj, '--mode', 'attached', '--no-hooks', '--json']).stdout);
    const at = (...a) => runKeel(a, { cwd: proj });
    at('open', '--task', 'x');
    const sid = at('session', 'start', '--agent', 'deneme', '--scope', 'README.md').stdout.trim().split(/\r?\n/).find((l) => /^[a-z]+-[a-z]+-[0-9a-f]{4}$/.test(l));
    assert.ok(sid);
    writeFileSync(path.join(proj, 'README.md'), '# Demo 3\n');
    const c = at('checkpoint', '-m', 'docs: x', '--files', 'README.md', '--trivial', 'deneme', '--session-id', sid);
    assert.equal(c.status, 0, c.stdout + c.stderr);
    const tid = /T-\d{8}-\d{2}/.exec(at('instruction', 'add', '--said', 's', '--understood', 'u', '--plan', 'p', '--done-when', 'd').stdout)[0];
    at('instruction', 'done', tid, '--result', 'r', '--evidence', 'e'); at('step', 'apply');
    const close = () => at('close', '--id', sid, '--handoff', 'deneme', '--no-chat', 'deneme', '--no-push', 'deneme').stdout;
    const ctx = path.join(info.stateRoot, 'CONTEXT.md'), old = new Date(Date.now() - 3600e3);
    utimesSync(ctx, old, old);
    assert.match(close(), /\[DUR\] durum: .*CONTEXT\.md/);
    writeFileSync(ctx, `${readFileSync(ctx, 'utf8')}\nKapanış notu.\n`);
    assert.match(close(), /KAPAT: TAMAM/);
    assert.equal(spawnSync('git', ['-C', proj, 'status', '--porcelain'], { encoding: 'utf8' }).stdout, '');
  });
});
