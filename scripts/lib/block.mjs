// block.mjs — AGENTS.md içindeki yönetilen blok (ADR 0016): Keel’in yazdığı kısım
// `<!-- keel:begin ... -->` ile `<!-- keel:end -->` arasıdır; dışı projenindir. Metin payload/lite/agents-block.md.tpl.
// begin işareti öznitelik taşıyabilir (thin/attached: profile, version, id, pack, vcs — ADR 0053).
import { readFileSync } from 'node:fs';
import path from 'node:path';

export const KEEL_BEGIN = '<!-- keel:begin -->';
export const KEEL_END = '<!-- keel:end -->';
// Eski ad: kit dönemi projelerin AGENTS.md'si kit:begin/kit:end taşır; bulunur, yenisiyle değiştirirken yeni işarete geçer.
export const LEGACY_BEGIN = '<!-- kit:begin -->';
export const LEGACY_END = '<!-- kit:end -->';

const MARKS = [
  [/<!--\s*keel:begin(?:\s[^>]*)?-->/g, /<!--\s*keel:end\s*-->/g],
  [/<!--\s*kit:begin(?:\s[^>]*)?-->/g, /<!--\s*kit:end\s*-->/g],
];

// İşaretler dahil blok metni (LF).
export function keelBlock(keelRoot) {
  const body = readFileSync(path.join(keelRoot, 'payload', 'lite', 'agents-block.md.tpl'), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n').trimEnd();
  return `${KEEL_BEGIN}\n${body}\n${KEEL_END}`;
}

// Metindeki bloğu bulur: { begin, end, inner } veya null. begin öznitelik alabilir; işaret sayısı
// birden fazlaysa ya da end begin'den önceyse hata.
export function findBlock(text) {
  let found = null;
  for (const [beginRe, endRe] of MARKS) {
    const begins = [...text.matchAll(beginRe)];
    const ends = [...text.matchAll(endRe)];
    if (!begins.length && !ends.length) continue;
    const b = begins[0], e = ends[0];
    if (begins.length !== 1 || ends.length !== 1 || !e || e.index < b.index) {
      throw new Error('AGENTS.md yönetilen blok işaretleri bozuk (tek keel:begin, ardından tek keel:end olmalı)');
    }
    if (found) throw new Error('AGENTS.md içinde birden çok yönetilen blok işareti var');
    found = { begin: b.index, end: e.index + e[0].length, inner: text.slice(b.index, e.index + e[0].length) };
  }
  return found;
}

// Bloğu yenisiyle değiştirir; dosyanın satır sonu (CRLF/LF) korunur. Blok yoksa null.
export function replaceBlock(text, block) {
  const found = findBlock(text);
  if (!found) return null;
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  return text.slice(0, found.begin) + block.replace(/\n/g, eol) + text.slice(found.end);
}

// Blok içeriğinin satır sonundan bağımsız karşılaştırma biçimi.
export const normalizeBlock = (s) => s.replace(/\r\n/g, '\n');
