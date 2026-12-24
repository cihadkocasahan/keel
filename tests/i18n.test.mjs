// i18n.test.mjs — verify 'i18n' kuralı (Q-015): i18n altyapısı olan projelerde
// UI kaynaklarındaki sabit metinler WARN; altyapı yoksa sessiz.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scanI18n } from '../scripts/lib/i18n.mjs';
import { verify } from '../scripts/lib/verify.mjs';

function tmp() {
  const d = mkdtempSync(path.join(os.tmpdir(), 'keel-i18n-'));
  return { d, done: () => rmSync(d, { recursive: true, force: true }) };
}
const put = (d, rel, text) => { const p = path.join(d, rel); mkdirSync(path.dirname(p), { recursive: true }); writeFileSync(p, text, 'utf8'); };

test('altyapı yoksa sessiz', () => {
  const { d, done } = tmp();
  try {
    put(d, 'src/app.ts', 'const x = 1;');
    const r = scanI18n(d);
    assert.equal(r.infra, false);
    assert.equal(r.findings.length, 0);
  } finally { done(); }
});

test('tsx: JSX metni, öznitelik ve nesne anahtarı yakalanır; t() çağrısı yakalanmaz', () => {
  const { d, done } = tmp();
  try {
    put(d, 'i18n/tr.json', '{"save":"Kaydet"}');
    put(d, 'src/App.tsx', [
      'export function App() {',
      '  const t = (k) => k;',
      '  return (',
      '    <div>',
      '      <h1>Kontrol Merkezi</h1>',
      '      <input placeholder="Ara..." />',
      '      <button title="Kaydet">{t(\'save\')}</button>',
      '      <p>{t(\'nav.overview\')}</p>',
      '    </div>',
      '  );',
      '}',
    ].join('\n'));
    const r = scanI18n(d);
    assert.equal(r.infra, true);
    assert.equal(r.findings.length, 1);
    const msg = r.findings[0].message;
    assert.match(msg, /sabit UI metni/);
    assert.match(msg, /Kontrol Merkezi/);
    assert.match(msg, /Ara/);
    assert.doesNotMatch(msg, /nav\.overview/);
  } finally { done(); }
});

test('tsx: çok satırlı JSX metni yakalanır', () => {
  const { d, done } = tmp();
  try {
    put(d, 'ui/i18n/en.json', '{}');
    put(d, 'ui/src/X.tsx', '<div>\n  \n  Oturumlar bekliyor\n</div>\nconst a = b > c ? 1 : 2;');
    const r = scanI18n(d);
    assert.equal(r.findings.length, 1);
    assert.match(r.findings[0].message, /Oturumlar bekliyor/);
  } finally { done(); }
});

test('html: data-i18n olan öğe muaf, olmayan metin yakalanır', () => {
  const { d, done } = tmp();
  try {
    put(d, 'static/i18n/tr.json', '{}');
    put(d, 'static/index.html', [
      '<html><body>',
      '<button data-i18n="common.save">Kaydet</button>',
      '<button>Sil</button>',
      '<input placeholder="Ara veya komut">',
      '<input placeholder="Ara" data-i18n-ph="nav.search">',
      '</body></html>',
    ].join('\n'));
    const r = scanI18n(d);
    assert.equal(r.findings.length, 1);
    const msg = r.findings[0].message;
    assert.match(msg, /Sil/);
    assert.match(msg, /komut/);
    assert.doesNotMatch(msg, /Kaydet|placeholder.*data/i);
  } finally { done(); }
});

test('dart: Text() yakalanır, interpolasyon ve AppLocalizations yakalanmaz', () => {
  const { d, done } = tmp();
  try {
    put(d, 'lib/l10n/app_tr.arb', '{}');
    put(d, 'lib/a.dart', [
      "Text('Kaydet')",
      "Text('\$count')",
      "Text('\${l.title}')",
      "Text(AppLocalizations.of(context)!.save)",
      "Text('common.save')", // anahtar biçimi — sayılmaz
    ].join('\n'));
    const r = scanI18n(d);
    assert.equal(r.findings.length, 1);
    const msg = r.findings[0].message;
    assert.match(msg, /Kaydet/);
    assert.doesNotMatch(msg, /count|l\.title|common\.save/);
  } finally { done(); }
});

test('verify: i18n kuralı WARN üretir, altyapısız projede sessiz', () => {
  const { d, done } = tmp();
  try {
    // Minimal verify ortamı: audit.rules + gerekli FAIL dosyaları
    put(d, '.agents/rules/audit.rules', 'R38\tWARN\ti18n\t.\t\ti18n altyapısı varken sabit metin.\n');
    put(d, 'AGENTS.md', '# x');
    put(d, 'CONTEXT.md', '# x');
    put(d, '.agents/workflows/lifecycle.md', '# x');
    put(d, '.agents/rules/terminology.md', '# x');
    put(d, 'i18n/en.json', '{}');
    put(d, 'src/App.tsx', '<div>Merhaba Dünya</div>');
    const res = verify(d);
    const i18n = res.findings.filter((f) => f.id === 'R38');
    assert.equal(i18n.length, 1);
    assert.equal(i18n[0].severity, 'WARN');
    assert.match(i18n[0].message, /Merhaba Dünya/);
  } finally { done(); }
});
