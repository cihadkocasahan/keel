// template.mjs — kurulum yavaştır: her deneme projesi türü dosya başına bir kez kurulur, her test kendi kopyasında çalışır.
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const made = new Map();
export function copyOf(key, dest, build) {
  if (!made.has(key)) {
    const base = mkdtempSync(path.join(os.tmpdir(), 'keel-taban-'));
    process.on('exit', () => { try { rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* geçici klasör */ } });
    build(path.join(base, 'p'));
    made.set(key, path.join(base, 'p')); // yarım kalan kurulum şablon olmaz
  }
  cpSync(made.get(key), dest, { recursive: true, verbatimSymlinks: true });
}
