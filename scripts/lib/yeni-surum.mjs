// yeni-surum.mjs — yeni Keel sürümü uyarısı (ADR 0047). Açılış raporu kullanır.
// Keel’in kendi uzak depolarındaki sürüm etiketlerine günde en çok bir kez, kısa zaman aşımıyla bakar.
// Yalnız etiket listesini okur; proje bilgisi göndermez, indirmez, güncellemez. İnternet yoksa sessizdir.
// Kapatma: KEEL_SURUM_KONTROL=0. CI ve testlerde kendiliğinden kapalıdır (=1 açar).
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { configPath, keelVersionAt, versionNewer, writeAtomic } from './util.mjs';

const DAY = 24 * 3600 * 1000;
const enabled = (env) => env.KEEL_SURUM_KONTROL === '1' || (env.KEEL_SURUM_KONTROL !== '0' && !env.CI && !env.NODE_TEST_CONTEXT);

function latestTag(keel, env, timeout) {
  // Parola ya da anahtar soran pencere açılmaz; soracaksa başarısız olur.
  const quiet = { ...env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GIT_SSH_COMMAND: env.GIT_SSH_COMMAND ?? 'ssh -o BatchMode=yes -o ConnectTimeout=3' };
  const run = (...a) => { const r = spawnSync('git', ['-C', keel, ...a], { encoding: 'utf8', env: quiet, timeout, windowsHide: true }); return r.status === 0 ? r.stdout : ''; };
  // Keel başka bir deponun içine .git'siz kopyalanmışsa etiketler o projenindir.
  const top = run('rev-parse', '--show-toplevel').trim();
  const real = (p) => { try { return realpathSync.native(p); } catch { return ''; } };
  if (!top || real(top) !== real(keel)) return '';
  let best = '';
  for (const remote of run('remote').split(/\r?\n/).filter(Boolean).slice(0, 3)) {
    for (const m of run('ls-remote', '--tags', '--refs', remote, 'v*').matchAll(/refs\/tags\/v(\d+\.\d+\.\d+)$/gm)) if (!best || versionNewer(m[1], best)) best = m[1];
  }
  return best;
}

// Daha yeni sürüm varsa { from, to } döner; yoksa, kapalıysa ya da öğrenilemediyse null.
export function newRelease(keel, { env = process.env, home, now = Date.now(), timeout = 3000 } = {}) {
  if (!keel || !enabled(env)) return null;
  const file = path.join(path.dirname(configPath({ env, ...(home ? { home } : {}) })), 'yeni-surum.json');
  let c = null;
  try { c = JSON.parse(readFileSync(file, 'utf8')); } catch { /* ilk bakış */ }
  if (!c || c.keel !== keel || !(now - c.at < DAY && now >= c.at)) {
    // Öğrenilemeyen bakış da yazılır: internetsiz makinede her açılış beklemesin.
    c = { keel, at: now, surum: latestTag(keel, env, timeout) || (c?.keel === keel ? c.surum : '') };
    try { mkdirSync(path.dirname(file), { recursive: true }); writeAtomic(file, JSON.stringify(c) + '\n'); } catch { /* yazılamayan klasör */ }
  }
  const have = keelVersionAt(keel);
  return c.surum && have && versionNewer(c.surum, have) ? { from: have, to: c.surum } : null;
}
