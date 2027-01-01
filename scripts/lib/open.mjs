// open.mjs — oturum açılış raporu. Ajanın ezberden yazdığı "Stack / Skill / Ekip / Mod / Eksik"
// satırını diskten ölçerek üretir; uyan skill yoksa "yok" der, uydurmaz.
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadSessions, pathWithin, sessionTree } from './session.mjs';
import { verify } from './verify.mjs';
import { checkBranches, readStrategy } from './branch.mjs';
import { LOCK_PATH, lockStatus, readLock, validateLock } from './lock.mjs';
import { findKeel, isKeelRoot, keelVersionAt, versionNewer } from './util.mjs';
import { findMem0, memoryLine } from './memory-sink.mjs';
import { formatSummary, queueSummary } from './queue.mjs';
import { activeLinks } from './graph.mjs';
import { normalizeCard } from './card.mjs';
import { chatHookError, chatProblems, latestSummary, staleSummary } from './chat.mjs';
import { chatLevel } from './tools.mjs';
import { identityLine } from './identity.mjs';
import { openTraces, pendingLessons } from './lesson.mjs';
import { loadLine, startLoad } from './load.mjs';
import { newRelease } from './version-check.mjs';
import { adimSummary, noteOpening, unfinishedProblem } from './step.mjs';
import { readClosing } from './close.mjs';
import { formatUnreleased, unreleased } from './release.mjs';
import { formatTalimatSummary, talimatSummary } from './instruction.mjs';
import { committerStatus, foreignIdentity, formatStatus, machineCommitter } from './committer.mjs';
import { decideMode } from './modplan.mjs';
import { workstyleOf } from './workstyle.mjs';
import { recentEntries } from './decision.mjs';
import { kesifIfStale } from './repo-scan.mjs';
import { pendingSuggestions } from './capabilities.mjs';
import { cardFor, ENGINE_ROOT, isManagedMode, resolveWorkspace } from './harness.mjs';

const read = (p) => readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
const json = (p) => { try { return JSON.parse(read(p)); } catch { return null; } };
const isDir = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };

// Stack → skill eşleşmesinde aranan sözcükler (küçük harf).
const STACK_WORDS = {
  py: ['python', 'pytest', 'pip', 'django', 'fastapi', 'flask'],
  ts: ['typescript', 'javascript', 'node', 'react', 'next', 'vite'],
  rust: ['rust', 'cargo', 'tokio', 'axum'],
  go: ['golang', ' go '],
  dotnet: ['.net', 'dotnet', 'c#', 'csharp'],

  web: ['html', 'css', 'frontend'],
};
// Seçili skill paketi → STACK_WORDS anahtarı. Projenin ikincil stack'leri (ör. rust projesinde
// ts/react ön yüzü) "başka stack" diye elenmez; görev o stack'i anıyorsa onun skill'leri öne çıkar.
const PACK_STACK = { ts: 'ts', react: 'ts', node: 'ts', js: 'ts', javascript: 'ts', typescript: 'ts', web: 'web', webtest: 'web', html: 'web', css: 'web', py: 'py', python: 'py', rust: 'rust', go: 'go', dotnet: 'dotnet' };

const STOP = new Set('ve ile için bir bu da de the and for with to of in on a an ekle yap oluştur fonksiyonu fonksiyon dosya'.split(' '));

function frontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const out = {};
  if (!m) return out;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_]+):\s*(.*)$/);
    if (kv) out[kv[1].toLowerCase()] = kv[2].trim().replace(/^"(.*)"$/, '$1');
  }
  return out;
}

// Proje dizinleri önce: aynı ad iki yerde varsa proje kazanır (orchestration §5.5).
export function skillDirs(root, home = os.homedir()) {
  const ws = resolveWorkspace(root);
  return [
    ['proje', path.join(root, 'skills')],
    ['proje', path.join(root, '.agents/skills')],
    ['proje', path.join(root, '.claude/skills')],
    ['proje', path.join(root, '.kiro/skills')],
    ...(ws.packRoot ? [['pack', path.join(ws.packRoot, 'skills')]] : []),
    ...(isManagedMode(ws.mode) ? [['keel', path.join(ENGINE_ROOT, 'skills')]] : []),
    ['global', path.join(home, '.agents/skills')],
    ['global', path.join(home, '.claude/skills')],
    ['global', path.join(home, '.codex/skills')],
    ['global', path.join(home, '.gemini/config/skills')],
    ['global', path.join(home, '.kiro/skills')],
  ];
}

export function discoverSkills(root, home) {
  const skills = new Map();
  const seenReal = new Set();
  for (const [scope, dir] of skillDirs(root, home)) {
    if (!isDir(dir)) continue;
    let real; try { real = realpathSync(dir); } catch { continue; }
    if (seenReal.has(real)) continue;
    seenReal.add(real);
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, e.name, 'SKILL.md');
      if (!existsSync(file)) continue;
      const fm = frontmatter(read(file));
      const name = fm.name || e.name;
      if (skills.has(name)) continue;
      skills.set(name, { name, description: fm.description || '', scope, file });
    }
  }
  return [...skills.values()];
}

function words(s) {
  return (s.toLowerCase().match(/[\p{L}\p{N}_#.+-]{3,}/gu) || []).filter((w) => !STOP.has(w));
}

// Puan: görev sözcüğü ad/açıklamada geçerse +1, etkin stack sözcüğü geçerse +2. Eşik altı "uyan yok".
// Etkin stack: görevde adı geçen proje stack'leri (ana + paketlerden gelen); hiçbiri geçmiyorsa ana stack.
export function matchSkills(skills, { stack = '', task = '', packs = [] } = {}) {
  const own = new Set([stack, ...packs.map((p) => PACK_STACK[String(p).toLowerCase()]).filter(Boolean)].filter(Boolean));
  const tokens = new Set(task.toLowerCase().split(/[^\p{L}\p{N}#+]+/u).filter(Boolean));
  const named = [...own].filter((k) => (STACK_WORDS[k] || []).some((w) => tokens.has(w.trim())));
  const active = named.length ? named : stack ? [stack] : [];
  const sws = active.map((k) => STACK_WORDS[k] || []);
  const tw = [...new Set(words(task))];
  // Adı projenin stack'lerinden olmayan bir stack'i gösteren skill (ör. python projesinde rust-patterns) aday olmaz.
  const otherStack = Object.entries(STACK_WORDS).filter(([k]) => !own.has(k)).flatMap(([, ws]) => ws.map((w) => w.trim()));
  const scored = skills.map((s) => {
    const name = s.name.toLowerCase();
    if (stack && otherStack.some((w) => name.split(/[-_ ]/).includes(w))) return { ...s, score: 0, why: [] };
    const hay = ` ${name} ${s.description.toLowerCase()} `;
    let score = 0;
    const why = [];
    for (const sw of sws) for (const w of sw) if (hay.includes(w)) { score += 2; why.push(w.trim()); break; }
    for (const w of tw) if (hay.includes(w) && !why.includes(w)) { score += 1; why.push(w); }
    return { ...s, score, why };
  });
  return scored.filter((s) => s.score >= 2).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

function nextStep(ctx) {
  const block = ctx.match(/<!--\s*@id:NEXT[^>]*-->([\s\S]*?)<!--\s*@end\s*-->/);
  if (block) return block[1].trim().split(/\r?\n/).filter((l) => l.trim())[0] || '';
  const line = ctx.match(/^\s*-\s*\*\*Sıradaki adım:\*\*\s*(.+)$/m);
  return line ? line[1].trim() : '';
}

function openQuestions(ctx) {
  const sec = ctx.split(/^## Açık sorular\s*$/m)[1];
  if (!sec) return null;
  const body = sec.split(/^## /m)[0];
  return (body.match(/^\s*-\s*\[\?\]/gm) || []).length;
}

function platform(env) {
  if (env.CLAUDECODE === '1') return { name: 'claude-code', evidence: 'CLAUDECODE=1' };
  return null;
}

export function open(rootArg, { task = '', env = process.env, home } = {}) {
  const root = path.resolve(rootArg);
  const ws = resolveWorkspace(root, env);
  const managed = isManagedMode(ws.mode);
  const card = ws.manifest || normalizeCard(json(path.join(root, 'agent.config.json'))) || {};
  const wf = json(path.join(ws.stateRoot, '.agents/project-workflow.json')) || {};
  const stack = String(wf.stack || card.stack || '').trim();
  const missing = [];
  if (ws.mode !== 'attached') {
    for (const f of ['AGENTS.md', 'CONTEXT.md']) if (!existsSync(path.join(root, f))) missing.push(f);
  }
  const ctxPath = ws.contextFile || path.join(root, 'CONTEXT.md');
  const ctx = existsSync(ctxPath) ? read(ctxPath) : '';

  const skills = discoverSkills(root, home);
  const packs = Array.isArray(card.skillPacks) ? card.skillPacks : [];
  const matches = matchSkills(skills, { stack, task, packs });

  const team = wf.team ? String(wf.team) : '';
  const teamName = team ? path.basename(path.dirname(team)) : '';
  const indep = (wf.gates || []).filter((g) => g && g.independent).flatMap((g) => g.stages || []);
  const indepStages = [...new Set(indep)];

  const plat = platform(env);
  const adapter = plat && existsSync(path.join(root, '.agents/adapters', plat.name + '.md')) ? `.agents/adapters/${plat.name}.md` : '';
  const v = verify(root, { env });
  const q = openQuestions(ctx);
  const lock = keelLock(root);
  // Projeyi kuran keel daha yeni bir sürümdeyse ajan yükseltmeyi buradan görür (ADR 0016).
  let keelUpdate = null;
  if (!isKeelRoot(root) && card.kind !== 'keel') {
    const keel = findKeel(root, env);
    const avail = keel ? keelVersionAt(keel) : '';
    const have = (lock && lock.version) || card.keelVersion || '';
    if (avail && versionNewer(avail, have)) keelUpdate = { from: have, to: avail, keel };
  }

  // Proje tarifi (ADR 0020): lite init soru sormaz; hedef/alan/bitiş ölçütü kaydı yoksa ilk açılışta proje-tarifi.
  const thinBrief = !isKeelRoot(root) && card.kind !== 'keel' && !card.brief && !card.answers && !/^## Proje tarifi/m.test(ctx);
  if (!stack) missing.push('stack [?]');
  if (q === null && ctx) missing.push('CONTEXT "## Açık sorular" bölümü');

  const qs = queueSummary(root);
  // Q-010: mod kararı deterministik (modplan.mjs) — görev metni, yoksa aktif iş,
  // o da yoksa CONTEXT NEXT. open ve talimat defteri aynı kararı gösterir.
  const planText = task || (qs.active && qs.active.text) || nextStep(ctx);
  const modeDecide = decideMode({ task: planText, env, root });
  modeDecide.source = task ? 'görev' : qs.active ? 'iş sırası' : 'CONTEXT';

  const sess = sessionReport(root);

  // Q-011: ilk kurulumdan sonraki ilk oturumda ve her keel sürümü değişiminde repo taranır;
  // eksik ekip/alt-ajan/pack önerileri capabilities.json + iş sırasına 'kaynak: keşif' ile düşer.
  let kesif = { pending: [] };
  if (card.kind === 'project') {
    try { kesif = kesifIfStale(root, { keelVersion: card.keelVersion || '', env }); }
    catch { kesif = { pending: pendingSuggestions(root) }; }
  }

  return {
    root, keelVersion: card.keelVersion || '', profile: card.profile || card.kind || '', stack,
    ...(ws.pack ? { pack: ws.pack } : {}),
    ...(ws.vcs ? { vcs: ws.vcs } : {}),
    platform: plat, adapter,
    skills: { total: skills.length, matches: matches.slice(0, 3) },
    team: teamName, independentStages: indepStages,
    openQuestions: q, next: nextStep(ctx),
    verify: { fail: v.fail, warn: v.warn, findings: v.findings },
    lock,
    keelUpdate,
    yuk: loadLine(startLoad(root)),
    yeniSurum: newRelease(isKeelRoot(root) ? root : findKeel(root, env), { env, home }),
    memory: findMem0({ root, env, home: home ?? env.USERPROFILE ?? env.HOME }),
    branch: { strategy: readStrategy(root).name ?? 'geçersiz', notes: checkBranches(root).filter((f) => f.severity === 'INFO').map((f) => f.message) },
    briefMissing: thinBrief,
    queue: qs,
    modeDecide,
    workstyle: workstyleOf(card),
    links: (() => { try { return activeLinks(root); } catch { return null; } })(),
    talimat: talimatSummary(root),
    sohbet: latestSummary(root),
    sohbetBekleyen: [...chatProblems(root), ...staleSummary(root, { env })],
    kimlik: identityLine(root),
    ders: { iz: openTraces(root).length, oneri: pendingLessons(root).length },
    kayit: { level: env.KEEL_SOHBET === '0' ? 'kapalı (KEEL_SOHBET=0)' : chatLevel(root, plat?.id ?? plat?.name ?? plat), error: chatHookError(root) },
    adim: adimSummary(root),
    yayim: unreleased(root),
    kararlar: recentEntries(root, 5),
    committer: { status: committerStatus(root, { env }), foreign: foreignIdentity(root, { env, home }), machine: machineCommitter({ env, home: home ?? env.USERPROFILE ?? env.HOME }) },
    stale: sess.stale,
    sessionActive: sess.active,
    kesif,
    missing,
  };
}

// Keel kilidi (ADR 0016): yok | geçersiz | temiz | sapma. Keel kökünde ve harness (thin/attached) projede kilit beklenmez.
function keelLock(root) {
  const ws = resolveWorkspace(root);
  if (isManagedMode(ws.mode)) return null;
  const card = json(path.join(root, 'agent.config.json')) || {};
  if (card.kind && card.kind !== 'project') return null;
  let lock;
  try { lock = readLock(root); } catch { return { state: 'invalid' }; }
  if (!lock) return { state: 'none' };
  if (validateLock(lock).length) return { state: 'invalid' };
  const drift = lockStatus(root, lock).filter((e) => e.state !== 'clean');
  return { state: drift.length ? 'drift' : 'clean', version: lock.keel.version, drift: drift.map((e) => e.path) };
}

const STALE_HOURS = 4;
const hoursSince = (iso) => { const t = Date.parse(iso); return Number.isNaN(t) ? NaN : (Date.now() - t) / 3600000; };

// Bayat aktif oturumlar (ADR 0033, Q-007): kapsam, son sinyal yaşı, `Session:` trailer'lı commit'ler,
// kapsamdaki commit'lenmemiş değişiklikler ve worktree. open raporunda karar istenir; sessizce atlanmaz.
function sessionReport(root) {
  let sessions;
  try { sessions = loadSessions(root); } catch { return { stale: [], active: 0 }; }
  return {
    stale: sessions
      .filter((s) => s.status === 'active' && hoursSince(s.heartbeatAt) >= STALE_HOURS)
      .map((s) => {
      const tree = sessionTree(s, root);
      const info = {
        id: s.id, agent: s.agent || '', stage: s.stage || '', scope: [].concat(s.scope ?? []),
        heartbeatAt: s.heartbeatAt || '', ageHours: Math.floor(hoursSince(s.heartbeatAt)),
        branch: s.branch || '', worktree: s.worktree || '', commits: [], dirty: [],
      };
      if (!tree || !existsSync(tree)) return info;
      const lg = spawnSync('git', ['-C', tree, 'log', '--grep', `Session: ${s.id}`, '--format=%h %s', '-n', '10'], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
      if (lg.status === 0) info.commits = lg.stdout.split(/\r?\n/).filter(Boolean);
      const st = spawnSync('git', ['-C', tree, 'status', '--porcelain'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
      if (st.status === 0) {
        info.dirty = st.stdout.split(/\r?\n/).filter(Boolean).map((l) => l.slice(3).replace(/^"|"$/g, ''))
          .filter((p) => info.scope.some((sc) => pathWithin(p.replace(/\\/g, '/'), sc))).slice(0, 10);
      }
      return info;
      }),
    active: sessions.filter((s) => s.status === 'active').length,
  };
}

export function formatOpen(r) {
  const skill = r.skills.matches.length
    ? r.skills.matches.map((s) => `${s.name} (${s.scope}; ${s.why.join(', ')})`).join(', ')
    : `yok (${r.skills.total} skill tarandı, uyan yok → skills/README.md)`;
  const teamSug = (r.kesif?.pending || []).find((e) => e.kind === 'team');
  const team = r.team ? `${r.team}${r.independentStages.length ? ` (bağımsız inceleme: ${r.independentStages.join('/')})` : ''}` : (teamSug ? `yok → keşif önerisi: new-team "${teamSug.name}" (Q-…)` : 'yok');
  const eksik = [...r.missing];
  if (r.verify.fail) eksik.push(`verify ${r.verify.fail} FAIL`);
  if (r.openQuestions) eksik.push(`${r.openQuestions} açık soru`);
  const lines = [];
  lines.push(`open: ${r.root}  (keel ${r.keelVersion || '?'} · profil ${r.profile || '?'})`);
  if (r.kimlik) lines.push(r.kimlik);
  lines.push(`Platform: ${r.platform ? `${r.platform.name} (${r.platform.evidence})${r.adapter ? ' → ' + r.adapter : ''}` : 'belirlenmedi → .agents/adapters/README.md tablosundan kendi adaptörünü oku'}`);
  const d = r.modeDecide || { effective: 'tek-ajan', mod: 'tek-ajan', reason: '', parts: [] };
  const modText = d.effective === 'subagent'
    ? `subagent — ${d.reason} (parçalar: ${d.parts.join(' | ')})`
    : d.mod === 'subagent'
      ? `tek ajan — öneri subagent ama ${d.reason} (parçalar: ${d.parts.join(' | ')})`
      : `tek ajan${d.reason ? ` — ${d.reason}` : ''}`;
  lines.push(`Stack: ${r.stack || '[?]'} / Skill: ${skill} / Ekip: ${team} / Mod: ${modText}; Review/Release → ekip + bağımsız inceleme / Eksik: ${eksik.length ? eksik.join('; ') : 'yok'}`);
  const ws = r.workstyle?.mod;
  if (ws === 'orkestrator') lines.push('Çalışma: orkestratör — kalıcı tercih (ADR 0056); protokol .agents/workflows/orchestration.md §1b — bağımsız işler alt ajana, plan/doğrulama/sentez burada, ara sözler triage; değiştir: keel workstyle --set tek-ajan|auto');
  else if (ws === 'auto') lines.push('Çalışma: otomatik — ajan orkestratör ölçütlerini (orchestration.md §1b) her işte değerlendirip karar verir; sabitlemek: keel workstyle --set tek-ajan|orkestrator');
  else if (ws === 'tek-ajan') lines.push('Çalışma: tek ajan — orkestratör protokolü kapalı; açmak: keel workstyle --set orkestrator|auto');
  if (r.lock) {
    const l = r.lock;
    lines.push('Keel kilidi: ' + (l.state === 'none' ? `yok (${LOCK_PATH}) — eski düzen; node <keel>/scripts/keel.mjs upgrade <proje> --dry-run (kilitsizse adopt yapar)`
      : l.state === 'invalid' ? `GEÇERSİZ (${LOCK_PATH}) — elle düzenleme; keel kökünden yeniden yaz`
      : l.state === 'clean' ? `${l.version} · temiz`
      : `${l.version} · SAPMA ${l.drift.length} dosya (${l.drift.slice(0, 3).join(', ')}${l.drift.length > 3 ? ', …' : ''}) — keel dosyasını elle değiştirme; node ${existsSync(path.join(r.root, '.agents/bin/keel.mjs')) ? '.agents/bin' : 'scripts'}/keel.mjs status`));
  }
  if (r.keelUpdate) {
    const bin = existsSync(path.join(r.root, '.agents/bin/keel.mjs')) ? '.agents/bin' : 'scripts';
    lines.push(`Keel güncellemesi: ${r.keelUpdate.from || '?'} → ${r.keelUpdate.to} — node ${bin}/keel.mjs upgrade --dry-run, sonra --dry-run olmadan; manual / .keel-new satırlarını çöz`);
  }
  if (r.yuk) lines.push(r.yuk);
  if (r.yeniSurum) lines.push(`Yeni Keel sürümü: ${r.yeniSurum.from} → ${r.yeniSurum.to} — kullanıcıya söyle; isterse keel klasöründe git pull, sonra projede upgrade --dry-run (kapatmak için: KEEL_SURUM_KONTROL=0)`);
  if (r.memory) lines.push(memoryLine(r.memory));
  if (r.branch) lines.push(`Dal stratejisi: ${r.branch.strategy}${r.branch.notes.length ? ' — ' + r.branch.notes.join('; ') + ' (align --apply --normalize-branches)' : ''}`);
  const waiting = formatUnreleased(r.yayim, existsSync(path.join(r.root, '.agents/bin/keel.mjs')) ? '.agents/bin' : 'scripts');
  if (waiting) lines.push(waiting);
  if (r.committer) lines.push(`Committer: ${formatStatus(r.committer.status, r.committer.machine, r.committer.foreign)}`);
  lines.push(`Denetim: verify ${r.verify.fail ? 'BAŞARISIZ' : 'TAMAM'} (${r.verify.fail} FAIL, ${r.verify.warn} WARN)`);
  for (const f of r.verify.findings.slice(0, 5)) lines.push(`  [${f.severity}] ${f.id} ${f.message}${f.file ? ' → ' + f.file : ''}`);
  lines.push(`Sıradaki adım: ${r.next || '[?] CONTEXT.md içinde yok'}`);
  // ADR 0023: odak kilidi kalıcı sırada; ajan yeni isteği sıraya alır, aktif iş bitmeden konuyu değiştirmez.
  if (r.kesif?.pending?.length) {
    const ks = r.kesif.pending.slice(0, 3).map((e) => `${e.kind}:${e.name}`).join(', ');
    lines.push(`Keşif: ${r.kesif.pending.length} öneri (${ks}${r.kesif.pending.length > 3 ? ', …' : ''}) — ayrıntı: keel.mjs recon list`);
  }
  if (r.queue) lines.push(formatSummary(r.queue, { bin: existsSync(path.join(r.root, '.agents/bin/keel.mjs')) ? '.agents/bin' : 'scripts', skill: existsSync(path.join(r.root, 'skills/odak-sira/SKILL.md')) }));
  if (r.links) lines.push(`Bağlar: ${r.links.id} → ${r.links.out.length ? r.links.out.join(', ') : 'bağ yok (queue link aktif <kimlik>)'}${r.links.in.length ? ` · ona bağlı: ${r.links.in.join(', ')}` : ''} ${r.links.warns ? ` · ${r.links.warns} bağ uyarısı (keel.mjs graph check)` : ''} — ayrıntı: keel.mjs graph --format toon --focus ${r.links.id}`);
  // R14: oturum kapalıysa yazımdan önce oturum açılması önerilir (otOMatik açılmaz — ajan kararı).
  if (r.sessionActive === 0) lines.push('Oturum: yok — R14: ilk yazımdan önce session open + session start önerilir (keel session open --task "<istek>"; ardından session start --agent <ad> --scope <yollar>)');
  else if (r.sessionActive > 1) lines.push(`Oturum: ${r.sessionActive} aktif`);
  if (r.stale?.length) {
    lines.push(`Bayat oturum: ${r.stale.length} — karar ver: sürdür (session resume --id <kimlik>), bırak (session release --id <kimlik>), sahiplen (kapsamı al: session start --agent <ad> --scope <yollar>)`);
    for (const s of r.stale.slice(0, 3)) {
      lines.push(`  ${s.id} | ${s.agent}${s.stage ? ` [${s.stage}]` : ''} | kapsam: ${s.scope.join(', ') || '*'} | son sinyal: ${s.heartbeatAt} (${s.ageHours} sa önce)${s.branch ? ` | dal: ${s.branch}` : ''}${s.worktree ? ` | agac: ${s.worktree}` : ''}`);
      for (const c of s.commits.slice(0, 3)) lines.push(`    commit: ${c}`);
      if (s.dirty.length) lines.push(`    kapsamda commit'siz: ${s.dirty.length} dosya — ${s.dirty.slice(0, 3).join(', ')}${s.dirty.length > 3 ? ', …' : ''}`);
      if (!s.commits.length) lines.push('    commit: yok (eski oturum — Session: trailer öncesi)');
    }
    if (r.stale.length > 3) lines.push(`  … ${r.stale.length - 3} bayat oturum daha (session list)`);
  }
  if (r.talimat !== undefined) lines.push(formatTalimatSummary(r.talimat, existsSync(path.join(r.root, '.agents/bin/keel.mjs')) ? '.agents/bin' : 'scripts'));
  if (r.yarim) lines.push(`Yarım oturum: ${r.yarim} — dökümü (.agentwork/chats/), açık talimatları ve git log'u oku; sonra step takeover --note "<ne yarım kalmış>" ya da keel.mjs close. Karar verilmeden checkpoint geçmez`);
  if (r.kapanis) lines.push(`Yarım kapanış: ${r.kapanis.bitti.length} halka tamam (${r.kapanis.bitti.at(-1) ?? 'başta'}) — sürdür: keel.mjs close`);
  if (r.adim?.open.length) lines.push(`Seçimler: ${r.adim.open.length} eksik / ${r.adim.choices} — ${r.adim.open.slice(0, 6).join(', ')}${r.adim.open.length > 6 ? ' …' : ''}. Kullanıcıya sor, kaydet (keel.mjs step list); kapanış ve sürüm bunlarla kapanmaz`);
  if (r.adim?.agent.length) lines.push(`Ajanın seçtiği, kullanıcıya sunulacak: ${r.adim.agent.join(', ')} (onay: keel.mjs step approve <ad> --by user)`);
  if (r.adim && !r.adim.enforce) lines.push('UYARI: zorunlu kapılar kapalı (agent.config.json → sdlc.enforce)');
  if (r.ders?.iz || r.ders?.oneri) lines.push(`Ders defteri: ${r.ders.iz} cevap bekleyen iz, ${r.ders.oneri} kullanıcı onayı bekleyen öneri (keel.mjs lesson)`);
  if (r.kayit?.level) {
    const hint = { otomatik: ' — her yanıtta, yerel ve maskeli', hatırlatmalı: ' — bu araç kayıt yolunu vermiyor; kararları özete kendin yaz, kapat denetler', 'hook kurulu değil': ' — keel.mjs upgrade kurar' }[r.kayit.level] ?? '';
    lines.push(`Sohbet kaydı: ${r.kayit.level}${hint}${r.kayit.error ? ` · [UYARI] son yazım başarısız: ${r.kayit.error}` : ''}`);
  }
  if (r.sohbet) lines.push(`Son sohbet özeti: ${r.sohbet} — kararlar, açık sorular ve kalınan yer; işe başlamadan oku`);
  if (r.sohbetBekleyen?.length) lines.push(`Sohbet bekliyor: ${r.sohbetBekleyen.length} bulgu — ${r.sohbetBekleyen.slice(0, 3).join('; ')}${r.sohbetBekleyen.length > 3 ? ' …' : ''} → skills/sohbet-kaydi/SKILL.md (önceki oturumun kaydı; yeni işle karıştırma)`);
  // Q-008: son çalışma zamanı kararları — ajan kararları kullanıcıya sunulur, geri alma karar günlüğünden.
  if (r.kararlar?.length) {
    lines.push(`Kararlar: ${r.kararlar.map((k) => `${k.id} ${k.kind === 'onay' ? 'onay' : 'ajan kararı'}${k.reversed ? ' (geri alındı)' : ''} — ${k.what}`).join(' · ')}`);
    lines.push('  geri al: node <bin>/keel.mjs decision revert <K-NNN> --why "<neden>" · yeni: decision add --class ajan|kullanici');
  }
  if (r.briefMissing && existsSync(path.join(r.root, 'skills/proje-tarifi/SKILL.md'))) lines.push('Proje tarifi: eksik — skills/proje-tarifi/SKILL.md (algılanamayanı kullanıcıya sor: amaç, alan, bitiş ölçütü…; CONTEXT.md ve agent.config.json brief alanına yaz)');
  // ADR 0019: AGENTS.md kısa kural + dizin; akış orkestratör skill'inde. Hook'la açılan araç da bunu görür.
  if (existsSync(path.join(r.root, 'skills/keel-akis/SKILL.md'))) lines.push('Akış: skills/keel-akis/SKILL.md — duruma uyan skill\'i seç (AGENTS.md §3 dizini); araç skill yüklemiyorsa SKILL.md dosyasını oku');
  return lines.join('\n');
}

// Proje Keel’le hizalı mı (sürüm aynı olsa da): keel bulunursa onun yükseltme planı kuru çalıştırılır (dosya yazmaz).
// Keel yolu künyedeki sourceKeel, KEEL_HOME (eski adlar da okunur), makine kurulumu (keel.mjs install) ya da ~/.keel; hiçbiri yoksa ajan kullanıcıya sorar.
export async function keelAlignment(root, { env = process.env } = {}) {
  const card = cardFor(root) || {};
  if (isKeelRoot(root) || (card.kind && card.kind !== 'project')) return null;
  // Bağlı projede kilit ve motor dosyası yoktur: hiza, kayıtlı sürümle kurulu sürümün karşılaştırmasıdır.
  const ws = resolveWorkspace(root, env);
  if (isManagedMode(ws.mode)) {
    const [reg, own] = [ws.registryEntry?.keelVersion, card.keelVersion].map((v) => String(v ?? '').replace(/^\^/, '')), to = keelVersionAt(ENGINE_ROOT);
    // keel.json depoyla gelir: başkası daha yeni Keel ile yenilemiş olabilir.
    if (versionNewer(own, to)) return { state: 'linked-ahead', keel: ENGINE_ROOT, from: own, to };
    const from = reg || own;
    return { state: versionNewer(to, from) ? 'linked-behind' : 'aligned', keel: ENGINE_ROOT, from, to };
  }
  const keel = findKeel(root, env);
  if (!keel) return { state: 'unknown' };
  if (!existsSync(path.join(root, LOCK_PATH))) return { state: 'nolock', keel };
  try {
    const { planUpgrade } = await import(pathToFileURL(path.join(keel, 'scripts/lib/upgrade.mjs')).href);
    const plan = await planUpgrade(keel, root, { git: false });
    const changes = plan.actions.filter((a) => a.action !== 'keep').length
      + plan.migrations.reduce((n, m) => n + m.changes.length, 0) + (plan.reconcile ?? []).length + (plan.projectDocs ?? []).length + (plan.adrList ? 1 : 0);
    return { state: changes || plan.manual.length ? 'behind' : 'aligned', keel, changes, manual: plan.manual.length, to: plan.to.version };
  } catch (e) {
    return { state: 'error', keel, error: e.message };
  }
}

export function formatAlignment(a, bin) {
  if (!a) return '';
  const up = `node ${bin}/keel.mjs upgrade --dry-run, sonra --dry-run olmadan; manual / .keel-new satırlarını çöz, verify ile bitir`;
  if (a.state === 'unknown') return `Keel hizası: keel klasörü bilinmiyor — kullanıcıya keel klasörünü sor; KEEL_HOME=<keel> ile open'ı tekrarla (upgrade künyedeki sourceKeel’i yazar; kalıcı kayıt: node <keel>/scripts/keel.mjs install)`;
  if (a.state === 'linked-behind') return `Keel hizası: ${a.from || '?'} ile bağlı, kurulu Keel ${a.to} — keel upgrade --dry-run, sonra --dry-run olmadan`;
  if (a.state === 'linked-ahead') return `Keel hizası: proje daha yeni Keel ile bağlanmış (${a.from}), kurulu Keel ${a.to} — önce keel update`;
  if (a.state === 'nolock') return `Keel hizası: kilit yok → ${up} (kilitsizse adopt yapar) · keel ${a.keel}`;
  if (a.state === 'error') return `Keel hizası: ölçülemedi (${a.error}) · keel ${a.keel}`;
  if (a.state === 'aligned') return `Keel hizası: hizalı · keel ${a.keel}`;
  return `Keel hizası: ${a.changes} değişiklik${a.manual ? `, ${a.manual} manual` : ''} bekliyor (keel ${a.to}) — ${up} · keel ${a.keel}`;
}

// hook: ajan aracının oturum açılış hook'u çağırır (ADR 0018); çıktı bağlama girer, çıkış hep 0 (oturum durmaz).
export async function runOpenCli({ root, task = '', asJson = false, hook = false, log = console.log, env = process.env } = {}) {
  const r = open(root, { task, env });
  noteOpening(r.root, env);
  r.yarim = unfinishedProblem(r.root);
  r.kapanis = readClosing(r.root);
  r.alignment = await keelAlignment(r.root, { env });
  if (asJson) log(JSON.stringify(r, null, 2));
  else {
    const text = formatOpen(r);
    const line = formatAlignment(r.alignment, existsSync(path.join(r.root, '.agents/bin/keel.mjs')) ? '.agents/bin' : 'scripts');
    let outText = text;
    if (line) {
      // Kilit (ve varsa "Keel güncellemesi") satırının altına: sürüm aynı olsa da bekleyen keel farkını söyler.
      const out = text.split('\n');
      let at = out.findIndex((l) => l.startsWith('Keel güncellemesi:'));
      if (at < 0) at = out.findIndex((l) => l.startsWith('Keel kilidi:'));
      out.splice(at >= 0 ? at + 1 : 2, 0, line);
      outText = out.join('\n');
    }
    // Devin hook'u bağlamı JSON ile ister; düz metin stdout'u yok sayar.
    if (hook && env.DEVIN_PROJECT_DIR) {
      // KEEL_ASCII_OUT (wscript/keel-hidden.js sarmalayıcısı): StdOut.Write
      // konsol OEM kodlamasıyla yazar; JSON'u \uXXXX kaçışlı saf-ASCII bas.
      // Kaçışlar yalnız string içeriğinde geçer — JSON geçerliliği korunur.
      const json = JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: outText } });
      log(env.KEEL_ASCII_OUT ? json.replace(/[^\x00-\x7F]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`) : json);
    } else {
      log(outText);
    }
  }
  return r.verify.fail && !hook ? 1 : 0;
}
