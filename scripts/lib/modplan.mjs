// modplan.mjs — çalışma modu kararı (Q-010, orchestration §1). Karar ajanın
// muhakemesine bırakılmaz: keel deterministik kuralla verir — plandaki bağımsız
// kapsam sayısı, dosya çakışması, alt ajan araç kaydı. open raporu ve talimat
// defteri aynı kararı gösterir; hangi ajan gelirse gelsin sonuç aynıdır.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

// Görev/plan metnindeki dosya yolu belirteçleri: src/a/b.ts, docs/spec.md, ./x/y.py …
const PATH_RE = /(?:^|[\s`'"(\[])(\.{0,2}\/)?((?:[\w@-]+\/)+[\w@.-]+\.(?:tsx?|jsx?|mjs|cjs|rs|py|dart|kt|kts|java|swift|go|cs|csproj|cpp|cc|cxx|c|h|hpp|rb|php|vue|svelte|html?|css|scss|sass|less|sql|sh|bash|ps1|ya?ml|json|toml|ini|md|txt|csv|xml|gradle|proto))(?![\w/.-])/g;
const BULLET_RE = /^\s*(?:[-*•]|\d{1,2}[.)])\s+(\S.*)$/;

const one = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const clip = (s, n = 60) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

// Alt ajan araç kaydı: yalnız adaptörde doğrulanmış runtime 'var' sayılır
// (.agents/adapters/*); diğerleri "doğrulanmadı" → seri. KEEL_SUBAGENT=var|yok zorlar.
export function subagentCapability(env = process.env, root = '') {
  const forced = String(env.KEEL_SUBAGENT ?? '').trim().toLowerCase();
  if (forced === 'var' || forced === '1' || forced === 'yes') return 'var';
  if (forced === 'yok' || forced === '0' || forced === 'no') return 'yok';
  if (env.CLAUDECODE === '1') return 'var'; // adapters/claude-code.md: Agent aracı
  if (root && existsSync(path.join(root, '.agents/adapters/claude-code.md')) && env.CLAUDECODE) return 'var';
  return 'yok';
}

// Plan metnini bağımsız parçalara böler. Deterministik:
//   - ≥2 madde işaretli satır → her satır bir parça
//   - değilse dosya yollarının üst klasörleri (ilk segment) → her biri bir kapsam
//   - ikisi de yoksa tek parça
// Aynı dosya iki parçadaysa çakışma → seri (paralel yazım güvenli değil).
export function planParts(text) {
  const lines = String(text ?? '').split(/\r?\n/);
  const bullets = lines.map((l) => BULLET_RE.exec(l)).filter(Boolean).map((m) => one(m[1])).filter(Boolean);
  const files = [];
  for (const m of String(text ?? '').matchAll(PATH_RE)) files.push(m[2]);
  const scopes = [...new Set(files.map((f) => f.split('/')[0]))];

  let parts;
  if (bullets.length >= 2) parts = bullets.map((b) => ({ label: clip(b), files: files.filter((f) => b.includes(f)) }));
  else if (scopes.length >= 2) parts = scopes.map((s) => ({ label: s + '/', files: files.filter((f) => f.split('/')[0] === s) }));
  else parts = [{ label: one(text).slice(0, 60) || 'tek iş', files }];

  // Dosya → parça indeksi; bir dosya birden çok parçadaysa çakışma.
  const owner = new Map();
  const conflicts = new Set();
  parts.forEach((p, i) => {
    for (const f of new Set(p.files)) {
      if (owner.has(f) && owner.get(f) !== i) conflicts.add(f);
      else owner.set(f, i);
    }
  });
  return { parts, scopes, conflicts: [...conflicts] };
}

// Karar: { mod, effective, parts, reason, capability, conflicts, source }
//   mod       : kuralın önerdiği mod ('tek-ajan' | 'subagent')
//   effective : araç kaydı sonrası fiilî mod ('alt ajan yok, seri' → 'tek-ajan')
export function decideMode({ task = '', env = process.env, root = '', stage = '' } = {}) {
  const { parts, conflicts } = planParts(task);
  const capability = subagentCapability(env, root);
  const multi = parts.length >= 2;
  const stageNote = stage ? ` [aşama: ${stage}]` : '';

  if (!multi) {
    return { mod: 'tek-ajan', effective: 'tek-ajan', parts: parts.map((p) => p.label), reason: `tek kapsam${stageNote}`, capability, conflicts };
  }
  if (conflicts.length) {
    return {
      mod: 'tek-ajan', effective: 'tek-ajan', parts: parts.map((p) => p.label),
      reason: `dosya çakışması (${conflicts.slice(0, 3).join(', ')}${conflicts.length > 3 ? ', …' : ''}) → paralel yazım güvenli değil${stageNote}`,
      capability, conflicts,
    };
  }
  const mod = 'subagent';
  const reason = `${parts.length} bağımsız parça${stageNote}`;
  if (capability !== 'var') {
    return { mod, effective: 'tek-ajan', parts: parts.map((p) => p.label), reason: `${reason}; alt ajan yok, seri`, capability, conflicts };
  }
  return { mod, effective: 'subagent', parts: parts.map((p) => p.label), reason, capability, conflicts };
}
