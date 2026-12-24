import { randomUUID } from 'node:crypto';
import { existsSync, linkSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { setTimeout as sleep } from 'node:timers/promises';

const step = (id, role) => ({ id, role });
const builtins = {
  lite: { schema: 1, stages: [[step('prepare', 'coordinator')], [step('verify', 'verifier')]] },
  full: {
    schema: 1,
    stages: [
      [step('prepare', 'coordinator')],
      [step('build', 'builder')],
      [step('verify', 'verifier'), step('check-docs', 'docs')],
      [step('review', 'reviewer')],
    ],
    repeat: { from: 'build', review: 'review', max: 2 },
  },
  handoffs: { schema: 1, stages: [[step('keel', 'auditor'), step('relay', 'auditor')]] },
};

const terminal = new Set(['completed', 'failed', 'aborted']);
const runId = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const name = /^[a-z0-9][a-z0-9_-]{0,79}$/;

function requireThat(condition, message) {
  if (!condition) throw new Error(message);
}

function loadJson(file) {
  return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}

function validate(plan) {
  requireThat(plan?.schema === 1 && Array.isArray(plan.stages) && plan.stages.length &&
    plan.stages.every(group => Array.isArray(group) && group.length), 'Tarif şeması veya aşamalar geçersiz.');
  const ids = new Set();
  for (const item of plan.stages.flat()) {
    requireThat(typeof item?.id === 'string' && name.test(item.id) &&
      typeof item.role === 'string' && name.test(item.role) && !ids.has(item.id), 'Adım kimliği veya rolü geçersiz.');
    ids.add(item.id);
  }
  if (plan.repeat !== undefined) {
    const { from, review, max } = plan.repeat ?? {};
    const begin = plan.stages.findIndex(group => group[0].id === from);
    const last = plan.stages.at(-1);
    requireThat(begin >= 0 && begin < plan.stages.length - 1 && last.length === 1 &&
      last[0].id === review && last[0].role === 'reviewer' && Number.isInteger(max) && max >= 1 && max <= 20,
    'Tekrar başlangıcı, son inceleme adımı veya tur sınırı geçersiz.');
  }
  // The scheduler consumes only declarative fields. Commands and prompts are worker concerns.
  return {
    schema: 1,
    stages: plan.stages.map(group => group.map(({ id, role }) => ({ id, role }))),
    ...(plan.repeat && { repeat: { from: plan.repeat.from, review: plan.repeat.review, max: plan.repeat.max } }),
  };
}

function current(directory) {
  const latest = readdirSync(directory).filter(file => /^\d{10}\.json$/.test(file)).sort().at(-1);
  requireThat(latest, 'Çalıştırma kaydı bulunamadı.');
  return loadJson(join(directory, latest));
}

function publish(directory, state, event) {
  const revision = state.revision + 1;
  const file = join(directory, String(revision).padStart(10, '0') + '.json');
  const temp = join(directory, randomUUID() + '.tmp');
  writeFileSync(temp, JSON.stringify({ ...state, revision, event, updatedAt: new Date().toISOString() }), { mode: 0o600, flag: 'wx' });
  try {
    // Commit a complete snapshot without replacing another worker's revision.
    linkSync(temp, file);
    return true;
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    return false;
  } finally {
    unlinkSync(temp);
  }
}

function describe(state) {
  const live = entry => entry.status === 'claimed' && Date.parse(entry.leaseUntil) > Date.now();
  const active = state.attempts.filter(entry => entry.status === 'claimed');
  const { plan, attempts, ...summary } = state;
  return {
    ...summary,
    liveness: !active.length ? 'idle' : active.some(live) ? 'active' : 'stale',
    steps: terminal.has(state.status) ? [] : plan.stages[state.stage].map(item => {
      const attempt = attempts.findLast(entry => entry.round === state.round && entry.step === item.id);
      return { ...item, status: attempt?.status ?? 'pending', ...(attempt?.status === 'claimed' && { live: live(attempt) }) };
    }),
    attempts: attempts.map(({ claim, ...entry }) => entry),
  };
}

function settle(state) {
  const attemptFor = item => state.attempts.findLast(entry => entry.round === state.round && entry.step === item.id);
  const group = state.plan.stages[state.stage].map(attemptFor);
  if (group.some(entry => entry?.status === 'claimed')) return;
  if (state.status === 'pause_requested') {
    state.status = 'paused';
    return;
  }
  if (state.status !== 'running') return;
  if (group.some(entry => entry?.status === 'failed')) {
    state.status = 'failed';
    state.reason = 'step_failed';
    return;
  }
  const waiting = group.find(entry => entry?.status === 'held');
  if (waiting) {
    state.status = 'waiting';
    state.reason = waiting.outcome;
    return;
  }
  if (!group.every(entry => entry?.status === 'completed')) return;
  if (group.some(entry => entry.outcome === 'changes_requested')) {
    if (state.round === state.limit) {
      state.status = 'paused';
      state.reason = 'iteration_limit';
      return;
    }
    state.round++;
    state.stage = state.plan.stages.findIndex(items => items[0].id === state.plan.repeat.from);
    return;
  }
  if (state.stage + 1 === state.plan.stages.length) state.status = 'completed';
  else state.stage++;
}

function update(state, action, args) {
  const active = () => state.attempts.filter(entry => entry.status === 'claimed');
  const last = id => state.attempts.findLast(entry => entry.round === state.round && entry.step === id);
  const finish = (entry, status) => {
    entry.status = status;
    entry.endedAt = new Date().toISOString();
  };
  const setLease = entry => {
    const seconds = Number(args.lease ?? 300);
    requireThat(Number.isInteger(seconds) && seconds >= 1 && seconds <= 3600, 'Lease 1–3600 saniye olmalı.');
    entry.leaseUntil = new Date(Date.now() + seconds * 1000).toISOString();
  };
  requireThat(!terminal.has(state.status), 'Çalıştırma terminal durumda.');
  switch (action) {
    case 'claim': {
      requireThat(state.status === 'running', 'Çalıştırma yeni adım kabul etmiyor.');
      const target = state.plan.stages[state.stage].find(item => item.id === args.step);
      requireThat(target && target.role === args.role && typeof args.actor === 'string' && name.test(args.actor),
        'Adım hazır değil veya rol ve ajan kimliği geçersiz.');
      const previous = last(target.id);
      requireThat(!previous || previous.status === 'released', 'Adım alınmış veya sonuçlanmış.');
      if (target.role === 'reviewer') {
        requireThat(!state.attempts.some(entry => entry.round === state.round &&
          entry.role === 'builder' && entry.actor === args.actor), 'İncelemeyi bağımsız ajan üstlenmeli.');
      }
      const claim = randomUUID();
      const entry = {
        step: target.id, role: target.role, actor: args.actor, round: state.round,
        claim, status: 'claimed', startedAt: new Date().toISOString(),
      };
      setLease(entry);
      state.attempts.push(entry);
      return { claim, leaseUntil: entry.leaseUntil };
    }
    case 'heartbeat':
    case 'complete': {
      const entry = active().find(item => item.claim === args.claim);
      requireThat(entry && Date.parse(entry.leaseUntil) > Date.now(), 'Geçerli bir adım lease kimliği gerekli.');
      if (action === 'heartbeat') {
        setLease(entry);
        break;
      }
      const outcome = args.result ?? 'ok';
      if (outcome === 'retryable') {
        requireThat(typeof args.evidence === 'string' && name.test(args.evidence), 'Tekrar için --evidence ile kısa, kararlı hata kodu gerekli.');
        const previous = state.attempts.findLast(item => item !== entry && item.step === entry.step && item.round === entry.round);
        const repeated = previous?.outcome === 'retryable' && previous.evidence === args.evidence;
        finish(entry, repeated ? 'held' : 'released');
        entry.outcome = repeated ? 'stalled' : 'retryable';
        entry.evidence = args.evidence;
        settle(state);
        break;
      }
      const held = ['input_required', 'quota', 'stalled'].includes(outcome);
      requireThat(held || ['ok', 'failed', 'approved', 'changes_requested'].includes(outcome), 'Geçersiz adım sonucu.');
      const review = entry.step === state.plan.repeat?.review;
      requireThat(review ? outcome !== 'ok' : !['approved', 'changes_requested'].includes(outcome),
        'İnceleme adımı açık bir karar gerektirir.');
      entry.outcome = outcome;
      if (args.evidence) {
        requireThat(args.evidence.length <= 400, 'Kanıt referansı 400 karakteri aşamaz.');
        entry.evidence = args.evidence;
      }
      finish(entry, held ? 'held' : outcome === 'failed' ? 'failed' : 'completed');
      settle(state);
      break;
    }
    case 'pause':
      requireThat(state.status === 'running', 'Duraklatma için çalıştırma çalışıyor olmalı.');
      state.status = 'pause_requested';
      settle(state);
      break;
    case 'resume': {
      requireThat(['paused', 'waiting'].includes(state.status), 'Çalıştırma duraklamış veya girdi bekliyor olmalı.');
      if (state.reason === 'iteration_limit') {
        const extra = Number(args.extra);
        requireThat(Number.isInteger(extra) && extra > 0 && state.limit + extra <= 20, 'Devam için açık tur artışı gerekli (--extra).');
        state.limit += extra;
      }
      if (state.status === 'waiting') {
        requireThat(args.confirm, 'Bekleme nedeni giderildiyse --confirm kullanın.');
        for (const entry of state.attempts.filter(item => item.round === state.round && item.status === 'held')) {
          entry.status = 'released';
        }
      }
      state.status = 'running';
      state.reason = null;
      settle(state);
      break;
    }
    case 'retry': {
      const entry = active().find(item => item.step === args.step);
      requireThat(entry && Date.parse(entry.leaseUntil) <= Date.now() && args.confirm,
        'Önceki yürütücü ve yan etkiler kontrol edildiyse, süresi dolan adım için --confirm kullanın.');
      finish(entry, 'released');
      entry.outcome = 'lease_expired';
      settle(state);
      break;
    }
    case 'stop':
      for (const entry of active()) finish(entry, 'aborted');
      state.status = 'aborted';
      state.reason = 'operator_stop';
      break;
    default:
      throw new Error('Bilinmeyen işlem: ' + action);
  }
}

function writeResult(result) {
  process.stdout.write(JSON.stringify(result) + '\n');
}

async function main() {
  const nativeArgs = process.argv.slice(2);
  const wrapperOption = '--powershell-args=';
  const argv = nativeArgs.length === 1 && nativeArgs[0].startsWith(wrapperOption)
    ? JSON.parse(Buffer.from(nativeArgs[0].slice(wrapperOption.length), 'base64').toString('utf8'))
    : nativeArgs;
  requireThat(Array.isArray(argv) && argv.every(arg => typeof arg === 'string'), 'Geçersiz workflow argümanları.');
  const strings = ['root', 'recipe', 'file', 'run', 'step', 'role', 'actor', 'claim', 'lease', 'result', 'evidence', 'extra', 'seconds'];
  const { positionals: [action, ...extra], values: args } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { ...Object.fromEntries(strings.map(key => [key, { type: 'string' }])), confirm: { type: 'boolean' } },
  });
  requireThat(extra.length === 0, 'Yalnızca bir işlem belirtin.');
  if (!action || action === 'help') {
    console.log('workflow.mjs start|list|inspect|follow|claim|heartbeat|complete|pause|resume|stop|retry [--root PROJE] [--run ID]\n' +
      'start: --recipe lite|full|handoffs veya --file TARIF | claim: --step ADIM --role ROL --actor AJAN | complete: --claim ID --result SONUC');
    return;
  }
  const root = resolve(args.root ?? '.');
  requireThat(existsSync(root), 'Proje dizini bulunamadı.');
  const runs = join(root, '.agentwork', 'workflow-runs');
  if (action === 'start') {
    requireThat(!(args.file && args.recipe), 'Bir tarif kaynağı seçin.');
    const recipe = args.file ?? args.recipe ?? 'lite';
    const plan = validate(args.file ? loadJson(resolve(root, args.file)) : Object.hasOwn(builtins, recipe) && builtins[recipe]);
    const id = randomUUID();
    const directory = join(runs, id);
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    publish(directory, {
      id, recipe, plan, revision: 0, status: 'running', reason: null,
      stage: 0, round: 1, limit: plan.repeat?.max ?? 1, attempts: [], createdAt: new Date().toISOString(),
    }, 'start');
    writeResult(describe(current(directory)));
    return;
  }
  if (action === 'list') {
    const ids = existsSync(runs) ? readdirSync(runs, { withFileTypes: true })
      .filter(entry => entry.isDirectory() && runId.test(entry.name)).map(entry => entry.name) : [];
    writeResult(ids.flatMap(id => {
      const dir = join(runs, id);
      return existsSync(join(dir, '0000000001.json')) ? [describe(current(dir))] : [];
    }));
    return;
  }
  requireThat(typeof args.run === 'string' && runId.test(args.run), 'Geçerli bir --run kimliği gerekli.');
  const directory = join(runs, args.run);
  if (action === 'inspect') {
    writeResult(describe(current(directory)));
    return;
  }
  if (action === 'follow') {
    const seconds = Number(args.seconds ?? 30);
    requireThat(Number.isInteger(seconds) && seconds >= 1 && seconds <= 3600, 'Takip 1–3600 saniye olmalı.');
    const until = Date.now() + seconds * 1000;
    let previous = '';
    do {
      const state = current(directory);
      const view = describe(state);
      const marker = [view.revision, view.liveness, ...view.steps.map(item => item.live)].join(':');
      if (marker !== previous) {
        writeResult(view);
        previous = marker;
      }
      if (terminal.has(view.status) || Date.now() >= until) return;
      await sleep(250);
    } while (true);
  }
  for (let retry = 0; retry < 12; retry++) {
    const state = current(directory);
    const result = update(state, action, args);
    if (publish(directory, state, action)) {
      writeResult({ ...describe(current(directory)), ...result });
      return;
    }
  }
  throw new Error('Çalıştırma yoğun. İşlemi yeniden deneyin.');
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
