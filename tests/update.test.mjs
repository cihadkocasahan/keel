// update.test.mjs — keel update planlama ve CLI testleri (ağ çağrısı mock'lu).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickLatestTag, resolveUpdatePlan } from '../scripts/lib/update.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KEEL_ROOT = path.resolve(__dirname, '..');

describe('keel update', () => {
  it('picks the highest SemVer tag and ignores peeled/non-version refs', () => {
    const sample = [
      'aaa\trefs/tags/v0.56.0',
      'bbb\trefs/tags/v0.58.0',
      'ccc\trefs/tags/v0.58.0^{}',
      'ddd\trefs/tags/v0.57.1',
      'eee\trefs/tags/notes-only',
    ].join('\n');
    assert.equal(pickLatestTag(sample), 'v0.58.0');
    assert.equal(pickLatestTag(''), '');
  });

  it('builds GitHub latest-tag, explicit --tag, --branch, and --local plans', () => {
    const latest = resolveUpdatePlan({
      exec: () => ({ status: 0, stdout: 'aaa\trefs/tags/v0.57.0\nbbb\trefs/tags/v0.58.0\n' }),
    });
    assert.equal(latest.mode, 'github');
    assert.equal(latest.ref, 'v0.58.0');
    assert.equal(latest.source, 'github:cihadkocasahan/keel#v0.58.0');

    const byTag = resolveUpdatePlan({ tag: 'v0.58.0' });
    assert.equal(byTag.source, 'github:cihadkocasahan/keel#v0.58.0');

    const byBranch = resolveUpdatePlan({ branch: 'develop' });
    assert.equal(byBranch.source, 'github:cihadkocasahan/keel#develop');

    const local = resolveUpdatePlan({ local: KEEL_ROOT });
    assert.equal(local.mode, 'local');
    assert.deepEqual(local.args, ['run', 'release:local']);
  });
});
