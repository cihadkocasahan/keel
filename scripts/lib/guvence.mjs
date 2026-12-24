// guvence.mjs — gönderim ve inceleme güvencesi (ADR 0046)
//   riskOf      değişikliğin riski: belge düşük, kod normal, kapı/yetki/veri/altyapı yüksek
//   testLoss    zayıflatılan test: silinen test dosyası, azalan test sayısı, atlanan (skip) test
//   trivialProblem  küçük iş istisnası büyük kod değişikliğinde geçmez (ADR 0052)
//   pushProblems    push kapısı: uzaktaki commit'i ezen gönderim, gönderilecek commit'te anahtar (ADR 0052)
//   linux       node <bin>/kit.mjs linux [--imaj <ad>] -- <test komutu>   testleri yerel Linux konteynerinde koşar
// linux komutu commit edilmiş hâli konteynerin içine kopyalar; proje klasörü salt okunur bağlanır, imaj indirilmez.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { readStrategy, STRATEGIES } from './branch.mjs';
import { isCodePath } from './doc-check.mjs';
import { commitSecrets } from './gizli.mjs';
import { lockStatus, readLock } from './lock.mjs';

const git = (root, ...a) => spawnSync('git', ['-C', root, '-c', 'core.quotePath=false', ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

const HIGH = [
  [/(^|\/)(\.githooks|\.github\/workflows|\.gitea\/workflows|migrations?|infra|terraform|k8s)\//i, 'kapı, göç ya da altyapı'],
  [/(^|\/)(Dockerfile|docker-compose[^/]*\.ya?ml)$/i, 'altyapı'],
  [/(auth(?!ors?\b)|login|session|token|secret|crypto|permission|payment|billing|odeme|yetki|committer|checkpoint|upgrade)[^/]*\.[a-z]+$/i, 'yetki, para ya da kapı'],
  [/\.sql$/i, 'veri'],
];
const TEST = /(^|\/)(tests?|__tests__|spec)\/|[._-](test|spec)\.[a-z]+$|(^|\/)test_[^/]+\.py$|_test\.(go|py|dart|rs)$/i;

// Kitin yazdığı ve projede değişmemiş dosyalar kitte incelenmiştir; ürünün riski sayılmaz.
export function ownFiles(root, files) {
  let lock = null;
  try { lock = readLock(root); } catch { /* bozuk kilit: hepsi projenin */ }
  if (!lock?.files) return files;
  const clean = new Set(lockStatus(root, lock).filter((e) => e.owner !== 'seed' && e.state === 'clean').map((e) => e.path));
  return files.filter((f) => !clean.has(f.replace(/\\/g, '/')));
}

export function riskOf(files) {
  const code = files.map((f) => f.replace(/\\/g, '/')).filter((f) => (isCodePath(f) || HIGH.some(([re]) => re.test(f))) && !TEST.test(f));
  const why = new Map();
  for (const f of code) for (const [re, ad] of HIGH) if (re.test(f) && !/\.md$/i.test(f)) { why.set(ad, [...(why.get(ad) ?? []), f]); break; }
  if (why.size) return { duzey: 'yüksek', neden: [...why].map(([ad, l]) => `${ad}: ${l.slice(0, 3).join(', ')}${l.length > 3 ? ` … (${l.length})` : ''}`).join('; ') };
  return { duzey: code.length ? 'normal' : 'düşük', neden: '' };
}

// Küçük iş istisnasının sınırı. Ölçü: kullanıldığı 31 commit'in hepsi 100 kod satırının altındaydı.
export const TRIVIAL_MAX = 100;
// files: izlenmeyenler de sayılır (checkpoint). files yoksa sahnedeki değişiklik ölçülür (commit-msg).
export function trivialProblem(root, { files = null, base = 'HEAD' } = {}) {
  const r = git(root, 'diff', ...PLAIN, '--no-renames', '--numstat', '--relative', ...(files ? [] : ['--cached']), base, '--', ...(files ?? []));
  if (r.status !== 0) return '';
  const rows = r.stdout.split('\n').filter(Boolean).map((l) => { const [a, d, ...f] = l.split('\t'); return [f.join('\t'), (Number(a) || 0) + (Number(d) || 0)]; });
  if (files?.length) for (const f of git(root, 'ls-files', '-o', '--exclude-standard', '--', ...files).stdout.split('\n').filter((x) => x && isCodePath(x) && existsSync(path.join(root, x)))) {
    rows.push([f, readFileSync(path.join(root, f), 'utf8').replace(/\n$/, '').split('\n').length]);
  }
  const code = rows.filter(([f]) => isCodePath(f) && !TEST.test(f));
  const own = new Set(ownFiles(root, code.map(([f]) => f)));
  const n = code.reduce((t, [f, x]) => t + (own.has(f) ? x : 0), 0);
  return n > TRIVIAL_MAX ? `küçük iş: Trivial istisnası ${n} kod satırında geçmez (en çok ${TRIVIAL_MAX}; test ve belge sayılmaz) — talimata ve işe bağla (talimat add, queue add, queue start) ya da commit'i böl` : '';
}

const ZERO = /^0+$/;
// refs: git'in pre-push hook'una verdiği satırlar "<yerel ref> <yerel sha> <uzak ref> <uzak sha>".
// Ayrışma yalnız ortak dallarda durur; kişisel dalda rebase sonrası force olağandır.
export function pushProblems(root, remote, refs, { enforce = true } = {}) {
  const st = readStrategy(root);
  const shared = new Set(['main', ...(STRATEGIES[st.name]?.branches ?? ['master', 'develop'])]);
  const has = (sha) => git(root, 'cat-file', '-e', `${sha}^{commit}`).status === 0;
  const out = [], tips = [], known = [];
  for (const l of String(refs).split('\n').map((x) => x.trim()).filter(Boolean)) {
    const [, local, ref = '', there = ''] = l.split(/\s+/);
    const branch = ref.replace(/^refs\/heads\//, '');
    const guarded = enforce && ref.startsWith('refs/heads/') && shared.has(branch);
    if (ZERO.test(local)) { if (guarded) out.push(`push: ${remote} üzerindeki ${branch} dalı silinemez; ortak daldır`); continue; }
    tips.push(local);
    if (ZERO.test(there)) continue;
    if (has(there)) known.push(there);
    if (!guarded) continue;
    if (!has(there)) out.push(`push: ${remote}/${branch} dalında henüz indirilmemiş commit var — git fetch ${remote}, sonra birleştir`);
    else {
      const n = Number(git(root, 'rev-list', '--count', `${local}..${there}`).stdout);
      if (n) out.push(`push: ${remote}/${branch} dalında bizde olmayan ${n} commit var — git merge ${remote}/${branch}, sonra yeniden (force yok, R11)`);
    }
  }
  if (!tips.length) return out;
  // Bu depoda henüz olmayan commit'ler: başka uzak depoya gitmiş olması sayılmaz (yerelden herkese açık depoya geçiş).
  const list = git(root, 'rev-list', '--reverse', ...tips, '--not', `--remotes=${remote}`, ...known);
  if (list.status !== 0) return [...out, `sır: gönderilecek commit'ler okunamadı: ${list.stderr.trim().split('\n')[0]}`];
  try {
    const hits = commitSecrets(root, list.stdout.split('\n').filter(Boolean));
    out.push(...hits.slice(0, 10).map((x) => `sır: ${x}`));
    if (hits.length > 10) out.push(`sır: … toplam ${hits.length} bulgu`);
  } catch (e) { out.push(`sır: ${e.message}`); }
  return out;
}

const DECL = /^\s*(?:(?:test|it)(?:\.\w+)?\s*\(|(?:async\s+)?def\s+test_\w+|#\[(?:tokio::)?test\]|func\s+Test\w+|@Test\b|testWidgets\s*\()/;
const SKIP = /\b(?:test|it|describe)\.(?:skip|todo)\s*\(|\bx(?:it|describe)\s*\(|@pytest\.mark\.(?:skip|xfail)|@unittest\.skip|#\[ignore|\bt\.Skip\(|@(?:Disabled|Ignore)\b/;

// Kullanıcının git renk ve ön ek ayarı çıktıyı değiştirmesin.
const PLAIN = ['--no-ext-diff', '--no-color', '--src-prefix=a/', '--dst-prefix=b/'];

// Son commit'e göre: { silinen: [dosya], azalan: n, atlanan: n }. Taşınan test (toplam aynı) azalma sayılmaz.
export function testLoss(root, files) {
  const list = files.filter((f) => TEST.test(f.replace(/\\/g, '/')));
  if (!list.length) return null;
  const r = git(root, 'diff', ...PLAIN, '-U0', '--relative', 'HEAD', '--', ...list);
  if (r.status !== 0) return null;
  let add = 0, del = 0, skip = 0, prev = '', gone = null;
  const silinen = [];
  for (const l of r.stdout.split('\n')) {
    if (l.startsWith('--- a/')) { prev = l.slice(6).trim(); gone = null; }
    else if (l.startsWith('+++ /dev/null')) silinen.push(gone = { f: prev, n: 0 });
    else if (l.startsWith('+++')) continue;
    else if (l[0] === '+') { if (DECL.test(l.slice(1))) add++; if (SKIP.test(l)) skip++; }
    else if (l[0] === '-') { if (DECL.test(l.slice(1))) { del++; if (gone) gone.n++; } if (SKIP.test(l)) skip--; }
  }
  // Yeni (izlenmeyen) test dosyası diff'te görünmez: testleri taşınmış olabilir, eklenen sayılır.
  for (const f of git(root, 'ls-files', '-o', '--exclude-standard', '--', ...list).stdout.split('\n').filter(Boolean)) {
    const t = git(root, 'diff', ...PLAIN, '--no-index', '-U0', '--', '/dev/null', f).stdout ?? '';
    add += t.split('\n').filter((l) => l[0] === '+' && DECL.test(l.slice(1))).length;
  }
  const azalan = Math.max(0, del - add);
  // Testleri sayılamayan dosya silindiyse (tanınmayan dil) adıyla bildirilir; aynı adla taşındıysa bildirilmez.
  const moved = (f) => list.some((x) => x.replace(/\\/g, '/') !== f && path.basename(x) === path.basename(f));
  const lost = silinen.filter((x) => (x.n ? azalan > 0 : !moved(x.f))).map((x) => x.f);
  return lost.length || azalan || skip > 0 ? { silinen: lost, azalan, atlanan: Math.max(0, skip) } : null;
}
export const describeLoss = (x) => [x.azalan ? `${x.azalan} test azaldı` : '', x.silinen.length ? `silinen dosya: ${x.silinen.join(', ')}` : '', x.atlanan ? `${x.atlanan} test atlanıyor` : ''].filter(Boolean).join('; ');

const IMAGES = ['ghcr.io/catthehacker/ubuntu:act-22.04', 'node:22', 'node:24', 'node:lts'];
export function runLinux({ root, raw = [], imaj = '', log = console.log, err = console.error, run = spawnSync, stamp = () => {} }) {
  const i = raw.indexOf('--');
  const args = i >= 0 ? raw.slice(i + 1) : [];
  // Tek parça komut olduğu gibi, çok parça POSIX tırnağıyla geçer; tırnak kaybolursa test koşmadan yeşil dönebilir.
  const cmd = args.length === 1 ? args[0] : args.map((a) => (/^[\w@%+=:,./-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`)).join(' ');
  if (!cmd) { err('linux: test komutunu -- sonrasına yaz: kit.mjs linux -- "npm test"'); return 2; }
  const has = (x) => run('docker', ['image', 'inspect', x], { encoding: 'utf8', stdio: 'ignore' }).status === 0;
  if (run('docker', ['version', '--format', '{{.Server.Version}}'], { encoding: 'utf8', stdio: 'ignore' }).status !== 0) {
    err('linux: Docker çalışmıyor ya da kurulu değil; Keel kurmaz. CI\'ın Linux koşusuna bak, sürüm kanıtına "linux: CI" yaz.');
    return 3;
  }
  const image = imaj || IMAGES.find(has);
  if (!image || !has(image)) { err(`linux: yerelde uygun imaj yok${image ? `: ${image}` : ''}; kendiliğinden indirilmez. Kullanıcıya sor: docker pull node:22`); return 3; }
  const sha = git(root, 'rev-parse', 'HEAD').stdout.trim();
  const top = git(root, 'rev-parse', '--show-toplevel').stdout.trim();
  const rel = path.relative(top, path.resolve(root)).split(path.sep).join('/');
  if (git(root, 'status', '--porcelain').stdout.trim()) log('linux: commit edilmemiş değişiklik koşuya girmez');
  log(`linux: ${image} · ${sha.slice(0, 7)} · ${cmd}`);
  // Komut ortam değişkeniyle geçer: iki kabuk arasında tırnak bozulmaz.
  // Ortak .git bağlanır: worktree'nin kendi .git dosyası konteynerin dışını gösterir. 97: hazırlık başarısız, test koşmadı.
  const gitDir = path.resolve(root, git(root, 'rev-parse', '--git-common-dir').stdout.trim());
  const script = '{ git config --global --add safe.directory "*" && git clone -q /src /tmp/p && git -C /tmp/p checkout -q "$KEEL_SHA" && cd "/tmp/p/$KEEL_ALT"; } || exit 97; sh -c "$KEEL_KOMUT"';
  const r = run('docker', ['run', '--rm', '-e', `KEEL_ALT=${rel}`, '-e', `KEEL_SHA=${sha}`, '-e', `KEEL_KOMUT=${cmd}`, '-v', `${gitDir}:/src:ro`, image, 'sh', '-c', script], { stdio: ['ignore', 'inherit', 'inherit'] });
  const cikis = r.status ?? 1;
  if (cikis === 97 || cikis === 125) { err('linux: konteyner hazırlanamadı, test koşmadı (kanıt yazılmadı)'); return 3; }
  stamp({ linux: { komut: cmd, cikis, sha, bitis: new Date().toISOString() } });
  log(`linux: ${cikis === 0 ? 'YEŞİL' : `KIRMIZI (${cikis})`}`);
  return cikis;
}
export async function runLinuxCli(o) {
  const { writeStamp } = await import('./adim.mjs');
  return runLinux({ ...o, stamp: (x) => writeStamp(o.root, x) });
}

// Sürüm şartları: yüksek riskli değişiklik bağımsız inceleme, kitin kendisi Linux koşusu ister.
export function assuranceProblems(root, { since, kanit = '', kit = false, linux } = {}) {
  const out = [];
  // İlk sürümde etiket yoktur: bütün dosyalar yenidir.
  const d = since ? git(root, 'diff', '--name-only', '--relative', `${since}..HEAD`, '--', '.') : null;
  const files = (d?.status === 0 ? d : git(root, 'ls-files', '--', '.')).stdout.split('\n').filter(Boolean);
  const risk = riskOf(ownFiles(root, files));
  if (risk.duzey === 'yüksek' && !/inceleme\s*:\s*\S/i.test(kanit)) out.push(`inceleme: yüksek riskli değişiklik (${risk.neden}) — yazan dışında biri incelesin; --kanit "…; inceleme: <kim, ne buldu>"`);
  if (kit && !/linux\s*:\s*\S/i.test(kanit)) {
    // Hook, yük listesi ve şablon da davranıştır: yalnız belge ve üretilen harita koşuyu bayatlatmaz.
    const x = linux?.cikis === 0 && linux.sha ? git(root, 'diff', '--name-only', linux.sha, 'HEAD', '--', '.') : null;
    const ok = x?.status === 0 && !x.stdout.split('\n').some((f) => f && !/\.md$|^\.agents\/graph\.json$/.test(f));
    if (!ok) out.push(`linux: ${linux ? (linux.cikis ? 'son koşu kırmızı' : 'son koşudan sonra kod değişti') : 'yerel Linux koşusu yok'} — kit.mjs linux -- <test>; Docker yoksa --kanit "…; linux: CI <koşu>"`);
  }
  return out;
}
