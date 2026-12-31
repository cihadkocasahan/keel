// adim.mjs — adım ve seçim denetimi (ADR 0037): Keel’in her adımı ve her seçimi tek listede; hangisi kapıyla
// zorlanıyor, hangisi yalnız uyarıyor, hangisi ajanın beyanına dayanıyor ve şu an durumu ne.
//
//   node <bin>/keel.mjs step [list] [--json]         bütün adımlar ve seçim kırılımları
//   node <bin>/keel.mjs step check                   yalnız eksikler (0 temiz, 2 eksik var)
//   node <bin>/keel.mjs step approve <seçim|hepsi> --by user|agent [--note "<neden>"]
//   node <bin>/keel.mjs step apply                   modun rol ve kapılarını project-workflow.json'a işler
//   node <bin>/keel.mjs step run -- <komut>          test/derleme komutunu koşar, sonucunu kanıt olarak yazar
//   node <bin>/keel.mjs step secrets [history]           paylaşılan depoda proje adı, kişisel bilgi, yerel yol taraması
//   node <bin>/keel.mjs step takeover --note "<…>"       kapatılmamış önceki oturumu sahiplenir
//   node <bin>/keel.mjs step pre-commit | commit-msg <dosya> | pre-push <uzak>   git hook'larının tek girişi
//
// Zorlayan yerler: checkpoint (açılış, talimat, dal, test kanıtı), commit-msg hook'u (talimat, dal, imza),
// session end / context close / sürüm kapanışı (closeProblems). Kapılar künyede `sdlc.enforce: true` iken çalışır.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { committerStatus, foreignCommits, guardCommitter, runCommitterCli } from './committer.mjs';
import { readStrategy, STRATEGIES } from './branch.mjs';
import { openQuestions, readDecisions } from './discover.mjs';
import { loadEntries } from './decision.mjs';
import { loadModes, resolveMode } from './mode.mjs';
import { detectPacks, PACKS, packSkills, readCardPacks, readSkippedPacks } from './packs.mjs';
import { projectProfile } from './profile.mjs';
import { workflowProfile } from './project-workflow.mjs';
import { chatProblems } from './chat.mjs';
import { isCodePath, isUserDoc, userDocGap } from './doc-check.mjs';
import { baseFor } from './work-unit.mjs';
import { needsSizeCheck, pushProblems, TRIVIAL_MAX, trivialProblem } from './safety.mjs';
import { runGizliCli, scanRepo, scanStaged, isShared, stagedSecrets } from './secrets.mjs';
import { abilityRows, ecosystemRow } from './capability.mjs';
import { commitMessageFindings, commitType, enableSdlc, sdlcSettings, startLessons, startWorkUnits, WORK_TYPES } from './sdlc.mjs';
import { unapprovedTags } from './release.mjs';
import { openTraces } from './lesson.mjs';
import { loadLedger, openEntries, unrecordedWork } from './instruction.mjs';
import { beforeSince, binRel, findKeel, isKeelRoot, isoLocal } from './util.mjs';
import { workPath } from './workspace.mjs';
import { canonSub } from './aliases.mjs';
import { cardFileFor, cardFor, isManagedMode, stateFileFor } from './harness.mjs';

const OPEN_HOURS = 24;
const WORKFLOW = '.agents/project-workflow.json';
const json = (p) => { try { return JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, '')); } catch { return null; } };
const git = (root, ...a) => { const r = spawnSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return r.status === 0 ? r.stdout.trim() : null; };
// Kart dosyası çalışma alanı kipine göre değişir: thin → keel.json, attached → stateRoot/agent.config.json,
// lite/full → agent.config.json (ADR 0053). Kayıtlı kip yoksa eski yol varsayılır.
const cardFile = cardFileFor;

// ── Yerel iz: açılış raporu ve test kanıtı (.agentwork/adim.json, git dışı) ──
const stampFile = (root) => workPath(root, null, 'adim.json');
export const readStamp = (root) => json(stampFile(root)) ?? {};
export function writeStamp(root, patch) {
  try {
    mkdirSync(path.dirname(stampFile(root)), { recursive: true });
    writeFileSync(stampFile(root), JSON.stringify({ ...readStamp(root), ...patch }, null, 2) + '\n');
  } catch { /* salt-okunur klasörde açılış raporu yine çalışır */ }
}
const hoursSince = (iso) => { const t = Date.parse(iso ?? ''); return Number.isNaN(t) ? Infinity : (Date.now() - t) / 3600000; };

export function openingProblem(root) {
  if (hoursSince(readStamp(root).acilis) <= OPEN_HOURS) return '';
  return `açılış: son ${OPEN_HOURS} saatte açılış raporu alınmamış — node ${binRel(root)}/keel.mjs open --task "<istek>"`;
}

// Açılış: yeni sohbet, kapatılmamış önceki oturumun üstüne açılıyorsa bu iz bırakır (ADR 0038).
export function noteOpening(root, env = process.env) {
  const cur = readStamp(root);
  const now = new Date().toISOString();
  const sohbet = String(env.CLAUDE_CODE_SESSION_ID ?? '').trim();
  const head = git(root, 'rev-parse', '--short', 'HEAD') ?? '';
  const same = cur.basla && (cur.sohbet || sohbet ? cur.sohbet === sohbet : hoursSince(cur.acilis) < 12);
  if (same) { writeStamp(root, { acilis: now }); return; }
  const left = cur.basla && ((git(root, 'status', '--porcelain', '--', '.') ?? '') !== '' || (cur.head && head && cur.head !== head));
  writeStamp(root, { acilis: now, basla: now, sohbet, head, kapandi: null, yarim: cur.yarim ?? (left ? { basla: cur.basla, sohbet: cur.sohbet ?? '', head: cur.head } : null) });
}
export function unfinishedProblem(root) {
  const y = readStamp(root).yarim;
  if (!y) return '';
  const n = y.head ? git(root, 'rev-list', '--count', `${y.head}..HEAD`) : '';
  const d = (git(root, 'status', '--porcelain', '--', '.') ?? '').split('\n').filter(Boolean).length;
  return `önceki oturum kapatılmamış (${String(y.basla).slice(0, 16).replace('T', ' ')}${n ? `, ${n} commit` : ''}${d ? `, ${d} değişen dosya` : ''})`;
}

// Test kanıtı seçilen her kod dosyasından yeni ve başarılı olmalı.
export function testProblem(root, codeFiles) {
  if (!codeFiles.length) return '';
  const k = readStamp(root).kanit;
  const how = `node ${binRel(root)}/keel.mjs step run -- <test ya da derleme komutu> (gerçekten test yoksa checkpoint --no-tests "<neden>")`;
  if (!k) return `test: bu değişiklik için koşulmuş test kanıtı yok — ${how}`;
  if (k.cikis !== 0) return `test: son koşu kırmızı (${k.komut} → ${k.cikis}) — düzelt, yeniden koş`;
  const t = Date.parse(k.bitis);
  const late = codeFiles.filter((f) => { try { return statSync(path.join(root, f)).mtimeMs > t; } catch { return false; } });
  return late.length ? `test: son koşudan sonra değişen dosya var (${late.slice(0, 3).join(', ')}) — ${how}` : '';
}

// ── Seçimler ──
// Durumlar: tamam · ajan (ajan seçti, kullanıcıya sunulacak) · onaysiz · degismis · uygulanmamis · gecersiz
const BLOCKING = new Set(['onaysiz', 'degismis', 'uygulanmamis', 'gecersiz']);

export function choices(root, { keelRoot = null } = {}) {
  const card = cardFor(root) || json(cardFile(root));
  if (!card) return [];
  const isKeel = card.kind === 'keel';
  const confirmed = card.secimler ?? {};
  const rows = [];
  const bin = `node ${binRel(root)}/keel.mjs`;
  const keel = keelRoot ?? (isKeelRoot(root) ? root : findKeel(root));
  const add = (id, deger, { bad = '', unapplied = '', fix = '', declared = true } = {}) => {
    const c = confirmed[id];
    const value = String(deger ?? '');
    let durum = 'tamam';
    if (bad) durum = 'gecersiz';
    else if (unapplied) durum = 'uygulanmamis';
    else if (!c) durum = 'onaysiz';
    else if (c.deger !== value) durum = 'degismis';
    else if (c.by !== 'user') durum = 'ajan';
    const note = bad || unapplied || (durum === 'onaysiz' ? (declared ? 'kim seçti kayıtlı değil' : 'seçilmemiş, varsayılan ya da algılanan kullanılıyor')
      : durum === 'degismis' ? `onaylanan ${c.deger}, şimdiki ${value}` : durum === 'ajan' ? 'ajan seçti, kullanıcıya sun' : '');
    rows.push({ id, deger: value, durum, not: note, duzelt: durum === 'tamam' ? '' : (bad || unapplied) ? fix : `${bin} step approve ${id} --by user|agent` });
  };

  const sdlc = card.sdlc?.enforce;
  add('kapilar', sdlc === true ? 'açık' : sdlc === false ? 'kapalı' : '', { bad: typeof sdlc === 'boolean' ? '' : 'sdlc.enforce yazılı değil; zorunlu kapılar çalışmıyor', fix: `${bin} upgrade (göç açar)` });

  const st = readStrategy(root);
  const strat = st.name ? STRATEGIES[st.name] : null;
  const local = (git(root, 'for-each-ref', '--format=%(refname:short)', 'refs/heads') ?? '').split('\n').filter(Boolean);
  const missing = local.length && strat ? strat.branches.filter((b) => !local.includes(b) && git(root, 'rev-parse', '--verify', '--quiet', `refs/remotes/origin/${b}`) === null) : [];
  add('dal-stratejisi', st.name ?? st.invalid, {
    declared: st.declared, bad: st.invalid ? `geçersiz strateji: ${st.invalid}` : '',
    unapplied: missing.length ? `strateji dalı yok: ${missing.join(', ')}` : '', fix: 'skills/dal-stratejisi/SKILL.md',
  });
  if (isKeel) { rows.push(...abilityRows(root), ecosystemRow(root)); return rows; }

  add('profil', card.profile ?? '', { bad: ['lite', 'full', 'thin', 'attached'].includes(card.profile) ? '' : `profil lite, full, thin ya da attached olmalı: ${card.profile ?? 'yok'}`, fix: 'agent.config.json → profile' });

  // Mod ve modun her kırılımı: paket, rol, kapı, doküman.
  const modes = Object.keys(loadModes(root)).length ? loadModes(root) : (keel ? loadModes(keel) : {});
  const m = resolveMode(root, { modes, keelRoot: keel });
  add('mod', m.unknownChoice ?? m.id ?? '', { declared: m.source === 'card', bad: m.unknownChoice ? `tanımsız mod: ${m.unknownChoice}` : '', fix: `${bin} mode --set <id>` });
  const skipped = readSkippedPacks(root) ?? [];
  const part = (id, value, ok, why, fix) => rows.push({ id, deger: value, durum: ok ? 'tamam' : 'uygulanmamis', not: ok ? '' : why, duzelt: ok ? '' : fix });
  const packs = readCardPacks(root);
  if (m.mode) {
    const wf = json(stateFileFor(root, WORKFLOW));
    for (const p of m.mode.packs ?? []) part(`mod.paket.${p}`, p, card.profile === 'full' || (packs ?? []).includes(p) || skipped.includes(p), 'modun paketi projede yok', `${bin} packs --add ${p}`);
    for (const r of m.mode.roles ?? []) part(`mod.rol.${r.id}`, r.id, !!wf?.roles?.includes(r.id), `rol ${WORKFLOW} içinde yok`, `${bin} step apply`);
    for (const g of m.mode.gates ?? []) part(`mod.kapi.${g.id}`, g.stage, !!wf?.gates?.some((x) => x.id === `mode-${g.id}`), `kapı ${WORKFLOW} içinde yok`, `${bin} step apply`);
    // Modun doküman maddeleri çoğunlukla konu adıdır; yalnız dosya yolu olan ölçülebilir.
    for (const d of m.mode.docs ?? []) {
      const measurable = /[/\\]|\.[a-z]{2,4}$/i.test(d);
      part(`mod.dokuman.${d}`, d, !measurable || existsSync(path.join(root, d)), 'modun istediği doküman yok', 'skills/docs-sync/SKILL.md');
      if (!measurable) rows.at(-1).durum = 'beyan';
    }
  }

  // Paketler ve her paketin skill'leri.
  if (card.profile !== 'full') {
    const list = packs ?? [];
    const unknown = list.filter((p) => !PACKS.includes(p));
    const detected = detectPacks(root, { stack: card.stack, profile: projectProfile(root) }).filter((p) => !list.includes(p) && !skipped.includes(p));
    add('paketler', list.join('+'), { bad: unknown.length ? `tanımsız paket: ${unknown.join(', ')}` : '', unapplied: detected.length ? `algılanan ama seçilmeyen paket: ${detected.join(', ')}` : '', fix: detected.length ? `${bin} packs --add ${detected.join(',')} ya da --remove ${detected.join(',')}` : `${bin} packs` });
    const payload = keel ? json(path.join(keel, 'payload/payload.json')) : null;
    // thin/attached kipinde paket skill'leri projeye yazılmaz; ajan motorun (keel) skills/ dizininden okur (open.mjs).
    const skillRoot = isManagedMode(card.profile) && keel ? keel : root;
    for (const p of payload ? list.filter((x) => PACKS.includes(x)) : []) {
      const lost = packSkills(payload, [p]).filter((s) => !existsSync(path.join(skillRoot, 'skills', s, 'SKILL.md')));
      part(`paket.${p}`, p, !lost.length, `skill dosyası yok: ${lost.join(', ')}`, isManagedMode(card.profile) ? 'keel update (motor skills eksik)' : `${bin} upgrade`);
    }
  }

  rows.push(...abilityRows(root));

  part('tarif', card.brief?.goal ? 'var' : '', !!card.brief?.goal, 'amaç, alan ve bitiş ölçütü kayıtlı değil', 'skills/proje-tarifi/SKILL.md');

  // Keşif: modun her karar noktası (koşullu sorular dahil).
  const q = openQuestions(root, { modes, keelRoot: keel });
  for (const [id, d] of Object.entries(readDecisions(root))) rows.push({ id: `kesif.${id}`, deger: d.value, durum: d.decidedBy === 'user' ? 'tamam' : 'ajan', not: d.decidedBy === 'user' ? '' : 'ajan seçti, kullanıcıya sun', duzelt: d.decidedBy === 'user' ? '' : `${bin} discover --answers <json> (decidedBy: user)` });
  for (const x of q.open) rows.push({ id: `kesif.${x.id}`, deger: '', durum: 'onaysiz', not: x.question, duzelt: `${bin} discover` });
  return rows;
}

export function confirmChoice(root, which, by, note = '') {
  if (!['user', 'agent'].includes(by)) return { error: '--by user ya da agent olmalı (user: kullanıcı söyledi; agent: ajan seçti, kullanıcıya sunulacak)' };
  const rows = choices(root).filter((r) => !r.id.includes('.') && r.id !== 'tarif');
  const pick = which === 'hepsi' ? rows.filter((r) => ['onaysiz', 'degismis', ...(by === 'user' ? ['ajan'] : [])].includes(r.durum)) : rows.filter((r) => r.id === which);
  if (which !== 'hepsi' && !pick.length) return { error: `bilinmeyen seçim: ${which ?? '(ad ver)'} (${rows.map((r) => r.id).join(', ')}; kesif.* için keel.mjs discover)` };
  const blocked = pick.find((r) => ['gecersiz', 'uygulanmamis'].includes(r.durum));
  if (blocked) return { error: `${blocked.id}: önce düzelt — ${blocked.not} (${blocked.duzelt})` };
  const raw = readFileSync(cardFile(root), 'utf8');
  const card = JSON.parse(raw.replace(/^﻿/, ''));
  card.secimler ??= {};
  for (const r of pick) card.secimler[r.id] = { deger: r.deger, by, at: isoLocal().slice(0, 10), ...(note ? { not: note } : {}) };
  writeFileSync(cardFile(root), JSON.stringify(card, null, 2) + (raw.includes('\r\n') ? '\r\n' : '\n'));
  return { ids: pick.map((r) => r.id) };
}

// Modun rol ve kapıları var olan profile eklenir; projenin kendi ekledikleri korunur.
export function applyMode(root, { dryRun = false } = {}) {
  const file = stateFileFor(root, WORKFLOW);
  const cur = json(file);
  const want = workflowProfile(root, cur?.stack ?? json(cardFile(root))?.stack ?? 'generic', projectProfile(root));
  if (!cur) return { error: `${WORKFLOW} yok — keel.mjs workflow-init` };
  const isMode = (g) => String(g.id).startsWith('mode-');
  const gates = [...(cur.gates ?? []).filter((g) => !isMode(g)), ...want.gates.filter(isMode)];
  const next = { ...cur, mode: want.mode, roles: [...new Set([...(cur.roles ?? []), ...want.roles])], gates };
  if (JSON.stringify(next) === JSON.stringify(cur)) return { changed: false };
  if (!dryRun) writeFileSync(file, JSON.stringify(next, null, 2) + '\n');
  return { changed: true };
}

// ── Adımlar ──
// seviye: kapi (kod durdurur) · uyari (kod söyler, durdurmaz) · beyan (kod ölçemez; ajanın kaydına dayanır)
export function steps(root) {
  const bin = `node ${binRel(root)}/keel.mjs`;
  const isKeel = isKeelRoot(root);
  const enforce = sdlcSettings(root).enforce;
  const since = json(cardFile(root))?.sdlc?.since ?? '';
  const ledger = loadLedger(root);
  const out = [];
  const add = (id, asama, ne, seviye, yer, eksik = '', duzelt = '') => out.push({ id, asama, ne, seviye: seviye === 'kapi' && !enforce && !['belge', 'kimlik', 'kritik', 'gizli', 'sir'].includes(id) ? 'kapali' : seviye, yer, eksik, duzelt });

  add('acilis', 'açılış', 'Açılış raporu alınır', 'kapi', 'checkpoint', openingProblem(root), `${bin} open --task "<istek>"`);
  add('onceki', 'açılış', 'Yarım kalan önceki oturum sahiplenilir ya da kapatılır', 'kapi', 'checkpoint', unfinishedProblem(root), `dökümünü ve açık talimatlarını oku, sonra ${bin} step takeover --note "<ne yarım kalmış>" ya da ${bin} close`);
  add('oturum', 'açılış', 'Oturum kaydı ve kapsam alınır', 'uyari', 'checkpoint notu; paralel oturumda kapı');
  add('talimat', 'plan', 'Söylenen ve anlaşılan işten önce yazılır; commit ona bağlanır', 'kapi', 'checkpoint, commit-msg, kapanış', unrecordedWork(root, { since: later(since, readStamp(root).acilis) }), `${bin} instruction add`);
  add('duzeltme', 'plan', 'Yanlış anlaşılan söz düzeltme olarak yazılır', 'beyan', 'instruction correct');
  const unit = json(cardFile(root))?.sdlc?.isBirimi ?? '';
  const loose = enforce ? looseCommits(root, unit, ledger) : [];
  add('sira', 'plan', 'Kod işi sıradaki bir işe (Q) ya da açık sprint\'e (SPR) bağlanır', 'kapi', 'checkpoint, commit-msg, kapanış', loose.length ? `iş birimine bağlanmamış commit: ${loose.slice(0, 5).join(', ')}${loose.length > 5 ? ` … (${loose.length})` : ''}` : enforce && !unit ? 'denetimin başlangıç anı yazılmamış; geçmiş commit ve etiketler denetlenmiyor' : '', unit ? `${bin} instruction done <T-…> --evidence "<sha>" ile defterde an` : `${bin} step apply`);
  add('odak', 'plan', 'Tek aktif iş; araya giren istek sıraya girer', 'beyan', 'queue start (ikinci aktif işi reddeder)');
  add('secim', 'plan', 'Mod, profil, dal, paket, yetenek kurulumu ve keşif seçimleri kayıtlı ve uygulanmış', 'kapi', 'kapanış, sürüm');
  add('karar', 'plan', 'Geri alınamaz ya da kapsam değiştiren karar kullanıcıya sorulur', 'beyan', 'decision add; kritik yüzeyde kapı');
  add('test', 'yapım', 'Kod değişikliği testten geçer', 'kapi', 'checkpoint (feat, fix, refactor, perf)');
  const docGap = enforce ? docGaps(root, since) : [];
  add('belge', 'yapım', 'Yeni özellik README ya da kılavuza, her kod değişikliği CHANGELOG\'a yazılır', 'kapi', 'checkpoint, commit-msg, kapanış, sürüm', docGap.length ? `kullanıcı belgesine yazılmamış özellik: ${docGap.slice(0, 5).join(', ')}${docGap.length > 5 ? ` … (${docGap.length})` : ''}` : '', 'README ya da docs/ kılavuzunu güncelle ve commitle (skills/docs-sync/SKILL.md)');
  if (isShared(root)) {
    const leak = scanRepo(root);
    add('gizli', 'commit', 'Paylaşılan depoya proje adı, kişisel bilgi ve yerel yol girmez', 'kapi', 'pre-commit, kapanış, sürüm', leak.length ? `${leak.slice(0, 3).join('; ')}${leak.length > 3 ? ` … (${leak.length})` : ''}` : '', `genel örnekle değiştir (${bin} step secrets)`);
  }
  add('sir', 'commit', 'Bilinen biçimdeki anahtar commit\'e ve uzak depoya girmez', 'kapi', 'pre-commit, commit-msg (birleştirme), pre-push');
  add('kucuk', 'commit', `Küçük iş istisnası (Trivial) en çok ${TRIVIAL_MAX} kod satırında geçer; yeni özellikte ve test kanıtı yerine geçmez`, 'kapi', 'checkpoint, commit-msg');
  add('ayrisma', 'kapanış', 'Uzaktaki ortak dal ezilmez ve silinmez', 'kapi', 'pre-push');
  add('dal', 'commit', 'Günlük iş sürüm dalına gitmez', 'kapi', 'checkpoint, commit-msg');
  add('kimlik', 'commit', 'Commit kullanıcı kimliğiyle atılır', 'kapi', 'checkpoint, pre-commit, commit-msg (birleştirme), kapanış', committerProblem(root) || foreign(root, since), `${bin} committer --name "<ad>" --email "<eposta>"`);
  add('kritik', 'commit', 'Kritik yüzey onaysız geçmez', 'kapi', 'checkpoint');
  const hooks = git(root, 'rev-parse', '--is-inside-work-tree') === 'true' && existsSync(path.join(root, '.githooks/commit-msg')) ? git(root, 'config', 'core.hooksPath') ?? '' : null;
  add('hook', 'commit', 'Git hook\'ları bağlı', 'kapi', 'kapanış', hooks !== null && !/\.githooks\/?$/.test(hooks) ? `core.hooksPath ${hooks || 'ayarlı değil'}; düz git commit kapıları atlar` : '', 'git config core.hooksPath .githooks');
  const bare = enforce ? bareCommits(root, since, ledger) : [];
  add('iz', 'commit', 'Kapıyı atlayan (--no-verify) commit kalmaz', 'kapi', 'kapanış', bare.length ? `talimata bağlanmamış commit: ${bare.slice(0, 5).join(', ')}${bare.length > 5 ? ` … (${bare.length})` : ''}` : '', `${bin} instruction done <T-…> --evidence "<sha>" ile defterde an`);
  const tags = enforce ? unapprovedTags(root, unit) : [];
  add('surum', 'kapanış', 'Sürüm kurala uygun numarayla ve kullanıcı onayıyla çıkar', 'kapi', 'sprint close, kapanış', tags.length ? `onaysız sürüm etiketi: ${tags.join(', ')}` : '', `kullanıcıya sor; onayladıysa ${bin} decision add --class kullanici --what "<etiket> sürümü" --scope surum/<etiket> --approved-by "<ad>"`);
  const open = openEntries(ledger);
  add('kapat', 'kapanış', 'Biten talimat sonuç ve kanıtla kapatılır', 'kapi', 'session end', open.length ? `açık talimat: ${open.map((e) => e.id).join(', ')}` : '', `${bin} instruction done | drop`);
  const chat = chatProblems(root);
  add('sohbet', 'kapanış', 'Sohbet özeti yazılır', chat.length ? 'kapi' : 'uyari', 'kapanış (iskelet açıldıysa)', chat.join('; '), 'skills/sohbet-kaydi/SKILL.md');
  const iz = enforce ? openTraces(root) : [];
  add('ders', 'kapanış', 'Düzeltilen istek ve geri alınan commit derse bağlanır', 'kapi', 'kapanış, sürüm', iz.length ? `cevapsız iz: ${iz.slice(0, 5).map((t) => `${t.iz} (${t.ne})`).join('; ')}` : '', `${bin} lesson add … --trace <iz> ya da lesson none --trace <iz> --why "<neden>"`);
  add('arac', 'kapanış', 'Tekrar eden betik araca çevrilir', 'uyari', 'toolbox scan');
  const ahead = git(root, 'rev-list', '--count', '@{upstream}..HEAD');
  add('push', 'kapanış', 'Commit\'ler uzak depoya gider', 'uyari', 'kullanıcı izni gerekir', Number(ahead) > 0 ? `${ahead} commit gönderilmemiş` : '');
  if (!isKeel) add('sunum', 'kapanış', 'Ajanın kendi kararları kullanıcıya sunulur', 'uyari', 'open raporu', pendingAgent(root));
  return out;
}

const foreign = (root, since) => { const l = foreignCommits(root, { since }); return l.length ? `kayıtlı kimlikten farklı adla atılmış commit: ${l.slice(0, 5).map((x) => x.sha.slice(0, 7)).join(', ')} (${[...new Set(l.map((x) => `${x.who.name} <${x.who.email}>`))].join(', ')}); kullanıcıya sor (düzelt ya da committer --approve "Ad <eposta>" --by <kullanıcı>)` : ''; };
const committerProblem = (root) => { const c = committerStatus(root); return c.ok ? '' : c.missing ? 'commit kimliği tanımsız' : `ajan kimliği: ${c.name}`; };
const later = (a, b) => ([a, b].filter((x) => !Number.isNaN(Date.parse(x ?? ''))).sort((x, y) => Date.parse(x) - Date.parse(y)).at(-1) ?? '');
const pendingAgent = (root) => {
  const all = loadEntries(root);
  const n = all.filter((e) => e.kind === 'karar' && e.cls.startsWith('ajan') && !e.reversed && !all.some((x) => x.forId === e.id)).length;
  return n ? `${n} ajan kararı` : '';
};

// Kapıların açıldığı andan (sdlc.since) beri talimata bağlanmadan girmiş commit'ler; defterde sha'sı anılan sayılmaz.
const bareCommits = (root, since, ledger) => commitsMissing(root, since, ledger, (msg) => commitMessageFindings(msg).length > 0);
// İş birimi taşımayan kod commit'leri (ADR 0041); sdlc.isBirimi göçle yazılır, öncesi sorulmaz.
const looseCommits = (root, since, ledger) => commitsMissing(root, since, ledger, (msg) => WORK_TYPES.includes(commitType(msg)) && !/^(Work|Trivial|Milestone): \S/m.test(msg));

function commitsMissing(root, since, ledger, missing) {
  if (!since) return [];
  const raw = git(root, 'log', '--no-merges', '--min-parents=1', `--since=${since}`, '-n', '500', '--format=%h%x1f%aI%x1f%B%x1e', '--', '.');
  if (!raw) return [];
  const evidence = ledger.map((e) => `${e.evidence ?? ''} ${e.result ?? ''}`).join(' ');
  return raw.split('\x1e').map((x) => x.trim()).filter(Boolean).flatMap((x) => {
    const [sha, written, msg = ''] = x.split('\x1f');
    // Rebase ve cherry-pick commit tarihini yeniler; ölçü işin yazıldığı andır.
    if (beforeSince(written, since) || /^\(cherry picked from commit /m.test(msg)) return [];
    return missing(msg) && !evidence.includes(sha) ? [sha] : [];
  });
}

// Karar bekleyen yetenek alanları tek satırda toplanır; yirmi satırlık liste gerçek eksiği gizler.
function choiceProblems(ch, root) {
  const bad = ch.filter((r) => BLOCKING.has(r.durum));
  const wait = bad.filter((r) => r.durum === 'onaysiz' && r.id.startsWith('kurulum.'));
  const out = bad.filter((r) => !wait.includes(r)).map((r) => `${r.id}: ${r.not} — ${r.duzelt}`);
  if (wait.length) out.push(`kurulum: ${wait.length} alan karara bağlanmamış (${wait.map((r) => r.id.slice(8)).join(', ')}) — node ${binRel(root)}/keel.mjs capability list, sonra capability decide`);
  return out;
}

// Son kullanıcı belgesi değişikliğinden sonra gelen, belgesiz ve gerekçesiz özellikler.
function docGaps(root, since) {
  if (!since) return [];
  const raw = git(root, '-c', 'core.quotePath=false', 'log', '--no-merges', '--relative', `--since=${since}`, '-n', '500', '--name-only', '--format=%x1e%h%x1f%B%x1f', '--', '.');
  const out = [];
  for (const x of (raw ?? '').split('\x1e').slice(1)) {
    const [sha, msg = '', names = ''] = x.split('\x1f');
    const files = names.split('\n').map((l) => l.trim()).filter(Boolean);
    if (files.some(isUserDoc)) break; // sonraki belge güncellemesi öncekileri kapatır
    if (!/^Docs: not needed/m.test(msg) && files.some(isCodePath) && userDocGap(root, files, msg)) out.push(sha);
  }
  return out;
}

// Kapanış ve sürüm kapısı: zorunlu adımların ve seçimlerin eksikleri. Kapılar kapalıysa boş döner.
// st, ch: çağıran zaten ölçtüyse yeniden ölçülmez (her ölçüm onlarca git süreci açar).
export function closeProblems(root, { ignore = [], st, ch } = {}) {
  if (!sdlcSettings(root).enforce) {
    // Kapının hiç yazılmamış olması kullanıcının kapatması değildir: sessizce geçmez.
    const off = (ch ?? choices(root)).find((r) => r.id === 'kapilar' && r.durum === 'gecersiz');
    return off ? [`${off.id}: ${off.not} — ${off.duzelt}`] : [];
  }
  return [
    ...(st ?? steps(root)).filter((s) => s.seviye === 'kapi' && s.eksik && !ignore.includes(s.id)).map((s) => `${s.id}: ${s.eksik} — ${s.duzelt}`),
    ...(ignore.includes('secim') ? [] : choiceProblems(ch ?? choices(root), root)),
  ];
}

export function adimSummary(root) {
  const c = choices(root);
  const bad = c.filter((r) => BLOCKING.has(r.durum));
  const agent = c.filter((r) => r.durum === 'ajan').map((r) => r.id);
  return { choices: c.length, open: bad.map((r) => r.id), agent, enforce: sdlcSettings(root).enforce };
}

// Kabuk işleci taşıyan parça da tırnaklanır: tırnaksız `a|b` cmd ve sh'de boru sayılır, test koşmadan kırmızı ya da yeşil yazılır.
export function shellArg(p, win = process.platform === 'win32') {
  if (/^[\w@%+=:,./\\-]+$/.test(p) && (win || !p.includes('\\'))) return p;
  return win ? `"${p.replace(/"/g, '\\"')}"` : `'${p.replace(/'/g, `'\\''`)}'`;
}
function runCommand(root, raw, log, err) {
  const i = raw.indexOf('--');
  const parts = i >= 0 ? raw.slice(i + 1) : [];
  if (!parts.length) { err('step run: komutu -- sonrasına yaz (step run -- npm test)'); return 2; }
  const cmd = parts.length === 1 ? parts[0] : parts.map((p) => shellArg(p)).join(' ');
  const start = Date.now();
  const r = spawnSync(cmd, { cwd: root, shell: true, stdio: 'inherit' });
  const cikis = r.status ?? 1;
  // Koşu sırasında değişen dosya kanıtı eskitsin: başlangıç anı yazılır.
  writeStamp(root, { kanit: { komut: cmd, cikis, bitis: new Date(start).toISOString(), sureSn: Math.round((Date.now() - start) / 1000) } });
  log(`step run: ${cikis === 0 ? 'YEŞİL' : `KIRMIZI (${cikis})`} — kanıt yazıldı`);
  return cikis;
}

export async function runAdimCli({ root, _ = [], raw = [], by = '', note = '', json: asJson = false, log = console.log, err = console.error } = {}) {
  // Kanonik adlar İngilizce; Türkçe adlar takma ad olarak çalışmaya devam eder (Q-057).
  const cmd = canonSub('step', _[0] ?? 'list');
  if (cmd === 'run') return runCommand(root, raw, log, err);
  // Sahneye giren sır ve paylaşılmaz bilgi: normal commit'te pre-commit, birleştirmede commit-msg ölçer.
  const stagedLeaks = () => {
    let leak, secret;
    try { leak = scanStaged(root); secret = stagedSecrets(root); }
    catch (e) { err(`[BLOCKED] sır: ${e.message}`); return true; }
    for (const x of leak) err(`[BLOCKED] gizli: ${x}`);
    for (const x of secret) err(`[BLOCKED] sır: ${x}`);
    if (secret.length) err('  Değeri dosyadan çıkar, env değişkeni adıyla an (R7). Gerçekse anahtarı yenile. Örnek değerse satıra gitleaks:allow yaz.');
    return leak.length + secret.length > 0;
  };
  if (cmd === 'pre-push') {
    const p = pushProblems(root, String(_[1] ?? 'origin'), readFileSync(0, 'utf8'), { enforce: sdlcSettings(root).enforce, url: String(_[2] ?? '') });
    for (const x of p) err(`[BLOCKED] ${x}`);
    if (p.some((x) => x.startsWith('sır: '))) err('  Anahtar gerçekse önce yenile; sonradan silmek geçmişten çıkarmaz. Henüz gönderilmemiş commit\'i düzelt ya da kullanıcıya sor. Örnek değerse kullanıcı onayıyla: git push --no-verify');
    return p.length ? 1 : 0;
  }
  if (cmd === 'commit-msg') {
    const text = readFileSync(String(_[1]), 'utf8');
    const p = commitMessageFindings(text, { root, hook: true });
    if (sdlcSettings(root).enforce && !/^Docs: not needed|^Milestone: /m.test(text) && git(root, 'rev-parse', '--verify', '--quiet', 'MERGE_HEAD') === null) {
      const gap = userDocGap(root, (git(root, '-c', 'core.quotePath=false', 'diff', '--cached', '--name-only', '--relative') ?? '').split('\n').filter(Boolean), text);
      if (gap) p.push(`belge: ${gap}, ya da gövdeye "Docs: not needed (<neden>)"`);
    }
    const merging = git(root, 'rev-parse', '--verify', '--quiet', 'MERGE_HEAD') !== null;
    if (!merging && sdlcSettings(root).enforce && needsSizeCheck(text)) {
      const big = trivialProblem(root, { base: baseFor(root, text), upkeep: !/^Trivial: /m.test(text), type: commitType(text) });
      if (big) p.push(big);
    }
    // git merge pre-commit'i çalıştırmaz: kimlik ve sır burada da ölçülür. Düzeltilen ayar süren birleştirmeye yetişmez.
    let leaked = false;
    if (merging) {
      leaked = stagedLeaks();
      const id = guardCommitter(root);
      if (!id.ok) p.push(`kimlik: ${id.problem}`);
      else if (id.fixed) p.push('kimlik: depo ayarı şimdi düzeltildi; birleştirmeyi yeniden çalıştır');
    }
    for (const x of p) err(`[BLOCKED] ${x}`);
    return p.length || leaked ? 1 : 0;
  }
  if (cmd === 'approve') {
    const r = confirmChoice(root, _[1], by, note);
    if (r.error) { err(`step approve: ${r.error}`); return 2; }
    log(r.ids.length ? `onaylandı (${by === 'user' ? 'kullanıcı' : 'ajan'}): ${r.ids.join(', ')}` : 'onay bekleyen seçim yok');
    return 0;
  }
  if (cmd === 'takeover') {
    const p = unfinishedProblem(root);
    if (!p) { log('yarım kalmış oturum yok'); return 0; }
    if (!note) { err(`step takeover: --note "<ne yarım kalmış, nasıl sürüyor>" zorunlu — ${p}`); return 2; }
    writeStamp(root, { yarim: null, devralindi: { at: new Date().toISOString(), not: note } });
    log(`devralındı: ${p}`);
    return 0;
  }
  if (cmd === 'pre-commit') {
    if (stagedLeaks()) return 1;
    return runCommitterCli({ root, check: true, log });
  }
  if (cmd === 'secrets') return runGizliCli({ root, _: _.slice(1), json: asJson, log });
  if (cmd === 'apply') {
    if (sdlcSettings(root).enforce && ([enableSdlc(root), startWorkUnits(root), startLessons(root)].some(Boolean))) log('step: denetimin başlangıç anı künyeye yazıldı (sdlc.isBirimi, sdlc.ders)');
    const r = applyMode(root);
    if (r.error) { err(`step apply: ${r.error}`); return 2; }
    log(r.changed ? `${WORKFLOW} modla eşitlendi` : 'değişiklik yok');
    return 0;
  }
  if (cmd !== 'list' && cmd !== 'check') { err(`step: bilinmeyen alt komut: ${cmd} (list | check | approve | takeover | apply | run | secrets [history] | commit-msg | pre-commit | pre-push)`); return 2; }
  const st = steps(root);
  const ch = choices(root);
  const problems = closeProblems(root, { st, ch });
  if (asJson) { log(JSON.stringify({ steps: st, choices: ch, problems }, null, 2)); return cmd === 'check' && problems.length ? 2 : 0; }
  if (cmd === 'list') {
    const name = { kapi: 'KAPI ', uyari: 'uyarı', beyan: 'beyan', kapali: 'KAPALI' };
    log('Adımlar (KAPI: kod durdurur · uyarı: kod söyler · beyan: kod ölçemez)');
    for (const s of st) log(`  [${name[s.seviye]}] ${s.asama} · ${s.id}: ${s.ne} (${s.yer})${s.eksik ? `\n            EKSİK: ${s.eksik}` : ''}`);
    log('Seçimler');
    for (const c of ch) log(`  [${c.durum}] ${c.id}${c.deger ? ` = ${c.deger}` : ''}${c.not ? ` — ${c.not}` : ''}`);
  }
  if (!sdlcSettings(root).enforce) log('Kapılar kapalı (sdlc.enforce); eksikler durdurmaz.');
  for (const p of problems) log(`  [ADIM] ${p}`);
  log(problems.length ? `step check: ${problems.length} eksik` : 'step check: TAMAM');
  return cmd === 'check' && problems.length ? 2 : 0;
}
