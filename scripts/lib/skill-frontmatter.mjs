// skill-frontmatter.mjs — SKILL.md başlığını açık Agent Skills standardına göre denetler ve dönüştürür.
// Standart (Claude Code, Codex, Antigravity, Kiro … aynı biçimi okur): üst düzeyde yalnız name, description,
// license, compatibility, metadata, allowed-tools. Keel’in sürüm ve kaynak alanları `metadata:` altında durur.
//   name         küçük harf, rakam ve tire; en çok 64 karakter; klasör adıyla aynı
//   description  boş değil, en çok 1024 karakter
export const ALLOWED_KEYS = Object.freeze(['name', 'description', 'license', 'compatibility', 'metadata', 'allowed-tools']);
export const KEEL_META_KEYS = Object.freeze(['version', 'updated', 'based_on']);
const NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// Başlık bloğunun satırları ve gövdenin başladığı indeks; başlık yoksa null.
function split(text) {
  const lines = text.split(/\r?\n/);
  if (lines[0] !== '---') return null;
  for (let i = 1; i < Math.min(lines.length, 80); i++) if (lines[i] === '---') return { lines, end: i };
  return null;
}

const unquote = (v) => v.trim().replace(/^"(.*)"$/s, '$1').replace(/^'(.*)'$/s, '$1');

// Üst düzey anahtar → ham değer (girintili alt satırlar üst anahtara aittir).
export function parseTopLevel(text) {
  const s = split(text);
  if (!s) return null;
  const out = {};
  for (let i = 1; i < s.end; i++) {
    const m = s.lines[i].match(/^([A-Za-z_][A-Za-z0-9_-]*):\s?(.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

// Standart denetimi: bulgu metinleri (boşsa uygun).
export function checkSkillFrontmatter(text, dirName) {
  const fm = parseTopLevel(text);
  if (!fm) return ['başlık (--- ... ---) yok'];
  const issues = [];
  const name = unquote(fm.name ?? '');
  const desc = unquote(fm.description ?? '');
  if (!name) issues.push('name yok');
  else {
    if (!NAME_RE.test(name) || name.length > 64) issues.push(`name standart dışı: "${name}" (küçük harf, rakam, tire; ≤64)`);
    if (dirName && name !== dirName) issues.push(`name klasör adıyla aynı değil: "${name}" ≠ "${dirName}"`);
  }
  if (!desc) issues.push('description yok');
  else if (desc.length > 1024) issues.push(`description ${desc.length} karakter (en çok 1024)`);
  const extra = Object.keys(fm).filter((k) => !ALLOWED_KEYS.includes(k));
  if (extra.length) issues.push(`standart dışı üst düzey alan: ${extra.join(', ')} → metadata: altına taşı`);
  return issues;
}

// Üst düzeydeki keel alanlarını (version, updated, based_on) metadata: altına taşır. Değişiklik yoksa aynı metni döner.
// Her satırın kendi satır sonu korunur (karışık CRLF/LF dosyada da yalnız başlık satırları değişir).
export function toStandardFrontmatter(text) {
  const raw = text.split(/(?<=\n)/);
  const bare = (l) => l.replace(/\r?\n$/, '');
  if (bare(raw[0] ?? '') !== '---') return text;
  let end = -1;
  for (let i = 1; i < Math.min(raw.length, 80); i++) if (bare(raw[i]) === '---') { end = i; break; }
  if (end < 0) return text;
  const eolOf = (l) => (l.endsWith('\r\n') ? '\r\n' : '\n');
  const eol = eolOf(raw[1] ?? raw[0]);
  const moved = [];
  const kept = [];
  for (const line of raw.slice(1, end)) {
    const m = bare(line).match(/^([A-Za-z_][A-Za-z0-9_-]*):\s?(.*)$/);
    if (m && KEEL_META_KEYS.includes(m[1])) moved.push(`  ${m[1]}: ${m[2]}`.trimEnd() + eol);
    else kept.push(line);
  }
  if (!moved.length) return text;
  const metaAt = kept.findIndex((l) => /^metadata:\s*$/.test(bare(l)));
  if (metaAt >= 0) {
    let j = metaAt + 1;
    while (j < kept.length && /^\s+\S/.test(bare(kept[j]))) j++;
    kept.splice(j, 0, ...moved);
  } else kept.push('metadata:' + eol, ...moved);
  return [raw[0], ...kept, ...raw.slice(end)].join('');
}
