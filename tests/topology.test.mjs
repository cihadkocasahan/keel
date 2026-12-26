// topoloji.test.mjs — komut, alt komut, takma ad ve belge bağları koddan ölçülür (Q-057, T-20261225-03).
// Toplu ad değiştirme dosya alanını, kabuk değişkenini ya da Türkçe iletiyi bozarsa burada kırmızı olur.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { canonCommand, canonSub, COMMAND_ALIASES, FLAG_ALIASES, flagConflicts, legacyArgs, normalizeOpts, SUB_ALIASES } from '../scripts/lib/aliases.mjs';
import { noteOpening, readStamp, runAdimCli, writeStamp } from '../scripts/lib/step.mjs';
import { enableSdlc } from '../scripts/lib/sdlc.mjs';

const keel = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(path.join(keel, f), 'utf8');
const CLI = path.join(keel, 'scripts/keel.mjs');
const src = read('scripts/keel.mjs');
const table = src.slice(src.indexOf('const COMMANDS = {'));
const commands = new Set([...table.matchAll(/^ {2}'?([a-z][\w-]*)'?: (?:async )?\(/gm)].map((m) => m[1]));
const withTmp = async (fn) => { const d = mkdtempSync(path.join(os.tmpdir(), 'keel-topo-')); try { return await fn(d); } finally { rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } };

// Geçmiş kayıtları o günün adlarını taşır; canlı belge taşımaz.
const HISTORY = /^(CHANGELOG|docs\/(handoff|handoffs|sprint|chats|sohbet|adr|decisions)|research\/|tests\/|migrations\/|\.agents\/(instructions|talimatlar|archive|arsiv|queue|lessons|dersler|graph))/;
const live = execFileSync('git', ['-C', keel, 'ls-files'], { encoding: 'utf8' }).trim().split('\n')
  .filter((f) => !HISTORY.test(f) && /\.(md|tpl|json|yml|svg)$|^\.githooks\//.test(f) && existsSync(path.join(keel, f)));

test('takma adlar: her hedef gerçek komuttur, eski ad kendisi komut değildir', () => {
  assert.ok(commands.size > 50);
  for (const [old, now] of Object.entries(COMMAND_ALIASES)) { assert.ok(commands.has(now), now); assert.ok(!commands.has(old), old); }
  for (const cmd of Object.keys(SUB_ALIASES)) assert.ok(commands.has(cmd), cmd);
  assert.equal(new Set(Object.values(FLAG_ALIASES)).size, Object.keys(FLAG_ALIASES).length, 'iki eski bayrak aynı ada gitmez');
  assert.equal(canonCommand('kapat'), 'close');
  assert.equal(canonSub('step', 'kos'), 'run');
  assert.deepEqual(normalizeOpts('capability', { _: ['karar', 'mcp'], deger: 'yok' }), { _: ['decide', 'mcp'], value: 'yok' });
});

test('canlı belgeler ve hook\'lar yalnız var olan komutu, güncel adıyla anar', () => {
  const bad = [];
  for (const f of live) for (const [i, line] of read(f).split(/\r?\n/).entries()) {
    for (const m of line.matchAll(/(?:keel\.mjs"?|"\$CLI"|`keel) ([a-z][\w-]*)(?: ([a-z][\w-]*))?/g)) {
      const [, cmd, sub] = m;
      if (cmd === 'sohbet' && sub === 'hook') continue; // araç hook'u bilerek eski adla: eski kopya da bilir (tools.mjs)
      if (COMMAND_ALIASES[cmd] || (sub && SUB_ALIASES[cmd]?.[sub])) bad.push(`${f}:${i + 1} eski ad: ${m[0]}`);
      // Kod aralığında `keel.mjs x` komuttur; düz cümledeki sözcük değildir.
      else if (!cmd.endsWith('-') && !commands.has(cmd) && new RegExp(`(node [^\`]*|\`)keel(\\.mjs)? ${cmd}`).test(line)) bad.push(`${f}:${i + 1} olmayan komut: ${m[0]}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('eski proje kopyası: yeni adlar onun bildiği adlara çevrilir, -- sonrasına dokunulmaz', async () => {
  assert.deepEqual(legacyArgs(['step', 'run', '--', 'x', '--name', 'y']), ['adim', 'kos', '--', 'x', '--name', 'y']);
  assert.deepEqual(legacyArgs(['close', '--summary', 'a', '--no-push=b']), ['kapat', '--summary', 'a', '--no-push=b', '--ozet', 'a', '--push-yok=b']);
  assert.deepEqual(legacyArgs(['help', 'close']), ['help', 'kapat']);
  assert.deepEqual(legacyArgs(['verify', '--strict']), ['verify', '--strict']);
  assert.deepEqual(legacyArgs(['step', 'secrets', 'history']), ['adim', 'gizli', 'gecmis'], 'alt komutun sözcüğü de çevrilir');
  assert.deepEqual(legacyArgs(['step', '--json', '--root', 'x', 'secrets', 'history']), ['adim', '--json', '--root', 'x', 'gizli', 'gecmis'], 'alt komut bayraktan sonra da bulunur');
  assert.deepEqual(legacyArgs(['step', 'secrets', 'History']), ['adim', 'gizli', 'gecmis']);
  assert.deepEqual(legacyArgs(['capability', 'field', 'constructor']), ['yetenek', 'alan', 'constructor']);
  assert.deepEqual(legacyArgs(['help', 'toString']), ['help', 'toString']);
  assert.equal(canonCommand('constructor'), 'constructor');
  assert.deepEqual(legacyArgs(['close', '-no-push', 'a']), ['kapat', '-no-push', 'a', '--push-yok', 'a'], 'tek tire de bayraktır');
  assert.deepEqual(legacyArgs(['checkpoint', '--', '--instruction', 'T-1']), ['checkpoint', '--', '--instruction', 'T-1', '--talimat', 'T-1']);
  assert.deepEqual(legacyArgs(['chat', 'save', '--name', 'history']), ['sohbet', 'kaydet', '--name', 'history', '--ad', 'history'], 'bayrağın değeri çevrilmez');
  await withTmp((d) => {
    mkdirSync(path.join(d, '.agents/bin'), { recursive: true });
    writeFileSync(path.join(d, 'agent.config.json'), '{}');
    writeFileSync(path.join(d, '.agents/bin/keel.mjs'), 'console.log(JSON.stringify(process.argv.slice(2)));');
    const env = { ...process.env }; delete env.KEEL_DELEGATED;
    const run = (...a) => JSON.parse(spawnSync(process.execPath, [CLI, ...a], { cwd: d, env, encoding: 'utf8' }).stdout);
    assert.deepEqual(run('instruction', 'correct', 'T-1'), ['talimat', 'duzelt', 'T-1']);
    const clash = spawnSync(process.execPath, [CLI, 'checkpoint', '--talimat', 'T-1', '--instruction', 'T-2'], { cwd: d, env, encoding: 'utf8' });
    assert.equal(clash.status, 2); assert.match(clash.stderr, /--talimat ve --instruction/);
    mkdirSync(path.join(d, '.agents/bin/lib'));
    writeFileSync(path.join(d, '.agents/bin/lib/aliases.mjs'), '');
    assert.deepEqual(run('instruction', 'correct', 'T-1'), ['instruction', 'correct', 'T-1'], 'yeni kopyaya olduğu gibi gider');
  });
});

test('step run: -- sonrasındaki --root çalıştırılan komutundur, kanıt bu projeye yazılır', () => withTmp((d) => {
  for (const x of ['a', 'b']) { mkdirSync(path.join(d, x)); writeFileSync(path.join(d, x, 'agent.config.json'), '{}'); }
  const r = spawnSync(process.execPath, [CLI, 'step', 'run', '--root', path.join(d, 'a'), '--', 'node', '-e', '0', 'x', '--root', path.join(d, 'b')], { encoding: 'utf8', env: { ...process.env, KEEL_DELEGATED: '1' } });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readStamp(path.join(d, 'a')).kanit.cikis, 0);
  assert.deepEqual(readStamp(path.join(d, 'b')), {});
}));

test('dosya alanları komut adıyla birlikte değişmez: sdlc.ders ve yarim.sohbet okunduğu adla yazılır', () => withTmp((d) => {
  writeFileSync(path.join(d, 'agent.config.json'), '{"kind":"project"}');
  assert.ok(enableSdlc(d));
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(path.join(d, 'agent.config.json'), 'utf8')).sdlc), ['enforce', 'since', 'isBirimi', 'ders']);
  spawnSync('git', ['init', '-q', d]);
  writeStamp(d, { basla: new Date().toISOString(), sohbet: 'eski', head: '' });
  noteOpening(d, { CLAUDE_CODE_SESSION_ID: 'yeni' });
  assert.equal(readStamp(d).yarim.sohbet, 'eski');
}));

test('eski adlar lib düzeyinde de çalışır; bilinmeyen alt komut 2 döner', async () => withTmp(async (d) => {
  const lines = [];
  const o = { root: d, log: (x) => lines.push(x), err: (x) => lines.push(x) };
  assert.equal(await runAdimCli({ ...o, _: ['devral'] }), 0);
  assert.equal(await runAdimCli({ ...o, _: ['olmayan'] }), 2);
  assert.match(lines.at(-1), /takeover.*pre-commit \| pre-push/);
}));

test('hook\'lar: geçici günlük süreç başına ayrıdır; araç hook\'ları iki sürümün de bildiği adı çağırır', () => {
  assert.match(read('.githooks/pre-commit'), /keel_verify_precommit\.\$\$\.log/);
  for (const f of ['.claude/settings.json', '.codex/hooks.json']) assert.equal(read(f).match(/ sohbet hook"/g).length, 3, f);
});

test('komut tablosu eski bayrağı tek başına okumaz: normalizeOpts onu yeni ada taşır, eski ad hep boştur', () => {
  const bad = [];
  for (const line of table.split('\n')) for (const [old, now] of Object.entries(FLAG_ALIASES)) {
    const reads = (k) => new RegExp(`\\bo\\.${k}\\b(?! ===)|\\bs\\('${k}'\\)|\\bo\\['${k}'\\]`).test(line);
    if (reads(old) && !reads(now)) bad.push(`${line.trim().slice(0, 30)}: ${old} → ${now}`);
  }
  assert.deepEqual(bad, []);
});

test('hook\'lar Keel kopyasının bildiği adla çağırır: takma ad katmanı yoksa eski adlar', () => withTmp((d) => {
  const root = path.join(d, 'p');
  const bin = path.join(root, '.agents/bin');
  mkdirSync(path.join(bin, 'lib'), { recursive: true });
  // Yerine geçen CLI (committer): çağrıldığı komutu yazar, başka iş yapmaz.
  writeFileSync(path.join(bin, 'keel.mjs'), "// committer\nimport { appendFileSync } from 'node:fs';\nappendFileSync(process.env.KEEL_IZ, `${process.argv[2]} ${process.argv[3]}\\n`);\n");
  writeFileSync(path.join(bin, 'lib/adim.mjs'), '');
  const iz = path.join(d, 'iz.txt');
  const git = (...a) => { const r = spawnSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@local', '-c', `core.hooksPath=${path.join(keel, '.githooks').replace(/\\/g, '/')}`, ...a], { encoding: 'utf8', env: { ...process.env, KEEL_IZ: iz } }); assert.equal(r.status, 0, r.stdout + r.stderr); };
  git('init', '-q');
  git('init', '-q', '--bare', path.join(d, 'r.git'));
  const calls = (n) => {
    writeFileSync(iz, '');
    writeFileSync(path.join(root, 'a.txt'), n);
    git('add', '-A'); git('commit', '-q', '-m', 'docs: a'); git('push', '-q', path.join(d, 'r.git'), 'HEAD:refs/heads/x');
    return readFileSync(iz, 'utf8').split('\n').filter((l) => /^(step|adim) /.test(l));
  };
  assert.deepEqual(calls('eski'), ['adim commit-oncesi', 'adim commit-msg', 'adim push-oncesi']);
  writeFileSync(path.join(bin, 'lib/aliases.mjs'), '');
  assert.deepEqual(calls('yeni'), ['step pre-commit', 'step commit-msg', 'step pre-push']);
}));

test('-- yalnız çalıştırılacak komut alan çağrıda ayırıcıdır; başka komutta --dry-run önizleme olarak kalır', () => withTmp((d) => {
  const env = { ...process.env, KEEL_DELEGATED: '1' };
  const git = (...a) => spawnSync('git', ['-C', d, '-c', 'user.name=t', '-c', 'user.email=t@local', ...a], { encoding: 'utf8' });
  writeFileSync(path.join(d, 'agent.config.json'), '{"kind":"project"}');
  git('init', '-q'); git('config', 'user.name', 't'); git('config', 'user.email', 't@local');
  git('add', '-A'); git('commit', '-q', '-m', 'init');
  writeFileSync(path.join(d, 'a.txt'), 'a\n');
  const r = spawnSync(process.execPath, [CLI, 'checkpoint', '--project', d, '--message', 'docs: a', '--files', 'a.txt', '--skip-gates', '--', '--dry-run'], { cwd: d, env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /DRY-RUN/);
  assert.equal(git('rev-list', '--count', 'HEAD').stdout.trim(), '1');
}));

test('bayrağın eski ve yeni adı farklı değerle verilirse komut hiçbir şey yapmadan durur', () => {
  assert.deepEqual(flagConflicts({ talimat: 'T-1', instruction: 'T-2' }), ['--talimat ve --instruction']);
  assert.deepEqual(flagConflicts({ talimat: 'T-1', instruction: 'T-1' }), []);
  const r = spawnSync(process.execPath, [CLI, 'checkpoint', '--message', 'x', '--talimat', 'T-1', '--instruction', 'T-2', '--dry-run'], { encoding: 'utf8', env: { ...process.env, KEEL_DELEGATED: '1' } });
  assert.equal(r.status, 2); assert.match(r.stderr, /--talimat ve --instruction/);
});

test('step secrets: yanlış yazılan sözcük "temiz" demez; toolbox run aracın bayraklarına karışmaz', () => withTmp((d) => {
  const env = { ...process.env, KEEL_DELEGATED: '1' };
  const run = (...a) => spawnSync(process.execPath, [CLI, ...a, '--root', d], { cwd: d, env, encoding: 'utf8' });
  writeFileSync(path.join(d, 'agent.config.json'), '{"kind":"project","paylasim":"public"}');
  const typo = run('step', 'secrets', 'histroy');
  assert.equal(typo.status, 2); assert.doesNotMatch(typo.stdout, /TEMİZ/);
  const tool = spawnSync(process.execPath, [CLI, 'toolbox', 'run', 't', '--ad', 'x', '--name', 'y'], { cwd: d, env, encoding: 'utf8' });
  assert.doesNotMatch(tool.stderr, /aynı bayrak/); assert.match(tool.stderr, /t kayıtlı değil/);
}));
