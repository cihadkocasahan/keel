// sohbet.test.mjs — sohbet kaydı: ayrıştırma, maske, kayıpsızlık, yeniden çalıştırma.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chatProblems, maskChat, saveChat } from '../scripts/lib/sohbet.mjs';

// Parçalı yazılır: paylaşım taraması test verisini gerçek adres sanmasın.
const MAIL = ['kisi', 'firma.com.tr'].join('@');
const line = (o) => JSON.stringify(o);
function withChat(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'kit-sohbet-'));
  try {
    const root = path.join(tmp, 'p'); mkdirSync(root);
    writeFileSync(path.join(root, 'agent.config.json'), '{"profile":"lite"}\n');
    const src = path.join(tmp, 'kayit.jsonl');
    const at = '2026-12-23T01:00:00.000Z';
    writeFileSync(src, [
      line({ type: 'user', timestamp: at, sessionId: 's-1', message: { role: 'user', content: 'İlk istek: parolası açık kalmasın' } }),
      line({ type: 'assistant', timestamp: at, sessionId: 's-1', message: { id: 'm1', role: 'assistant', content: [{ type: 'text', text: 'Yanıt bir, yaz: ' + MAIL + '' }, { type: 'tool_use', name: 'Bash', input: { command: 'GIZLI_KOMUT' } }] } }),
      line({ type: 'user', timestamp: at, sessionId: 's-1', message: { role: 'user', content: [{ type: 'tool_result', content: 'GIZLI_CIKTI' }] } }),
      line({ type: 'user', timestamp: at, sessionId: 's-1', message: { role: 'user', content: 'İkinci istek' } }),
    ].join('\n') + '\n');
    return fn({ root, src });
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

test('her mesaj dökümde; komut çıktısı yok; özet git\'te, döküm yerelde', () => withChat(({ root, src }) => {
  const r = saveChat(root, { source: src, name: 'deneme', env: {} });
  assert.equal(r.missing, 0);
  const dump = readFileSync(path.join(root, r.dump), 'utf8');
  for (const s of ['İlk istek: parolası açık kalmasın', 'Yanıt bir', 'İkinci istek']) assert.ok(dump.includes(s), s);
  assert.ok(!dump.includes('GIZLI_CIKTI'));
  assert.ok(!dump.includes(MAIL));
  assert.match(r.dump, /^\.agentwork\/sohbet\//);
  assert.match(r.summary, /^docs\/sohbet\/.*-ozet\.md$/);
  assert.equal(chatProblems(root).length, 1, 'doldurulmamış özet bulgudur');
}));

test('yeniden çalıştırma yazılmış özete dokunmaz, ikinci dosya açmaz', () => withChat(({ root, src }) => {
  const a = saveChat(root, { source: src, name: 'deneme', env: {} });
  const file = path.join(root, a.summary);
  const text = readFileSync(file, 'utf8').replaceAll('(doldurulacak)', 'yazıldı');
  writeFileSync(file, text);
  saveChat(root, { source: src, name: 'baska-ad', env: {} });
  assert.equal(readFileSync(file, 'utf8'), text);
  assert.equal(readdirSync(path.join(root, 'docs/sohbet')).length, 1);
  assert.deepEqual(chatProblems(root), []);
}));

test('ara adım: summary:false yalnız dökümü yazar', () => withChat(({ root, src }) => {
  saveChat(root, { source: src, env: {}, summary: false });
  assert.ok(!existsSync(path.join(root, 'docs/sohbet')));
  assert.equal(readdirSync(path.join(root, '.agentwork/sohbet')).length, 1);
}));

test('maske: anahtar ve e-posta gizlenir, düz cümle kalır', () => {
  const t = maskChat(`password=Abcd1234Xyz ve ${MAIL}; parolası açık bırakılmış`);
  assert.ok(!t.includes('Abcd1234Xyz') && !t.includes(MAIL));
  assert.ok(t.includes('parolası açık bırakılmış'));
});
