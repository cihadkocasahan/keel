// session-retro.mjs — yerel oturum izleri ve doğrulama çıktılarından tekrarlayan tuzakları ve iyileştirmeleri çıkarır.
//
//   node scripts/kit.mjs session-retro [--root <proje>] [--last 50] [--stale-hours 4] [--run-checks] [--write-report] [--json]
//
// scripts/session-retro.ps1 bu modüle devreden ince sarmalayıcıdır.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { docCheck } from './doc-check.mjs';
import { readSessions } from './session.mjs';
import { isoLocal, readText, today } from './util.mjs';
import { formatFinding, verify } from './verify.mjs';

const fileLines = (p) => {
  const l = readText(p).split(/\r\n|\n|\r/);
  if (l.at(-1) === '') l.pop();
  return l;
};
const blank = (v) => v === undefined || v === null || String(v).trim() === '';
const str = (v) => (v === undefined || v === null ? '' : String(v));
// [Math]::Round: yarımda çifte yuvarlar.
const roundEven = (x) => { const f = Math.floor(x), d = x - f; return d > 0.5 ? f + 1 : d < 0.5 ? f : (f % 2 === 0 ? f : f + 1); };

export function sessionRetro(root, { last = 50, staleHours = 4, runChecks = false, writeReport = false } = {}) {
  const logFile = path.join(root, '.agents/logs/sessions.jsonl');
  const notesFile = path.join(root, '.zwork/memory/notes.jsonl');

  // 1) Oturum kayıtları: sessions.json + sessions.jsonl son N satır, kimliğe göre en güncel kayıt.
  const byId = new Map();
  for (const s of readSessions(root)) if (s?.id) byId.set(String(s.id), s);
  if (existsSync(logFile)) {
    for (const ln of last > 0 ? fileLines(logFile).slice(-last) : []) {
      if (!ln.trim()) continue;
      try { const r = JSON.parse(ln); if (r?.id) byId.set(String(r.id), r); } catch { /* bozuk satır */ }
    }
  }
  const all = [...byId.values()];
  const notesCount = existsSync(notesFile) ? fileLines(notesFile).filter((l) => l.trim()).length : 0;

  // 2) Metrikler
  let active = 0, closed = 0, released = 0, unverified = 0, redacted = 0, durationSum = 0, durationCount = 0;
  const staleActive = [], failureMentions = [];
  const claimed = new Set(), agents = {}, stageCounts = {}, scopeCounts = new Map();
  for (const s of all) {
    if (s.fromHandoff) claimed.add(String(s.fromHandoff).toLowerCase());
    const ag = s.agent ? String(s.agent) : 'unknown';
    agents[ag] = (agents[ag] ?? 0) + 1;
    const stg = s.stage ? String(s.stage) : 'unknown';
    stageCounts[stg] = (stageCounts[stg] ?? 0) + 1;
    if (!blank(s.durationSec) && Number.isFinite(Number(s.durationSec))) { durationSum += roundEven(Number(s.durationSec)); durationCount++; }
    for (const sc of [].concat(s.scope ?? [])) {
      const k = str(sc);
      if (k.trim()) scopeCounts.set(k, (scopeCounts.get(k) ?? 0) + 1);
    }
    const st = str(s.status);
    if (st === 'active') {
      active++;
      const t = Date.parse(str(s.heartbeatAt));
      if (!Number.isNaN(t) && (Date.now() - t) / 3600000 >= staleHours) staleActive.push({ id: str(s.id), agent: ag, heartbeatAt: str(s.heartbeatAt) });
    } else if (st === 'closed') {
      closed++;
      if (blank(s.verification)) unverified++;
    } else if (st === 'released') released++;
    const sum = str(s.summary);
    if ([sum, str(s.next), str(s.verification)].some((x) => x.includes('[gizlendi]'))) redacted++;
    if (/(hata|fail|error|bug|drift|timeout|cakisma|tekrar|block|engel|bozuk)/i.test(sum)) failureMentions.push({ id: str(s.id), agent: ag, summary: sum });
  }
  const unclaimedHandoffs = all
    .filter((s) => str(s.status) === 'closed' && (!blank(s.toAgent) || !blank(s.next)) && !claimed.has(str(s.id).toLowerCase()))
    .map((s) => ({ id: str(s.id), from: str(s.agent), toAgent: str(s.toAgent), next: str(s.next) }));
  const hotspots = [...scopeCounts].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([scope, count]) => ({ scope, count }));

  // 3) İsteğe bağlı canlı doğrulama taraması
  const liveFindings = [];
  if (runChecks) {
    if (existsSync(path.join(root, 'scripts/verify.ps1')) || existsSync(path.join(root, 'scripts/kit.mjs'))) {
      for (const f of verify(root).findings) {
        const line = formatFinding(f);
        if (/^\[(FAIL|WARN)\]/.test(line)) liveFindings.push(line.trim());
      }
    }
    if (existsSync(path.join(root, 'scripts/doc-check.ps1')) || existsSync(path.join(root, 'scripts/kit.mjs'))) {
      docCheck(root, {}, (l) => { const t = String(l).trim(); if (/^\[(DRIFT|HAYALI\/KIRIK REF|MKDOCS KIRIK NAV)\]/.test(t)) liveFindings.push(t); });
    }
  }

  // 4) Deterministik öneriler
  const recommendations = [];
  if (staleActive.length > 0 || released > 0) {
    recommendations.push(`Bayat/serbest bırakılan oturum var (aktif bayat=${staleActive.length}, released=${released}): kapanışta session.ps1 -Action End alışkanlığını güçlendir.`);
  }
  if (unverified > 0) recommendations.push(`${unverified} oturum doğrulama kanıtı olmadan kapatılmış: End çağrısında -Verification parametresini zorunlu tut.`);
  if (redacted > 0) recommendations.push(`${redacted} oturum kaydında hassas ifade maskelendi ([gizlendi]): özetlere sır/parola yazma.`);
  if (unclaimedHandoffs.length > 0) recommendations.push(`${unclaimedHandoffs.length} açık devir (next/toAgent) henüz -FromHandoff ile devralınmadı.`);
  const hotDupes = hotspots.filter((h) => h.count >= 2);
  if (hotDupes.length > 0) {
    recommendations.push(`Sıcak kapsam noktaları (${hotDupes.map((h) => `${h.scope} (${h.count}x)`).join(', ')}): paralel çakışmayı önlemek için alt modüllere böl.`);
  }
  if (failureMentions.length > 0) recommendations.push(`${failureMentions.length} oturum özetinde hata/drift/çakışma geçti: kök nedeni kalıcı kurala veya teste çevir.`);
  if (liveFindings.length > 0) recommendations.push(`Canlı doğrulamada ${liveFindings.length} bulgu var: düzeltmeden milestone kapatma.`);
  if (!recommendations.length) recommendations.push('Belirgin tekrarlayan anomali yok; oturum ve dogrulama disiplini saglikli.');

  // 4b) İz → kural taslağı
  const ruleDrafts = hotDupes.map((h) => `AGENTS.md / TEAM.md kural taslagi: \`${h.scope}\` (${h.count} oturum) ortak darbogaz; alt modullere ayir veya tek sorumlu ata.`);
  if (unverified >= 2) ruleDrafts.push(`AGENTS.md kural taslagi: Oturum kapanisinda \`-Verification\` kaniti bos birakilamaz (${unverified} dogrulamasiz kapanis).`);
  if (redacted >= 1) ruleDrafts.push(`AGENTS.md R7 hatirlatma taslagi: Ozet/devir metinlerinde sir yerine yalniz env/ayar adi yaz (${redacted} maskeleme).`);
  if (failureMentions.length >= 2) ruleDrafts.push(`AGENTS.md Bilinen Tuzaklar taslagi: Son oturumlarda ${failureMentions.length} kez hata/drift/cakisma raporlandi; kok nedeni test kapisina ekle.`);

  const report = {
    root, generatedAt: isoLocal(), totalSessions: all.length, activeCount: active, closedCount: closed, releasedCount: released,
    staleActive, unverifiedClosedCount: unverified, redactedCount: redacted, unclaimedHandoffs, agents, stageCounts,
    avgDurationSec: durationCount ? roundEven(durationSum / durationCount) : 0, hotspots, failureMentions, notesCount,
    liveFindings, recommendations, ruleDrafts,
  };

  let reportPath = '';
  if (writeReport) {
    const logsDir = path.join(root, '.agents/logs');
    mkdirSync(logsDir, { recursive: true });
    const day = today();
    reportPath = path.join(logsDir, `retro-${day}.md`);
    const md = [
      `# Oturum Retrospektif Raporu — ${day}`, '',
      `- **Kök:** \`${root}\``,
      `- **Toplam oturum:** ${all.length} (aktif: ${active}, kapalı: ${closed}, serbest: ${released})`,
      `- **Doğrulamasız kapanış:** ${unverified} · **Maskelenen sır:** ${redacted} · **Bellek notu:** ${notesCount}`, '',
      '## Sıcak Kapsamlar',
      hotspots.length ? hotspots.map((h) => `- \`${h.scope}\` (${h.count}x)`).join('\r\n') : '- (yok)', '',
      '## Öneriler',
      recommendations.map((r) => `- ${r}`).join('\r\n'),
    ];
    if (liveFindings.length) md.push('', '## Canlı Bulgular', liveFindings.map((f) => `- \`${f}\``).join('\r\n'));
    writeFileSync(reportPath, md.join('\r\n') + '\r\n');
  }
  return { report, reportPath };
}

export function printRetro({ report, reportPath }, log = console.log) {
  const r = report;
  if (reportPath) log(`[rapor] ${reportPath}`);
  log(`session-retro: ${r.root}`);
  log(`  oturumlar : toplam=${r.totalSessions} | aktif=${r.activeCount} (bayat=${r.staleActive.length}) | kapali=${r.closedCount} (dogrulamasiz=${r.unverifiedClosedCount}) | serbest=${r.releasedCount}`);
  log(`  iz/bellek : maskelenen=${r.redactedCount} | acik-devir=${r.unclaimedHandoffs.length} | bellek-notu=${r.notesCount} | ort-sure=${r.avgDurationSec}sn`);
  if (r.hotspots.length) log(`  sicak alan: ${r.hotspots.map((h) => `${h.scope}(${h.count})`).join(', ')}`);
  if (r.liveFindings.length) {
    log('  --- canli bulgular ---');
    for (const f of r.liveFindings) log(`  ${f}`);
  }
  log('  --- oneriler ---');
  for (const rec of r.recommendations) log(`  - ${rec}`);
  if (r.ruleDrafts.length) {
    log('  --- kural taslaklari (trace->kural) ---');
    for (const d of r.ruleDrafts) log(`  + ${d}`);
  }
}

export function runSessionRetroCli({ root, last, staleHours, runChecks, writeReport, json }) {
  try {
    if (!existsSync(root)) throw new Error(`Proje klasörü yok: ${root}`);
    const n = (v, d) => { const x = Number(v ?? d); if (!Number.isInteger(x)) throw new Error('--last ve --stale-hours tam sayı olmalı.'); return x; };
    const res = sessionRetro(root, { last: n(last, 50), staleHours: n(staleHours, 4), runChecks, writeReport });
    if (json) console.log(JSON.stringify(res.report, null, 2));
    else printRetro(res);
    return 0;
  } catch (e) {
    console.error(`session-retro: ${e.message}`);
    return 1;
  }
}
