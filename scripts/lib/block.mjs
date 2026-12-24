// block.mjs — AGENTS.md içindeki yönetilen blok (ADR 0016): Keel’in yazdığı kısım
// `<!-- keel:begin -->` ile `<!-- keel:end -->` arasıdır; dışı projenindir. Metin payload/lite/agents-block.md.tpl.
import { readFileSync } from 'node:fs';
import path from 'node:path';

export const KEEL_BEGIN = '<!-- keel:begin -->';
export const KEEL_END = '<!-- keel:end -->';
// Eski ad: kit dönemi projelerin AGENTS.md'si kit:begin/kit:end taşır; bulunur, yenisiyle değiştirirken yeni işarete geçer.
export const LEGACY_BEGIN = '<!-- kit:begin -->';
export const LEGACY_END = '<!-- kit:end -->';

// İşaretler dahil blok metni (LF).
export function keelBlock(keelRoot) {
  const body = readFileSync(path.join(keelRoot, 'payload', 'lite', 'agents-block.md.tpl'), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n').trimEnd();
  return `${KEEL_BEGIN}\n${body}\n${KEEL_END}`;
}

// Metindeki bloğu bulur: { begin, end, inner } veya null. İşaret sayısı birden fazlaysa hata.
export function findBlock(text) {
  const pairs = [[KEEL_BEGIN, KEEL_END], [LEGACY_BEGIN, LEGACY_END]];
  let found = null;
  for (const [beginMark, endMark] of pairs) {
    const b = text.indexOf(beginMark);
    const e = text.indexOf(endMark);
    if (b < 0 && e < 0) continue;
    if (b < 0 || e < 0 || e < b || text.indexOf(beginMark, b + 1) >= 0 || text.indexOf(endMark, e + 1) >= 0) {
      throw new Error('AGENTS.md yönetilen blok işaretleri bozuk (tek keel:begin, ardından tek keel:end olmalı)');
    }
    if (found) throw new Error('AGENTS.md içinde birden çok yönetilen blok işareti var');
    found = { begin: b, end: e + endMark.length, inner: text.slice(b, e + endMark.length) };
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
