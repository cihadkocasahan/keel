// surum.mjs — sürüm kuralı (ADR 0041): ne zaman çıkar, numara neye göre artar, kim karar verir.
//   numara : yalnız düzeltme → yama · özellik → ara · bozan değişiklik → 0.x'te ara, 1.0 sonrasında ana
//            yalnız belge, not, test ya da oturum kaydı → sürüm yok
//   karar  : ajan hazırlar ve önerir, kullanıcı onaylar; onay karar günlüğünde `surum/vX.Y.Z` kapsamıyla durur
//   şart   : onay, doğru numara, dolu CHANGELOG, yeşil test kanıtı, eksiksiz adımlar, CI ve yükseltme beyanı
//
//   node <bin>/keel.mjs release [--tag vX.Y.Z] [--evidence "<CI koşusu; yükseltme denemesi>"] [--json]
//
// Salt okunur; birleştirme ve etiketi `sprint close` yapar ve aynı şartları kapı olarak uygular.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { closeProblems, readStamp } from './step.mjs';
import { staleSummary } from './chat.mjs';
import { assuranceProblems } from './safety.mjs';
import { readStrategy, STRATEGIES } from './branch.mjs';
import { indexIsCurrent } from './index.mjs';
import { isAgentIdentity } from './committer.mjs';
import { loadEntries } from './decision.mjs';
import { binRel, isKeelRoot } from './util.mjs';
import { coordRoot } from './worktree.mjs';

const git = (root, ...a) => { const r = spawnSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); return r.status === 0 ? r.stdout.trim() : null; };
const SEMVER = /^v?(\d+)\.(\d+)\.(\d+)$/;
export const parseVersion = (t) => { const m = SEMVER.exec(String(t ?? '').trim()); return m ? m.slice(1).map(Number) : null; };
export const compareVersions = (a, b) => { const x = parseVersion(a), y = parseVersion(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };

const allTags = (root) => (git(root, 'for-each-ref', '--format=%(refname:short) %(creatordate:iso-strict)', 'refs/tags') ?? '')
  .split('\n').map((l) => l.trim().split(' ')).map(([tag, date]) => ({ tag, date }));
const versionTags = (root) => allTags(root).filter((t) => parseVersion(t.tag))
  .sort((a, b) => compareVersions(a.tag, b.tag));

// Commit mesajının sürüme etkisi: 'bozan' · 'feat' · 'fix' · 'kod' · '' (belge, bakım, test, birleştirme)
export function changeKind(message) {
  const m = /^([a-z]+)(\([^)]*\))?(!)?:/.exec(message);
  if (m?.[3] || /^BREAKING[ -]CHANGE: /m.test(message)) return 'bozan';
  return { feat: 'feat', fix: 'fix', perf: 'kod', refactor: 'kod' }[m?.[1]] ?? '';
}

export function nextVersion(last, n) {
  if (!n.bozan && !n.feat && !n.fix && !n.kod) return '';
  const v = parseVersion(last);
  if (!v) return 'v0.1.0';
  const [a, b, c] = v;
  if (n.bozan && a >= 1) return `v${a + 1}.0.0`;
  return n.bozan || n.feat ? `v${a}.${b + 1}.0` : `v${a}.${b}.${c + 1}`;
}

const count = (list) => list.reduce((n, k) => ({ ...n, [k]: n[k] + 1 }), { bozan: 0, feat: 0, fix: 0, kod: 0 });

// Son sürüm etiketinden beri giren işler; `bekleyen` bunların sürüm dalına gitmemiş olanlarıdır.
export function unreleased(root) {
  if (git(root, 'rev-parse', '--verify', '--quiet', 'HEAD') === null) return null;
  const tag = versionTags(root).at(-1)?.tag ?? '';
  const s = STRATEGIES[readStrategy(root).name];
  const release = s && s.release !== s.work ? [s.release, `origin/${s.release}`].filter((b) => git(root, 'rev-parse', '--verify', '--quiet', b) !== null) : [];
  const not = (refs) => (refs.length ? ['--not', ...refs] : []);
  // Etiket yoksa taban sürüm dalıdır; o da yoksa bütün geçmiş.
  const raw = git(root, 'log', '--no-merges', '--format=%H%x1f%B%x1e', 'HEAD', ...not(tag ? [`refs/tags/${tag}`] : release), '--', '.') ?? '';
  const all = raw.split('\x1e').map((x) => x.trim()).filter(Boolean).map((x) => { const [sha, msg = ''] = x.split('\x1f'); return { sha, kind: changeKind(msg) }; }).filter((x) => x.kind);
  const waiting = new Set((git(root, 'rev-list', 'HEAD', ...not([...(tag ? [`refs/tags/${tag}`] : []), ...release])) ?? '').split('\n'));
  const toplam = count(all.map((x) => x.kind));
  return { tag, release: s?.release ?? '', toplam, bekleyen: count(all.filter((x) => waiting.has(x.sha)).map((x) => x.kind)), oneri: nextVersion(tag, toplam) };
}

export const describeCounts = (n) => [`${n.feat} özellik`, `${n.fix} düzeltme`, ...(n.kod ? [`${n.kod} diğer kod işi`] : []), ...(n.bozan ? [`${n.bozan} bozan değişiklik`] : [])].join(', ');

export function formatUnreleased(u, bin = 'scripts') {
  if (!u) return '';
  // Sürüm dalına elle birleştirilmiş ama etiketlenmemiş iş de görünür kalır.
  if (!Object.values(u.bekleyen).some(Boolean)) return u.oneri ? `Etiketsiz: ${describeCounts(u.toplam)} ${u.release} dalında ama sürüm etiketi yok → öneri ${u.oneri}; kararı kullanıcı verir (node ${bin}/keel.mjs release)` : '';
  return `Yayımlanmamış: ${describeCounts(u.bekleyen)} (${u.tag ? `${u.tag} sonrası` : 'sürüm etiketi yok'}) → öneri ${u.oneri}; kararı kullanıcı verir (node ${bin}/keel.mjs release)`;
}

// Kullanıcı onayı her sürüm için ayrıdır; geri alınmış ya da ajan adıyla yazılmış onay sayılmaz.
export const releaseApproval = (root, tag) => [...new Set([root, coordRoot(root)])].flatMap((r) => loadEntries(r)).find((e) => e.kind === 'onay' && !e.reversed && e.kapsam.includes(`surum/${tag}`) && e.by && !/^(ajan|agent)$/i.test(e.by) && !isAgentIdentity(e.by, '')) ?? null;
const approvalHint = (root, tag) => `kullanıcıya sor; onaylarsa node ${binRel(root)}/keel.mjs decision add --class kullanici --what "${tag} sürümü" --scope surum/${tag} --approved-by "<ad>"`;

// Kapı açıldıktan sonra atılmış onaysız sürüm etiketleri (elle git tag ve ön sürümler dahil).
// Etiketler bütün deponundur: alt klasördeki proje kardeşinin etiketinden sorumlu tutulmaz.
export function unapprovedTags(root, since) {
  const from = Date.parse(since ?? '');
  return Number.isNaN(from) || git(root, 'rev-parse', '--show-prefix') ? [] : allTags(root).filter((t) => /^v?\d+\.\d+\.\d+(-|$)/.test(t.tag) && Date.parse(t.date) > from && !releaseApproval(root, t.tag)).map((t) => t.tag);
}

function changelogReady(root, tag) {
  const f = path.join(root, 'CHANGELOG.md');
  if (!existsSync(f)) return false;
  const text = readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
  if (text.includes(`\n## [${tag.replace(/^v/, '')}]`)) return true;
  const body = /^##\s*\[Unreleased\][^\n]*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/im.exec(text)?.[1] ?? '';
  return /^\s*[-*]\s+\S/m.test(body);
}

// Keel'in sürümü dört dosyada durur; biri geride kalırsa `verify --strict` (R15/R39) CI'da etiketten sonra kırılır.
const VERSION_FILES = [['.agents/VERSION', (x) => x.trim()], ['package.json', (x) => JSON.parse(x).version], ['agent.config.json', (x) => JSON.parse(x).keelVersion], ['plugin.json', (x) => JSON.parse(x).version]];
export function versionFileProblems(root, tag) {
  return VERSION_FILES.flatMap(([file, read]) => {
    let v = '';
    try { v = read(readFileSync(path.join(root, file), 'utf8')) ?? ''; } catch { /* eksik ya da bozuk dosya da uyumsuzdur */ }
    return v === tag.replace(/^v/, '') ? [] : [`numara: ${file} ${v || 'okunamadı'}, sürüm ${tag}`];
  });
}

// Sürümün şartları; boş liste = çıkabilir.
export function releaseProblems(root, { tag = '', kanit = '' } = {}) {
  const u = unreleased(root);
  // Etiketsiz projede ilk sürüm: iş daha önce birleşmiş olabilir, açıkça verilen numara kabul edilir.
  if (!u || (!u.oneri && !(parseVersion(tag) && !u.tag))) return ['sürüm: son etiketten beri düzeltme ya da özellik yok; belge ve kayıt değişikliği sürüm çıkarmaz (sprint close --no-release)'];
  const t = tag || u.oneri;
  if (!parseVersion(t)) return [`numara: ${t} sürüm numarası değil — öneri ${u.oneri}`];
  const out = [];
  if (u.oneri && compareVersions(t, u.oneri) < 0) out.push(`numara: ${t} küçük; ${describeCounts(u.toplam)} için en az ${u.oneri}`);
  if (!releaseApproval(root, t)) out.push(`onay: ${t} için kullanıcı onayı yok${u.toplam.bozan ? ' (bozan değişiklik var, kullanıcıya açıkça söyle)' : ''} — ${approvalHint(root, t)}`);
  if (!changelogReady(root, t)) out.push('belge: CHANGELOG [Unreleased] boş');
  const k = readStamp(root).kanit;
  if (!k || k.cikis !== 0) out.push(`test: ${k ? `son koşu kırmızı (${k.komut})` : 'koşulmuş test kanıtı yok'} — node ${binRel(root)}/keel.mjs step run -- <test>`);
  if (!/\bCI\b/i.test(kanit) || !/yükselt|yukselt|upgrade/i.test(kanit)) out.push('kanıt: CI sonucu ve yükseltme denemesi yazılmamış — --evidence "CI: <koşu ya da yok>; yükseltme: <deneme ya da gerekmez, neden>"');
  if (isKeelRoot(root)) {
    out.push(...versionFileProblems(root, t));
    if (!indexIsCurrent(root)) out.push('dizin: INDEX.md bayat — node scripts/keel.mjs index');
  }
  out.push(...closeProblems(root, { ignore: ['acilis', 'onceki', 'kapat', 'surum'] }));
  out.push(...staleSummary(root));
  out.push(...assuranceProblems(root, { since: u.tag, kanit, keel: isKeelRoot(root), linux: readStamp(root).linux }));
  return out;
}

export function runSurumCli({ root, tag = '', kanit = '', json = false, log = console.log } = {}) {
  const u = unreleased(root);
  if (!u) { log('release: commit\'i olan bir git deposu değil'); return 2; }
  const problems = releaseProblems(root, { tag, kanit });
  if (json) { log(JSON.stringify({ ...u, eksik: problems }, null, 2)); return 0; }
  log(`son sürüm etiketi: ${u.tag || 'yok'}`);
  log(`o günden beri: ${describeCounts(u.toplam)}; ${u.release} dalına gitmemiş: ${describeCounts(u.bekleyen)}`);
  log(`öneri: ${u.oneri || 'sürüm gerekmez'}`);
  if (u.oneri) {
    log(problems.length ? 'eksik şartlar:' : 'şartlar tamam');
    for (const p of problems) log(`  - ${p}`);
    log('Kararı kullanıcı verir. Çıkarma: sprint close <NNN> --tag <numara> --evidence "…" (önce --dry-run).');
  }
  return 0;
}
