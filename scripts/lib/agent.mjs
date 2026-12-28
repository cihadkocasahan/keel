// agent.mjs — Q-011 (ADR 0033 SPR-003) + Q-086: runtime alt ajan tanımı üretimi.
// `keel.mjs agent new "<ad>"` adaptöre göre yazar:
//   claude-code → .claude/agents/<ad>.md · devin → .devin/agents/<ad>.md ·
//   kiro → .kiro/agents/<ad>.md · antigravity → .agents/agents/<ad>.md;
// mekanizması olmayan runtime'da (codex vb.) yalnız yetenek kaydı.
// --role <rol> .agents/roles/<rol>.md sözleşmesini ajanın davranış bölümüne enjekte eder.
// Üretilen her tanım .agents/capabilities.json'a 'uretimde' kaydıyla girer.
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readText, slugify, writeAtomic } from './util.mjs';
import { addCapability, setCapabilityStatus } from './capabilities.mjs';

const ENGINE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => { try { return readText(p); } catch { return ''; } };
const isDir = (p) => { try { return readdirSync(p); } catch { return null; } };

// Platform çıkarımı: env işareti ya da runtime dizini. Adaptör dosyası varlığı kanıt değildir
// (her lite projede bulunur); emin değilsek dosya yazmayız, --runtime ile açıkça verilir.
export function agentRuntime(root, { env = process.env } = {}) {
  if (env.CLAUDECODE === '1' || existsSync(path.join(root, '.claude'))) return 'claude-code';
  if (existsSync(path.join(root, '.devin'))) return 'devin';
  if (existsSync(path.join(root, '.kiro'))) return 'kiro';
  if (existsSync(path.join(root, '.agents', 'agents'))) return 'antigravity';
  return '';
}

// Rol sözleşmesi: proje .agents/roles/ öncelikli, yoksa motorunki (thin/attached projeler,
// ADR 0053). Bulunamazsa '' döner — çağıran hata verir.
export function roleBody(root, role, { engineRoot = ENGINE_ROOT } = {}) {
  const slug = slugify(String(role ?? ''));
  if (!slug) return '';
  for (const base of [path.join(root, '.agents', 'roles'), path.join(engineRoot, '.agents', 'roles')]) {
    const body = read(path.join(base, `${slug}.md`));
    if (body) return body.replace(/^﻿/, '').trim();
  }
  return '';
}

const roleSection = (role, body) => (role && body ? `\n## Rol: ${role}\n\n${body}\n` : '');

// Claude Code alt ajan şablonu: name/description/tools frontmatter + orkestrasyon sözleşmesi.
export function agentFileBody({ name, desc, scope = '', verify = '', role = '', roleText = '' }) {
  return `---
name: ${name}
description: ${desc || name}
tools: Read, Grep, Glob, Bash, Edit, Write
---

Sen ${name} alt ajanısın. ${desc || 'Projede verilen alt görevi bağımsız yürütürsün.'}
${roleSection(role, roleText)}
Kurallar:
- Önce \`AGENTS.md\` ve \`.agents/workflows/orchestration.md\` §2.9'u oku; kapsam ve kabul ölçütü oradaki sözleşmeye uyar.
- Yalnız sana verilen dosya/klasör kapsamına yaz; kapsam dışı değişiklik yapma.
- Bitirmeden doğrulama komutunu koş: \`${verify || '<proje doğrulama komutu — ör. node scripts/keel.mjs verify>'}\`.
${scope ? `- Kapsam: ${scope}\n` : ''}- Bulguları ve yaptıklarını kısa raporla; karar gerekiyorsa tahmin etme, dur ve sor.
`;
}

// Devin alt ajan şablonu: name/description/allowed-tools/max-nesting frontmatter (deneysel biçim).
export function devinAgentFileBody({ name, desc, scope = '', verify = '', role = '', roleText = '' }) {
  return `---
name: ${name}
description: ${desc || name}
allowed-tools:
  - read
  - grep
  - glob
  - exec
max-nesting: 2
---

Sen ${name} alt ajanısın. ${desc || 'Projede verilen alt görevi bağımsız yürütürsün.'}
${roleSection(role, roleText)}
Kurallar:
- Önce \`AGENTS.md\` ve \`.agents/workflows/orchestration.md\` §2.9'u oku; kapsam ve kabul ölçütü oradaki sözleşmeye uyar.
- Yalnız sana verilen dosya/klasör kapsamına yaz; kapsam dışı değişiklik yapma.
- Bitirmeden doğrulama komutunu koş: \`${verify || '<proje doğrulama komutu — ör. node scripts/keel.mjs verify>'}\`.
${scope ? `- Kapsam: ${scope}\n` : ''}- Bulguları ve yaptıklarını kısa raporla; karar gerekiyorsa tahmin etme, dur ve sor.
`;
}

// Kiro alt ajan şablonu: name/description/tools frontmatter + gövde prompt.
export function kiroAgentFileBody({ name, desc, scope = '', verify = '', role = '', roleText = '' }) {
  return `---
name: ${name}
description: ${desc || name}
tools: read, write, shell
---

Sen ${name} alt ajanısın. ${desc || 'Projede verilen alt görevi bağımsız yürütürsün.'}
${roleSection(role, roleText)}
Kurallar:
- Önce \`AGENTS.md\` ve \`.agents/workflows/orchestration.md\` §2.9'u oku; kapsam ve kabul ölçütü oradaki sözleşmeye uyar.
- Yalnız sana verilen dosya/klasör kapsamına yaz; kapsam dışı değişiklik yapma.
- Bitirmeden doğrulama komutunu koş: \`${verify || '<proje doğrulama komutu — ör. node scripts/keel.mjs verify>'}\`.
${scope ? `- Kapsam: ${scope}\n` : ''}- Bulguları ve yaptıklarını kısa raporla; karar gerekiyorsa tahmin etme, dur ve sor.
`;
}

// Antigravity alt ajan şablonu: name/description/tools/subagent frontmatter + gövde.
export function antigravityAgentFileBody({ name, desc, scope = '', verify = '', role = '', roleText = '' }) {
  return `---
name: ${name}
description: ${desc || name}
tools:
  - read_file
  - write_file
  - run_command
subagent: true
mainAgent: false
---

Sen ${name} alt ajanısın. ${desc || 'Projede verilen alt görevi bağımsız yürütürsün.'}
${roleSection(role, roleText)}
Kurallar:
- Önce \`AGENTS.md\` ve \`.agents/workflows/orchestration.md\` §2.9'u oku; kapsam ve kabul ölçütü oradaki sözleşmeye uyar.
- Yalnız sana verilen dosya/klasör kapsamına yaz; kapsam dışı değişiklik yapma.
- Bitirmeden doğrulama komutunu koş: \`${verify || '<proje doğrulama komutu — ör. node scripts/keel.mjs verify>'}\`.
${scope ? `- Kapsam: ${scope}\n` : ''}- Bulguları ve yaptıklarını kısa raporla; karar gerekiyorsa tahmin etme, dur ve sor.
`;
}

// Runtime → { dir, body, evidence } eşlemesi; null = dosya mekanizması yok.
const RUNTIMES = {
  'claude-code': { dir: '.claude/agents', body: agentFileBody },
  'devin': { dir: '.devin/agents', body: devinAgentFileBody },
  'kiro': { dir: '.kiro/agents', body: kiroAgentFileBody },
  'antigravity': { dir: '.agents/agents', body: antigravityAgentFileBody },
};

export function runAgentCli({ root, args = [], env = process.env, log = console.log, err = console.error } = {}) {
  const [cmd, nameRaw, ...rest] = args.map(String);
  if (cmd !== 'new' || !nameRaw) {
    err('kullanım: keel.mjs agent new "<ad>" [--desc "<açıklama>"] [--scope "<yollar>"] [--verify "<komut>"] [--role <rol>] [--runtime claude-code|devin|kiro|antigravity]');
    return 2;
  }
  const opt = (k) => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] ?? '' : ''; };
  const name = slugify(nameRaw);
  if (!nameRaw?.trim() || (name === 'x' && !/^[a-z0-9]$/i.test(nameRaw.trim()))) { err('agent new: geçerli ad gerekli'); return 2; }
  const desc = opt('--desc');
  const scope = opt('--scope');
  const verify = opt('--verify');
  const role = slugify(opt('--role'));
  const runtime = opt('--runtime') || agentRuntime(root, { env });

  let roleText = '';
  if (role) {
    roleText = roleBody(root, role);
    if (!roleText) { err(`agent new: rol bulunamadı — .agents/roles/${role}.md (proje ya da motor)`); return 2; }
  }

  const spec = RUNTIMES[runtime];
  if (spec) {
    const dir = path.join(root, spec.dir);
    mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${name}.md`);
    if (existsSync(file)) { err(`agent new: ${file} zaten var — ezmek için dosyayı sil`); return 1; }
    writeAtomic(file, spec.body({ name, desc, scope, verify, role, roleText }));
    log(`yazıldı: ${spec.dir}/${name}.md`);
  } else {
    log(`runtime '${runtime || 'bilinmiyor'}' için alt ajan dosya mekanizması yok — yetenek kaydı düşülüyor.`);
    log('Desteklenen: claude-code, devin, kiro, antigravity (--runtime ile açıkça verilebilir).');
  }

  const r = addCapability(root, {
    kind: 'agent', name, why: desc || 'runtime alt ajan tanımı',
    evidence: spec ? `${spec.dir}/${name}.md${role ? `; rol=${role}` : ''}` : `runtime=${runtime || '?'}${role ? `; rol=${role}` : ''}`,
    source: 'uretim', status: spec ? 'uretimde' : 'onerildi',
  });
  if (spec) setCapabilityStatus(root, r.entry.id, 'uretimde', { kind: 'agent' });
  log(`capability: ${r.duplicate ? 'zaten kayıtlı' : r.entry.id} (${r.entry.status})`);
  return 0;
}
