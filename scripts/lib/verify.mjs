// verify.mjs — .agents/rules/audit.rules kurallarını uygular (scripts/verify.ps1 ile eşdeğer).
// Yalnız Node standart kütüphanesi; PowerShell gerekmez.
import { checkSkillFrontmatter } from './skill-frontmatter.mjs';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { checkBranches, untrackedFiles } from './branch.mjs';
import { buildGraph, checkGraph, GRAPH_PATH } from './graph.mjs';
import { blocking, describe, scanEncoding } from './encoding.mjs';
import { KEEL_ENV_VARS, readConfig } from './util.mjs';
import { committerStatus } from './committer.mjs';
import { scanI18n } from './i18n.mjs';
import { ignoreMatcher } from './gitignore.mjs';
import { isManagedMode, resolveWorkspace } from './harness.mjs';

// .agentwork: araç çalışma klasörü; worktrees/.qoder/samples: dış ajan iş ağacı ve örnek dokümanlar — denetim dışı.
const SKIP_DIRS = new Set(['.git', 'node_modules', '.answers', 'templates', '.agentwork', '.zwork', 'worktrees', '.qoder', 'samples']);
const CODE_SPAN = /`[^`]*`/g;
const ANCHOR = /<!--\s*@id:([A-Z0-9_]+)([^>]*)-->/g;

const read = (p) => readFileSync(p, 'utf8').replace(/^﻿/, '');
const lines = (t) => { const a = t.split(/\r\n|\r|\n/); if (a.length && a[a.length - 1] === '') a.pop(); return a; };
const isDir = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };

// Dizin ağacını gezer; bağlantıları (symlink/junction) izlemez.
// ignore(rel): köke göre yol alan dizin budama fonksiyonu (gitignore/verify.ignore);
// relRoot: ignore'un yol kökü (alt ağacı tararken kök geçilir).
function walk(base, { skip = null, filter = () => true, ignore = null, relRoot = null } = {}) {
  const out = [];
  const visit = (dir) => {
    let ents;
    try { ents = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    ents.sort((a, b) => a.name.localeCompare(b.name));
    for (const e of ents) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (skip && skip.has(e.name)) continue;
        if (ignore) {
          const rel = path.relative(relRoot || base, full).split(path.sep).join('/');
          if (ignore(rel)) continue;
        }
        visit(full);
      }
      else if (e.isFile() && filter(e.name, full)) out.push(full);
    }
  };
  if (isDir(base)) visit(base);
  return out;
}

export function parseRules(text) {
  const rules = [];
  for (const line of lines(text)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    const p = line.split('\t');
    if (p.length < 6) continue;
    rules.push({ id: p[0].trim(), severity: p[1].trim(), kind: p[2].trim(), arg1: p[3].trim(), arg2: p[4].trim(), message: p[5].trim() });
  }
  return rules;
}

export function verify(rootArg, { env = process.env } = {}) {
  const root = path.resolve(rootArg);
  const findings = [];
  const add = (severity, id, message, file) => findings.push({ severity, id, message, file: file || '' });
  const rel = (f) => path.relative(root, f);
  // .gitignore + .agents/verify.ignore: vendored/derleme/içerik ağaçları içerik
  // denetimlerinin (link, placeholder, i18n) dışında kalır; izleme ve kod
  // denetimleri (encoding, gizli) ağacın tamamını görür.
  const ignoreDir = ignoreMatcher(root);
  const mdFiles = () => walk(root, { skip: SKIP_DIRS, ignore: ignoreDir, relRoot: root, filter: (n) => n.toLowerCase().endsWith('.md') });
  // Üretilmiş dokümanlar: kök CONTEXT.md + docs/specs/research altındaki .md (verify.ps1 ile aynı kapsam).
  const generatedDocs = () => {
    const docs = [];
    const ctx = path.join(root, 'CONTEXT.md');
    if (existsSync(ctx)) docs.push(ctx);
    for (const f of walk(root, { skip: SKIP_DIRS, ignore: ignoreDir, relRoot: root, filter: (n) => n.toLowerCase().endsWith('.md') })) {
      if (/(^|[\\/])(docs|specs|research)([\\/]|$)/i.test(path.dirname(rel(f)))) docs.push(f);
    }
    return [...new Set(docs)];
  };

  const handlers = {
    'file-exists'(r, target) {
      if (!existsSync(target)) add(r.severity, r.id, r.message, r.arg1);
    },
    'heading-exists'(r, target) {
      if (!existsSync(target)) return add(r.severity, r.id, r.message + ' — dosya yok', r.arg1);
      if (!read(target).includes(r.arg2)) add(r.severity, r.id, `${r.message} (aranan: '${r.arg2}')`, r.arg1);
    },
    anchors(r, target) {
      for (const f of walk(target, { filter: (n) => n.toLowerCase().endsWith('.md') })) {
        if (!read(f).includes('@id:')) add(r.severity, r.id, r.message, path.basename(f));
      }
    },
    placeholders(r) {
      // Git'te izlenmeyen sohbet-özeti iskeletleri taslaktır (hook hazırlar, sahibi
      // doldurur); commit'lenmeden verify/close kapısını bloklamasın (Q-097).
      const drafts = untrackedFiles(root, 'docs/chats');
      for (const f of generatedDocs()) {
        if (drafts.has(f) && f.endsWith('-ozet.md')) continue;
        const scan = read(f).replace(CODE_SPAN, '');
        const hits = [];
        if (scan.includes('{{ANS:')) hits.push('{{ANS:...}}');
        if (scan.includes('(doldurulacak')) hits.push('(doldurulacak)');
        if (hits.length) add(r.severity, r.id, `${r.message} [${hits.join(', ')}]`, rel(f));
      }
    },
    'required-blocks'(r) {
      const docs = generatedDocs();
      for (const sub of ['skills', 'teams']) {
        docs.push(...walk(path.join(root, sub), { filter: (n) => n === 'SKILL.md' || n === 'TEAM.md' }));
      }
      for (const f of [...new Set(docs)]) {
        const scan = read(f).replace(CODE_SPAN, '');
        for (const m of scan.matchAll(ANCHOR)) {
          if (!m[2].includes('@required:true')) continue;
          const start = m.index + m[0].length;
          const end = scan.indexOf('<!-- @end -->', start);
          if (end < 0) continue;
          if (!scan.slice(start, end).trim()) add(r.severity, r.id, `${r.message} ('${m[1]}')`, rel(f));
        }
      }
    },
    'skill-description'(r) {
      let [min, max] = [30, 500];
      const parts = r.arg2 ? r.arg2.split(',') : [];
      if (parts.length === 2) { min = parseInt(parts[0], 10); max = parseInt(parts[1], 10); }
      for (const sub of ['skills', 'teams']) {
        for (const f of walk(path.join(root, sub), { filter: (n) => n === 'SKILL.md' })) {
          const m = read(f).match(/^description:[ \t]*(.+?)\r?$/im);
          const desc = m ? m[1].trim().replace(/^[ "]+|[ "]+$/g, '') : '';
          if (!desc) continue;
          if (desc.length < min || desc.length > max) add(r.severity, r.id, `${r.message} (${desc.length} karakter)`, rel(f));
        }
      }
    },
    'team-gates'(r) {
      for (const f of walk(path.join(root, 'teams'), { filter: (n) => n === 'TEAM.md' })) {
        const text = read(f);
        const s = text.indexOf('<!-- @id:GATES');
        if (s < 0) continue;
        const openEnd = text.indexOf('-->', s);
        if (openEnd < 0) continue;
        const end = text.indexOf('<!-- @end -->', openEnd);
        if (end < 0) continue;
        for (const line of text.slice(openEnd + 3, end).split(/\r?\n/)) {
          const t = line.trim();
          if (!t) continue;
          if (!(t.includes('→') && /`[^`]+`/.test(t))) {
            add(r.severity, r.id, `${r.message} (${rel(f)} → ${t.slice(0, 50)})`, rel(f));
          }
        }
      }
    },
    // Dal stratejisi (ADR 0017): künyedeki branchStrategy geçerli mi, depo dalları ona uyuyor mu. Keel kökünde atlanır.
    'branch-strategy'(r) {
      try { if (JSON.parse(read(path.join(root, 'agent.config.json'))).kind === 'keel') return; } catch { /* künyesiz kök */ }
      for (const f of checkBranches(root)) if (f.severity !== 'INFO') add(f.severity === 'FAIL' ? 'FAIL' : r.severity, r.id, `${r.message} — ${f.message}`, 'agent.config.json');
    },
    // Bağ haritası (ADR 0029): iş sırası, sprint, ADR, spec, plan, hikâye arasında olmayan kimliğe bağ FAIL;
    // Bayat .agents/graph.json verify'ı uyarıya düşürmez (ADR düzenlemesi sprint close / --strict'i kilitlemesin):
    // denetim haritayı her seferinde kaynaktan üretir; dosyayı checkpoint, queue, adr new ve sprint tazeler.
    'link-graph'(r) {
      let st;
      try { st = { graph: buildGraph(root) }; } catch (e) { return add('WARN', r.id, `${r.message} — harita üretilemedi: ${e.message}`, GRAPH_PATH); }
      const { fails } = checkGraph(st.graph); // tavsiyeler (warns) graph check'te: verify'ı ve sprint close'u kilitlemez
      for (const f of fails) add(r.severity, r.id, `${r.message} — ${f}`, GRAPH_PATH);
    },
    // Kodlama bütünlüğü (ADR 0030): UTF-8 olmayan, U+FFFD taşıyan, çift kodlanmış metin ve BOM'suz ASCII dışı .ps1.
    // Temel çizgideki eski borç (.agents/encoding-baseline.json, aynı içerik) sayılmaz; BOM bilgisi yalnız encoding komutunda.
    encoding(r) {
      let res;
      try { res = scanEncoding(root); } catch (e) { return add('WARN', r.id, `${r.message} — tarama yapılamadı: ${e.message}`); }
      for (const f of blocking(res.findings)) add(r.severity, r.id, `${r.message} — ${describe(f)}`, f.path);
    },
    // Commit kimliği (ADR 0034): etkin git kimliği ajan adı taşıyorsa uyar; eksik kimlik burada sayılmaz
    // (CI'da user.name olmayabilir; git commit zaten kendisi hata verir). Yalnız pozitif tespit.
    committer(r) {
      const st = committerStatus(root, { env });
      if (st.agent || st.envAgent) add(r.severity, r.id, `${r.message} — ${st.name || '?'} <${st.email || '?'}>`, '.git/config');
    },
    // i18n (Q-015): projede çeviri altyapısı (i18n/l10n/locale klasörü, .arb,
    // app_localizations, data-i18n vb.) varken UI kaynaklarındaki sabit metinler
    // WARN. Altyapı yoksa sessiz — her proje i18n kullanmak zorunda değil.
    // arg1: taranacak alt klasör ('.' = kök).
    i18n(r, target) {
      const scanRoot = target && existsSync(target) ? target : root;
      const res = scanI18n(scanRoot);
      if (!res.infra) return;
      for (const f of res.findings) add(r.severity, r.id, `${r.message} — ${f.message}`, f.file);
    },
    'skill-kinds'(r) {
      const rulesPath = path.join(root, '.agents/rules/skills.rules');
      if (!existsSync(rulesPath)) return add('WARN', r.id, r.message + ' — skills.rules yok', '.agents/rules/skills.rules');
      const map = new Map();
      for (const rf of [rulesPath, path.join(root, '.agents/rules/skills.local.rules')]) {
        if (!existsSync(rf)) continue;
        for (const line of lines(read(rf))) {
          if (!line.trim() || line.trimStart().startsWith('#')) continue;
          const p = line.split('\t');
          if (p.length >= 2) map.set(p[0].trim(), p[1].trim());
        }
      }
      const skillsDir = path.join(root, 'skills');
      if (!isDir(skillsDir)) return;
      for (const d of readdirSync(skillsDir, { withFileTypes: true }).filter((e) => e.isDirectory())) {
        if (!existsSync(path.join(skillsDir, d.name, 'SKILL.md'))) continue;
        const k = map.get(d.name) || '';
        if (k !== 'component' && k !== 'capability') add(r.severity, r.id, `${r.message} (${d.name})`, 'skills');
      }
      for (const slug of map.keys()) {
        if (!existsSync(path.join(skillsDir, slug))) add(r.severity, r.id, `${r.message} (satır var, skill yok: ${slug})`, '.agents/rules/skills.rules');
      }
    },
    links(r) {
      for (const f of mdFiles()) {
        for (const m of read(f).matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
          const link = m[1];
          if (/^(https?:|mailto:|#)/i.test(link)) continue;
          if (!/\.md(#|$)/i.test(link)) continue;
          if (!existsSync(path.join(path.dirname(f), link.split('#')[0]))) add(r.severity, r.id, `Kırık link: '${link}'`, rel(f));
        }
      }
    },
    parity(r) {
      const tplDir = path.join(root, 'templates');
      const schDir = path.join(root, '.agents/schemas');
      if (!isDir(tplDir)) return;
      const qmap = new Map();
      const tplToSchema = new Map();
      for (const sf of walk(schDir, { skip: new Set(readdirSync(schDir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)), filter: (n) => n.toLowerCase().endsWith('.json') })) {
        const base = path.basename(sf, path.extname(sf));
        const obj = JSON.parse(read(sf));
        qmap.set(base, (obj.questions || []).filter(Boolean).map((q) => String(q.id).toUpperCase()));
        const refs = [obj.template, ...((obj.outputs || []).filter(Boolean).map((o) => o.template))];
        for (const t of refs) {
          if (!t || !String(t).trim()) continue;
          const tb = path.basename(String(t), path.extname(String(t)));
          if (tb) tplToSchema.set(tb, base);
        }
      }
      for (const tf of readdirSync(tplDir, { withFileTypes: true }).filter((e) => e.isFile() && e.name.toLowerCase().endsWith('.md')).map((e) => e.name).sort()) {
        const base = path.basename(tf, '.md');
        const relT = 'templates/' + tf;
        const scan = read(path.join(tplDir, tf)).replace(CODE_SPAN, '');
        const schemaKey = tplToSchema.get(base) ?? (qmap.has(base) ? base : null);
        if (!schemaKey) { add('WARN', r.id, `${r.message} — '${base}' şeması yok`, relT); continue; }
        const known = qmap.get(schemaKey) || [];
        for (const m of scan.matchAll(/\{\{ANS:([A-Z0-9_]+)\}\}/g)) {
          if (!known.includes(m[1].toUpperCase())) add(r.severity, r.id, `Şemada sorusu yok: {{ANS:${m[1]}}}`, relT);
        }
        for (const m of scan.matchAll(ANCHOR)) {
          if (known.includes(m[1].toUpperCase()) || /@static:true/i.test(m[2])) continue;
          if (/@required:true/i.test(m[2])) add(r.severity, r.id, `Zorunlu blok '${m[1]}' için şemada soru yok`, relT);
          else add('WARN', r.id, `Opsiyonel blok '${m[1]}' için şema sorusu yok`, relT);
        }
      }
    },
    manifest(r) {
      const mf = path.join(root, 'agent.config.json');
      if (!existsSync(mf)) return add('WARN', r.id, r.message + ' — agent.config.json yok (init çalıştır)', 'agent.config.json');
      const m = JSON.parse(read(mf));
      for (const fld of ['kind', 'name', 'keelVersion']) {
        if (!String(m[fld] ?? '').trim()) add(r.severity, r.id, 'Kimlik kartı alanı boş: ' + fld, 'agent.config.json');
      }
      const vf = path.join(root, '.agents/VERSION');
      const keelVer = existsSync(vf) ? read(vf).trim() : '';
      if (keelVer && String(m.keelVersion ?? '') !== keelVer) {
        add('WARN', r.id, `Keel sürümü farklı: kart ${m.keelVersion ?? ''}, keel ${keelVer} → init çalıştır`, 'agent.config.json');
      }
      for (const t of [].concat(m.templates ?? [])) {
        if (!String(t ?? '').trim()) continue;
        if (!existsSync(path.join(root, 'templates', t + '.md'))) add(r.severity, r.id, 'Kartta yazan şablon yok: ' + t, 'agent.config.json');
      }
      for (const group of ['projects', 'keels']) {
        const g = path.join(root, group);
        if (!isDir(g)) continue;
        for (const d of readdirSync(g, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
          if (!existsSync(path.join(g, d, 'AGENTS.md'))) continue;
          const card = path.join(g, d, 'agent.config.json');
          const where = `${group}/${d}`;
          if (!existsSync(card)) { add('WARN', r.id, 'Alt klasörde kimlik kartı yok: ' + where, where); continue; }
          if (keelVer) {
            const subVer = String(JSON.parse(read(card)).keelVersion ?? '');
            if (subVer && subVer !== keelVer) add('WARN', r.id, `Kopya geride: ${where} kart ${subVer}, kök ${keelVer} → sync-keel çalıştır`, where + '/agent.config.json');
          }
        }
      }
    },
    frontmatter(r, target) {
      if (!existsSync(target)) return;
      for (const f of walk(target, { filter: (n) => n === 'SKILL.md' || n === 'TEAM.md' })) {
        const content = read(f);
        let ok = content.startsWith('---');
        if (ok) for (const k of r.arg2.split(',')) if (!content.includes(k.trim() + ':')) ok = false;
        if (ok) {
          const all = content.split(/\r?\n/);
          let fmEnd = 0;
          for (let i = 1; i < Math.min(all.length, 40); i++) if (all[i].trim() === '---') { fmEnd = i; break; }
          for (let i = 1; i < fmEnd; i++) if (/^[A-Za-z_]+:\s+-\s/.test(all[i])) { ok = false; break; }
          // YAML: çift tırnaklı description içinde kaçışsız " olamaz.
          const descLine = all.find((l) => /^description:/i.test(l));
          if (descLine) {
            const val = descLine.replace(/^description:\s*/i, '').trim();
            if (val.startsWith('"') && val.replace(/"+$/, '').slice(1).includes('"')) ok = false;
          }
        }
        if (!ok) add(r.severity, r.id, `${r.message} (beklenen alanlar: ${r.arg2})`, rel(f));
        // SKILL.md açık standarda uymalı (skill-frontmatter.mjs): name = klasör, uzunluklar, izinli üst düzey alanlar.
        if (ok && path.basename(f) === 'SKILL.md') {
          const issues = checkSkillFrontmatter(content, path.basename(path.dirname(f)));
          if (issues.length) add(r.severity, r.id, `SKILL.md açık standart dışı: ${issues.join('; ')}`, rel(f));
        }
      }
    },
    'ref-integrity'(r) {
      const cardPath = path.join(root, 'agent.config.json');
      if (existsSync(cardPath)) {
        try {
          const card = JSON.parse(read(cardPath));
          for (const out of [].concat(card.outputs ?? [])) {
            if (!String(out ?? '').trim()) continue;
            if (!existsSync(path.join(root, String(out)))) add(r.severity, r.id, 'Manifest çıktısı eksik: ' + out, 'agent.config.json');
          }
          const sk = String(card.sourceKeel ?? '').trim();
          if (sk) {
            const keelAt = (dir) => ['scripts/keel.mjs', 'scripts/init-project.ps1'].some((s) => existsSync(path.join(dir, s)));
            let ok = sk.startsWith('$') || existsSync(sk) || (Array.isArray(card.sourceKeels) && card.sourceKeels.some((d) => d && existsSync(String(d))));
            for (const k of KEEL_ENV_VARS) if (!ok && env[k]) ok = keelAt(env[k]);
            const home = env.USERPROFILE || env.HOME;
            if (!ok) { const cfg = readConfig({ env, ...(home ? { home } : {}) }); if (cfg?.keelDir) ok = keelAt(cfg.keelDir); }
            if (!ok && home) ok = keelAt(path.join(home, '.keel'));
            if (!ok) add('WARN', r.id, 'sourceKeel yolu erişilemiyor: ' + sk, 'agent.config.json');
          }
        } catch (e) {
          add(r.severity, r.id, 'agent.config.json okunamadı: ' + e.message, 'agent.config.json');
        }
      }
      if (existsSync(path.join(root, '.git'))) {
        let hp = '';
        try { hp = execFileSync('git', ['-C', root, 'config', '--get', 'core.hooksPath'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* ayarlı değil */ }
        if (hp) {
          const hookDir = path.isAbsolute(hp) ? hp : path.join(root, hp);
          if (!existsSync(path.join(hookDir, 'pre-commit'))) add(r.severity, r.id, `core.hooksPath='${hp}' ancak pre-commit yok`, hp + '/pre-commit');
        }
      }
    },
    'max-lines'(r, target) {
      if (!existsSync(target)) return;
      const max = parseInt(r.arg2, 10);
      if (!(max > 0)) return;
      const n = lines(read(target)).length;
      if (n > max) add(r.severity, r.id, `${r.arg1} cok uzun (${n}/${max} satir) - ${r.message}`, r.arg1);
    },
    // Ajanın okuduğu metinde var olmayan yol: ajan dosyayı arar, bulamaz, uydurur.
    // arg1: virgülle ayrık dosya/klasör (klasörde *.md taranır). Kod span'i ve link hedefi taranır.
    // Yalnız kök klasörle başlayan yollar ölçülür; <yer-tutucu>, joker ve "varsa/yoksa" geçen satırlar atlanır.
    'path-refs'(r) {
      const ROOTS = /^(scripts|skills|teams|templates|docs|tools|specs|\.agents|\.githooks|mcp|designer|research|projects|keels)\//;
      const runtime = r.arg2.split(',').map((s) => s.trim()).filter(Boolean);
      const files = [];
      for (const item of r.arg1.split(',').map((s) => s.trim()).filter(Boolean)) {
        const p = path.join(root, item);
        if (isDir(p)) files.push(...walk(p, { skip: SKIP_DIRS, ignore: ignoreDir, relRoot: root, filter: (n) => n.toLowerCase().endsWith('.md') }));
        else if (existsSync(p)) files.push(p);
      }
      for (const f of [...new Set(files)]) {
        const seen = new Set();
        for (const line of read(f).split(/\r?\n/)) {
          if (/\b(varsa|yoksa)\b/i.test(line)) continue;
          const tokens = [];
          for (const m of line.matchAll(/`([^`]+)`/g)) tokens.push(...m[1].split(/\s+/));
          for (const m of line.matchAll(/\]\(([^)\s]+)\)/g)) if (!/^(https?:|mailto:|#)/i.test(m[1])) tokens.push(m[1]);
          for (let tok of tokens) {
            tok = tok.replace(/\\/g, '/').replace(/^\.\//, '').replace(/[#?].*$/, '').replace(/[),.;:'"]+$/, '');
            if (!ROOTS.test(tok) || /[<>*{}$|]|NNN|XXX/.test(tok)) continue;
            if (runtime.some((p) => tok === p || tok.startsWith(p.endsWith('/') ? p : p + '/') || tok === p + '/')) continue;
            if (seen.has(tok)) continue;
            seen.add(tok);
            if (!existsSync(path.join(root, tok)) && !existsSync(path.join(path.dirname(f), tok))) {
              add(r.severity, r.id, `${r.message} (${tok})`, rel(f));
            }
          }
        }
      }
    },
    // Üretilmiş sözleşmede kaçış bozulması: kontrol karakteri veya açılmamış PowerShell değişkeni.
    // arg1: virgülle ayrık dosyalar (yoksa atlanır).
    'generated-integrity'(r) {
      for (const f of r.arg1.split(',').map((s) => s.trim()).filter(Boolean)) {
        const p = path.join(root, f);
        if (!existsSync(p)) continue;
        const t = read(p);
        const ctrl = t.match(/[\x00-\x08\x0B\x0C\x0E-\x1F]/);
        if (ctrl) {
          const line = t.slice(0, ctrl.index).split('\n').length;
          add(r.severity, r.id, `${r.message} (kontrol karakteri U+${ctrl[0].charCodeAt(0).toString(16).padStart(4, '0').toUpperCase()}, satır ${line})`, f);
        }
        const v = t.replace(CODE_SPAN, '').match(/\$\(\$[A-Za-z_]|\$\(@\{|\$(stackDisplay|topDirsLine|projProfile|slug|Name|Stack)\b/);
        if (v) add(r.severity, r.id, `${r.message} (açılmamış değişken: ${v[0]})`, f);
      }
    },
    // Agent Plugins uyumluluğu (spec 1.1.0): kökte plugin.json varsa paket spec'e göre doğrulanır.
    // plugin.json/mcp.json/hooks.json — kapalı alan kümeleri, $schema sürümü, ad kısıtları.
    // plugin.json yoksa sessiz (normal proje plugin paketi değildir). Spec bump'ında
    // PLUGIN_KNOWN ve aşağıdaki kurallar ekosistem taramasıyla birlikte güncellenir.
    'plugin-spec'(r) {
      const pj = path.join(root, 'plugin.json');
      if (!existsSync(pj)) return;
      const KNOWN = new Set(['1.1.0']);
      const SCH = /^https:\/\/agent-plugins\.org\/schemas\/(\d+\.\d+\.\d+)\/(plugin|mcp|hooks)\.schema\.json$/;
      const MANIFEST_FIELDS = new Set(['$schema', 'name', 'displayName', 'version', 'description', 'author', 'homepage', 'repository', 'license', 'privacyPolicyUrl', 'termsOfServiceUrl', 'keywords', 'extensions']);
      const AUTHOR_FIELDS = new Set(['name', 'email', 'url']);
      const CWD_RE = /^(\.\/|\$\{PLUGIN_ROOT\}(\/|$)|\$\{PLUGIN_DATA\}(\/|$))/;
      const j = (f) => { try { return JSON.parse(read(f)); } catch (e) { add('FAIL', r.id, `${r.message} — ${path.basename(f)} JSON bozuk: ${e.message}`, path.basename(f)); return null; } };
      const specOf = (obj, file, kind) => {
        const m = String(obj?.$schema ?? '').match(SCH);
        if (!m || m[2] !== kind) { add('FAIL', r.id, `${r.message} — ${file} $schema ${kind} şeması değil`, file); return ''; }
        if (!KNOWN.has(m[1])) add('WARN', r.id, `${r.message} — ${file} bilinmeyen spec sürümü ${m[1]} (bilinen: ${[...KNOWN].join(', ')}); ekosistem taraması ve doğrulama güncellemesi gerekir`, file);
        return m[1];
      };
      const man = j(pj);
      if (!man || typeof man !== 'object' || Array.isArray(man)) { if (man !== null) add('FAIL', r.id, `${r.message} — plugin.json kök nesne değil`, 'plugin.json'); return; }
      const manVer = specOf(man, 'plugin.json', 'plugin');
      const name = String(man.name ?? '');
      if (!name) add('FAIL', r.id, `${r.message} — plugin.json name eksik`, 'plugin.json');
      else if (name.length > 64 || !/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(name) || name.includes('--') || name.includes('..')) {
        add('FAIL', r.id, `${r.message} — plugin adı kısıt dışı: '${name}'`, 'plugin.json');
      }
      for (const k of Object.keys(man)) if (!MANIFEST_FIELDS.has(k)) add('WARN', r.id, `${r.message} — plugin.json bilinmeyen üst alan '${k}' (spec: yok sayılır)`, 'plugin.json');
      if (man.author && typeof man.author === 'object' && !Array.isArray(man.author)) {
        for (const k of Object.keys(man.author)) if (!AUTHOR_FIELDS.has(k)) add('FAIL', r.id, `${r.message} — author kapalı alan kümesi dışında: '${k}'`, 'plugin.json');
      } else if (man.author !== undefined) add('FAIL', r.id, `${r.message} — author nesne değil`, 'plugin.json');
      if (man.keywords !== undefined && (!Array.isArray(man.keywords) || man.keywords.some((k) => typeof k !== 'string'))) add('FAIL', r.id, `${r.message} — keywords string dizisi değil`, 'plugin.json');
      const vv = existsSync(path.join(root, '.agents/VERSION')) ? read(path.join(root, '.agents/VERSION')).trim() : '';
      if (man.version && vv && String(man.version) !== vv) add('WARN', r.id, `${r.message} — plugin.json version ${man.version}, .agents/VERSION ${vv} uyumsuz`, 'plugin.json');

      const mj = path.join(root, 'mcp.json');
      if (existsSync(mj)) {
        const mcp = j(mj);
        if (mcp && typeof mcp === 'object' && !Array.isArray(mcp)) {
          const mv = specOf(mcp, 'mcp.json', 'mcp');
          if (manVer && mv && mv !== manVer) add('FAIL', r.id, `${r.message} — mcp.json spec sürümü (${mv}) plugin.json (${manVer}) ile aynı olmalı`, 'mcp.json');
          const servers = mcp.mcpServers;
          if (!servers || typeof servers !== 'object' || Array.isArray(servers)) add('FAIL', r.id, `${r.message} — mcp.json mcpServers nesne değil`, 'mcp.json');
          else for (const [sid, s] of Object.entries(servers)) {
            const f = `mcp.json → ${sid}`;
            if (!s || typeof s !== 'object' || Array.isArray(s)) { add('FAIL', r.id, `${r.message} — ${f} nesne değil`, 'mcp.json'); continue; }
            const t = s.type;
            if (t === 'stdio') {
              for (const k of Object.keys(s)) if (!['type', 'command', 'args', 'env', 'cwd', 'extensions'].includes(k)) add('FAIL', r.id, `${r.message} — ${f} stdio kapalı alan dışı: '${k}'`, 'mcp.json');
              if (!String(s.command ?? '').trim()) add('FAIL', r.id, `${r.message} — ${f} command eksik`, 'mcp.json');
              if (s.args !== undefined && (!Array.isArray(s.args) || s.args.some((a) => typeof a !== 'string'))) add('FAIL', r.id, `${r.message} — ${f} args string dizisi değil`, 'mcp.json');
              if (s.env !== undefined) {
                if (!s.env || typeof s.env !== 'object' || Array.isArray(s.env)) add('FAIL', r.id, `${r.message} — ${f} env nesne değil`, 'mcp.json');
                else for (const [ek, ev] of Object.entries(s.env)) {
                  if (ek === 'PLUGIN_ROOT' || ek === 'PLUGIN_DATA') add('FAIL', r.id, `${r.message} — ${f} env '${ek}' rezerve (istemci sağlar)`, 'mcp.json');
                  else if (typeof ev !== 'string') add('FAIL', r.id, `${r.message} — ${f} env.${ek} string değil`, 'mcp.json');
                }
              }
              if (s.cwd !== undefined && (typeof s.cwd !== 'string' || !CWD_RE.test(s.cwd))) add('FAIL', r.id, `${r.message} — ${f} cwd plugin-relative/PLUGIN_* olmalı: '${s.cwd}'`, 'mcp.json');
            } else if (t === 'streamable-http' || t === 'sse') {
              for (const k of Object.keys(s)) if (!['type', 'url', 'headers', 'extensions'].includes(k)) add('FAIL', r.id, `${r.message} — ${f} ${t} kapalı alan dışı: '${k}'`, 'mcp.json');
              if (!String(s.url ?? '').trim()) add('FAIL', r.id, `${r.message} — ${f} url eksik`, 'mcp.json');
            } else add('FAIL', r.id, `${r.message} — ${f} bilinmeyen type: '${t}'`, 'mcp.json');
          }
        }
      }

      const hj = path.join(root, 'hooks.json');
      if (existsSync(hj)) {
        const hk = j(hj);
        if (hk && typeof hk === 'object' && !Array.isArray(hk)) {
          const hv = specOf(hk, 'hooks.json', 'hooks');
          if (manVer && hv && hv !== manVer) add('FAIL', r.id, `${r.message} — hooks.json spec sürümü (${hv}) plugin.json (${manVer}) ile aynı olmalı`, 'hooks.json');
          const extraTop = Object.keys(hk).filter((k) => !['$schema', 'hooks'].includes(k));
          for (const k of extraTop) add('FAIL', r.id, `${r.message} — hooks.json kapalı üst alan dışı: '${k}'`, 'hooks.json');
          const events = hk.hooks;
          if (!events || typeof events !== 'object' || Array.isArray(events)) add('FAIL', r.id, `${r.message} — hooks.json hooks nesne değil`, 'hooks.json');
          else for (const [ev, list] of Object.entries(events)) {
            if (!Array.isArray(list) || !list.length) { add('FAIL', r.id, `${r.message} — hooks.${ev} boş olmayan dizi olmalı`, 'hooks.json'); continue; }
            for (const [i, h] of list.entries()) {
              const f = `hooks.json → ${ev}[${i}]`;
              if (!h || typeof h !== 'object' || Array.isArray(h)) { add('FAIL', r.id, `${r.message} — ${f} nesne değil`, 'hooks.json'); continue; }
              for (const k of Object.keys(h)) if (!['command', 'args', 'extensions'].includes(k)) add('FAIL', r.id, `${r.message} — ${f} kapalı alan dışı: '${k}'`, 'hooks.json');
              const cmd = String(h.command ?? '');
              if (!cmd.trim()) add('FAIL', r.id, `${r.message} — ${f} command eksik`, 'hooks.json');
              else if (/\s/.test(cmd)) add('WARN', r.id, `${r.message} — ${f} command tek token olmalı (shell string değil): '${cmd}'`, 'hooks.json');
              if (h.args !== undefined && (!Array.isArray(h.args) || h.args.some((a) => typeof a !== 'string'))) add('FAIL', r.id, `${r.message} — ${f} args string dizisi değil`, 'hooks.json');
            }
          }
        }
      }
    },
  };

  const ws = resolveWorkspace(root, env);
  const rulesPath = path.join(root, '.agents/rules/audit.rules');
  if (isManagedMode(ws.mode) && !existsSync(rulesPath)) {
    // Harness (thin / attached) projede motor dosyaları repoda yoktur; yalnız geçerli kurallar çalışır.
    const managedRules = [
      ...(ws.mode === 'thin' ? [
        { id: 'R01', severity: 'FAIL', kind: 'file-exists', arg1: 'AGENTS.md', arg2: '', message: 'Ajan giriş sözleşmesi (AGENTS.md) yok.' },
        { id: 'R02', severity: 'FAIL', kind: 'file-exists', arg1: 'CONTEXT.md', arg2: '', message: 'Canlı durum dosyası (CONTEXT.md) yok.' },
        { id: 'R11', severity: 'WARN', kind: 'heading-exists', arg1: 'CONTEXT.md', arg2: 'Son güncelleme:', message: 'CONTEXT.md tazelik damgası yok.' },
      ] : []),
      { id: 'R08', severity: 'FAIL', kind: 'placeholders', arg1: '.', arg2: '', message: 'Üretilmiş dokümanda çözülmemiş placeholder kaldı.' },
      { id: 'R09', severity: 'FAIL', kind: 'links', arg1: '.', arg2: '', message: 'Kırık göreli markdown linki var.' },
      { id: 'R19', severity: 'FAIL', kind: 'required-blocks', arg1: '.', arg2: '', message: 'Zorunlu blok (@required:true) boş kaldı.' },
      { id: 'R36', severity: 'FAIL', kind: 'encoding', arg1: '.', arg2: '', message: 'Kodlama bozuk (ADR 0030).' },
      ...(ws.vcs !== 'none' ? [{ id: 'R37', severity: 'WARN', kind: 'committer', arg1: '', arg2: '', message: 'Commit kimliği ajan adı taşıyor (ADR 0034).' }] : []),
    ];
    // Domain Pack kendi audit.rules dosyasını taşıyorsa onu da uygula
    const packRulesPath = ws.packRoot ? path.join(ws.packRoot, 'rules', 'audit.rules') : '';
    const extraRules = packRulesPath && existsSync(packRulesPath) ? parseRules(read(packRulesPath)) : [];
    const seenIds = new Set(managedRules.map((x) => x.id));
    for (const r of [...managedRules, ...extraRules.filter((x) => !seenIds.has(x.id))]) {
      const target = r.arg1 ? (path.isAbsolute(r.arg1) ? r.arg1 : path.join(root, r.arg1)) : '';
      const h = handlers[r.kind];
      if (h) h(r, target);
    }
  } else if (!existsSync(rulesPath)) {
    add('FAIL', 'R00', 'audit.rules bulunamadı, denetim yapılamaz.', '.agents/rules/audit.rules');
  } else {
    for (const r of parseRules(read(rulesPath))) {
      const target = r.arg1 ? (path.isAbsolute(r.arg1) ? r.arg1 : path.join(root, r.arg1)) : '';
      const h = handlers[r.kind];
      if (h) h(r, target);
      else add('WARN', r.id, 'Bilinmeyen kural türü: ' + r.kind);
    }
  }
  const fail = findings.filter((f) => f.severity === 'FAIL').length;
  return { root, findings, fail, warn: findings.length - fail };
}

export function formatFinding(f) {
  return `[${f.severity}] ${f.id} ${f.message}${f.file ? '  → ' + f.file : ''}`;
}

// CLI: çıktı ve çıkış kodu verify.ps1 ile aynıdır (0 TAMAM, 1 BAŞARISIZ).
export function runVerifyCli({ root, strict = false, compact = false, log = console.log } = {}) {
  const color = process.stdout.isTTY && !process.env.NO_COLOR;
  const paint = (c, s) => (color ? `\x1b[${c}m${s}\x1b[0m` : s);
  const res = verify(root);
  if (!compact) { log(''); log(paint(36, 'verify: ' + res.root)); }
  for (const f of res.findings) log(paint(f.severity === 'FAIL' ? 31 : 33, formatFinding(f)));
  if (compact && res.fail === 0 && res.warn === 0) { log(paint(32, 'verify: TAMAM (0 FAIL, 0 WARN) - ' + res.root)); return 0; }
  log('');
  log(paint(90, '────────────────────────────────'));
  log(`FAIL: ${res.fail}    WARN: ${res.warn}`);
  if (res.fail > 0) { log(paint(31, 'Sonuç: BAŞARISIZ')); return 1; }
  if (strict && res.warn > 0) { log(paint(31, 'Sonuç: BAŞARISIZ (-Strict: WARN kapatılmadı)')); return 1; }
  log(paint(32, 'Sonuç: TAMAM'));
  return 0;
}
