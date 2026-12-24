#!/usr/bin/env node
// keel.mjs — makineye kurulan `keel` komutunun girişi (ADR 0021 eki). kit.mjs kendi klasörünü hedefler; global
// komut ise bulunulan projeyi hedefler: üst klasörlere doğru ilk künyeli proje bulunur ve o projenin kendi kit
// kopyası (sürümü projeyle aynı olan) çalıştırılır. Proje yoksa yalnız kitin kendi komutları geçer; öbürleri
// sessizce kitin kayıtlarına yazmak yerine durur.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'kit.mjs');
// Hedefini kendisi alan ya da makineye yazan komutlar: nerede çağrılırsa çağrılsın kurulu kitten koşar.
const FROM_KIT = new Set(['install', 'uninstall', 'init', 'adopt']);
const ANYWHERE = new Set([...FROM_KIT, 'upgrade', 'help']);

function projectKit(cwd) {
  for (let d = path.resolve(cwd); ; d = path.dirname(d)) {
    if (existsSync(path.join(d, 'agent.config.json'))) {
      const kit = ['.agents/bin/kit.mjs', 'scripts/kit.mjs'].map((f) => path.join(d, f)).find((f) => existsSync(f));
      if (kit) return kit;
    }
    if (path.dirname(d) === d) return null;
  }
}

function resolveKit(args, cwd) {
  const cmd = String(args[0] ?? 'help').toLowerCase();
  if (FROM_KIT.has(cmd)) return KIT;
  const own = projectKit(cwd);
  if (own) return own;
  const target = args.some((a) => /^--(root|path|project)(=|$)/.test(a));
  return ANYWHERE.has(cmd) || target || (cmd === 'session' && args[1] === 'open') ? KIT : null;
}

const args = process.argv.slice(2);
const cwd = process.cwd();
const kit = resolveKit(args, cwd);
if (kit) process.exitCode = spawnSync(process.execPath, [kit, ...args], { stdio: 'inherit', cwd }).status ?? 1;
else {
  console.error(`keel ${args[0]}: burada Keel projesi yok (${cwd}). Proje klasörüne geç ya da kur: keel init "<Ad>" --path <klasör>`);
  process.exitCode = 2;
}
