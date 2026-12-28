// setup.mjs — Keel kullanıcı/makine kurulum ve yapılandırma sihirbazı (etkileşimli veya parametreli).
//
//   keel setup                                              etkileşimli sorular (TTY ise) veya mevcut ayar özeti
//   keel setup --show [--json]                              mevcut ayarları göster
//   keel setup --default-mode thin|attached --lang auto|tr|en --strict-hooks
//              --committer-name "<ad>" --committer-email "<eposta>"
//              [--from-backup <yedek-klasörü>] [--non-interactive] [--json]
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { stateHome } from './harness.mjs';
import { importBackup } from './backup.mjs';
import { runCommitterCli } from './committer.mjs';
import { isoLocal, readText, writeAtomic } from './util.mjs';

export const DEFAULT_SETTINGS = Object.freeze({
  schema: 1,
  defaultMode: 'thin',
  lang: 'auto',
  strictHooks: false,
  chatHooks: false,
});

export const settingsPath = (env = process.env) => path.join(stateHome(env), 'settings.json');

export function readSettings(env = process.env) {
  const f = settingsPath(env);
  if (!existsSync(f)) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(readText(f));
    return {
      ...DEFAULT_SETTINGS,
      ...(parsed && typeof parsed === 'object' ? parsed : {}),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function writeSettings(patch, env = process.env) {
  const cur = readSettings(env);
  const next = {
    ...cur,
    ...patch,
    schema: 1,
    updatedAt: isoLocal(),
  };
  if (!['thin', 'attached'].includes(next.defaultMode)) {
    throw new Error(`Geçersiz defaultMode: ${next.defaultMode} (thin | attached)`);
  }
  if (!['auto', 'tr', 'en'].includes(next.lang)) {
    throw new Error(`Geçersiz lang: ${next.lang} (auto | tr | en)`);
  }
  next.strictHooks = Boolean(next.strictHooks);
  next.chatHooks = Boolean(next.chatHooks);
  const f = settingsPath(env);
  mkdirSync(path.dirname(f), { recursive: true });
  writeAtomic(f, JSON.stringify(next, null, 2) + '\n');
  return next;
}

// Windows npm kurulumu: npm bin için keel.ps1 shim'i üretir; PowerShell betik izni kısıtlıysa
// (varsayılan Restricted, ayrıca AllSigned/Undefined) o shim çalışmaz, `keel` PowerShell'de reddedilir.
// Effective policy'yi sorgular; powershell yoksa policy null kalır ve engel sayılmaz.
const BLOCKED_POLICIES = new Set(['restricted', 'undefined', 'allsigned']);
export function psPolicyCheck(env = process.env) {
  if (process.platform !== 'win32') return null;
  const shim = Boolean(env.APPDATA) && existsSync(path.join(env.APPDATA, 'npm', 'keel.ps1'));
  let policy = null;
  try {
    const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Get-ExecutionPolicy'], { encoding: 'utf8', timeout: 15000, windowsHide: true });
    if (r.status === 0) policy = (r.stdout ?? '').trim() || null;
  } catch { /* powershell yok */ }
  return { shim, policy, blocked: !!policy && BLOCKED_POLICIES.has(policy.toLowerCase()) };
}

export function applyRemoteSigned(env = process.env) {
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', 'Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser -Force'], { encoding: 'utf8', timeout: 20000, windowsHide: true });
  return r.status === 0 ? null : String(r.stderr ?? r.stdout ?? `çıkış ${r.status}`).trim().split('\n')[0];
}

export async function runSetupCli(o) {
  try {
    const cur = readSettings();
    if (o.show) {
      if (o.json) { console.log(JSON.stringify({ settingsFile: settingsPath(), ...cur }, null, 2)); return 0; }
      console.log(`Keel yapılandırması (${settingsPath()}):`);
      console.log(`  defaultMode : ${cur.defaultMode}`);
      console.log(`  lang        : ${cur.lang}`);
      console.log(`  strictHooks : ${cur.strictHooks}`);
      console.log(`  chatHooks   : ${cur.chatHooks}`);
      return 0;
    }

    const hasFlags = [
      'default-mode', 'lang', 'strict-hooks', 'no-strict-hooks',
      'chat-hooks', 'no-chat-hooks',
      'committer-name', 'committer-email', 'from-backup', 'ps-policy',
    ].some((k) => o[k] !== undefined);

    let defaultMode = o['default-mode'] && o['default-mode'] !== true ? String(o['default-mode']).toLowerCase() : cur.defaultMode;
    let lang = o.lang && o.lang !== true ? String(o.lang).toLowerCase() : cur.lang;
    let strictHooks = o['strict-hooks'] ? true : o['no-strict-hooks'] ? false : cur.strictHooks;
    let chatHooks = o['chat-hooks'] ? true : o['no-chat-hooks'] ? false : cur.chatHooks;
    let committerName = o['committer-name'] && o['committer-name'] !== true ? String(o['committer-name']) : '';
    let committerEmail = o['committer-email'] && o['committer-email'] !== true ? String(o['committer-email']) : '';
    let fromBackup = o['from-backup'] && o['from-backup'] !== true ? String(o['from-backup']) : '';
    // --ps-policy remote-signed: onaysız uygulama (non-interactive kurulumlar için).
    const psFlag = o['ps-policy'] && o['ps-policy'] !== true ? String(o['ps-policy']).toLowerCase() : '';
    const ps = psPolicyCheck();
    const psWanted = psFlag === 'remote-signed' || psFlag === 'remotesigned';
    let fixPs = psWanted && !!ps?.blocked;

    // Hiç parametre verilmediyse ve terminal etkileşimliyse sor
    if (!hasFlags && !o['non-interactive'] && !o.json && input.isTTY && output.isTTY) {
      const rl = readline.createInterface({ input, output });
      try {
        const aMode = (await rl.question(`Varsayılan proje kipi [thin/attached] (${defaultMode}): `)).trim().toLowerCase();
        if (aMode) defaultMode = aMode;
        const aLang = (await rl.question(`Dil tercihi [auto/tr/en] (${lang}): `)).trim().toLowerCase();
        if (aLang) lang = aLang;
        const aHooks = (await rl.question(`Keel kurulu değilse git hook durdursun mu? [e/h] (${strictHooks ? 'e' : 'h'}): `)).trim().toLowerCase();
        if (aHooks === 'e' || aHooks === 'y' || aHooks === 'evet') strictHooks = true;
        else if (aHooks === 'h' || aHooks === 'n' || aHooks === 'hayır' || aHooks === 'hayir') strictHooks = false;
        const aChat = (await rl.question(`Sohbet dökümü arka planda (bekletmeden) otomatik kaydedilsin mi? [e/h] (${chatHooks ? 'e' : 'h'}): `)).trim().toLowerCase();
        if (aChat === 'e' || aChat === 'y' || aChat === 'evet') chatHooks = true;
        else if (aChat === 'h' || aChat === 'n' || aChat === 'hayır' || aChat === 'hayir') chatHooks = false;
        const aName = (await rl.question('Commit kimliği — Ad Soyad (atlamak için Enter): ')).trim();
        if (aName) {
          committerName = aName;
          committerEmail = (await rl.question('Commit kimliği — E-posta: ')).trim();
        }
        const aBkp = (await rl.question('Geri yüklenecek yedek klasörü (yoksa Enter): ')).trim();
        if (aBkp) fromBackup = aBkp;
        if (ps?.blocked && ps.shim) {
          const aPs = (await rl.question(`PowerShell betik izni '${ps.policy}' — npm shim'i (keel.ps1) çalışmaz. RemoteSigned/CurrentUser ayarlansın mı? [e/h] (${fixPs ? 'e' : 'h'}): `)).trim().toLowerCase();
          if (aPs === 'e' || aPs === 'y' || aPs === 'evet') fixPs = true;
          else if (aPs === 'h' || aPs === 'n' || aPs === 'hayır' || aPs === 'hayir') fixPs = false;
        }
      } finally {
        rl.close();
      }
    }

    const saved = writeSettings({ defaultMode, lang, strictHooks, chatHooks });
    let committerSaved = false;
    if (committerName && committerEmail) {
      const rc = runCommitterCli({ root: process.cwd(), name: committerName, email: committerEmail, asJson: true, log: () => {} });
      committerSaved = rc === 0;
    }
    let imported = null;
    if (fromBackup) {
      imported = importBackup({ source: fromBackup });
    }

    let psApplied = null;
    if (fixPs && ps?.blocked) {
      psApplied = applyRemoteSigned() === null ? 'remote-signed' : 'hata';
    }

    const out = { settingsFile: settingsPath(), settings: saved, committerSaved, imported, psPolicy: ps ? { ...ps, applied: psApplied } : null };
    if (o.json) { console.log(JSON.stringify(out, null, 2)); return 0; }
    console.log(`Keel yapılandırıldı (${out.settingsFile}):`);
    console.log(`  defaultMode : ${saved.defaultMode}`);
    console.log(`  lang        : ${saved.lang}`);
    console.log(`  strictHooks : ${saved.strictHooks}`);
    console.log(`  chatHooks   : ${saved.chatHooks}`);
    if (committerSaved) console.log(`  committer   : ${committerName} <${committerEmail}>`);
    if (imported) console.log(`  yedek       : ${imported.restored.length} workspace geri yüklendi`);
    if (psApplied === 'remote-signed') console.log(`  psPolicy    : RemoteSigned/CurrentUser ayarlandı`);
    else if (psApplied === 'hata') console.log(`  psPolicy    : RemoteSigned ayarlanamadı — elle: Set-ExecutionPolicy RemoteSigned -Scope CurrentUser`);
    else if (ps?.blocked && ps.shim) console.log(`  [UYARI] PowerShell betik izni '${ps.policy}': keel.ps1 shim'i çalışmaz — çözüm: Set-ExecutionPolicy RemoteSigned -Scope CurrentUser (ya da keel.cmd kullan)`);
    return 0;
  } catch (e) {
    console.error(`setup: ${e.message}`);
    return 2;
  }
}
