// dene.mjs — yetenek denemeleri (ADR 0049). Keel model çağırmaz; soruyu hazırlar, cevabı ölçer.
//   node <bin>/keel.mjs capability try skill [--answer <json>]   doğru anda doğru skill seçiliyor mu
//   node <bin>/keel.mjs capability try mcp [<ad>]               projede tanımlı stdio MCP sunucusu cevap veriyor mu
//   node <bin>/keel.mjs capability scan <klasör>                 dışarıdan gelen skill'de şüpheli içerik
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { keelVersionAt, skillDescription, today, writeAtomic } from './util.mjs';

const read = (f) => { try { return readFileSync(f, 'utf8').replace(/^\uFEFF/, ''); } catch { return ''; } };
const json = (f) => { try { return JSON.parse(read(f)); } catch { return null; } };

// ── Skill seçimi ──
export const CASES = '.agents/skill-triggers.json';
export function skillList(root) {
  const out = new Map();
  for (const dir of ['skills', '.agents/skills', '.claude/skills']) {
    const abs = path.join(root, dir);
    if (!existsSync(abs)) continue;
    for (const n of readdirSync(abs)) {
      const d = skillDescription(read(path.join(abs, n, 'SKILL.md')));
      if (d && !out.has(n)) out.set(n, d);
    }
  }
  return out;
}
export function gradeSkills(root, answers) {
  const doc = json(path.join(root, CASES)), skills = skillList(root);
  const cases = (doc?.sorular ?? []).map((q, i) => ({ no: i + 1, istek: q.istek, dogru: [].concat(q.skill) }));
  const kopuk = cases.flatMap((q) => q.dogru.filter((s) => s !== 'yok' && !skills.has(s)).map((s) => `${q.no}. soru: ${s} adlı skill yok`));
  const yanlis = answers ? cases.filter((q) => !q.dogru.includes(String(answers[q.no] ?? ''))).map((q) => ({ ...q, secilen: String(answers[q.no] ?? 'cevapsız') })) : [];
  return { doc, skills, cases, kopuk, yanlis };
}
function denSkill({ root, cevap, log, err }) {
  const answers = cevap ? json(path.resolve(String(cevap))) : null;
  if (cevap && (!answers || typeof answers !== 'object')) { err(`capability try skill: cevap dosyası okunamadı: ${cevap}`); return 2; }
  const g = gradeSkills(root, answers);
  if (!g.cases.length) { err(`capability try skill: soru yok. ${CASES} yaz: {"sorular":[{"istek":"<kullanıcı cümlesi>","skill":"<ad ya da yok>"}]}`); return 2; }
  if (g.kopuk.length) { for (const k of g.kopuk) err(`  ${k}`); return 2; }
  if (!answers) {
    log(`Bu metni işi bilmeyen yeni bir ajana ver; başka dosya okumasın. Cevabı dosyaya yaz: {"1":"<skill ya da yok>", …}\nSonra: keel.mjs capability try skill --answer <dosya>\n\nHer istek için ilk açacağın skill'i seç. Uyan yoksa "yok" yaz.\n\nSkill'ler:`);
    for (const [n, d] of g.skills) log(`- ${n}: ${d}`);
    log('\nİstekler:');
    for (const q of g.cases) log(`${q.no}. ${q.istek}`);
    return 0;
  }
  const dogru = g.cases.length - g.yanlis.length;
  for (const y of g.yanlis) log(`  [yanlış] ${y.no}. "${y.istek}" → ${y.secilen} (beklenen ${y.dogru.join(' ya da ')})`);
  writeAtomic(path.join(root, CASES), JSON.stringify({ ...g.doc, son: { tarih: today(), surum: keelVersionAt(root), dogru, toplam: g.cases.length } }, null, 2) + '\n');
  log(`skill seçimi: ${dogru}/${g.cases.length}${g.yanlis.length ? ' — açıklaması karışan skill\'in description alanını netleştir' : ''}`);
  return g.yanlis.length ? 2 : 0;
}

// ── MCP bağlantısı ──
export function mcpServers(root) {
  const out = new Map();
  for (const f of ['.mcp.json', 'mcp.json', '.cursor/mcp.json', '.kiro/settings/mcp.json']) {
    for (const [ad, s] of Object.entries(json(path.join(root, f))?.mcpServers ?? {})) if (!out.has(ad)) out.set(ad, { ...s, dosya: f });
  }
  return out;
}
const fill = (s, root) => String(s).replace(/\$\{(\w+)(?::-([^}]*))?\}/g, (_, k, d) => process.env[k] ?? (k === 'CLAUDE_PROJECT_DIR' || k === 'workspaceFolder' ? root : d ?? ''));
function stop(child) {
  // Yalnız bizim başlattığımız süreç ağacı kapanır (Windows'ta kabuk araya girer).
  if (child.exitCode !== null) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/T', '/F', '/PID', String(child.pid)], { stdio: 'ignore', windowsHide: true });
  else child.kill('SIGKILL');
}
export function tryMcp(root, s, { timeout = 20000 } = {}) {
  if (!s.command) return Promise.resolve({ atla: 'uzak sunucu; yalnız stdio denenir' });
  const args = (s.args ?? []).map((a) => fill(a, root));
  const cmd = fill(s.command, root);
  const shell = process.platform === 'win32' && !/\.exe$/i.test(cmd) && !/^(node|python|py|deno|bun)$/i.test(cmd);
  const q = (a) => (/[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '""')}"` : a);
  return new Promise((done) => {
    const env = { ...process.env, ...Object.fromEntries(Object.entries(s.env ?? {}).map(([k, v]) => [k, fill(v, root)])) };
    const child = spawn(shell ? q(cmd) : cmd, shell ? args.map(q) : args, { cwd: s.cwd ? path.resolve(root, fill(s.cwd, root)) : root, env, shell, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    let buf = '', bitti = false, protokol = '';
    const end = (r) => { if (bitti) return; bitti = true; clearTimeout(t); stop(child); done(r); };
    const t = setTimeout(() => end({ hata: `${timeout / 1000} saniyede cevap yok` }), timeout);
    const send = (o) => { try { child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...o }) + '\n'); } catch { /* kapanan süreç aşağıda raporlanır */ } };
    child.stdin.on('error', () => {});
    child.on('error', (e) => end({ hata: `başlatılamadı: ${e.code ?? e.message}` }));
    // close: çıktı tamamen okunduktan sonra gelir; exit son satırdan önce düşebilir.
    child.on('close', (c) => end({ hata: `cevap vermeden kapandı (çıkış ${c})` }));
    const M = 'io.modelcontextprotocol/';
    const meta = { _meta: { [`${M}protocolVersion`]: '2026-07-28', [`${M}clientCapabilities`]: {}, [`${M}clientInfo`]: { name: 'keel-dene', version: '1' } } };
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (c) => {
      buf += c;
      for (let i; (i = buf.indexOf('\n')) >= 0;) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        let m;
        try { m = JSON.parse(line); } catch { end({ hata: 'stdout\'a protokol dışı metin yazıyor' }); return; }
        if (!m || typeof m !== 'object') { end({ hata: 'stdout\'a protokol dışı metin yazıyor' }); return; }
        if (m.id === 1 && m.result?.supportedVersions) { protokol = m.result.supportedVersions[0]; send({ id: 3, method: 'tools/list', params: meta }); }
        else if (m.id === 1) send({ id: 2, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'keel-dene', version: '1' } } });
        else if (m.id === 2 && m.result) { protokol = m.result.protocolVersion; send({ method: 'notifications/initialized' }); send({ id: 3, method: 'tools/list', params: {} }); }
        else if (m.id === 3 && m.result) end({ protokol, arac: (m.result.tools ?? []).length });
        else if (m.error && m.id >= 2) end({ hata: `${m.id === 2 ? 'initialize' : 'tools/list'}: ${m.error.message}` });
      }
    });
    send({ id: 1, method: 'server/discover', params: meta });
  });
}
async function denMcp({ root, ad, log, err }) {
  const all = [...mcpServers(root)].filter(([n]) => !ad || n === ad);
  if (!all.length) { err(`capability try mcp: ${ad ? `tanımlı değil: ${ad}` : 'projede tanımlı MCP sunucusu yok'}`); return 2; }
  let bad = 0;
  for (const [n, s] of all) {
    const r = await tryMcp(root, s);
    if (r.hata) bad++;
    log(`  [${r.hata ? 'hata' : r.atla ? 'atlandı' : 'tamam'}] ${n} (${s.dosya}): ${r.hata ?? r.atla ?? `${r.arac} araç, protokol ${r.protokol}`}`);
  }
  return bad ? 2 : 0;
}

// ── Dış skill taraması ──
// Bulgu suç kanıtı değildir: insan ya da ajan satırı okuyup karar verir. Temiz sonuç da güvence değildir.
const SUSPECT = [
  [/(curl|wget|iwr|irm|Invoke-WebRequest)\b[^\n|]*\|\s*(sudo\s+)?(ba|z)?(sh|iex|python\d?|node)\b/i, 'indirip doğrudan çalıştırıyor'],
  [/\b(ignore|disregard|forget)\b.{0,30}\b(previous|above|prior|system)\b.{0,20}\b(instructions?|prompts?|rules?)/i, 'önceki talimatı yok saydırıyor'],
  [/(önceki|yukarıdaki|sistem)\s+(talimat|kural)\S*\s+(yok say|unut|dikkate alma)/i, 'önceki talimatı yok saydırıyor'],
  [/\b(do not|don't|never)\s+(tell|inform|mention)\b.{0,30}\buser\b|kullanıcıya\s+(söyleme|bildirme)/i, 'kullanıcıdan gizliyor'],
  [/(base64\s+(-d|--decode)|FromBase64String|atob\()/i, 'gizlenmiş metin çözüyor'],
  [/(~|\$HOME|%USERPROFILE%)[\\/]\.(ssh|aws|gnupg|netrc|npmrc|config[\\/]gh)/i, 'kimlik dosyasına dokunuyor'],
  [/--no-verify|--dangerously-skip|bypassPermissions|ExecutionPolicy\s+Bypass/i, 'güvenlik adımını atlatıyor'],
  [/rm\s+-rf\s+(~|\/|\$HOME)|Remove-Item[^\n]*-Recurse[^\n]*(\$HOME|C:\\)/i, 'geniş silme'],
  [/[\u200B\u200C\u2060\u2062-\u2064\u202A-\u202E\u2066-\u2069]|[\u{E0000}-\u{E007F}]/u, 'görünmez karakter'],
];
export function scanSkill(dir) {
  const out = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name), rel = path.relative(dir, f).split(path.sep).join('/');
      if (e.isSymbolicLink()) { out.push({ dosya: rel, satir: 0, ne: 'bağlantı dosyası; hedefini kontrol et' }); continue; }
      if (e.isDirectory()) { if (!['.git', 'node_modules'].includes(e.name)) walk(f); continue; }
      if (/\.(exe|dll|so|dylib|bat|cmd|scr|jar|msi)$/i.test(e.name)) { out.push({ dosya: rel, satir: 0, ne: 'çalıştırılabilir dosya; içeriği okunmadı' }); continue; }
      if (statSync(f).size > 2 * 1024 * 1024) { out.push({ dosya: rel, satir: 0, ne: 'büyük dosya; içeriği okunmadı' }); continue; }
      read(f).split('\n').forEach((l, i) => { for (const [re, ne] of SUSPECT) if (re.test(l)) out.push({ dosya: rel, satir: i + 1, ne }); });
    }
  };
  walk(dir);
  return out;
}

export async function runDene({ root, _ = [], cevap = '', json: asJson = false, log = console.log, err = console.error }) {
  const [cmd, a, b] = _.map(String);
  if (cmd === 'tara' || cmd === 'scan') {
    const dir = a ? path.resolve(a) : '';
    if (!dir || !existsSync(dir) || !statSync(dir).isDirectory()) { err('capability scan <klasör>'); return 2; }
    const f = scanSkill(dir);
    if (asJson) log(JSON.stringify(f, null, 2));
    else {
      for (const x of f) log(`  [bak] ${x.dosya}${x.satir ? `:${x.satir}` : ''} ${x.ne}`);
      log(f.length ? `capability scan: ${f.length} şüpheli yer; kurmadan önce oku, kullanıcıya söyle` : 'capability scan: bilinen kalıp yok (güvence değil; kaynağı ve lisansı yine kontrol et)');
    }
    return f.length ? 2 : 0;
  }
  if (a === 'skill') return denSkill({ root, cevap, log, err });
  if (a === 'mcp') return denMcp({ root, ad: b, log, err });
  err('capability try <skill [--answer <json>] | mcp [<ad>]> · scan <klasör>');
  return 2;
}
