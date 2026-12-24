// alignment-test.mjs — "taze ajan hizalanma" testi (eski alignment-test.ps1).
// Hafızası olmayan bir ajanın yalnız proje dosyalarından ne yapacağını çıkarabildiğini ölçer:
// ne, nerede, sıradaki komut, kapılar, platform vaadi.
//   node scripts/keel.mjs alignment-test                         # proje doğur (MCP), denetle, temizle
//   node scripts/keel.mjs alignment-test --keep                  # üretileni silme
//   node scripts/keel.mjs alignment-test --project <yol> --audit-only
// Çıkış: 0 hizalı (ya da keel kopyası atlandı) · 1 FAIL var
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { readText, today } from './util.mjs';

const read = (file) => (existsSync(file) ? readText(file) : '');

export function getBlock(text, id) {
  const re = new RegExp(`<!--\\s*@id:${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^>]*)-->`);
  const m = re.exec(text);
  if (!m) return '';
  const from = m.index + m[0].length;
  const end = text.indexOf('<!-- @end -->', from);
  return end < 0 ? '' : text.slice(from, end).trim();
}

export const normalizeText = (t) => t.replace(/\s+/g, ' ').trim().replace(/^\d+\.\s*/, '').toLowerCase();

// MCP sunucusuna satır satır JSON-RPC verir, cevapları döndürür.
export function callMcp(server, messages, cwd = path.dirname(path.dirname(server))) {
  const input = messages.map((m) => JSON.stringify(m)).join('\n') + '\n';
  const r = spawnSync(process.execPath, [server], { input, cwd, encoding: 'utf8', timeout: 600000 });
  const out = [];
  for (const line of (r.stdout || '').split('\n')) {
    if (!line.trim()) continue;
    try { out.push(JSON.parse(line)); } catch { /* gürültü */ }
  }
  return out;
}
export const mcpText = (resp) => resp?.result?.content?.[0]?.text ?? (resp?.error ? `ERROR: ${resp.error.message}` : '');

export function alignmentAnswers(date = today()) {
  return {
    PROJECT_NAME: 'Hizalama Testi',
    OWNER: 'Sistem',
    DATE: date,
    VERSION: '0.1.0',
    START: 'node scripts/keel.mjs verify',
    DOMAIN: 'Taze ajan hizalanması — fabrikanın ürettiği proje kendi kendini anlatır',
    GOAL: 'Hiç hafızası olmayan bir ajanın yalnızca dosyalardan ilk komutu ve sıradaki adımı bulması.',
    STACK: 'Node + MCP — ürün kodu yok',
    CONSTRAINTS: '- Test projesi geçicidir\n- Üretim kodu içermez',
    ROLES: '- reviewer: `.agents/personas/reviewer.md` — hizalama raporu',
    DEV_COMMANDS: '- `node scripts/keel.mjs verify --strict`\n- `node scripts/keel.mjs index --check`',
    DONE_CRITERIA: 'Taze ajan dört soruyu dosyalardan cevaplayabiliyor.',
    NOW: '- **Aşama:** hizalama testi\n- **Aktif iş:** ilk komut + sıradaki adım\n- **Hazır olan:** sözleşme\n- **Hazır olmayan:** ürün',
    DECISIONS: `| — | Test projesi kalıcı değil | ${date} |`,
    OPEN_QUESTIONS: '- [?] (yok)',
    NEXT: '1. `node scripts/keel.mjs alignment-test`',
    LAST_WORK: 'İskelet kuruldu.',
    DONE: '- Dört dosya üretildi.',
    WIP: '- Ürün yok.',
    TRAPS: '- Test projesi silinmeden INDEX güncellenmezse `index --check` kırmızı yanar.',
    ANCHORS: '- `CONTEXT.md`\n- `AGENTS.md`',
  };
}

// Denetim: hizalama sözleşmesi proje kopyaları içindir (kind=project).
export function auditAlignment(projAbs, check) {
  const agents = read(path.join(projAbs, 'AGENTS.md'));
  check('AGENTS.md var', agents.trim().length > 0);
  const firstLine = (agents.match(/İlk komut[^\r\n]*/) || [''])[0];
  const files = [...firstLine.matchAll(/[A-Za-z0-9_.\\/-]+\.(?:ps1|mjs)/g)].map((m) => m[0].replace(/^\.?[\\/]/, '').replace(/\\/g, '/'));
  check('ilk komut satırı var', firstLine !== '', 'AGENTS.md → "İlk komut" satırı yok');
  check('ilk komut dosyası projede var', files.length > 0 && files.every((f) => existsSync(path.join(projAbs, f))), `AGENTS.md ilk komut: ${firstLine}`);
  check('session-bootstrap okuma sırasında', agents.includes('session-bootstrap'), 'R21: platform hizası atlanıyor');
  check('session-openup okuma sırasında', agents.includes('session-openup'));
  check('session-close okuma sırasında', agents.includes('session-close'));
  check('platform vaadi yazılı', agents.includes('AGENTS.md` okuyan her platformda') || agents.includes('AGENTS.md okuyan her platformda'), 'platform bağımsızlık cümlesi yok');
  const agentBan = /YASAK|yasak/.test(getBlock(agents, 'CONSTRAINTS'));
  const scopeNote = agents.includes('doğrulama komutlarını çalıştırmasını engellemez') || agents.includes('kısıtın dışındadır');
  check('kısıt kapsamı yazılı (ürün ≠ ajan)', !agentBan || scopeNote, 'AGENTS.md yasak koyuyor ama ürünü mi ajanı mı bağladığını söylemiyor; taze ajan doğrulamayı reddetti');
  check('ekip katmanı keşfedilebilir', agents.includes('team.ps1') || agents.includes('keel.mjs team'), 'AGENTS.md ekip katmanını anmıyor; ajan ekipleri kendiliğinden keşfedemez');
  check('araştırma kuralı yazılı', agents.includes('Araştırma önce yerelden'), 'AGENTS.md araştırmanın yerelden başladığını söylemiyor');

  const ctx = read(path.join(projAbs, 'CONTEXT.md'));
  const handoff = read(path.join(projAbs, 'docs/handoff.md'));
  const now = getBlock(ctx, 'NOW');
  const next = getBlock(ctx, 'NEXT');
  const hNext = getBlock(handoff, 'NEXT');
  check('CONTEXT.md NOW dolu', !!now.trim(), 'R19: aşama yazılmamış');
  check('CONTEXT.md NEXT dolu', !!next.trim(), 'R19: sıradaki adım yazılmamış');
  check('handoff NEXT dolu', !!hNext.trim(), 'devir notunda sıradaki komut yok');
  check('CONTEXT NEXT = handoff NEXT', normalizeText(next) === normalizeText(hNext), `drift: [${normalizeText(next)}] ≠ [${normalizeText(hNext)}]`);

  let card = null;
  try { card = JSON.parse(read(path.join(projAbs, 'agent.config.json'))); } catch { /* yok */ }
  const version = read(path.join(projAbs, '.agents/VERSION')).trim();
  check('agent.config.json var', card !== null);
  check('künye kind=project', card?.kind === 'project', `kind: ${card?.kind ?? ''}`);
  check('künye sürümü = .agents/VERSION', card?.keelVersion === version, `${card?.keelVersion ?? ''} ≠ ${version}`);

  for (const s of ['session-bootstrap', 'session-openup', 'session-close', 'keel-yonetimi']) {
    check(`skill: ${s}`, existsSync(path.join(projAbs, 'skills', s, 'SKILL.md')));
  }

  check('INDEX.md var', existsSync(path.join(projAbs, 'INDEX.md')));
  const projCli = path.join(projAbs, 'scripts/keel.mjs');
  const idx = spawnSync(process.execPath, [projCli, 'index', '--check'], { cwd: projAbs, encoding: 'utf8' });
  check('index --check = 0', idx.status === 0, (idx.stdout || idx.stderr || '').split('\n')[0]);
  const ver = spawnSync(process.execPath, [projCli, 'verify', '--strict'], { cwd: projAbs, encoding: 'utf8' });
  check('verify --strict = 0', ver.status === 0, (ver.stdout || '').split('\n').filter((l) => l.includes('FAIL:')).join(' '));

  const leak = ['AGENTS.md', 'CONTEXT.md', 'CHANGELOG.md', 'docs/handoff.md'].filter((d) => /[A-Za-z]:\\/.test(read(path.join(projAbs, d))));
  check('yazar makinesi yolu sızmıyor', leak.length === 0, leak.join(', '));
  const shims = ['CLAUDE.md', 'GEMINI.md', '.cursor/rules', '.windsurf/rules', '.trae/rules', '.qoder/rules'].filter((s) => existsSync(path.join(projAbs, s)));
  check('platform kopyası üretilmemiş (ADR 0001)', shims.length === 0, shims.join(', '));

  const r = callMcp(path.join(projAbs, 'mcp/keel-server.mjs'), [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'alignment-test', version: '1' } } },
    { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'keel_status', arguments: {} } },
  ]);
  const status = mcpText(r.find((m) => m.id === 2));
  check('MCP keel_status yanıt veriyor', !!status.trim() && !/ERROR/.test(status), status.split('\n')[0]);
}

export function alignmentTest(keelRoot, { project = 'projects/_alignment-test', auditOnly = false, keep = false } = {}, log = console.log) {
  const projAbs = path.resolve(keelRoot, project);
  const projRel = path.relative(keelRoot, projAbs).replace(/\\/g, '/');
  const answers = path.join(keelRoot, '.answers/project-alignment.json');
  const fails = [];
  const check = (name, ok, detail = '') => {
    if (ok) log(`[PASS] ${name}`);
    else { log(`[FAIL] ${name}  ${detail}`); fails.push(name); }
  };

  log('');
  log(`── 0) Hedef: ${projRel} ──`);
  if (!auditOnly) {
    // Güvenlik: hedef silinir. Yalnız alt çizgiyle başlayan, keel içindeki geçici klasör.
    if (!path.basename(projAbs).startsWith('_')) {
      log(`GÜVENLİK: --project yalnız "_" ile başlayan geçici klasörü silebilir (hedef: ${path.basename(projAbs)}).`);
      log('  Mevcut bir projeyi denetlemek için: --project <yol> --audit-only');
      return 1;
    }
    if (projRel.startsWith('..') || path.isAbsolute(projRel)) {
      log(`GÜVENLİK: hedef keel kökünün dışında: ${projAbs}`);
      return 1;
    }
    rmSync(projAbs, { recursive: true, force: true });
    mkdirSync(path.dirname(answers), { recursive: true });
    writeFileSync(answers, JSON.stringify(alignmentAnswers(), null, 2));
    const r = callMcp(path.join(keelRoot, 'mcp/keel-server.mjs'), [
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'alignment-test', version: '1' } } },
      { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'keel_init_project', arguments: { name: 'Hizalama Testi', path: projRel, answers: '.answers/project-alignment.json', confirm: true } } },
    ], keelRoot);
    const t = mcpText(r.find((m) => m.id === 2));
    check('MCP init exit=0', /exit=0/.test(t), t.split('\n')[0]);
    check('proje klasörü oluştu', existsSync(projAbs), projRel);
  }
  if (!existsSync(projAbs)) { log(`[FAIL] hedef proje yok: ${projRel}`); return 1; }

  let kind = '';
  try { kind = JSON.parse(read(path.join(projAbs, 'agent.config.json'))).kind || ''; } catch { /* künyesiz */ }
  if (kind && kind !== 'project') {
    log(`[SKIP] ${projRel} kind=${kind} — hizalama testi proje sözleşmesini ölçer.`);
    log('HİZALAMA: ATLANDI (keel kopyası) — proje kopyalarında --audit-only ile koş.');
    return 0;
  }

  log('');
  log('── 1-6) Sözleşme, durum, kimlik, yetenekler, kapılar, evrensellik ──');
  auditAlignment(projAbs, check);

  log('');
  log('── 7) Temizlik ──');
  if (!auditOnly && !keep) {
    rmSync(projAbs, { recursive: true, force: true });
    rmSync(answers, { force: true });
    const root = path.join(keelRoot, 'scripts/keel.mjs');
    spawnSync(process.execPath, [root, 'index'], { cwd: keelRoot, encoding: 'utf8' });
    check('temizlik sonrası kök INDEX güncel', spawnSync(process.execPath, [root, 'index', '--check'], { cwd: keelRoot }).status === 0);
    const rv = spawnSync(process.execPath, [root, 'verify', '--strict'], { cwd: keelRoot, encoding: 'utf8' });
    check('temizlik sonrası kök verify = 0', rv.status === 0, (rv.stdout || '').split('\n').filter((l) => l.includes('FAIL:')).join(' '));
  } else {
    if (keep) log(`  korundu: ${projRel} (inceleme modu; kök INDEX bilinçli bayat, commit etme)`);
    else log(`  denetim modu: hiçbir dosya yazılmadı (${projRel})`);
    if (!auditOnly) rmSync(answers, { force: true });
  }

  log('');
  if (fails.length) { log(`HİZALAMA: ${fails.length} FAIL — taze ajan bu projede kendini hizalayamaz.`); return 1; }
  log('HİZALAMA: TAMAM — taze ajan ne, nerede, sıradaki komut ve kapıları dosyalardan okuyabiliyor.');
  return 0;
}

export function runAlignmentTestCli({ keelRoot, ...o }) {
  return alignmentTest(keelRoot, {
    project: o.project && o.project !== true ? String(o.project) : (o._?.[0] ?? 'projects/_alignment-test'),
    auditOnly: !!(o['audit-only'] || o.auditonly), keep: !!o.keep,
  });
}
