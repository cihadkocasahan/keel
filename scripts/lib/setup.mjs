// setup.mjs — Keel kullanıcı/makine kurulum ve yapılandırma sihirbazı (etkileşimli veya parametreli).
//
//   keel setup                                              etkileşimli sorular (TTY ise) veya mevcut ayar özeti
//   keel setup --show [--json]                              mevcut ayarları göster
//   keel setup --default-mode thin|attached --lang auto|tr|en --strict-hooks
//              --committer-name "<ad>" --committer-email "<eposta>"
//              [--from-backup <yedek-klasörü>] [--non-interactive] [--json]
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
      'committer-name', 'committer-email', 'from-backup',
    ].some((k) => o[k] !== undefined);

    let defaultMode = o['default-mode'] && o['default-mode'] !== true ? String(o['default-mode']).toLowerCase() : cur.defaultMode;
    let lang = o.lang && o.lang !== true ? String(o.lang).toLowerCase() : cur.lang;
    let strictHooks = o['strict-hooks'] ? true : o['no-strict-hooks'] ? false : cur.strictHooks;
    let chatHooks = o['chat-hooks'] ? true : o['no-chat-hooks'] ? false : cur.chatHooks;
    let committerName = o['committer-name'] && o['committer-name'] !== true ? String(o['committer-name']) : '';
    let committerEmail = o['committer-email'] && o['committer-email'] !== true ? String(o['committer-email']) : '';
    let fromBackup = o['from-backup'] && o['from-backup'] !== true ? String(o['from-backup']) : '';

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

    const out = { settingsFile: settingsPath(), settings: saved, committerSaved, imported };
    if (o.json) { console.log(JSON.stringify(out, null, 2)); return 0; }
    console.log(`Keel yapılandırıldı (${out.settingsFile}):`);
    console.log(`  defaultMode : ${saved.defaultMode}`);
    console.log(`  lang        : ${saved.lang}`);
    console.log(`  strictHooks : ${saved.strictHooks}`);
    console.log(`  chatHooks   : ${saved.chatHooks}`);
    if (committerSaved) console.log(`  committer   : ${committerName} <${committerEmail}>`);
    if (imported) console.log(`  yedek       : ${imported.restored.length} workspace geri yüklendi`);
    return 0;
  } catch (e) {
    console.error(`setup: ${e.message}`);
    return 2;
  }
}
