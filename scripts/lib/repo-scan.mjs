// kesif.mjs — Q-011 (ADR 0033 SPR-003): repo taraması.
// Kurulumdan sonraki ilk oturumda ve her keel sürümü değişiminde (upgrade) çalışır:
// stack, modüller, takım/alt-ajan/pack eksiklerini KANITLA bulur, .agents/capabilities.json'a
// 'onerildi' kaydı düşer ve her biri için gerekçeli iş sırası önerisi yazar (metin başı `[kesif]`).
// Üretim ajan işidir: new-team, packs --add, agent new. Tarama yalnız önerir, dosya üretmez.
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { readText } from './util.mjs';
import { cardFor, ENGINE_ROOT } from './harness.mjs';
import { addCapability, loadCapabilities, markScanned, pendingSuggestions, saveCapabilities } from './capabilities.mjs';
import { detectPacks, readCardPacks, readSkippedPacks } from './packs.mjs';
import { loadQueue, addItem, saveQueue } from './queue.mjs';

const read = (p) => { try { return readText(p); } catch { return ''; } };
const json = (p) => { try { return JSON.parse(read(p)); } catch { return null; } };

// Taramanın baktığı sinyaller — her biri somut dosya/ayar kanıtı ister, tahminle öneri üretmez.
export function scanProject(root, { env = process.env } = {}) {
  const card = cardFor(root) || {};
  const wf = json(path.join(root, '.agents/project-workflow.json')) || {};
  const stack = String(wf.stack || card.stack || '').trim();
  const out = [];

  // 1) Ekip: workflow ekip tanımıyor ama bağımsız inceleme (Review/Release) istiyorsa.
  const indep = (wf.gates || []).filter((g) => g && g.independent).flatMap((g) => g.stages || []);
  const wantsReview = indep.length > 0 || (wf.roles || []).includes('review');
  if (!wf.team && wantsReview) {
    out.push({
      kind: 'team', name: path.basename(root),
      why: 'workflow ekip tanımıyor ama Review/Release bağımsız inceleme istiyor',
      evidence: `.agents/project-workflow.json: team yok, bağımsız aşama: ${indep.join('/') || (wf.roles || []).join('/')}`,
      cmd: `node <bin>/keel.mjs new-team "${path.basename(root)}"`,
    });
  }

  // 2) Runtime alt ajanı: Claude Code fiilen kullanımda ama .claude/agents/ boşsa.
  // Kanıt: CLAUDECODE env işareti ya da mevcut .claude/agents dizini. `.claude/skills` köprüsü
  // her lite projede kurulur — tek başına alt ajan kullanımına kanıt sayılmaz.
  const agentsDir = path.join(root, '.claude/agents');
  const hasAgentDefs = existsSync(agentsDir) && readdirSync(agentsDir).some((f) => f.endsWith('.md'));
  const claudeCapable = env.CLAUDECODE === '1' || existsSync(agentsDir);
  const cap = loadCapabilities(root);
  const hasAgentCap = cap.entries.some((e) => e.kind === 'agent' && e.status !== 'kaldirildi');
  if (claudeCapable && !hasAgentDefs && !hasAgentCap) {
    // Rol sözleşmesi önerisi (Q-087): proje .agents/roles, yoksa motorunkiler; genel
    // uygulayıcı için 'builder' varsayılan, aşamaya göre orchestration.md tablosu seçer.
    const roleNames = (dir) => { try { return readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)); } catch { return []; } };
    const roles = [...new Set([...roleNames(path.join(root, '.agents', 'roles')), ...roleNames(path.join(ENGINE_ROOT, '.agents', 'roles'))])];
    const role = roles.includes('builder') ? 'builder' : roles[0] ?? '';
    out.push({
      kind: 'agent', name: 'genel-uygulayici',
      why: `mod kararı subagent önerdiğinde runtime tanımı yok; .claude/agents boş${role ? `; rol sözleşmesi .agents/roles/${role}.md` : ''}`,
      evidence: 'CLAUDECODE env ya da .claude/agents dizini var + *.md tanım yok + capabilities agent kaydı yok',
      cmd: `node <bin>/keel.mjs agent new "<ad>" --desc "<ne yapar>"${role ? ` --role ${role}` : ''}`,
    });
  }

  // 3) Stack paketi: dosyalardan algılanan paket künyede eksikse (kullanıcı skip dediyse sayma).
  const detected = detectPacks(root, { stack });
  const selected = readCardPacks(root);
  const skipped = new Set(readSkippedPacks(root));
  const missing = detected.filter((p) => p !== 'base' && !skipped.has(p) && selected && !selected.includes(p));
  if (missing.length) {
    out.push({
      kind: 'arac', name: `packs:${missing.join(',')}`,
      why: `repoda ${missing.join('/')} izi var ama skillPacks'te yok`,
      evidence: `detectPacks → ${detected.join(', ')}; agent.config.json skillPacks → ${(selected || []).join(', ') || 'yok'}`,
      cmd: `node <bin>/keel.mjs packs --add ${missing.join(',')}`,
    });
  }

  // Çözüm sinyalleri: bekleyen öneri bu taramada artık geçerli değilse 'onerildi'den düşürülür.
  const signals = { teamSet: Boolean(wf.team), hasAgentDefs, missingPacks: missing };
  return { stack, suggestions: out, signals };
}

// Bekleyen kaydı güncel sinyallere göre kapatır: kanıt ortadan kalktıysa 'kullanildi' (işe yaradı),
// üretilmiş karşılığı varsa 'uretimde'.
function resolvePending(root, signals, keelVersion) {
  const cap = loadCapabilities(root);
  let changed = false;
  for (const e of cap.entries) {
    if (e.status !== 'onerildi') continue;
    let done = false;
    if (e.kind === 'team' && signals.teamSet) done = 'kullanildi';
    else if (e.kind === 'agent' && signals.hasAgentDefs) done = 'kullanildi';
    else if (e.kind === 'arac' && e.name.startsWith('packs:')) {
      const need = e.name.slice(6).split(',');
      if (!need.some((p) => signals.missingPacks.includes(p))) done = 'kullanildi';
    }
    if (done) { e.status = done; e.lastUsed = new Date().toISOString().slice(0, 10); changed = true; }
  }
  if (changed) { if (keelVersion) cap.keelVersion = keelVersion; saveCapabilities(root, cap); }
}

// Tek satır işaret: aynı öneri iki kez kuyruğa düşmez (metin deterministik + addItem dup kontrolü).
const queueText = (s) => `[kesif] ${s.kind}: ${s.name} — ${s.why} (kanıt: ${s.evidence})`;

// Taramayı çalıştırır: capabilities.json'u günceller, yeni önerileri kuyruğa 'kaynak: keşif' notuyla ekler.
// Dönen: { scanned, added: [...], pending: [...] }. write=false ise yalnız raporlar.
export function runKesif(root, { write = true, keelVersion = '', env = process.env, log = () => {} } = {}) {
  const { suggestions, signals } = scanProject(root, { env });
  const fresh = [];
  for (const s of suggestions) {
    const r = addCapability(root, { kind: s.kind, name: s.name, why: s.why, evidence: s.evidence, source: 'kesif' }, { keelVersion });
    if (!r.duplicate) fresh.push({ ...s, id: r.entry.id });
  }
  if (write && fresh.length) {
    const q = loadQueue(root);
    for (const s of fresh) {
      // refs yok: Q-011/ADR-0033 keel iç kimlikleridir; üründe karşılığı olmayan bağ R35'i kırar.
      const r = addItem(q, queueText(s), { prio: 'P2', note: 'kaynak: keşif' });
      if (r.item) log(`  kesif → ${r.item.id} ${queueText(s).slice(0, 90)}`);
    }
    saveQueue(root, q);
  }
  if (write) {
    resolvePending(root, signals, keelVersion);
    markScanned(root, { keelVersion });
  }
  return { scanned: true, added: fresh.map((s) => s.kind + ':' + s.name), pending: pendingSuggestions(root) };
}

// open/upgrade çağıranı: keel sürümü değiştiyse ya da hiç taranmadıysa tarar.
export function kesifIfStale(root, { keelVersion = '', env = process.env, log = () => {} } = {}) {
  const cap = loadCapabilities(root);
  if (cap.scannedAt && cap.keelVersion === keelVersion) return { skipped: true, pending: pendingSuggestions(root) };
  return runKesif(root, { keelVersion, env, log });
}

// CLI: node scripts/keel.mjs recon [scan|list] [--root] [--write|--dry-run] [--json]
export function runKesifCli({ root, args = [], write = true, asJson = false, env = process.env, log = console.log, err = console.error } = {}) {
  const [cmd = 'scan'] = args.map(String);
  if (cmd === 'list') {
    const cap = loadCapabilities(root);
    if (asJson) { log(JSON.stringify(cap, null, 2)); return 0; }
    log(`Yetenek kaydı (${'.agents/capabilities.json'}) — tarama: ${cap.scannedAt || 'hiç'} · keel ${cap.keelVersion || '?'}`);
    for (const e of cap.entries) log(`  [${e.status}] ${e.kind}:${e.name} — ${e.why}${e.lastUsed ? ` · son: ${e.lastUsed}` : ''}`);
    if (!cap.entries.length) log('  kayıt yok');
    return 0;
  }
  const card = cardFor(root) || {};
  const keelVersion = String(card.keelVersion || '');
  const r = cmd === 'scan' ? runKesif(root, { write, keelVersion, env, log }) : (err(`recon: bilinmeyen komut '${cmd}' (scan|list)`), null);
  if (!r) return 2;
  if (asJson) { log(JSON.stringify(r, null, 2)); return 0; }
  log(`recon: tarandı — ${r.added.length ? `${r.added.length} yeni öneri` : 'yeni öneri yok'} · bekleyen ${r.pending.length}`);
  return 0;
}
