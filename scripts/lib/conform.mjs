// conform.mjs — proje (veya keel) Keel’in standartlarına ve tek dil hedefine uyuyor mu (ADR 0020).
//
//   node scripts/keel.mjs conform [--root <klasör>] [--fix] [--json]
//
// Salt okunur denetim; --fix yalnız güvenle onarılabileni yapar (komut çevirisi, dizin). Bulgu türleri:
//   ps1        ajanın okuduğu metinde .ps1 komutu (tek dil: node keel.mjs <komut>)      --fix çevirir
//   eski-kopya Keel’in artık taşımadığı eski keel kopyası (lite'ta scripts/*.ps1)          upgrade siler
//   kilit      keel dosyası elle değişmiş ya da eksik (status)                            upgrade / .keel-new
//   dizin      AGENTS.md skill dizinini (keel-akis) anmıyor (ADR 0019)                     elle (upgrade-onarim)
//   index      INDEX.md bayat                                                             --fix üretir
//   paket      lite projede algılanan stack paketi künyede seçili değil (ADR 0022)          keel.mjs packs --add + upgrade
//   stack      paketi olmayan stack (dotnet) için projede skill yok                       skill-uretici
//   release    Rust ikili/Tauri projesinde [profile.release] güvenli varsayılanı eksik     release-boyut (ADR 0031)
// Bir bulgu türü projede bilinçli olarak istenmiyorsa: agent.config.json → "conformSkip": ["release"].
// Çıkış: 0 uyumlu, 2 bulgu var (--fix sonrası kalanlara göre).
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { COMMAND_TEXT_DIRS, COMMAND_TEXT_FILES, PS_COMMANDS, findPsCommands, rewriteCommands, rewriteProjectCommands } from './commands.mjs';
import { lockStatus, readLock } from './lock.mjs';
import { buildIndex } from './index.mjs';
import { projectProfile } from './profile.mjs';
import { detectPacks, readCardPacks, readSkippedPacks } from './packs.mjs';
import { normalizeCard } from './card.mjs';

// Keel’de paketi olmayan stack → projede yeterli sayılan skill adı önekleri (paketli stack'ler künyeden denetlenir).
export const STACK_SKILL_PREFIX = { dotnet: ['dotnet', 'csharp'] };

function textFiles(root, { keel }) {
  const out = [];
  const isFile = (rel) => { try { return statSync(path.join(root, rel)).isFile(); } catch { return false; } };
  // Keel’de CONTEXT.md ve docs/handoff.md tarih kaydıdır: eski komut adları geçmişi anlatır, talimat değildir.
  for (const rel of COMMAND_TEXT_FILES) if (isFile(rel) && !(keel && (rel === 'CONTEXT.md' || rel === 'docs/handoff.md'))) out.push(rel);
  const dirs = keel ? [...COMMAND_TEXT_DIRS, 'templates', 'designer'] : COMMAND_TEXT_DIRS;
  const walk = (dir) => {
    let entries = [];
    try { entries = readdirSync(path.join(root, dir), { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) walk(rel);
      else if (/\.(md|json|rules)$/i.test(e.name)) out.push(rel);
    }
  };
  for (const d of dirs) walk(d);
  return [...new Set(out)];
}

export const AGENTS_PROJECT_MAX = 6000;

// Rust dağıtım derlemesi (ADR 0031): profil çalışma alanı kökünde etkilidir (Tauri'de src-tauri/Cargo.toml).
// Yalnız kütüphane olan crate atlanır. Güvenli varsayılan: lto, codegen-units = 1, strip; bedelli ayarlar (opt-level,
// panic) istenmez, release-boyut skill'i bedeliyle anlatır.
export function rustReleaseFindings(root) {
  const rel = ['Cargo.toml', 'src-tauri/Cargo.toml'].find((c) => existsSync(path.join(root, c)));
  if (!rel) return [];
  const text = readFileSync(path.join(root, rel), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const dir = path.dirname(path.join(root, rel));
  const workspace = /^\[workspace\]/m.test(text);
  const binary = workspace || /^\[\[bin\]\]/m.test(text) || existsSync(path.join(dir, 'src/main.rs')) || existsSync(path.join(dir, 'src/bin')) || rel.startsWith('src-tauri/');
  if (!binary) return [];
  const m = /^\[profile\.release\][^\n]*\n([\s\S]*?)(?=^\[|(?![\s\S]))/m.exec(text);
  const body = (m?.[1] ?? '').replace(/#.*$/gm, '');
  const val = (k) => new RegExp(`^\\s*${k}\\s*=\\s*(.+?)\\s*$`, 'm').exec(body)?.[1];
  const missing = [];
  const lto = val('lto');
  if (!lto || /^(false|"off")$/.test(lto)) missing.push('lto = true');
  if (val('codegen-units') !== '1') missing.push('codegen-units = 1');
  const strip = val('strip');
  if (!strip || /^(false|"none")$/.test(strip)) missing.push('strip = true');
  if (!missing.length) return [];
  return [{ kind: 'release', path: rel, message: `[profile.release] güvenli varsayılan eksik: ${missing.join(', ')} — skills/release-boyut/SKILL.md (boyut genelde belirgin düşer; panic/opt-level bedelli, ayrı karar). İstenmiyorsa agent.config.json → conformSkip: ["release"]` }];
}

export function conform(rootArg, { fix = false } = {}) {
  const root = path.resolve(rootArg);
  let card = {};
  try { card = normalizeCard(JSON.parse(readFileSync(path.join(root, 'agent.config.json'), 'utf8').replace(/^﻿/, ''))); } catch { /* künyesiz */ }
  const keel = card.kind === 'keel';
  let lock = null;
  try { lock = readLock(root); } catch { /* bozuk kilit: kilit bulgusu */ }
  const profile = lock?.profile ?? (keel ? 'keel' : existsSync(path.join(root, '.agents/bin/keel.mjs')) ? 'lite' : 'full');
  const bin = profile === 'lite' ? '.agents/bin' : 'scripts';
  const findings = [];
  const fixed = [];
  const keelOwned = (rel) => lock?.files?.[rel]?.owner === 'keel';

  if (fix && !keel) for (const rel of rewriteProjectCommands(root, { bin, skip: keelOwned })) fixed.push({ kind: 'ps1', path: rel });

  // Yalnız çalıştırılabilir komut biçimi sayılır (çeviricinin değiştireceği satırlar); düz dosya adı anmak bulgu değildir.
  for (const rel of textFiles(root, { keel })) {
    const lines = readFileSync(path.join(root, rel), 'utf8').split('\n');
    const json = rel.endsWith('.json');
    const names = lines.filter((l) => rewriteCommands(l, { bin, json }) !== l).flatMap(findPsCommands);
    if (names.length) findings.push({ kind: 'ps1', path: rel, message: `.ps1 komutu: ${[...new Set(names)].join(', ')} → node ${bin}/keel.mjs <komut>${keelOwned(rel) ? ' (keel dosyası: upgrade yeniler)' : ''}` });
  }

  if (profile === 'lite') {
    let old = [];
    try { old = readdirSync(path.join(root, 'scripts')).filter((f) => f.endsWith('.ps1') && (f.slice(0, -4) in PS_COMMANDS || f === '_lib.ps1')); } catch { /* scripts/ yok */ }
    for (const f of old) findings.push({ kind: 'eski-kopya', path: `scripts/${f}`, message: 'eski düzenin keel kopyası; keel artık .agents/bin/ kullanır — upgrade (kilitsizse adopt) dokunulmamışsa siler' });
  }

  if (lock) {
    for (const e of lockStatus(root, lock).filter((x) => x.state !== 'clean' && x.owner === 'keel')) {
      findings.push({ kind: 'kilit', path: e.path, message: e.state === 'missing' ? 'keel dosyası eksik — upgrade yeniden yazar' : 'keel dosyası elle değişmiş — upgrade ezmez (.keel-new); farkı Keel’e taşı' });
    }
  } else if (!keel && existsSync(path.join(root, 'agent.config.json'))) {
    findings.push({ kind: 'kilit', path: '.agents/keel.lock.json', message: 'kilit yok (eski düzen) — upgrade kendisi adopt yapar' });
  }

  const agents = path.join(root, 'AGENTS.md');
  if (existsSync(agents) && existsSync(path.join(root, 'skills/keel-akis/SKILL.md')) && !readFileSync(agents, 'utf8').includes('keel-akis')) {
    findings.push({ kind: 'dizin', path: 'AGENTS.md', message: 'skill dizini yok (ADR 0019): §1 okuma sırasına skills/keel-akis/SKILL.md, §3\'e skill dizini ekle' });
  }

  // AGENTS.md her oturumda kendiliğinden yüklenen tek dosyadır; ajanlar bağlantıyı ancak gerekince açar.
  // Proje bölümü (keel bloğu dışı) uzarsa kurallar gözden kaçar: ayrıntı docs/ ya da skill'e, kökte tek satır tetikleyici.
  if (!keel && existsSync(agents)) {
    const text = readFileSync(agents, 'utf8');
    const a = text.indexOf('<!-- keel:begin -->'), b = text.indexOf('<!-- keel:end -->');
    const own = text.length - (a >= 0 && b > a ? b - a : 0);
    if (own > AGENTS_PROJECT_MAX) findings.push({ kind: 'uzunluk', path: 'AGENTS.md', message: `proje bölümü ${own} karakter (sınır ${AGENTS_PROJECT_MAX}): ayrıntıyı docs/ ya da skill'e taşı, kökte "<konu> işinde önce <dosya> oku" tetikleyicisi ve zorlayan komutu bırak` });
  }

  const indexPath = path.join(root, 'INDEX.md');
  if (existsSync(indexPath)) {
    const disk = readFileSync(indexPath, 'utf8');
    const lf = buildIndex(root).markdown.replace(/\r\n/g, '\n');
    const want = disk.includes('\r\n') ? lf.replace(/\n/g, '\r\n') : lf;
    if (disk.replace(/\r\n/g, '\n') !== lf) {
      if (fix) { writeFileSync(indexPath, want); fixed.push({ kind: 'index', path: 'INDEX.md' }); }
      else findings.push({ kind: 'index', path: 'INDEX.md', message: `bayat — node ${bin}/keel.mjs index` });
    }
  }

  if (!keel) {
    const prof = projectProfile(root);
    if (profile === 'lite') {
      let stack = '';
      try { stack = JSON.parse(readFileSync(path.join(root, 'agent.config.json'), 'utf8').replace(/^\uFEFF/, '')).stack ?? ''; } catch { /* künyesiz */ }
      const chosen = readCardPacks(root);
      const detected = detectPacks(root, { stack, profile: prof });
      if (!chosen) findings.push({ kind: 'paket', path: 'agent.config.json', message: `skillPacks yok; algılanan: ${detected.join(', ')} — node ${bin}/keel.mjs upgrade künyeye yazar ve skill'leri getirir` });
      else for (const p of detected.filter((x) => !chosen.includes(x) && !readSkippedPacks(root).includes(x))) {
        findings.push({ kind: 'paket', path: 'agent.config.json', message: `"${p}" paketi algılandı ama seçili değil — node ${bin}/keel.mjs packs --add ${p}, sonra upgrade (istemiyorsan: packs --remove ${p})` });
      }
    }
    let skills = [];
    try { skills = readdirSync(path.join(root, 'skills'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name); } catch { /* skills yok */ }
    for (const st of prof.stacks ?? []) {
      const pre = STACK_SKILL_PREFIX[st];
      if (pre && !skills.some((s) => pre.some((p) => s.startsWith(p)))) {
        findings.push({ kind: 'stack', path: 'skills/', message: `stack "${st}" algılandı ama Keel’de paketi ve projede skill'i yok — skills/skill-uretici/SKILL.md` });
      }
    }
  }
  const skip = new Set(Array.isArray(card.conformSkip) ? card.conformSkip.map(String) : []);
  if (!keel && !skip.has('release')) findings.push(...rustReleaseFindings(root));
  return { root, profile, findings: findings.filter((f) => !skip.has(f.kind)), fixed };
}

export function runConformCli({ root, fix = false, asJson = false, log = console.log }) {
  if (!existsSync(root)) { console.error(`conform: klasör yok: ${root}`); return 2; }
  const r = conform(root, { fix });
  if (asJson) { process.stdout.write(JSON.stringify(r, null, 2) + '\n'); return r.findings.length ? 2 : 0; }
  log(`conform: ${r.root} · ${r.profile}`);
  for (const f of r.fixed) log(`  [onarıldı] ${f.kind} ${f.path}`);
  for (const f of r.findings) log(`  [${f.kind}] ${f.path} — ${f.message}`);
  log(r.findings.length ? `Uyum: ${r.findings.length} bulgu${fix ? '' : ' (--fix güvenle onarılabileni onarır)'}` : 'Uyum: TAMAM');
  return r.findings.length ? 2 : 0;
}
