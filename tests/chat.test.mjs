// sohbet.test.mjs — sohbet kaydı: ayrıştırma, maske, kayıpsızlık, yeniden çalıştırma.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { chatHook, chatHookError, chatProblems, maskChat, pendingMessages, runSohbetCli, saveChat, staleSummary } from '../scripts/lib/chat.mjs';

// Parçalı yazılır: paylaşım taraması test verisini gerçek adres sanmasın.
const MAIL = ['kisi', 'firma.com.tr'].join('@');
const line = (o) => JSON.stringify(o);
function withChat(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-sohbet-'));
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
  assert.match(r.dump, /^\.agentwork\/chats\//);
  assert.match(r.summary, /^docs\/chats\/.*-ozet\.md$/);
  assert.equal(chatProblems(root).length, 1, 'doldurulmamış özet bulgudur');
  // Aktif Keel oturumu yoksa künye satırı yazılmaz.
  assert.ok(!readFileSync(path.join(root, r.summary), 'utf8').includes('Keel oturumu'));
}));

test('yeniden çalıştırma yazılmış özete dokunmaz, ikinci dosya açmaz', () => withChat(({ root, src }) => {
  const a = saveChat(root, { source: src, name: 'deneme', env: {} });
  const file = path.join(root, a.summary);
  const text = readFileSync(file, 'utf8').replaceAll('(doldurulacak)', 'yazıldı');
  writeFileSync(file, text);
  saveChat(root, { source: src, name: 'baska-ad', env: {} });
  assert.equal(readFileSync(file, 'utf8'), text);
  assert.equal(readdirSync(path.join(root, 'docs/chats')).length, 1);
  assert.deepEqual(chatProblems(root), []);
}));

test('izlenmeyen özet iskeleti taslaktır: git\'e girmeden bulgu sayılmaz', () => withChat(({ root, src }) => {
  const r = saveChat(root, { source: src, name: 'taslak', env: {} });
  assert.equal(chatProblems(root).length, 1, 'git deposu yoksa eskisi gibi sayılır');
  spawnSync('git', ['init', '-q'], { cwd: root });
  assert.deepEqual(chatProblems(root), [], 'untracked iskelet bulgu değil');
  spawnSync('git', ['add', r.summary], { cwd: root });
  assert.equal(chatProblems(root).length, 1, 'stage edilen iskelet bulgudur');
}));

test('ara adım: summary:false yalnız dökümü yazar', () => withChat(({ root, src }) => {
  saveChat(root, { source: src, env: {}, summary: false });
  assert.ok(!existsSync(path.join(root, 'docs/chats')));
  assert.equal(readdirSync(path.join(root, '.agentwork/chats')).length, 1);
}));

test('maske: anahtar ve e-posta gizlenir, düz cümle kalır', () => {
  const t = maskChat(`password=Abcd1234Xyz ve ${MAIL}; parolası açık bırakılmış`);
  assert.ok(!t.includes('Abcd1234Xyz') && !t.includes(MAIL));
  assert.ok(t.includes('parolası açık bırakılmış'));
});

const say = (src, text, at) => appendFileSync(src, line({ type: 'user', timestamp: at, sessionId: 's-1', message: { role: 'user', content: text } }) + '\n');

test('hook dökümü yazar, çıktı vermez; alt ajan raporu kullanıcı sayılmaz; hata konuşmayı durdurmaz', () => withChat(({ root, src }) => {
  say(src, '<agent-message from="x">ALT_RAPOR</agent-message>', '2026-12-23T01:01:00.000Z');
  const out = [];
  const hook = (input, env = {}) => runSohbetCli({ root, _: ['hook'], input, env, log: (x) => out.push(x), err: (x) => out.push(x) });
  const dir = path.join(root, '.agentwork/chats');
  assert.equal(hook({ transcript_path: src, hook_event_name: 'Stop' }, { KEEL_SOHBET: '0' }), 0);
  assert.ok(!existsSync(dir), 'kapalıyken yazmaz');
  assert.equal(hook({ transcript_path: src, hook_event_name: 'Stop' }), 0);
  const dump = readdirSync(dir).find((f) => f.endsWith('-dokum.md'));
  const text = readFileSync(path.join(dir, dump), 'utf8');
  assert.match(text, /## Alt ajan · [^\n]*\n\nALT_RAPOR/);
  // Hook özet iskeleti açmaz (Q-097): yalnız döküm yazılır, iskeleti close/chat save açar.
  assert.ok(!readdirSync(path.join(root, '.agentwork/chats')).some((f) => f.endsWith('-ozet.md')), 'hook özet iskeleti açmaz');
  assert.ok(!existsSync(path.join(root, 'docs/chats')), 'hook docs/chats\'e yazmaz');
  assert.equal(hook({ transcript_path: src + '.yok', hook_event_name: 'Stop' }), 0);
  assert.match(chatHookError(root), /ham kayıt yok/);
  hook({ transcript_path: src, hook_event_name: 'SessionEnd' });
  assert.equal(chatHookError(root), '', 'başarılı yazım hatayı siler');
  assert.equal(hook(null), 0);
  assert.deepEqual(out, []);
  // Kimliğini ortama yazmayan araçta sohbet, hook'un bıraktığı izden bulunur.
  assert.equal(saveChat(root, { env: { CLAUDE_CONFIG_DIR: path.join(root, 'yok') }, summary: false }).id, 's-1');
}));

test('dökümü git\'e alan projede hook yerel kalır, save/close git\'e yazar', () => withChat(({ root, src }) => {
  writeFileSync(path.join(root, 'agent.config.json'), '{"sohbet":{"dokum":"git"}}\n');
  chatHook(root, { transcript_path: src, hook_event_name: 'Stop' }, {});
  // Hook yalnız dökümü yerele yazar; özet iskeletini bile açmaz.
  assert.ok(readdirSync(path.join(root, '.agentwork/chats')).some((f) => f.endsWith('-dokum.md')));
  assert.ok(!readdirSync(path.join(root, '.agentwork/chats')).some((f) => f.endsWith('-ozet.md')));
  assert.ok(!existsSync(path.join(root, 'docs/chats')), 'hook git tarafına yazmaz');
  const r = saveChat(root, { source: src, env: {} });
  assert.match(r.dump, /^docs\/chats\//);
  assert.match(r.summary, /^docs\/chats\/.*-ozet\.md$/);
}));

test('özet geride kalınca bulgu verir; değişmeyen özet işlendi sayılmaz', () => withChat(({ root, src }) => {
  const cli = (...a) => runSohbetCli({ root, _: a, kaynak: src, env: {}, log: () => {}, err: () => {} });
  const file = path.join(root, saveChat(root, { source: src, env: {} }).summary);
  assert.equal(cli('islendi'), 2, 'boş özet işlenmiş sayılmaz');
  writeFileSync(file, readFileSync(file, 'utf8').replaceAll('(doldurulacak)', 'yazıldı'));
  assert.equal(staleSummary(root, { source: src }).length, 1, 'işaretsiz özet geridedir');
  assert.equal(cli('islendi'), 0);
  assert.deepEqual(staleSummary(root, { source: src }), []);
  say(src, 'Sonradan gelen istek', '2026-12-23T02:00:00.000Z');
  assert.deepEqual(pendingMessages(root, { source: src }).pending.map((x) => x.text), ['Sonradan gelen istek']);
  assert.match(staleSummary(root, { source: src })[0], /1 kullanıcı mesajı/);
  assert.equal(cli('islendi'), 2, 'özet değişmeden işlendi denmez');
  assert.equal(runSohbetCli({ root, _: ['islendi'], kaynak: src, neden: 'yalnız teşekkür', env: {}, log: () => {} }), 0);
  say(src, 'Bir istek daha', '2026-12-23T03:00:00.000Z');
  writeFileSync(file, readFileSync(file, 'utf8') + '\nek karar\n');
  assert.equal(cli('islendi'), 0);
  assert.deepEqual(staleSummary(root, { source: src }), []);
  assert.equal(readFileSync(file, 'utf8').match(/islendi:/g).length, 1);
}));

test('Codex kaydı: kullanıcı ve ajan mesajları; aracın eklediği bağlam kullanıcı sayılmaz', () => withChat(({ root, src }) => {
  const at = '2026-12-23T01:00:00.000Z';
  const msg = (role, kinds, ...texts) => line({ timestamp: at, type: 'response_item', payload: { type: 'message', role, content: texts.map((text) => ({ type: 'input_text', text })), internal_chat_message_metadata_passthrough: { content_item_kinds: kinds } } });
  writeFileSync(src, [
    line({ timestamp: at, type: 'session_meta', payload: { session_id: 'c-1' } }),
    msg('developer', [], 'GELISTIRICI'),
    msg('user', ['agents_md.instructions'], '# AGENTS.md BAGLAM'),
    msg('user', undefined, '<environment_context>ORTAM'),
    msg('user', ['user.text'], 'Codex isteği'),
    line({ timestamp: at, type: 'response_item', payload: { type: 'custom_tool_call', name: 'shell', input: 'GIZLI_KOMUT' } }),
    msg('assistant', ['unknown'], 'Codex yanıtı'),
  ].join('\n') + '\n');
  const r = saveChat(root, { source: src, env: {}, summary: false });
  assert.deepEqual([r.id, r.users, r.agents, r.missing], ['c-1', 1, 1, 0]);
  const text = readFileSync(path.join(root, r.dump), 'utf8');
  assert.match(text, /Codex isteği[\s\S]*Yapılan işlemler \(1\)[\s\S]*Codex yanıtı/);
  assert.doesNotMatch(text, /GELISTIRICI|BAGLAM|ORTAM|GIZLI_KOMUT/);
}));

test('maske: ön ekli anahtar, JSON, yaygın belirteçler; kullanıcı adıyla aynı parola doğru yerde gizlenir', () => {
  const G = '[gizlendi]', long = 'A1b2C3d4'.repeat(5);
  assert.equal(maskChat('postgres://postgres:postgres@db'), `postgres://postgres:${G}@db`);
  assert.equal(maskChat('password=pass'), `password=${G}`);
  for (const x of ['DB_PASSWORD=hunter2', 'OPENAI_API_KEY: "hunter2"', 'AWS_SECRET_ACCESS_KEY=hunter2', 'client_secret=hunter2', 'clientSecret: hunter2', '{"password": "hunter2"}', '{\\"password\\": \\"hunter2\\"}']) {
    assert.ok(!maskChat(x).includes('hunter2'), `${x} → ${maskChat(x)}`);
  }
  for (const x of [`Bearer ${long}`, `AI${'za'}${long}`, `gl${'pat-'}${long}`, `np${'m_'}${long}`, `sk${'_live_'}${long}`]) assert.ok(!maskChat(x).includes(long.slice(8)), maskChat(x));
  for (const x of ['bearer authentication ile giriş', 'token sayısı azaldı', 'max_tokens 500']) assert.equal(maskChat(x), x);
});

test('sırası karışık kayıt ve araç bildirimleri özet kapısını kilitlemez', () => withChat(({ root, src }) => {
  const r = saveChat(root, { source: src, name: 'deneme', env: {} });
  const file = path.join(root, r.summary);
  writeFileSync(file, readFileSync(file, 'utf8').replaceAll('(doldurulacak)', 'yazıldı'));
  const user = (at, content) => appendFileSync(src, line({ type: 'user', timestamp: at, sessionId: 's-1', message: { role: 'user', content } }) + '\n');
  user('2026-12-23T10:05:00.000Z', 'geç'); user('2026-12-23T10:04:00.000Z', 'erken');
  assert.equal(runSohbetCli({ root, _: ['islendi'], kaynak: src, env: {}, log: () => {}, err: () => {} }), 0);
  assert.deepEqual(staleSummary(root, { source: src }), []);
  user('2026-12-23T11:00:00.000Z', '<command-name>/compact</command-name>'); user('2026-12-23T11:01:00.000Z', '[Request interrupted by user]');
  assert.deepEqual(staleSummary(root, { source: src }), []);
}));

test('maske: boş kullanıcı adlı adres, iç içe JSON, komut satırı parolası', () => {
  for (const x of ['REDIS_URL=redis://:hunter2@host:6379', 'postgres://u:hun@ter2@h/db', '{\\"password\\": \\"hunter2 correct horse\\"}', 'mysql --password hunter2', 'SECRET_KEY_BASE=hunter2', 'DATABASE_PASS=hunter2', 'curl -s -u admin:hunter2 https://ornek.com', 'curl --user admin:hunter2 x', '--token=hunter2', 'db_pass: hunter2', '{"db_pass":"hunter2"}', 'db_pass: hun!ter2', '--password \\\n  hunter2', 'curl.exe -su admin:hunter2 x', '--password "hunter2 correct horse"']) {
    const y = maskChat(x);
    assert.ok(!/hunter2|ter2|correct horse/.test(y), `${x} → ${y}`);
  }
  for (const x of ['http://localhost:3000/a', 'bypass: true', 'git log --oneline -5', '--no-secret', '--token ile giriş eklendi', 'Added --token flag and docs', '--password\n\nSonraki 2 paragraf', 'first_pass: 1 hata, 11 test', 'x_pass=true', '{"unit_pass":true}', 'curl https://ornek.com/my-url:8080/x', 'curl --url=http://localhost:3000/api']) assert.equal(maskChat(x), x);
});

test('maske: zayıf parola da gizlenir, uzun boşluksuz satırda kilitlenmez', () => {
  for (const [x, v] of [['DB_PASS=123456', '123456'], ['DB_PASS=admin', 'admin'], ['db_pass: 123456', '123456'], ['mysql --password hun-ter', 'hun-ter'], ['--password hunter.two', 'hunter.two']]) assert.ok(!maskChat(x).includes(v), x);
  // İşlemci süresi ölçülür: duvar saati, makine doluyken kilitlenme yokken de sınırı aşıyordu.
  const t0 = process.cpuUsage();
  for (const x of ['"step":"lint",unit_pass:true,'.repeat(1500), 'x_pass:'.repeat(5000), `x_pass:${'a'.repeat(40000)}`, `curl ${'-u'.repeat(15000)}`, `--token ${'a'.repeat(40000)}`]) maskChat(x);
  const ms = process.cpuUsage(t0).user / 1000;
  assert.ok(ms < 5000, `${Math.round(ms)} ms`);
});

test('devin dökümü: transcript_path`siz hook history_*.md bulur, User/Ajan ayrışır', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-sohbet-devin-'));
  try {
    const root = path.join(tmp, 'p'); mkdirSync(root);
    writeFileSync(path.join(root, 'agent.config.json'), '{"profile":"lite"}\n');
    const sum = path.join(tmp, 'appdata', 'devin', 'cli', 'summaries'); mkdirSync(sum, { recursive: true });
    const hist = path.join(sum, 'history_0123456789abcdef.md');
    writeFileSync(hist, [
      '=== MESSAGE 0 - System ===', 'SYS_ICERIK',
      '=== MESSAGE 1 - User ===', 'devin ilk istek',
      '=== MESSAGE 2 - Assistant ===', `calisiyorum ${root}`,
      '=== MESSAGE 3 - Tool ===', 'GIZLI_CIKTI',
      '=== MESSAGE 4 - User ===', 'devin ikinci istek',
      '',
    ].join('\n'));
    const env = { ...process.env, APPDATA: path.join(tmp, 'appdata') };
    chatHook(root, { session_id: '3f8d1c2a-0123-4567-89ab-0123456789ab', hook_event_name: 'SessionEnd', reason: 'exit' }, env);
    assert.equal(chatHookError(root), '');
    const dumps = readdirSync(path.join(root, '.agentwork/chats')).filter((f) => f.includes('dokum'));
    assert.equal(dumps.length, 1);
    const dump = readFileSync(path.join(root, '.agentwork/chats', dumps[0]), 'utf8');
    for (const s of ['devin ilk istek', 'devin ikinci istek', 'calisiyorum']) assert.ok(dump.includes(s), s);
    assert.ok(!dump.includes('GIZLI_CIKTI') && !dump.includes('SYS_ICERIK'));
    assert.match(dump, /<!-- sohbet:devin-0123456789abcdef -->/);
    // Aynı dosya ikinci kez kaydedilmez: yeni oturum yeni history dosyası getirir.
    chatHook(root, { session_id: '3f8d1c2a-0123-4567-89ab-0123456789ab' }, env);
    assert.equal(readdirSync(path.join(root, '.agentwork/chats')).filter((f) => f.includes('dokum')).length, 1);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});

test('devin eşzamanlı oturum: seçim aktif Keel oturumuna bağlı, hook session_id eşleşmesi kullanır', () => {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-sohbet-devin2-'));
  try {
    const root = path.join(tmp, 'p'); mkdirSync(root);
    writeFileSync(path.join(root, 'agent.config.json'), '{"profile":"lite"}\n');
    const sum = path.join(tmp, 'appdata', 'devin', 'cli', 'summaries'); mkdirSync(sum, { recursive: true });
    const histA = path.join(sum, 'history_aaaaaaaaaaaaaaa1.md');
    const histB = path.join(sum, 'history_bbbbbbbbbbbbbbb2.md');
    const head = (req) => ['=== MESSAGE 1 - User ===', req, '=== MESSAGE 2 - Assistant ===', `calisiyorum ${root}`, ''].join('\n');
    writeFileSync(histA, head('A_ISTEK'));
    writeFileSync(histB, head('B_ISTEK'));
    const old = new Date('2026-12-28T00:00:00Z'), now = new Date('2026-12-28T01:00:00Z');
    utimesSync(histA, old, old); utimesSync(histB, now, now); // B daha yeni: sezgi tek başına B'yi seçer
    // k-1 bu ağaçta aktif; k-2 başka worktree'de aktif (izole paralel oturum).
    mkdirSync(path.join(root, '.agents'), { recursive: true });
    writeFileSync(path.join(root, '.agents', 'sessions.json'), JSON.stringify({ schema: 1, sessions: [
      { id: 'k-1', agent: 'devin', status: 'active', startedAt: '2026-12-28T00:30:00', heartbeatAt: '2026-12-28T00:59:00', scope: [] },
      { id: 'k-2', agent: 'devin', status: 'active', worktree: path.join(tmp, 'wt2'), startedAt: '2026-12-28T00:31:00', heartbeatAt: '2026-12-28T00:59:00', scope: [] },
    ] }));
    mkdirSync(path.join(root, '.agentwork', 'chats'), { recursive: true });
    writeFileSync(path.join(root, '.agentwork', 'chats', 'devin-oturum.json'), JSON.stringify({
      's-a': { file: histA, root, keel: 'k-1', at: '2026-12-28T00:50:00.000Z' },
      's-b': { file: histB, root, keel: 'k-2', at: '2026-12-28T00:55:00.000Z' },
    }));
    const env = { ...process.env, APPDATA: path.join(tmp, 'appdata'), CLAUDE_CONFIG_DIR: path.join(tmp, 'yok') };
    // Ajanın chat save'i: aktif Keel oturumu k-1 → A dosyası (B daha yeni mtime'lı olsa da).
    const r = saveChat(root, { env });
    const dumpA = readFileSync(path.join(root, r.dump), 'utf8');
    assert.ok(dumpA.includes('A_ISTEK') && !dumpA.includes('B_ISTEK'), 'keel oturumuna ait dosya seçilmeli');
    assert.ok(dumpA.includes('Keel oturumu: k-1'), 'döküm keel oturumunu taşır');
    // Hook session_id eşleşmesi: s-b → B dosyası (haritadan, heuristikten değil).
    chatHook(root, { session_id: 's-b', hook_event_name: 'SessionEnd', reason: 'exit' }, env);
    const chatDir = path.join(root, '.agentwork', 'chats');
    const dumps = () => readdirSync(chatDir).filter((f) => f.endsWith('-dokum.md'));
    assert.ok(dumps().some((f) => readFileSync(path.join(chatDir, f), 'utf8').includes('B_ISTEK')), 's-b dökümü B dosyasından');
    // Stop'ta döküm yazılmaz, yalnız eşleşme tazelenir.
    const before = dumps().length;
    chatHook(root, { session_id: 's-a', hook_event_name: 'Stop' }, env);
    assert.equal(dumps().length, before, 'Stop döküm yazmaz');
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
});
