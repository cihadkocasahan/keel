// graph.mjs — bağ haritası (ADR 0029): iş sırası, sprint, ADR, spec, plan ve hikâye arasındaki bağları
// kaynak Markdown dosyalarından üretir. Harita elle yazılmaz; gerçek kaynak Markdown'dır.
//
//   node <bin>/keel.mjs graph                     haritayı üretir, .agents/graph.json yazar, sorunları listeler
//   node <bin>/keel.mjs graph --format toon|json   haritayı ekrana basar (TOON: ajana bağlam görünümü, yazılmaz)
//        [--focus <kimlik>] [--depth <n>]         yalnız bir öğe ve n adım komşuları (varsayılan 1)
//   node <bin>/keel.mjs graph check                yalnız denetim (yazmaz): 0 temiz · 1 kopuk bağ ya da bayat harita
//
// Kimlikler: Q-NNN (iş sırası) · SPR-NNN (docs/sprint-NNN.md) · ADR-NNNN (docs/adr/NNNN-*.md) ·
// SPEC-<ad> (docs/spec.md → SPEC-main, docs/spec-<ad>.md, specs/<ad>.md, specs/<ad>/spec.md) · PLAN-<ad>
// (docs/tasks.md → PLAN-main, docs/tasks-<ad>.md, specs/<ad>/tasks.md) · STORY-NNN (docs/stories/STORY-NNN*.md).
// Bağ kaynakları: iş sırası satırındaki `refs` alanı, dokümanlardaki `@id:REFS` bloğu, sprint SCOPE bloğundaki
// kimlikler, hikâye/plan "spec" satırındaki yol, ADR durumundaki "yerine geçti" ve ADR metnindeki "ADR NNNN" anışları.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { slugify } from './util.mjs';
import { stateRootFor } from './harness.mjs';

export const GRAPH_PATH = '.agents/graph.json';
const QUEUE = '.agents/queue.md';
const ARCHIVE = '.agents/archive';
const SPRINTS = '.agents/sprints.json';

const readText = (p) => readFileSync(p, 'utf8').replace(/^﻿/, '');
const lsMd = (dir, re) => (existsSync(dir) ? readdirSync(dir).filter((n) => re.test(n)).sort() : []);
const lsDirs = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() : []);
const slug = slugify;

// Serbest yazımı kimliğe çevirir: "ADR 23" → ADR-0023, "sprint 3" / "S3" → SPR-003, "q-5" → Q-005.
export function normRef(raw) {
  const s = String(raw ?? '').trim().replace(/[`*.;,]+$/g, '').replace(/^[`*]+/, '');
  let m;
  if ((m = /^ADR[\s-]*(\d{1,4})$/i.exec(s))) return `ADR-${m[1].padStart(4, '0')}`;
  if ((m = /^(?:SPR|SPRINT|S)[\s-]*(\d{1,3})$/i.exec(s))) return `SPR-${m[1].padStart(3, '0')}`;
  if ((m = /^Q[\s-]*(\d{1,5})$/i.exec(s))) return `Q-${m[1].padStart(3, '0')}`;
  if ((m = /^STORY[\s-]*(\d{1,4})$/i.exec(s))) return `STORY-${m[1].padStart(3, '0')}`;
  if ((m = /^(SPEC|PLAN)-([A-Za-z0-9][\w-]*)$/i.exec(s))) return `${m[1].toUpperCase()}-${slug(m[2])}`;
  return null;
}

// Metindeki kimlik biçimli parçalar (yalnız tireli biçim; serbest metindeki "S1" gibi kısa yazımlar sayılmaz).
const TOKEN = /\b(Q-\d{1,5}|SPR-\d{1,3}|ADR-\d{1,4}|STORY-\d{1,4}|(?:SPEC|PLAN)-[A-Za-z0-9][\w-]*[A-Za-z0-9])\b/g;
export function refTokens(text) {
  const out = new Set();
  for (const m of String(text ?? '').matchAll(TOKEN)) { const id = normRef(m[1]); if (id) out.add(id); }
  return [...out];
}

// `refs` alanı: virgül ya da boşlukla ayrılmış kimlikler, serbest yazım da olur ("ADR 23, sprint 3").
export function parseRefs(value) {
  const out = new Set();
  const s = String(value ?? '');
  for (const part of s.split(/[,;]+/)) { const id = normRef(part); if (id) out.add(id); }
  for (const id of refTokens(s)) out.add(id);
  return [...out];
}

const block = (text, id) => new RegExp(`<!--\\s*@id:${id}\\b[^>]*-->([\\s\\S]*?)<!--\\s*@end\\s*-->`).exec(text)?.[1] ?? '';
const h1 = (text) => /^#\s+(.+)$/m.exec(text)?.[1]?.trim() ?? '';

function adrStatus(raw) {
  const s = raw.toLocaleLowerCase('tr-TR');
  if (/yerine|supersed|geçersiz|kaldırıldı/.test(s)) return 'superseded';
  if (/reddedil|rejected/.test(s)) return 'rejected';
  if (/kabul|accepted/.test(s)) return 'accepted';
  if (/önerildi|proposed|taslak/.test(s)) return 'proposed';
  return s ? 'unknown' : 'unknown';
}

const DONE_STATES = new Set(['done', 'dropped', 'closed', 'superseded', 'rejected']);
export const isOpen = (n) => n && !DONE_STATES.has(n.status);

// Spec yolu satırı (hikâye "İlgili spec", plan "Kaynak spec yolu"): Markdown yolu varsa kenar olur.
function specPathRef(text) {
  const m = /^-\s*\*\*(?:İlgili spec|Kaynak spec yolu):\*\*\s*(.+)$/m.exec(text);
  if (!m) return null;
  const v = m[1].replace(/[`*]/g, '').trim();
  const tok = refTokens(v)[0];
  if (tok) return { id: tok };
  const p = /([\w./-]+\.md)\b/.exec(v)?.[1];
  return p ? { path: p.replace(/^\.\//, '') } : null;
}

function docNodes(root) {
  const out = [];
  const add = (id, type, rel, extra = {}) => out.push({ id, type, path: rel, ...extra });
  for (const n of lsMd(path.join(root, 'docs/adr'), /^\d{4}-.+\.md$/)) add(`ADR-${n.slice(0, 4)}`, 'adr', `docs/adr/${n}`);
  for (const n of lsMd(path.join(root, 'docs'), /^sprint-\d{1,3}\.md$/)) add(`SPR-${/\d+/.exec(n)[0].padStart(3, '0')}`, 'sprint', `docs/${n}`);
  for (const n of lsMd(path.join(root, 'docs'), /^spec(-.+)?\.md$/)) add(`SPEC-${n === 'spec.md' ? 'main' : slug(n.slice(5, -3))}`, 'spec', `docs/${n}`);
  for (const n of lsMd(path.join(root, 'specs'), /\.md$/i)) if (!/^readme\.md$/i.test(n)) add(`SPEC-${slug(n.slice(0, -3))}`, 'spec', `specs/${n}`);
  // Klasörlü biçim: plan-to-spec ve spec-to-slices skill'leri specs/NNN-<slug>/ altına yazar.
  for (const d of lsDirs(path.join(root, 'specs'))) {
    if (existsSync(path.join(root, 'specs', d, 'spec.md'))) add(`SPEC-${slug(d)}`, 'spec', `specs/${d}/spec.md`);
    if (existsSync(path.join(root, 'specs', d, 'tasks.md'))) add(`PLAN-${slug(d)}`, 'plan', `specs/${d}/tasks.md`);
  }
  for (const n of lsMd(path.join(root, 'docs'), /^tasks(-.+)?\.md$/)) add(`PLAN-${n === 'tasks.md' ? 'main' : slug(n.slice(6, -3))}`, 'plan', `docs/${n}`);
  for (const n of lsMd(path.join(root, 'docs/stories'), /^STORY-\d+.*\.md$/i)) add(`STORY-${/\d+/.exec(n)[0].padStart(3, '0')}`, 'story', `docs/stories/${n}`);
  return out;
}

function readSprintState(root) {
  const f = path.join(root, SPRINTS);
  if (!existsSync(f)) return {};
  try {
    const s = JSON.parse(readText(f));
    return Object.fromEntries((s.sprints ?? []).map((x) => [String(x.no ?? x.id ?? '').padStart(3, '0'), String(x.status ?? x.state ?? '')]));
  } catch { return {}; }
}

// Kuyruk satırlarını queue.mjs'e bağımlı olmadan okur (graph tek başına da taşınabilsin diye basit okuyucu).
function queueNodes(root) {
  const f = path.join(root, QUEUE);
  if (!existsSync(f)) return { nodes: [], lastId: 0 };
  const text = readText(f);
  const lastId = Number(/<!--\s*queue:last-id\s+(\d+)\s*-->/.exec(text)?.[1] ?? 0);
  const map = { aktif: 'active', sırada: 'queued', değerlendirilecek: 'later', bitti: 'done' };
  const nodes = [];
  let sec = null;
  // Arşivlenen işler de bağ hedefi kalır (ADR 0050); aynı kimlik canlıdaysa o geçerlidir.
  const dir = path.join(root, ARCHIVE);
  const old = existsSync(dir) ? readdirSync(dir).map((d) => existsSync(path.join(dir, d, 'items.md')) ? path.join(dir, d, 'items.md') : path.join(dir, d, 'isler.md')).filter((x) => existsSync(x)) : [];
  const lines = [...text.split(/\r?\n/).map((l) => [QUEUE, l]), ...old.flatMap((x) => readText(x).split(/\r?\n/).map((l) => [path.relative(root, x).split(path.sep).join('/'), l]))];
  for (const [src, line] of lines) {
    const h = /^##\s+(.+?)\s*$/.exec(line);
    if (h) { sec = map[h[1].toLocaleLowerCase('tr-TR')] ?? null; continue; }
    const m = /^\s*[-*]\s+\[(P[0-2]|\?|x|X|-)\]\s+(Q-\d+)\s+(.*\S)\s*$/.exec(line);
    if (!m || !sec || (src !== QUEUE && nodes.some((n) => n.id === normRef(m[2])))) continue;
    const segs = m[3].split(' · ');
    const refs = segs.map((s) => /^refs[: ]\s*(.+)$/.exec(s.trim())?.[1]).find(Boolean) ?? '';
    const tag = m[1].toUpperCase();
    const status = tag === 'X' ? 'done' : tag === '-' ? 'dropped' : sec === 'done' ? 'queued' : sec;
    nodes.push({ id: normRef(m[2]), type: 'queue', title: segs[0].trim(), status, path: src, refs: parseRefs(refs) });
  }
  return { nodes, lastId };
}

export function buildGraph(root) {
  const nodes = [];
  const edges = [];
  const edge = (from, to, kind) => { if (from !== to && !edges.some((e) => e.from === from && e.to === to && e.kind === kind)) edges.push({ from, to, kind }); };
  const { nodes: qn, lastId } = queueNodes(root);
  for (const n of qn) { nodes.push({ id: n.id, type: n.type, title: n.title, status: n.status, path: n.path }); for (const r of n.refs) edge(n.id, r, 'refs'); }
  const sprintState = readSprintState(root);
  const byPath = new Map();
  const docs = docNodes(root);
  for (const d of docs) byPath.set(d.path, d.id);
  for (const d of docs) {
    const text = readText(path.join(root, d.path));
    let status = 'open';
    let title = h1(text).replace(/^(ADR\s+\d+|Sprint)\s*[—–:-]\s*/i, '');
    if (d.type === 'adr') status = adrStatus(/^-\s*\*\*Durum:\*\*\s*(.+)$/m.exec(text)?.[1] ?? '');
    if (d.type === 'sprint') { const st = sprintState[d.id.slice(4)]; status = /kapan|closed/i.test(st) ? 'closed' : /açık|open/i.test(st) ? 'open' : 'planned'; }
    nodes.push({ id: d.id, type: d.type, title, status, path: d.path });
    for (const r of refTokens(block(text, 'REFS'))) edge(d.id, r, 'refs');
    if (d.type === 'sprint') for (const r of refTokens(block(text, 'SCOPE'))) edge(d.id, r, 'scope');
    if (d.type === 'story' || d.type === 'plan') {
      const sp = specPathRef(text);
      if (sp?.id) edge(d.id, sp.id, 'spec');
      else if (sp?.path) {
        // Yol depo köküne ya da dokümanın kendi klasörüne göre yazılmış olabilir.
        const near = path.posix.join(path.posix.dirname(d.path), sp.path);
        edge(d.id, byPath.get(sp.path) ?? byPath.get(near) ?? `path:${sp.path}`, 'spec');
      }
    }
    if (d.type === 'adr') {
      const statusLine = /^-\s*\*\*Durum:\*\*\s*(.+)$/m.exec(text)?.[1] ?? '';
      const repl = /ADR[\s-]*(\d{4})/.exec(statusLine);
      if (status === 'superseded' && repl) edge(d.id, `ADR-${repl[1]}`, 'superseded-by');
      const body = text.replace(/^-\s*\*\*Durum:\*\*.*$/m, '');
      for (const m of body.matchAll(/\bADR[\s-](\d{4})\b/g)) edge(d.id, `ADR-${m[1]}`, 'mentions');
    }
  }
  nodes.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  edges.sort((a, b) => `${a.from} ${a.to} ${a.kind}`.localeCompare(`${b.from} ${b.to} ${b.kind}`));
  return { schema: 1, source: 'node <bin>/keel.mjs graph (ADR 0029); elle düzenleme, kaynak Markdown', queueLastId: lastId, nodes, edges };
}

// Türkçe harfi atan önceki kimlik üretimi ("giriş" → giri): yazılmış bağlar kırmızıya dönmesin diye tanınır.
const oldId = (n) => `${n.type.toUpperCase()}-${n.path.replace(/^docs\/(?:spec|tasks)-|^specs\//, '').replace(/\/(?:spec|tasks)\.md$|\.md$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')}`;

const IN_SPEC_DIR = /^specs\/[^/]+\//;

// Denetim. fails: açıkça yazılmış bağ (queue refs, @id:REFS) olmayan kimliğe gidiyor — verify bunu FAIL sayar.
// warns: hiza kaybı belirtisi ve örtük kopuk bağ (SCOPE kimliği, spec yolu) — yalnız graph check ve open gösterir;
// klasörlü spec ve plandaki kopuk refs de uyarıdır: bu dosyalar eskiden okunmuyordu.
// Uyarı verify'a girmez, böylece eski projeler kırmızıya dönmez ve sprint close (0 WARN kapısı) bunlara takılmaz.
export function checkGraph(g) {
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  const fails = [];
  const warns = [];
  const pathsOf = (id) => g.nodes.filter((n) => n.id === id).map((n) => n.path);
  const onlyInSpecDir = (id) => pathsOf(id).every((p) => IN_SPEC_DIR.test(p));
  for (const id of new Set(g.nodes.filter((n) => n.type === 'spec' || n.type === 'plan').map((n) => n.id))) {
    const p = pathsOf(id);
    if (p.length > 1) warns.push(`${id} kimliği iki dosyada: ${p.join(', ')}; birini yeniden adlandır`);
  }
  const archivedQ = (id) => /^Q-\d+$/.test(id) && Number(id.slice(2)) <= (g.queueLastId ?? 0);
  for (const e of g.edges) {
    if (byId.has(e.to)) continue;
    if (archivedQ(e.to)) continue; // bitti listesinden düşmüş eski iş: kimliği geçerli, kaydı arşivde
    // Metindeki "ADR NNNN" anışı açık bağ değildir: projede Keel’in kendi kararlarına da anılır; hedef yoksa yok sayılır.
    if (e.kind === 'mentions') continue;
    const renamed = g.nodes.find((n) => (n.type === 'spec' || n.type === 'plan') && oldId(n) === e.to);
    if (renamed) { warns.push(`${e.from} → ${e.to} eski kimlik; yenisi ${renamed.id}`); continue; }
    if (e.to.startsWith('path:')) warns.push(`${e.from} → spec yolu bulunamadı: ${e.to.slice(5)}`);
    else (e.kind === 'refs' && !onlyInSpecDir(e.from) ? fails : warns).push(`${e.from} → ${e.to} kopuk bağ (${e.kind}): böyle bir öğe yok`);
  }
  for (const e of g.edges) {
    const a = byId.get(e.from), b = byId.get(e.to);
    if (!a || !b) continue;
    if (e.kind !== 'mentions' && e.kind !== 'superseded-by' && isOpen(a) && b.type === 'adr' && b.status === 'superseded') {
      const by = g.edges.find((x) => x.from === b.id && x.kind === 'superseded-by')?.to;
      warns.push(`${a.id} yerine başkası geçmiş ${b.id} kararına dayanıyor${by ? ` (yenisi: ${by})` : ''}`);
    }
    if (a.type === 'queue' && isOpen(a) && b.type === 'sprint' && b.status === 'closed') warns.push(`${a.id} açık iş, kapanmış ${b.id} sprintine bağlı`);
    if (a.type === 'sprint' && a.status === 'closed' && b.type === 'queue' && isOpen(b)) warns.push(`kapanmış ${a.id} sprintinde açık iş kaldı: ${b.id}`);
  }
  const openSprint = g.nodes.find((n) => n.type === 'sprint' && n.status === 'open');
  if (openSprint) {
    for (const q of g.nodes.filter((n) => n.type === 'queue' && n.status === 'active')) {
      const linked = g.edges.some((e) => (e.from === q.id && byId.get(e.to)?.type === 'sprint') || (e.to === q.id && byId.get(e.from)?.type === 'sprint'));
      if (!linked) warns.push(`aktif iş ${q.id} hiçbir sprinte bağlı değil (açık sprint: ${openSprint.id}); queue link aktif ${openSprint.id}`);
    }
  }
  return { fails, warns };
}

// Bir öğe ve n adım komşuları (iki yönde).
export function focusGraph(g, id, depth = 1) {
  const want = normRef(id) ?? String(id);
  const keep = new Set([want]);
  for (let i = 0; i < depth; i++) {
    const ring = new Set(keep); // bu adımın başındaki küme: aynı turda eklenen komşu bir adım daha yaymaz
    for (const e of g.edges) { if (ring.has(e.from)) keep.add(e.to); else if (ring.has(e.to)) keep.add(e.from); }
  }
  return { ...g, focus: want, nodes: g.nodes.filter((n) => keep.has(n.id)), edges: g.edges.filter((e) => keep.has(e.from) && keep.has(e.to)) };
}

// TOON (token-oriented object notation) görünümü: tekdüze tablolar için başlık bir kez, satırlar virgüllü.
// Yalnız çıktıdır; ajan buna yazmaz.
const toonVal = (v) => {
  const s = String(v ?? '');
  return s === '' || /^[\s]|[\s]$|[,:"\\\n\[\]{}]/.test(s) || /^(true|false|null|-?\d+(\.\d+)?)$/.test(s) ? JSON.stringify(s) : s;
};
export function toToon(g) {
  const lines = [];
  if (g.focus) lines.push(`focus: ${toonVal(g.focus)}`);
  lines.push(`nodes[${g.nodes.length}]{id,type,status,title,path}:`);
  for (const n of g.nodes) lines.push(`  ${[n.id, n.type, n.status, n.title, n.path].map(toonVal).join(',')}`);
  lines.push(`edges[${g.edges.length}]{from,to,kind}:`);
  for (const e of g.edges) lines.push(`  ${[e.from, e.to, e.kind].map(toonVal).join(',')}`);
  return lines.join('\n');
}

const serialize = (g) => JSON.stringify(g, null, 2) + '\n';

// Harita durumu: dosya var mı, diskten üretilenle aynı mı.
export function graphState(root) {
  const g = buildGraph(root);
  const file = path.join(stateRootFor(root), GRAPH_PATH);
  const exists = existsSync(file);
  const stale = exists && readText(file).replace(/\r\n/g, '\n') !== serialize(g);
  return { graph: g, exists, stale };
}

export function writeGraph(root) {
  const g = buildGraph(root);
  const file = path.join(stateRootFor(root), GRAPH_PATH);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, serialize(g));
  return g;
}

// Başka komutlar (queue, adr new, sprint) kaynağı değiştirince harita varsa tazelenir; yoksa oluşturulmaz.
export function refreshGraph(root) {
  try { if (existsSync(path.join(stateRootFor(root), GRAPH_PATH))) writeGraph(root); } catch { /* harita ikincil: asıl iş bozulmasın */ }
}

// open raporu için: aktif işin bağları tek satır.
export function activeLinks(root) {
  const g = buildGraph(root);
  const a = g.nodes.find((n) => n.type === 'queue' && n.status === 'active');
  if (!a) return null;
  const out = g.edges.filter((e) => e.from === a.id).map((e) => e.to);
  const inn = g.edges.filter((e) => e.to === a.id).map((e) => e.from);
  return { id: a.id, out, in: inn, warns: checkGraph(g).warns.length };
}

export function runGraphCli({ root, _ = [], format, focus, depth, json = false, log = console.log, err = console.error } = {}) {
  const [cmd = 'build'] = _.map(String);
  const bin = existsSync(path.join(root, '.agents/bin/keel.mjs')) ? '.agents/bin' : 'scripts';
  if (cmd === 'check') {
    const st = graphState(root);
    const { fails, warns } = checkGraph(st.graph);
    for (const f of fails) log(`FAIL ${f}`);
    for (const w of warns) log(`WARN ${w}`);
    if (st.stale) log(`WARN ${GRAPH_PATH} bayat — node ${bin}/keel.mjs graph`);
    log(`graph check: ${st.graph.nodes.length} öğe, ${st.graph.edges.length} bağ · FAIL ${fails.length} · WARN ${warns.length + (st.stale ? 1 : 0)}`);
    return fails.length || st.stale ? 1 : 0;
  }
  if (cmd !== 'build') { err(`graph: bilinmeyen alt komut ${cmd} (build | check)`); return 2; }
  let g = buildGraph(root);
  const fmt = format && format !== true ? String(format).toLowerCase() : json ? 'json' : '';
  if (fmt && !['json', 'toon'].includes(fmt)) { err('graph --format json|toon'); return 2; }
  if (focus && focus !== true) {
    const d = Number(depth && depth !== true ? depth : 1);
    g = focusGraph(g, String(focus), Number.isInteger(d) && d > 0 ? d : 1);
    if (!g.nodes.length) { err(`graph --focus: ${focus} bulunamadı`); return 2; }
  }
  if (fmt) { log(fmt === 'toon' ? toToon(g) : serialize(g).trimEnd()); return 0; }
  writeGraph(root);
  const { fails, warns } = checkGraph(g);
  const types = {};
  for (const n of g.nodes) types[n.type] = (types[n.type] ?? 0) + 1;
  log(`graph: ${GRAPH_PATH} yazıldı — ${g.nodes.length} öğe (${Object.entries(types).map(([k, v]) => `${k} ${v}`).join(', ') || 'yok'}), ${g.edges.length} bağ`);
  for (const f of fails) log(`  FAIL ${f}`);
  for (const w of warns) log(`  WARN ${w}`);
  return fails.length ? 1 : 0;
}
