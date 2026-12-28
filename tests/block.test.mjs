// block.test.mjs — AGENTS.md yönetilen blok işaretleri (block.mjs): öznitelikli keel:begin (ADR 0053 thin/attached).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findBlock, replaceBlock } from '../scripts/lib/block.mjs';

test('findBlock: öznitelikli keel:begin thin profil işaretini tanır', () => {
  const text = 'önce\n<!-- keel:begin profile=thin version=0.59.0 id=ornek pack=ops vcs=git -->\n# Blok\n<!-- keel:end -->\nsonra\n';
  const f = findBlock(text);
  assert.ok(f);
  assert.ok(f.inner.startsWith('<!-- keel:begin profile=thin'));
  assert.ok(f.inner.endsWith('<!-- keel:end -->'));
});

test('findBlock: işaretsiz, kit ve bozuk durumlar', () => {
  assert.ok(findBlock('a\n<!-- keel:begin -->\nx\n<!-- keel:end -->\n'));
  assert.ok(findBlock('a\n<!-- kit:begin v=1 -->\nx\n<!-- kit:end -->\n'));
  assert.equal(findBlock('temiz metin'), null);
  assert.throws(() => findBlock('<!-- keel:begin -->\nx\n<!-- keel:begin -->\ny\n<!-- keel:end -->'), /bozuk|birden çok/);
  assert.throws(() => findBlock('x\n<!-- keel:end -->\n'), /bozuk/);
  assert.throws(() => findBlock('<!-- keel:begin -->\nx\n'), /bozuk/);
});

test('replaceBlock: öznitelikli blok yenisiyle değişir, dış metin korunur', () => {
  const text = 'başlık\n<!-- keel:begin profile=thin id=x -->\nESKİ\n<!-- keel:end -->\nkuyruk\n';
  const out = replaceBlock(text, '<!-- keel:begin -->\nYENİ\n<!-- keel:end -->');
  assert.equal(out, 'başlık\n<!-- keel:begin -->\nYENİ\n<!-- keel:end -->\nkuyruk\n');
});
