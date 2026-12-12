// block.mjs — AGENTS.md içindeki yönetilen blok (ADR 0016): kitin yazdığı kısım
// `<!-- kit:begin -->` ile `<!-- kit:end -->` arasıdır; dışı projenindir. Metin payload/lite/agents-block.md.tpl.
import { readFileSync } from 'node:fs';
import path from 'node:path';

export const KIT_BEGIN = '<!-- kit:begin -->';
export const KIT_END = '<!-- kit:end -->';

// İşaretler dahil blok metni (LF).
export function kitBlock(kitRoot) {
  const body = readFileSync(path.join(kitRoot, 'payload', 'lite', 'agents-block.md.tpl'), 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n').trimEnd();
  return `${KIT_BEGIN}\n${body}\n${KIT_END}`;
}

// Metindeki bloğu bulur: { begin, end, inner } veya null. İşaret sayısı birden fazlaysa hata.
export function findBlock(text) {
  const b = text.indexOf(KIT_BEGIN);
  const e = text.indexOf(KIT_END);
  if (b < 0 && e < 0) return null;
  if (b < 0 || e < 0 || e < b || text.indexOf(KIT_BEGIN, b + 1) >= 0 || text.indexOf(KIT_END, e + 1) >= 0) {
    throw new Error('AGENTS.md yönetilen blok işaretleri bozuk (tek kit:begin, ardından tek kit:end olmalı)');
  }
  return { begin: b, end: e + KIT_END.length, inner: text.slice(b, e + KIT_END.length) };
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
