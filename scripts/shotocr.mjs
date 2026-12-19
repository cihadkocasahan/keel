#!/usr/bin/env node
// shotocr.mjs — görsel/zengin içeriği metne çevirir. Görsel kabul etmeyen modellerin
// ekran görüntüsü, mockup sayfası veya düz resim "okuma" yolu.
//
//   node scripts/shotocr.mjs <http(s)://url | html | görsel-dosyası>
//       [--dom]      URL/HTML için görünür yapı ağacı (OCR'suz, en sadık layout)
//       [--layout]   OCR + satır koordinatları (düz resim/PDF ekran görüntüsü için)
//       [--out png]  ekran görüntüsünü sakla
//       [--width N] [--height N] [--browser yol]
//
// Varsayılan: PNG (gerekirse headless tarayıcı) -> Windows.Media.Ocr -> metin.
// Ortam: SHOTOCR_BROWSER ile tarayıcı yolu ezilebilir. Bulunamazsa msedge/chrome aranır.
// Çıkış kodu: 0 çıktı üretildi, 1 kullanım/hata, 2 OCR motoru yok (Windows değil).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const USAGE = [
  'kullanım: node scripts/shotocr.mjs <url|html|görsel> [--dom] [--layout] [--out png] [--width N] [--height N] [--browser yol]',
  '  --dom     URL veya .html dosyası için DOM yapı ağacı (headless render dahil)',
  '  --layout  OCR satırlarını x/y koordinatıyla bas (düz resimlerde layout tahmini)',
].join('\n');

function parseArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') o.out = argv[++i];
    else if (a === '--width') o.width = parseInt(argv[++i], 10);
    else if (a === '--height') o.height = parseInt(argv[++i], 10);
    else if (a === '--browser') o.browser = argv[++i];
    else if (a === '--dom') o.dom = true;
    else if (a === '--layout') o.layout = true;
    else if (a === '--help' || a === '-h') o.help = true;
    else if (a.startsWith('--')) { console.error(`bilinmeyen seçenek: ${a}`); process.exit(1); }
    else o._.push(a);
  }
  return o;
}

function browserCandidates(pref) {
  const candidates = [];
  if (pref) candidates.push(pref);
  if (process.env.SHOTOCR_BROWSER) candidates.push(process.env.SHOTOCR_BROWSER);
  const pf = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
  const pf64 = process.env.ProgramFiles || 'C:\\Program Files';
  const local = process.env.LOCALAPPDATA || '';
  candidates.push(
    `${pf64}\\Microsoft\\Edge\\Application\\msedge.exe`,
    `${pf}\\Microsoft\\Edge\\Application\\msedge.exe`,
    `${pf64}\\Google\\Chrome\\Application\\chrome.exe`,
    `${pf}\\Google\\Chrome\\Application\\chrome.exe`,
    `${local}\\Google\\Chrome\\Application\\chrome.exe`,
  );
  return candidates.filter((c, i) => c && candidates.indexOf(c) === i);
}

function findBrowser(pref) {
  for (const c of browserCandidates(pref)) if (existsSync(c)) return c;
  for (const name of ['msedge', 'chrome', 'chromium', 'google-chrome']) {
    const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [name], { encoding: 'utf8' });
    const hit = (r.stdout || '').split(/\r?\n/).find(Boolean);
    if (hit) return hit.trim();
  }
  return null;
}

function runBrowser(args, { timeout = 90000, maxBuffer = 32 * 1024 * 1024 } = {}) {
  const exe = findBrowser(null);
  if (!exe) { console.error('shotocr: tarayıcı bulunamadı (msedge/chrome). --browser ya da SHOTOCR_BROWSER ile yol ver.'); process.exit(1); }
  return spawnSync(exe, args, { encoding: 'utf8', timeout, maxBuffer });
}

function screenshot(url, outPng, width, height, browser) {
  const exe = findBrowser(browser);
  if (!exe) { console.error('shotocr: tarayıcı bulunamadı (msedge/chrome). --browser ya da SHOTOCR_BROWSER ile yol ver.'); process.exit(1); }
  // --user-data-dir: calisan tarayici surecine devretmeyi onler (headless'in guvenilir calismasi icin)
  const prof = mkdtempSync(path.join(tmpdir(), 'shotocr-prof-'));
  let r;
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      r = spawnSync(exe, [
        '--headless', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
        `--user-data-dir=${prof}`, `--screenshot=${outPng}`, `--window-size=${width},${height}`,
        '--virtual-time-budget=8000', url,
      ], { encoding: 'utf8', timeout: 60000 });
      if (!r.error && r.status === 0 && existsSync(outPng)) break;
    }
  } finally {
    rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 });
  }
  if (r.error || r.status !== 0 || !existsSync(outPng)) {
    console.error(`shotocr: ekran görüntüsü alınamadı (${exe})`);
    if (r.stderr) console.error(r.stderr.slice(0, 500));
    process.exit(1);
  }
  return outPng;
}

function dumpDom(url, browser) {
  // --dump-dom stdout'a yazar; bazi tarayicilar (Edge GUI) stdout'u yutabilir.
  // Bu yuzden bulunan tum adaylari sirayla dener, ilk bos olmayan stdout kazanir.
  const tried = new Set();
  const exes = [];
  const pref = findBrowser(browser);
  if (pref) exes.push(pref);
  for (const c of browserCandidates(browser)) if (existsSync(c) && !exes.includes(c)) exes.push(c);
  for (const exe of exes) {
    if (tried.has(exe)) continue;
    tried.add(exe);
    const prof = mkdtempSync(path.join(tmpdir(), 'shotocr-prof-'));
    let r;
    try {
      r = spawnSync(exe, [
        '--headless', '--disable-gpu', '--no-first-run', '--dump-dom',
        `--user-data-dir=${prof}`,
        '--virtual-time-budget=8000', url,
      ], { encoding: 'utf8', timeout: 90000, maxBuffer: 64 * 1024 * 1024 });
    } finally {
      rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 });
    }
    if (!r.error && r.status === 0 && r.stdout && r.stdout.length > 50) return r.stdout;
  }
  console.error('shotocr: DOM alinamadi (hicbir tarayici --dump-dom uretmedi).');
  process.exit(1);
}

// ---- DOM -> okunabilir yapı ağacı (bağımlılıksız mini ayrıştırıcı) ----
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const SKIP = new Set(['script', 'style', 'noscript', 'template', 'svg', 'canvas', 'video', 'audio', 'iframe']);
const KEEP_ATTRS = ['id', 'class', 'href', 'src', 'alt', 'placeholder', 'type', 'role', 'name', 'value', 'for', 'aria-label'];
const INTERESTING = /^(a|abbr|address|article|aside|b|button|caption|code|dd|del|details|dfn|dialog|div|dl|dt|em|fieldset|figcaption|figure|footer|form|h[1-6]|header|hgroup|i|img|input|ins|kbd|label|legend|li|main|mark|nav|ol|optgroup|option|output|p|picture|pre|progress|q|s|samp|section|select|small|span|strong|sub|summary|sup|table|tbody|td|textarea|tfoot|th|thead|time|tr|u|ul|var)$/;

function attrsOf(tagSrc) {
  const out = [];
  const re = /([a-zA-Z_:][-\w:.]*)\s*=\s*("([^"]*)"|'([^']*)'|[^\s>]+)/g;
  let m;
  while ((m = re.exec(tagSrc))) {
    const name = m[1].toLowerCase();
    if (!KEEP_ATTRS.includes(name)) continue;
    const val = (m[3] ?? m[4] ?? m[5] ?? '').trim();
    if (!val || val.length > 80) continue;
    out.push(`${name}="${val.replace(/\s+/g, ' ')}"`);
    if (out.length >= 4) break;
  }
  return out.length ? ' ' + out.join(' ') : '';
}

function extractStructure(html) {
  html = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|template|svg)[\s\S]*?<\/\1>/gi, ' ');
  const lines = [];
  const stack = [];
  const re = /<\/?[a-zA-Z][^>]*>|[^<]+/g;
  let m;
  const clip = (s, n = 90) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  while ((m = re.exec(html))) {
    const tok = m[0];
    if (tok[0] !== '<') {
      const t = tok.replace(/\s+/g, ' ').trim();
      if (!t || (t.startsWith('!') && t.endsWith('>'))) continue;
      const parent = stack[stack.length - 1];
      if (parent && (parent.skipText || !INTERESTING.test(parent.tag))) continue;
      // çok uzun düz metin paragrafları tek satırda kırp
      lines.push('  '.repeat(Math.min(stack.length, 12)) + '│ ' + clip(t));
      continue;
    }
    if (tok.startsWith('</')) {
      const name = tok.slice(2, -1).trim().toLowerCase();
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag === name) { stack.length = i; break; }
      }
      continue;
    }
    const selfClose = /\/\s*>$/.test(tok);
    const inner = tok.replace(/^<\/?/, '').replace(/\/?>$/, '').trim();
    const sp = inner.search(/[\s>]/);
    const name = (sp === -1 ? inner : inner.slice(0, sp)).toLowerCase();
    if (SKIP.has(name)) { if (!selfClose && !VOID.has(name)) stack.push({ tag: name, skipText: true }); continue; }
    const depth = Math.min(stack.length, 12);
    if (!INTERESTING.test(name) && !VOID.has(name)) {
      if (!selfClose) stack.push({ tag: name, skipText: true });
      continue;
    }
    const attrs = attrsOf(inner);
    lines.push('  '.repeat(depth) + `<${name}${attrs}>`);
    if (VOID.has(name) || selfClose) continue;
    stack.push({ tag: name, skipText: false });
  }
  return lines.join('\n');
}

// ---- OCR (Windows.Media.Ocr, gömülü PS) ----
// -Mode text: düz metin; -Mode layout: satır başına {text,x,y,w,h} JSON
const PS_OCR = String.raw`
param([string]$ImagePath, [string]$Mode = 'text')
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type -AssemblyName System.Drawing
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Storage.StorageFile, Windows.Foundation, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() |
  Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
                 $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation*' })[0]
function Await-Op($op, [type]$t) {
  $m = $asTask.MakeGenericMethod($t)
  $task = $m.Invoke($null, @($op))
  $task.Wait()
  return $task.Result
}
$engine = $null
try { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() } catch {}
if ($null -eq $engine) { Write-Error 'OCR motoru olusturulamadi (Windows.Media.Ocr yok)'; exit 2 }
$file = Await-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($ImagePath)) ([Windows.Storage.StorageFile])
$stream = Await-Op ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
$decoder = Await-Op ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$bitmap = Await-Op ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$maxDim = [Windows.Media.Ocr.OcrEngine]::MaxImageDimension
if ($bitmap.PixelWidth -gt $maxDim -or $bitmap.PixelHeight -gt $maxDim) {
  $scale = [Math]::Min($maxDim / $bitmap.PixelWidth, $maxDim / $bitmap.PixelHeight)
  $src = [System.Drawing.Image]::FromFile($ImagePath)
  $dst = New-Object System.Drawing.Bitmap([int]($src.Width * $scale), [int]($src.Height * $scale))
  $g = [System.Drawing.Graphics]::FromImage($dst)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.DrawImage($src, 0, 0, $dst.Width, $dst.Height)
  $g.Dispose(); $src.Dispose()
  $scaledPath = Join-Path $env:TEMP ('shotocr-scaled-' + [guid]::NewGuid().ToString('N') + '.png')
  $dst.Save($scaledPath, [System.Drawing.Imaging.ImageFormat]::Png)
  $dst.Dispose()
  $ImagePath = $scaledPath
  $stream.Dispose()
  $file = Await-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($ImagePath)) ([Windows.Storage.StorageFile])
  $stream = Await-Op ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  $decoder = Await-Op ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $bitmap = Await-Op ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
}
$result = Await-Op ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
if ($Mode -eq 'layout') {
  $rows = @()
  foreach ($line in $result.Lines) {
    $minX = [double]::MaxValue; $minY = [double]::MaxValue
    $maxX = 0.0; $maxY = 0.0
    foreach ($w in $line.Words) {
      $r = $w.BoundingRect
      if ($r.X -lt $minX) { $minX = $r.X }
      if ($r.Y -lt $minY) { $minY = $r.Y }
      if (($r.X + $r.Width) -gt $maxX) { $maxX = $r.X + $r.Width }
      if (($r.Y + $r.Height) -gt $maxY) { $maxY = $r.Y + $r.Height }
    }
    if ($minX -eq [double]::MaxValue) { continue }
    $rows += [ordered]@{
      text = $line.Text
      x = [int]$minX; y = [int]$minY
      w = [int]($maxX - $minX); h = [int]($maxY - $minY)
    }
  }
  $rows | ConvertTo-Json -Compress -Depth 3
} else {
  Write-Output $result.Text
}
`;

function ocr(imagePath, mode = 'text') {
  if (process.platform !== 'win32') {
    console.error('shotocr: su an yalniz Windows destekli (Windows.Media.Ocr).');
    process.exit(2);
  }
  const dir = mkdtempSync(path.join(tmpdir(), 'shotocr-'));
  const ps1 = path.join(dir, 'ocr.ps1');
  writeFileSync(ps1, PS_OCR, 'utf8');
  const r = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps1, '-ImagePath', imagePath, '-Mode', mode], { encoding: 'utf8', timeout: 120000, maxBuffer: 32 * 1024 * 1024 });
  rmSync(dir, { recursive: true, force: true });
  if (r.error) { console.error(`shotocr: OCR calistirilamadi: ${r.error.message}`); process.exit(1); }
  if (r.status === 2) { console.error('shotocr: Windows.Media.Ocr motoru bulunamadi.'); process.exit(2); }
  if (r.status !== 0) { console.error(`shotocr: OCR hatasi (exit ${r.status})`); if (r.stderr) console.error(r.stderr.slice(0, 800)); process.exit(1); }
  return (r.stdout || '').trim();
}

function formatLayout(jsonText) {
  let rows;
  try { rows = JSON.parse(jsonText); } catch { rows = [jsonText]; }
  if (!Array.isArray(rows)) rows = [rows];
  return rows.map((r) => {
    if (typeof r === 'string') return r;
    return `y=${String(r.y).padStart(4)} x=${String(r.x).padStart(4)} w=${String(r.w).padStart(4)} h=${String(r.h).padEnd(3)} | ${r.text}`;
  }).join('\n');
}

const o = parseArgs(process.argv.slice(2));
if (o.help || o._.length !== 1) { console.log(USAGE); process.exit(o.help ? 0 : 1); }
const target = o._[0];
const width = o.width || 1440;
const height = o.height || 2400;

const isUrl = /^https?:\/\//i.test(target);
const isHtmlFile = /\.html?$/i.test(target);
const tmpDir = mkdtempSync(path.join(tmpdir(), 'shotocr-'));
try {
  // --dom: yapı ağacı (en doğru layout; OCR gerekmez)
  if (o.dom) {
    let html;
    if (isUrl) html = dumpDom(target, o.browser);
    else if (isHtmlFile) {
      const p = path.resolve(target);
      if (!existsSync(p)) { console.error(`shotocr: dosya yok: ${p}`); process.exit(1); }
      html = readFileSync(p, 'utf8');
    } else { console.error('shotocr: --dom yalniz URL veya .html dosyasi icin.'); process.exit(1); }
    const tree = extractStructure(html);
    if (!tree) { console.error('shotocr: DOMdan yapisal metin cikarilamadi.'); process.exit(1); }
    process.stdout.write(tree + '\n');
    process.exit(0);
  }

  // OCR yolu: PNG hazirla
  let pngPath;
  if (isUrl) {
    pngPath = o.out ? path.resolve(o.out) : path.join(tmpDir, 'shot.png');
    screenshot(target, pngPath, width, height, o.browser);
    console.error(`shotocr: ${target} -> ${pngPath}`);
  } else {
    pngPath = path.resolve(target);
    if (!existsSync(pngPath)) { console.error(`shotocr: dosya yok: ${pngPath}`); process.exit(1); }
  }
  const out = ocr(pngPath, o.layout ? 'layout' : 'text');
  const text = o.layout ? formatLayout(out) : out;
  if (!text) { console.error('shotocr: OCR metin uretmedi.'); process.exit(1); }
  process.stdout.write(text + '\n');
} finally {
  if (!o.out) rmSync(tmpDir, { recursive: true, force: true });
}
