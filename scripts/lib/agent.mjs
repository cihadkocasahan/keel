// agent.mjs — Q-011 (ADR 0033 SPR-003): runtime alt ajan tanımı üretimi.
// `keel.mjs agent new "<ad>"` adaptöre göre yazar: Claude Code → .claude/agents/<ad>.md;
// diğer runtime'larda mekanizma adaptör dosyasında tanımlıysa ona göre, yoksa yalnız yetenek kaydı.
// Üretilen her tanım .agents/capabilities.json'a 'uretimde' kaydıyla girer.
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { readText, slugify, writeAtomic } from './util.mjs';
import { addCapability, setCapabilityStatus } from './capabilities.mjs';

const read = (p) => { try { return readText(p); } catch { return ''; } };
const isDir = (p) => { try { return readdirSync(p); } catch { return null; } };

// Platform çıkarımı: env işareti ya da .claude dizini. Adaptör dosyası varlığı kanıt değildir
// (her lite projede bulunur); emin değilsek dosya yazmayız, --runtime ile açıkça verilir.
export function agentRuntime(root, { env = process.env } = {}) {
  if (env.CLAUDECODE === '1' || existsSync(path.join(root, '.claude'))) return 'claude-code';
  return '';
}

// Claude Code alt ajan şablonu: name/description/tools frontmatter + orkestrasyon sözleşmesi.
export function agentFileBody({ name, desc, scope = '', verify = '' }) {
  return `---
name: ${name}
description: ${desc || name}
tools: Read, Grep, Glob, Bash, Edit, Write
---

Sen ${name} alt ajanısın. ${desc || 'Projede verilen alt görevi bağımsız yürütürsün.'}

Kurallar:
- Önce \`AGENTS.md\` ve \`.agents/workflows/orchestration.md\` §2.9'u oku; kapsam ve kabul ölçütü oradaki sözleşmeye uyar.
- Yalnız sana verilen dosya/klasör kapsamına yaz; kapsam dışı değişiklik yapma.
- Bitirmeden doğrulama komutunu koş: \`${verify || '<proje doğrulama komutu — ör. node scripts/keel.mjs verify>'}\`.
${scope ? `- Kapsam: ${scope}\n` : ''}- Bulguları ve yaptıklarını kısa raporla; karar gerekiyorsa tahmin etme, dur ve sor.
`;
}

export function runAgentCli({ root, args = [], env = process.env, log = console.log, err = console.error } = {}) {
  const [cmd, nameRaw, ...rest] = args.map(String);
  if (cmd !== 'new' || !nameRaw) {
    err('kullanım: keel.mjs agent new "<ad>" [--desc "<açıklama>"] [--scope "<yollar>"] [--verify "<komut>"] [--runtime claude-code]');
    return 2;
  }
  const opt = (k) => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] ?? '' : ''; };
  const name = slugify(nameRaw);
  if (!nameRaw?.trim() || (name === 'x' && !/^[a-z0-9]$/i.test(nameRaw.trim()))) { err('agent new: geçerli ad gerekli'); return 2; }
  const desc = opt('--desc');
  const scope = opt('--scope');
  const verify = opt('--verify');
  const runtime = opt('--runtime') || agentRuntime(root, { env });

  if (runtime === 'claude-code') {
    const dir = path.join(root, '.claude/agents');
    mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${name}.md`);
    if (existsSync(file)) { err(`agent new: ${file} zaten var — ezmek için dosyayı sil`); return 1; }
    writeAtomic(file, agentFileBody({ name, desc, scope, verify }));
    log(`yazıldı: .claude/agents/${name}.md`);
  } else {
    log(`runtime '${runtime || 'bilinmiyor'}' için alt ajan dosya biçimi adaptörde tanımlı değil — yetenek kaydı düşülüyor.`);
    log('Tanım için .agents/adapters/<runtime>.md dosyasına bak; Claude Code için --runtime claude-code ver.');
  }

  const r = addCapability(root, {
    kind: 'agent', name, why: desc || 'runtime alt ajan tanımı', evidence: runtime === 'claude-code' ? `.claude/agents/${name}.md` : `runtime=${runtime || '?'}`,
    source: 'uretim', status: runtime === 'claude-code' ? 'uretimde' : 'onerildi',
  });
  if (runtime === 'claude-code') setCapabilityStatus(root, r.entry.id, 'uretimde', { kind: 'agent' });
  log(`capability: ${r.duplicate ? 'zaten kayıtlı' : r.entry.id} (${r.entry.status})`);
  return 0;
}
