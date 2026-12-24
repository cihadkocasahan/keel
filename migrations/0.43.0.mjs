// 0.43.0 — ajan çalışma alanı tek ad ve tek düzen: `.zwork/` → `.agentwork/` (scripts/lib/workspace.mjs).
// - Git'e kayıtlı paralel oturum ağaçları (`.zwork/worktrees/*`) `git worktree move` ile taşınır; kayıt bozulmaz.
// - Kalan her şey (memory, workflow-runs, ref, kullanıcı notları) yeni klasöre taşınır. Hedefte aynı adda
//   girdi varsa ezilmez: eski girdi `.agentwork/archive/legacy-zwork/` altına alınır.
// - Boşalan `.zwork/` kaldırılır. Tekrar çalıştırılabilir: `.zwork/` yoksa hiçbir şey yapmaz.
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { AGENTWORK, LEGACY_WORKDIR, ensureWorkspace } from '../scripts/lib/workspace.mjs';
import { toStandardFrontmatter } from '../scripts/lib/skill-frontmatter.mjs';
import { enableSdlc } from '../scripts/lib/sdlc.mjs';

export const description = 'çalışma alanı .zwork/ → .agentwork/; proje skill başlıkları açık standarda (metadata:); bayat hizalama kaydı arşive; SDLC kapıları açılır';

const git = (cwd, args) => spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8' });
const norm = (p) => path.resolve(p).replace(/\\/g, '/').toLowerCase();

export function before({ target, dryRun }) {
  const oldDir = path.join(target, LEGACY_WORKDIR);
  if (!existsSync(oldDir)) return [];
  const newDir = path.join(target, AGENTWORK);
  const changes = [`${LEGACY_WORKDIR}/ → ${AGENTWORK}/`];
  if (dryRun) return changes;

  mkdirSync(newDir, { recursive: true });
  // 1) Kayıtlı worktree'ler: git'in kendi taşıması (yalnız .zwork altındakiler).
  const list = git(target, ['worktree', 'list', '--porcelain']);
  if (list.status === 0) {
    const prefix = norm(oldDir) + '/';
    for (const line of list.stdout.split(/\r?\n/)) {
      if (!line.startsWith('worktree ')) continue;
      const wt = line.slice(9).trim();
      if (!norm(wt).startsWith(prefix)) continue;
      const rel = path.relative(oldDir, wt);
      const dest = path.join(newDir, rel);
      mkdirSync(path.dirname(dest), { recursive: true });
      const mv = git(target, ['worktree', 'move', wt, dest]);
      changes.push(mv.status === 0 ? `worktree ${rel} taşındı` : `worktree ${rel} taşınamadı (${mv.stderr.trim()}); eski yerinde kaldı`);
    }
  }
  // 2) Kalan girdiler: çakışan ad ezilmez, arşive alınır.
  const moveTree = (from, to) => {
    for (const e of readdirSync(from, { withFileTypes: true })) {
      const src = path.join(from, e.name);
      const dst = path.join(to, e.name);
      if (!existsSync(dst)) { mkdirSync(to, { recursive: true }); renameSync(src, dst); continue; }
      if (e.isDirectory()) { moveTree(src, dst); try { rmdirSync(src); } catch { /* boş değil */ } continue; }
      const keep = path.join(newDir, 'archive', 'legacy-zwork', path.relative(oldDir, src));
      mkdirSync(path.dirname(keep), { recursive: true });
      renameSync(src, keep);
      changes.push(`çakışan ${path.relative(oldDir, src)} → ${AGENTWORK}/archive/legacy-zwork/`);
    }
  };
  moveTree(oldDir, newDir);
  try { rmdirSync(oldDir, { recursive: false }); } catch { changes.push(`${LEGACY_WORKDIR}/ boşalmadı (kilitli dosya?); elle kontrol et`); }
  ensureWorkspace(target);
  return changes;
}

// Eski hizalama kaydı (.agents/keel-alignment.json, kilit öncesi düzen): proje kilitliyse ve incelenecek satır
// kalmadıysa kayıt bayattır; silinmez, bu yükseltmenin arşivine taşınır. İncelenecek satır varsa dokunulmaz.
export function after(ctx) {
  const sdlc = enableSdlc(ctx.target, { dryRun: ctx.dryRun }) ? ['agent.config.json → sdlc.enforce: true (dal ve talimat kapıları)'] : [];
  return [...standardSkills(ctx), ...retireAlignment(ctx), ...sdlc, ...extendKnownPaths(ctx)];
}

// Projenin kendi skill'leri: üst düzey version/updated/based_on → metadata: (Keel’in skill'leri yükseltmeyle zaten gelir).
function standardSkills({ target, dryRun }) {
  const changed = [];
  const bases = ['skills', '.agents/skills'];
  const teams = path.join(target, 'teams');
  if (existsSync(teams)) for (const t of readdirSync(teams, { withFileTypes: true })) if (t.isDirectory()) bases.push(`teams/${t.name}/members`);
  for (const base of bases) {
    const dir = path.join(target, base);
    // .agents/skills çoğu projede skills/ klasörüne bağlantıdır (junction); aynı dosya iki kez işlenmesin.
    if (!existsSync(dir) || lstatSync(dir).isSymbolicLink()) continue;
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const file = path.join(dir, e.name, 'SKILL.md');
      if (!existsSync(file)) continue;
      const text = readFileSync(file, 'utf8');
      const next = toStandardFrontmatter(text);
      if (next === text) continue;
      if (!dryRun) writeFileSync(file, next);
      changed.push(`${base}/${e.name}/SKILL.md (başlık → metadata:)`);
    }
  }
  return changed;
}

function retireAlignment({ target, dryRun, lock, archive, recordArchive }) {
  const rel = '.agents/keel-alignment.json';
  const file = path.join(target, rel);
  if (!lock || !archive || !existsSync(file)) return [];
  let rec;
  try { rec = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch { return []; }
  if ((rec.files ?? []).some((f) => f.reviewRequired)) return [];
  if (!dryRun) {
    const dst = path.join(target, archive, rel);
    mkdirSync(path.dirname(dst), { recursive: true });
    renameSync(file, dst);
    recordArchive?.(rel, `bayat hizalama kaydı (keel ${rec.keelVersion ?? '?'}); kilit artık tek kaynak`);
  }
  return [`${rel} → ${archive}/ (bayat hizalama kaydı, keel ${rec.keelVersion ?? '?'})`];
}

// Yeni çalışma yolları (karar günlüğü, çalışma alanı) R33 yol denetiminde bilinen yol sayılır; lite audit.rules
// tohum dosyası olduğu için yükseltme yazmaz, satır burada genişletilir (0.39.0 ile aynı yöntem).
const KNOWN = ['docs/decisions.md', '.agentwork/'];
function extendKnownPaths({ target, dryRun }) {
  const file = path.join(target, '.agents/rules/audit.rules');
  if (!existsSync(file)) return [];
  const text = readFileSync(file, 'utf8');
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  let hit = false;
  const lines = text.split(/\r?\n/).map((l) => {
    const c = l.split('\t');
    if (c[0] !== 'R33' || c[2] !== 'path-refs' || c.length < 5) return l;
    const have = c[4].split(',').map((x) => x.trim()).filter(Boolean);
    const add = KNOWN.filter((x) => !have.includes(x));
    if (!add.length) return l;
    hit = true;
    c[4] = [...have, ...add].join(',');
    return c.join('\t');
  });
  if (!hit) return [];
  if (!dryRun) writeFileSync(file, lines.join(eol));
  return ['.agents/rules/audit.rules (R33 bilinen yollar: karar günlüğü, .agentwork)'];
}
