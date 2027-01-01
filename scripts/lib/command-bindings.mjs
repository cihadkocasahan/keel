// baglar.mjs — komut bağları (ADR 0043): her komutun skill'i, kapısı ve sonraki adımı tek tabloda.
// keel.mjs her komuttan önce ve sonra buraya uğrar; ajanın doğru skill'i kendisinin hatırlaması gerekmez:
//   önce : skill'in kontrol listesi, oturumda bir kez (stderr; --json, --hook ve iç çağrıda susar)
//   sonra: başarılıysa sonraki adım, oturumda bir kez; komutun izi .agentwork/bag.json dosyasına (git dışı)
// Yeni komut eklenince buraya satır yazılır: skill ya da neden skill'siz olduğu (`neden`). Eksik satır ve kopuk
// bağ tests/baglar.test.mjs'te kırmızıdır. KEEL_BAG=0 yalnız yazıyı kapatır, iz kalır.
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { writeAtomic } from './util.mjs';
import { workPath } from './workspace.mjs';
import { canonCommand } from './aliases.mjs';
import { cardFileFor } from './harness.mjs';

// skill: kontrol listesi basılacak skill · kapi: adim.mjs adım kimlikleri · sonra: başarıdan sonraki adım
// sessiz: açılış ve okuma komutu; skill bağlıdır ama listesi basılmaz · neden: skill'siz komutun gerekçesi
const oku = (neden) => ({ neden });
export const BAGLAR = {
  open: { skill: 'session-openup', kapi: ['acilis', 'onceki'], sessiz: true },
  session: { skill: 'session-openup', kapi: ['oturum'], sessiz: true },
  'session end': { skill: 'session-close', kapi: ['kapat'] },
  checkpoint: { skill: 'checkpoint-commit', kapi: ['talimat', 'sira', 'test', 'belge', 'dal', 'kimlik'], sonra: 'iş bittiyse instruction done ve queue done; bitmediyse aynı işe devam' },
  sprint: { skill: 'sprint-plan', kapi: ['sira'] },
  'sprint close': { skill: 'dal-stratejisi', kapi: ['surum'], sonra: 'uzak depoya gönderim kullanıcı izni ister; önce git fetch ve ayrışma (R11)' },
  release: { skill: 'dal-stratejisi', kapi: ['surum'], sonra: 'kararı kullanıcı verir; onayı decision add ile yaz' },
  close: { skill: 'session-close', kapi: ['kapat', 'sohbet', 'iz'] },
  context: { skill: 'session-close', kapi: ['kapat'] },
  load: { skill: 'session-openup', kapi: ['acilis'], sessiz: true },
  archive: { skill: 'dal-stratejisi', kapi: ['surum'], sessiz: true },
  linux: { skill: 'dal-stratejisi', kapi: ['surum'], sessiz: true },
  chat: { skill: 'sohbet-kaydi', kapi: ['sohbet'] },
  identity: { skill: 'session-openup', kapi: ['acilis'], sessiz: true },
  instruction: { skill: 'session-openup', kapi: ['talimat', 'duzeltme'], sessiz: true },
  'instruction add': { skill: 'session-openup', kapi: ['talimat'], sessiz: true, sonra: 'kod işiyse sıraya bağla: queue add, queue start' },
  lesson: { skill: 'session-close', kapi: ['ders'], sessiz: true },
  queue: { skill: 'odak-sira', kapi: ['sira', 'odak'] },
  workstyle: { skill: 'session-openup', kapi: ['secim'], sessiz: true },
  decision: { skill: 'keel-akis', kapi: ['karar', 'kritik'], sessiz: true },
  step: { skill: 'checkpoint-commit', kapi: ['test', 'secim', 'gizli', 'sir', 'kucuk', 'ayrisma', 'hook'], sessiz: true },
  committer: { skill: 'checkpoint-commit', kapi: ['kimlik'], sessiz: true },
  toolbox: { skill: 'arac-disiplini', kapi: ['arac'] },
  capability: { skill: 'proje-tarifi', kapi: ['secim'] },
  agent: { skill: 'proje-tarifi', kapi: ['secim'] },
  board: oku('queue, oturum, akış ve posta özetini okur'),
  version: oku('yalnız sürümü basar'),
  recon: { skill: 'proje-tarifi', kapi: ['secim'], sessiz: true },
  packs: { skill: 'proje-tarifi', kapi: ['secim'], sessiz: true },
  mode: { skill: 'kesif-gorusmesi', kapi: ['secim'] },
  discover: { skill: 'kesif-gorusmesi', kapi: ['secim'] },
  adr: { skill: 'docs-sync', kapi: ['belge'] },
  'doc-check': { skill: 'docs-sync', kapi: ['belge'], sessiz: true },
  verify: { skill: 'audit-triage', sessiz: true },
  'session-retro': { skill: 'audit-triage', sessiz: true },
  conform: { skill: 'uyum-denetimi' },
  upgrade: { skill: 'keel-upgrade', sonra: 'verify --strict, sonra ayrı bir hizalama commit\'i' },
  adopt: { skill: 'keel-upgrade' },
  align: { skill: 'keel-upgrade' },
  sync: { skill: 'keel-upgrade' },
  'new-skill': { skill: 'skill-uretici' },
  'new-skills': { skill: 'skill-uretici' },
  'extend-skill': { skill: 'skill-uretici' },
  'new-team': { skill: 'keel-yonetimi' },
  'new-keel': { skill: 'keel-yonetimi' },
  'new-template': { skill: 'template-designer' },
  init: { skill: 'project-bootstrap', sonra: 'projede oturum aç; tarif eksikse proje-tarifi' },
  install: { skill: 'keel-kurulum', sessiz: true },
  uninstall: { skill: 'keel-kurulum', sessiz: true },
  attach: { skill: 'project-bootstrap', sonra: 'projede oturum aç: keel open --task "<istek>"' },
  detach: oku('harness bağlantısını kaldırır'),
  workspaces: oku('yalnız bağlı harness workspace listesini okur'),
  hook: oku('.git/hooks/ ince köprüsünden step kapılarını çağırır'),
  pack: { skill: 'harness-architect', sonra: 'keel pack verify <klasör> ve keel attach <proje> --pack <id>' },
  deliver: { skill: 'session-close', sonra: 'iş bittiyse instruction done ve queue done' },
  export: oku('makine veya proje state yedeği alır'),
  import: oku('alınan Keel yedeğini geri yükler'),
  setup: { skill: 'keel-kurulum', sessiz: true },
  update: { skill: 'keel-kurulum', sessiz: true },
  manifest: oku('kurulumun iç adımı'),
  lock: oku('kurulumun iç adımı'),
  'workflow-init': oku('kurulumun iç adımı'),
  'project-workflow': oku('ekip aşamalarını .agents/workflows/lifecycle.md anlatır'),
  team: oku('adımları ekibin TEAM.md dosyası anlatır'),
  fill: oku('soruları şema dosyası taşır'),
  ask: oku('soruları şema dosyası taşır'),
  'docs-site': oku('yalnız site derler'),
  'memory-sink': oku('checkpoint kendisi çağırır'),
  index: oku('üretilen dosyayı yeniler'),
  graph: oku('üretilen dosyayı yeniler'),
  encoding: oku('yalnız ölçer; kural R12'),
  status: oku('yalnız okur'),
  help: oku('yalnız okur'),
  'alignment-test': oku('Keel’in kendi testi'),
  'flow-test': oku('Keel’in kendi testi'),
  'flow-converge': oku('Keel’in kendi testi'),
  rebuild: oku('Keel’in kendi testi'),
  'production-converge': oku('Keel’in kendi testi'),
};

export const bagOf = (cmd, sub = '') => BAGLAR[`${cmd} ${sub}`] ?? BAGLAR[cmd] ?? null;

export function checklist(root, skill) {
  const f = path.join(root, 'skills', skill, 'SKILL.md');
  if (!existsSync(f)) return [];
  const block = /<!-- @id:CHECKLIST[^>]*-->([\s\S]*?)<!-- @end -->/.exec(readFileSync(f, 'utf8'))?.[1] ?? '';
  return [...block.matchAll(/^- \[ \] (.+)$/gm)].map((m) => m[1].trim());
}

const MAX_LINES = 6, MAX_CHARS = 160, KEEP = 60;
const clip = (s) => (s.length > MAX_CHARS ? `${s.slice(0, MAX_CHARS - 1)}…` : s);
const file = (root) => workPath(root, null, 'bag.json');
export const readBag = (root) => { try { return JSON.parse(readFileSync(file(root), 'utf8')); } catch { return {}; } };

// Döner: komut bitince çağrılacak fonksiyon (rc). Bağlama hiçbir koşulda komutu bozmaz ve durdurmaz.
export function bind(root, cmd, o = {}, { env = process.env, err = console.error, now = () => new Date().toISOString() } = {}) {
  cmd = canonCommand(cmd);
  const none = () => {};
  const inner = env.KEEL_BAG_IC === '1'; // başka bir keel komutunun ya da git hook'unun çağırdığı komut
  env.KEEL_BAG_IC = '1';
  try {
    const sub = String(o._?.[0] ?? '');
    const bag = bagOf(cmd, sub);
    if (inner || !bag || !existsSync(cardFileFor(root, env))) return none;
    const quiet = o.json || o.hook || env.KEEL_BAG === '0' || sub === 'hook';
    const id = String(env.CLAUDE_CODE_SESSION_ID ?? '').trim() || 'yerel';
    let st = readBag(root);
    // Oturum değişince ya da araç oturumu yeniden başlatınca (bağlam sıkıştırma dahil) liste yeniden gösterilir.
    if (st.oturum !== id || (cmd === 'open' && o.hook)) st = { iz: st.iz };
    st = { oturum: id, gosterilen: st.gosterilen ?? [], iz: Array.isArray(st.iz) ? st.iz : [] };
    const once = (key) => { if (quiet || st.gosterilen.includes(key)) return false; st.gosterilen.push(key); return true; };
    if (bag.skill && !bag.sessiz) {
      const items = checklist(root, bag.skill);
      if (items.length && once(bag.skill)) {
        err(`[bağ] ${cmd}${bag === BAGLAR[`${cmd} ${sub}`] ? ` ${sub}` : ''} → skills/${bag.skill}/SKILL.md; bitirmeden bak:`);
        for (const x of items.slice(0, MAX_LINES)) err(`  - ${clip(x)}`);
      }
    }
    return (rc) => {
      try {
        if (rc === 0 && bag.sonra && once(`${cmd} ${sub}:sonra`)) err(`[bağ] sonraki: ${bag.sonra}`);
        // Aynı komut üst üste kırılıyorsa yeniden denemek yerine nedenini arat (kapat eksikte durarak ilerler, sayılmaz).
        const komut = `${cmd} ${sub}`.trim();
        const fails = rc && cmd !== 'close' ? st.iz.slice(-2).filter((x) => x.komut === komut && x.rc).length : 0;
        if (fails === 2 && !quiet) err(`[bağ] ${komut} art arda 3. kez başarısız: yeniden deneme, nedenini bul (skills/sistematik-hata-ayiklama/SKILL.md); çözünce lesson add`);
        if (cmd !== 'help' && sub !== 'hook') st.iz = [...st.iz, { at: now(), komut, rc }].slice(-KEEP);
        mkdirSync(path.dirname(file(root)), { recursive: true });
        writeAtomic(file(root), JSON.stringify(st, null, 1) + '\n');
      } catch { /* salt okunur klasör: komutun sonucu değişmez */ }
    };
  } catch { return none; }
}
