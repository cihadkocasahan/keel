#!/usr/bin/env node
// keel.mjs — makineye kurulan `keel` komutunun girişi (ADR 0021 eki). kit.mjs kendi klasörünü hedefler; global
// komut ise bir projeyi hedefler: verilen --root/--path/--project yolunun, yoksa bulunulan klasörün projesini.
// Üst klasörlere doğru ilk künye projedir ve onun kendi kit kopyası (sürümü projeyle aynı olan) çalıştırılır.
// Proje yoksa yalnız kitin kendi komutları geçer; öbürleri kitin kayıtlarına yazmak yerine durur.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'kit.mjs');
// Makineye yazan ya da hedefini kendisi alan komutlar: nerede çağrılırsa çağrılsın kurulu kitten koşar.
const FROM_KIT = new Set(['install', 'uninstall', 'init', 'adopt', 'lock', 'workflow-init']);
// Yol bayrağı komutun işlediği yerdir, komutu koşacak kitin yeri değil: bulunulan yerin kiti koşar.
const PATH_IS_OUTPUT = /^(new-|extend-skill$|upgrade$|align$|sync$|rebuild$|production-converge$|alignment-test$)/;

// Döner: { root, kit } · künye var ama kit kopyası yoksa { root } · künye yoksa null
function findProject(from) {
  for (let d = path.resolve(from); ; d = path.dirname(d)) {
    if (existsSync(path.join(d, 'agent.config.json'))) {
      return { root: d, kit: ['.agents/bin/kit.mjs', 'scripts/kit.mjs'].map((f) => path.join(d, f)).find((f) => existsSync(f)) };
    }
    if (path.dirname(d) === d) return null;
  }
}

function pathFlag(args) {
  const own = args.includes('--') ? args.slice(0, args.indexOf('--')) : args;
  for (let i = 0; i < own.length; i++) {
    const m = /^--?(root|path|project)(?:=(.*))?$/i.exec(own[i]); // kit.mjs tek tire ve büyük harf de kabul eder
    if (m && (m[2] ?? own[i + 1])) return { name: m[1].toLowerCase(), value: m[2] ?? own[i + 1] };
  }
  return null;
}

function plan(args, cwd) {
  const cmd = String(args[0] ?? 'help').toLowerCase();
  if (FROM_KIT.has(cmd)) return { kit: KIT, args };
  const flag = PATH_IS_OUTPUT.test(cmd) ? null : pathFlag(args);
  const at = path.resolve(cwd, flag?.value ?? '.');
  const own = findProject(at);
  const opening = cmd === 'session' && args[1] === 'open'; // kurulmamış klasörde de rapor verir, yazmaz
  if (!own) return cmd === 'help' || cmd === 'upgrade' || opening ? { kit: KIT, args } : { error: `burada Keel projesi yok (${at}). Proje klasörüne geç ya da kur: keel init "<Ad>" --path <klasör>` };
  if (!own.kit) return opening || cmd === 'help' || (cmd === 'upgrade' && args[1] && !args[1].startsWith('-')) ? { kit: KIT, args } : { error: `${own.root} künyeli ama kit kopyası yok. Kur: keel adopt "${own.root}"` };
  // Bu iki komut yalnız --path okur, yoksa bulunulan klasörü alır; alt klasörde ikinci bir kayıt açmasın.
  const add = (cmd === 'session' || cmd === 'project-workflow') && flag?.name !== 'path' && path.resolve(cwd) !== own.root;
  return { kit: own.kit, args: add ? [...args, '--path', own.root] : args };
}

const cwd = process.cwd();
const p = plan(process.argv.slice(2), cwd);
if (p.error) { console.error(`keel: ${p.error}`); process.exitCode = 2; }
else process.exitCode = spawnSync(process.execPath, [p.kit, ...p.args], { stdio: 'inherit', cwd }).status ?? 1;
