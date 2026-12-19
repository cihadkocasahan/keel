#!/usr/bin/env node
// shotocr.mjs — görsel içeriği metne çevirir (OCR). Görsel kabul etmeyen modellerin
// ekran görüntüsü/mockup sayfası "okuma" yolu: URL ya da görsel dosyası → PNG →
// Windows.Media.Ocr (yerleşik, kurulum gerektirmez) → stdout'a metin.
//
//   node scripts/shotocr.mjs <http(s)://url | görsel-dosyası> [--out <png>] [--width 1440] [--height 2400] [--browser <yol>]
//
// Ortam: SHOTOCR_BROWSER ile tarayıcı yolu ezilebilir. Bulunamazsa msedge/chrome aranır.
// Çıkış kodu: 0 metin üretildi, 1 kullanım/hata, 2 OCR motoru yok (Windows değil).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const USAGE = 'kullanım: node scripts/shotocr.mjs <url|görsel> [--out png] [--width N] [--height N] [--browser yol]';

function parseArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') o.out = argv[++i];
    else if (a === '--width') o.width = parseInt(argv[++i], 10);
    else if (a === '--height') o.height = parseInt(argv[++i], 10);
    else if (a === '--browser') o.browser = argv[++i];
    else if (a === '--help' || a === '-h') o.help = true;
    else if (a.startsWith('--')) { console.error(`bilinmeyen seçenek: ${a}`); process.exit(1); }
    else o._.push(a);
  }
  return o;
}

function findBrowser(pref) {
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
  for (const c of candidates) if (c && existsSync(c)) return c;
  // PATH'te ara
  for (const name of ['msedge', 'chrome', 'chromium', 'google-chrome']) {
    const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [name], { encoding: 'utf8' });
    const hit = (r.stdout || '').split(/\r?\n/).find(Boolean);
    if (hit) return hit.trim();
  }
  return null;
}

function screenshot(url, outPng, width, height, browser) {
  const exe = findBrowser(browser);
  if (!exe) { console.error('shotocr: tarayıcı bulunamadı (msedge/chrome). --browser ya da SHOTOCR_BROWSER ile yol ver.'); process.exit(1); }
  const args = [
    '--headless', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    `--screenshot=${outPng}`, `--window-size=${width},${height}`,
    '--virtual-time-budget=8000', url,
  ];
  const r = spawnSync(exe, args, { encoding: 'utf8', timeout: 60000 });
  if (r.error || r.status !== 0 || !existsSync(outPng)) {
    console.error(`shotocr: ekran görüntüsü alınamadı (${exe})`);
    if (r.stderr) console.error(r.stderr.slice(0, 500));
    process.exit(1);
  }
  return outPng;
}

// Windows.Media.Ocr — ASCII-only gömülü PS (BOM gerekmez).
const PS_OCR = String.raw`
param([string]$ImagePath)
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
  # OCR motorunun boyut siniri asildiysa System.Drawing ile kucult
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
Write-Output $result.Text
`;

function ocr(imagePath) {
  if (process.platform !== 'win32') {
    console.error('shotocr: su an yalniz Windows destekli (Windows.Media.Ocr).');
    process.exit(2);
  }
  const dir = mkdtempSync(path.join(tmpdir(), 'shotocr-'));
  const ps1 = path.join(dir, 'ocr.ps1');
  writeFileSync(ps1, PS_OCR, 'utf8');
  const r = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps1, '-ImagePath', imagePath], { encoding: 'utf8', timeout: 120000, maxBuffer: 32 * 1024 * 1024 });
  rmSync(dir, { recursive: true, force: true });
  if (r.error) { console.error(`shotocr: OCR calistirilamadi: ${r.error.message}`); process.exit(1); }
  if (r.status === 2) { console.error('shotocr: Windows.Media.Ocr motoru bulunamadi.'); process.exit(2); }
  if (r.status !== 0) { console.error(`shotocr: OCR hatasi (exit ${r.status})`); if (r.stderr) console.error(r.stderr.slice(0, 800)); process.exit(1); }
  return (r.stdout || '').trim();
}

const o = parseArgs(process.argv.slice(2));
if (o.help || o._.length !== 1) { console.log(USAGE); process.exit(o.help ? 0 : 1); }
const target = o._[0];
const width = o.width || 1440;
const height = o.height || 2400;

const isUrl = /^https?:\/\//i.test(target);
const tmpDir = mkdtempSync(path.join(tmpdir(), 'shotocr-'));
let pngPath;
try {
  if (isUrl) {
    pngPath = o.out ? path.resolve(o.out) : path.join(tmpDir, 'shot.png');
    screenshot(target, pngPath, width, height, o.browser);
    console.error(`shotocr: ${target} -> ${pngPath}`);
  } else {
    pngPath = path.resolve(target);
    if (!existsSync(pngPath)) { console.error(`shotocr: dosya yok: ${pngPath}`); process.exit(1); }
  }
  const text = ocr(pngPath);
  if (!text) { console.error('shotocr: OCR metin uretmedi.'); process.exit(1); }
  process.stdout.write(text + '\n');
} finally {
  if (!o.out) rmSync(tmpDir, { recursive: true, force: true });
}
