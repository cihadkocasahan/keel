// util.mjs — Node araçlarının paylaştığı küçük yardımcılar (projeye de taşınır).
import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const readText = (p) => readFileSync(p, 'utf8').replace(/^﻿/, '');
const pad = (n, w = 2) => String(n).padStart(w, '0');
// Yerel saat: PowerShell (Get-Date).ToString('yyyy-MM-dd') ve ToString('s') ile aynı biçim.
export const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const isoLocal = (d = new Date()) => `${today(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
export const stamp = (d = new Date()) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;

// _lib.ps1 → ConvertTo-Slug ile aynı kural.
export function slugify(text) {
  const map = { 'ı': 'i', 'İ': 'i', 'ş': 's', 'Ş': 's', 'ğ': 'g', 'Ğ': 'g', 'ü': 'u', 'Ü': 'u', 'ö': 'o', 'Ö': 'o', 'ç': 'c', 'Ç': 'c' };
  const t = String(text).replace(/[ıİşŞğĞüÜöÖçÇ]/g, (c) => map[c]);
  // .NET ToCharArray UTF-16 birimi gezer: BMP dışı karakter iki tire üretir, sonra tek tireye iner.
  let out = '';
  for (const ch of t.split('')) out += /[A-Za-z0-9]/.test(ch) ? ch.toLowerCase() : '-';
  return out.replace(/-{2,}/g, '-').replace(/^-+|-+$/g, '').toLowerCase();
}

// Dosyayı yarım bırakmadan yazar (önce geçici dosya, sonra yer değiştirme; rename mevcut dosyayı değiştirir).
export function writeAtomic(file, text) {
  const temp = `${file}.${randomUUID().replace(/-/g, '')}.tmp`;
  try { writeFileSync(temp, text); renameSync(temp, file); }
  finally { rmSync(temp, { force: true }); }
}

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

// Proje başına makine çapında kilit (oturum kaydı ve checkpoint aynı anda yazmasın).
// PowerShell'deki adlandırılmış Mutex'in karşılığı: geçici klasörde tek bir dizin.
export function withProjectLock(root, fn, { timeoutMs = 30000, staleMs = 120000 } = {}) {
  let key = path.resolve(root);
  if (path.sep === '\\') key = key.toUpperCase();
  const dir = path.join(os.tmpdir(), 'agent-kit-' + createHash('sha256').update(key).digest('hex').slice(0, 32) + '.lock');
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try { mkdirSync(dir); break; }
    catch (e) {
      if (e.code !== 'EEXIST') throw e;
      try { if (Date.now() - statSync(dir).mtimeMs > staleMs) { rmSync(dir, { recursive: true, force: true }); continue; } } catch { continue; }
      if (Date.now() > deadline) throw new Error('Oturum kaydı meşgul. İşlemi yeniden deneyin.');
      sleep(50);
    }
  }
  try { return fn(); } finally { rmSync(dir, { recursive: true, force: true }); }
}

// Henüz Node'a taşınmamış bir PowerShell betiğini çalıştırır (Windows PowerShell, yoksa pwsh).
// Dönüş: { status, missing } — missing, iki kabuk da bulunamadıysa true.
export function runPowerShell(file, args = [], opts = {}) {
  for (const shell of ['powershell', 'pwsh']) {
    const r = spawnSync(shell, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file, ...args], { stdio: 'inherit', ...opts });
    if (r.error?.code === 'ENOENT') continue;
    return { status: r.status ?? 1, missing: false };
  }
  return { status: 1, missing: true };
}
