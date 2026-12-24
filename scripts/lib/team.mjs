// team.mjs — ekip kapılarını sıraya bağlar (eski team.ps1): bir adım, öncekiler geçmeden "geçti" sayılmaz.
//   node scripts/keel.mjs team <ekip>                     # durum + sıradaki adım
//   node scripts/keel.mjs team <ekip> --pass 1 [--run]    # 1. kapıyı geçti işaretle (--run: komutu koş, 0 ise geç)
//   node scripts/keel.mjs team <ekip> --fail 2 --note "test kırmızı"
// Kütük: docs/team/<ekip>.json. Kapılar TEAM.md → GATES bloğundaki satırlardan okunur:
// satırdaki ilk `komut` kapı komutudur, "→" sonrası beklenen sonuçtur.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { binRel, isoLocal, readText, slugify } from './util.mjs';

function block(text, key) {
  const start = text.indexOf(`<!-- @id:${key}`);
  if (start < 0) return '';
  const openEnd = text.indexOf('-->', start);
  if (openEnd < 0) return '';
  const end = text.indexOf('<!-- @end -->', openEnd);
  return end < 0 ? '' : text.slice(openEnd + 3, end);
}

export function parseGates(teamText) {
  const gates = [];
  for (const line of block(teamText, 'GATES').split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    const command = t.match(/`([^`]+)`/)?.[1] ?? '';
    const i = t.indexOf('→');
    gates.push({ step: gates.length + 1, label: t.replace(/`[^`]+`/g, '').trim(), command, expect: i >= 0 ? t.slice(i + 1).trim() : '' });
  }
  return gates;
}

// Kapı komutu `node …` ise (ADR 0020: tek dil) doğrudan sistem kabuğuyla koşulur. Eski TEAM.md'lerdeki
// PowerShell komutları (`scripts/verify.ps1 -Strict`, `.\scripts\...`) PowerShell varsa onunla koşulur.
export function runGate(root, command) {
  let cmd = command.trim();
  if (/^node\s/.test(cmd)) {
    const r = spawnSync(cmd, { cwd: root, encoding: 'utf8', shell: true });
    return { code: r.status ?? 1, out: (r.stdout ?? '') + (r.stderr ?? ''), cmd };
  }
  if (/^scripts\//.test(cmd)) cmd = './' + cmd;
  if (process.platform === 'win32') cmd = cmd.replace(/\//g, '\\');
  for (const shell of process.platform === 'win32' ? ['powershell', 'pwsh'] : ['pwsh']) {
    const r = spawnSync(shell, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', `${cmd} 2>&1; exit $LASTEXITCODE`], { cwd: root, encoding: 'utf8' });
    if (r.error?.code === 'ENOENT') continue;
    return { code: r.status ?? 1, out: (r.stdout ?? '') + (r.stderr ?? ''), cmd };
  }
  const r = spawnSync(command.trim(), { cwd: root, encoding: 'utf8', shell: true });
  return { code: r.status ?? 1, out: (r.stdout ?? '') + (r.stderr ?? ''), cmd };
}

export function team(root, name, { pass = 0, fail = 0, run = false, note = '', log = console.log, runner = runGate } = {}) {
  const slug = slugify(name ?? '');
  const teamFile = path.join(root, 'teams', slug, 'TEAM.md');
  if (!existsSync(teamFile)) throw Object.assign(new Error(`Ekip bulunamadı: teams/${slug}/TEAM.md`), { exitCode: 1 });
  const gates = parseGates(readText(teamFile));
  if (!gates.length) throw Object.assign(new Error(`Kapı bulunamadı: teams/${slug}/TEAM.md §5`), { exitCode: 1 });

  const ledgerDir = path.join(root, 'docs/team');
  mkdirSync(ledgerDir, { recursive: true });
  const ledgerPath = path.join(ledgerDir, slug + '.json');
  const states = new Map();
  if (existsSync(ledgerPath)) {
    const ledger = JSON.parse(readFileSync(ledgerPath, 'utf8').replace(/^﻿/, ''));
    for (const s of [ledger?.steps ?? []].flat()) if (s) states.set(Number(s.step), s);
  }
  const save = () => {
    const steps = gates.map((g) => {
      const s = states.get(g.step);
      return { step: g.step, gate: g.label, command: g.command, expect: g.expect,
        status: s ? String(s.status ?? '') : 'pending', at: s ? String(s.at ?? '') : '', note: s ? String(s.note ?? '') : '' };
    });
    writeFileSync(ledgerPath, JSON.stringify({ team: slug, updatedAt: isoLocal(), steps }, null, 2));
  };
  const blockerBefore = (step) => { for (let i = 1; i < step; i++) if (states.get(i)?.status !== 'passed') return i; return 0; };

  log('');
  log(`Ekip: ${slug}  (kütük: ${path.relative(root, ledgerPath).split(path.sep).join('/')})`);
  log('');
  if (pass > 0) {
    if (pass > gates.length) throw Object.assign(new Error(`Adım yok: ${pass} (1..${gates.length})`), { exitCode: 1 });
    const blocker = blockerBefore(pass);
    if (blocker) { log(`Bekleniyor: önce adım ${blocker} 'passed' olmalı. Sıra atlanamaz.`); return 2; }
    const g = gates[pass - 1];
    if (run) {
      if (!g.command.trim()) throw Object.assign(new Error(`Adım ${pass} için komut yok.`), { exitCode: 1 });
      log(`Kapı çalışıyor: ${g.command}`);
      const r = runner(root, g.command);
      if (r.code !== 0) {
        log(r.out);
        states.set(pass, { step: pass, status: 'failed', at: isoLocal(), note: `exit=${r.code}` });
        save();
        log(`Adım ${pass} KIRMIZI (exit=${r.code}) — sonraki adım açılmaz.`);
        return 1;
      }
      log('Kapı yeşil (exit=0).');
    }
    states.set(pass, { step: pass, status: 'passed', at: isoLocal(), note });
    save();
    log(`Adım ${pass} geçti olarak yazıldı.`);
  } else if (fail > 0) {
    if (fail > gates.length) throw Object.assign(new Error(`Adım yok: ${fail}`), { exitCode: 1 });
    states.set(fail, { step: fail, status: 'failed', at: isoLocal(), note });
    save();
    log(`Adım ${fail} kırmızı olarak yazıldı: ${note}`);
  }

  const cut = (s, n) => (s.length > n ? s.slice(0, n) : s);
  log(`${'#'.padEnd(4)} ${'Kapı'.padEnd(42)} ${'Durum'.padEnd(9)} Beklenen`);
  for (const g of gates) {
    const st = states.get(g.step)?.status ?? 'pending';
    log(`${String(g.step).padEnd(4)} ${cut(g.label, 40).padEnd(42)} ${String(st).padEnd(9)} ${cut(g.expect, 46)}`);
  }
  const next = gates.find((g) => states.get(g.step)?.status !== 'passed');
  log('');
  if (!next) { log('Tüm kapılar geçti — ekip işi kapanabilir.'); return 0; }
  log(`Sıradaki: adım ${next.step} — ${next.label}`);
  log(`  node ${binRel(root)}/keel.mjs team ${slug} --pass ${next.step} --run`);
  return 0;
}

export function runTeamCli({ root, team: name, pass, fail, run, note }) {
  if (!name) { console.error(`team: ekip adı gerekli — node ${binRel(root)}/keel.mjs team <ekip> [--pass N [--run]] [--fail N --note ".."]`); return 2; }
  try { return team(root, name, { pass: Number(pass) || 0, fail: Number(fail) || 0, run: !!run, note: note ? String(note) : '' }); }
  catch (e) { console.error(`team: ${e.message}`); return e.exitCode ?? 1; }
}
