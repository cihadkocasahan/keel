// context.mjs — oturum açılış (open) ve kapanış (close) kontrolü.
//
//   node scripts/keel.mjs context open  [--root <proje>] [--compact] [--handoff-id <kimlik>]
//   node scripts/keel.mjs context close [--root <proje>] [--compact] [--skip-verify]
//
// Çıkış kodu bulunan sorun sayısıdır (0 temiz). scripts/sync-context.ps1 bu modüle devreden
// ince sarmalayıcıdır; kök verilmezse betiğin bulunduğu projenin kökü kullanılır.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { readSessions, sessionCommand, sessionFiles } from './session.mjs';
import { docCheck } from './doc-check.mjs';
import { binRel, hasTool, readText } from './util.mjs';
import { runVerifyCli } from './verify.mjs';
import { closeProblems } from './adim.mjs';

const lines = (s) => String(s ?? '').split(/\r?\n/);
const gitLines = (root, args) => {
  const r = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error || r.status !== 0) return null;
  return lines(r.stdout).filter((l) => l.length);
};
const has = (root, rel) => existsSync(path.join(root, rel));
const read = (root, rel) => readText(path.join(root, rel));
const dirs = (dir) => { try { return readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort(); } catch { return []; } };

export function contextOpen(root, { compact = false, handoffId = '' } = {}, log = console.log) {
  if (handoffId) {
    try { return sessionCommand(root, 'show', { id: handoffId }, log); }
    catch (e) { console.error(`context: ${e.message}`); return 1; }
  }
  let issues = 0;
  log('=== Session Openup ===');
  log('Çalışma kuralları: .agents/workflows/orchestration.md (araç seçimi, betik kullanımı, oturum ve devir)');
  if (has(root, '.agents/keel-alignment.json')) log('Keel hizalama kaydı: .agents/keel-alignment.json. Listelenen yolları Git durumuyla karşılaştır.');
  log(`Devir kimliği varsa önce node ${binRel(root)}/keel.mjs context open --handoff-id <kimlik>, ardından session start --agent <ad> --from-handoff <kimlik> kullan.`);
  log(`Devir kimliği oluşmadan başlanmış iş için mevcut dosya kapsamıyla session start --agent <ad> --scope <kapsam> kullan; komutlar: node ${binRel(root)}/keel.mjs help.`);
  if (has(root, '.devin/developer.local.json')) log('Yerel geliştirici profili: .devin/developer.local.json');
  if (has(root, 'tools/README.md')) log('Proje araç dizini: tools/README.md');

  if (has(root, 'CONTEXT.md')) {
    const limit = compact ? 15 : 25;
    log(`--- CONTEXT.md (ilk ${limit} satir) ---`);
    for (const l of lines(read(root, 'CONTEXT.md')).slice(0, limit)) log(l);
  } else {
    log('[EKSIK] CONTEXT.md');
    issues++;
  }

  let sessions = null;
  {
    // Kayıt ana çalışma ağacında: bağlı worktree'den açılışta da tüm oturumlar görünür (ADR 0025).
    try { sessions = existsSync(sessionFiles(root).state) ? readSessions(root) : null; } catch { sessions = null; }
  }
  if (sessions) {
    try {
      const summary = sessions.filter((s) => s.status === 'active').map((s) => {
        const t = Date.parse(s.heartbeatAt);
        const stale = !Number.isNaN(t) && (Date.now() - t) / 3600000 >= 4 ? ' [BAYAT]' : '';
        const wt = s.isolated ? ` dal ${s.branch}→${s.base}` : '';
        return `${s.id}(${s.agent}:${[].concat(s.scope ?? []).join(',')}${wt})${stale}`;
      });
      log('oturumlar (aktif): ' + (summary.length ? summary.join(' ; ') : 'yok'));
    } catch { sessions = null; }
  }
  if (!sessions && has(root, '.agents/claims.md')) {
    const all = lines(read(root, '.agents/claims.md')).filter((l) => l.startsWith('|'));
    const rows = all.filter((l) => !/^\|(\s*Oturum|\s*---|\s*\*\(bo)/i.test(l));
    if (compact) log('claims: ' + (rows.length ? rows.join(' ; ') : 'yok'));
    else { log(''); log('--- .agents/claims.md ---'); for (const l of all) log(l); }
  }
  if (sessions) {
    const closed = sessions.filter((s) => s.status === 'closed').sort((a, b) => String(b.endedAt).localeCompare(String(a.endedAt))).slice(0, 3);
    for (const e of closed) log(`devir: ${e.id} | ${e.agent} → ${e.toAgent ?? ''}`);
    if (closed.length) log(`İşe özel devir: node ${binRel(root)}/keel.mjs context open --handoff-id <kimlik>`);
  }

  if (has(root, '.agents/adapters/README.md')) {
    if (compact) {
      let names = [];
      try {
        names = readdirSync(path.join(root, '.agents/adapters'), { withFileTypes: true })
          .filter((d) => d.isFile() && d.name.toLowerCase().endsWith('.md') && !['readme.md', '_template.md'].includes(d.name.toLowerCase()))
          .map((d) => d.name.slice(0, -3)).sort();
      } catch { /* okunamadı */ }
      log('adapters: ' + (names.length ? names.join(', ') : 'yalniz _template') + ' (ozel ihtiyacin varsa ekle)');
    } else {
      log(''); log('--- .agents/adapters (Kayitli Adaptorler) ---');
      for (const l of lines(read(root, '.agents/adapters/README.md')).filter((x) => x.startsWith('|'))) log(l);
      log('[NOT] Kendi runtime ihtiyacin varsa .agents/adapters/<runtime>.md ekleyip tabloya isle.');
    }
  }

  const skills = new Map();
  for (const base of ['skills', '.agents/skills']) {
    for (const name of dirs(path.join(root, base))) {
      if (!skills.has(name) && existsSync(path.join(root, base, name, 'SKILL.md'))) skills.set(name, `${base}/${name}/SKILL.md`);
    }
  }
  const skillNames = [...skills.keys()].sort();
  if (compact) log('skills: ' + (skillNames.length ? skillNames.join(', ') : 'proje içi yok'));
  else {
    log(''); log('--- Skills ---');
    for (const n of skillNames) log('  - ' + skills.get(n));
    if (!skillNames.length) log('  (proje içi skill yok)');
  }

  const teams = dirs(path.join(root, 'teams')).filter((n) => existsSync(path.join(root, 'teams', n, 'TEAM.md')));
  if (has(root, '.agents/project-workflow.json')) {
    try {
      const wf = JSON.parse(read(root, '.agents/project-workflow.json'));
      const roles = [].concat(wf.roles ?? []);
      log(`ekip: ${wf.team ?? ''} | tum ekipler: ${teams.length ? teams.join(', ') : '-'} | roller: ${roles.length ? roles.join(', ') : '-'} | kabul: .agents/project-workflow.json`);
    } catch {
      log('[HATA] .agents/project-workflow.json okunamadi.');
      issues++;
    }
  } else if (teams.length) log('ekipler: ' + teams.join(', '));
  if (has(root, '.agents/workflows/orchestration.md')) {
    log('orkestrasyon: .agents/workflows/orchestration.md (subagent/swarm max derinlik 2 | loop 2 tekrar kilidi)');
  }

  if (has(root, '.agents/user-profile.md')) {
    const up = lines(read(root, '.agents/user-profile.md'))
      .filter((l) => l.startsWith('- ') && !/\(aktif |\(ikincil |\(aktif iş bitince|\*\(boş\)\*/i.test(l));
    if (up.length) {
      if (compact) {
        let p = up.filter((l) => /\*\*\[(P[0-2]|KUYRUK)\]\*\*|^- \*\*Dil/.test(l)).slice(0, 6);
        if (!p.length) p = up.slice(0, 3);
        log('kullanici/oncelikler: ' + p.join(' | '));
      } else {
        log(''); log('--- .agents/user-profile.md (Tarz & Oncelikler) ---');
        for (const l of up) log('  ' + l);
      }
    }
  }

  const st = gitLines(root, ['status', '--short']) ?? [];
  if (compact) log('git: ' + (st.length ? `${st.length} degisiklik` : 'temiz'));
  else {
    log(''); log('--- git status --short ---');
    if (st.length) for (const l of st) log('  ' + l);
    else log('  (temiz)');
  }
  return issues;
}

export function contextClose(root, { compact = false, skipVerify = false } = {}, log = console.log) {
  let issues = 0;
  if (!compact) log('=== sync-context (Close) ===');
  const checks = [
    ['AGENTS.md', 'AGENTS.md'], ['CONTEXT.md', 'CONTEXT.md'], ['CHANGELOG.md', 'CHANGELOG.md'],
    ['.agents/claims.md', 'claims.md'], ['.agents/adapters/README.md', 'adapters/README.md'], ['docs/handoff.md', 'docs/handoff.md'],
  ];
  for (const [rel, label] of checks) {
    const full = path.join(root, rel);
    if (existsSync(full)) {
      if (!compact) log(`[OK]   ${label} (${Math.trunc((Date.now() - statSync(full).mtimeMs) / 86400000)} gun once)`);
    } else {
      log(`[EKSIK] ${label} - ${rel}`);
      issues++;
    }
  }

  const dirty = gitLines(root, ['status', '--porcelain']);
  if (!compact) {
    log(''); log('--- git durumu ---');
    if (dirty === null) log('git deposu degil veya git yok.');
    else if (dirty.length) {
      log(`${dirty.length} dosyada commit'lenmemis degisiklik var.`);
      for (const l of dirty.slice(0, 15)) log('  ' + l);
    } else log('Working tree temiz.');
  }

  if (!skipVerify) {
    // doc-check bilgi verir; sonucu sorun sayısına girmez.
    if (hasTool(root, 'doc-check.ps1', 'keel.mjs')) docCheck(root, {}, log);
    if (hasTool(root, 'verify.ps1', 'keel.mjs')) {
      if (!compact) { log(''); log('--- verify ---'); }
      if (runVerifyCli({ root, compact, log }) !== 0) issues++;
    }
  }

  // ADR 0037: atlanan zorunlu adım ve kaydedilmemiş seçim kapanışı kırmızı yapar.
  for (const p of closeProblems(root, { ignore: ['kapat', 'acilis'] })) { log(`  [ADIM] ${p}`); issues++; }

  if (!compact) log('');
  log(issues === 0 ? 'Tum kontroller gecti.' : `${issues} sorun var - CONTEXT/handoff guncelle veya drift duzelt.`);
  return issues;
}

export function runContextCli({ root, mode = 'close', compact = false, skipVerify = false, handoffId = '' }) {
  const m = String(mode).toLowerCase();
  if (m === 'open') return contextOpen(root, { compact, handoffId });
  if (m === 'close') return contextClose(root, { compact, skipVerify });
  console.error('context: kip open veya close olmalı.');
  return 2;
}
