// guvence.mjs — gönderim ve inceleme güvencesi (ADR 0046)
//   riskOf      değişikliğin riski: belge düşük, kod normal, kapı/yetki/veri/altyapı yüksek
//   testLoss    zayıflatılan test: silinen test dosyası, azalan test sayısı, atlanan (skip) test
//   trivialProblem  küçük iş istisnası büyük kod değişikliğinde geçmez (ADR 0052)
//   pushProblems    push kapısı: uzaktaki commit'i ezen gönderim, gönderilecek commit'te anahtar (ADR 0052)
//   linux       node <bin>/keel.mjs linux [--image <ad>] -- <test komutu>   testleri yerel Linux konteynerinde koşar
// linux komutu commit edilmiş hâli konteynerin içine kopyalar; depo tek dosyalık git paketiyle salt okunur bağlanır, imaj indirilmez.
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { lstatSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readStrategy, STRATEGIES } from './branch.mjs';
import { CODE_EXT, isCodePath } from './doc-check.mjs';
import { commitSecrets } from './secrets.mjs';
import { lockStatus, readLock } from './lock.mjs';

const git = (root, ...a) => spawnSync('git', ['-C', root, '-c', 'core.quotePath=false', ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

const HIGH = [
  [/(^|\/)(\.githooks|\.github\/workflows|\.gitea\/workflows|migrations?|infra|terraform|k8s)\//i, 'kapı, göç ya da altyapı'],
  [/(^|\/)(Dockerfile|docker-compose[^/]*\.ya?ml)$/i, 'altyapı'],
  [/(auth(?!ors?\b)|login|session|token|secret|crypto|permission|payment|billing|odeme|yetki|committer|checkpoint|upgrade)[^/]*\.[a-z]+$/i, 'yetki, para ya da kapı'],
  [/\.sql$/i, 'veri'],
];
const TEST = /(^|\/)(tests?|__tests__|spec)\/|[._-](test|spec)\.[a-z]+$|(^|\/)test_[^/]+\.py$|_test\.(go|py|dart|rs)$/i;

// Keel’in yazdığı ve projede değişmemiş dosyalar Keel’de incelenmiştir; ürünün riski sayılmaz.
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
// Talimatsız geçen keel bakım commit'leri (sdlc.mjs AUTOMATIC) konuya bakılarak tanınır: aynı sınır onlarda da ölçülür.
export const needsSizeCheck = (text) => /^Trivial: \S/m.test(text) || (/^(chore\(keel\)|chore\(release\)|chore: align project with agent keel)/.test(text) && !/^(Talimat|Milestone): \S/m.test(text));
// files: checkpoint'in seçtiği dosyalar, geçici git dizininde ölçülür; yoksa sahne ölçülür (commit-msg).
// upkeep: keel bakımı; yalnız eklenen satır sayılır, Keel’den kalkan dosya yükseltmeyi durdurmaz.
export function trivialProblem(root, { files = null, base = 'HEAD', upkeep = false, type = '' } = {}) {
  if (git(root, 'rev-parse', '--verify', '--quiet', base).status !== 0) return ''; // ilk commit
  const index = files ? path.join(os.tmpdir(), `keel-olcum-${randomUUID()}`) : '';
  const env = index ? { ...process.env, GIT_INDEX_FILE: index } : process.env;
  const at = (...a) => {
    const r = spawnSync('git', ['-C', root, '--literal-pathspecs', '-c', 'core.quotePath=false', ...a], { encoding: 'utf8', maxBuffer: 1024 ** 3, env });
    if (r.status !== 0) throw new Error(String(r.stderr || r.error?.message).trim().split('\n')[0]);
    return r.stdout;
  };
  const DIFF = ['diff', '--cached', ...PLAIN, '--no-textconv', '--text', '--relative'];
  const isCode = (f) => isCodePath(f) && !TEST.test(f);
  const size = (a, d) => Number(a) + (upkeep ? 0 : Number(d));
  let n = 0;
  try {
    if (index) {
      at('read-tree', base);
      const there = knownPaths(root, files, (a) => at(...a));
      if (there.length) at('add', '-A', '-f', '--', ...there);
    }
    const rows = [], patch = [], f = at(...DIFF, '-M', '--numstat', '-z', base).split('\0');
    for (let i = 0; f[i]; i++) {
      const [a, d, same] = f[i].split('\t');
      const [from, to] = same ? [same, same] : [f[i + 1], f[i + 2]]; // ad değişikliğinde yol ayrı alanlardadır: eski, yeni
      if (!same) i += 2;
      if (!isCode(to)) continue;
      if (!isCode(from)) patch.push(to); // test ya da belgeyken sayılmamıştı: bütünü yeni koddur
      else if (a !== '-') rows.push([to, size(a, d)]);
      else if (CODE_EXT.test(to)) patch.push(to); // git'in ikili saydığı kod (UTF-16, -diff özniteliği); resim değil
    }
    const own = new Set(ownFiles(root, [...rows.map(([x]) => x), ...patch]));
    n = rows.reduce((t, [x, c]) => t + (own.has(x) ? c : 0), 0);
    const rest = patch.filter((x) => own.has(x));
    // Sayısı gelmeyenler farkın kendisinden sayılır; komut satırı sınırlı olduğundan parça parça.
    for (let i = 0; i < rest.length && n <= TRIVIAL_MAX; i += 200) {
      let body = false;
      for (const l of at(...DIFF, '--no-renames', '-U0', base, '--', ...rest.slice(i, i + 200)).split('\n')) {
        if (l.startsWith('diff --git ')) body = false;
        else if (l.startsWith('@@')) body = true;
        else if (body && (l[0] === '+' || (l[0] === '-' && !upkeep))) n++;
      }
    }
  } catch (e) { return `küçük iş: değişikliğin boyutu ölçülemedi (${e.message})`; }
  finally { if (index) rmSync(index, { force: true }); }
  if (n && !upkeep && type === 'feat') return `küçük iş: Trivial istisnası yeni özellikte geçmez (${n} kod satırı) — talimata ve işe bağla (instruction add, queue add, queue start)`;
  return n > TRIVIAL_MAX ? `küçük iş: ${upkeep ? 'keel bakımı' : 'Trivial istisnası'} ${n} kod satırında geçmez (en çok ${TRIVIAL_MAX}; test ve belge sayılmaz) — talimata ve işe bağla (instruction add, queue add, queue start) ya da commit'i böl` : '';
}

// Diskte ya da dizinde olan yollar: sahnelenip sonra silinmiş dosya `git add`i bütünüyle düşürür.
export function knownPaths(root, files, read) {
  const known = new Set(read(['ls-files', '-z', '--', ...files]).split('\0'));
  return files.filter((f) => known.has(f.replace(/\\/g, '/')) || lstatSync(path.join(root, f), { throwIfNoEntry: false }));
}

const ZERO = /^0+$/;
// refs: git'in pre-push hook'una verdiği satırlar "<yerel ref> <yerel sha> <uzak ref> <uzak sha>".
// Ayrışma yalnız ortak dallarda durur; kişisel dalda rebase sonrası force olağandır.
export function pushProblems(root, remote, refs, { enforce = true, url = '' } = {}) {
  const st = readStrategy(root);
  const shared = new Set(['main', ...(STRATEGIES[st.name]?.branches ?? ['master', 'develop'])]);
  const name = String(remote).replace(/\/\/[^/]*@/, '//'); // adresteki parola yazılmaz
  const env = { ...process.env, GIT_NO_REPLACE_OBJECTS: '1' };
  const feed = (args, input, x = {}) => spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 1024 ** 3, env, input, ...x });
  // Verilenlerden bu depoda bulunan commit'ler (etiket gösterdiği commit'e iner). Liste stdin'den gider: komut satırı sınırlıdır.
  const commits = (shas) => {
    const r = shas.length ? feed(['cat-file', '--batch-check=%(objectname)'], shas.map((s) => `${s}^{commit}\n`).join('')) : { stdout: '' };
    return new Map(shas.map((s, i) => [s, String(r.stdout ?? '').split('\n')[i] ?? '']).filter(([, v]) => /^[0-9a-f]{40,}$/.test(v)));
  };
  // Yerel ref boşluk içerebilir ("HEAD@{1 day ago}"): alanlar sondan okunur.
  const rows = String(refs).split('\n').map((x) => x.trim()).filter(Boolean).map((l) => l.split(/\s+/).slice(-3));
  const have = commits([...new Set(rows.flatMap(([a, , b]) => [a, b]))].filter((x) => x && !ZERO.test(x)));
  const out = [], tips = [], known = new Set();
  let fresh = false;
  for (const [local, ref = '', there = ''] of rows) {
    const branch = ref.replace(/^refs\/heads\//, '');
    const guarded = enforce && ref.startsWith('refs/heads/') && shared.has(branch);
    if (ZERO.test(local)) { if (guarded) out.push(`push: ${name} üzerindeki ${branch} dalı silinemez; ortak daldır`); continue; }
    if (have.has(local)) tips.push(have.get(local));
    else out.push(`sır: ${ref} bir commit göstermiyor, içeriği taranamaz`);
    if (ZERO.test(there)) { fresh = true; continue; }
    if (have.has(there)) known.add(have.get(there));
    if (!guarded) continue;
    if (!have.has(there)) out.push(`push: ${name}/${branch} dalında henüz indirilmemiş commit var — git fetch ${name}, sonra birleştir`);
    else {
      const n = Number(git(root, 'rev-list', '--count', `${local}..${there}`).stdout);
      if (n) out.push(`push: ${name}/${branch} dalında bizde olmayan ${n} commit var — git merge ${name}/${branch}, sonra yeniden (force yok, R11)`);
    }
  }
  if (!tips.length) return out;
  // Bu depoda henüz olmayan commit'ler taranır. Yerel izleme kaydına (refs/remotes) güvenilmez: adres değişmiş ya da ikinci
  // adres eklenmiş olabilir. Yeni dalda ve bulgu çıkınca deponun kendisine sorulur; cevap yoksa bütün geçmiş taranır.
  const ask = () => {
    const to = url || String(remote);
    // url zaten insteadOf ile çevrilmiş gelir; bir kez daha çevriliyorsa cevap başka depodandır.
    if (url && feed(['ls-remote', '--get-url', to], '').stdout?.trim() !== to) return false;
    const r = feed(['ls-remote', to], '', { timeout: 20000, env: { ...env, GIT_TERMINAL_PROMPT: '0' } });
    const shas = r.status === 0 ? [...new Set(r.stdout.split('\n').map((l) => l.split('\t')[0]).filter(Boolean))] : [];
    const before = known.size;
    for (const v of commits(shas).values()) known.add(v);
    return known.size > before;
  };
  const scan = () => {
    const r = feed(['rev-list', '--reverse', '--stdin'], [...tips, ...[...known].map((x) => `^${x}`)].join('\n') + '\n');
    if (r.status !== 0) throw new Error(`gönderilecek commit'ler okunamadı: ${String(r.stderr || r.error?.message).trim().split('\n')[0]}`);
    return commitSecrets(root, r.stdout.split('\n').filter(Boolean));
  };
  try {
    if (fresh) ask();
    let hits = scan();
    if (hits.length && !fresh && ask()) hits = scan();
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
  if (!cmd) { err('linux: test komutunu -- sonrasına yaz: keel.mjs linux -- "npm test"'); return 2; }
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
  // Depo tek dosyalık paketle geçer: .git bağlanınca Windows ve macOS'ta binlerce küçük dosya konteynere dakikalarca okunur.
  // Koşu dışarıdan öldürülürse konteyner arkada kalır; bir saatte kendisi biter (timeout).
  // Paket worktree'de de çalışır. 97: hazırlık başarısız, test koşmadı.
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-linux-'));
  const bundle = path.join(tmp, 'depo.bundle');
  const script = '{ git config --global --add safe.directory "*" && git clone -q /src.bundle /tmp/p && git -C /tmp/p checkout -q "$KEEL_SHA" && cd "/tmp/p/$KEEL_ALT"; } || exit 97; timeout 3600 sh -c "$KEEL_KOMUT"';
  let r;
  try {
    const b = git(root, 'bundle', 'create', bundle, '--all', 'HEAD');
    if (b.status !== 0) { err(`linux: depo paketlenemedi, test koşmadı: ${b.stderr.trim()}`); return 3; }
    r = run('docker', ['run', '--rm', '-e', `KEEL_ALT=${rel}`, '-e', `KEEL_SHA=${sha}`, '-e', `KEEL_KOMUT=${cmd}`, '-v', `${bundle}:/src.bundle:ro`, image, 'sh', '-c', script], { stdio: ['ignore', 'inherit', 'inherit'] });
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
  const cikis = r.status ?? 1;
  if (cikis === 97 || cikis === 125) { err('linux: konteyner hazırlanamadı, test koşmadı (kanıt yazılmadı)'); return 3; }
  stamp({ linux: { komut: cmd, cikis, sha, bitis: new Date().toISOString() } });
  log(`linux: ${cikis === 0 ? 'YEŞİL' : `KIRMIZI (${cikis})`}`);
  return cikis;
}
export async function runLinuxCli(o) {
  const { writeStamp } = await import('./step.mjs');
  return runLinux({ ...o, stamp: (x) => writeStamp(o.root, x) });
}

// Sürüm şartları: yüksek riskli değişiklik bağımsız inceleme, Keel’in kendisi Linux koşusu ister.
export function assuranceProblems(root, { since, kanit = '', keel = false, linux } = {}) {
  const out = [];
  // İlk sürümde etiket yoktur: bütün dosyalar yenidir.
  const d = since ? git(root, 'diff', '--name-only', '--relative', `${since}..HEAD`, '--', '.') : null;
  const files = (d?.status === 0 ? d : git(root, 'ls-files', '--', '.')).stdout.split('\n').filter(Boolean);
  const risk = riskOf(ownFiles(root, files));
  if (risk.duzey === 'yüksek' && !/inceleme\s*:\s*\S/i.test(kanit)) out.push(`inceleme: yüksek riskli değişiklik (${risk.neden}) — yazan dışında biri incelesin; --evidence "…; inceleme: <kim, ne buldu>"`);
  if (keel && !/linux\s*:\s*\S/i.test(kanit)) {
    // Hook, yük listesi ve şablon da davranıştır: yalnız belge ve üretilen harita koşuyu bayatlatmaz.
    const x = linux?.cikis === 0 && linux.sha ? git(root, 'diff', '--name-only', linux.sha, 'HEAD', '--', '.') : null;
    const ok = x?.status === 0 && !x.stdout.split('\n').some((f) => f && !/\.md$|^\.agents\/graph\.json$/.test(f));
    if (!ok) out.push(`linux: ${linux ? (linux.cikis ? 'son koşu kırmızı' : 'son koşudan sonra kod değişti') : 'yerel Linux koşusu yok'} — keel.mjs linux -- <test>; Docker yoksa --evidence "…; linux: CI <koşu>"`);
  }
  return out;
}
