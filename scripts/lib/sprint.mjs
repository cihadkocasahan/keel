// sprint.mjs — sprint yaşam döngüsü: aç, kapat (kapılar → milestone checkpoint → stratejiye göre sürüm), durum.
//
//   node keel.mjs sprint open <NNN>      docs/sprint-NNN.md (sprint-plan ile yazılmış) açık sprint olur; tek açık sprint
//   node keel.mjs sprint close <NNN> [--dry-run] [--no-release] [--tag <vX.Y.Z>] [--evidence "CI: …; yükseltme: …"] [--message "<özet>"]
//        0) sürüm şartları (ADR 0041, kapılar açıksa): kullanıcı onayı, numara, CHANGELOG, test ve kanıt; --no-release sürüm istemez
//        1) kapılar: sprint dosyasının GATES bloğundaki her `komut` (çıkış 0 beklenir) + verify --strict
//        2) .agents/sprints.json kapandı yazılır; CHANGELOG [Unreleased] girdileri [<tag>] - <tarih> bölümüne taşınır;
//           checkpoint --milestone sprint-NNN (devir + milestone notu + commit)
//        3) sürüm, dal stratejisine göre (ADR 0017):
//           develop-master: master'a develop --no-ff merge + tag · trunk: master üzerinde tag ·
//           gitflow: release/sprint-NNN → master merge + tag → develop geri merge
//   node keel.mjs sprint status
//
// Çıkış: 0 tamam · 1 kapı kırmızı / git hatası · 2 kullanım hatası (dosya yok, açık sprint var, yanlış dal).
// Uzak depoya push yapılmaz; dal ve tag yereldir.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readStrategy, STRATEGIES } from './branch.mjs';
import { verify } from './verify.mjs';
import { isoLocal } from './util.mjs';
import { localSession, readSessions } from './session.mjs';
import { refreshGraph } from './graph.mjs';
import { archiveRecords } from './archive.mjs';
import { sdlcSettings } from './sdlc.mjs';
import { releaseProblems, unreleased } from './release.mjs';
import { stateRootFor } from './harness.mjs';

export const STATE = '.agents/sprints.json';
const fail = (message, exitCode = 2) => Object.assign(new Error(message), { exitCode });
const git = (cwd, args) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const ok = (r) => r.status === 0;

// "1", "01", "S1", "sprint-001" → "001".
export function sprintNo(value) {
  const m = /(\d+)\s*$/.exec(String(value ?? '').trim());
  if (!m) return null;
  return String(Number(m[1])).padStart(3, '0');
}
export const sprintFile = (no) => `docs/sprint-${no}.md`;

export function readState(root) {
  const file = path.join(stateRootFor(root), STATE);
  if (!existsSync(file)) return { schema: 1, sprints: [] };
  const s = JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
  return { schema: 1, sprints: Array.isArray(s.sprints) ? s.sprints : [] };
}
function writeState(root, state) {
  const file = path.join(stateRootFor(root), STATE);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(state, null, 2) + '\n');
  refreshGraph(root);
}

// Tırnaksız kapı satırında komut sayılan başlangıçlar.
const BARE_COMMAND = /^(?:node|npm|npx|pnpm|corepack|yarn|cargo|go|dotnet|python3?|pytest|uv|make|bash|sh|pwsh|powershell|gradle|mvn|docker|git)\s/;

// Sprint dosyasının GATES bloğu: "- `komut` → beklenen". Komutsuz satır elle doğrulanacak not sayılır.
export function sprintGates(text) {
  const m = /<!--\s*@id:GATES[^>]*-->([\s\S]*?)<!--\s*@end\s*-->/.exec(text);
  if (!m) return { gates: [], problem: 'GATES bloğu yok' };
  const body = m[1].trim();
  if (!body || /\(doldurulacak|\[\?\]/.test(body)) return { gates: [], problem: 'kapılar doldurulmamış' };
  const gates = [];
  for (const line of body.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    const i = t.indexOf('→');
    // Komut ters tırnak içinde yazılır; şablon/fill "komut → beklenen" biçimini de üretebildiği için
    // tırnaksız satırın sol yanı bilinen bir komutla başlıyorsa o da komut sayılır (elle not kapı değildir).
    const bare = i >= 0 ? t.slice(0, i).replace(/^[-*]\s*/, '').trim() : '';
    const command = t.match(/`([^`]+)`/)?.[1] ?? (BARE_COMMAND.test(bare) ? bare : '');
    gates.push({ label: t.replace(/^[-*]\s*/, ''), command, expect: i >= 0 ? t.slice(i + 1).trim() : '' });
  }
  return { gates, problem: gates.some((g) => g.command) ? '' : 'kapılarda komut yok (komut yoksa kapı değildir)' };
}

export async function runGates(root, no, { log = console.log, runner } = {}) {
  const file = path.join(root, sprintFile(no));
  const { gates, problem } = sprintGates(readFileSync(file, 'utf8'));
  const results = [];
  if (problem) { log(`  [FAIL] ${sprintFile(no)}: ${problem}`); results.push({ gate: 'GATES', ok: false, note: problem }); }
  const run = runner ?? (await import('./team.mjs')).runGate;
  for (const g of gates) {
    if (!g.command) { log(`  [not]  ${g.label} (komutsuz; elle doğrula)`); continue; }
    const r = run(root, g.command);
    const passed = r.code === 0;
    log(`  [${passed ? 'ok' : 'FAIL'}]   ${g.command}${g.expect ? ' → ' + g.expect : ''}${passed ? '' : ` (çıkış ${r.code})`}`);
    if (!passed && r.out) for (const l of String(r.out).trim().split(/\r?\n/).slice(-5)) log('           ' + l);
    results.push({ gate: g.command, ok: passed });
  }
  refreshGraph(root); // elle düzenlenen REFS bayat harita uyarısıyla kapanışı kilitlemesin
  const v = verify(root);
  const vOk = v.fail === 0 && v.warn === 0;
  log(`  [${vOk ? 'ok' : 'FAIL'}]   verify --strict (${v.fail} FAIL, ${v.warn} WARN)`);
  if (!vOk) for (const f of v.findings.slice(0, 5)) log(`           [${f.severity}] ${f.id} ${f.message}`);
  results.push({ gate: 'verify --strict', ok: vOk });
  return results;
}

const currentBranch = (root) => git(root, ['branch', '--show-current']).stdout.trim();
const isRepo = (root) => ok(git(root, ['rev-parse', '--verify', '--quiet', 'HEAD']));
const hasLocal = (root, b) => ok(git(root, ['rev-parse', '--verify', '--quiet', `refs/heads/${b}`]));

// Sürüm adımı: stratejiye göre merge + tag. Hata olursa birleştirme geri alınır, iş dalına dönülür.
export function release(root, { no, tag, strategy, log = console.log }) {
  const s = STRATEGIES[strategy];
  if (ok(git(root, ['rev-parse', '--verify', '--quiet', `refs/tags/${tag}`]))) { log(`  sürüm  : '${tag}' zaten var; atlandı`); return 0; }
  for (const b of s.branches) if (!hasLocal(root, b)) { log(`  [FAIL] '${b}' dalı yok (${strategy}); node <keel>/scripts/keel.mjs align <proje> --apply --normalize-branches`); return 1; }
  const steps = [];
  const msg = `release: sprint ${no}`;
  if (strategy === 'trunk') {
    steps.push(['tag', '-a', tag, '-m', msg]);
  } else if (strategy === 'gitflow') {
    const rel = `release/sprint-${no}`;
    steps.push(['checkout', '-q', '-b', rel, s.work], ['checkout', '-q', s.release], ['merge', '--no-ff', '-q', rel, '-m', msg],
      ['tag', '-a', tag, '-m', msg], ['checkout', '-q', s.work], ['merge', '--no-ff', '-q', s.release, '-m', `chore: back-merge sprint ${no}`],
      ['branch', '-q', '-d', rel]);
  } else {
    steps.push(['checkout', '-q', s.release], ['merge', '--no-ff', '-q', s.work, '-m', msg], ['tag', '-a', tag, '-m', msg], ['checkout', '-q', s.work]);
  }
  for (const args of steps) {
    const r = git(root, args);
    if (!ok(r)) {
      log(`  [FAIL] git ${args.join(' ')}: ${(r.stderr || r.stdout).trim().split(/\r?\n/)[0] ?? ''}`);
      if (args[0] === 'merge') git(root, ['merge', '--abort']);
      git(root, ['checkout', '-q', s.work]);
      return 1;
    }
  }
  log(`  sürüm  : ${strategy} → ${strategy === 'trunk' ? `${s.release} üzerinde` : `${s.release} birleşti,`} tag ${tag}${strategy === 'gitflow' ? `, ${s.work} geri birleşti` : ''}`);
  return 0;
}

export function openSprint(root, value, { log = console.log } = {}) {
  const no = sprintNo(value);
  if (!no) throw fail('sprint open: sprint numarası gerekli (ör. 001)');
  const rel = sprintFile(no);
  if (!existsSync(path.join(root, rel))) throw fail(`${rel} yok — önce sprint-plan ile planla (ask sprint → fill sprint --out ${rel})`);
  const state = readState(root);
  const open = state.sprints.find((s) => s.status === 'open');
  if (open && open.no !== no) throw fail(`açık sprint var: ${open.no}; önce kapat (sprint close ${open.no})`);
  const prev = state.sprints.find((s) => s.no === no);
  if (prev?.status === 'closed') throw fail(`sprint ${no} kapanmış (${prev.closedAt}); yeni numara kullan`);
  const st = readStrategy(root);
  if (st.invalid !== undefined) throw fail(`branchStrategy geçersiz: '${st.invalid}'`);
  const s = STRATEGIES[st.name];
  const branch = isRepo(root) ? currentBranch(root) : '';
  if (!prev) state.sprints.push({ no, file: rel, status: 'open', openedAt: isoLocal(), strategy: st.name });
  writeState(root, state);
  log(`sprint ${no} açık: ${rel}`);
  log(`  strateji: ${st.name} — iş dalı ${s.work}${branch && branch !== s.work ? ` (şu an ${branch}; ${s.work} dalına geç)` : ''}`);
  log(`  kapanış : node ${binOf(root)}/keel.mjs sprint close ${no}`);
  return 0;
}

const binOf = (root) => (existsSync(path.join(root, '.agents/bin/keel.mjs')) ? '.agents/bin' : 'scripts');

// CHANGELOG.md "## [Unreleased]" altındaki girdileri "## [<başlık>] - <tarih>" bölümüne taşır; Unreleased boş kalır.
// Döner: taşınan satır sayısı (0: dosya yok, bölüm yok ya da boş).
export function rollChangelog(root, heading, { date = isoLocal().slice(0, 10), dryRun = false } = {}) {
  const file = path.join(root, 'CHANGELOG.md');
  if (!existsSync(file)) return 0;
  const text = readFileSync(file, 'utf8');
  const nl = text.includes('\r\n') ? '\r\n' : '\n';
  const m = /^##\s*\[Unreleased\][^\r\n]*\r?\n/im.exec(text);
  if (!m) return 0;
  const start = m.index + m[0].length;
  const rest = text.slice(start);
  const next = /^##\s/m.exec(rest);
  const body = (next ? rest.slice(0, next.index) : rest).replace(/^\s+|\s+$/g, '');
  const count = body.split(/\r?\n/).filter((l) => l.trim()).length;
  if (!count) return 0;
  if (!dryRun) {
    const tail = next ? rest.slice(next.index) : '';
    const out = text.slice(0, start) + nl + `## [${heading}] - ${date}` + nl + nl + body + nl + (tail ? nl + tail : '');
    writeFileSync(file, out);
  }
  return count;
}

export function assertNoActiveSessions(root, what) {
  let active = [];
  // Uzak dal modunda başka klonların oturumları bu klonun dallarını kullanmaz (ADR 0026).
  try { active = readSessions(root).filter((x) => x.status === 'active' && localSession(x, root)); } catch { active = []; }
  if (!active.length) return;
  throw fail(`${what} dal değiştirir; önce aktif oturumları kapatın (session end --merge ya da session end):\n  ${active.map((x) => `${x.id} (${x.agent}${x.isolated ? `, dal ${x.branch}` : ''})`).join('\n  ')}`);
}

export async function closeSprint(keelRoot, root, value, { dryRun = false, noRelease = false, tag = '', kanit = '', message = '', log = console.log, runner } = {}) {
  const no = sprintNo(value);
  if (!no) throw fail('sprint close: sprint numarası gerekli (ör. 001)');
  const state = readState(root);
  const entry = state.sprints.find((s) => s.no === no);
  if (!entry) throw fail(`sprint ${no} açılmamış (sprint open ${no})`);
  const st = readStrategy(root);
  if (st.invalid !== undefined) throw fail(`branchStrategy geçersiz: '${st.invalid}'`);
  const s = STRATEGIES[st.name];
  const repo = isRepo(root);
  // Kapılar açıkken etiket sürüm numarasıdır ve sürüm kullanıcı onayı ister (ADR 0041).
  const gated = repo && !noRelease && sdlcSettings(root).enforce;
  const tagName = tag || entry.tag || (gated && unreleased(root)?.oneri) || `sprint-${no}`;
  const heading = tagName.replace(/^v(?=\d)/, '');
  const statement = kanit || entry.kanit || '';
  const releaseBlocked = () => {
    const p = gated ? releaseProblems(root, { tag: tagName, kanit: statement }) : [];
    if (p.length) { log(`sürüm şartları eksik (${tagName}; sürüm istenmiyorsa --no-release):`); for (const x of p) log(`  - ${x}`); }
    return p.length > 0;
  };
  // Sürüm adımı dal değiştirir: paralel oturum varken ortak ağacın altından dal çekilmez (ADR 0025).
  if (repo && !dryRun && !noRelease) assertNoActiveSessions(root, 'sprint kapanışı');

  const dirtyFiles = () => git(root, ['status', '--porcelain', '-uall', '--', '.']).stdout.split(/\r?\n/).filter(Boolean);
  // Sürümde kapanan talimat ve işler arşive geçer (ADR 0050); kapanış commit'ine girer.
  const archived = () => dirtyFiles().map((l) => l.slice(3).replace(/"/g, '')).map((f) => /(\.agents\/(?:archive\/.+|arsiv\/.+|instructions\.md|talimatlar\.md|queue\.md))$/.exec(f)?.[1]).filter(Boolean);
  const archive = () => {
    const a = archiveRecords(root, tagName);
    if (a.error) log(`  arşiv: atlandı (${a.error})`);
    else if (a.talimat || a.is) log(`  arşiv: ${a.talimat} talimat, ${a.is} iş → ${a.klasor}`);
  };
  const own = (l) => [STATE, 'CHANGELOG.md'].find((f) => l.slice(3).replace(/"/g, '').endsWith(f));
  const refuseDirty = (list) => { if (list.length) throw fail(`commit edilmemiş değişiklik var (${list.length}); önce checkpoint ile kaydet:\n  ${list.slice(0, 5).join('\n  ')}`); };
  const commitClose = async ({ rolled, message: text }) => {
    const { checkpoint } = await import('./checkpoint.mjs');
    const cp = await checkpoint(keelRoot, { project: root, cwd: root, files: [STATE, ...(rolled ? ['CHANGELOG.md'] : []), ...archived()], milestone: `sprint-${no}`, skipGates: true, internal: true, message: text }, log);
    if (cp !== 0) log(`SPRINT ${no}: kapanış commit'i atılamadı (checkpoint ${cp}).`);
    return cp;
  };

  if (entry.status === 'closed') {
    // Önceki kapanışta sürüm adımı kaldıysa yalnız onu yeniden dener.
    // Yarım kalan kapanış: kayıt yazılmış, commit'i atılamamış. Önce o tamamlanır.
    if (repo && !dryRun && dirtyFiles().some((l) => own(l) === STATE)) {
      log(`sprint ${no}: önceki kapanışın commit'i eksik, tamamlanıyor`);
      if (await commitClose({ rolled: dirtyFiles().some((l) => own(l) === 'CHANGELOG.md'), message: message || `chore: close sprint ${no}` }) !== 0) return 1;
    }
    const tagged = entry.tag && ok(git(root, ['rev-parse', '--verify', '--quiet', `refs/tags/${entry.tag}`]));
    if (!repo || noRelease || tagged) { log(`sprint ${no} zaten kapalı (${entry.closedAt}).`); return 0; }
    log(`sprint ${no} kapalı; ${entry.tag ? 'sürüm adımı yeniden deneniyor' : 'sürüm hazırlanıyor'}`);
    if (currentBranch(root) !== s.work) throw fail(`sürüm iş dalından yapılır: ${s.work} (şu an ${currentBranch(root)})`);
    if (releaseBlocked()) { log(`SPRINT ${no}: sürüm çıkmadı.`); return 1; }
    // Kapanıştan sonra yeni iş girmiş olabilir: ağaç temiz, kapılar yeniden yeşil olmalı.
    refuseDirty(dirtyFiles());
    log('kapılar:');
    if ((await runGates(root, no, { log, runner })).some((g) => !g.ok)) { log(`SPRINT ${no}: kapılar kırmızı — sürüm çıkmadı.`); return 1; }
    if (dryRun) { log(`DRY-RUN: ${tagName} çıkabilir; bir şey yazılmadı.`); return 0; }
    // Sürümsüz kapanışta [Unreleased] yerinde kalır; sürüm çıkarken numarasını alır.
    if (entry.tag !== tagName) {
      Object.assign(entry, { tag: tagName, ...(statement ? { kanit: statement } : {}) });
      writeState(root, state);
      archive();
      const cp = await commitClose({ rolled: rollChangelog(root, heading), message: message || `chore(release): ${heading}` });
      if (cp !== 0) return 1;
    }
    return release(root, { no, tag: tagName, strategy: st.name, log });
  }

  log(`sprint ${no} kapanışı (${st.name})`);
  if (releaseBlocked()) { log(`SPRINT ${no}: kapanmadı.`); return 1; }
  if (repo) {
    const branch = currentBranch(root);
    if (branch !== s.work) throw fail(`sprint kapanışı iş dalında yapılır: ${s.work} (şu an ${branch || 'ayrık HEAD'})`);
    const dirty = git(root, ['status', '--porcelain']).stdout.split(/\r?\n/).filter(Boolean)
      .filter((l) => !l.slice(3).replace(/"/g, '').startsWith(STATE));
    refuseDirty(dirty);
  }
  log('kapılar:');
  const gates = await runGates(root, no, { log, runner });
  if (gates.some((g) => !g.ok)) { log(`SPRINT ${no}: kapılar kırmızı — kapanmadı.`); return 1; }
  if (dryRun) {
    const n = noRelease ? 0 : rollChangelog(root, heading, { dryRun: true });
    if (n) log(`  CHANGELOG: [Unreleased] altındaki ${n} satır [${heading}] bölümüne taşınacak`);
    log(`DRY-RUN: kapılar yeşil; kapanış, commit ve sürüm (${noRelease || !repo ? 'yok' : tagName}) yazılmadı.`);
    return 0;
  }

  Object.assign(entry, { status: 'closed', closedAt: isoLocal(), strategy: st.name, gates: gates.map((g) => ({ gate: g.gate, ok: g.ok })) });
  if (repo && !noRelease) Object.assign(entry, { tag: tagName, ...(kanit ? { kanit } : {}) });
  writeState(root, state);
  // Sürüm notu: Unreleased girdileri sürüm bölümüne geçer ve kapanış commit'ine girer; sürümsüz kapanışta yerinde kalır.
  const rolled = noRelease ? 0 : rollChangelog(root, heading);
  if (rolled) log(`  CHANGELOG: ${rolled} satır [${heading}] bölümüne taşındı`);
  if (!noRelease) archive();
  if (!repo) { log(`sprint ${no} kapandı (git yok: commit ve sürüm atlandı).`); return 0; }

  if (await commitClose({ rolled, message: message || `chore: close sprint ${no}` }) !== 0) return 1;
  if (noRelease) { log(`SPRINT ${no}: kapandı; sürüm adımı istenmedi.`); return 0; }
  const rc = release(root, { no, tag: tagName, strategy: st.name, log });
  log(rc === 0 ? `SPRINT ${no}: kapandı · ${tagName}` : `SPRINT ${no}: kapandı, sürüm adımı kaldı — düzelt, sonra yeniden: sprint close ${no}`);
  return rc;
}

export function sprintStatus(root, { log = console.log } = {}) {
  const state = readState(root);
  const st = readStrategy(root);
  log(`dal stratejisi: ${st.name ?? `geçersiz (${st.invalid})`}`);
  if (!state.sprints.length) { log('sprint yok — planla: skills/sprint-plan/SKILL.md'); return 0; }
  for (const s of state.sprints) {
    const tagged = s.tag && ok(git(root, ['rev-parse', '--verify', '--quiet', `refs/tags/${s.tag}`]));
    log(`  ${s.no}  ${s.status === 'open' ? 'açık  ' : 'kapalı'}  ${s.file}${s.tag ? `  tag ${s.tag}${tagged ? '' : ' (atılmadı)'}` : ''}`);
  }
  return 0;
}

export async function runSprintCli(o) {
  const root = o.root;
  const action = o._?.[0] ?? 'status';
  const str = (v) => (v === undefined || v === true ? '' : String(v));
  try {
    if (action === 'open') return openSprint(root, o._[1] ?? str(o.no));
    if (action === 'close') return await closeSprint(o.keelRoot, root, o._[1] ?? str(o.no), { dryRun: !!o['dry-run'], noRelease: !!o['no-release'], tag: str(o.tag), kanit: str(o.evidence ?? o.kanit), message: str(o.message) });
    if (action === 'status') return sprintStatus(root);
    console.error('sprint: kullanım — sprint open <NNN> | close <NNN> [--dry-run] [--no-release] [--tag <ad>] [--message ..] | status');
    return 2;
  } catch (e) {
    console.error(`sprint: ${e.message}`);
    return e.exitCode ?? 1;
  }
}
