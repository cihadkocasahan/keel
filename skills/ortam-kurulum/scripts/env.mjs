#!/usr/bin/env node
// env.mjs — makine envanteri + gereksinim karsilastirma (Node stdlib-only).
// Karsiligi: env.py (Python). Komutlar: inventory|scan|requirements|compare|install
// (TR alias'lar: envanter|ara|gereksinim|karsilastir|kur; --apply|--uygula).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ARACLAR = [
  // ad, komut, winget-paket-ipuclari
  ['python', 'python --version', ['Python.Python.3']],
  ['pip', 'pip --version', []],
  ['node', 'node --version', ['OpenJS.NodeJS']],
  ['npm', 'npm --version', []],
  ['git', 'git --version', ['Git.Git']],
  ['winget', 'winget --version', ['Microsoft.DesktopAppInstaller']],
  ['docker', 'docker --version', ['Docker.DockerDesktop']],
  ['code', 'code --version', ['Microsoft.VisualStudioCode']],
  ['pwsh', 'pwsh --version', ['Microsoft.PowerShell']],
];

const WINGET_IPUCLARI = {
  python: 'Python.Python.3.13', node: 'OpenJS.NodeJS.LTS', git: 'Git.Git',
  winget: 'Microsoft.DesktopAppInstaller', docker: 'Docker.DockerDesktop',
  code: 'Microsoft.VisualStudioCode', pwsh: 'Microsoft.PowerShell',
};

function calistir(cmd) {
  const r = spawnSync(cmd, { shell: true, encoding: 'utf8', timeout: 20000 });
  if (r.error || r.status !== 0) return '';
  const cikti = ((r.stdout || '') + (r.stderr || '')).trim();
  if (!cikti || /not recognized|no such file/i.test(cikti)) return '';
  return cikti.split(/\r?\n/)[0];
}

function surumBul(ad) {
  const a = ARACLAR.find(([n]) => n === ad);
  return a ? calistir(a[1]) : '';
}

function kokDizin() {
  const k = os.homedir().match(/^([A-Za-z]:)[\\/]/);
  return k ? `${k[1]}${path.sep}` : os.sep;
}

const OS_AD = { Windows_NT: 'Windows', Darwin: 'macOS', Linux: 'Linux' };

function envanter() {
  console.log(`OS      : ${OS_AD[os.type()] || os.type()} ${os.release()} ${os.arch()}`);
  console.log(`makine  : ${os.hostname()} | node ${process.version}`);
  try {
    const s = fs.statfsSync(kokDizin());
    const bos = Number(s.bavail) * Number(s.bsize) / 1e9;
    const toplam = Number(s.blocks) * Number(s.bsize) / 1e9;
    console.log(`disk    : ${bos.toFixed(0)} GB bos / ${toplam.toFixed(0)} GB`);
  } catch { /* statfs desteklenmiyorsa atla */ }
  console.log('araclar :');
  for (const [ad] of ARACLAR) {
    const s = surumBul(ad);
    console.log(`  ${ad.padEnd(8)}: ${s || 'YOK'}`);
  }
}

function gereksinim(dosya) {
  if (!fs.existsSync(dosya) || !fs.statSync(dosya).isFile()) {
    console.error(`HATA: dosya yok: ${dosya}`);
    process.exit(1);
  }
  const ad = path.basename(dosya).toLowerCase();
  const metin = fs.readFileSync(dosya, 'utf8');
  if (ad.endsWith('.txt')) {
    const paketler = new Set();
    for (const s of metin.split(/\r?\n/)) {
      const t = s.trim();
      if (!t || t.startsWith('#') || t.startsWith('-')) continue;
      paketler.add(t.split(/[<>=!~;[\]]/)[0].trim());
    }
    return { tip: 'pip', paketler: [...paketler].sort() };
  }
  if (ad === 'package.json') {
    let j;
    try { j = JSON.parse(metin); } catch {
      console.error('HATA: package.json parse edilemedi');
      process.exit(1);
    }
    const deps = { ...j.dependencies, ...j.devDependencies };
    return { tip: 'npm', paketler: Object.keys(deps).sort() };
  }
  return { tip: 'bilinmiyor', paketler: [], not: `${ad} taninmadi` };
}

function pipKurulu(paket) {
  const r = spawnSync('python', ['-m', 'pip', 'show', paket], { encoding: 'utf8', timeout: 30000 });
  return r.status === 0;
}

function karsilastir(a) {
  const g = gereksinim(a.file);
  if (g.tip === 'bilinmiyor') { console.log(g.not); return; }
  const eksik = [];
  if (g.tip === 'pip') {
    for (const p of g.paketler) {
      const ok = pipKurulu(p);
      console.log(`  ${ok ? 'OK   ' : 'EKSIK'} ${p}`);
      if (!ok) eksik.push(p);
    }
    console.log(`\n${g.paketler.length} gereksinim, ${eksik.length} eksik (pip)`);
  } else {
    const node = surumBul('node');
    console.log(`  node: ${node || 'YOK (npm bagimliliklari kurulamaz)'}`);
    for (const p of g.paketler.slice(0, 50)) console.log(`  ?    ${p}`);
    if (g.paketler.length > 50) console.log(`  ... +${g.paketler.length - 50} paket`);
    console.log(`\n${g.paketler.length} npm bagimliligi`);
  }
}

function cmdKur(a) {
  const g = gereksinim(a.file);
  if (g.tip !== 'pip') {
    console.error('kur simdilik yalniz requirements.txt icin; npm icin npm install kalibi');
    process.exit(1);
  }
  const eksik = g.paketler.filter(p => !pipKurulu(p));
  if (!eksik.length) { console.log('eksik yok — her sey kurulu'); return; }
  console.log(`${eksik.length} eksik pip paketi:`);
  for (const p of eksik) console.log(`  pip install ${p}`);
  if (!a.apply) { console.log('\n(dry-run — uygulamak icin --apply)'); return; }
  for (const p of eksik) {
    console.log(`kuruluyor: ${p}`);
    const r = spawnSync('python', ['-m', 'pip', 'install', p], { encoding: 'utf8', timeout: 300000 });
    console.log(r.status === 0 ? '  OK' : `  HATA: ${(r.stderr || '').slice(-200)}`);
  }
}

function cmdEnvanterKarsilastir() {
  const eksikArac = ARACLAR.filter(([ad]) => !surumBul(ad)).map(([ad]) => ad);
  envanter();
  if (eksikArac.length) {
    console.log('\neksik araclar ve winget adaylari:');
    for (const ad of eksikArac) {
      const aday = WINGET_IPUCLARI[ad];
      console.log(`  ${ad.padEnd(8)} -> winget install ${aday || `(once 'winget search ${ad}')`}`);
    }
  } else {
    console.log('\ntum temel araclar kurulu');
  }
}

const ALIAS = {
  inventory: 'inventory', envanter: 'inventory',
  scan: 'scan', ara: 'scan',
  requirements: 'requirements', gereksinim: 'requirements',
  compare: 'compare', karsilastir: 'compare',
  install: 'install', kur: 'install',
};

function parseArgv(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--apply' || t === '--uygula') out.apply = true;
    else if (t.startsWith('--')) out[t.slice(2)] = argv[++i];
    else out._.push(t);
  }
  return out;
}

function main() {
  const args = parseArgv(process.argv.slice(2));
  const komut = ALIAS[args._[0]];
  const file = args._[1] || args.file;
  const a = { file, apply: !!args.apply };
  switch (komut) {
    case 'inventory': return envanter();
    case 'scan': return cmdEnvanterKarsilastir();
    case 'requirements':
      if (!file) { console.error('kullanim: env.mjs requirements <dosya>'); process.exit(1); }
      return console.log(JSON.stringify(gereksinim(file), null, 2));
    case 'compare':
      if (!file) { console.error('kullanim: env.mjs compare <dosya>'); process.exit(1); }
      return karsilastir(a);
    case 'install':
      if (!file) { console.error('kullanim: env.mjs install <dosya> [--apply]'); process.exit(1); }
      return cmdKur(a);
    default:
      console.error('kullanim: env.mjs <inventory|scan|requirements|compare|install> [dosya] [--apply]');
      process.exit(1);
  }
}

main();
