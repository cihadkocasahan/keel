// release.test.mjs — dağıtım derlemesi standardı (ADR 0031): release-boyut skill'i temel pakette, stack skill'leri
// ona yönlendirir; conform Rust [profile.release] güvenli varsayılanı eksikse `release` bulgusu verir, verify'a girmez.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { conform, rustReleaseFindings } from '../scripts/lib/conform.mjs';

const kit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(kit, rel), 'utf8');
function withTmp(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'kit-rel-'));
  return Promise.resolve(fn(tmp)).finally(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}
const put = (root, rel, text) => { const f = path.join(root, rel); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, text); };
const PKG = '[package]\nname = "a"\nversion = "0.1.0"\n';
const SAFE = '\n[profile.release]\nlto = true\ncodegen-units = 1\nstrip = true\n';

test('Rust ikili crate: güvenli varsayılan eksikse bulgu, eksik anahtarlar tek tek yazılır', () => withTmp((root) => {
  put(root, 'Cargo.toml', PKG);
  put(root, 'src/main.rs', 'fn main() {}\n');
  let f = rustReleaseFindings(root);
  assert.equal(f.length, 1);
  assert.equal(f[0].kind, 'release');
  assert.match(f[0].message, /lto = true, codegen-units = 1, strip = true/);
  put(root, 'Cargo.toml', `${PKG}\n[profile.release]\nlto = "thin"\nstrip = "symbols"\n\n[dependencies]\nserde = "1"\n`);
  f = rustReleaseFindings(root);
  assert.match(f[0].message, /eksik: codegen-units = 1 —/, 'yalnız eksik olan anahtar');
  put(root, 'Cargo.toml', `${PKG}${SAFE}panic = "abort" # bedelli, kullanıcı seçti\n`);
  assert.deepEqual(rustReleaseFindings(root), []);
  put(root, 'Cargo.toml', `${PKG}\n[profile.release]\nlto = false\ncodegen-units = 1\nstrip = true\n`);
  assert.match(rustReleaseFindings(root)[0].message, /eksik: lto = true/, 'lto = false güvenli varsayılan sayılmaz');
}));

test('kütüphane crate atlanır; çalışma alanı ve Tauri denetlenir; CRLF dosya okunur', () => withTmp((root) => {
  put(root, 'Cargo.toml', PKG);
  put(root, 'src/lib.rs', '');
  assert.deepEqual(rustReleaseFindings(root), [], 'yalnız kütüphane');
  put(root, 'Cargo.toml', '[workspace]\nmembers = ["app"]\n');
  assert.equal(rustReleaseFindings(root).length, 1, 'çalışma alanı kökü');
  put(root, 'Cargo.toml', `[workspace]\r\nmembers = ["app"]\r\n${SAFE.replace(/\n/g, '\r\n')}`);
  assert.deepEqual(rustReleaseFindings(root), []);
}));

test('Tauri: profil src-tauri/Cargo.toml içinde aranır', () => withTmp((root) => {
  put(root, 'package.json', '{"name":"ui"}');
  put(root, 'src-tauri/Cargo.toml', PKG);
  assert.equal(rustReleaseFindings(root)[0].path, 'src-tauri/Cargo.toml');
  put(root, 'src-tauri/Cargo.toml', PKG + SAFE);
  assert.deepEqual(rustReleaseFindings(root), []);
}));

test('conform: release bulgusu verilir, conformSkip ile bilinçli olarak kapatılır; kit kökünde yok', () => withTmp((root) => {
  put(root, 'Cargo.toml', PKG);
  put(root, 'src/main.rs', 'fn main() {}\n');
  put(root, 'agent.config.json', JSON.stringify({ kind: 'project', name: 'a' }));
  assert.ok(conform(root).findings.some((f) => f.kind === 'release'));
  put(root, 'agent.config.json', JSON.stringify({ kind: 'project', name: 'a', conformSkip: ['release'] }));
  assert.ok(!conform(root).findings.some((f) => f.kind === 'release'));
  assert.ok(!conform(kit).findings.some((f) => f.kind === 'release'));
}));

test('kit: release-boyut temel pakette, kayıtlı, stack skill\'leri ona yönlendirir, bedelleri yazar', () => {
  const payload = JSON.parse(read('payload/payload.json'));
  assert.ok(payload.lite.packs.base.includes('release-boyut'));
  assert.match(read('.agents/rules/skills.rules'), /^release-boyut\tcapability\t/m);
  assert.match(read('skills/kit-akis/SKILL.md'), /`release-boyut`/);
  for (const s of ['rust-core', 'go-core', 'typescript-core', 'flutter-core', 'delphi-core']) assert.match(read(`skills/${s}/SKILL.md`), /release-boyut/, s);
  const skill = read('skills/release-boyut/SKILL.md');
  for (const k of ['codegen-units = 1', 'cargo bloat', 'panic = "abort"', 'catch_unwind', 'InvariantGlobalization', 'PublishTrimmed', '-trimpath', '--split-debug-info', 'nsis', 'UPX']) assert.ok(skill.includes(k), k);
});
