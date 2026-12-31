// karar.mjs — çalışma zamanı karar/onay günlüğü (Q-008, ADR 0033 kapsamı).
//
//   node scripts/keel.mjs decision add --class ajan|kullanici --what "<metin>" [--why "<gerekçe>"] [--scope a,b]
//        [--approved-by <ad>] [--root <proje>]
//   node scripts/keel.mjs decision list [--last N] [--json]
//   node scripts/keel.mjs decision revert K-003 --why "<neden>"
//
// Kayıt `docs/decisions.md` sonuna eklenir — discover'ın keşif görüşmesi kayıtlarıyla aynı
// dosya; bu modül `<!-- karar:K-NNN class:… -->` / `<!-- onay:K-NNN by:… -->` işaretli
// bölümler yazar, discover'ın `<!-- karar:… -->` kayıtlarına dokunmaz.
//
// Sınıflar (AGENTS.md §7 ile aynı sınır):
//   ajan       yerel, geri alınabilir, kapsam içi karar — ajan verir, kayda `karar: ajan` düşer
//   kullanici  geri alınamaz, dışarıya yazan, kapsamı değiştiren ya da yalnız kullanıcının
//              bileceği karar — önce kullanıcıya sorulur; onay gelince `--approved-by` ile
//              `onay: kullanıcı` kaydı yazılır. Onaysız `add` hiçbir şey yazmaz, çıkış 2.
//
// Kapılar: checkpoint kritik yüzey duraklaması (`criticalHits`) docs/decisions.md'de
// `--scope` ile eşleşen kullanıcı onayı bulursa aynı kararı tekrar sormaz (onayKapsar).
// Kullanıcı geri çevirmek için `decision revert <K-NNN>` kaydı düşer; onayKapsar geri
// alınmış onayı saymaz.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { detectAgent, isoLocal } from './util.mjs';
import { canonSub } from './aliases.mjs';
import { isAgentApprover } from './committer.mjs';
import { docsRootFor } from './harness.mjs';

export const DECISIONS = 'docs/decisions.md';
const HEADER = '# Karar günlüğü\n\nKeşif görüşmesinin ve çalışma zamanı karar/onaylarının kaydı. Keşif kayıtları `keel.mjs discover`, çalışma kaydı `keel.mjs decision` yazar.\n';

const AJAN = new Set(['ajan', 'yerel', 'geri-alinabilir', 'kapsam-ici', 'agent']);
const KULLANICI = new Set(['kullanici', 'user', 'dis-yazma', 'dis', 'geri-alinamaz', 'kapsam', 'kullanici-bilgisi']);

export function normalizeClass(raw) {
  const c = String(raw ?? '').trim().toLowerCase();
  if (AJAN.has(c)) return 'ajan';
  if (KULLANICI.has(c)) return 'kullanici';
  return null;
}

const normPath = (p) => String(p ?? '').replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');
const parseList = (s) => String(s ?? '').split(',').map(normPath).filter(Boolean);

// Kapsam eşleşmesi: onay kapsamı dosya ya da klasör ön eki olabilir ('deploy/' veya 'a/b.txt').
export function scopeCovers(kapsam, rel) {
  const n = normPath(rel);
  return kapsam.some((k) => {
    const kk = normPath(k);
    if (!kk) return false;
    if (kk.endsWith('/')) return n.startsWith(kk);
    return n === kk || n.startsWith(kk + '/');
  });
}

// docs/decisions.md'deki karar/onay bölümlerini okur. Geri alınmış kayıtlar `reversed: true`.
export function loadEntries(root) {
  const file = path.join(docsRootFor(root), DECISIONS);
  if (!existsSync(file)) return [];
  const text = readFileSync(file, 'utf8');
  const reversed = new Set([...text.matchAll(/<!--\s*geri-al:(K-\d+)/g)].map((m) => m[1]));
  const entries = [];
  const re = /##\s+[^\n]*\n([\s\S]*?)(?=\n##\s|$)/g;
  for (const m of text.matchAll(re)) {
    const body = m[1];
    const mark = /<!--\s*(karar|onay):(K-\d+)[^>]*-->/.exec(body);
    if (!mark) continue;
    const forM = /for:(K-\d+)/.exec(mark[0]);
    const field = (name) => {
      const f = new RegExp(`^- \\*\\*${name}:\\*\\*\\s*(.+)$`, 'm').exec(body);
      return f ? f[1].trim() : '';
    };
    const date = /^- \*\*Tarih:\*\*\s*(.+)$/m.exec(body)?.[1]?.trim() ?? '';
    entries.push({
      id: mark[2], kind: mark[1], date,
      what: field('Ne') || field('Onay'),
      cls: field('Sınıf'), why: field('Gerekçe'),
      kapsam: parseList(field('Kapsam')),
      by: field('Onaylayan'),
      forId: forM ? forM[1] : '',
      reversed: reversed.has(mark[2]),
    });
  }
  return entries;
}

function nextId(entries) {
  let max = 0;
  for (const e of entries) {
    const n = Number(e.id.slice(2));
    if (n > max) max = n;
  }
  return `K-${String(max + 1).padStart(3, '0')}`;
}

function append(root, section) {
  const file = path.join(docsRootFor(root), DECISIONS);
  mkdirSync(path.dirname(file), { recursive: true });
  const prev = existsSync(file) ? readFileSync(file, 'utf8') : HEADER;
  writeFileSync(file, prev.replace(/\s*$/, '\n') + '\n' + section + '\n');
}

export function recordKarar(root, { cls, what, why = '', kapsam = [] }) {
  if (!String(what ?? '').trim()) throw new Error('decision: --what gerekli');
  const entries = loadEntries(root);
  const id = nextId(entries);
  const agent = detectAgent(process.env);
  const lines = [
    `## ${isoLocal()} — ${what.trim()}`, '',
    `<!-- karar:${id} class:${cls} -->`,
    `- **Tarih:** ${isoLocal()}`,
    `- **Sınıf:** ${cls === 'ajan' ? 'ajan (yerel, geri alınabilir, kapsam içi)' : 'kullanıcı onayı'}`,
    ...(agent ? [`- **Ajan:** ${agent}`] : []),
    `- **Ne:** ${what.trim()}`,
  ];
  if (why) lines.push(`- **Gerekçe:** ${why}`);
  const kp = parseList(kapsam);
  if (kp.length) lines.push(`- **Kapsam:** ${kp.join(', ')}`);
  append(root, lines.join('\n'));
  return id;
}

export function recordOnay(root, { what, kapsam = [], by = 'kullanıcı', forId = '' }) {
  if (!String(what ?? '').trim()) throw new Error('onay: --what gerekli');
  const entries = loadEntries(root);
  const id = nextId(entries);
  const lines = [
    `## ${isoLocal()} — onay: ${what.trim()}`, '',
    `<!-- onay:${id} by:${by}${forId ? ` for:${forId}` : ''} -->`,
    `- **Tarih:** ${isoLocal()}`,
    `- **Sınıf:** kullanıcı onayı`,
    `- **Ne:** ${what.trim()}`,
  ];
  const kp = parseList(kapsam);
  if (kp.length) lines.push(`- **Kapsam:** ${kp.join(', ')}`);
  lines.push(`- **Onaylayan:** ${by}`);
  append(root, lines.join('\n'));
  return id;
}

export function revertKarar(root, id, { why = '', by = 'kullanıcı' } = {}) {
  const entries = loadEntries(root);
  const e = entries.find((x) => x.id === id);
  if (!e) throw new Error(`decision: ${id} günlükte yok`);
  if (e.reversed) throw new Error(`decision: ${id} zaten geri alınmış`);
  // Karar geri alınırsa ona bağlı onay da düşer (onayKapsar onay kaydına bakar).
  const linked = entries.filter((x) => x.kind === 'onay' && x.forId === id && !x.reversed).map((x) => x.id);
  const marks = [id, ...linked].map((k) => `<!-- geri-al:${k} by:${by} -->`).join('\n');
  append(root, [
    `## ${isoLocal()} — ${id} geri alındı`, '',
    marks,
    `- **Tarih:** ${isoLocal()}`,
    `- **Kayıt:** ${id} (${e.kind}) — ${e.what}`,
    ...(why ? [`- **Gerekçe:** ${why}`] : []),
    `- **Karar:** kullanıcı geri çevirdi`,
  ].join('\n'));
  return id;
}

// Checkpoint kapısı: bu yolda kapsamı karşılayan, geri alınmamış kullanıcı onayı var mı?
export function onayKapsar(root, relPath) {
  for (const e of loadEntries(root)) {
    if (e.kind !== 'onay' || e.reversed || !e.kapsam.length || isAgentApprover(e.by)) continue;
    if (scopeCovers(e.kapsam, relPath)) return e;
  }
  return null;
}

export function recentEntries(root, n = 5) {
  return loadEntries(root).slice(-n);
}

export function formatEntries(entries) {
  if (!entries.length) return '(kayıt yok)';
  return entries.map((e) =>
    `${e.id} [${e.kind === 'onay' ? 'onay' : 'ajan kararı'}${e.reversed ? ', geri alındı' : ''}] ${e.date} — ${e.what}${e.kapsam.length ? ` (kapsam: ${e.kapsam.join(', ')})` : ''}`,
  ).join('\n');
}

export function runKararCli({ root, args = [], what = '', why = '', kapsam = '', cls = '', approvedBy = '', son = 5, asJson = false, log = console.log, err = console.error, scope } = {}) {
  // Kanonik adlar İngilizce; Türkçe adlar takma ad (Q-057).
  if (scope !== undefined && kapsam === '') kapsam = scope;
  const cmd = canonSub('decision', args[0] ?? 'list');
  try {
    if (cmd === 'add') {
      const kls = normalizeClass(cls);
      if (!kls) { err(`decision: --class ajan|kullanici bekleniyor (verilen: ${cls || '[yok]'}; takma adlar: yerel/geri-alinabilir, dis-yazma/geri-alinamaz/kapsam)`); return 2; }
      const kp = parseList(kapsam);
      if (kls === 'ajan') {
        const id = recordKarar(root, { cls: kls, what, why, kapsam: kp });
        log(`decision: ${id} ajan kararı olarak yazıldı — ${DECISIONS}`);
        return 0;
      }
      // Kullanıcı sınıfı: onaysız yazılmaz; kullanıcı cevap verince --approved-by ile onay kaydı.
      if (!String(approvedBy).trim()) {
        err(`decision: ONAY GEREKİR — bu sınıf (${cls}) kullanıcıya sorulur (AGENTS.md §7).`);
        err(`  Kullanıcı onaylarsa: keel.mjs decision add --class kullanici --what "<ne>" --scope <yol(lar)> --approved-by "<ad>"`);
        err(`  Onay yoksa karar verilmez; ajan alternatif ya da kapsam daraltmasıyla devam eder.`);
        return 2;
      }
      if (isAgentApprover(approvedBy)) {
        err(`decision: "${approvedBy}" ajan adıdır; kullanıcı sınıfını yalnız kullanıcı onaylar. Ajanın kendi kararı: --class ajan`);
        return 2;
      }
      const kid = recordKarar(root, { cls: 'kullanici', what, why, kapsam: kp });
      const oid = recordOnay(root, { what, kapsam: kp, by: approvedBy, forId: kid });
      log(`decision: ${kid} + onay ${oid} yazıldı (${approvedBy}) — ${DECISIONS}`);
      return 0;
    }
    if (cmd === 'list') {
      const entries = recentEntries(root, Math.max(1, Number(son) || 5));
      if (asJson) { process.stdout.write(JSON.stringify(entries, null, 2) + '\n'); return 0; }
      log(`Karar günlüğü: ${DECISIONS}${entries.length ? '' : ' (kayıt yok)'}`);
      if (entries.length) log(formatEntries(entries));
      return 0;
    }
    if (cmd === 'revert') {
      const id = String(args[1] ?? '');
      if (!id) { err('decision revert: <K-NNN> gerekli'); return 2; }
      const rid = revertKarar(root, id, { why, by: approvedBy || 'kullanıcı' });
      log(`decision: ${rid} geri alındı — ${DECISIONS}`);
      return 0;
    }
    err(`decision: bilinmeyen komut "${cmd}" (add | list | revert)`);
    return 2;
  } catch (e) { err(`decision: ${e.message}`); return 2; }
}
