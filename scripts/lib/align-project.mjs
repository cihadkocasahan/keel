// align-project.mjs — mevcut / eski projeyi kayıpsız hizalar (eski align-project.ps1).
// Varsayılan salt-okunur boşluk raporu; --apply ile keel.mjs init --align (lite ya da full) çalışır.
// Çıkış: rapor 0; uygulamada init'in kodu; keel kopyası hedefse 2.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { projectProfile } from './profile.mjs';
import { inspect, STACKS } from './project-workflow.mjs';
import { readText } from './util.mjs';
import { normalizeCard } from './card.mjs';
import { DEFAULT_STRATEGY, readStrategy, STRATEGIES } from './branch.mjs';
import { localSession, readSessions } from './session.mjs';

const HEADINGS = ['## 2. Değişmez kurallar', '## 3. Komutlar', '## 6. Bitirme kriteri'];
const LEGACY = ['CLAUDE.md', 'GEMINI.md', '.cursorrules', '.cursor/rules', '.kiro/steering', '.devin/rules.md', '.husky'];

const lineCount = (file) => {
  const t = readFileSync(file, 'utf8');
  if (!t.length) return 0;
  const lines = t.split(/\r\n|\n|\r/);
  return lines[lines.length - 1] === '' ? lines.length - 1 : lines.length;
};
const git = (cwd, args) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const hasRef = (cwd, ref) => git(cwd, ['show-ref', '--verify', '--quiet', `refs/heads/${ref}`]).status === 0;

function readCard(target) {
  const f = path.join(target, 'agent.config.json');
  if (!existsSync(f)) return null;
  try { return normalizeCard(JSON.parse(readText(f))); } catch { return null; }
}
const isFull = (card) => !!card && (card.profile === 'full' || (!card.profile && (card.templates || []).includes('project-agents')));

export async function alignProject(keelRoot, { path: p, name = '', stack = 'auto', apply = false, dryRun = false, initGit = false, normalizeBranches = false } = {}, log = console.log) {
  const target = path.resolve(keelRoot, p);
  if (!existsSync(target)) throw Object.assign(new Error(`Hedef proje klasoru bulunamadi: ${target}`), { exitCode: 2 });
  if (stack !== 'auto' && !STACKS.includes(stack)) throw Object.assign(new Error(`--stack şunlardan biri olmalı: auto, ${STACKS.join(', ')}`), { exitCode: 2 });
  const projName = name || path.basename(target);
  const prof = projectProfile(target);
  const detected = stack === 'auto' ? prof.primaryStack : stack;

  log('');
  log(`=== Hizalama (Align) Raporu: ${projName} ===`);
  log(`yol   : ${target}`);
  log(`stack : ${detected}${prof.stacks.length > 1 ? ` (tum: ${prof.stacks.join(', ')})` : ''}`);
  log(`tur   : ${prof.projectKind}`);
  if (prof.topDirs.length) log(`yapi  : ${prof.topDirs.join(', ')}`);
  if (prof.verifyCommands.length) log(`komut : ${prof.verifyCommands.join(' ; ')}`);

  // Keel betiklerinin yeri: lite projede .agents/bin (ADR 0016), full projede scripts.
  const card = readCard(target);
  const binRel = isFull(card) ? 'scripts' : '.agents/bin';
  const checks = ['AGENTS.md', 'CONTEXT.md', 'CHANGELOG.md', 'docs/handoff.md', '.agents/claims.md', '.agents/adapters/README.md',
    `${binRel}/session.ps1`, `${binRel}/checkpoint.ps1`, `${binRel}/workflow.mjs`, `${binRel}/workflow.ps1`,
    '.agents/workflows/orchestration.md', '.agents/user-profile.md', 'teams/project-delivery/TEAM.md', '.agents/rules/audit.rules',
    `${binRel}/verify.ps1`, `${binRel}/sync-context.ps1`, '.githooks/pre-commit', 'agent.config.json'];

  const missing = [];
  log('');
  log('--- Mevcut Harness Durumu ---');
  for (const rel of checks) {
    const abs = path.join(target, rel);
    if (!existsSync(abs)) { log(`  [EKSIK] ${rel}`); missing.push(rel); continue; }
    let extra = '';
    if (rel === 'AGENTS.md' || rel === 'CONTEXT.md') {
      const lc = lineCount(abs);
      const limit = rel === 'CONTEXT.md' ? 60 : 160;
      extra = ` (${lc} satir${lc > limit ? ` - >${limit} uyari!` : ''})`;
    }
    log(`  [VAR]   ${rel}${extra}`);
  }

  const agentsPath = path.join(target, 'AGENTS.md');
  let missingHeadings = [];
  if (existsSync(agentsPath)) {
    const text = readText(agentsPath);
    missingHeadings = HEADINGS.filter((h) => !text.includes(h));
    if (missingHeadings.length) log(`  [NOT]   AGENTS.md eksik basliklar: ${missingHeadings.join(', ')}`);
  }

  const legacy = LEGACY.filter((f) => existsSync(path.join(target, f)));
  if (legacy.length) log(`  [DIGER] Tespit edilen ajan/hook dosyalari: ${legacy.join(', ')}`);

  if (existsSync(path.join(target, '.git'))) {
    const hp = git(target, ['config', '--get', 'core.hooksPath']);
    if (hp.status === 0 && hp.stdout.trim()) log(`  [GIT]   Mevcut core.hooksPath = ${hp.stdout.trim()}`);
    const st = readStrategy(target);
    const want = STRATEGIES[st.name ?? DEFAULT_STRATEGY];
    log(`  [GIT]   Dal stratejisi: ${st.name ?? st.invalid + ' (gecersiz)'}${st.declared ? '' : ' (varsayilan)'}`);
    if (hasRef(target, 'main')) log(`  [GIT]   'main' dali tespit edildi - standart: ${want.branches.join(' + ')} (--apply --normalize-branches ile duzeltilebilir)`);
    for (const b of want.branches.filter((x) => x !== 'master')) if (!hasRef(target, b)) log(`  [GIT]   '${b}' dali yok (--apply --normalize-branches ile olusturulabilir)`);
  }

  inspect(target, { stack: detected }, log);

  if (!apply || dryRun) {
    log('');
    log('DRY-RUN / Salt-okunur tarama tamamlandi (dosya degistirilmedi).');
    if (missing.length) log(`Uygulamak icin: node scripts/keel.mjs align "${target}" --apply`);
    return 0;
  }

  if (card?.kind === 'keel') {
    log('[ENGEL] Hedef klasor zaten bir keel (kind=keel). align projeler icindir; keel kopyalari icin keel.mjs sync kullanin.');
    return 2;
  }
  const profile = isFull(card) ? 'full' : 'lite';
  if (missingHeadings.length && profile === 'lite') {
    const notes = {
      '## 2. Değişmez kurallar': 'Araç keşfi, betik kullanımı ve oturum kapsamı için [.agents/workflows/orchestration.md](.agents/workflows/orchestration.md) dosyasını izle.',
      '## 3. Komutlar': `Oturum açılışı için node ${binRel}/keel.mjs open, denetim için node ${binRel}/keel.mjs verify --compact çalıştır.`,
      '## 6. Bitirme kriteri': 'Denetimde 0 FAIL al. Açık oturumu kendi kimliğiyle kapat ve işi devrediyorsan sıradaki komutu kaydet.',
    };
    appendFileSync(agentsPath, '\r\n\r\n' + missingHeadings.map((h) => `${h}\r\n\r\n${notes[h]}`).join('\r\n\r\n') + '\r\n');
    missingHeadings = [];
  }
  log('');
  log(`--- Kayıpsız hizalama uygulanıyor (--profile ${profile}) ---`);
  const { runInitCli } = await import('./init.mjs');
  const initCode = await runInitCli({ keelRoot, name: projName, target, profile, stack: detected, initGit, align: true, nonInteractive: true });

  let activeSessions = [];
  try { activeSessions = normalizeBranches ? readSessions(target).filter((s) => s.status === 'active' && localSession(s, target)) : []; } catch { activeSessions = []; }
  if (normalizeBranches && activeSessions.length) {
    log(`[UYARI] Aktif oturum var (${activeSessions.length}); dal normalizasyonu dal değiştirir, atlandı. Oturumlar kapanınca yeniden çalıştırın (ADR 0025).`);
  } else if (normalizeBranches && existsSync(path.join(target, '.git'))) {
    const hasMain = hasRef(target, 'main');
    const hasMaster = hasRef(target, 'master');
    if (hasMain && !hasMaster) {
      git(target, ['branch', '-m', 'main', 'master']);
      log('[git]   main -> master yeniden adlandirildi');
    } else if (hasMain && hasMaster) {
      if (git(target, ['merge-base', '--is-ancestor', 'main', 'master']).status === 0) {
        git(target, ['branch', '-d', 'main']);
        log('[git]   main dali master icinde oldugu icin silindi');
      } else log('[UYARI] Hem main hem master var ve farklilar; veri kaybi olmamasi icin main silinmedi (elle merge edin).');
    }
    const want = STRATEGIES[readStrategy(target).name ?? DEFAULT_STRATEGY];
    for (const b of want.branches.filter((x) => x !== 'master')) {
      if (!hasRef(target, b) && git(target, ['rev-parse', '--verify', 'HEAD']).status === 0) {
        git(target, ['checkout', '-b', b, '-q']);
        log(`[git]   ${b} dali olusturuldu ve gecildi`);
      }
    }
  }

  log('');
  log('=== Kayipsiz Birlestirme Kontrol Listesi ===');
  if (missingHeadings.length) log(`- AGENTS.md icine eksik standart basliklari (veya esdegerlerini) ekle: ${missingHeadings.join(', ')}`);
  const ctx = path.join(target, 'CONTEXT.md');
  if (existsSync(ctx)) {
    const clc = lineCount(ctx);
    if (clc > 60) log(`- CONTEXT.md ${clc} satir (>60): eski tarihceyi docs/handoffs/001-gecmis.md'ye tasiyip koku 1 ekrana indir.`);
  }
  if (legacy.length) log(`- Diger ajan dosyalarini (${legacy.join(', ')}) kopyalamadan AGENTS.md + .agents/adapters/ altina isaretci olarak bagla (ADR 0001).`);
  log(`- Son kontrol: node ${binRel}/keel.mjs verify --compact`);
  return initCode;
}

export async function runAlignCli({ keelRoot, ...o }) {
  const p = o._?.[0] ?? (o.path && o.path !== true ? String(o.path) : '');
  if (!p) { console.error('align: proje klasörü gerekli — node scripts/keel.mjs align <proje> [--apply]'); return 2; }
  try {
    return await alignProject(keelRoot, {
      path: p, name: o.name && o.name !== true ? String(o.name) : '', stack: o.stack && o.stack !== true ? String(o.stack) : 'auto',
      apply: !!o.apply, dryRun: !!(o['dry-run'] || o.dryrun), initGit: !!(o.git || o['init-git'] || o.initgit),
      normalizeBranches: !!(o['normalize-branches'] || o.normalizebranches),
    });
  } catch (e) { console.error(`align: ${e.message}`); return e.exitCode ?? 1; }
}
