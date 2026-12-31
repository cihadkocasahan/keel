// checkpoint.mjs — kapıları koşar, sonra commit atar. "Bitti" ile "kaydedildi" arasındaki boşluğu kapatır.
//
//   node scripts/keel.mjs checkpoint --message "<tek satır özet>" (--files a,b | --files-from <dosya> | --all)
//        [--project <klasör>] [--session-id <kimlik>] [--dry-run] [--skip-gates] [--no-handoff]
//        [--milestone "<ad>"] [--evidence <review.json> | --acknowledge-critical] [--include-project-code]
//        [--no-docs "<neden>"]   doküman kapısını gerekçeyle geçer (gerekçe commit gövdesine yazılır)
//        [--instruction T-…[,T-…]]  commit'i talimat defteri kaydına bağlar (gövdeye `Talimat:` satırı; kimlik defterde olmalı)
//        [--trivial "<neden>"]  sdlc.enforce açıkken talimatsız küçük feat/fix (gövdeye `Trivial:` satırı; sdlc.mjs)
//
// Çıkış: 0 commit atıldı (veya değişiklik yok) · 1 kapı kırmızı / git hatası · 2 kullanım hatası veya
// kritik yüzey duraklaması · 3 keel kökünde projelerin commit edilmemiş kodu var.
// scripts/checkpoint.ps1 bu modüle devreden ince sarmalayıcıdır.
import { sdlcFindings, sdlcSettings, WORK_TYPES } from './sdlc.mjs';
import { closeProblems, openingProblem, testProblem, unfinishedProblem } from './step.mjs';
import { saveChat } from './chat.mjs';
import { abilityRows } from './capability.mjs';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sessionCommand, loadSessions, pathWithin, protectRecord, readPathList, sessionFiles, sessionTree } from './session.mjs';
import { pushBranch, remoteOf } from './session-remote.mjs';
import { samePath } from './worktree.mjs';
import { verifyEvidence } from './project-workflow.mjs';
import { docGate, isCodePath } from './doc-check.mjs';
import { GRAPH_PATH, refreshGraph } from './graph.mjs';
import { loadLedger, openEntries } from './instruction.mjs';
import { existingRefs, hasTool, detectAgent, readText, slugify, today, toolRel, withProjectLock } from './util.mjs';
import { currentWork, workIds } from './work-unit.mjs';
import { guardCommitter } from './committer.mjs';
import { verify } from './verify.mjs';
import { onayKapsar } from './decision.mjs';
import { unreadMail } from './mail.mjs';
import { describeLoss, ownFiles, riskOf, testLoss, trivialProblem, knownPaths, needsSizeCheck } from './safety.mjs';

const fail = (message, exitCode = 1) => Object.assign(new Error(message), { exitCode });
class Exit { constructor(code) { this.code = code; } }

const git = (cwd, args, opts = {}) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
const lines = (s) => String(s ?? '').split(/\r?\n/).filter((l) => l.length);

function block(text, id) {
  const m = new RegExp(`<!--\\s*@id:${id}[^>]*-->`).exec(text);
  if (!m) return null;
  const start = m.index + m[0].length;
  const end = text.indexOf('<!-- @end -->', start);
  return end > 0 ? { start, end, body: text.slice(start, end) } : null;
}

// CONTEXT.md kökte, handoff docs/ altında: kopyalanan metindeki göreli markdown bağlantıları docs/'a göre yeniden yazılır
// (yoksa `[x](docs/a.md)` handoff'ta `docs/docs/a.md`'ye gider ve verify R09 kırık link verir).
export function rebaseLinks(text, to = 'docs') {
  return String(text).replace(/\]\(([^)\s]+)\)/g, (m, target) => {
    if (/^(?:[a-z][a-z0-9+.-]*:|#|\/)/i.test(target)) return m;
    const [file, hash = ''] = target.split(/(?=#)/);
    const rel = path.posix.relative(to, path.posix.normalize(file)) || '.';
    return `](${rel}${hash})`;
  });
}

const DONE_KEEP = 8;
// CONTEXT NEXT → handoff NEXT; son iş ve DONE satırı. Sözleşme iki NEXT'in eşit olmasını ister.
export function updateHandoff(base, message) {
  const ctx = path.join(base, 'CONTEXT.md'), hf = path.join(base, 'docs/handoff.md');
  if (!existsSync(ctx) || !existsSync(hf)) return '';
  const oneLine = (String(message).split(/\r?\n/).find((l) => l.trim()) ?? '').trim();
  const ctxText = readText(ctx);
  let hfText = readText(hf);
  let nextBody = '';
  const cn = block(ctxText, 'NEXT');
  if (cn) {
    nextBody = rebaseLinks(cn.body);
    const hn = block(hfText, 'NEXT');
    if (hn) hfText = hfText.slice(0, hn.start) + nextBody + hfText.slice(hn.end);
  }
  const day = today();
  // Lite profil: anchor yok; CONTEXT "Sıradaki adım" satırı handoff "Sonraki adım" satırına taşınır.
  if (!cn) {
    const step = rebaseLinks(/^\s*-\s*\*\*Sıradaki adım:\*\*\s*(.+)$/m.exec(ctxText)?.[1]?.trim() ?? '');
    if (step && /^- \*\*Sonraki adım:\*\*.*$/m.test(hfText)) {
      hfText = hfText.replace(/^- \*\*Sonraki adım:\*\*.*$/m, () => `- **Sonraki adım:** ${step}`);
      nextBody = step;
    }
    if (!/^- \*\*Son iş:\*\*/m.test(hfText)) hfText = hfText.replace(/^(- \*\*Tarih:\*\*.*)$/m, (m) => `${m}\n- **Son iş:** ${oneLine}`);
  }
  // İngilizce yazılmış devirde (Date / Last work) de aynı iki satır yenilenir; yoksa devir eski işi gösterir.
  hfText = hfText.replace(/^- \*\*(Tarih|Date):\*\*.*$/m, (m, ad) => `- **${ad}:** ${day}`);
  hfText = hfText.replace(/^- \*\*(Son iş|Last work):\*\*.*$/m, (m, ad) => `- **${ad}:** ${oneLine}`);
  const done = block(hfText, 'DONE');
  if (done) {
    const entry = `- ${day} — ${oneLine}`;
    if (!done.body.includes(entry)) hfText = hfText.slice(0, done.end) + entry + '\r\n' + hfText.slice(done.end);
    // Devir en fazla 30 satırdır: checkpoint'in yazdığı satırların yalnız son 8'i durur, eskisi git geçmişindedir. Elle yazılan satıra dokunulmaz.
    const now = block(hfText, 'DONE'), lines = now.body.split('\n'), auto = lines.filter((l) => /^- \d{4}-\d{2}-\d{2} — /.test(l));
    const drop = new Set(auto.slice(0, -DONE_KEEP));
    if (drop.size) hfText = hfText.slice(0, now.start) + lines.filter((l) => !drop.has(l)).join('\n') + hfText.slice(now.end);
  }
  writeFileSync(hf, hfText);
  return nextBody.trim();
}

export function writeMilestoneHandoff(base, name, message) {
  const day = today();
  const slug = slugify(name) || 'milestone';
  const dir = path.join(base, 'docs/handoffs');
  mkdirSync(dir, { recursive: true });
  const d = new Date();
  const hms = [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join('') + String(d.getMilliseconds()).padStart(3, '0');
  const out = path.join(dir, `${day}-${slug}-${hms}-${randomUUID().replace(/-/g, '').slice(0, 8)}.md`);

  let branch = '-', rev = '-';
  if (existsSync(path.join(base, '.git'))) {
    const b = git(base, ['rev-parse', '--abbrev-ref', 'HEAD']);
    if (b.status === 0 && b.stdout.trim()) branch = b.stdout.trim();
    const r = git(base, ['rev-parse', '--short', 'HEAD']);
    if (r.status === 0 && r.stdout.trim()) rev = r.stdout.trim();
  }
  let now = '', next = '';
  const ctx = path.join(base, 'CONTEXT.md');
  if (existsSync(ctx)) {
    const t = readText(ctx);
    now = block(t, 'NOW')?.body.trim() ?? '';
    next = block(t, 'NEXT')?.body.trim() ?? '';
  }
  const sess = [];
  const logFile = sessionFiles(base).log;
  if (existsSync(logFile)) {
    for (const ln of lines(readText(logFile)).slice(-10)) {
      try {
        const o = JSON.parse(ln);
        protectRecord(o);
        sess.push(`- \`${o.id}\` (${o.agent}) [${o.status}]: ${o.summary || '-'}`);
      } catch { /* bozuk satır atlanır */ }
    }
  }
  if (!sess.length) sess.push('- (oturum logu yok)');
  const content = [
    `# Milestone Handoff — ${name}`, '',
    `- **Tarih:** ${day}`,
    `- **Dal / Revizyon:** \`${branch}\` @ \`${rev}\``,
    `- **Özet:** ${message}`, '',
    '## Mevcut Durum (NOW)', '', now, '',
    '## Oturum Kayıtları', '', sess.join('\r\n'), '',
    '## Sıradaki Adım (NEXT)', '', next,
  ].join('\n');
  // Boş NEXT dosya sonunda boş satır bırakmasın (git diff --check kapısı).
  writeFileSync(out, content.replace(/\s+$/, '') + os.EOL);
  return out;
}

const CRITICAL_AREAS = ['release', 'communications', 'recovery', 'platform'];
const CRITICAL_FALLBACK = /^(setup.*\.iss|scripts\/publish-.*\.ps1|Dockerfile|docker-compose\.ya?ml|backups\/|nas-recovery\/)/i;

export function criticalHits(target, selected) {
  const paths = [];
  const wf = path.join(target, '.agents/project-workflow.json');
  if (existsSync(wf)) {
    try {
      const signals = JSON.parse(readText(wf)).signals ?? {};
      for (const area of CRITICAL_AREAS) {
        for (const p of [].concat(signals[area] ?? [])) if (p) paths.push(String(p).replace(/\\/g, '/').replace(/\/+$/, ''));
      }
    } catch { /* bozuk profil: yalnız yedek desen */ }
  }
  const hits = [];
  for (const sel of selected) {
    const n = String(sel).replace(/\\/g, '/').replace(/^[./]+/, '');
    const low = n.toLowerCase();
    const hit = paths.some((p) => low === p.toLowerCase() || low.startsWith(p.toLowerCase() + '/')) || CRITICAL_FALLBACK.test(n);
    if (hit && !hits.includes(n)) hits.push(n);
  }
  return hits;
}

// verify bulgularını seçilen dosya kümesine indirger (Q-012): seçici commit'te kapı yalnız
// seçilen dosyaları ölçer; seçilmeyen kirli dosyanın bulgusu commit'i durdurmaz.
// Dosyasız (proje düzeyi) bulgular her zaman sayılır; dizin bulgusu altındaki seçimi kapsar.
export function scopeFindings(findings, selected) {
  const norm = (p) => String(p ?? '').replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');
  const sel = selected.map(norm).filter(Boolean);
  return findings.filter((f) => {
    const file = norm(f.file);
    if (!file) return true;
    return sel.some((s) => file === s || file.startsWith(s + '/') || s.startsWith(file + '/'));
  });
}

function gates(keelRoot, target, selected, o, log) {
  const node = process.execPath;
  const cli = path.join(...(hasTool(target, 'keel.mjs') ? [target, toolRel(target, 'keel.mjs')] : [keelRoot, toolRel(keelRoot, 'keel.mjs') ?? 'scripts/keel.mjs']));
  const run = (args) => spawnSync(node, args, { stdio: 'inherit', cwd: target }).status ?? 1;

  if (hasTool(target, 'verify.ps1', 'keel.mjs')) {
    if (o.all) {
      if (run([cli, 'verify', '--root', target, '--strict']) !== 0) { log('CHECKPOINT: FAIL — verify kırmızı, commit atılmadı.'); throw new Exit(1); }
    } else {
      // --files/--files-from: verify'ı süreç içinde koşturup bulguları seçime indirger.
      // --strict eşdeğeri: kapsam içindeki her bulgu (WARN dahil) commit'i durdurur.
      let res;
      try { res = verify(target); }
      catch (e) { log(`CHECKPOINT: FAIL — verify koşulamadı: ${e.message}.`); throw new Exit(1); }
      const hits = scopeFindings(res.findings ?? [], selected);
      if (hits.length) {
        const fails = hits.filter((f) => f.severity === 'FAIL').length;
        for (const f of hits.slice(0, 12)) log(`  [verify] ${f.severity} ${f.id} ${f.message}${f.file ? ' → ' + f.file : ''}`);
        if (hits.length > 12) log(`  [verify] … ${hits.length - 12} bulgu daha`);
        log(`CHECKPOINT: FAIL — verify seçilen dosyalarda ${fails} FAIL / ${hits.length - fails} WARN, commit atılmadı (--all tüm depoyu ölçer).`);
        throw new Exit(1);
      }
    }
  }
  // Oturum içinde INDEX.md ortak üretilen dosyadır: kapsamdaki commit'i durdurmaz, aynı ağaçtaki son oturum
  // kapanırken (`session end`, izole oturumda `session end --merge`) iş dalında tazelenir (ADR 0025).
  if (!o.sessionId && hasTool(target, 'index.ps1', 'lib/index.mjs')) {
    if (run([cli, 'index', '--root', target, '--check']) !== 0) { log('CHECKPOINT: FAIL — INDEX bayat, commit atılmadı.'); throw new Exit(1); }
  }
  if (hasTool(target, 'handoff-check.mjs')) {
    if (run([path.join(target, toolRel(target, 'handoff-check.mjs'))]) !== 0) {
      log('CHECKPOINT: FAIL — devir tutarsız (CONTEXT NEXT ≠ handoff NEXT), commit atılmadı.');
      throw new Exit(1);
    }
  }

  // Doküman kapısı: seçilen dosyalarda kırık yol, kod var doküman yok, feat/fix'te CHANGELOG yok → commit yok.
  const docProblems = docGate(target, selected, { message: o.message ?? '', session: !!o.sharedTree, noDocs: o.noDocs ?? '' });
  if (docProblems.length) {
    for (const p of docProblems) log(`  [doküman] ${p}`);
    log('CHECKPOINT: FAIL — doküman kapısı kırmızı, commit atılmadı (skills/docs-sync/SKILL.md).');
    throw new Exit(1);
  }
  if (o.noDocs) log(`  doküman: gerekmedi — ${o.noDocs}`);

  const hits = criticalHits(target, selected);
  if (!hits.length) return;
  // Q-008: docs/decisions.md'de kapsamı karşılayan, geri alınmamış kullanıcı onayı varsa tekrar sormaz.
  const needed = hits.filter((h) => !onayKapsar(target, h));
  if (!needed.length) {
    log(`  [onay] kritik yüzey karar günlüğündeki kullanıcı onayıyla kapsanıyor: ${hits.join(', ')}`);
    return;
  }
  if (o.evidence) {
    const head = git(target, ['rev-parse', '--verify', '--quiet', 'HEAD']).stdout.trim();
    if (head) {
      try { verifyEvidence(target, { stage: 'Review', revision: head, evidence: o.evidence }, log); }
      catch (e) {
        log(`project-workflow: ${e.message}`);
        log('CHECKPOINT: FAIL — kritik yüzey review kanıtı geçersiz.');
        throw new Exit(1);
      }
    }
  } else if (!o.acknowledgeCritical) {
    log(`[INTERRUPT] Kritik yuzey degisikligi tespit edildi: ${needed.join(', ')}`);
    log('  Kayıtlı onay: node <bin>/keel.mjs decision add --class kullanici --what "<karar>" --scope <yol> --approved-by "<kullanıcı>" (onay verilince kapı tekrar sormaz).');
    log('  Devam etmek icin --evidence <review.json> veya kullanici onayiyla --acknowledge-critical verin.');
    throw new Exit(2);
  }
}

function resolveTarget(keelRoot, project, cwd) {
  if (!project) return keelRoot;
  // Göreli yol önce çağrılan dizine göre çözülür: proje içinden `--project .` keel kökünü değil projeyi göstersin.
  let candidate = path.resolve(cwd, project);
  if (!existsSync(candidate)) candidate = path.resolve(keelRoot, project);
  if (!existsSync(candidate)) throw fail(`Hedef yok: ${candidate}`);
  return candidate;
}

// Windows'ta (core.fileMode=false) `commit --only` sahnedeki çalıştırma iznini düşürür; izinsiz hook Linux/macOS klonunda
// atlanır. İzin değişen dosya varsa commit geçici dizinle atılır; gerçek dizindeki öbür sahne kayıtlarına dokunulmaz.
function commitWithModes(target, staged, msgFile, hasHead) {
  if (!hasHead || git(target, ['config', '--type=bool', '--get', 'core.fileMode']).stdout.trim() !== 'false') return null;
  // Süren birleştirmede kısmi commit öbür tarafın dosyalarını düşürür; git'in kendisi reddetsin.
  if (existingRefs(target, ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD']).size) return null;
  const exec = (args) => new Set(lines(git(target, ['--literal-pathspecs', '-c', 'core.quotePath=false', ...args, '--', ...staged]).stdout).filter((l) => l.startsWith('100755 ')).map((l) => l.split('\t')[1]));
  const before = exec(['ls-tree', '-r', 'HEAD']);
  const gained = [...exec(['ls-files', '-s'])].filter((f) => !before.has(f));
  if (!gained.length) return null;
  const index = path.join(os.tmpdir(), `checkpoint-index-${randomUUID()}`);
  const env = { ...process.env, GIT_INDEX_FILE: index };
  const step = (args) => { const r = git(target, ['--literal-pathspecs', ...args], { env }); if (r.status !== 0) throw fail(`Geçici dizin kurulamadı: ${String(r.stderr).trim()}`); };
  try {
    step(['read-tree', 'HEAD']);
    const there = knownPaths(target, staged, (a) => git(target, ['--literal-pathspecs', ...a], { env }).stdout ?? '');
    step(['add', '-A', '-f', '--', ...there]); // -f: elle sahnelenmiş yok sayılan dosya da seçilmiş olabilir
    step(['update-index', '--chmod=+x', '--', ...gained]);
    const r = git(target, ['commit', '-q', '-F', msgFile], { env, stdio: 'inherit' });
    if (r.status === 0) {
      const sync = git(target, ['--literal-pathspecs', 'reset', '-q', 'HEAD', '--', ...staged]);
      if (sync.status !== 0) throw fail(`Commit atıldı ama git dizini eşitlenemedi (${String(sync.stderr).trim()}); yeni commit'ten önce: git reset -q`);
    }
    return r;
  } finally { rmSync(index, { force: true }); }
}

export async function checkpoint(keelRoot, o, log = console.log) {
  const message = String(o.message ?? '');
  const target = resolveTarget(keelRoot, o.project, o.cwd ?? process.cwd());
  // İnce (thin) projelerde .agents/bin ya da scripts/keel.mjs yoktur; dizin tazeleme
  // komutu kaynak Keel'den çalıştırılır (satır ~185'teki cli çözümüyle aynı kural).
  const keelCli = path.join(...(hasTool(target, 'keel.mjs') ? [target, toolRel(target, 'keel.mjs')] : [keelRoot, toolRel(keelRoot, 'keel.mjs') ?? 'scripts/keel.mjs']));
  if (!message.trim()) { log('KULLANIM: --message zorunlu (tek satır İngilizce özet).'); return 2; }
  if (!/^(feat|fix|chore|docs|refactor|test|perf|ci|build|style|revert)(\([^)]+\))?!?:\s+\S/.test(message.trim()))
    log('  UYARI: commit konusu Conventional Commits değil — "type(scope): summary" bekleniyor (skills/checkpoint-commit).');

  log('');
  log(`checkpoint: ${target}`);
  const top = git(target, ['rev-parse', '--show-toplevel']);
  if (top.status !== 0 || !top.stdout.trim()) { log('  git deposu yok — önce `git init` (ya da depo içinde çalış).'); return 2; }
  log(`  depo   : ${top.stdout.trim()}`);
  // İzole oturumun talimatı ana ağaçtaki defterde yazılmış olabilir.
  const own = loadLedger(target);
  const ledger = [...own, ...loadLedger(sessionFiles(target).root).filter((e) => !own.some((x) => x.id === e.id))];
  const talimat = String(o.talimat ?? '').split(',').map((t) => t.trim()).filter(Boolean);
  const unknown = talimat.filter((t) => !ledger.some((e) => e.id === t));
  if (unknown.length) { log(`  talimat defterde yok: ${unknown.join(', ')} — node <bin>/keel.mjs instruction list`); return 2; }
  // Tek açık talimat varsa commit ona bağlanır; birden çoksa ajan seçer.
  const enforce = sdlcSettings(target).enforce;
  if (enforce && !talimat.length && !o.trivial && !o.milestone) {
    const own = openEntries(ledger, o.sessionId || undefined);
    const only = own.length ? own : openEntries(ledger);
    if (only.length === 1) { talimat.push(only[0].id); log(`  talimat: ${only[0].id} (tek açık kayıt, kendiliğinden bağlandı)`); }
  }
  // İş birimi (ADR 0041): --work verilmediyse aktif iş ve açık sprint yazılır.
  const workRefs = o.work ? workIds(o.work) : currentWork(target);
  if (o.work && !workRefs.length) { log(`  --work Q-NNN ya da SPR-NNN olmalı: ${o.work}`); return 2; }
  const sdlc = sdlcFindings(target, { message, talimat, work: workRefs, trivial: o.trivial, milestone: o.milestone });
  if (enforce && !o.internal) {
    const p = openingProblem(target);
    if (p) sdlc.push(p);
    const left = unfinishedProblem(target);
    if (left) sdlc.push(`oturum: ${left} — keel.mjs step takeover --note "<ne yarım kalmış>" ya da keel.mjs close`);
    if (o.milestone) sdlc.push(...closeProblems(target, { ignore: ['acilis', 'talimat', 'kapat'] }));
  }
  if (sdlc.length) {
    log('  SDLC kapısı kırmızı (agent.config.json → sdlc.enforce):');
    for (const f of sdlc) log(`    - ${f}`);
    return 1;
  }
  if (!talimat.length && openEntries(ledger).length) log(`  not: açık talimat var (${openEntries(ledger).map((e) => e.id).join(', ')}); commit'i bağlamak için --instruction <kimlik>`);

  let files = o.files ?? null;
  if (o.filesFrom) {
    if (files?.length) throw fail('--files ile --files-from birlikte kullanılamaz.');
    files = readPathList(o.filesFrom);
  }
  const hasFiles = !!files?.length;
  if ((o.all && hasFiles) || (!o.all && !hasFiles) || (o.all && o.sessionId)) {
    throw fail('Kaydedilecek dosyaları --files veya --files-from ile belirtin. Tek başına çalışırken tüm değişiklikler için --all kullanın.');
  }

  let testNote = '', lossNote = '';
  let sha = '', nextText = '', pushOwn = null;
  try {
    const coord = sessionFiles(target).root;
    withProjectLock(coord, () => {
      const active = loadSessions(target, log).filter((s) => s.status === 'active');
      const own = o.sessionId ? active.find((s) => s.id === o.sessionId) : null;
      if (own?.mergeState === 'ready') throw fail(`Oturum teslim edildi; yeni iş için yeni oturum açın: ${own.id}`);
      if (o.sessionId && !own) throw fail(`Aktif oturum bulunamadı: ${o.sessionId}`);
      // İzole oturum yalnız kendi çalışma ağacında commit atar; başka ağaçtaki oturumlar bu ağacı paylaşmaz.
      if (own?.worktree && !samePath(own.worktree, target)) throw fail(`Bu oturumun checkpoint'i kendi çalışma ağacında atılır: ${own.worktree}`);
      if (active.some((s) => samePath(sessionTree(s, target), target)) && !own) throw fail('Aktif oturum var. --session-id ve --files zorunludur.');
      // R14: oturum kapalıyken yazım — hatırlat (bloklamaz; zorunluluk kullanıcı kararı).
      if (!own && active.length === 0) log('  not: aktif oturum yok — R14: yazımdan önce session open + session start önerilir (keel session open)');
      // Q-009: oturumun okunmamış postası commit çıktısında görünür (bloklamaz).
      if (own) {
        const un = unreadMail(coord, { id: own.id, agent: own.agent });
        if (un.length) log(`  [mail] ${un.length} okunmamis mesaj — session inbox --id ${o.sessionId}`);
      }
      // CHANGELOG ve INDEX ortak dosyadır: ağacı başka oturum da kullanıyorsa onun satırları bu commit'e karışır,
      // izole dalda birleştirme çakışır. Oturum ağaçta tekse kendi satırını kendi commit'ine koyar (ADR 0054).
      const sharedTree = !!own && (!!own.worktree || active.some((s) => s !== own && samePath(sessionTree(s, target), target)));
      const ownsShared = (p) => !!own && !sharedTree && /^(CHANGELOG|INDEX)\.md$/.test(p);

      if (o.sessionId && o.milestone) throw fail('Milestone kapanışı için önce aktif oturumları kapatın.');

      const cached = git(target, ['-c', 'core.quotePath=false', 'diff', '--cached', '--no-renames', '--name-only', '--relative', '--', '.']);
      if (cached.status !== 0) throw fail('Sahnelenen dosyalar okunamadı.');
      const work = git(target, ['-c', 'core.quotePath=false', 'ls-files', '--modified', '--deleted', '--others', '--exclude-standard', '--', '.']);
      if (work.status !== 0) throw fail('Çalışma ağacı değişiklikleri okunamadı.');
      const changed = [...lines(cached.stdout), ...lines(work.stdout)];
      if (o.all) files = [...new Set(changed)].sort();

      const selected = files.map((file) => {
        const p = String(file).replace(/\\/g, '/').replace(/^\.\//, '');
        if (/(^\/|:|(^|\/)\.{1,2}(\/|$))/.test(p) || (!changed.includes(p) && !o.all)) {
          if (files.length === 1 && String(file).includes(',')) {
            throw fail('Dosya listesi tek argüman olarak geldi. --files-from ve satır başına bir UTF-8 yol kullanın.');
          }
          throw fail(`Değişen tekil dosya yolu bekleniyor: ${file}`);
        }
        if (own) {
          if (!ownsShared(p) && ![].concat(own.scope ?? []).some((s) => pathWithin(p, s))) throw fail(`Dosya oturum kapsamı dışında: ${p} — kapsama ekle: session heartbeat --id ${own.id} --scope ${p}`);
          for (const other of active.filter((s) => s.id !== o.sessionId)) {
            if ([].concat(other.scope ?? []).some((s) => pathWithin(p, s))) throw fail(`Dosya başka oturumun kapsamında: ${p} (${other.id})`);
          }
          if (/^(CONTEXT\.md|CHANGELOG\.md|docs\/handoff\.md|docs\/handoffs\/)/.test(p) && !ownsShared(p)) {
            throw fail(p === 'CHANGELOG.md' ? 'CHANGELOG.md paralel oturumda commit\'e girmez (başka oturumun satırı karışır); kod için --no-docs "<neden>", satır kapanışta' : `Ortak proje devri ve durum dosyaları ayrı kapanışta kaydedilir: ${p}`);
          }
          if (own.worktree && p === 'INDEX.md') throw fail('INDEX.md izole oturumun dalında yazılmaz; session end --merge birleştirmeden sonra tazeler.');
        }
        return p;
      });

      if (!o.sessionId && !o.noHandoff && !o.dryRun && (o.all || o.milestone || selected.includes('docs/handoff.md') || selected.includes('CONTEXT.md'))) {
        nextText = updateHandoff(target, o.milestone ? `[milestone ${o.milestone}] ${message}` : message);
        if (existsSync(path.join(target, 'docs/handoff.md'))) selected.push('docs/handoff.md');
        if (nextText) log('  handoff: son iş + DONE + NEXT eşitlendi');
        if (o.milestone) {
          const mh = writeMilestoneHandoff(target, o.milestone, message);
          selected.push('docs/handoffs/' + path.basename(mh));
          log(`  milestone handoff: ${mh}`);
          // Not, dizinde bir satırdır: tazelenmezse az sonraki INDEX kapısı bu commit'i durdurur (Q-017).
          // İnce (thin) projede INDEX.md tam-kit döneminden kalma bayat artefakttır; yeniden üretilemez, atlanır.
          if (hasTool(target, 'keel.mjs') && existsSync(path.join(target, 'INDEX.md'))) {
            const r = spawnSync(process.execPath, [keelCli, 'index', '--root', target], { cwd: target, encoding: 'utf8' });
            if (r.status !== 0) throw fail(`INDEX.md tazelenemedi: ${(r.stderr || r.stdout || '').trim().split('\n').at(-1)}`);
            if (git(target, ['status', '--porcelain', '--', 'INDEX.md']).stdout.trim() && !selected.includes('INDEX.md')) { selected.push('INDEX.md'); log('  INDEX.md tazelendi'); }
          }
        }
      }

      if (o.dryRun && o.milestone && !o.noHandoff) log(`  DRY-RUN: gerçek koşu docs/handoffs altına milestone notu yazar${existsSync(path.join(target, 'INDEX.md')) ? ' ve INDEX.md dosyasını tazeler' : ''}`);

      // INDEX.md girdileri (sürüm, şablon/şema, skill, ekip, ADR) değişen commit'te dizin tazelenir ve
      // commit'e girer; yoksa bir sonraki index --check ya da CI "bayat" bulur — release-prepare commit'i
      // bunu atlamıştı. İzole oturum dalında INDEX.md yazılmaz (session end --merge tazeler, ADR 0025).
      const INDEX_INPUT = /^(?:\.agents\/VERSION|\.agents\/rules\/skills(?:\.local)?\.rules|templates\/|\.agents\/schemas\/|skills\/|teams\/|docs\/adr\/)/;
      if (!o.dryRun && !own?.isolated && hasTool(target, 'keel.mjs') && existsSync(path.join(target, 'INDEX.md')) && selected.some((f) => INDEX_INPUT.test(f))) {
        const r = spawnSync(process.execPath, [keelCli, 'index', '--root', target], { cwd: target, encoding: 'utf8' });
        if (r.status !== 0) throw fail(`INDEX.md tazelenemedi: ${(r.stderr || r.stdout || '').trim().split('\n').at(-1)}`);
        if (git(target, ['status', '--porcelain', '--', 'INDEX.md']).stdout.trim() && !selected.includes('INDEX.md')) { selected.push('INDEX.md'); log('  INDEX.md tazelendi'); }
      } else if (o.dryRun && selected.some((f) => INDEX_INPUT.test(f)) && existsSync(path.join(target, 'INDEX.md')) && !own?.isolated) {
        log('  INDEX.md: girdi değişti, gerçek koşuda tazelenir');
      }

      // Bağ haritası (ADR 0029) varsa commit'ten önce tazelenir ve değiştiyse commit'e girer (oturum commit'i hariç:
      // ortak üretilen dosya, kapsam dışı olabilir). Elle düzenlenen ADR/REFS haritayı bayat bırakmasın.
      if (!o.sessionId && !o.dryRun && existsSync(path.join(target, GRAPH_PATH))) {
        refreshGraph(target);
        if (git(target, ['status', '--porcelain', '--', GRAPH_PATH]).stdout.trim() && !selected.includes(GRAPH_PATH)) selected.push(GRAPH_PATH);
      }
      if (!o.skipGates) gates(keelRoot, target, selected, { ...o, message, sharedTree }, log);
      else if (enforce) {
        // --skip-gates yavaş denetimleri geçer; belge kapısı ucuzdur ve yalnız --no-docs ile geçilir.
        const p = docGate(target, selected, { message, session: sharedTree, noDocs: o.noDocs ?? '' });
        if (p.length) { for (const x of p) log(`  [doküman] ${x}`); log('CHECKPOINT: FAIL — doküman kapısı kırmızı, commit atılmadı (skills/docs-sync/SKILL.md).'); throw new Exit(1); }
      }

      // Keel kökünde çalışırken projelerde yarıda kalan kod yanlışlıkla alınmasın (ölçüt künyedir: kind=keel).
      let kind = '';
      const card = path.join(keelRoot, 'agent.config.json');
      if (existsSync(card)) { try { kind = String(JSON.parse(readText(card)).kind ?? ''); } catch { /* künye okunamadı */ } }
      if (kind === 'keel' && path.resolve(target) === path.resolve(keelRoot) && !o.includeProjectCode) {
        const code = lines(git(target, ['status', '--porcelain', '--', '.']).stdout)
          .filter((l) => /(projects|keels)\/[^/]+\/(src\/|tests\/|Cargo\.(toml|lock))/.test(l));
        if (code.length) {
          log('  DİKKAT: projelerde commit edilmemiş kod var:');
          for (const l of code.slice(0, 10)) log('    ' + l);
          log('  Bu kod ajanın kendi checkpoint ine ait. Yine de almak için --include-project-code.');
          throw new Exit(3);
        }
      }

      const staged = [...new Set(selected)].sort();
      if (!staged.length) { log('  değişiklik yok — commit atılmadı.'); throw new Exit(0); }
      log(`  dosya  : ${staged.length}`);
      // Boyut ve test kapıları yalnız okur: önizleme gerçek koşuyla aynı sonucu versin diye --dry-run'dan önce koşar.
      const type = (/^([a-z]+)(\([^)]*\))?!?:/.exec(message) ?? [])[1] ?? '';
      if (enforce && !o.internal && (o.trivial || (!talimat.length && !o.milestone && needsSizeCheck(message)))) {
        const big = trivialProblem(target, { files: staged, upkeep: !o.trivial, type });
        if (big) { log(`  ${big}`); log('CHECKPOINT: FAIL — iş küçük değil, commit atılmadı.'); throw new Exit(1); }
      }
      if (enforce && WORK_TYPES.includes(type)) { // küçük iş istisnası talimatı ve iş birimini geçer, testi geçmez
        const problem = o.noTests ? '' : testProblem(target, selected.filter(isCodePath));
        if (problem) { log(`  [test] ${problem}`); log('CHECKPOINT: FAIL — test kanıtı yok, commit atılmadı.'); throw new Exit(1); }
        if (o.noTests) testNote = `Tests: not run (${o.noTests})`;
      }

      // Testi zayıflatarak yeşile dönmek görünmez kalmasın (ADR 0046): durdurmaz, uyarır ve commit gövdesine yazar.
      if (!o.internal) {
        const loss = testLoss(target, selected);
        if (loss) { lossNote = `Test loss: ${describeLoss(loss)}`; log(`  [UYARI] test zayıfladı: ${describeLoss(loss)}. Hatayı gizlemek için değilse nedenini kullanıcıya söyle`); }
        const risk = riskOf(ownFiles(target, selected));
        if (risk.duzey === 'yüksek') log(`  risk   : yüksek (${risk.neden}) — yazan dışında biri incelesin; sürüm bunu ister`);
      }

      if (o.dryRun) {
        for (const f of staged.slice(0, 20)) log('    ' + f);
        log('  DRY-RUN: sahne ve commit değişmedi.');
        throw new Exit(0);
      }

      // Committer guard (ADR 0034): ajan kimliği/eksik kimlik makine kaydıyla düzeltilir; çözülemezse commit yok.
      const who = guardCommitter(target, { log });
      if (!who.ok) { log(`CHECKPOINT: FAIL — ${who.problem}`); throw new Exit(1); }

      // Yalnız seçilen yeni dosyalar indekse tanıtılır; --only diğer sahne kayıtlarını korur.
      const others = git(target, ['--literal-pathspecs', '-c', 'core.quotePath=false', 'ls-files', '--others', '--exclude-standard', '--', ...staged]);
      if (others.status !== 0) throw fail('Yeni dosyalar okunamadı.');
      const fresh = staged.filter((f) => lines(others.stdout).includes(f));
      if (fresh.length && git(target, ['--literal-pathspecs', 'add', '-N', '--', ...fresh]).status !== 0) throw fail('Yeni dosyalar indekse eklenemedi.');
      const hasHead = git(target, ['rev-parse', '--verify', '--quiet', 'HEAD']).status === 0;
      const check = git(target, ['--literal-pathspecs', '-c', 'core.whitespace=cr-at-eol', 'diff', ...(hasHead ? ['HEAD'] : []), '--check', '--', ...staged], { stdio: 'inherit' });
      if (check.status !== 0) throw fail('Seçilen dosyalarda boşluk hatası var.');

      const msgFile = path.join(os.tmpdir(), `checkpoint-msg-${randomUUID().replace(/-/g, '')}.txt`);
      // İzlenebilirlik trailer'ları (ADR 0033, Q-007): git log --grep "Session: <kimlik>" oturumun commit'lerini verir.
      const agent = own?.agent || detectAgent();
      const trailers = [
        ...(o.noDocs ? [`Docs: not needed (${o.noDocs})`] : []),
        `Session: ${o.sessionId || 'none'}`,
        agent ? `Agent: ${agent}` : '',
        workRefs.length ? `Work: ${workRefs.join(', ')}` : '',
        talimat.length ? `Talimat: ${talimat.join(', ')}` : '',
        o.trivial ? `Trivial: ${o.trivial}` : '',
        o.noDocs ? `Docs: not updated (${o.noDocs})` : '',
        o.milestone ? `Milestone: ${o.milestone}` : '',
        testNote,
        lossNote,
        o.skipGates && !o.internal ? 'Gates: skipped' : '',
      ].filter(Boolean);
      writeFileSync(msgFile, trailers.length ? `${message.trimEnd()}\n\n${trailers.join('\n')}\n` : message);
      let commit;
      try { commit = commitWithModes(target, staged, msgFile, hasHead) ?? git(target, ['--literal-pathspecs', 'commit', '-q', '-F', msgFile, '--only', '--', ...staged], { stdio: 'inherit' }); }
      finally { rmSync(msgFile, { force: true }); }
      if (commit.status !== 0) { log('CHECKPOINT: FAIL — commit.'); throw new Exit(1); }

      sha = git(target, ['rev-parse', '--short', 'HEAD']).stdout.trim();
      log('');
      log(`CHECKPOINT: TAMAM — ${sha} · ${staged.length} dosya`);
      if (own?.isolated && own.branch) pushOwn = own;
    });
  } catch (e) {
    if (e instanceof Exit) return e.code;
    throw e;
  }

  // Uzak dal modu (ADR 0026): oturum dalı her checkpoint'te uzağa gider; diğer klonlar işi görür.
  if (pushOwn) {
    let remote = null;
    try { remote = remoteOf(target); } catch (e) { log(`  UYARI: ${e.message}`); }
    if (remote) {
      const p = pushBranch(remote, pushOwn.branch, pushOwn.base);
      log(p.ok ? `  uzak   : ${remote.name}/${pushOwn.branch}` : `  UYARI: oturum dalı uzağa gönderilemedi (${p.error}); teslimde yeniden denenir.`);
    }
  }

  // Ara adım (ADR 0038): oturum sinyali ve sohbet dökümü her commit'te tazelenir; oturum yarım kalırsa iz buradadır.
  if (o.sessionId) { try { sessionCommand(target, 'heartbeat', { id: o.sessionId }, () => {}); } catch { /* kayıt kapandıysa commit geçerlidir */ } }
  if (enforce && !o.internal) {
    const moved = abilityRows(target).filter((r) => r.durum === 'degismis').map((r) => `${r.id.slice(8)} (${r.not.split(';')[0]})`);
    if (moved.length) log(`  yetenek: yeniden değerlendir — ${moved.join(', ')} (keel.mjs capability list)`);
    try { const r = saveChat(target, { summary: false }); if (r.dump) log(`  sohbet : ${r.dump}`); }
    catch (e) { log(`  UYARI: sohbet dökümü yenilenemedi (${e.message})`); }
  }

  // Bellek notu: her kökte yerel (.agentwork/memory, git dışı), mem0 bulunursa oraya da (memory-sink.mjs).
  const { memorySink } = await import('./memory-sink.mjs');
  // Bağlı projede motor klasörüne değil projenin state'ine: motor klasörü her güncellemede silinir.
  const { isManagedMode, resolveWorkspace } = await import('./harness.mjs');
  const ws = resolveWorkspace(target);
  await memorySink(isManagedMode(ws.mode) ? ws.stateRoot : keelRoot, { message, project: path.basename(target), sha, next: nextText });
  return 0;
}

export async function runCheckpointCli(o) {
  const keelRoot = o.keelRoot;
  const str = (v) => (v === undefined || v === true ? undefined : String(v));
  let files;
  if (o['files-json'] !== undefined) files = JSON.parse(String(o['files-json']));
  else if (str(o.files)) files = String(o.files).split(',').map((f) => f.trim()).filter(Boolean);
  try {
    return await checkpoint(keelRoot, {
      message: str(o.message), project: str(o.project), files, filesFrom: str(o['files-from']), all: !!o.all,
      sessionId: str(o['session-id']), dryRun: !!o['dry-run'], skipGates: !!o['skip-gates'], noHandoff: !!o['no-handoff'],
      includeProjectCode: !!o['include-project-code'], milestone: str(o.milestone), evidence: str(o.evidence),
      acknowledgeCritical: !!o['acknowledge-critical'], noDocs: str(o['no-docs']) ?? '', talimat: str(o.instruction ?? o.talimat) ?? '', trivial: str(o.trivial) ?? '', work: str(o.work) ?? '', noTests: str(o['no-tests']) ?? '',
    });
  } catch (e) {
    console.error(`checkpoint: ${e.message}`);
    return e.exitCode ?? 1;
  }
}
