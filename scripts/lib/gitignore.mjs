// gitignore.mjs — .gitignore ve .agents/verify.ignore desenlerini dizin budama
// kararına çevirir. verify, projenin "kaynak olmayan" ağaçlarını (vendored klon,
// derleme çıktısı, dağıtım/içerik paketi) içerik denetimlerinin dışında bırakır.
// Yalnız Node standart kütüphanesi.
//
// Biçim gitignore alt kümesidir: '#' yorum, '!" negasyon, '/' ile biten desen
// dizin, baştaki '/' köke bağlı, '/' içermeyen desen her düzeyde ada uyar,
// '*' ve '?' joker, '**' her derinlik. Desenler kök göre iyidir; verify.ignore
// da aynı biçimi kullanır (içerik ağaçları için: paketler/, _bench/ gibi
// git'te izlenen ama doküman olmayan dizinler).
//
// Bilinen yakınsama: bir dizin bütünüyle budandığı için negasyonla "içeriden
// geri alma" desteklenmez (gitignore'un da kuralı budur).
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const REGEX_CHARS = /[.+^${}()|[\]\\]/g;

// Tek bir gitignore desenini RegExp kaynak metnine çevirir (çapalar hariç).
function globSrc(pat) {
  let out = '';
  for (let i = 0; i < pat.length; i++) {
    const c = pat[i];
    if (c === '*') {
      if (pat[i + 1] === '*') {
        if (pat[i + 2] === '/') { out += '(?:.*/)?'; i += 2; }
        else { out += '.*'; i += 1; }
      } else out += '[^/]*';
    } else if (c === '?') out += '[^/]';
    else out += c.replace(REGEX_CHARS, '\\$&');
  }
  return out;
}

// ignore dosyası metnini desen listesine çevirir.
export function parseIgnoreFile(text) {
  const pats = [];
  for (const raw of String(text).split(/\r?\n/)) {
    let line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    let neg = false;
    if (line.startsWith('!')) { neg = true; line = line.slice(1); }
    if (line.startsWith('\\#') || line.startsWith('\\!')) line = line.slice(1);
    line = line.trim().replace(/\/+$/, '');
    if (!line) continue;
    let anchored = line.includes('/');
    if (line.startsWith('/')) { anchored = true; line = line.slice(1); }
    const src = globSrc(line);
    pats.push({
      src,
      neg,
      // '/' içeren desen köke bağlı; içermeyen her düzeydeki ada uyar.
      re: anchored ? new RegExp(`^${src}$`) : new RegExp(`(^|.*/)${src}$`),
    });
  }
  return pats;
}

// rel: köke göre '/' ayrılmış yol. Son eşleşen desen kazanır ('!' tersine çevirir).
export function dirIgnored(rel, patterns) {
  const r = String(rel).replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');
  if (!r) return false;
  let ignored = false;
  for (const p of patterns) {
    if (p.re.test(r)) ignored = !p.neg;
  }
  return ignored;
}

const IGNORE_FILES = ['.gitignore', path.join('.agents', 'verify.ignore')];

// Kök için birleşik desen listesi: .gitignore (git'in kaynak saymadıkları) +
// .agents/verify.ignore (git'te izlenen ama doküman sayılmayan içerik ağaçları).
// Dönen fonksiyon (rel) => true ise dizin verify taramasının dışında.
export function ignoreMatcher(root) {
  const pats = [];
  for (const rel of IGNORE_FILES) {
    const file = path.join(root, rel);
    if (!existsSync(file)) continue;
    try { pats.push(...parseIgnoreFile(readFileSync(file, 'utf8'))); }
    catch { /* okunamayan ignore dosyası denetimi durdurmaz */ }
  }
  return (rel) => dirIgnored(rel, pats);
}
