// committer.mjs — commit kimliği bekçisi (ADR 0034). Ajanlar kendi adlarıyla commit atmaz:
// kullanıcının git kimliği makine yapılandırmasında (keel.mjs install config.json → committer)
// bir kez saklanır, her depoda yerel git config'e yazılır. Kapılar:
//   checkpoint        commit öncesi guardCommitter: ajan/eksik kimliği makine kimliğiyle düzeltir,
//                     çözülemezse commit durur
//   .githooks/pre-commit  `keel.mjs committer --check` (düz git commit dahil her yolu kapsar)
//   kayıtlı kimlikten farklı insan adı da durur (düzeltilmez: hangisinin doğru olduğunu kullanıcı bilir);
//   geçiş yalnız o depo ve o kimlik için: committer --approve --by <kullanıcı>
//   open / verify     durumu raporlar (yalnız okur, yazmaz)
//
//   node scripts/keel.mjs committer [--root <klasör>] [--name <ad>] [--email <eposta>]
//                                  [--add-member | --remove-member | --list-members]
//                                  [--apply] [--check] [--approve --by <kullanıcı>] [--clear] [--json]
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeSince, configPath, readText, writeAtomic } from './util.mjs';
import { cardFor } from './harness.mjs';

// Ajan/araç kimlikleri: commit author ya da committer bunlardan biriyse "ajan kimliği" sayılır.
// Liste kasıtlı olarak dardır; gerçek kişi adlarıyla çakışma riskine karşı eşleşme sözcük başında aranır.
const AGENT_TOKENS = [
  'agent-keel', 'agent@local', 'devin', 'devin-ai-integration', 'claude', 'anthropic', 'codex', 'openai',
  'copilot', 'github-copilot', 'cursor', 'cursoragent', 'kiro', 'gemini', 'antigravity', 'windsurf',
  'codeium', 'trae', 'qoder', 'codebuddy', 'autoclaw', 'cline', 'roo code', 'aider', 'openhands',
  'swe-agent', 'swe agent', 'replit', 'jules', 'opencode', 'goose', 'droid', 'tabnine', 'supermaven',
  'continue', 'augment', 'sourcegraph', 'amp', 'bolt', 'v0', 'factory',
];
const AGENT_RE = new RegExp(`^(${AGENT_TOKENS.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '[-_ ]?')).join('|')})`, 'i');
const BOT_RE = /(\[bot\]|@users\.noreply\.github\.com$|@localhost$|@agent\.)/i;

// Onayı veren ajan mı: araç adlarına ek olarak "ajan", "agent", "bot" gibi genel sözcükler de onay sayılmaz.
// Araç adı sözcük olarak aranır ("claude", "codex-5"); "Claudette", "Devinder", "Ai Tanaka" kişi adıdır.
const APPROVER_RE = new RegExp(`${AGENT_RE.source}(?:(?!\\p{L})|code|cli|pro|ai|bot|agent|ide)`, 'iu');
const GENERIC_RE = /^(?:(?:ajan|agent|bot|asistan|assistant|yapay zek\S*)(?![\p{L}\p{N}])|ai(?:$|[-_ ]?(?:ajan|agent|bot|asistan|assistant|model)|[^\p{L}\p{N}\s]))/iu;
export const isAgentApprover = (by) => { const n = String(by ?? '').trim(); return BOT_RE.test(n) || APPROVER_RE.test(n) || GENERIC_RE.test(n); };

// name/email ikilisinin ajan kimliği olup olmadığı. Boş değer "ajan" sayılmaz (eksiklik ayrı ölçülür).
export function isAgentIdentity(name = '', email = '') {
  const n = String(name ?? '').trim();
  const e = String(email ?? '').trim();
  if (!n && !e) return false;
  if (BOT_RE.test(n) || BOT_RE.test(e)) return true;
  const local = e.split('@')[0] ?? '';
  return [n, local].some((v) => AGENT_RE.test(v.trim()));
}

const git = (cwd, args, opts = {}) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
const gitOut = (cwd, args) => { const r = git(cwd, args); return r.status === 0 ? r.stdout.trim() : ''; };

const ENV_KEYS = ['GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL'];

// user.name ve user.email'in bütün katmanları tek git süreciyle: { local, any, global }. Sonraki değer öncekini ezer.
// --show-scope tanımayan eski git'te (2.26 öncesi) değerler tek tek sorulur.
function userConfig(root) {
  const r = git(root, ['config', '-z', '--show-scope', '--get-regexp', '^user\\.(name|email)$']);
  const out = { local: {}, any: {}, global: {} };
  if (r.status === 0 || r.status === 1) {
    const parts = (r.stdout ?? '').split('\0');
    for (let i = 0; i + 1 < parts.length; i += 2) {
      const [key, ...v] = parts[i + 1].split('\n'), k = key.slice(5).toLowerCase(), value = v.join('\n').trim();
      out.any[k] = value;
      if (out[parts[i]]) out[parts[i]][k] = value;
    }
    return out;
  }
  for (const k of ['name', 'email']) {
    out.any[k] = gitOut(root, ['config', '--get', `user.${k}`]);
    for (const s of ['local', 'global']) out[s][k] = gitOut(root, ['config', `--${s}`, '--get', `user.${k}`]);
  }
  return out;
}

// Etkin kimlik: env (GIT_AUTHOR_*/GIT_COMMITTER_*) git config'i ezer; git config --get yerel+genel+genel sistem sırasıyla çözer.
export function committerStatus(root, { env = process.env } = {}) {
  const { local: { name: localName = '', email: localEmail = '' }, any: { name = '', email = '' } } = userConfig(root);
  const envName = String(env.GIT_COMMITTER_NAME || env.GIT_AUTHOR_NAME || '').trim();
  const envEmail = String(env.GIT_COMMITTER_EMAIL || env.GIT_AUTHOR_EMAIL || '').trim();
  const envAgent = [envName, envEmail].some((v) => isAgentIdentity(v, v));
  const source = envName || envEmail ? 'env' : localName || localEmail ? 'local' : name || email ? 'global' : 'none';
  const effName = envName || name, effEmail = envEmail || email;
  return {
    name: effName, email: effEmail,
    agent: isAgentIdentity(effName, effEmail),
    envAgent,
    missing: !effName || !effEmail,
    source,
    ok: Boolean(effName && effEmail) && !isAgentIdentity(effName, effEmail) && !envAgent,
  };
}

// Makine düzeyi kayıt: keel kurulum yapılandırması (configPath) → committer {name,email,members?}.
export function machineCommitter({ env = process.env, home = env.USERPROFILE || env.HOME || os.homedir(), platform = process.platform } = {}) {
  for (const f of [configPath({ env, home, platform })]) {
    if (!f || !existsSync(f)) continue;
    try {
      const c = JSON.parse(readFileSync(f, 'utf8').replace(/^﻿/, ''))?.committer;
      const name = String(c?.name ?? '').trim(), email = String(c?.email ?? '').trim();
      const members = Array.isArray(c?.members)
        ? c.members.filter((x) => x?.name && x?.email && !isAgentIdentity(x.name, x.email)).map((x) => ({
          name: String(x.name).trim(), email: String(x.email).trim(),
          ...(x.by ? { by: String(x.by).trim() } : {}),
          ...(x.addedAt ? { addedAt: String(x.addedAt) } : {}),
        }))
        : [];
      if (name && email && !isAgentIdentity(name, email)) return { name, email, members, file: f };
    } catch { /* bozuk yapılandırma: sıradaki */ }
  }
  return null;
}

export function machineMembers(opts = {}) {
  return machineCommitter(opts)?.members ?? [];
}

export function saveMachineMember(member, { by = '', ...opts } = {}) {
  const approver = String(by ?? '').trim();
  if (!approver || isAgentIdentity(approver)) {
    throw new Error('ekip üyesi eklemek kullanıcı kararıdır; --by <kullanıcı> gerekli, ajan ekleyemez.');
  }
  const name = String(member?.name ?? '').trim();
  const email = String(member?.email ?? '').trim();
  if (!name || !email) throw new Error('--name ve --email birlikte verilmeli.');
  if (isAgentIdentity(name, email)) {
    throw new Error(`ajan kimliği ekip üyesi olarak eklenemez (${name} <${email}>). Kullanıcıya sorun.`);
  }
  const { env = process.env, home = env.USERPROFILE || env.HOME || os.homedir(), platform = process.platform } = opts;
  const files = [...new Set([configPath({ env, home, platform })].filter(Boolean))];
  for (const f of files) {
    let cfg = {};
    try { cfg = JSON.parse(readFileSync(f, 'utf8').replace(/^﻿/, '')) ?? {}; } catch { /* yoksa yeni */ }
    if (!cfg.committer || typeof cfg.committer !== 'object') continue;
    const prev = Array.isArray(cfg.committer.members) ? cfg.committer.members : [];
    const next = prev.filter((x) => !same(x, { name, email }) && String(x?.email ?? '').trim().toLowerCase() !== email.toLowerCase());
    next.push({ name, email, by: approver, addedAt: new Date().toISOString().slice(0, 10) });
    cfg.committer.members = next;
    mkdirSync(path.dirname(f), { recursive: true });
    writeAtomic(f, JSON.stringify(cfg, null, 2) + '\n');
  }
  return { name, email, by: approver, files };
}

export function removeMachineMember(email, { by = '', ...opts } = {}) {
  const approver = String(by ?? '').trim();
  if (!approver || isAgentIdentity(approver)) {
    throw new Error('ekip üyesi çıkarmak kullanıcı kararıdır; --by <kullanıcı> gerekli, ajan değiştiremez.');
  }
  const targetEmail = String(email ?? '').trim().toLowerCase();
  if (!targetEmail) throw new Error('--email gerekli.');
  const { env = process.env, home = env.USERPROFILE || env.HOME || os.homedir(), platform = process.platform } = opts;
  let removed = 0;
  for (const f of [configPath({ env, home, platform })].filter(Boolean)) {
    try {
      const cfg = JSON.parse(readFileSync(f, 'utf8').replace(/^﻿/, ''));
      if (!cfg?.committer?.members) continue;
      const before = cfg.committer.members.length;
      cfg.committer.members = cfg.committer.members.filter((x) => String(x?.email ?? '').trim().toLowerCase() !== targetEmail);
      if (cfg.committer.members.length !== before) {
        removed += before - cfg.committer.members.length;
        writeAtomic(f, JSON.stringify(cfg, null, 2) + '\n');
      }
    } catch { /* yoksa dokunma */ }
  }
  return removed;
}

// Commit'in kullanacağı insan kimliği: makine kaydı → genel git config (ajan olmayan). null: bilinmiyor.
export function resolveCommitter(root, opts = {}) {
  const m = machineCommitter(opts);
  if (m) return { name: m.name, email: m.email, source: 'machine' };
  const { name: gname = '', email: gemail = '' } = userConfig(root).global;
  if (gname && gemail && !isAgentIdentity(gname, gemail)) return { name: gname, email: gemail, source: 'global' };
  return null;
}

// ── Kayıtlı kimlikten farklı insan kimliği ──
// `git var` git'in commit'e gerçekten yazacağı kimliği verir (env, -c, yerel ve genel ayar dahil).
const ident = (root, key, env) => {
  const r = git(root, ['var', key], { env });
  const m = r.status === 0 ? /^(.*) <([^>]*)> (\d+) /.exec(r.stdout.trim()) : null;
  return m ? { name: m[1], email: m[2], at: m[3] } : null;
};
const same = (a, b) => a.name.trim() === b.name.trim() && a.email.trim().toLowerCase() === b.email.trim().toLowerCase();
const show = (w) => `${w.name} <${w.email}>`;
const APPROVED = 'keel.committerApproved'; // deponun yerel git ayarı: depoya girmez, worktree'ler paylaşır
const approvals = (root) => gitOut(root, ['config', '--local', '--get-all', APPROVED]).split('\n').map((l) => l.split(' | ')[0].trim()).filter(Boolean);

// Başkasının commit'ini yeniden yazarken (amend, cherry-pick, rebase, merge) yazar farklı olabilir; o meşrudur.
function rewriting(root, author) {
  if (gitOut(root, ['log', '-1', '--format=%an <%ae> %at']) === `${show(author)} ${author.at}`) return true;
  return ['CHERRY_PICK_HEAD', 'MERGE_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply'].some((n) => {
    const p = gitOut(root, ['rev-parse', '--git-path', n]);
    return p && existsSync(path.resolve(root, p));
  });
}

const allowedCommitter = (w, m, ok) => same(w, m) || (m.members ?? []).some((mem) => same(w, mem)) || ok.includes(show(w));

// Farklıysa { who, expected } döner. Makine kaydı yoksa karşılaştıracak şey de yoktur: null.
export function foreignIdentity(root, { env = process.env, home } = {}) {
  const m = machineCommitter({ env, ...(home ? { home } : {}) });
  if (!m) return null;
  const ok = approvals(root);
  const bad = (w) => w && !allowedCommitter(w, m, ok);
  const committer = ident(root, 'GIT_COMMITTER_IDENT', env);
  if (bad(committer)) return { who: committer, expected: m };
  const author = ident(root, 'GIT_AUTHOR_IDENT', env);
  return bad(author) && !rewriting(root, author) ? { who: author, expected: m } : null;
}

// Bu makinede atılmış ama kayıtlı kimliği taşımayan commit'ler (HEAD'de olanlar). `git revert` ve --no-verify kimlik
// hook'unu çalıştırmaz; reflog yalnız yereldeki işlemi tutar, ekipten çekilen commit'ler sayılmaz.
const LOCAL_OP = /^(commit|revert|cherry-pick|rebase|(merge|pull)\b.*: Merge made|pull\b.*?\((?!start|finish)\w+\): )/;
// Başkasının commit'ine yalnız geçiş yapan adımlar (rebase başlangıcı, ileri sarma) yeni commit yazmaz.
const PASS_OP = /^rebase\b[^:]*\((start|finish)\)|^(rebase|cherry-pick)\b[^:]*: fast-forward$/;
export const localForeignCommits = (root, o) => foreignCommits(root, o).map((x) => x.sha.slice(0, 7));
export function foreignCommits(root, { since = '', env = process.env } = {}) {
  const m = machineCommitter({ env });
  if (!m || !since) return [];
  const ok = approvals(root);
  const seen = new Map();
  for (const l of gitOut(root, ['log', '-g', '--all', '-n', '2000', '--format=%H%x1f%cn%x1f%ce%x1f%cI%x1f%gs%x1f%an%x1f%ae', '--']).split('\n')) {
    const [sha, name, email, at, op, an, ae] = l.split('\x1f');
    if (!sha || !LOCAL_OP.test(op ?? '') || PASS_OP.test(op) || beforeSince(at, since)) continue;
    // Yazar yalnız burada yazılan commit'te ölçülür: amend, cherry-pick ve rebase başkasının yazarlığını korur.
    const who = [{ name, email }, ...(/^(commit( \((initial|merge)\))?|revert)\b(?! \((?:amend|cherry-pick|rebase)\))/.test(op) ? [{ name: an, email: ae }] : [])].find((w) => !allowedCommitter(w, m, ok));
    if (who) seen.set(sha, who);
  }
  return [...seen].filter(([sha]) => git(root, ['merge-base', '--is-ancestor', sha, 'HEAD']).status === 0).map(([sha, who]) => ({ sha, who }));
}

const foreignProblem = ({ who, expected }) => `commit kimliği ${show(who)}, bu makinedeki kayıtlı kimlik ${show(expected)}. Commit durdu, kullanıcıya sor. `
  + 'Kayıtlı kimlikle at: keel.mjs committer --apply (GIT_AUTHOR_*/GIT_COMMITTER_* ya da --author verildiyse kaldır). '
  + 'Kullanıcı bu depoda bu kimliği onaylarsa: keel.mjs committer --approve --by <kullanıcı>.';

// Kimliği deponun yerel config'ine yazar (git config user.name/user.email — --local örtük).
export function applyCommitter(root, who) {
  git(root, ['config', 'user.name', who.name]);
  git(root, ['config', 'user.email', who.email]);
}

// Makine kaydı yoksa ve kimlik genel git config'ten insan olarak çözülüyorsa kayda geçir:
// yabancı-kimlik denetimi (foreignIdentity) makine kaydı olmadan çalışamaz; ilk checkpoint
// kaydı bir kez kendisi kurar. Yalnız okunan global config'den yazma yapılır, davranış değişmez.
export function ensureMachineCommitter(root, { env = process.env, log = () => {} } = {}) {
  if (machineCommitter({ env })) return null;
  const who = resolveCommitter(root, { env });
  if (!who || who.source !== 'global') return null;
  saveMachineCommitter(who, { env });
  log(`  committer: makine kaydı yoktu; genel git kimliği ${who.name} <${who.email}> kaydedildi`);
  return who;
}

// checkpoint kapısı: etkin kimlik ajan/eksikse makine kimliğiyle düzeltir; çözülemezse problem döner.
// KEEL_ALLOW_AGENT_COMMITTER=1 acil durum kaçışıdır (hook ve kapı saymaz).
export function guardCommitter(root, { env = process.env, log = () => {} } = {}) {
  if (env.KEEL_ALLOW_AGENT_COMMITTER) return { ok: true, waived: true };
  const st = committerStatus(root, { env });
  if (st.ok) {
    ensureMachineCommitter(root, { env, log });
    const foreign = foreignIdentity(root, { env });
    return foreign ? { ok: false, foreign, status: st, problem: foreignProblem(foreign) } : { ok: true, status: st };
  }
  if (st.envAgent) {
    return { ok: false, problem: `GIT_AUTHOR_*/GIT_COMMITTER_* ortam değişkeni ajan kimliği taşıyor (${st.name || '?'} <${st.email || '?'}>); değişkeni kaldırıp tekrar dene.` };
  }
  const who = resolveCommitter(root, { env });
  if (who) {
    applyCommitter(root, who);
    log(`  committer: ${st.agent ? 'ajan kimliği' : 'kimlik yok'} yerine ${who.name} <${who.email}> (${who.source}) yazıldı`);
    return { ok: true, fixed: who, status: st };
  }
  return {
    ok: false,
    problem: `commit kimliği ajan adı ya da tanımsız (${st.agent ? `${st.name} <${st.email}>` : 'user.name/user.email yok'}). Kaydet: node <bin>/keel.mjs committer --name "<ad>" --email "<eposta>" (makine geneli, tüm depolarda geçerli) ya da bu depoda git config user.name/user.email. Acil geçiş: KEEL_ALLOW_AGENT_COMMITTER=1.`,
  };
}

// init/bootstrap commit'i: etkin kimlik uygunsa dokunma; değilse makine/genel kimliği depoya yaz;
// hiçbiri yoksa agent-keel son çare — pre-commit guard'a KEEL_ALLOW_AGENT_COMMITTER ile izin verir.
// Dönüş: { args, env } — git commit'e eklenecek -c argümanları ve ek ortam değişkenleri.
export function committerForBootstrap(root, { env = process.env, log = () => {} } = {}) {
  const st = committerStatus(root, { env });
  // Yeni depo: genel git ayarı başkasınınsa kayıtlı kimlik yazılır, ilk commit kapıda kalmaz.
  if (st.ok && !foreignIdentity(root, { env })) { ensureMachineCommitter(root, { env, log }); return { args: [], env: {} }; }
  if (!st.envAgent) {
    const who = resolveCommitter(root, { env });
    if (who) {
      applyCommitter(root, who);
      log(`committer: ${st.agent ? 'ajan kimliği' : 'kimlik yok'} yerine ${who.name} <${who.email}> (${who.source})`);
      return { args: [], env: {} };
    }
  }
  return { args: ['-c', 'user.name=agent-keel', '-c', 'user.email=agent@local'], env: { KEEL_ALLOW_AGENT_COMMITTER: '1' } };
}

// Makine yapılandırmasına committer yazar (mevcut alanlar korunur); configPath'e.
export function saveMachineCommitter(who, opts = {}) {
  const { env = process.env, home = env.USERPROFILE || env.HOME || os.homedir(), platform = process.platform } = opts;
  const files = [...new Set([configPath({ env, home, platform })].filter(Boolean))];
  for (const f of files) {
    let cfg = {};
    try { cfg = JSON.parse(readFileSync(f, 'utf8').replace(/^﻿/, '')) ?? {}; } catch { /* yoksa yeni */ }
    const existingMembers = Array.isArray(cfg.committer?.members) ? cfg.committer.members : [];
    cfg.committer = { name: who.name, email: who.email, ...(existingMembers.length ? { members: existingMembers } : {}), updatedAt: new Date().toISOString() };
    mkdirSync(path.dirname(f), { recursive: true });
    writeAtomic(f, JSON.stringify(cfg, null, 2) + '\n');
  }
  return files;
}

export function clearMachineCommitter(opts = {}) {
  const { env = process.env, home = env.USERPROFILE || env.HOME || os.homedir(), platform = process.platform } = opts;
  for (const f of [configPath({ env, home, platform })].filter(Boolean)) {
    try {
      const cfg = JSON.parse(readFileSync(f, 'utf8').replace(/^﻿/, ''));
      if (cfg && typeof cfg === 'object' && 'committer' in cfg) { delete cfg.committer; writeAtomic(f, JSON.stringify(cfg, null, 2) + '\n'); }
    } catch { /* yoksa dokunma */ }
  }
}

export function formatStatus(st, machine, foreign = null) {
  if (!st.name && !st.email) return 'tanımsız (user.name/user.email yok)';
  const tag = foreign ? ' — KAYITLI KİMLİKTEN FARKLI: commit durur, kullanıcıya sor' : st.ok ? '' : st.agent ? ' — AJAN KİMLİĞİ' : ' — EKSİK';
  const src = st.source === 'env' ? 'ortam değişkeni' : st.source === 'local' ? 'depo' : st.source === 'global' ? 'genel git' : 'yok';
  return `${st.name || '?'} <${st.email || '?'}> (${src})${tag}${machine ? ` · makine kaydı: ${machine.name} <${machine.email}>` : ' · makine kaydı: yok'}`;
}

export async function runCommitterCli({ root = process.cwd(), name = '', email = '', apply = false, check = false, clear = false, onayla = false, by = '', addMember = false, removeMember = false, listMembers = false, asJson = false, log = console.log, env = process.env } = {}) {
  const inRepo = existsSync(path.join(root, '.git')) || gitOut(root, ['rev-parse', '--show-toplevel']) !== '';
  const opts = { env };

  if (listMembers) {
    const m = machineCommitter(opts);
    const members = m?.members ?? [];
    if (asJson) { log(JSON.stringify({ primary: m ? { name: m.name, email: m.email } : null, members }, null, 2)); return 0; }
    log(m ? `Ana kimlik: ${m.name} <${m.email}>` : 'Ana kimlik: kayıtlı değil');
    if (!members.length) { log('Ekip üyesi yok. Eklemek için: keel committer --add-member --name "<ad>" --email "<eposta>" --by "<kullanıcı>"'); return 0; }
    for (const mem of members) log(`  - ${mem.name} <${mem.email}>${mem.by ? ` (onay: ${mem.by})` : ''}`);
    return 0;
  }

  if (addMember) {
    if (!machineCommitter(opts)) {
      console.error('committer: önce ana kimliği kaydet (keel committer --name "<ad>" --email "<eposta>").');
      return 2;
    }
    try {
      const saved = saveMachineMember({ name, email }, { by, ...opts });
      if (asJson) log(JSON.stringify({ ok: true, member: saved }, null, 2));
      else log(`committer: ekip üyesi eklendi: ${saved.name} <${saved.email}> (onay: ${saved.by})`);
      return 0;
    } catch (e) {
      console.error(`committer: ${e.message}`);
      return 2;
    }
  }

  if (removeMember) {
    try {
      const n = removeMachineMember(email, { by, ...opts });
      if (asJson) log(JSON.stringify({ ok: true, removed: n, email }, null, 2));
      else log(n ? `committer: ekip üyesi çıkarıldı: ${email}` : `committer: listede bulunamadı: ${email}`);
      return 0;
    } catch (e) {
      console.error(`committer: ${e.message}`);
      return 2;
    }
  }

  // Kaydı değiştirmek de kimlik kapısını açar: var olan kaydı yalnız kullanıcı değiştirir.
  const old = machineCommitter(opts);
  const byUser = String(by ?? '').trim() && !isAgentIdentity(String(by).trim());
  if (old && !byUser && (clear || (name && email && !same(old, { name: String(name), email: String(email) })))) {
    console.error(`committer: bu makinede ${show(old)} kayıtlı; değiştirmek ya da silmek kullanıcı kararıdır, --by <kullanıcı> gerekli.`);
    return 2;
  }

  if (clear) {
    clearMachineCommitter(opts);
    log('committer: makine kaydı silindi');
    return 0;
  }

  if (onayla || onayla === '') {
    const who = String(by ?? '').trim();
    if (!who || isAgentIdentity(who)) { console.error('committer: --approve kullanıcı kararıdır; --by <kullanıcı> gerekli, ajan onaylayamaz.'); return 2; }
    if (typeof onayla === 'string' && !onayla.trim()) { console.error('committer: --approve değeri boş; "Ad <eposta>" yaz.'); return 2; }
    const f = inRepo ? foreignIdentity(root, { env }) : null;
    // Yalnız kullanıcıya gösterilen kimlik onaylanır: etkin kimlik ya da adıyla yazılan eski commit sahibi.
    let since = '';
    try { since = cardFor(root)?.sdlc?.since ?? ''; } catch { /* künyesiz */ }
    const past = inRepo ? [...new Map(foreignCommits(root, { since, env }).map((x) => [show(x.who), x.who])).values()] : [];
    const named = typeof onayla === 'string' ? onayla.trim() : '';
    const pick = named ? [...(f ? [f.who] : []), ...past].find((w) => show(w) === named) : f?.who;
    if (!pick) {
      if (!past.length && !named) { log('committer: onaylanacak farklı kimlik yok'); return 0; }
      console.error(`committer: ${named ? `${named} onay bekleyenler arasında yok` : 'hangi kimlik? adıyla yaz'}: ${[...(f ? [f.who] : []), ...past].map((w) => `--approve "${show(w)}"`).join(' | ') || 'bekleyen yok'}`);
      return 2;
    }
    if (isAgentIdentity(pick.name, pick.email)) { console.error('committer: ajan kimliği onaylanamaz.'); return 2; }
    git(root, ['config', '--local', '--add', APPROVED, `${show(pick)} | ${who} | ${new Date().toISOString().slice(0, 10)}`]);
    log(`committer: ${show(pick)} yalnız bu depoda onaylandı (${who})`);
    return 0;
  }

  const n = String(name ?? '').trim(), e = String(email ?? '').trim();
  if (n || e) {
    if (!n || !e) { console.error('committer: --name ve --email birlikte verilmeli.'); return 2; }
    if (isAgentIdentity(n, e)) { console.error(`committer: ajan kimliği kaydedilemez: ${n} <${e}>`); return 2; }
    const files = saveMachineCommitter({ name: n, email: e }, opts);
    if (inRepo) applyCommitter(root, { name: n, email: e });
    if (asJson) log(JSON.stringify({ ok: true, name: n, email: e, files, repo: inRepo }, null, 2));
    else {
      log(`committer: ${n} <${e}> makine geneline kaydedildi (${files.join(', ')})`);
      if (inRepo) log(`committer: ${root} deposuna yerel git config yazıldı`);
      else log('committer: bu klasör git deposu değil; ilk checkpoint/open ilgili depoya uygular.');
    }
    return 0;
  }

  if (check) {
    if (env.KEEL_ALLOW_AGENT_COMMITTER) return 0;
    const g = guardCommitter(root, { env, log: () => {} });
    if (g.ok && !g.fixed) return 0;
    if (g.ok) { log(`committer: ${g.status?.agent || g.status?.missing ? 'düzeltildi' : ''} ${g.fixed ? `${g.fixed.name} <${g.fixed.email}>` : ''}`.trim()); return 0; }
    console.error(`committer: ${g.problem}`);
    return 1;
  }

  const st = committerStatus(root, { env });
  const machine = machineCommitter(opts);

  if (apply) {
    const who = resolveCommitter(root, opts);
    if (!who) { console.error('committer: uygulanacak kimlik yok (makine kaydı ve genel git config boş). Önce --name/--email ile kaydet.'); return 1; }
    if (!inRepo) { console.error(`committer: git deposu değil: ${root}`); return 1; }
    applyCommitter(root, who);
    log(`committer: ${who.name} <${who.email}> (${who.source}) → ${root} yerel git config`);
    return 0;
  }

  if (asJson) {
    log(JSON.stringify({ root, inRepo, status: st, machine, resolved: resolveCommitter(root, opts) }, null, 2));
    return 0;
  }

  log(`committer: ${root}`);
  log(`  etkin : ${formatStatus(st, machine)}`);
  const who = resolveCommitter(root, opts);
  log(`  kayıt : ${who ? `${who.name} <${who.email}> (${who.source})` : 'yok — node <bin>/keel.mjs committer --name "<ad>" --email "<eposta>"'}`);
  const foreign = st.ok && inRepo ? foreignIdentity(root, { env }) : null;
  if (foreign) { console.error(`committer: ${foreignProblem(foreign)}`); return 1; }
  if (st.ok) return 0;

  // TTY'de eksik/ajan kimliği varsa bir kez sor (session-openup akışının komut karşılığı).
  if (process.stdin.isTTY && !env.CI) {
    const { createInterface } = await import('node:readline/promises');
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const pn = (await rl.question('Commit atılacak ad (boş: sonra) : ')).trim();
      if (!pn) return 1;
      const pe = (await rl.question('Commit atılacak e-posta : ')).trim();
      if (!pe) return 1;
      if (isAgentIdentity(pn, pe)) { console.error('committer: ajan kimliği kabul edilmez.'); return 2; }
      saveMachineCommitter({ name: pn, email: pe }, opts);
      if (inRepo) applyCommitter(root, { name: pn, email: pe });
      log(`committer: ${pn} <${pe}> kaydedildi${inRepo ? ' ve depoya uygulandı' : ''}`);
      return 0;
    } finally { rl.close(); }
  }
  return st.agent || st.missing ? 1 : 0;
}
