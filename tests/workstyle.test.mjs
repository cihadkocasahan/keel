// workstyle.test.mjs — kalıcı çalışma tarzı tercihi (ADR 0056).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runWorkstyleCli, workstyleOf } from '../scripts/lib/workstyle.mjs';

function withCard(fn) {
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'keel-workstyle-'));
  const root = path.join(tmp, 'p');
  try {
    mkdirSync(root, { recursive: true });
    writeFileSync(path.join(root, 'agent.config.json'), JSON.stringify({ kind: 'project', name: 'W' }, null, 2));
    const logs = [];
    const run = (set = '', asJson = false) => {
      logs.length = 0;
      const rc = runWorkstyleCli({ root, set, by: 'user', asJson, log: (...x) => logs.push(x.join(' ')), err: (...x) => logs.push(x.join(' ')) });
      return { rc, out: logs.join('\n') };
    };
    const card = () => JSON.parse(readFileSync(path.join(root, 'agent.config.json'), 'utf8'));
    return fn({ root, run, card });
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
}

test('workstyle: varsayılan auto; orkestratör yazar, auto temizler, yabancı değer reddedilir', () => withCard(({ run, card }) => {
  let r = run();
  assert.equal(r.rc, 0); assert.match(r.out, /otomatik/);
  assert.equal(workstyleOf(card()).mod, 'auto');

  r = run('orkestrator');
  assert.equal(r.rc, 0); assert.match(r.out, /orkestratör/);
  assert.equal(card().calisma.mod, 'orkestrator'); assert.equal(card().calisma.by, 'user');

  r = run('bogus');
  assert.equal(r.rc, 2); assert.match(r.out, /bilinmeyen/);
  assert.equal(card().calisma.mod, 'orkestrator', 'başarısız set öncekini bozmaz');

  r = run('auto');
  assert.equal(r.rc, 0);
  assert.equal(card().calisma, undefined);
  assert.equal(workstyleOf(card()).mod, 'auto');

  r = run('tek-ajan');
  assert.equal(r.rc, 0); assert.match(r.out, /tek ajan/);
  assert.equal(workstyleOf(card()).mod, 'tek-ajan');
}));
