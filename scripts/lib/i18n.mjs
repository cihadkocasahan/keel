// i18n.mjs — i18n altyapısı olan projelerde UI kaynaklarındaki sabit (hardcoded)
// metinleri bulur; verify 'i18n' kuralı bunu WARN olarak raporlar (Q-015).
// Yalnız Node standart kütüphanesi. Seviye: dosya başına tek özet bulgu.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { ignoreMatcher } from './gitignore.mjs';

// verify.mjs SKIP_DIRS + derleme/bağımlılık artıkları.
const SKIP_DIRS = new Set([
  '.git', 'node_modules', '.answers', 'templates', '.agentwork', '.zwork', 'worktrees',
  '.qoder', 'samples', 'dist', 'build', 'out', 'target', '.dart_tool', 'coverage',
  '.next', '.nuxt', '.output', '.gradle', 'Pods', 'DerivedData', 'vendor', '__pycache__',
  '.venv', 'venv', 'docs-site', '_site', 'design', 'references',
]);
// Test/örnek/mock veri — oradaki metinler ürün metni değil.
const SKIP_PATH = /(^|[\\/])(__tests__|tests?|e2e|spec|specs|fixtures?|mocks?|examples?|samples?|storyboards?|\.storybook)([\\/]|$)/i;
const SKIP_FILE = /\.(test|spec)\.[tj]sx?$|_test\.dart$|\.min\.js$|\.map$|\.d\.ts$|\.g\.dart$|\.freezed\.dart$|\.pb\.dart$|mock-i18n\.js$|app_localizations[^/\\]*\.dart$/i;

// Altyapı işaretleri: dizin adları ve dosya adları (içerik taraması yok, ucuz).
const I18N_DIRS = new Set(['i18n', 'l10n', 'locales', 'locale', 'lang', 'langs', 'translations', 'i18next', 'intl', 'messages']);
const I18N_FILE = /(^|[\\/])(app_localizations[^/\\]*\.dart|.*\.arb|.*\.ftl|.*\.po|.*\.pot|.*\.strings|usei18n\.[tj]sx?|i18n\.[tj]sx?|i18next\.[tj]sx?|mock-i18n\.js)$/i;

// UI metni sayılan ad öbekleri (nesne anahtarı: '...' biçimi).
const KEYS = 'title|label|placeholder|tooltip|message|confirmText|cancelText|okText|yesText|noText|helperText|hintText|errorText|emptyText|loadingText|description|header|subtitle|subtext|caption|contentDescription|ariaLabel';
const ATTRS = 'placeholder|title|alt|aria-label|data-toast';
const MAX_PER_FILE = 12;

const isDir = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };

function collect(root) {
  const files = [];
  let infra = false;
  // .gitignore + .agents/verify.ignore: vendored/içerik ağaçları i18n taraması
  // dışında (verify.mjs ile aynı kural; desenler tarama köküne göredir).
  const ignoreDir = ignoreMatcher(root);
  const visit = (dir, rel) => {
    let ents;
    try { ents = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    ents.sort((a, b) => a.name.localeCompare(b.name));
    for (const e of ents) {
      const full = path.join(dir, e.name);
      const r = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) {
        if (e.name.startsWith('.') || SKIP_DIRS.has(e.name) || SKIP_PATH.test(r) || ignoreDir(r)) continue;
        if (I18N_DIRS.has(e.name.toLowerCase())) infra = true;
        visit(full, r);
      } else if (e.isFile()) {
        if (I18N_FILE.test(r)) infra = true;
        if (!SKIP_FILE.test(r) && !SKIP_PATH.test(r)) files.push({ path: full, rel: r });
      }
    }
  };
  visit(root, '');
  return { infra, files };
}

// Aday metin: görünür harf içermeli, çok kısa/uzun olmamalı, anahtar/yol/şablon
// biçiminde olmamalı.
function uiText(s) {
  const t = String(s).trim();
  if (t.length < 2 || t.length > 160) return null;
  // Yalnız interpolasyon/format dizisi ('${x}', '$count', '%s') → görünür sabit metin yok.
  const lit = t.replace(/\$\{[^}]*\}|\$[A-Za-z_]\w*|%\([^)]+\)[#0\- +]*\d*(?:\.\d+)?[sdifcoxX%]|%[#0\- +]*\d*(?:\.\d+)?[sdifcoxX%]/g, '');
  if (!/\p{L}/u.test(lit)) return null;
  if (/^&[a-z#0-9]+;?$/i.test(t) || /^(&[a-z#0-9]+;\s*)+$/i.test(t)) return null; // yalnız entity
  if (/^(https?:|mailto:|tel:|data:|javascript:|\/\/|\/|\.\/|\.\.\/|#|assets?\/|package:|res:|@[a-z]|[a-z][a-z0-9+.-]*:\/\/)/i.test(t)) return null;
  if (/^\{\{?[\s\S]*\}?\}$/.test(t) || /^\$\{/.test(t)) return null; // {expr}, {{x}}, ${x}
  if (/^[%$#@!^&*+=~|\\[\]{}()<>?,;:`"']+$/.test(t)) return null; // sembol
  if (/^[a-z0-9]+([._\-/][a-z0-9]+)+$/i.test(t)) return null; // anahtar/yol biçimi (common.save, assets/x, tr-TR)
  return t;
}

// JS/TSX tarafında JSX metni ve özniteliklerdeki kaçışlar.
const DENY_TEXT = /[;={}"'`\\]/;

function scanJsxLike(text, hits, rel) {
  const lines = text.split('\n');
  let inJsxText = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // JSX/HTML öznitelik literalleri: placeholder="..." title='...'
    for (const m of line.matchAll(new RegExp(`\\b(${ATTRS})\\s*=\\s*"([^"{}\\n]*)"`, 'g'))) {
      const v = uiText(m[2]);
      if (v) hits.push({ line: i + 1, text: v });
    }
    for (const m of line.matchAll(new RegExp(`\\b(${ATTRS})\\s*=\\s*'([^'{}\\n]*)'`, 'g'))) {
      const v = uiText(m[2]);
      if (v) hits.push({ line: i + 1, text: v });
    }
    // Nesne anahtarı literalleri: title: "..." / label: '...'
    for (const m of line.matchAll(new RegExp(`\\b(${KEYS})\\s*:\\s*"([^"\\\\\\n]*)"`, 'g'))) {
      const v = uiText(m[2]);
      if (v) hits.push({ line: i + 1, text: v });
    }
    for (const m of line.matchAll(new RegExp(`\\b(${KEYS})\\s*:\\s*'([^'\\\\\\n]*)'`, 'g'))) {
      const v = uiText(m[2]);
      if (v) hits.push({ line: i + 1, text: v });
    }
    // JSX metin düğümleri: >metin<
    for (const m of line.matchAll(/>([^<>{}]+)</g)) {
      const before = m.index > 0 ? line[m.index - 1] : '';
      if (before && !/[\w"')\]]/.test(before)) continue; // =>, a > b gibi kod karşılaştırması
      const raw = m[1];
      if (DENY_TEXT.test(raw)) continue;
      const v = uiText(raw);
      if (v) hits.push({ line: i + 1, text: v });
    }
    // Çok satırlı JSX metni: <div>\n  Metin\n</div> — önceki anlamlı satır
    // açılış etiketiyle bitiyorsa ve satır kod karakteri taşımıyorsa metindir.
    const t = line.trim();
    if (inJsxText) {
      if (t.includes('<') || t.includes('{') || t.includes('}')) inJsxText = false;
      else if (t && /\p{L}/u.test(t) && !DENY_TEXT.test(t)) {
        const v = uiText(t);
        if (v) hits.push({ line: i + 1, text: v });
      }
    }
    if (!inJsxText && />\s*$/.test(line) && !/<\//.test(line)) {
      const gt = line.lastIndexOf('>');
      const before = gt > 0 ? line[gt - 1] : '';
      if (/[\w"')\]]/.test(before) && !line.trimEnd().endsWith('/>') && !line.trimEnd().endsWith('=>')) inJsxText = true;
    }
    // Bare çağrılar: alert('...') toast("...") confirm('...')
    for (const m of line.matchAll(/\b(alert|confirm|prompt|toast|snackbar)\(\s*(['"])((?:\\.|(?!\2)[^\\\n])*)\2/g)) {
      const v = uiText(m[3]);
      if (v) hits.push({ line: i + 1, text: v });
    }
  }
}

// HTML: >metin< düğümleri + öznitelikler; data-i18n* olan öğeler muaf.
// content: yorumlar boşluğa çevrilmiş tam dosya metni (satır no korunur).
function tagHasI18n(content, idx) {
  const lt = content.lastIndexOf('<', idx);
  if (lt < 0) return false;
  const next = content[lt + 1];
  if (!next || !/[A-Za-z]/.test(next)) return false;
  const gt = content.indexOf('>', idx);
  if (gt < 0) return false;
  return /\bdata-i18n(-[a-z]+)?\s*=/.test(content.slice(lt, gt));
}

function scanHtml(content, hits, rel) {
  const clean = content.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
  const lineOf = (idx) => clean.slice(0, idx).split('\n').length;
  // Metin düğümleri
  for (const m of clean.matchAll(/>([^<>{}]+)</g)) {
    const before = m.index > 0 ? clean[m.index - 1] : '';
    if (before && !/[\w"')\]]/.test(before)) continue;
    const raw = m[1];
    if (DENY_TEXT.test(raw)) continue;
    const v = uiText(raw);
    if (v && !tagHasI18n(clean, m.index)) hits.push({ line: lineOf(m.index), text: v });
  }
  // Öznitelik literalleri (data-i18n-ph/title karşılığı olanlar muaf)
  for (const m of clean.matchAll(new RegExp(`\\b(${ATTRS})\\s*=\\s*"([^"{}\\n]*)"`, 'g'))) {
    const v = uiText(m[2]);
    if (!v) continue;
    const attr = m[1];
    if (tagHasI18n(clean, m.index)) continue;
    // data-i18n-* özel karşılıkları
    const lt = clean.lastIndexOf('<', m.index);
    const gt = clean.indexOf('>', m.index);
    const tag = lt >= 0 && gt > lt ? clean.slice(lt, gt) : '';
    if ((attr === 'placeholder' && /data-i18n-ph\s*=/.test(tag)) ||
        (attr === 'title' && /data-i18n-title\s*=/.test(tag))) continue;
    hits.push({ line: lineOf(m.index), text: v });
  }
  // Script içi JS: nesne anahtarı + bare çağrılar (satır bazlı)
  const lines = clean.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const m of line.matchAll(new RegExp(`\\b(${KEYS})\\s*:\\s*"([^"\\\\\\n]*)"`, 'g'))) {
      const v = uiText(m[2]);
      if (v) hits.push({ line: i + 1, text: v });
    }
    for (const m of line.matchAll(new RegExp(`\\b(${KEYS})\\s*:\\s*'([^'\\\\\\n]*)'`, 'g'))) {
      const v = uiText(m[2]);
      if (v) hits.push({ line: i + 1, text: v });
    }
    for (const m of line.matchAll(/\b(alert|confirm|prompt|toast|snackbar)\(\s*(['"])((?:\\.|(?!\2)[^\\\n])*)\2/g)) {
      const v = uiText(m[3]);
      if (v) hits.push({ line: i + 1, text: v });
    }
  }
}

// Dart/Flutter: Text('...') + etiket anahtarları.
function scanDart(text, hits) {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const m of line.matchAll(/\bText\(\s*(['"])((?:\\.|(?!\1)[^\\\n])*)\1/g)) {
      const v = uiText(m[2]);
      if (v) hits.push({ line: i + 1, text: v });
    }
    for (const m of line.matchAll(new RegExp(`\\b(${KEYS})\\s*:\\s*'((?:\\\\.|(?!')[^\\\\\\n])*)'`, 'g'))) {
      const v = uiText(m[2]);
      if (v) hits.push({ line: i + 1, text: v });
    }
  }
}

// Kotlin/Compose: Text("...") + contentDescription.
function scanKotlin(text, hits) {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const m of line.matchAll(/\bText\(\s*"((?:\\.|[^"\\\n])*)"/g)) {
      const v = uiText(m[1]);
      if (v) hits.push({ line: i + 1, text: v });
    }
    for (const m of line.matchAll(/\bcontentDescription\s*=\s*"((?:\\.|[^"\\\n])*)"/g)) {
      const v = uiText(m[1]);
      if (v) hits.push({ line: i + 1, text: v });
    }
  }
}

const SCANNERS = {
  '.tsx': scanJsxLike, '.jsx': scanJsxLike,
  '.ts': (t, h) => scanJsxLike(t, h), '.js': (t, h) => scanJsxLike(t, h),
  '.html': (t, h) => scanHtml(t, h), '.htm': (t, h) => scanHtml(t, h),
  '.dart': scanDart, '.kt': scanKotlin,
};
// .ts/.js'de JSX metin deseni (>x<) çok FP üretir; yalnız öznitelik/anahtar/çağrı
// desenlerini uygula. Ayrım için scanJsxLike'a mod gerekir — basitlik adına
// .ts/.js için ayrı hafif tarayıcı:
function scanScript(text, hits) {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const m of line.matchAll(new RegExp(`\\b(${ATTRS})\\s*=\\s*"([^"{}\\n]*)"`, 'g'))) {
      const v = uiText(m[2]);
      if (v) hits.push({ line: i + 1, text: v });
    }
    for (const m of line.matchAll(new RegExp(`\\b(${KEYS})\\s*:\\s*"([^"\\\\\\n]*)"`, 'g'))) {
      const v = uiText(m[2]);
      if (v) hits.push({ line: i + 1, text: v });
    }
    for (const m of line.matchAll(new RegExp(`\\b(${KEYS})\\s*:\\s*'([^'\\\\\\n]*)'`, 'g'))) {
      const v = uiText(m[2]);
      if (v) hits.push({ line: i + 1, text: v });
    }
    for (const m of line.matchAll(/\b(alert|confirm|prompt|toast|snackbar)\(\s*(['"])((?:\\.|(?!\2)[^\\\n])*)\2/g)) {
      const v = uiText(m[3]);
      if (v) hits.push({ line: i + 1, text: v });
    }
  }
}
SCANNERS['.ts'] = scanScript;
SCANNERS['.js'] = scanScript;

// Dosya başına tek bulgu: "N sabit metin" + ilk örnekler.
export function scanI18n(root) {
  const { infra, files } = collect(root);
  if (!infra) return { infra: false, findings: [] };
  const findings = [];
  for (const f of files) {
    const scan = SCANNERS[path.extname(f.path).toLowerCase()];
    if (!scan) continue;
    let text;
    try { text = readFileSync(f.path, 'utf8'); } catch { continue; }
    if (text.includes(String.fromCharCode(0xFFFD))) continue; // bozuk karakter (ikili)
    const hits = [];
    if (f.path.toLowerCase().endsWith('.html') || f.path.toLowerCase().endsWith('.htm')) scanHtml(text, hits, f.rel);
    else scan(text, hits, f.rel);
    if (!hits.length) continue;
    const uniq = [...new Map(hits.map((h) => [h.line + ':' + h.text, h])).values()];
    const shown = uniq.slice(0, 3).map((h) => `'${h.text.length > 40 ? h.text.slice(0, 40) + '…' : h.text}' @${h.line}`).join(', ');
    const more = uniq.length > 3 ? ` (+${uniq.length - 3})` : '';
    findings.push({ file: f.rel, message: `${uniq.length} sabit UI metni — ${shown}${more}`, count: uniq.length });
  }
  return { infra: true, findings };
}
