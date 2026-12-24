// yetenek.mjs — projenin yetenek kurulumu (ADR 0040): skill, plugin, MCP, ekip, hook, izin, eval… (AREAS) için
// karar tek yerde verilir ve hangi ajan aracı çalışırsa çalışsın aynı kaynaktan okunur (.agents/capabilities.json).
//
//   node <bin>/keel.mjs yetenek [list] [--json]
//   node <bin>/keel.mjs yetenek karar <alan[,alan…]> --deger "<ad, ad | yok>" --why "<gerekçe>" --by agent|user
//   node <bin>/keel.mjs yetenek ekle <alan> <ad> --kaynak proje|keel|makine|uretim|resmi|topluluk --why "…" --by agent|user
//        dış kaynakta (resmi, topluluk) ayrıca: --adres <url> --surum <sabit sürüm ya da commit> --lisans <ad>
//   node <bin>/keel.mjs yetenek check          0 temiz, 2 eksik
//   node <bin>/keel.mjs yetenek dene skill|mcp · tara <klasör>   deneme ve dış skill taraması (dene.mjs)
//   node <bin>/keel.mjs yetenek bosluk         Keel her alanda ne üretiyor, denetliyor, deniyor (bosluk.mjs)
//
// Ajan önce kendi karar verir; kullanıcıya yalnız dış kaynak, yetki, ücret ve geri alınması zor kurulum sorulur.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { loadLedger } from './talimat.mjs';
import { loadCapabilities, saveCapabilities } from './capabilities.mjs';
import { detectPacks } from './packs.mjs';
import { binRel, today, writeAtomic } from './util.mjs';

export const AREAS = {
  skill: 'tekrar eden iş ya da alan bilgisi',
  plugin: 'ajan aracının hazır eklentisi',
  mcp: 'dış sistemle konuşan araç sunucusu',
  ekip: 'birden çok rol ya da bağımsız inceleme',
  persona: 'işe özel bakış açısı (.agents/personas)',
  altajan: 'yalıtılmış ya da paralel alt görev',
  hook: 'her oturumda kendiliğinden çalışması gereken adım',
  talimat: 'projeye özel kural ve araç talimat dosyası (AGENTS.md, dizin düzeyi kurallar)',
  komut: 'sık yazılan istemin kısayolu (slash komutu)',
  bellek: 'oturumlar arası hatırlama (yerel .agentwork/memory ya da mem0)',
  bilgi: 'ajanın arayacağı bilgi kaynağı (doküman dizini, RAG)',
  model: 'işe göre model, efor ve yedek model',
  izin: 'araç izinleri, sandbox ve ağ sınırı',
  zamanli: 'zamanlanmış ya da olayla tetiklenen ajan işi',
  ci: 'CI içinde çalışan ajan ya da inceleme',
  eval: 'ajan ya da istem çıktısını ölçen değerlendirme testi',
  butce: 'maliyet, token ve bağlam sınırı',
  gozlem: 'ajan çağrılarının izi, günlüğü ve ölçümü',
  a2a: 'ajanlar arası iletişim ve devir',
  tedarik: 'dışarıdan alınan skill, plugin ve MCP sunucusunun güvenlik incelemesi',
};
// Liste kapalı değildir: projeye özel başlık `yetenek alan <ad> --ne --why` ile eklenir (capabilities.json → ekAlanlar),
// her projeyi ilgilendiren yeni başlık Keel’de buraya eklenir ve upgrade ile yayılır.
export const areasOf = (root) => ({ ...AREAS, ...(json(path.join(root, '.agents/capabilities.json'))?.ekAlanlar ?? {}) });

// Keel sürümü çıkmadan önce ekosistem taranır: `yetenek ekosistem` sonucu kaynaklarıyla yazar (yalnız keel).
const ECO = '.agents/ekosistem.json';
export function ecosystemRow(root) {
  const v = json(path.join(root, 'agent.config.json'))?.keelVersion ?? '';
  const last = json(path.join(root, ECO))?.taramalar?.[0];
  // Yama sürümü yeni özellik taşımaz: tarama ana.ara sürüm başına bir kez istenir.
  const minor = (x) => String(x ?? '').split('.').slice(0, 2).join('.');
  const ok = minor(last?.surum) === minor(v);
  return { id: 'ekosistem', deger: last?.surum ?? '', durum: ok ? 'tamam' : 'onaysiz', not: ok ? '' : `${v} için ajan ekosistemi taranmamış (yeni standart, başlık, araç özelliği)`, duzelt: ok ? '' : 'güncel kaynaklardan ara, sonra node scripts/keel.mjs yetenek ekosistem --kaynaklar <url,url> --why "<ne bulundu, ne eklendi, ne ertelendi>"' };
}

// Kararı yeniden açan kanıtlar: projede ölçülen izler. Karar verilirken görülen izler kayda yazılır;
// sonradan yeni iz çıkarsa yalnız o alan yeniden değerlendirilir (açılış, checkpoint notu, kapanış, sürüm).
const LLM = /(@anthropic-ai\/|anthropic|openai|langchain|llama[-_]?index|@ai-sdk\/|google-genai|generative-ai|mistralai|ollama|litellm|semantic-kernel)/i;
const VECTOR = /(pgvector|qdrant|chromadb|weaviate|pinecone|milvus|faiss)/i;
export function signals(root) {
  const out = Object.fromEntries(Object.keys(areasOf(root)).map((k) => [k, []]));
  const card = json(path.join(root, 'agent.config.json')) ?? {};
  let packs = [];
  try { packs = detectPacks(root, { stack: card.stack }).filter((p) => p !== 'base'); } catch { /* paket algılanamadı */ }
  const has = (p) => existsSync(path.join(root, p));
  const deps = ['package.json', 'pyproject.toml', 'requirements.txt', 'Cargo.toml', 'go.mod', 'pubspec.yaml', 'composer.json'].map((f) => read(path.join(root, f))).join('\n');
  for (const p of packs) out.skill.push(`teknoloji:${p}`);
  if (packs.length >= 3) { out.ekip.push('üç ve üstü teknoloji'); out.altajan.push('üç ve üstü teknoloji'); }
  if (packs.some((p) => ['web', 'react', 'flutter', 'kotlin', 'swift'].includes(p))) out.persona.push('kullanıcı arayüzü');
  if (packs.includes('sql')) out.mcp.push('veritabanı');
  if (packs.includes('docker')) out.izin.push('container');
  if (['.env', '.env.example', 'terraform', 'k8s', 'infra'].some(has)) out.izin.push('sır ya da altyapı dosyası');
  if (['.prettierrc', '.prettierrc.json', 'rustfmt.toml', 'eslint.config.js', 'ruff.toml', 'biome.json'].some(has)) out.hook.push('biçim ya da lint yapılandırması');
  const flows = ['.github/workflows', '.gitea/workflows'].flatMap((d) => { try { return readdirSync(path.join(root, d)).map((f) => read(path.join(root, d, f))); } catch { return []; } });
  if (flows.length) out.ci.push('CI iş akışı');
  if (flows.some((t) => /^\s*schedule:/m.test(t))) out.zamanli.push('zamanlanmış iş akışı');
  if (LLM.test(deps)) for (const k of ['model', 'eval', 'butce', 'gozlem']) out[k].push('LLM kullanan ürün');
  if (VECTOR.test(deps)) out.bilgi.push('vektör veritabanı');
  if (/(a2a-sdk|@a2a-js|agent2agent|modelcontextprotocol|fastmcp)/i.test(deps)) { out.a2a.push('ajan protokolü bağımlılığı'); out.mcp.push('MCP geliştirme'); }
  const said = loadLedger(root).length;
  if (said >= 20) for (const k of ['komut', 'bellek']) out[k].push('yirmi ve üstü talimat');
  return out;
}
const newSignals = (d, now) => now.filter((s) => !(d?.kanit ?? []).includes(s));
// Sıra bağlayıcıdır: üstteki kaynak ihtiyacı karşılıyorsa alttakine geçilmez.
export const SOURCES = {
  proje: { sira: 1, dis: false, ne: 'projede zaten var (skills/, teams/, .agents/)' },
  keel: { sira: 2, dis: false, ne: 'Keel paketi, ekibi, personası ya da modu (packs, mode)' },
  makine: { sira: 3, dis: false, ne: 'bu bilgisayarda ya da ajan aracında kurulu (local-skill-scout); başka makinede olmayabilir, gerekçeye yaz' },
  uretim: { sira: 4, dis: false, ne: 'projede üretilir (skill-uretici, new-team, agent new, toolbox)' },
  resmi: { sira: 5, dis: true, ne: 'ajan aracının ya da hizmetin resmî kaynağı' },
  topluluk: { sira: 6, dis: true, ne: 'topluluk deposu; içeriği okunmadan alınmaz' },
};

const read = (p) => { try { return readFileSync(p, 'utf8').replace(/^﻿/, ''); } catch { return ''; } };
const json = (p) => { try { return JSON.parse(read(p)); } catch { return null; } };
const setup = (cap) => (cap.kurulum && typeof cap.kurulum === 'object' ? cap.kurulum : {});
const load = (root) => { const raw = json(path.join(root, '.agents/capabilities.json')); return { ...loadCapabilities(root), kurulum: raw?.kurulum ?? {} }; };

// Projeye yazılmış ama kaydı olmayan yapılandırma: araç farkı gözetmeden okunur.
export function detected(root) {
  const out = [];
  const add = (alan, ad, yer) => { if (!out.some((x) => x.alan === alan && x.ad === ad)) out.push({ alan, ad, yer }); };
  for (const f of ['.mcp.json', '.cursor/mcp.json', '.kiro/settings/mcp.json', '.gemini/settings.json', '.vscode/mcp.json']) {
    const c = json(path.join(root, f));
    for (const k of Object.keys(c?.mcpServers ?? c?.servers ?? {})) add('mcp', k, f);
  }
  for (const m of read(path.join(root, '.codex/config.toml')).matchAll(/^\s*\[mcp_servers\.("?)([\w.-]+)\1\]/gm)) add('mcp', m[2], '.codex/config.toml');
  for (const f of ['.claude/settings.json']) {
    for (const [k, on] of Object.entries(json(path.join(root, f))?.enabledPlugins ?? {})) if (on) add('plugin', k, f);
  }
  for (const f of ['.claude/settings.json', '.codex/hooks.json']) {
    for (const [event, list] of Object.entries(json(path.join(root, f))?.hooks ?? {})) {
      const own = (Array.isArray(list) ? list : []).flatMap((x) => x?.hooks ?? [x]).filter((h) => h?.command && !/keel\.mjs["']?\s+(open|session|sohbet)\b/.test(h.command));
      if (own.length) add('hook', event, f);
    }
  }
  const dir = path.join(root, '.claude/agents');
  if (existsSync(dir)) for (const f of readdirSync(dir).filter((x) => x.endsWith('.md'))) add('altajan', f.slice(0, -3), '.claude/agents');
  return out;
}

const KIND = { altajan: 'agent', ekip: 'team' }; // kesif ve `agent new` kayıtlarının tür adları
const entriesOf = (cap, alan) => cap.entries.filter((e) => (e.kind === alan || e.kind === KIND[alan]) && !['kaldirildi', 'onerildi'].includes(e.status));

// adim.mjs seçim satırları: { id, deger, durum, not, duzelt }
export function abilityRows(root) {
  const cap = load(root);
  const bin = `node ${binRel(root)}/keel.mjs`;
  const found = detected(root);
  const now = signals(root);
  const rows = [];
  for (const [alan, ne] of Object.entries(areasOf(root))) {
    const d = setup(cap)[alan];
    const unknown = found.filter((f) => f.alan === alan && !entriesOf(cap, alan).some((e) => e.name === f.ad));
    const id = `kurulum.${alan}`;
    if (unknown.length) rows.push({ id, deger: d?.deger ?? '', durum: 'uygulanmamis', not: `kayıtsız: ${unknown.map((x) => `${x.ad} (${x.yer})`).join(', ')}`, duzelt: `${bin} yetenek ekle ${alan} ${unknown[0].ad} --kaynak <…> --why "…" --by agent|user` });
    else if (!d) rows.push({ id, deger: '', durum: 'onaysiz', not: `karar verilmemiş: ${ne}${now[alan].length ? ` · kanıt: ${now[alan].join(', ')}` : ''}`, duzelt: `${bin} yetenek karar ${alan} --deger "<ad | yok>" --why "<gerekçe>" --by agent` });
    else if (newSignals(d, now[alan]).length) rows.push({ id, deger: d.deger, durum: 'degismis', not: `yeni kanıt: ${newSignals(d, now[alan]).join(', ')}; karar (${d.why}) yeniden değerlendirilmeli`, duzelt: `${bin} yetenek karar ${alan} --deger "<ad | yok>" --why "<gerekçe>" --by agent` });
    else rows.push({ id, deger: d.deger, durum: 'tamam', not: d.by === 'user' ? '' : `ajan kararı: ${d.why}`, duzelt: '' });
  }
  for (const e of cap.entries.filter((x) => SOURCES[x.source]?.dis && x.status !== 'kaldirildi')) {
    const bad = sourceProblem(e);
    if (bad) rows.push({ id: `kurulum.${e.kind}.${e.name}`, deger: e.source, durum: 'gecersiz', not: bad, duzelt: `${bin} yetenek ekle …` });
  }
  return rows;
}

function sourceProblem(e) {
  if (!SOURCES[e.source]?.dis) return '';
  if (e.by !== 'user') return 'dış kaynak kullanıcı onayı ister: ne kurulacak, hangi yetkiyi alacak, ücreti var mı sor; sonra --by user';
  if (!/^https?:\/\//.test(e.adres ?? '')) return 'dış kaynağın adresi yok (--adres https://…)';
  if (!e.surum || /^(latest|main|master|head|\*)$/i.test(e.surum)) return 'sabit sürüm ya da commit gerekir (--surum); latest ve dal adı olmaz';
  if (!e.lisans) return 'lisans yazılmamış (--lisans)';
  return '';
}

export function decide(root, alan, { deger = '', why = '', by = '' } = {}) {
  const list = String(alan ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  const all = areasOf(root);
  const unknown = list.filter((x) => !all[x]);
  if (!list.length || unknown.length) return `bilinmeyen alan: ${unknown.join(', ')} (${Object.keys(all).join(', ')})`;
  if (!deger || !why || !['agent', 'user'].includes(by)) return '--deger "<ad | yok>" --why "<gerekçe>" --by agent|user zorunlu';
  const cap = load(root);
  const now = signals(root);
  for (const a of list) {
    const have = entriesOf(cap, a);
    if (/^yok$/i.test(deger) && have.length) return `kayıtlı ${a} var (${have.map((e) => e.name).join(', ')}); "yok" denemez`;
    // Kanıt varken toplu "yok" yazılmaz: o alan kendi gerekçesiyle tek başına karara bağlanır.
    if (list.length > 1 && /^yok$/i.test(deger) && now[a].length) return `${a}: kanıt var (${now[a].join(', ')}); ayrı karar ve gerekçe ister`;
  }
  cap.kurulum = { ...setup(cap), ...Object.fromEntries(list.map((a) => [a, { deger, why, by, at: today(), kanit: now[a] }])) };
  saveCapabilities(root, cap);
  return '';
}

export function addAbility(root, alan, ad, { kaynak = '', why = '', by = '', adres = '', surum = '', lisans = '' } = {}) {
  if (!areasOf(root)[alan] || !ad) return `yetenek ekle <${Object.keys(areasOf(root)).join('|')}> <ad>`;
  if (!SOURCES[kaynak]) return `--kaynak şunlardan biri: ${Object.keys(SOURCES).join(', ')}`;
  if (!why || !['agent', 'user'].includes(by)) return '--why "<gerekçe>" --by agent|user zorunlu';
  const cap = load(root);
  const e = { id: `cap-${alan}-${ad}`, kind: alan, name: ad, why, evidence: '', source: kaynak, status: 'kullanildi', created: today(), lastUsed: today(), by, ...(adres ? { adres } : {}), ...(surum ? { surum } : {}), ...(lisans ? { lisans } : {}) };
  const bad = sourceProblem(e);
  if (bad) return bad;
  cap.entries = cap.entries.filter((x) => !((x.kind === alan || x.kind === KIND[alan]) && x.name === ad));
  cap.entries.push(e);
  cap.kurulum = { ...setup(cap), [alan]: { deger: entriesOf(cap, alan).map((x) => x.name).join(', '), why, by, at: today(), kanit: signals(root)[alan] } };
  saveCapabilities(root, cap);
  return '';
}

export function runYetenekCli({ root, _ = [], json: asJson = false, log = console.log, err = console.error, ...o }) {
  const [cmd = 'list', alan, ad] = _.map(String);
  if (cmd === 'karar' || cmd === 'ekle') {
    const bad = cmd === 'karar' ? decide(root, alan, o) : addAbility(root, alan, ad, o);
    if (bad) { err(`yetenek ${cmd}: ${bad}`); return 2; }
    log(`yetenek: ${alan}${ad ? ` ${ad}` : ''} kaydedildi`);
    return 0;
  }
  if (cmd === 'alan') {
    if (!/^[a-z][a-z0-9-]*$/.test(alan ?? '') || !o.ne || !o.why) { err('yetenek alan <ad> --ne "<neyi karşılar>" --why "<neden yeni başlık>" (ad: küçük harf, rakam, tire)'); return 2; }
    if (areasOf(root)[alan]) { err(`yetenek alan: zaten var: ${alan}`); return 2; }
    const cap = load(root);
    cap.ekAlanlar = { ...(cap.ekAlanlar ?? {}), [alan]: `${o.ne} (${o.why})` };
    saveCapabilities(root, cap);
    log(`yetenek: yeni başlık ${alan}; şimdi karar ver (yetenek karar ${alan} …). Her projeyi ilgilendiriyorsa Keel’e de öner.`);
    return 0;
  }
  if (cmd === 'ekosistem') {
    const card = json(path.join(root, 'agent.config.json'));
    if (card?.kind !== 'keel') { err('yetenek ekosistem yalnız keel deposunda çalışır'); return 2; }
    const src = String(o.kaynaklar ?? '').split(',').map((x) => x.trim()).filter((x) => /^https:\/\//.test(x));
    if (!src.length || !o.why) { err('yetenek ekosistem --kaynaklar <https://…,https://…> --why "<ne bulundu, ne eklendi, ne ertelendi>"'); return 2; }
    const cur = json(path.join(root, ECO))?.taramalar ?? [];
    writeAtomic(path.join(root, ECO), JSON.stringify({ schema: 1, taramalar: [{ surum: card.keelVersion, tarih: today(), sonuc: o.why, kaynaklar: src }, ...cur.filter((x) => x.surum !== card.keelVersion)] }, null, 2) + '\n');
    log(`yetenek: ${card.keelVersion} ekosistem taraması yazıldı (${src.length} kaynak)`);
    return 0;
  }
  if (cmd === 'bosluk') return import('./bosluk.mjs').then((m) => m.runBosluk({ root, json: asJson, log }));
  if (cmd === 'arac') return import('./araclar.mjs').then((m) => m.runArac({ root, id: alan, json: asJson, log, err, ...o }));
  if (cmd === 'dene' || cmd === 'tara') return import('./dene.mjs').then((m) => m.runDene({ root, _, cevap: o.cevap, json: asJson, log, err }));
  if (!['list', 'check'].includes(cmd)) { err(`yetenek: bilinmeyen alt komut: ${cmd} (list | karar | ekle | alan | bosluk | arac | dene | tara | ekosistem | check)`); return 2; }
  const rows = abilityRows(root);
  const bad = rows.filter((r) => r.durum !== 'tamam');
  if (asJson) log(JSON.stringify(rows, null, 2));
  else {
    if (cmd === 'list') {
      log('Kaynak sırası (üstteki yetiyorsa alta geçme):');
      for (const [k, s] of Object.entries(SOURCES)) log(`  ${s.sira}. ${k}: ${s.ne}${s.dis ? ' — kullanıcı onayı, sabit sürüm, lisans' : ''}`);
    }
    for (const r of cmd === 'check' ? bad : rows) log(`  [${r.durum}] ${r.id}${r.deger ? ` = ${r.deger}` : ''}${r.not ? ` — ${r.not}` : ''}${r.duzelt ? `\n      ${r.duzelt}` : ''}`);
    log(bad.length ? `yetenek: ${bad.length} eksik` : 'yetenek: TAMAM');
  }
  return cmd === 'check' && bad.length ? 2 : 0;
}
