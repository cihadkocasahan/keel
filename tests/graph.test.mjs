// graph.test.mjs — bağ haritası (ADR 0029): kimlik çözümü, kuyruk kimlikleri ve refs, harita üretimi,
// denetim (yalnız açık bağ FAIL), TOON görünümü, odak, verify kuralı ve lite göçü.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync, copyFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildGraph, checkGraph, focusGraph, GRAPH_PATH, graphState, normRef, parseRefs, toToon, writeGraph } from '../scripts/lib/graph.mjs';
import { loadQueue, parseQueue, formatQueue, addItem, runQueueCli } from '../scripts/lib/queue.mjs';
import { verify } from '../scripts/lib/verify.mjs';
import { after as migrate } from '../migrations/0.44.0.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(p, 'utf8');
function withTmp(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-g-'));
  return Promise.resolve(fn(tmp)).finally(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));
}
const put = (root, rel, text) => { const f = path.join(root, rel); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, text); };
const q = (root, args, extra = {}) => { const out = []; const code = runQueueCli({ root, _: args, log: (l) => out.push(l), err: (l) => out.push(l), ...extra }); return { code, out: out.join('\n') }; };
const adr = (no, status, extra = '') => `# ADR ${no} — Karar ${no}\n\n- **Tarih:** 2026-12-17\n- **Durum:** ${status}\n\n## 1. Bağlam\n<!-- @id:CONTEXT @required:true -->\nx\n<!-- @end -->\n${extra}`;
const refs = (ids) => `\n## 9. Bağlar\n<!-- @id:REFS @required:false -->\n${ids}\n<!-- @end -->\n`;

test('kimlik çözümü: serbest yazım kimliğe döner, şablon ipucu bağ sayılmaz', () => {
  assert.equal(normRef('ADR 23'), 'ADR-0023');
  assert.equal(normRef('sprint 3'), 'SPR-003');
  assert.equal(normRef('S12'), 'SPR-012');
  assert.equal(normRef('q-5'), 'Q-005');
  assert.equal(normRef('SPEC-Login_Flow'), 'SPEC-login-flow');
  assert.equal(normRef('story 7'), 'STORY-007');
  assert.equal(normRef('başka şey'), null);
  assert.deepEqual(parseRefs('ADR 23, sprint 3; Q-1'), ['ADR-0023', 'SPR-003', 'Q-001']);
  assert.deepEqual(parseRefs('(bağ yok — kimlikleri virgülle yaz: iş Q-…, sprint SPR-…, karar ADR-…, spec SPEC-…, plan PLAN-…, hikâye STORY-…)'), []);
});

test('kuyruk: kimlik sırayla verilir, gidiş-dönüşte korunur, numara geri kullanılmaz', () => {
  const qq = parseQueue('');
  addItem(qq, 'bir', { date: 'D' });
  addItem(qq, 'iki', { date: 'D', refs: 'ADR 1, SPR-2' });
  assert.deepEqual(qq.sections['Sırada'].items.map((i) => i.id), ['Q-001', 'Q-002']);
  assert.equal(qq.sections['Sırada'].items[1].meta.refs, 'ADR-0001, SPR-002');
  const again = parseQueue(formatQueue(qq, 'scripts'));
  assert.deepEqual(again.sections['Sırada'].items, qq.sections['Sırada'].items);
  assert.equal(again.lastId, 2);
  // Kimliği olan iş dosyadan düşse de sayaç geriye gitmez.
  again.sections['Sırada'].items.pop();
  addItem(again, 'üç', { date: 'D' });
  assert.equal(again.sections['Sırada'].items.at(-1).id, 'Q-003');
});

test('kuyruk: eski kimliksiz satırlar ilk kayıtta kimlik alır; link bağ ekler ve temizler', () => withTmp((root) => {
  put(root, '.agents/queue.md', '# İş sırası\n\n## Aktif\n\n- [P1] eski aktif · eklendi 2026-01-01\n\n## Sırada\n\n- [P2] eski sıradaki · eklendi 2026-01-01\n\n## Değerlendirilecek\n\n## Bitti\n\n- [x] eski biten · bitti 2026-01-01\n');
  assert.equal(q(root, ['link', 'aktif', 'ADR-0001']).code, 0);
  const qq = loadQueue(root);
  assert.equal(qq.sections['Bitti'].items[0].id, 'Q-001', 'en eski iş en küçük numarayı alır');
  assert.equal(qq.sections['Aktif'].items[0].id, 'Q-002');
  assert.equal(qq.sections['Sırada'].items[0].id, 'Q-003');
  assert.equal(qq.sections['Aktif'].items[0].meta.refs, 'ADR-0001');
  assert.equal(q(root, ['link', 'Q-003', 'sprint 1']).code, 0);
  assert.equal(loadQueue(root).sections['Sırada'].items[0].meta.refs, 'SPR-001');
  assert.equal(q(root, ['link', 'aktif'], { clear: true }).code, 0);
  assert.equal(loadQueue(root).sections['Aktif'].items[0].meta.refs, undefined);
  assert.equal(q(root, ['link', '9', 'ADR-1']).code, 2);
  assert.match(read(path.join(root, '.agents/queue.md')), /<!-- queue:last-id 3 -->/);
}));

function sample(root) {
  put(root, 'docs/adr/0001-bir.md', adr('0001', 'Kabul edildi'));
  put(root, 'docs/adr/0002-iki.md', adr('0002', 'Yerine geçti: ADR 0003'));
  put(root, 'docs/adr/0003-uc.md', adr('0003', 'Önerildi', 'ADR 0001 ve ADR 0042 anılır.\n'));
  put(root, 'docs/sprint-001.md', `# Sprint — S1 · hedef\n\n## 1. Kapsam\n<!-- @id:SCOPE @required:true -->\n- Q-001 ve PLAN-main\n<!-- @end -->\n${refs('ADR-0001')}`);
  put(root, 'docs/sprint-002.md', '# Sprint — S2 · ikinci\n');
  put(root, '.agents/sprints.json', JSON.stringify({ schema: 1, sprints: [{ no: '001', status: 'closed' }, { no: '002', status: 'open' }] }));
  put(root, 'docs/spec.md', `# Spec\n${refs('ADR-0002')}`);
  put(root, 'docs/stories/STORY-001.md', '# Story\n\n- **İlgili spec:** docs/spec.md\n');
  put(root, 'docs/stories/STORY-002.md', '# Story\n\n- **İlgili spec:** docs/yok.md\n');
  q(root, ['add', 'birinci'], { refs: 'SPR-001' });
  q(root, ['add', 'ikinci'], { refs: 'ADR-0099' });
  q(root, ['start']);
}

test('harita: düğüm türleri, kenarlar ve durumlar kaynaklardan çıkar', () => withTmp((root) => {
  sample(root);
  const g = buildGraph(root);
  const ids = g.nodes.map((n) => n.id);
  for (const id of ['ADR-0001', 'ADR-0002', 'ADR-0003', 'SPR-001', 'SPR-002', 'SPEC-main', 'STORY-001', 'STORY-002', 'Q-001', 'Q-002']) assert.ok(ids.includes(id), id);
  const st = Object.fromEntries(g.nodes.map((n) => [n.id, n.status]));
  assert.equal(st['ADR-0002'], 'superseded');
  assert.equal(st['ADR-0003'], 'proposed');
  assert.equal(st['SPR-001'], 'closed');
  assert.equal(st['SPR-002'], 'open');
  assert.equal(st['Q-001'], 'active');
  const has = (from, to, kind) => g.edges.some((e) => e.from === from && e.to === to && e.kind === kind);
  assert.ok(has('ADR-0002', 'ADR-0003', 'superseded-by'));
  assert.ok(has('ADR-0003', 'ADR-0001', 'mentions'));
  assert.ok(has('SPR-001', 'Q-001', 'scope'));
  assert.ok(has('SPR-001', 'ADR-0001', 'refs'));
  assert.ok(has('STORY-001', 'SPEC-main', 'spec'));
  assert.ok(has('Q-001', 'SPR-001', 'refs'));
}));

test('klasörlü spec ve plan: skill\'lerin yazdığı specs/NNN-ad/ dosyaları haritaya girer', () => withTmp((root) => {
  put(root, 'specs/001-giris/spec.md', `# Spec — Giriş\n${refs('SPEC-002-cikis')}`);
  put(root, 'specs/002-cikis/spec.md', `# Spec — Çıkış\n${refs('SPEC-099-eski-depo')}`);
  put(root, 'specs/001-giris/tasks.md', '# Uygulama Planı — Giriş\n\n- **Kaynak spec yolu:** spec.md\n');
  put(root, 'specs/002-cikis/tasks.md', '# Uygulama Planı — Çıkış\n\n- **Kaynak spec yolu:** `specs/002-cikis/spec.md`\n');
  put(root, 'specs/tek.md', '# Spec — Tek dosya\n');
  put(root, 'specs/README.md', '# Dizin\n');
  put(root, 'specs/003-bos/notlar.md', '# Spec değil\n');
  put(root, 'docs/stories/STORY-001.md', '# Story\n\n- **İlgili spec:** [Spec](../../specs/001-giris/spec.md)\n');
  q(root, ['add', 'iş'], { refs: 'SPEC-001-giris, PLAN-001-giris' });
  const g = buildGraph(root);
  assert.deepEqual(g.nodes.filter((n) => n.type === 'spec' || n.type === 'plan').map((n) => [n.id, n.path]), [
    ['PLAN-001-giris', 'specs/001-giris/tasks.md'],
    ['PLAN-002-cikis', 'specs/002-cikis/tasks.md'],
    ['SPEC-001-giris', 'specs/001-giris/spec.md'],
    ['SPEC-002-cikis', 'specs/002-cikis/spec.md'],
    ['SPEC-tek', 'specs/tek.md'],
  ]);
  const has = (from, to, kind) => g.edges.some((e) => e.from === from && e.to === to && e.kind === kind);
  assert.ok(has('PLAN-001-giris', 'SPEC-001-giris', 'spec'), 'aynı klasöre göreli yol');
  assert.ok(has('PLAN-002-cikis', 'SPEC-002-cikis', 'spec'), 'depo köküne göreli yol');
  assert.ok(has('STORY-001', 'SPEC-001-giris', 'spec'), 'hikâyeden göreli bağlantı');
  assert.ok(has('Q-001', 'SPEC-001-giris', 'refs'));
  // Bu dosyalar eskiden okunmuyordu: içlerindeki kopuk bağ yükseltmede projeyi kırmızıya çevirmez.
  const { fails, warns } = checkGraph(g);
  assert.deepEqual(fails, []);
  assert.deepEqual(warns, ['SPEC-002-cikis → SPEC-099-eski-depo kopuk bağ (refs): böyle bir öğe yok']);
}));

test('aynı kimlikli iki spec gerçek kopuk bağı gizlemez ve söylenir; Türkçe ad okunur kimlik verir', () => withTmp((root) => {
  put(root, 'docs/spec-a.md', `# Spec\n${refs('ADR-0099')}`);
  put(root, 'specs/a/spec.md', '# Spec\n');
  put(root, 'specs/ödeme/spec.md', '# Spec\n');
  const g = buildGraph(root);
  const { fails, warns } = checkGraph(g);
  assert.deepEqual(fails, ['SPEC-a → ADR-0099 kopuk bağ (refs): böyle bir öğe yok']);
  assert.ok(warns.some((w) => /SPEC-a kimliği iki dosyada: docs\/spec-a\.md, specs\/a\/spec\.md/.test(w)), warns.join('\n'));
  assert.ok(g.nodes.some((n) => n.id === 'SPEC-odeme'));
}));

test('Türkçe adlı spec: eski biçimdeki kimlik projeyi kırmızıya çevirmez, yenisi söylenir', () => withTmp((root) => {
  put(root, 'docs/spec-giriş.md', '# Spec\n');
  put(root, 'specs/çıkış/tasks.md', '# Plan\n');
  q(root, ['add', 'iş'], { refs: 'SPEC-giri, PLAN-k' });
  const { fails, warns } = checkGraph(buildGraph(root));
  assert.deepEqual(fails, []);
  assert.deepEqual(warns, ['Q-001 → PLAN-k eski kimlik; yenisi PLAN-cikis', 'Q-001 → SPEC-giri eski kimlik; yenisi SPEC-giris']);
}));

test('denetim: yalnız açık refs kopukluğu FAIL; örtük kopukluk ve hiza belirtileri tavsiye', () => withTmp((root) => {
  sample(root);
  const { fails, warns } = checkGraph(buildGraph(root));
  assert.deepEqual(fails, ['Q-002 → ADR-0099 kopuk bağ (refs): böyle bir öğe yok']);
  const w = warns.join('\n');
  assert.match(w, /SPR-001 → PLAN-main kopuk bağ \(scope\)/);
  assert.match(w, /STORY-002 → spec yolu bulunamadı: docs\/yok\.md/);
  assert.match(w, /SPEC-main yerine başkası geçmiş ADR-0002 kararına dayanıyor \(yenisi: ADR-0003\)/);
  assert.match(w, /Q-001 açık iş, kapanmış SPR-001 sprintine bağlı/);
  assert.match(w, /kapanmış SPR-001 sprintinde açık iş kaldı: Q-001/);
  assert.doesNotMatch(w, /aktif iş Q-001 hiçbir sprinte/, 'Q-001 kapalı da olsa bir sprinte bağlı');
  assert.doesNotMatch(w, /ADR-0042/, 'metindeki anış kopuksa yok sayılır (Keel’in kararlarına da anılır)');
}));

test('TOON görünümü: tablo başlığı bir kez, virgüllü değer tırnaklı; odak komşuları süzer', () => withTmp((root) => {
  sample(root);
  const g = focusGraph(buildGraph(root), 'adr 2');
  assert.deepEqual(g.nodes.map((n) => n.id).sort(), ['ADR-0002', 'ADR-0003', 'SPEC-main']);
  const t = toToon(g);
  assert.match(t, /^focus: ADR-0002$/m);
  assert.match(t, /^nodes\[3\]\{id,type,status,title,path\}:$/m);
  assert.match(t, /^ {2}ADR-0002,adr,superseded,Karar 0002,docs\/adr\/0002-iki\.md$/m);
  assert.match(t, /^edges\[\d+\]\{from,to,kind\}:$/m);
  assert.equal(toToon({ nodes: [{ id: 'Q-001', type: 'queue', status: 'active', title: 'a, b: c', path: 'p' }], edges: [] }).split('\n')[1], '  Q-001,queue,active,"a, b: c",p');
}));

test('graph.json: yalnız istenince yazılır; kaynak değişince bayat, queue komutu tazeler', () => withTmp((root) => {
  sample(root);
  assert.equal(existsSync(path.join(root, GRAPH_PATH)), false, 'queue komutları haritayı kendiliğinden oluşturmaz');
  writeGraph(root);
  assert.equal(graphState(root).stale, false);
  put(root, 'docs/adr/0004-dort.md', adr('0004', 'Önerildi'));
  assert.equal(graphState(root).stale, true);
  q(root, ['add', 'üçüncü']);
  assert.equal(graphState(root).stale, false, 'kuyruk kaydı var olan haritayı tazeler');
}));

test('verify R35: açık kopuk bağ FAIL, tavsiyeler verify uyarısı değil', () => withTmp((root) => {
  sample(root);
  put(root, '.agents/rules/audit.rules', 'R35\tFAIL\tlink-graph\t.\t\tBağ haritası kopuk\n');
  let res = verify(root);
  assert.equal(res.fail, 1);
  assert.equal(res.warn, 0, 'örtük ve hiza tavsiyeleri sprint close (0 WARN) kapısını kilitlemez');
  assert.match(res.findings[0].message, /Q-002 → ADR-0099/);
  q(root, ['link', '1', 'ADR-0001'], { clear: true });
  res = verify(root);
  assert.equal(res.fail, 0);
  writeGraph(root);
  put(root, 'docs/adr/0005-bes.md', adr('0005', 'Önerildi'));
  res = verify(root);
  assert.equal(res.warn, 0, 'bayat harita verify uyarısı değil (graph check gösterir)');
}));

test('eski proje (refs yok): harita kırmızı üretmez', () => withTmp((root) => {
  put(root, 'docs/adr/0001-bir.md', adr('0001', 'Kabul edildi', 'Keel’in ADR 0017 kararına uyar.\n'));
  put(root, 'docs/stories/STORY-001.md', '# Story\n\n- **İlgili spec:** docs/spec.md\n');
  put(root, '.agents/queue.md', '# İş sırası\n\n## Aktif\n\n- [P1] eski iş · eklendi 2026-01-01\n\n## Sırada\n\n## Değerlendirilecek\n\n## Bitti\n');
  assert.deepEqual(checkGraph(buildGraph(root)).fails, []);
}));

test('0.44.0 göçü: lite audit.rules R35 ve R33 bilinen yolu alır, tekrar çalıştırılabilir', () => withTmp((root) => {
  const rules = path.join(root, '.agents/rules/audit.rules');
  mkdirSync(path.dirname(rules), { recursive: true });
  copyFileSync(path.join(keel, 'payload/lite/audit.rules.tpl'), rules);
  const strip = read(rules).split(/\r?\n/).filter((l) => !l.startsWith('R35\t')).map((l) => (l.startsWith('R33\t') ? l.replace(',.agents/graph.json', '') : l)).join('\n');
  writeFileSync(rules, strip);
  const ctx = { keelRoot: keel, target: root, dryRun: false, lock: { profile: 'lite' } };
  const ch = migrate(ctx);
  assert.equal(ch.length, 2);
  const text = read(rules);
  assert.match(text, /^R35\tFAIL\tlink-graph\t/m);
  assert.match(text, /^R33\t.*,\.agents\/graph\.json/m);
  assert.deepEqual(migrate(ctx), [], 'ikinci çalıştırma değişiklik yapmaz');
  assert.deepEqual(migrate({ ...ctx, lock: { profile: 'full' } }), []);
}));

test('keel: şablon-şema REFS paritesi ve lite yük listesi', () => {
  for (const t of ['adr', 'sprint', 'spec', 'tasks', 'story']) {
    assert.match(read(path.join(keel, `templates/${t}.md`)), /<!-- @id:REFS @required:false -->/, t);
    assert.ok(JSON.parse(read(path.join(keel, `.agents/schemas/${t}.json`))).questions.some((x) => x.id === 'REFS'), t);
  }
  const payload = JSON.parse(read(path.join(keel, 'payload/payload.json')));
  assert.equal(payload.lite.files['.agents/bin/lib/graph.mjs'], 'scripts/lib/graph.mjs');
  assert.match(read(path.join(keel, '.agents/rules/audit.rules')), /^R35\tFAIL\tlink-graph\t/m);
});
