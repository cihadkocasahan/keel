import './isolate.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pushedShas } from './push-check.mjs';

test('push-check: yalnız gönderilen dal commit\'leri denenir; etiket, silme ve tekrar atlanır', () => {
  const a = 'a'.repeat(40), b = 'b'.repeat(40), zero = '0'.repeat(40);
  const lines = [`refs/heads/develop ${a} refs/heads/develop ${b}`, `refs/heads/master ${a} refs/heads/master ${b}`, `refs/tags/v1.0.0 ${b} refs/tags/v1.0.0 ${zero}`, `(delete) ${zero} refs/heads/eski ${b}`];
  assert.deepEqual(pushedShas(lines.join('\n') + '\n'), [a]);
  assert.deepEqual(pushedShas(''), []);
});
