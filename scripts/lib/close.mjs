// kapat.mjs — "oturumu kapat" zinciri (ADR 0038): sabit sıra, tek komut. Bir halka kırmızıysa orada durur;
// düzeltip aynı komutu yeniden çalıştırınca kaldığı yerden sürer (.agentwork/kapat.json).
//
//   node <bin>/keel.mjs close [--id <oturum>] [--summary "<biten ve kalan>"] [--next "<ilk komut>"]
//        [--handoff "<neden>"]        açık talimat bir sonraki oturuma kalır
//        [--no-chat "<neden>"]    bu oturumda özetlenecek karar konuşulmadı
//        [--push <remote,...>] [--no-push "<neden>"] [--dry-run]
//
// Sıra: denetim → talimat → iş commit'i → birleştir ve oturum kaydı → sohbet → durum dosyaları → durum commit'i → gönder
// Durum dosyaları (CONTEXT, CHANGELOG, handoff) izole oturumun dalında yazılmaz (ADR 0025); bu yüzden birleştirmeden sonra gelir.
// Zincirin YAPMADIKLARI: sürüm dalına (master) birleştirme, etiket, uzaktaki (GitHub vb.) depoya gönderme, force-push.
// Sürüm `sprint close` ya da `checkpoint --milestone` işidir; uzak depo yalnız --push ile ya da künyede `kapat.push` ile.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { closeProblems, readStamp, writeStamp } from './step.mjs';
import { checkpoint } from './checkpoint.mjs';
import { docCheck } from './doc-check.mjs';
import { readSessions, sessionCommand } from './session.mjs';
import { chatProblems, saveChat, staleSummary } from './chat.mjs';
import { loadLedger, openEntries } from './instruction.mjs';
import { binRel, detectAgent, isoLocal } from './util.mjs';
import { runVerifyCli } from './verify.mjs';
import { coordRoot, currentBranch, samePath } from './worktree.mjs';
import { workPath } from './workspace.mjs';
import { cardFor, docsRootFor, ENGINE_ROOT } from './harness.mjs';

export const LINKS = ['denetim', 'talimat', 'is-commit', 'birlestir', 'sohbet', 'durum', 'durum-commit', 'gonder'];
const STATE_FILE = /^(CONTEXT\.md|CHANGELOG\.md|INDEX\.md|docs\/(handoff\.md|decisions\.md|handoffs\/.*|chats\/.*|sohbet\/.*)|\.agents\/(instructions|talimatlar|queue|lessons|dersler)\.md|\.agents\/(archive|arsiv)\/.*|\.agents\/(graph|toolbox|capabilities)\.json)$/;
const git = (root, ...a) => { const r = spawnSync('git', ['-C', root, '-c', 'core.quotePath=false', ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return { ok: r.status === 0, out: (r.stdout ?? '').trimEnd(), err: (r.stderr ?? '').trim() }; };
const file = (root) => workPath(root, null, 'kapat.json');
export const readClosing = (root) => { try { return JSON.parse(readFileSync(file(coordRoot(root)), 'utf8')); } catch { return null; } };
const save = (root, st) => { mkdirSync(path.dirname(file(root)), { recursive: true }); writeFileSync(file(root), JSON.stringify(st, null, 2) + '\n'); };

const dirty = (root) => [...git(root, 'ls-files', '--modified', '--deleted', '--others', '--exclude-standard', '--', '.').out.split('\n'), ...git(root, 'diff', '--cached', '--name-only', '--relative', '--', '.').out.split('\n')].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).sort();

// Yerel ağdaki ya da diskteki depo (Gitea, dosya yolu) kapanışın parçasıdır; internetteki depo değildir.
export function isLocalRemote(url) {
  const u = String(url).trim();
  if (/^(file:|\/|\.{1,2}[\\/]|[A-Za-z]:[\\/])/.test(u)) return true;
  const host = (/^[a-z][a-z0-9+.-]*:\/\/(?:[^@/]*@)?(\[[^\]]+\]|[^:/]+)/i.exec(u) ?? /^(?:[^@/]+@)?([^:/]+):/.exec(u) ?? [])[1] ?? '';
  return /^(localhost|\[::1\]|(127|10)(\.\d{1,3}){3}|192\.168(\.\d{1,3}){2}|172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2})$/i.test(host) || /\.(local|lan|localhost)$/i.test(host);
}

function pushTargets(root, o) {
  const all = git(root, 'remote').out.split('\n').filter(Boolean).map((name) => ({ name, url: git(root, 'remote', 'get-url', '--push', name).out }));
  const card = cardFor(root);
  const want = o.push ? String(o.push).split(',').map((x) => x.trim()) : Array.isArray(card?.kapat?.push) ? card.kapat.push : null;
  const pick = want ? all.filter((r) => want.includes(r.name)) : all.filter((r) => isLocalRemote(r.url));
  return { pick, skip: all.filter((r) => !pick.includes(r)), unknown: (want ?? []).filter((w) => !all.some((r) => r.name === w)) };
}

export async function closeSession(rootIn, o = {}, log = console.log) {
  const env = o.env ?? process.env;
  const root = coordRoot(rootIn);
  if (!samePath(root, rootIn) && !readSessions(root).some((s) => s.status === 'active' && s.worktree && samePath(s.worktree, rootIn)) && !readClosing(root)) {
    log('close: bu çalışma ağacı bir oturuma ait değil (elle açılmış git worktree); oturumu ana ağaçtan --id ile kapat.');
    return 2;
  }
  const bin = `node ${binRel(root)}/keel.mjs`;
  const active = readSessions(root).filter((s) => s.status === 'active');
  let st = readClosing(root);
  if (!st) {
    // Yalnız kendi oturumu kendiliğinden seçilir: bu ağaçta açılmış ve bu ajana ait. Başkasınınki ancak --id ile kapanır.
    const me = detectAgent(env);
    const here = active.filter((s) => samePath(s.worktree || root, rootIn) && (!me || s.agent.toLowerCase().includes(me.split('-')[0]) || me.includes(s.agent.toLowerCase())));
    const own = o.id ? active.find((s) => s.id === o.id) : here.length === 1 ? here[0] : null;
    if (o.id && !own) { log(`close: aktif oturum yok: ${o.id}`); return 2; }
    if (!own && active.length) { log(`close: bu ajanın oturumu bulunamadı, başkasının oturumu kendiliğinden kapatılmaz. Senin ise --id <kimlik> ver: ${active.map((s) => `${s.id} (${s.agent})`).join(', ')}`); return 2; }
    st = { id: own?.id ?? '', tree: own?.worktree ?? '', since: own?.startedAt ?? readStamp(root).basla ?? '', basladi: isoLocal(), bitti: [] };
  } else if (o.id && st.id && o.id !== st.id) {
    log(`close: yarım kalan başka kapanış var (${st.id}); önce onu bitir: ${bin} close --id ${st.id}`);
    return 2;
  }
  const tree = st.tree && existsSync(st.tree) ? st.tree : root;
  const stop = (link, why, fix) => {
    log(`  [DUR] ${link}: ${why}`);
    for (const f of [].concat(fix)) log(`        ${f}`);
    log(`KAPAT: ${LINKS.indexOf(link)}/${LINKS.length} — düzelt, aynı komutu yeniden çalıştır; kaldığı yerden sürer.`);
    return 2;
  };
  const done = (link, note) => { if (!st.bitti.includes(link)) st.bitti.push(link); if (!o.dryRun) save(root, st); log(`  [ok]  ${link}${note ? ` — ${note}` : ''}`); };
  const skip = (link) => st.bitti.includes(link);
  log(`close: ${st.id || 'oturum kaydı yok'}${st.bitti.length ? ` · sürüyor (${st.bitti.length}/${LINKS.length})` : ''}`);

  // 1) Denetim her çağrıda yeniden koşar: düzeltirken bozulan şey sessiz geçmesin.
  const quiet = [];
  const verifyRc = runVerifyCli({ root: tree, compact: true, log: (x) => quiet.push(x) });
  if (verifyRc !== 0) return stop('denetim', 'verify kırmızı', quiet.slice(0, 8));
  const docs = [];
  const docRc = docCheck(tree, { strict: true }, (x) => docs.push(x));
  // Karşılıksız talimat ve commit'siz doküman sapması sonraki halkalarda kapanır; burada kırık yol ve liste aranır.
  const docBad = docRc ? docs.filter((l) => /KIRIK|CHANGELOG\]|ADR LISTESI/.test(l)) : [];
  if (docBad.length) return stop('denetim', 'doc-check bulgusu', docBad.slice(0, 8));
  const kanit = readStamp(tree).kanit;
  if (kanit && kanit.cikis !== 0) return stop('denetim', `son test koşusu kırmızı: ${kanit.komut}`, `${bin} step run -- <komut>`);
  const missing = closeProblems(tree, { ignore: ['kapat', 'acilis', 'onceki', 'sohbet', ...(o.devret ? ['secim'] : [])] });
  if (missing.length) return stop('denetim', `${missing.length} atlanan adım`, missing);
  done('denetim', kanit ? `test: ${kanit.komut}` : 'verify, doc-check, adim');

  // 2) Talimat
  const open = [...new Set([tree, root].flatMap((r) => openEntries(loadLedger(r))).map((e) => e.id))];
  if (open.length && !o.devret && !st.devret) return stop('talimat', `açık: ${open.join(', ')}`, [`${bin} instruction done <T-…> --result "…" --evidence "…"`, 'iş yarım kalıyorsa: close --handoff "<neden>"']);
  if (o.devret) st.devret = String(o.devret);
  done('talimat', open.length ? `devrediliyor: ${open.join(', ')} (${st.devret})` : 'hepsi kapalı');

  // 3) İş commit'i: durum dosyaları dışında kirli dosya kalmaz.
  const work = dirty(tree).filter((f) => tree !== root || !STATE_FILE.test(f));
  if (work.length) return stop('is-commit', `commit edilmemiş ${work.length} dosya: ${work.slice(0, 6).join(', ')}${work.length > 6 ? ' …' : ''}`, `${bin} checkpoint --message "…" --files <…>${st.id ? ` --session-id ${st.id}` : ''}`);
  done('is-commit', 'iş dosyası kalmadı');

  if (o.dryRun) { log(`DRY-RUN: sıradaki halkalar: ${LINKS.slice(3).join(' → ')}`); return 0; }

  // 4) Birleştir ve oturum kaydını kapat.
  if (!skip('birlestir')) {
    if (st.id) {
      const lines = [];
      let rc;
      try {
        rc = sessionCommand(root, 'end', { id: st.id, merge: !!st.tree, summary: o.ozet, next: o.sonraki, allowOpen: open.length || st.devret ? `devir: ${st.devret}` : '', verification: kanit ? `${kanit.komut} → ${kanit.cikis}` : 'verify' }, (x) => lines.push(x));
      } catch (e) { rc = e.exitCode ?? 1; lines.push(e.message); }
      if (rc !== 0) return stop('birlestir', 'oturum kapanmadı', lines.slice(-8));
      done('birlestir', st.tree ? 'dal iş dalına birleşti, kayıt kapandı' : 'kayıt kapandı');
    } else done('birlestir', 'oturum kaydı yoktu');
  }

  // 5) Sohbet: döküm yenilenir; özet yazılmış olmalı ya da neden gerekmediği söylenmeli.
  let chat = null;
  try { chat = saveChat(root, { env, summary: !o.sohbetYok && !st.sohbetYok }); } catch (e) { log(`  [UYARI] sohbet dökümü alınamadı: ${e.message}`); }
  if (o.sohbetYok) st.sohbetYok = String(o.sohbetYok);
  const unwritten = chatProblems(root);
  const behind = st.sohbetYok ? [] : staleSummary(root, { env });
  if (chat?.missing) return stop('sohbet', `${chat.missing} mesaj dökümde yok`, `${bin} chat save`);
  if (unwritten.length) return stop('sohbet', 'özet yazılmamış', [...unwritten, 'skills/sohbet-kaydi/SKILL.md; konuşulan karar yoksa iskeleti sil ve close --no-chat "<neden>"']);
  if (behind.length) return stop('sohbet', 'özet geride kaldı', [...behind, `${bin} chat new → özeti güncelle → ${bin} chat processed`]);
  done('sohbet', st.sohbetYok ? `özet gerekmedi: ${st.sohbetYok}` : chat?.summary || 'ham kayıt yok');

  // 6) Durum dosyaları: bu oturumda iş yapıldıysa CONTEXT ve handoff bu oturumda güncellenmiş olmalı.
  const base = git(root, 'rev-parse', '--is-inside-work-tree').out === 'true';
  const since = st.since;
  const worked = base && (since ? git(root, 'log', '-1', `--since=${since}`, '--format=%h', '--', '.').out : '') !== '';
  const touched = dirty(root);
  // attached projede durum dosyaları depo dışındaki state klasöründedir: git yerine dosyanın yazıldığı an sorulur.
  const noteRoot = docsRootFor(root), outside = !samePath(noteRoot, root);
  const freshOutside = (f) => !since || statSync(path.join(noteRoot, f)).mtimeMs >= Date.parse(since);
  const stale = ['CONTEXT.md', 'docs/handoff.md'].filter((f) => outside ? existsSync(path.join(noteRoot, f)) && !freshOutside(f) : existsSync(path.join(root, f)) && !touched.includes(f) && !(since && git(root, 'log', '-1', `--since=${since}`, '--format=%h', '--', f).out));
  if (!skip('durum-commit') && worked && stale.length) return stop('durum', `bu oturumda güncellenmedi: ${stale.join(', ')}`, 'biten, yarım kalan, sıradaki tek komut, tuzaklar (skills/session-close/SKILL.md §3)');
  done('durum', worked ? 'CONTEXT ve handoff güncel' : 'bu oturumda commit yok');

  // 7) Durum commit'i
  // Üretilen dizin kapanışta tazelenir; bayat INDEX durum commit'ini durdurmasın.
  if (existsSync(path.join(root, 'INDEX.md'))) spawnSync(process.execPath, [[path.join(root, binRel(root), 'keel.mjs'), path.join(ENGINE_ROOT, 'scripts/keel.mjs')].find((f) => existsSync(f)), 'index', '--root', root], { cwd: root, encoding: 'utf8' });
  const files = dirty(root).filter((f) => STATE_FILE.test(f));
  if (files.length && base) {
    const lines = [];
    let rc;
    try {
      rc = await checkpoint(root, { project: root, cwd: root, files, internal: true, noHandoff: true, trivial: 'oturum kapanışı', message: `docs: close session${st.id ? ` ${st.id}` : ''}`, noDocs: '' }, (x) => lines.push(x));
    } catch (e) { rc = 1; lines.push(e.message); }
    if (rc !== 0) return stop('durum-commit', 'durum commit\'i atılamadı', lines.filter(Boolean).slice(-6));
  }
  done('durum-commit', files.length ? `${files.length} dosya` : 'değişiklik yok');

  // 8) Gönder: yalnız iş dalı, yalnız yerel depo (ya da açıkça istenen); ayrışma varsa durur, force yok.
  const branch = base ? currentBranch(root) : '';
  const { pick, skip: rest, unknown } = pushTargets(root, o);
  if (unknown.length) return stop('gonder', `uzak depo yok: ${unknown.join(', ')}`, 'git remote -v');
  if (o.pushYok) done('gonder', `gönderilmedi: ${o.pushYok}`);
  else if (!branch || !pick.length) done('gonder', branch ? 'yerel uzak depo tanımlı değil' : 'dal yok');
  else {
    for (const r of pick) {
      const f = git(root, 'fetch', '--quiet', r.name);
      if (!f.ok) return stop('gonder', `${r.name} okunamadı: ${f.err.split('\n')[0]}`, 'depo kapalıysa: close --no-push "<neden>"');
      const ref = `refs/remotes/${r.name}/${branch}`;
      if (git(root, 'rev-parse', '--verify', '--quiet', ref).ok) {
        const behind = Number(git(root, 'rev-list', '--count', `HEAD..${ref}`).out);
        if (behind) return stop('gonder', `${r.name}/${branch} dalında bizde olmayan ${behind} commit var`, `git merge ${r.name}/${branch}, sonra yeniden`);
      }
      const p = git(root, 'push', r.name, `HEAD:refs/heads/${branch}`);
      if (!p.ok) return stop('gonder', `${r.name}: ${p.err.split('\n').filter((l) => l.includes('[BLOCKED]')).slice(0, 3).join('; ') || p.err.split('\n').at(-1)}`, 'close --no-push "<neden>" ile gönderilmeden kapanabilir');
    }
    done('gonder', `${branch} → ${pick.map((r) => r.name).join(', ')}`);
  }
  if (rest.length && !o.pushYok) log(`  not: gönderilmedi (kullanıcı isterse --push ${rest.map((r) => r.name).join(',')}): ${rest.map((r) => r.name).join(', ')}`);
  rmSync(file(root), { force: true });
  writeStamp(root, { kapandi: new Date().toISOString(), basla: null, yarim: null });
  log(`KAPAT: TAMAM — ${git(root, 'rev-parse', '--short', 'HEAD').out || 'git yok'}. Sürüm dalına birleştirme ve etiket bu zincirde yok.`);
  return 0;
}

export async function runKapatCli({ root, ...o }) {
  try { return await closeSession(root, o); } catch (e) { console.error(`close: ${e.message}`); return e.exitCode ?? 1; }
}
