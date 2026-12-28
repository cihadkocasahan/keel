// project-workflow.mjs — proje rollerini gösterir ve teslim kanıtını kapılara göre denetler.
//
//   node scripts/keel.mjs project-workflow inspect [--path <proje>] [--stack generic]
//   node scripts/keel.mjs project-workflow verify --path <proje> --stage Review|Release --revision <tam SHA>
//        --evidence <proje içi kanıt.json> [--candidate <dosya>] [--area a,b]
//
// Ekip ve kapı profilini yazmak init'in işidir (keel.mjs init / workflow-init); profil tablosu burada tek kaynaktır.
// scripts/project-workflow.ps1 bu modüle devreden ince sarmalayıcıdır.
import { resolveMode } from './mode.mjs';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { projectProfile } from './profile.mjs';
import { stateFileFor } from './harness.mjs';
import { binRel, readText } from './util.mjs';

const fail = (message, exitCode = 1) => Object.assign(new Error(message), { exitCode });
const win = path.sep === '\\';
const same = (a, b) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();

export const STACKS = ['generic', 'rust', 'ts', 'py', 'delphi', 'go', 'dotnet'];
export const AREAS = [
  ['platform', ['src/service.rs', 'os/linux', 'os/freebsd', 'systemd']],
  ['release', ['setup.iss', 'setup-no-password.iss', 'scripts/publish-agent.ps1', 'Dockerfile', 'docker-compose.yml', 'docker-compose.yaml', 'installer']],
  ['communications', ['hub', 'proto', 'fileserver', 'mcp']],
  ['interface', ['webui', 'frontend', 'src-tauri', 'DESIGN.md', 'app/crates/gui', 'platform/desktop/src-tauri']],
  ['recovery', ['backups', 'nas-recovery']],
];
const PROFILE_PATH = '.agents/project-workflow.json';

export function workflowProfile(target, stack, prof) {
  const signals = {};
  for (const [area, paths] of AREAS) {
    const found = paths.filter((p) => existsSync(path.join(target, p)));
    if (found.length) signals[area] = found;
  }
  const roles = ['coordination', 'implementation', 'review'];
  const gates = [
    { id: 'scope', stages: ['Review', 'Release'], area: 'core', independent: false },
    { id: 'verification', stages: ['Review', 'Release'], area: 'core', independent: false },
    { id: 'independent-review', stages: ['Review', 'Release'], area: 'core', independent: true },
    { id: 'product-acceptance', stages: ['Release'], area: 'core', independent: false },
  ];
  for (const area of Object.keys(signals)) {
    roles.push(area);
    gates.push({ id: `${area}-acceptance`, stages: ['Release'], area, independent: false });
  }
  // Proje modu (mode.mjs): modun rolleri ve kapıları eklenir; kapı komutu Review/Release kanıtında aranır.
  let mode = null;
  try { mode = resolveMode(target).mode; } catch { mode = null; }
  if (mode) {
    for (const r of mode.roles ?? []) if (!roles.includes(r.id)) roles.push(r.id);
    for (const g of mode.gates ?? []) gates.push({ id: `mode-${g.id}`, stages: [g.stage], area: `mode:${mode.id}`, independent: false, command: String(g.command).replace('node scripts/keel.mjs', `node ${binRel(target)}/keel.mjs`) });
  }
  return { schema: 1, stack, projectKind: prof.projectKind, stacks: prof.stacks, mode: mode?.id ?? null, team: 'teams/project-delivery/TEAM.md', roles, signals, gates };
}

// Proje içi göreli yol; dışarı taşan, mutlak veya bağlantı (symlink/junction) üzerinden geçen yol reddedilir.
export function projectPath(root, relative) {
  const rel = String(relative ?? '');
  if (!rel.trim() || path.isAbsolute(rel)) throw fail(`Proje icinde goreli yol bekleniyor: ${rel}`);
  const full = path.resolve(root, rel);
  const prefix = root.replace(/[\\/]+$/, '') + path.sep;
  const norm = (s) => (win ? s.toLowerCase() : s);
  if (!norm(full).startsWith(norm(prefix))) throw fail(`Proje disi yol: ${rel}`);
  for (let cur = full; norm(cur) !== norm(root); cur = path.dirname(cur)) {
    let st = null;
    try { st = lstatSync(cur); } catch { /* yok: sonraki üst klasör */ }
    if (st?.isSymbolicLink()) throw fail(`Baglanti uzerinden proje yolu kullanilamaz: ${rel}`);
  }
  return full;
}

const readJson = (root, rel) => JSON.parse(readText(projectPath(root, rel)));

function loadProfile(root, stack) {
  // Profil dosyası süreç durumudur: thin/attached'ta stateRoot altında (ADR 0053); projectPath güvenlik sınırı
  // kullanıcı girdisi içindir, kendi state dosyamıza burada doğrudan bakılır.
  const file = stateFileFor(root, PROFILE_PATH);
  const has = (() => { try { return statSync(file).isFile(); } catch { return false; } })();
  return { has, profile: has ? JSON.parse(readText(file)) : workflowProfile(root, stack, projectProfile(root)) };
}

export function inspect(root, { stack = 'generic' } = {}, log = console.log) {
  if (!STACKS.includes(stack)) throw fail(`--stack şunlardan biri olmalı: ${STACKS.join(', ')}`, 2);
  const { has, profile } = loadProfile(root, stack);
  if (!has) log(`[onizleme] ${PROFILE_PATH}`);
  log(JSON.stringify(profile, null, 2));
  return 0;
}

export function verifyEvidence(root, { stage, revision, evidence, candidate, area } = {}, log = console.log) {
  const { has, profile } = loadProfile(root, 'generic');
  const gates = [].concat(profile.gates ?? []);
  if (!has || profile.schema !== 1 || !gates.length) throw fail('Gecerli proje profili bulunamadi.');
  let team = false;
  try { team = statSync(stateFileFor(root, profile.team)).isFile(); } catch { team = false; }
  if (!team) throw fail('Proje ekip sozlesmesi bulunamadi.');
  const stageName = ['Review', 'Release'].find((s) => same(s, stage));
  if ((stage && !stageName)) throw fail('--stage Review veya Release olmalı.', 2);
  if (!stageName || !evidence || !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(String(revision ?? ''))) {
    throw fail('Verify icin -Stage, tam Git -Revision ve proje ici -Evidence gerekli.');
  }
  const signalNames = profile.signals && typeof profile.signals === 'object' ? Object.keys(profile.signals) : [];
  let areas = [].concat(area ?? []).filter((a) => a !== '');
  if (!areas.length && profile.signals) areas = signalNames;
  for (const name of areas) {
    if (!same(name, 'core') && !signalNames.some((n) => same(n, name))) throw fail(`Bilinmeyen kapsam: ${name}`);
  }
  const record = readJson(root, evidence);
  if (record.revision !== revision) throw fail('Kanit incelenen revizyona ait degil.');
  if (candidate) {
    const hash = createHash('sha256').update(readFileSync(projectPath(root, candidate))).digest('hex');
    if (!same(record.candidateSha256, hash)) throw fail('Kanit aday dosyanin SHA-256 degerine ait degil.');
  }
  const required = gates.filter((g) => [].concat(g.stages ?? []).some((s) => same(s, stageName))
    && (same(g.area, 'core') || areas.some((a) => same(a, g.area))));
  if (!required.length) throw fail(`Zorunlu ${stageName} adimi tanimlanmamis.`);
  const seen = new Set();
  const results = [].concat(record.results ?? []);
  for (const gate of required) {
    const id = String(gate.id ?? '');
    if (!/^[a-z][a-z0-9-]*$/i.test(id) || seen.has(id.toLowerCase())) throw fail('Gecersiz veya yinelenen kapı kimligi.');
    seen.add(id.toLowerCase());
    const proof = results.filter((r) => same(r?.id, id));
    if (proof.length !== 1 || proof[0].status !== 'passed') throw fail(`Kabul kapisi gecmedi: ${id} (tek passed kaydi gerekli)`);
    const artifact = projectPath(root, proof[0].artifact);
    let st = null;
    try { st = statSync(artifact); } catch { st = null; }
    if (!st || st.isDirectory() || st.size === 0) throw fail(`Kanit dosyasi eksik/bos: ${id}`);
    if (gate.independent && (!record.implementer || !proof[0].reviewer || same(record.implementer, proof[0].reviewer))) {
      throw fail(`Farkli uygulayici ve inceleyen kaydi gerekli: ${id}`);
    }
    log(`[gecti] ${id}`);
  }
  return 0;
}

export function runProjectWorkflowCli(o) {
  const str = (v) => (v === undefined || v === true ? undefined : String(v));
  const root = path.resolve(str(o.path) ?? '.');
  try {
    if (!existsSync(root)) throw fail(`Proje klasörü yok: ${root}`);
    const mode = String(o._[0] ?? 'inspect').toLowerCase();
    if (mode === 'inspect') return inspect(root, { stack: (str(o.stack) ?? 'generic').toLowerCase() });
    if (mode === 'verify') {
      let area;
      if (o['area-json'] !== undefined) area = JSON.parse(String(o['area-json']));
      else if (str(o.area)) area = String(o.area).split(',').map((a) => a.trim());
      return verifyEvidence(root, { stage: str(o.stage), revision: str(o.revision), evidence: str(o.evidence), candidate: str(o.candidate), area });
    }
    throw fail('kip inspect veya verify olmalı.', 2);
  } catch (e) {
    console.error(`project-workflow: ${e.message}`);
    return e.exitCode ?? 1;
  }
}
