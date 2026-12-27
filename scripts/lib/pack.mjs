// pack.mjs — Domain Pack motoru (ADR 0053, Faz 2): Keel çekirdeğini sektörden bağımsız tutar.
//
// Çekirdek hiçbir sektör adı bilmez; yalnız pack.json sözleşmesini tanır:
//   pack.json          { schema: 1, id, name, version, description, domain, vcs: "git"|"none", keelEngine, ... }
//   rules/audit.rules  pakete özel makine denetim kuralları (opsiyonel)
//   rules/terminology.md  sektör sözlüğü ve yasaklı terimler
//   templates/ & schemas/ sektöre özel doküman üretim hattı
//   skills/<slug>/SKILL.md sektöre özel ajan yetenekleri
//   personas/<rol>.md  işletme rolleri ve sınırları
//
// Komutlar:
//   keel pack list [--json]
//   keel pack init "<Ad>" [--path <klasör>] [--domain <sektör>] [--vcs none|git] [--desc "<açıklama>"] [--dry-run] [--json]
//   keel pack verify <klasör> [--json]
//   keel deliver [--summary "<özet>"] [--approved-by "<ad>"] [--evidence "<kanıt>"] [--list] [--json]
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ENGINE_ROOT, resolveWorkspace, stateHome, stateRootFor } from './harness.mjs';
import { checkSkillFrontmatter } from './skill-frontmatter.mjs';
import { parseRules } from './verify.mjs';
import { detectAgent, isoLocal, keelVersionAt, readText, slugify, today, writeAtomic } from './util.mjs';

export const PACK_MANIFEST = 'pack.json';
export const DELIVERIES_PATH = '.agents/deliveries.md';
const VALID_VCS = new Set(['git', 'none']);

export const builtInPacksDir = () => path.join(ENGINE_ROOT, 'packs');
export const userPacksDir = (env = process.env) => path.join(stateHome(env), 'packs');

function readJsonSafe(file) {
  if (!existsSync(file)) return null;
  try { return JSON.parse(readText(file)); } catch { return null; }
}

// Pack çözümleme sırası: doğrudan yol -> ~/.keel/packs/<id> -> ENGINE_ROOT/packs/<id>.
export function resolvePack(ref, env = process.env) {
  if (!ref) return null;
  const raw = String(ref).trim();
  if (!raw) return null;

  const candidates = [
    path.resolve(raw),
    path.join(userPacksDir(env), raw),
    path.join(builtInPacksDir(), raw),
  ];

  for (const dir of candidates) {
    const mf = path.join(dir, PACK_MANIFEST);
    if (existsSync(mf)) {
      const meta = readJsonSafe(mf);
      if (meta && typeof meta === 'object') {
        return { root: dir, manifest: meta, source: dir.startsWith(builtInPacksDir()) ? 'builtin' : dir.startsWith(userPacksDir(env)) ? 'user' : 'path' };
      }
    }
  }
  return null;
}

export function listPacks(env = process.env) {
  const out = [];
  const seen = new Set();
  const scan = (base, source) => {
    if (!existsSync(base)) return;
    let ents = [];
    try { ents = readdirSync(base, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (!e.isDirectory()) continue;
      const dir = path.join(base, e.name);
      const meta = readJsonSafe(path.join(dir, PACK_MANIFEST));
      if (!meta?.id || seen.has(meta.id)) continue;
      seen.add(meta.id);
      out.push({
        id: String(meta.id),
        name: String(meta.name || meta.id),
        version: String(meta.version || '0.1.0'),
        domain: String(meta.domain || 'general'),
        vcs: VALID_VCS.has(meta.vcs) ? meta.vcs : 'none',
        description: String(meta.description || ''),
        source,
        root: dir,
      });
    }
  };
  scan(userPacksDir(env), 'user');
  scan(builtInPacksDir(), 'builtin');
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

// ── Pack doğrulama (makine sözleşmesi) ──
export function verifyPack(packDir) {
  const root = path.resolve(packDir);
  const findings = [];
  const add = (severity, id, message, file = '') => findings.push({ severity, id, message, file });

  const mfPath = path.join(root, PACK_MANIFEST);
  if (!existsSync(mfPath)) {
    add('FAIL', 'P01', 'pack.json bulunamadı.', PACK_MANIFEST);
    return { root, findings, fail: 1, warn: 0, manifest: null };
  }

  const meta = readJsonSafe(mfPath);
  if (!meta) {
    add('FAIL', 'P02', 'pack.json geçerli JSON değil.', PACK_MANIFEST);
    return { root, findings, fail: 1, warn: 0, manifest: null };
  }

  if (meta.schema !== 1) add('FAIL', 'P03', `pack.json schema 1 olmalı (bulunan: ${meta.schema}).`, PACK_MANIFEST);
  if (!meta.id || !/^[a-z0-9][a-z0-9-]{1,48}$/.test(String(meta.id))) add('FAIL', 'P04', 'pack.json id küçük harf/rakam/tire slug olmalı.', PACK_MANIFEST);
  if (!meta.name || !String(meta.name).trim()) add('FAIL', 'P05', 'pack.json name eksik.', PACK_MANIFEST);
  if (!/^\d+\.\d+\.\d+/.test(String(meta.version ?? ''))) add('FAIL', 'P06', 'pack.json version SemVer olmalı (ör. 0.1.0).', PACK_MANIFEST);
  if (!VALID_VCS.has(meta.vcs)) add('FAIL', 'P07', `pack.json vcs "git" veya "none" olmalı (bulunan: ${meta.vcs}).`, PACK_MANIFEST);
  if (!meta.domain || !String(meta.domain).trim()) add('WARN', 'P08', 'pack.json domain alanı önerilir.', PACK_MANIFEST);

  // audit.rules varsa biçimini doğrula
  const rulesFile = path.join(root, 'rules', 'audit.rules');
  if (existsSync(rulesFile)) {
    const parsed = parseRules(readText(rulesFile));
    if (!parsed.length) add('WARN', 'P09', 'rules/audit.rules boş veya geçerli kural satırı yok.', 'rules/audit.rules');
  }

  // skills/ altındaki her SKILL.md frontmatter kontrolü
  const skillsDir = path.join(root, 'skills');
  if (existsSync(skillsDir)) {
    for (const e of readdirSync(skillsDir, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const sf = path.join(skillsDir, e.name, 'SKILL.md');
      if (!existsSync(sf)) {
        add('FAIL', 'P10', `Skill klasöründe SKILL.md yok: ${e.name}`, `skills/${e.name}`);
        continue;
      }
      const txt = readText(sf);
      const fmErrs = checkSkillFrontmatter(txt, e.name);
      for (const msg of fmErrs) add('FAIL', 'P11', msg, `skills/${e.name}/SKILL.md`);
    }
  }

  // templates/ <-> schemas/ paritesi
  const tplDir = path.join(root, 'templates');
  const schDir = path.join(root, 'schemas');
  if (existsSync(tplDir)) {
    for (const f of readdirSync(tplDir).filter((n) => n.endsWith('.md'))) {
      const base = f.slice(0, -3);
      const tplText = readText(path.join(tplDir, f));
      if (!tplText.includes('@id:')) add('WARN', 'P12', `Şablonda @id anchor yok: ${f}`, `templates/${f}`);
      if (existsSync(schDir) && !existsSync(path.join(schDir, `${base}.json`))) {
        add('WARN', 'P13', `Şablonun şeması yok: schemas/${base}.json`, `templates/${f}`);
      }
    }
  }

  const fail = findings.filter((f) => f.severity === 'FAIL').length;
  return { root, findings, fail, warn: findings.length - fail, manifest: meta };
}

// ── Yeni Domain Pack iskeleti üretimi ──
export function initPack({
  name,
  target = '',
  domain = 'operations',
  vcs = 'none',
  description = '',
  dryRun = false,
  env = process.env,
} = {}) {
  const cleanName = String(name ?? '').trim();
  if (!cleanName) throw new Error('Pack adı zorunludur: keel pack init "<Ad>"');
  if (!VALID_VCS.has(vcs)) throw new Error(`Geçersiz --vcs değeri: ${vcs} (beklenen: none | git)`);

  const id = slugify(cleanName) || 'custom-pack';
  const root = target ? path.resolve(target) : path.join(userPacksDir(env), id);
  if (existsSync(path.join(root, PACK_MANIFEST))) {
    throw new Error(`Bu klasörde zaten bir pack var: ${root}`);
  }

  const keelVer = keelVersionAt(ENGINE_ROOT) || '0.57.0';
  const desc = String(description || `${cleanName} (${domain}) için Keel Domain Pack`).trim();
  const manifest = {
    schema: 1,
    id,
    name: cleanName,
    version: '0.1.0',
    domain: slugify(domain) || 'operations',
    vcs,
    keelEngine: `^${keelVer}`,
    description: desc,
    approvalGates: ['external-communication', 'pricing-or-payment', 'policy-change'],
    createdAt: isoLocal(),
  };

  const files = {
    [PACK_MANIFEST]: JSON.stringify(manifest, null, 2) + '\n',
    'README.md': [
      `# ${cleanName} — Keel Domain Pack`,
      '',
      `> Alan: \`${manifest.domain}\` · VCS: \`${vcs}\` · Keel motoru: \`${manifest.keelEngine}\``,
      '',
      desc,
      '',
      '## Kullanım',
      '```bash',
      `keel pack verify "${root}"`,
      `keel attach <calisma-klasoru> --pack "${id}"`,
      '```',
      '',
    ].join('\n'),
    'rules/audit.rules': [
      '# Domain Pack makine denetim kuralları (TAB ile ayrık)',
      'D01\tFAIL\tplaceholders\t.\t\tÜretilmiş dokümanda çözülmemiş placeholder kaldı.',
      'D02\tFAIL\trequired-blocks\t.\t\tZorunlu (@required:true) bölüm boş kaldı.',
      'D03\tFAIL\tencoding\t.\t\tMetin dosyasında kodlama bozulması var.',
      '',
    ].join('\n'),
    'rules/terminology.md': [
      `# Terim Sözlüğü — ${cleanName}`,
      '',
      '| Terim | Anlam | Yasaklı / Kullanma |',
      '|---|---|---|',
      '| İş | Müşteri veya iç operasyon talebi | belirsiz görev |',
      '| Teslim | Onay kapısından geçmiş çıktı (`keel deliver`) | onaysız gönderim |',
      '',
    ].join('\n'),
    'templates/work-brief.md': [
      '<!-- template: work-brief | schema: work-brief -->',
      '# İş Özeti — {{ANS:TITLE}}',
      '',
      '- **Tarih:** {{ANS:DATE}}',
      '- **Sorumlu:** {{ANS:OWNER}}',
      '',
      '## 1. Talep ve Kapsam',
      '<!-- @id:SCOPE @required:true -->',
      '{{ANS:SCOPE}}',
      '<!-- @end -->',
      '',
      '## 2. Kırmızı Çizgiler ve Onaylar',
      '<!-- @id:APPROVALS @required:true -->',
      '{{ANS:APPROVALS}}',
      '<!-- @end -->',
      '',
      '## 3. Teslim Ölçütü',
      '<!-- @id:DONE_WHEN @required:true -->',
      '{{ANS:DONE_WHEN}}',
      '<!-- @end -->',
      '',
    ].join('\n'),
    'schemas/work-brief.json': JSON.stringify({
      id: 'work-brief',
      title: `${cleanName} İş Özeti`,
      output: 'docs/work-brief.md',
      questions: [
        { id: 'TITLE', prompt: 'İş başlığı' },
        { id: 'DATE', prompt: 'Tarih', default: today() },
        { id: 'OWNER', prompt: 'Sorumlu kişi / rol' },
        { id: 'SCOPE', prompt: 'Talep ve kapsam' },
        { id: 'APPROVALS', prompt: 'Gerekli yönetici/müşteri onayları' },
        { id: 'DONE_WHEN', prompt: 'Bitti / teslim ölçütü' },
      ],
    }, null, 2) + '\n',
    'personas/operator.md': [
      `# Rol: Operasyon Sorumlusu (${cleanName})`,
      '',
      '- İşe başlamadan önce talebi `keel instruction add` ile kaydeder.',
      '- Kırmızı çizgili işlemlerde (ödeme, dış gönderim, fiyat değişikliği) onay almadan ilerlemez.',
      '- Teslim öncesi `keel verify` çalıştırır ve sonucu `keel deliver` ile kaydeder.',
      '',
    ].join('\n'),
    [`skills/${id}-workflow/SKILL.md`]: [
      '---',
      `name: ${id}-workflow`,
      `description: "${cleanName} (${manifest.domain}) alanında günlük iş akışı, şablon doldurma, onay kapıları ve teslim kaydı için çalışma düzeni."`,
      '---',
      '',
      `# ${cleanName} — Çalışma Akışı`,
      '',
      '## Adımlar',
      '1. `keel open --task "<talep>"` ile güncel durumu ve kuyruğu oku.',
      '2. `keel instruction add` ile söylenen, anlaşılan, plan ve bitti ölçütünü kaydet.',
      '3. Gerekli dokümanı şablonlardan üret, kırmızı çizgi ihlali olmadığından emin ol.',
      '4. `keel verify` → 0 FAIL sonrası `keel deliver --summary "<özet>" --approved-by "<onaylayan>"` ile teslimi kaydet.',
      '',
    ].join('\n'),
  };

  if (!dryRun) {
    for (const [rel, content] of Object.entries(files)) {
      const abs = path.join(root, rel);
      mkdirSync(path.dirname(abs), { recursive: true });
      writeAtomic(abs, content);
    }
  }

  return { id, name: cleanName, domain: manifest.domain, vcs, root, files: Object.keys(files), dryRun };
}

// ── vcs: "none" (ve genel) projeler için onaylı teslim kaydı (`keel deliver`) ──
export function recordDelivery(rootArg, { summary, approvedBy = '', evidence = '', instruction = '', env = process.env } = {}) {
  const s = String(summary ?? '').trim();
  if (!s) throw new Error('deliver: --summary "<teslim özeti>" zorunludur.');
  const ws = resolveWorkspace(rootArg, env);
  const stateRoot = stateRootFor(ws.projectRoot, env);
  const file = path.join(stateRoot, DELIVERIES_PATH);
  const prev = existsSync(file) ? readText(file) : '# Teslim Kayıtları\n\n> Onaylı teslim ve yayın günlüğü (`keel deliver`).\n';
  const count = (prev.match(/^## DEL-\d{8}-\d{2}/gm) || []).length;
  const id = `DEL-${today().replace(/-/g, '')}-${String(count + 1).padStart(2, '0')}`;
  const agent = detectAgent(env);
  const entry = [
    `## ${id} · ${isoLocal().slice(0, 16)}`,
    `- **Özet:** ${s}`,
    ...(agent ? [`- **Ajan:** ${agent}`] : []),
    ...(approvedBy ? [`- **Onaylayan:** ${String(approvedBy).trim()}`] : []),
    ...(instruction ? [`- **Talimat:** ${String(instruction).trim()}`] : []),
    ...(evidence ? [`- **Kanıt:** ${String(evidence).trim()}`] : []),
    '',
  ].join('\n');
  mkdirSync(path.dirname(file), { recursive: true });
  writeAtomic(file, `${prev.trimEnd()}\n\n${entry}`);
  return { id, file, summary: s, agent, approvedBy: String(approvedBy || ''), evidence: String(evidence || '') };
}

export function listDeliveries(rootArg, env = process.env) {
  const ws = resolveWorkspace(rootArg, env);
  const file = path.join(stateRootFor(ws.projectRoot, env), DELIVERIES_PATH);
  if (!existsSync(file)) return [];
  const text = readText(file).replace(/\r\n/g, '\n');
  return [...text.matchAll(/^## (DEL-\d{8}-\d{2}) · ([^\n]+)\n([\s\S]*?)(?=\n## DEL-|$(?![\s\S]))/gm)].map((m) => ({
    id: m[1],
    at: m[2].trim(),
    summary: /^- \*\*Özet:\*\* (.*)$/m.exec(m[3])?.[1]?.trim() ?? '',
    agent: /^- \*\*Ajan:\*\* (.*)$/m.exec(m[3])?.[1]?.trim() ?? '',
    approvedBy: /^- \*\*Onaylayan:\*\* (.*)$/m.exec(m[3])?.[1]?.trim() ?? '',
    evidence: /^- \*\*Kanıt:\*\* (.*)$/m.exec(m[3])?.[1]?.trim() ?? '',
  }));
}

// ── CLI girişleri ──
export function runPackCli(o) {
  const sub = String(o._?.[0] ?? 'list').toLowerCase();
  try {
    if (sub === 'list') {
      const items = listPacks();
      if (o.json) { console.log(JSON.stringify(items, null, 2)); return 0; }
      if (!items.length) { console.log('Kayıtlı Domain Pack yok. Oluştur: keel pack init "<Ad>"'); return 0; }
      console.log(`Domain Pack'ler (${items.length}):`);
      for (const p of items) {
        console.log(`  [${p.source.padEnd(7)}] ${p.id} (v${p.version}, vcs=${p.vcs}, domain=${p.domain}) — ${p.description}`);
      }
      return 0;
    }
    if (sub === 'init') {
      const name = o._?.[1] ? String(o._[1]) : (o.name && o.name !== true ? String(o.name) : '');
      const res = initPack({
        name,
        target: o.path && o.path !== true ? String(o.path) : '',
        domain: o.domain && o.domain !== true ? String(o.domain) : 'operations',
        vcs: o.vcs && o.vcs !== true ? String(o.vcs).toLowerCase() : 'none',
        description: o.desc && o.desc !== true ? String(o.desc) : '',
        dryRun: !!o['dry-run'],
      });
      if (o.json) { console.log(JSON.stringify(res, null, 2)); return 0; }
      console.log(`${res.dryRun ? '[dry-run] ' : ''}Domain Pack oluşturuldu: ${res.name} (${res.id})`);
      console.log(`  Klasör : ${res.root}`);
      console.log(`  Alan   : ${res.domain} · VCS: ${res.vcs}`);
      console.log(`  Dosya  : ${res.files.length} adet`);
      console.log(`  Sonra  : keel pack verify "${res.root}"`);
      return 0;
    }
    if (sub === 'verify') {
      const target = o._?.[1] ? String(o._[1]) : (o.path && o.path !== true ? String(o.path) : process.cwd());
      const resolved = resolvePack(target);
      const dir = resolved ? resolved.root : path.resolve(target);
      const res = verifyPack(dir);
      if (o.json) { console.log(JSON.stringify(res, null, 2)); return res.fail ? 1 : 0; }
      console.log(`pack verify: ${res.root}`);
      for (const f of res.findings) console.log(`  [${f.severity}] ${f.id} ${f.message}${f.file ? `  → ${f.file}` : ''}`);
      console.log(`FAIL: ${res.fail}  WARN: ${res.warn}  → ${res.fail ? 'BAŞARISIZ' : 'TAMAM'}`);
      return res.fail ? 1 : 0;
    }
    console.error(`pack: bilinmeyen alt komut '${sub}' (list | init | verify)`);
    return 2;
  } catch (e) {
    console.error(`pack: ${e.message}`);
    return 2;
  }
}

export function runDeliverCli(o) {
  const root = o.root && o.root !== true ? path.resolve(String(o.root)) : process.cwd();
  try {
    if (o.list || o._?.[0] === 'list') {
      const items = listDeliveries(root);
      if (o.json) { console.log(JSON.stringify(items, null, 2)); return 0; }
      if (!items.length) { console.log('Henüz teslim kaydı yok. Eklemek için: keel deliver --summary "<özet>" --approved-by "<ad>"'); return 0; }
      for (const d of items) console.log(`  ${d.id} · ${d.at} · ${d.summary}${d.approvedBy ? ` (onay: ${d.approvedBy})` : ''}`);
      return 0;
    }
    const res = recordDelivery(root, {
      summary: o.summary && o.summary !== true ? String(o.summary) : (o._?.[0] ? String(o._[0]) : ''),
      approvedBy: o['approved-by'] && o['approved-by'] !== true ? String(o['approved-by']) : '',
      evidence: o.evidence && o.evidence !== true ? String(o.evidence) : '',
      instruction: o.instruction && o.instruction !== true ? String(o.instruction) : '',
    });
    if (o.json) { console.log(JSON.stringify(res, null, 2)); return 0; }
    console.log(`Teslim kaydedildi: ${res.id} — ${res.summary}${res.approvedBy ? ` (onay: ${res.approvedBy})` : ''}`);
    return 0;
  } catch (e) {
    console.error(`deliver: ${e.message}`);
    return 2;
  }
}
