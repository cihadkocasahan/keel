// flow-test.mjs — uçtan uca akış testi (eski flow-test.ps1) ve tekrar koşucusu (eski flow-converge.ps1).
// Proje doğuşu (MCP) + fabrika üretimi (şablon, skill, ekip) ve kapıları (R14, R24, R23).
// Keel kökünü değiştirmez: geçici bir keel kopyasında koşar, sonunda kopyayı siler.
//   node scripts/keel.mjs flow-test [--keep]
//   node scripts/keel.mjs flow-converge [--runs 3] [--require-green 2]
// flow-test çıkışı: 0 tamam · 1 FAIL. flow-converge: 0 olgun · 1 tur sınırında yeşil yok · 2 aynı hata tekrar etti.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { slugify, today } from './util.mjs';
import { verify } from './verify.mjs';
import { newTemplate, newSkills, newTeam } from './make.mjs';
import { callMcp, mcpText } from './alignment-test.mjs';

// Kopyaya girmeyenler: Git geçmişi, yerel çalışma alanları, bağımlılıklar.
const SKIP = new Set(['.git', 'projects', 'keels', 'node_modules', 'target', 'site', '.agentwork', '.zwork']);

export function copyKeel(keelRoot, dest) {
  mkdirSync(dest, { recursive: true });
  for (const name of readdirSync(keelRoot)) {
    if (SKIP.has(name)) continue;
    cpSync(path.join(keelRoot, name), path.join(dest, name), { recursive: true, verbatimSymlinks: true, filter: (src) => !src.endsWith(`${path.sep}.agents${path.sep}skills`) });
  }
  return dest;
}

const failLine = (v) => `FAIL: ${v.fail}${v.findings.filter((f) => f.severity === 'FAIL').slice(0, 3).map((f) => ` ${f.id ?? ''}`).join('')}`;

export async function flowTest(keelRoot, { keep = false } = {}, log = console.log) {
  const fails = [];
  const check = (name, ok, detail = '') => {
    if (ok) log(`[PASS] ${name}`);
    else { log(`[FAIL] ${name}  ${detail}`); fails.push(name); }
  };
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-flow-'));
  const root = copyKeel(keelRoot, path.join(tmp, 'keel'));
  const quiet = () => {};
  const date = today();
  try {
    log('');
    log(`── 1) Proje doğuşu (MCP) · keel kopyası: ${root} ──`);
    const projRel = 'projects/_flow-test';
    const projAbs = path.join(root, projRel);
    const answersRel = '.answers/project-flow-test.json';
    mkdirSync(path.join(root, '.answers'), { recursive: true });
    writeFileSync(path.join(root, answersRel), JSON.stringify({
      PROJECT_NAME: 'Flow Test', OWNER: 'Test Fixture', DATE: date, VERSION: '0.1.0', START: 'node scripts/keel.mjs verify',
      DOMAIN: 'Akış testi — MCP ile proje doğuşu ve kapılar',
      GOAL: 'Fabrika hattının uçtan uca proje, şablon, skill ve ekip ürettiğini doğrulamak.',
      STACK: 'Node + MCP', CONSTRAINTS: '- Geçici akış testi projesidir\n- Ürün kodu içermez',
      ROLES: '- reviewer: `.agents/personas/reviewer.md` — doğrulama',
      DEV_COMMANDS: '- `node scripts/keel.mjs verify --strict`\n- `node scripts/keel.mjs index --check`',
      DONE_CRITERIA: 'Tüm doğuştan gelen dosyalar ve kapılar yeşil.',
      NOW: '- **Aşama:** akış testi\n- **Aktif iş:** doğrulama\n- **Hazır olan:** iskelet\n- **Hazır olmayan:** yok',
      DECISIONS: `| — | Geçici test projesi | ${date} |`, OPEN_QUESTIONS: '- [?] (yok)',
      NEXT: '1. `node scripts/keel.mjs verify --strict`', LAST_WORK: 'İskelet kuruldu.', DONE: '- İlk kurulum yapıldı.',
      WIP: '- Yok.', TRAPS: '- Test bitince silinir.', ANCHORS: '- `CONTEXT.md`\n- `AGENTS.md`',
    }, null, 2));
    const r = callMcp(path.join(root, 'mcp/keel-server.mjs'), [
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'flow-test', version: '1' } } },
      { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'keel_init_project', arguments: { name: 'Flow Test', path: projRel, answers: answersRel, confirm: true } } },
    ], root);
    const t = mcpText(r.find((m) => m.id === 2));
    check('MCP init exit=0', /exit=0/.test(t), t.split('\n')[0]);
    check('MCP init verify yeşil', /verify exit=0/.test(t));
    check('proje klasörü oluştu', existsSync(projAbs));
    for (const item of ['AGENTS.md', 'CONTEXT.md', 'CHANGELOG.md', 'agent.config.json', '.agents', 'templates', 'scripts', 'skills', 'teams', 'designer', 'mcp', 'mcp/keel-server.mjs']) {
      check(`doğuştan: ${item}`, existsSync(path.join(projAbs, item)));
    }

    log('');
    log('── 2) Şablon üretimi (designer) ──');
    const tplId = 'flow-tpl-test';
    const brief = path.join(root, 'designer/briefs', `${tplId}.json`);
    writeFileSync(brief, JSON.stringify({
      id: tplId, title: 'Flow Şablon Testi', output: `docs/${tplId}.md`, purpose: 'Akış testi için geçici şablon.',
      docTitle: '# Flow Şablon — {{ANS:TOPIC}}',
      meta: [{ id: 'TOPIC', prompt: 'Konu', type: 'text', required: true }],
      sections: [
        { id: 'CONTEXT', heading: 'Bağlam', required: true, type: 'multiline', prompt: 'Bağlam', hint: 'tek paragraf' },
        { id: 'NOTES', heading: 'Notlar', required: false, type: 'multiline', prompt: 'Notlar', hint: 'madde madde' },
      ],
    }, null, 2));
    newTemplate(root, brief, { log: quiet });
    check('şablon dosyası üretildi', existsSync(path.join(root, 'templates', `${tplId}.md`)));
    check('şema dosyası üretildi', existsSync(path.join(root, '.agents/schemas', `${tplId}.json`)));
    let v = verify(root);
    check('şablon sonrası verify --strict = 0 (R14 parite)', v.fail === 0, failLine(v));

    log('');
    log('── 3) Skill üretimi + R24 ──');
    const skillSlug = 'flow-skill-test';
    const pack = path.join(root, 'designer/briefs/flow-skill-pack.json');
    writeFileSync(pack, JSON.stringify({
      pack: 'flow-skill', title: 'Flow Skill Testi', common: { VERSION: '0.1.0', DATE: date },
      skills: [{
        name: skillSlug, TITLE: 'Flow Skill Testi',
        DESCRIPTION: 'Akış testi için geçici skill; tür satırı olmadan R24 vermelidir, satır eklenince yeşile dönmelidir.',
        WHEN: '- Akış testi koşarken', INPUTS: '- Test bağlamı', STEPS: '1. Testi çalıştır.', OUTPUTS: '- Test sonucu', CHECKLIST: '- [ ] Test geçti',
      }],
    }, null, 2));
    await newSkills(root, pack, { nonInteractive: true, log: quiet });
    check('skill dosyası üretildi', existsSync(path.join(root, 'skills', skillSlug, 'SKILL.md')));
    v = verify(root);
    check('türsüz skill → R24 FAIL', v.fail > 0 && v.findings.some((f) => /R24/.test(`${f.id ?? ''} ${f.message ?? ''}`)));
    const rules = path.join(root, '.agents/rules/skills.rules');
    writeFileSync(rules, readFileSync(rules, 'utf8').trimEnd() + `\n${skillSlug}\tcomponent\tgecici test\n`);
    v = verify(root);
    check('tür satırı eklenince verify = 0', v.fail === 0, failLine(v));

    log('');
    log('── 4) Ekip üretimi + R23 ──');
    const teamName = 'Flow Takim';
    const teamSlug = slugify(teamName);
    const teamAnswers = path.join(root, '.answers/team-flow-test.json');
    writeFileSync(teamAnswers, JSON.stringify({
      TEAM_NAME: teamSlug, TITLE: 'Flow Takım',
      DESCRIPTION: 'Akış testi için geçici ekip; kapıları komut + beklenen biçiminde taşımalıdır.',
      VERSION: '0.1.0', DATE: date, MISSION: 'Akış testini uçtan uca koşturmak.', WHEN: '- Akış testi gerektiğinde',
      MEMBERS: `| test-uyesi | \`skills/${skillSlug}/SKILL.md\` | test sonucu |`,
      HANDOFF: `1. test-uyesi → \`skills/${skillSlug}/SKILL.md\` → sonuç`,
      GATES: '1. Denetim: `node scripts/keel.mjs verify --strict` → 0 FAIL', ESCALATION: '- Geri alınamaz işlem',
    }, null, 2));
    await newTeam(root, teamName, { answers: teamAnswers, nonInteractive: true, log: quiet });
    check('ekip dosyası üretildi', existsSync(path.join(root, 'teams', teamSlug, 'TEAM.md')));
    v = verify(root);
    check('ekip sonrası verify = 0 (R23 kapı komutu)', v.fail === 0, failLine(v));
  } catch (e) {
    check('akış istisnasız bitti', false, e.message);
  } finally {
    log('');
    if (keep) log(`  korundu: ${root}`);
    else rmSync(tmp, { recursive: true, force: true });
  }
  log('');
  if (fails.length) { log(`AKIŞ TESTİ: ${fails.length} FAIL`); return 1; }
  log('AKIŞ TESTİ: TAMAM');
  return 0;
}

export async function flowConverge(keelRoot, { runs = 3, requireGreen = 2 } = {}, log = console.log) {
  let green = 0; let lastSig = ''; let verdict = 1;
  const rows = [];
  for (let i = 1; i <= runs; i++) {
    const started = Date.now();
    const lines = [];
    const code = await flowTest(keelRoot, {}, (l) => lines.push(l));
    const secs = Math.round((Date.now() - started) / 100) / 10;
    const fails = lines.filter((l) => l.startsWith('[FAIL]'));
    const state = code === 0 ? 'TAMAM' : `FAIL (${fails.length})`;
    rows.push({ run: i, state, secs });
    log(`tur ${i}: ${state}  (${secs} sn)`);
    if (code === 0) {
      green++;
      if (green >= requireGreen) { verdict = 0; break; }
      continue;
    }
    green = 0;
    const sig = fails.join('|');
    if (sig && sig === lastSig) {
      log('');
      log('İLERLEME YOK: aynı hata iki tur üst üste tekrar etti. Hat revizyonu gerekiyor.');
      for (const f of fails.slice(0, 3)) log(`  ${f}`);
      verdict = 2;
      break;
    }
    lastSig = sig;
  }
  log('');
  log('──── özet ────');
  for (const r of rows) log(`  tur ${r.run}: ${r.state.padEnd(10)} ${String(r.secs).padStart(5)} sn`);
  if (verdict === 0) { log(`OLGUN: ${green} ardışık yeşil tur.`); return 0; }
  if (verdict === 2) { log('HAT OLGUN DEĞİL: aynı kusur tekrar ediyor; kaynakta düzelt, sonra tekrar koş.'); return 2; }
  log(`HAT OLGUN DEĞİL: ${runs} turda ${requireGreen} ardışık yeşil yok.`);
  return 1;
}

const int = (v, d) => (v === undefined || v === true ? d : Number.parseInt(String(v), 10) || d);
export const runFlowTestCli = ({ keelRoot, ...o }) => flowTest(keelRoot, { keep: !!o.keep });
export const runFlowConvergeCli = ({ keelRoot, ...o }) => flowConverge(keelRoot, { runs: int(o.runs, 3), requireGreen: int(o['require-green'] ?? o.requiregreen, 2) });
