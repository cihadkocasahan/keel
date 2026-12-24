// ask.mjs — şemadaki soruları sorar, cevapları .answers/<id>.json dosyasına yazar (eski ask.ps1).
//   node scripts/keel.mjs ask <şema> [--answers <dosya>] [--non-interactive] [--force] [--root <kök>]
// Önceki cevaplar varsayılan olur (--force hariç). Etkileşimsizde zorunlu boş soru "[?] <id> — cevap bekliyor".
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { readText, today } from './util.mjs';
import { loadSchema, resolveSchema } from './fill.mjs';

const pending = (id) => `[?] ${id} — cevap bekliyor`;

// prompt(text) → Promise<string>; testte sahte, CLI'da stdin.
export async function ask(root, schemaName, { answers, nonInteractive = false, force = false, prompt, log = console.log, warn = console.warn, now = new Date() } = {}) {
  const schema = loadSchema(resolveSchema(root, schemaName));
  const file = answers ? (path.isAbsolute(answers) ? answers : path.join(root, answers)) : path.join(root, '.answers', schema.id + '.json');
  let prev = {};
  if (existsSync(file) && !force) {
    try { prev = JSON.parse(readText(file)) ?? {}; } catch { prev = {}; }
    log(`Önceki cevaplar yüklendi: ${file}`);
  }
  log('');
  log(`Şema      : ${schema.title ?? schema.id}`);
  log(`Şablon    : ${schema.template ?? ''}`);
  log(`Çıktı     : ${schema.output ? schema.output : '(fill --out ile verilecek)'}`);
  log('');

  const questions = Array.isArray(schema.questions) ? schema.questions : [];
  const result = {};
  let marks = 0;
  for (const [n, q] of questions.entries()) {
    const id = String(q.id);
    let def = Object.prototype.hasOwnProperty.call(prev, id) ? String(prev[id] ?? '') : q.default !== undefined && q.default !== null ? String(q.default) : '';
    if (q.type === 'date' && !def.trim()) def = today(now);
    let val;
    if (nonInteractive) {
      val = def;
      log(`[${n + 1}/${questions.length}] ${id} = ${val}`);
    } else {
      log('');
      log(`[${n + 1}/${questions.length}] ${q.prompt ?? id}`);
      if (q.type === 'multiline') log('  (ilk satırı yaz, sonra ek satırlar; boş satır = cevabı bitir)');
      if (def) log('  varsayılan: ' + def.replace(/\r?\n/g, ' / '));
      val = await prompt('  > ');
      if (!val.trim()) val = def;
      if (q.type === 'multiline') {
        const lines = val.trim() ? [val] : [];
        for (;;) { const more = await prompt('  + '); if (!more.trim()) break; lines.push(more); }
        if (lines.length) val = lines.join('\r\n');
      }
    }
    if (q.required && !String(val).trim()) {
      if (!nonInteractive) {
        for (let tries = 0; !String(val).trim() && tries < 2; tries++) { log('  Bu soru zorunlu, boş geçilemez.'); val = await prompt('  > '); }
      }
      if (!String(val).trim()) { warn(`UYARI: Zorunlu soru cevapsız: ${id} → '[?]' ile işaretlendi`); val = pending(id); marks++; }
    }
    if (q.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(val)) warn(`UYARI: Tarih formatı beklenen YYYY-AA-GG: '${val}'`);
    result[id] = val;
  }
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(result, null, 2));
  log('');
  log('Cevaplar yazıldı: ' + file);
  if (marks) log(`Dikkat: ${marks} zorunlu cevap '[?]' olarak işaretlendi. CONTEXT.md → Açık sorular bölümüne ekle.`);
  return { file, answers: result, marks };
}

export async function runAskCli({ root, schema, answers, nonInteractive, force }) {
  if (!schema) { console.error('ask: şema gerekli — node scripts/keel.mjs ask <şema> [--answers] [--non-interactive] [--force]'); return 2; }
  const rl = nonInteractive ? null : createInterface({ input: process.stdin, output: process.stdout });
  try {
    const r = await ask(root, schema, { answers, nonInteractive, force, prompt: (t) => rl.question(t) });
    console.log('');
    console.log(`Sonraki adım: node ${path.relative(root, process.argv[1] ?? 'scripts/keel.mjs').split(path.sep).join('/') || 'scripts/keel.mjs'} fill ${loadSchema(resolveSchema(root, schema)).id}`);
    return r ? 0 : 1;
  } catch (e) { console.error(`ask: ${e.message}`); return e.exitCode ?? 1; }
  finally { rl?.close(); }
}
