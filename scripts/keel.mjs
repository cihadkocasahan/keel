#!/usr/bin/env node
// keel.mjs — Keel’in tek giriş noktası. Tek bağımlılık: Node (>=18), npm paketi yok.
//
//   node scripts/keel.mjs verify [--root <klasör>] [--strict] [--compact]
//   node scripts/keel.mjs open [--root <klasör>] [--task "<görev>"] [--json] [--hook]
//   node scripts/keel.mjs manifest [--profile lite|full] [--out <dosya>]
//   node scripts/keel.mjs lock --project <klasör> [--profile lite|full]
//   node scripts/keel.mjs status [--root <proje>] [--json]
//   node scripts/keel.mjs index [--root <klasör>] [--check] [--json]
//   node scripts/keel.mjs init "<Ad>" [--path <klasör> | --destination <üst>] [--stack ...] [--packs auto|a,b] [--git] [--align] [--replace]
//   node scripts/keel.mjs packs [--root <proje>] [--add a,b] [--remove a] [--set auto|a,b] [--json]
//   node scripts/keel.mjs workflow-init --root <proje> [--stack generic]
//   node scripts/keel.mjs session <start|heartbeat|resume|end|release|list|show|redact|merge|remote|send|inbox|reply|ask|open> [--path <proje>] ...
//   node scripts/keel.mjs checkpoint --message "<özet>" (--files a,b | --files-from <dosya> | --all) [--project <klasör>]
//   node scripts/keel.mjs context <open|close> [--root <proje>] [--compact] [--handoff-id <kimlik>] [--skip-verify]
//   node scripts/keel.mjs doc-check [--root <proje>] [--strict]
//   node scripts/keel.mjs adr <next|new|index|list> [--title "<başlık>"] [--slug <konu>] [--answers <json>] [--check]
//   node scripts/keel.mjs docs-site <init|build|serve> [--root <proje>] [--strict] [--port 8899]
//   node scripts/keel.mjs session-retro [--root <proje>] [--last 50] [--stale-hours 4] [--run-checks] [--write-report] [--json]
//   node scripts/keel.mjs project-workflow <inspect|verify> [--path <proje>] [--stack ...] [--stage --revision --evidence --candidate --area]
//   node scripts/keel.mjs upgrade <proje> [--dry-run] [--json]
//   node scripts/keel.mjs adopt <proje> [--dry-run] [--json]
//   node scripts/keel.mjs align <proje> [--apply] [--name] [--stack] [--git] [--normalize-branches]
//   node scripts/keel.mjs sync [--external <proje>] [--only <ad>] [--dry-run] [--no-verify] [--skip-root-check]
//   node scripts/keel.mjs alignment-test [--project <rel>] [--audit-only] [--keep]
//   node scripts/keel.mjs flow-test [--keep] · flow-converge [--runs 3] [--require-green 2]
//   node scripts/keel.mjs rebuild <projects/proje> [--target projects/_x] [--force] [--dry-run]
//   node scripts/keel.mjs production-converge [--project projects/proje] [--runs 2] [--scratch <rel>] [--keep]
//   node scripts/keel.mjs new-skill|new-skills|new-team|extend-skill|new-template|new-keel ... (make.mjs)
//   node scripts/keel.mjs team <ekip> [--pass N [--run]] [--fail N --note ".."]
//   node scripts/keel.mjs memory-sink --message "<özet>" [--project <ad>] [--sha <kısa>] [--next "<sıradaki>"]
//   node scripts/keel.mjs queue [list|add|start|done|prio|move|drop|link|import] ... (queue.mjs, ADR 0023)
//   node scripts/keel.mjs encoding [--baseline] [--fix-bom] [--files a,b] [--json]   (encoding.mjs, ADR 0030)
//   node scripts/keel.mjs graph [check] [--format json|toon] [--focus <kimlik>] [--depth <n>]   (graph.mjs, ADR 0029)
//   node scripts/keel.mjs release [--tag <v>] [--evidence ".."] [--json]        (eski: surum)
//   node scripts/keel.mjs decision ... (eski: karar) · instruction ... (eski: talimat) · chat ... (eski: sohbet)
//   node scripts/keel.mjs capability ... (eski: yetenek) · close ... (eski: kapat) · step ... (eski: adim)
//   node scripts/keel.mjs identity ... (eski: kimlik) · lesson ... (eski: ders) · load ... (eski: yuk)
//   node scripts/keel.mjs archive ... (eski: arsiv) · recon ... (eski: kesif)
//   node scripts/keel.mjs committer [--root <klasör>] [--name <ad> --email <eposta>] [--apply] [--check] [--approve ["Ad <eposta>"] --by <kullanıcı>] [--clear] [--json]
//   node scripts/keel.mjs toolbox [list|new|add|remove|run|scan] ... (toolbox.mjs, ADR 0023)
//   node scripts/keel.mjs help
//
// Bağımsız araçlar (keel.mjs komutu değil, doğrudan çalışır; projelere scripts/ ile taşınır):
//   node scripts/shotocr.mjs <url|görsel> [--out png] [--width N] [--height N]  — ekran görüntüsü/görseli OCR ile metne çevirir (Windows.Media.Ocr; görsel okuyamayan modeller için)
//
// Üretilen projede aynı dosya .agents/bin/keel.mjs olarak durur (ADR 0016); komutlar aynıdır.
//
// PowerShell betikleri (scripts/*.ps1) geçiş süresince çalışmaya devam eder; taşınan
// komutlar burada aynı çıktı ve çıkış koduyla sunulur (0 geçti, 1 FAIL, 2 fark var).
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runVerifyCli } from './lib/verify.mjs';
import { runOpenCli } from './lib/open.mjs';
import { bind } from './lib/command-bindings.mjs';
import { canonCommand, canonSub, flagConflicts, legacyArgs, normalizeOpts, takesPayload } from './lib/aliases.mjs';
import { findKeel, isKeelRoot, rootFromBin } from './lib/util.mjs';
import { isManagedMode, resolveWorkspace } from './lib/harness.mjs';

// Keel kökünde çalışan komutlar (manifest, lock) projeye kopyalanmayan modülleri kullanır;
// bu yüzden yalnız çağrıldıklarında yüklenir.
const lazy = (mod, fn) => async (o) => (await import(mod))[fn](o);

// assets/logo.svg'nin ASCII karşılığı: omurga hattı + yelkenli.
const LOGO = [
  ' #    # ####### ####### #       ',
  ' #   #  #       #       #       ',
  ' #  #   #       #       #       ',
  ' ###    #####   #####   #       ',
  ' #  #   #       #       #       ',
  ' #   #  #       #       #       ',
  ' #    # ####### ####### ####### ',
  '                                ',
].join('\n');

// Kök: keel deposunda <kök>/scripts, üretilen projede <kök>/.agents/bin (ADR 0016).
const here = path.dirname(fileURLToPath(import.meta.url));
const defaultRoot = rootFromBin(here);
// Projede `upgrade`/`adopt` Keel’de çalışır: proje Keel’i künyeden (sourceKeel), KEEL_HOME'dan ya da
// ~/.keel'den bulur ve aynı komutu orada bu proje için çağırır. Ajan tek komutla yükseltir.
function viaKeel(cmd, o) {
  const keel = findKeel(defaultRoot);
  if (!keel) {
    console.error(`${cmd}: keel bulunamadı — agent.config.json → sourceKeel, KEEL_HOME, makine kurulumu (node <keel>/scripts/keel.mjs install) ya da ~/.keel bir Keel keel klasörünü göstermeli.`);
    return 2;
  }
  const target = o._[0] ? path.resolve(String(o._[0])) : defaultRoot;
  const args = [path.join(keel, 'scripts/keel.mjs'), cmd, target];
  if (o['dry-run']) args.push('--dry-run');
  if (o.json) args.push('--json');
  return spawnSync(process.execPath, args, { stdio: 'inherit' }).status ?? 2;
}
const inKeel = isKeelRoot(defaultRoot);
// Üreticiler (new-skill, new-team ...) kökü hedef alır: Keel’de keel skill'i, projede proje skill'i.
const makeCli = async (cmd, o) => (await import('./lib/make.mjs')).runMakeCli(cmd, o, o.root && o.root !== true ? path.resolve(String(o.root)) : defaultRoot);
// Brif ve paket isteyen üreticiler (designer/) yalnız Keel’de; projede new-skill, new-team, extend-skill, team çalışır.
const keelOnly = (cmd, o) => (inKeel || (o.root && o.root !== true) ? makeCli(cmd, o) : (console.error(`${cmd}: yalnız keel kökünde çalışır (designer/ brifleri ister). Projede: new-skill, new-team, extend-skill, team.`), 2));

const self = path.relative(defaultRoot, path.join(here, 'keel.mjs')).split(path.sep).join('/');

function stopOnClash(name, opts) {
  const clash = flagConflicts(opts);
  if (clash.length) { console.error(`${name}: aynı bayrak iki adla ve farklı değerle verildi: ${clash.join(', ')} — birini yaz; hiçbir şey yapılmadı.`); process.exit(2); }
}

// PowerShell alışkanlığı da kabul edilir: -Root x / --root x, -Strict / --strict.
// Değer almayan seçenekler arkasından gelen yolu yutmaz: `upgrade --allow-dirty <proje>` hedefi kaybedip
// bulunulan projeye yazıyordu.
const SWITCHES = new Set(['dry-run', 'dryrun', 'allow-dirty', 'allowdirty', 'fix-links', 'fixlinks', 'json', 'all', 'migrate', 'no-hooks', 'nohooks', 'strict-hooks', 'no-strict-hooks', 'no-backup', 'nobackup', 'purge-state', 'keep-hooks']);
function parseArgs(argv, cmd = '') {
  const opts = { _: [], __raw: argv };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    // `--` sonrası çalıştırılacak komuttur (step run, linux, toolbox run); oradaki --root bu komutun seçeneği değildir.
    if (a === '--' && takesPayload(cmd, opts._[0])) { opts._.push(...argv.slice(i)); break; }
    const m = a.match(/^--?([A-Za-z][\w-]*)(?:=([\s\S]*))?$/);
    if (!m) { opts._.push(a); continue; }
    const key = m[1].toLowerCase();
    if (m[2] !== undefined) opts[key] = m[2];
    else if (!SWITCHES.has(key) && argv[i + 1] !== undefined && !argv[i + 1].startsWith('-')) opts[key] = argv[++i];
    else opts[key] = true;
  }
  return opts;
}

// Makine durumunu (kullanıcı ortamı, global skill, yapılandırma) yazan komutlar bilinmeyen bayrağı ve konumsal
// argümanı reddeder: yazım hatası ya da var olmayan bir "--status" sessizce gerçek kurulum yapmasın.
function onlyFlags(cmd, o, allowed) {
  const bad = Object.keys(o).filter((k) => k !== '_' && k !== '__raw' && !allowed.includes(k)).map((k) => `--${k}`);
  if (o._.length) bad.push(...o._.map(String));
  if (!bad.length) return null;
  console.error(`${cmd}: bilinmeyen argüman: ${bad.join(' ')} — hiçbir şey yazılmadı. Geçerli: ${allowed.map((k) => `--${k}`).join(' ')}  (önizleme: --dry-run)`);
  return 2;
}
const INSTALL_FLAGS = ['claude', 'codex', 'kiro', 'antigravity', 'agents', 'tools', 'all', 'keel-dir', 'no-env', 'no-shim', 'dry-run', 'json', 'list'];

const helpText = () => (`kullanım: node ${self} <komut> [seçenekler]

komutlar:
  open     oturum açılış raporu: Stack / Skill / Ekip / Mod / Eksik + denetim + keel hizası  (--root --task "<görev>" --json --hook: araç hook'u, çıkış 0)
  verify   audit.rules kurallarını uygular  (--root <klasör> --strict --compact)
  init     [keel] yeni proje kurar: lite (varsayılan, etkileşimsiz) veya --profile full
           ("<Ad>" --profile lite|full --path <klasör> --stack auto --packs auto|a,b --git --docs --force --branch-strategy develop-master|trunk|gitflow --no-sdlc)
           --align: mevcut projeyi kayıpsız hizalar (proje malı korunur, .agents/keel-alignment.json)
           full: project şemasını sorar (--non-interactive varsayılanlar, --answers <json>)
  workflow-init [keel] projeye ekip ve kapı profilini yazar, varsa korur  (--root <proje> --stack generic)
  session  oturum kaydı, kapsam kilidi, devir; paralelde worktree + dal; posta kutusu  (start|heartbeat|resume|end|release|list|show|redact|merge|remote
           | send --to <kimlik|ajan|*> <metin> | inbox --id <kimlik> [--all] [--ack <m-id>] | reply --to-msg <m-id> <cevap> | ask --to <kime> --wait <sn> <soru> --path <proje>
           | open: açılış raporu (open komutunun aynısı; --path/--root/--task/--json/--hook) — 'keel session open'
           --agent --scope a,b (heartbeat: kapsama ekler; --stage --summary --next ara not yazar) --scope-from <dosya> --from-handoff --to-agent --stage --summary --next --verification "<komut ve sonuç>" --allow-unverified "<neden>" --force --isolate --no-isolate --merge --skip-gates --allow-open "<neden>")
           release --id <kimlik> --reason "<neden>" [--to <kimlik>] · list --stale-hours <n> · mesajda --kind --ref --paths --ttl --body
           ayrı klonlar: remote on [--remote origin]|off|status (uzak dal modu); merge --id <kimlik>|--all (teslim edilen dalları birleştirir)
  checkpoint kapıları koşar ve seçilen dosyaları commit eder  (--message (-m) --files a,b|--files-from|--all
           --instruction T-…: talimat bağı; --trivial "<neden>": küçük düzeltme (en çok 100 kod satırı, feat olmaz)
           --skip-gates --no-handoff --project --session-id --dry-run --milestone --evidence|--acknowledge-critical
           --no-docs "<neden>": doküman kapısını, --no-tests "<neden>": test kanıtını gerekçeyle geçer; --work Q-NNN|SPR-NNN: iş birimi, verilmezse aktif iş ve açık sprint)
  sprint   sprint aç/kapat: kapanışta kapılar, milestone checkpoint, dal stratejisine göre merge + tag  (open <NNN> | close <NNN>
           --dry-run --no-release --tag <vX.Y.Z> --evidence "CI: …; yükseltme: …" --message | status --root)
  release  yayımlanmamış iş, önerilen numara ve eksik şartlar; kararı kullanıcı verir (ADR 0041)  (--tag --evidence --json; eski: surum --evidence)
  context  oturum açılış/kapanış kontrolü; çıkış sorun sayısı  (open|close --root --compact --handoff-id --skip-verify)
  doc-check  dokümandaki yolları (docs/** dahil), kod-doküman sapmasını, CHANGELOG ve ADR listesini denetler  (--root --strict)
  adr      mimari karar kaydı: numarayı verir, şablondan yazar, docs/adr/README.md listesini yeniler  (next | new --title "<başlık>" --slug --answers --status | index --check | list)
  docs-site  MkDocs iskeleti, derleme, önizleme  (init|build|serve --root --strict --port)
  session-retro oturum izlerinden tekrarlayan tuzak ve öneri  (--root --last --stale-hours --run-checks --write-report --json)
  project-workflow ekip profili (inspect) ve teslim kanıtı denetimi (verify --stage --revision --evidence --candidate --area)
  fill     şema cevaplarını şablon anchor'larına basar  (<şema> --answers <dosya> --out <yol> --only a.md,b.md --root)
  ask      şemanın sorularını sorar, .answers/<id>.json yazar  (<şema> --answers --non-interactive --force --root)
  memory-sink tur notunu yerel belleğe (.agentwork/memory), varsa mem0'a yazar  (--message --project --sha --next --state)
  index    INDEX.md üretir; --check güncel mi (0 güncel, 1 bayat)  (--root <klasör> --check --out <yol> --json)
  upgrade  projeyi Keel’in sürümüne yükseltir; kilitsizse adopt; elle değişen dosyaya .keel-new + manual  (<proje> | --all: bağlı bütün projeler; --dry-run --json --allow-dirty; --fix-links: attached projede CONTEXT.md'ye giden kırık bağlantıyı düz metne çevirir)
           bağlı (thin/attached) projede kip ve paket korunur; kirli ağaçlı thin proje atlanır
           projede: <proje> verilmez, keel künyeden (sourceKeel), KEEL_HOME'den, makine kurulumundan ya da ~/.keel'den bulunur
  align    [keel] eski projeye boşluk raporu; --apply ile kayıpsız hizalar (init --align)  (<proje> --dry-run | --apply --name --stack --git --normalize-branches)
  sync     [keel] Keel’i kopyalara taşır: künyeli proje upgrade/adopt, keel kopyası klasör kopyası  (--external <proje> --only <ad> --dry-run (--check aynısı) --no-verify)
  alignment-test  [keel] MCP ile yeni proje doğurur, 28 maddelik hizalama denetimi  (--project <rel> --audit-only --keep)
  flow-test       [keel] geçici keel kopyasında doğuş + şablon/skill/ekip üretimi ve kapılar  (--keep)
  flow-converge   [keel] flow-test'i tekrar koşar; ardışık yeşil ister  (--runs 3 --require-green 2)
  rebuild         [keel] projeyi recipe/ tarifinden yeniden üretir; kapılar + hizalama  (<projects/proje> --target projects/_x --force --dry-run)
  production-converge  [keel] rebuild'i geçici klasörde tekrarlar, çıktı aynı mı  (--project --runs 2 --scratch --keep)
  adopt    kilitsiz eski projeyi içeri alır (geriye dönük kilit, AGENTS.md bloğu), sonra yükseltir  (<proje> --dry-run --json --allow-dirty)
  new-skill   şablon + sorularla skill üretir (skills/<slug>/SKILL.md)  ("<Ad>" --team <ekip> --answers --non-interactive --force)
  new-skills  paket brifinden birden çok skill  (<paket> --destination --non-interactive --force)
  new-team    ekip üretir (teams/<slug>/TEAM.md + members/)  ("<Ad>" --members a,b --answers --non-interactive --force)
  extend-skill var olan skillden projeye özel türev  (<temel> "<Ad>" --project <proje> --context --delta --non-interactive --force)
  new-template briften şablon + şema  (<brif> --force)
  new-keel     bu Keel’den fabrika kopyası (keels/<slug>/)  ("<Ad>" --destination --answers --non-interactive --force)
  team        ekip kapıları sırayla; kütük docs/team/<ekip>.json  (<ekip> --pass N --run --fail N --note)
  install  [keel] makine kurulumu: keel klasörünü kaydeder (KEEL_HOME + yapılandırma), araçlara global skill, keel komutu  (--claude --codex --kiro --antigravity --all --keel-dir --no-env --no-shim --dry-run --list --json)
  uninstall  makine kurulumunu geri alır (skill'ler, KEEL_HOME, keel komutu, yapılandırma); keel klasörüne dokunmaz  (--dry-run --json)
  packs    stack skill paketleri: seçili, algılanan, eksik; künyeyi değiştirir, dosyaları upgrade yazar  (--root <proje> --add a,b --remove a --set auto|a,b --json)
  mode     proje modu (arketip): türüne göre paket, rol, kapı, doküman, sürüm çıktısı ve keşif soruları  (--root <proje> --set <id>|auto --json)
  workstyle  kalıcı çalışma tarzı: auto (ajan karar verir, varsayılan), tek-ajan ya da orkestratör protokolü (ADR 0056)  (--root <proje> --set <değer>|auto --json; eski: calisma)
  discover keşif görüşmesi: modun karar noktaları seçenek ve öneriyle; cevaplar docs/decisions.md karar günlüğüne  (--root <proje> --answers <json> --json)
  decision çalışma zamanı karar/onay günlüğü (Q-008): ajan sınıfı anında yazılır, kullanıcı sınıfı onaysız durur  (add --class ajan|kullanici --what "<metin>" --why --scope a,b --approved-by <ad> | list [--last N] | revert K-NNN; eski: karar, geri-al)
           paketler: base rust ts js react web webtest saas py go flutter kotlin swift sql shell powershell docker
  queue    iş sırası (odak kilidi): tek aktif iş, öncelikli sıra, değerlendirilecekler; .agents/queue.md  (list | add "<iş>" --p P0|P1|P2 --later --note
           | start [<n>|Q-NNN] --force | done [<n>|Q-NNN] --note | prio <n|Q-NNN> <P0|P1|P2|?> | move <n> <m> | drop <n> --note | link <n|aktif> <kimlik...> --clear | import; add --refs | add --file <yol>
           paralel: claim|assign <Q-NNN> --session <kimlik> --agent <ad> --scope <yollar> | release <Q-NNN> | done --session <kimlik>; hepsinde --json --dry-run)
  encoding kodlama bütünlüğü (ADR 0030): UTF-8 olmayan, U+FFFD, çift kodlanmış metin, BOM'suz .ps1; eski borç temel çizgide
           (--baseline | --fix-bom | --files a,b --json)
  graph    bağ haritası (ADR 0029): iş sırası, sprint, ADR, spec, plan, hikâye bağları → .agents/graph.json + kopuk bağ denetimi
           (check | --format json|toon --focus <kimlik> --depth <n>)
  committer commit kimliği bekçisi (ADR 0034): ajan adıyla commit atılmaz; kimlik makine geneline bir kez kaydedilir
           (--root <klasör> --name <ad> --email <eposta> | --add-member | --remove-member | --list-members | --approve --by <kullanıcı> | --apply depoya yazar | --check hook/kapı: 0 temiz, 1 ajan/eksik | --clear | --json;
           acil geçiş: KEEL_ALLOW_AGENT_COMMITTER=1)
  instruction talimat defteri (niyet kaydı): işe başlamadan söylenen/anlaşılan/plan/bitti ölçütü, sonunda sonuç+kanıt; .agents/instructions.md
           (list --open | add --said --understood --plan --done-when [--session] | correct <T-…> --understood | reopen <T-…> --note | done <T-…> --result --evidence | drop <T-…> --note | check: 0 temiz, 2 bulgu; eski: duzelt, ac)
  close    "oturumu kapat" zinciri (ADR 0038): denetim → talimat → iş commit'i → birleştir → sohbet → durum → durum commit'i → gönder
           (--id <oturum> --summary --next --handoff "<neden>" --no-chat "<neden>" --push <remote> --no-push "<neden>" --dry-run); durursa aynı komut kaldığı yerden sürer (eski: kapat --summary --next --handoff --no-chat --no-push)
  step     adım ve seçim denetimi (ADR 0037): hangi adım kapıyla zorlanıyor, hangi seçim onaysız ya da uygulanmamış
           (list | check: 0 temiz, 2 eksik | approve <seçim|hepsi> --by user|agent | takeover --note | apply | run -- <test komutu> | secrets [history] | commit-msg | pre-commit | pre-push; eski: onayla, devral, uygula, kos, gizli, commit-oncesi, push-oncesi)
  capability yetenek kurulumu (ADR 0040): skill, plugin, mcp, ekip, hook, izin, model, eval… (20 alan) kararı, kaynak sırası, yeni kanıtta yeniden açma; .agents/capabilities.json
           tool [<ihtiyaç> --value <ad|keel|yok> --why --by user]: isteğe bağlı hazır araçlar (ADR 0051)
           try skill [--answer <json>] · try mcp [<ad>]: deneme · scan <klasör>: dışarıdan gelen skill'de şüpheli içerik (ADR 0049)
           (list | decide <alan[,alan]> --value "<ad | yok>" --why --by agent|user | add <alan> <ad> --source proje|keel|makine|uretim|resmi|topluluk --why --by [--url --version --license]
           | field <yeni başlık> --what --why | ecosystem --sources <url,…> --why: keel sürümü öncesi tarama kaydı | gap: Keel'in bilinen boşlukları | check; eski: karar, ekle, alan, ekosistem, arac, dene, tara, bosluk)
  archive  kapanmış talimat ve işleri sürüm klasörüne taşır; sprint close kendisi çağırır (ADR 0050)  (<sürüm> --dry-run --root; eski: arsiv)
  load     oturum başında okunan metnin boyu ve sınırı (ADR 0048)  (--root --json; aşıldıysa 2; eski: yuk)
  linux    testleri yerel Linux konteynerinde koşar (ADR 0046): linux [--image <ad>] -- "<test>"; Docker isteğe bağlı, imaj indirmez
  lesson   hatadan çıkan ders ve çözümü (ADR 0045): add --what --reason --level --solution --evidence --trace | none --trace --why | approve <D-…> --by user | apply <ürün> --note | --keel: herkesi ilgilendirir | list | check; --json (eski: yok, onayla, al)
  identity burası keel mi ürün mü, kökeni, o anki durum ve zaman çizgisi (ADR 0044; --json; eski: kimlik)
  chat     sohbet kaydı (ADR 0036): özet docs/chats/ (git), tam döküm .agentwork/chats/ (yerel); künyede sohbet.dokum: "git" dökümü de git'e alır
           (save --name <kisa-ad> --source <kayit.jsonl> --tz | list | check: 0 temiz, 2 bulgu | new | processed [--reason "<neden>"] | hook [--bg]: araç hook'u çağırır; eski: kaydet, yeni, islendi)
  recon    repo taraması (Q-011): eksik ekip/alt-ajan/pack önerilerini kanıtla kuyruğa ve capabilities.json'a yazar  (scan | list [--dry-run] [--json]; eski: kesif)
  agent    runtime alt ajan tanımı üretir ve yetenek kaydına girer; --role .agents/roles/<rol>.md sözleşmesini enjekte eder
           (new "<ad>" --desc --scope --verify --role <rol> --runtime claude-code|devin|kiro|antigravity)
  board    birleşik iş görünümü: aktif/sıradaki kuyruk işi, oturumlar, akış dosyası, okunmamış posta  (--root <klasör>)
  version  kurulu Keel sürümünü basar  (version | --version | -v)
  toolbox  araç disiplini: araç sırası, projenin kayıtlı araçları (.agents/toolbox.json), tekrar eden betiği kalıcı araca çevirme
           (list | new <ad> --desc | add <ad> --run|--file --desc | remove <ad> | --force | run <ad> [arg] | scan: 0 temiz, 2 bulgu)
  conform  keel standartlarına ve tek dile uyum: .ps1 komutu, eski kopya, kilit sapması, skill dizini, INDEX, stack paketi; 0 uyumlu, 2 bulgu  (--root <proje> --fix --json)
  status   projenin keel kilidine göre sapması: 0 temiz, 2 sapma, 1 kilit yok  (--root <proje> --json)
  attach   projeyi kurulu Keel harness'ına bağlar: thin (varsayılan) veya --mode attached (sıfır-iz); --pack <id|yol> --vcs git|none --name --stack --branch-strategy --no-hooks --strict-hooks --json; --migrate eski projeyi geçirir; --dry-run yalnız planı yazar
           mod geçişi (thin↔attached) birinci sınıftır: id+state korunur, repo ayak izi hedef kipe çevrilir; kirli ağaçta --allow-dirty gerekir; yönetilen projede önce state yedeği alınır (--no-backup ile atlanır)
  detach   projeyi harness kaydından çıkarır ve ince hook'ları temizler; önce state yedeği alınır (--no-backup)  ([<klasör>] --purge-state --keep-hooks --dry-run --json)
  workspaces  makinede bağlı tüm harness workspace'lerini listeler  (--json)
  hook     .git/hooks/ ince köprüsünün tek girişi  (pre-commit | commit-msg | pre-push)
  pack     sektör/işletme Domain Pack yönetimi  (list | init "<Ad>" [--path --domain --vcs none|git --desc --dry-run] | verify <klasör>; --json)
  deliver  vcs=none (ve genel) projelerde onaylı teslim kaydı  (--summary "<özet>" --approved-by "<ad>" --evidence "<kanıt>" --instruction T-… | --list; --json)
  export   komple makine veya tek proje state yedeği çıkarır  (--all | [<proje|id>] --out <klasör> --dry-run --json)
  import   alınan Keel yedeğini yeni PC'ye veya farklı proje yoluna geri yükler  (<yedek-klasörü> [--project <yeni-yol>] --no-hooks --dry-run --json)
  setup    makine yapılandırması (etkileşimli veya parametreli)  (--default-mode thin|attached --lang auto|tr|en --strict-hooks|--no-strict-hooks --chat-hooks|--no-chat-hooks --ps-policy remote-signed --committer-name --committer-email --from-backup --show --non-interactive --json)
  update   global Keel CLI'yi GitHub'dan veya yerel repodan günceller  ([--tag vX.Y.Z | --branch <dal> | --local [<klasör>]] [--repo <sahip/depo>] [--dry-run] [--json])
  manifest [keel] projeye yazılan dosyaların haritası + SHA-256  (--profile lite|full --out <dosya>)
  lock     [keel] projeye .agents/keel.lock.json yazar; keel dosyaları birebir aynı değilse yazmaz  (--project <klasör>)
  help     kısa liste; help <komut ya da kelime> ya da <komut> --help: ayrıntı; help --full: hepsi

Aynı adlı .ps1 betikleri bu komutlara devreder; Keel’in kendi PowerShell araçları için bkz. skills/keel-yonetimi/SKILL.md §9.`);
const helpItems = () => helpText().split('\n').slice(3).join('\n').split(/\n(?=  \S)/).map((x) => x.replace(/^\n+/, '')).filter((x) => /^  \S/.test(x));

// ── Seçenek denetimi (Q-124, ADR 0055) ──
// Tanınmayan seçenek sessizce yutulmaz. Yanlış anlaşılan bir önizleme başka projeye yazmasın diye toplu yazan
// komutlar durur; öbürleri uyarır ve sürer (hook'tan ve eski kopyadan çağrılanlar bir fazla bayrakla kırılmasın).
const STOP_ON_UNKNOWN = new Set(['upgrade', 'adopt', 'align', 'sync', 'sprint', 'close', 'detach', 'rebuild', 'archive', 'import']);
const ANY_FLAGS = ['root', 'path', 'project'];
// Çalışan ama öğretilmeyen seçenekler: sarmalayıcıların, hook'ların ve Keel'in kendi çağrıları.
const INTERNAL_FLAGS = {
  init: ['name', 'destination', 'new', 'replace', 'align-if-project'], checkpoint: ['cwd', 'internal', 'files-json', 'include-project-code'],
  chat: ['async', 'payload'], 'project-workflow': ['stack', 'area-json'], align: ['init-git'], sync: ['skip-root-check'],
  sprint: ['no'], ask: ['schema'], fill: ['schema'], team: ['team'], hook: ['args'], decision: ['cls'], detach: ['allow-dirty', 'name'],
};
const plainFlag = (k) => k.replace(/-/g, '');
function flagsOf(cmd) {
  const item = helpItems().find((x) => x.trim().split(/\s+/)[0] === cmd);
  return item && new Set([...ANY_FLAGS, ...(INTERNAL_FLAGS[cmd] ?? []), ...[...item.matchAll(/(?<![\w-])--([a-z][\w-]*)/gi)].map((m) => m[1].toLowerCase())]);
}
// PowerShell yazımı (-DryRun → dryrun) belgedeki adıyla da okunur; yoksa önizleme isteği gerçek yazma olur.
function hyphenate(cmd, o) {
  const known = flagsOf(cmd);
  for (const k of known ? Object.keys(o) : []) {
    if (k === '_' || k === '__raw' || known.has(k)) continue;
    const to = [...known].find((f) => f.includes('-') && plainFlag(f) === plainFlag(k));
    if (to && o[to] === undefined) o[to] = o[k];
  }
  return o;
}
function unknownFlags(cmd, o) {
  const known = flagsOf(cmd);
  if (!known) return [];
  const plain = new Set([...known].map(plainFlag));
  return Object.keys(o).filter((k) => !['_', '__raw'].includes(k) && !known.has(k) && !plain.has(plainFlag(k)));
}
// `<komut> --help` ayrıntıyı yazar ve hiçbir şey yapmaz (`queue done --help` işi kapatmasın).
function wantsHelp(args) {
  const own = args.includes('--') ? args.slice(0, args.indexOf('--')) : args;
  const cmd = canonCommand(own[0] ?? '');
  if (cmd === 'help' || !COMMANDS[cmd] || (cmd === 'toolbox' && canonSub(cmd, own[1] ?? '') === 'run' && own[2] && !own[2].startsWith('-'))) return false;
  const o = parseArgs(own.slice(1), cmd);
  return (o.help !== undefined || o.h !== undefined) && cmd;
}

const strOpt = (v) => (v && v !== true ? v : undefined);
// thin/attached proje: motor dosyası taşımaz, upgrade kaydı ve hook'ları yeniler (Q-118).
const isManaged = async (dir) => { const h = await import('./lib/harness.mjs'); return h.isManagedMode(h.resolveWorkspace(path.resolve(String(dir))).mode); };

const COMMANDS = {
  verify: (o) => runVerifyCli({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, strict: !!o.strict, compact: !!o.compact }),
  open: (o) => runOpenCli({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, task: o.task ? String(o.task) : '', asJson: !!o.json, hook: !!o.hook }),
  manifest: (o) => lazy('./lib/manifest.mjs', 'runManifestCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, profile: o.profile ? String(o.profile) : 'lite', out: o.out ? path.resolve(String(o.out)) : '' }),
  lock: (o) => lazy('./lib/lock.mjs', 'runLockCli')({ keelRoot: defaultRoot, project: o.project ? path.resolve(String(o.project)) : '', profile: o.profile }),
  init: async (o) => (await import('./lib/init.mjs')).runInitCommand(defaultRoot, o),
  'workflow-init': (o) => lazy('./lib/init.mjs', 'runWorkflowInitCli')({ keelRoot: defaultRoot, root: o.root ? path.resolve(String(o.root)) : '', stack: o.stack ? String(o.stack) : 'generic' }),
  session: (o) => (String(o._?.[0] ?? '').toLowerCase() === 'open'
    // `session open` = açılış raporu; diğer session komutları gibi cwd/--path projesine bakar (keel session open ürün içinde de doğru çalışır).
    ? runOpenCli({ root: path.resolve(String(o.path ?? o.root ?? '.')), task: o.task ? String(o.task) : '', asJson: !!o.json, hook: !!o.hook })
    : lazy('./lib/session.mjs', 'runSessionCli')(o)),
  checkpoint: (o) => lazy('./lib/checkpoint.mjs', 'runCheckpointCli')({ ...o, keelRoot: defaultRoot }),
  sprint: (o) => lazy('./lib/sprint.mjs', 'runSprintCli')({ ...o, keelRoot: defaultRoot, root: o.root && o.root !== true ? path.resolve(String(o.root)) : defaultRoot }),
  context: (o) => lazy('./lib/context.mjs', 'runContextCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, mode: o._[0] ?? 'close', compact: !!o.compact, skipVerify: !!o['skip-verify'], handoffId: o['handoff-id'] && o['handoff-id'] !== true ? String(o['handoff-id']) : '' }),
  'doc-check': (o) => lazy('./lib/doc-check.mjs', 'runDocCheckCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, strict: !!o.strict }),
  adr: (o) => lazy('./lib/adr.mjs', 'runAdrCli')({ ...o, root: o.root && o.root !== true ? path.resolve(String(o.root)) : defaultRoot }),
  'docs-site': (o) => lazy('./lib/docs-site.mjs', 'runDocsSiteCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, action: o._[0], strict: !!o.strict, port: o.port }),
  'session-retro': (o) => lazy('./lib/session-retro.mjs', 'runSessionRetroCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, last: o.last, staleHours: o['stale-hours'], runChecks: !!o['run-checks'], writeReport: !!o['write-report'], json: !!o.json }),
  'project-workflow': (o) => lazy('./lib/project-workflow.mjs', 'runProjectWorkflowCli')(o),
  fill: (o) => lazy('./lib/fill.mjs', 'runFillCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, schema: o._[0] ?? (o.schema === true ? '' : o.schema), answers: o.answers === true ? '' : o.answers, out: o.out === true ? '' : o.out, only: o.only === true ? '' : o.only }),
  ask: (o) => lazy('./lib/ask.mjs', 'runAskCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, schema: o._[0] ?? (o.schema === true ? '' : o.schema), answers: o.answers === true ? '' : o.answers, nonInteractive: !!(o['non-interactive'] || o.noninteractive), force: !!o.force }),
  'memory-sink': (o) => lazy('./lib/memory-sink.mjs', 'runMemorySinkCli')({ ...o, root: o.root ? path.resolve(String(o.root)) : defaultRoot }),
  index: (o) => lazy('./lib/index.mjs', 'runIndexCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, check: !!o.check, asJson: !!o.json, out: o.out ? String(o.out) : 'INDEX.md' }),
  adopt: async (o) => o._[0] && await isManaged(o._[0]) ? (console.error('adopt: proje zaten Keel\'e bağlı (thin/attached); sürüm yenilemek için: keel upgrade <proje>'), 2) : !inKeel ? viaKeel('adopt', o) : lazy('./lib/adopt.mjs', 'runAdoptCli')({ keelRoot: defaultRoot, target: o._[0] ? path.resolve(String(o._[0])) : '', dryRun: !!o['dry-run'], asJson: !!o.json, allowDirty: !!o['allow-dirty'] }),
  upgrade: async (o) => (o.all || await isManaged(o._[0] ?? strOpt(o.path) ?? '.')) ? lazy('./lib/harness.mjs', 'runUpgradeManagedCli')({ target: path.resolve(String(o._[0] ?? strOpt(o.path) ?? '.')), all: !!o.all, dryRun: !!o['dry-run'], allowDirty: !!o['allow-dirty'], fixLinks: !!o['fix-links'], asJson: !!o.json }) : !inKeel ? viaKeel('upgrade', o) : lazy('./lib/upgrade.mjs', 'runUpgradeCli')({ keelRoot: defaultRoot, target: o._[0] ?? (o.path && o.path !== true ? o.path : '') ? path.resolve(String(o._[0] ?? o.path)) : '', dryRun: !!o['dry-run'], asJson: !!o.json, allowDirty: !!o['allow-dirty'] }),
  align: (o) => !inKeel ? (console.error('align: yalnız keel kökünde çalışır.'), 2) : lazy('./lib/align-project.mjs', 'runAlignCli')({ ...o, keelRoot: defaultRoot }),
  sync: (o) => !inKeel ? (console.error('sync: yalnız keel kökünde çalışır; projede `upgrade` kullanın.'), 2) : lazy('./lib/sync.mjs', 'runSyncCli')({ ...o, keelRoot: defaultRoot }),
  'alignment-test': (o) => !inKeel ? (console.error('alignment-test: yalnız keel kökünde çalışır.'), 2) : lazy('./lib/alignment-test.mjs', 'runAlignmentTestCli')({ ...o, keelRoot: defaultRoot }),
  'flow-test': (o) => !inKeel ? (console.error('flow-test: yalnız keel kökünde çalışır.'), 2) : lazy('./lib/flow-test.mjs', 'runFlowTestCli')({ ...o, keelRoot: defaultRoot }),
  'flow-converge': (o) => !inKeel ? (console.error('flow-converge: yalnız keel kökünde çalışır.'), 2) : lazy('./lib/flow-test.mjs', 'runFlowConvergeCli')({ ...o, keelRoot: defaultRoot }),
  rebuild: (o) => !inKeel ? (console.error('rebuild: yalnız keel kökünde çalışır.'), 2) : lazy('./lib/rebuild.mjs', 'runRebuildCli')({ ...o, keelRoot: defaultRoot }),
  'production-converge': (o) => !inKeel ? (console.error('production-converge: yalnız keel kökünde çalışır.'), 2) : lazy('./lib/rebuild.mjs', 'runProductionConvergeCli')({ ...o, keelRoot: defaultRoot }),
  'new-template': (o) => keelOnly('new-template', o),
  'new-skill': (o) => makeCli('new-skill', o),
  'new-skills': (o) => keelOnly('new-skills', o),
  'new-team': (o) => makeCli('new-team', o),
  'extend-skill': (o) => makeCli('extend-skill', o),
  'new-keel': (o) => keelOnly('new-keel', o),
  team: (o) => lazy('./lib/team.mjs', 'runTeamCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, team: o._[0] ?? (o.team === true ? '' : o.team), pass: o.pass, fail: o.fail, run: !!o.run, note: o.note === true ? '' : o.note }),
  install: (o) => onlyFlags('install', o, INSTALL_FLAGS) ?? (o.list ? lazy('./lib/install.mjs', 'runInstallListCli')({ keelRoot: defaultRoot, asJson: !!o.json }) : isKeelRoot(defaultRoot)
    ? lazy('./lib/install.mjs', 'runInstallCli')({
      keelRoot: defaultRoot, all: !!o.all, keelDir: o['keel-dir'] ? String(o['keel-dir']) : '',
      tools: [...['claude', 'codex', 'kiro', 'antigravity', 'agents'].filter((t) => o[t]), ...String(o.tools ?? '').split(',').map((t) => t.trim()).filter((t) => t && t !== 'true')],
      noEnv: !!o['no-env'], noShim: !!o['no-shim'], dryRun: !!o['dry-run'], asJson: !!o.json,
    })
    : (console.error('install Keel’in kendi klasöründen çalışır: node <keel>/scripts/keel.mjs install (ya da npx keel-kit install)'), 2)),
  uninstall: (o) => onlyFlags('uninstall', o, ['dry-run', 'json']) ?? lazy('./lib/install.mjs', 'runUninstallCli')({ dryRun: !!o['dry-run'], asJson: !!o.json }),
  packs: (o) => lazy('./lib/packs.mjs', 'runPacksCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, add: o.add && o.add !== true ? String(o.add) : '', remove: o.remove && o.remove !== true ? String(o.remove) : '', set: o.set && o.set !== true ? String(o.set) : '', asJson: !!o.json }),
  mode: (o) => lazy('./lib/mode.mjs', 'runModeCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, set: o.set && o.set !== true ? String(o.set) : '', asJson: !!o.json, keelRoot: findKeel(defaultRoot) ?? defaultRoot }),
  workstyle: (o) => lazy('./lib/workstyle.mjs', 'runWorkstyleCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, set: o.set === undefined || o.set === true ? (o._[0] && !String(o._[0]).startsWith('-') ? String(o._[0]) : '') : String(o.set), by: o.by === true ? '' : String(o.by ?? ''), asJson: !!o.json }),
  discover: (o) => lazy('./lib/discover.mjs', 'runDiscoverCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, answers: o.answers && o.answers !== true ? String(o.answers) : '', asJson: !!o.json, keelRoot: findKeel(defaultRoot) ?? defaultRoot }),
  committer: (o) => lazy('./lib/committer.mjs', 'runCommitterCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, name: o.name === true ? '' : String(o.name ?? ''), email: o.email === true ? '' : String(o.email ?? ''), apply: !!o.apply, onayla: o.approve ?? o.onayla ?? false, by: o.by === true ? '' : String(o.by ?? ''), addMember: !!o['add-member'], removeMember: !!o['remove-member'], listMembers: !!o['list-members'], check: !!o.check, clear: !!o.clear, asJson: !!o.json }),
  release: (o) => lazy('./lib/release.mjs', 'runSurumCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, tag: o.tag === true ? '' : String(o.tag ?? ''), kanit: o.evidence === true || o.evidence === undefined ? (o.kanit === true ? '' : String(o.kanit ?? '')) : String(o.evidence), json: !!o.json }),
  decision: (o) => lazy('./lib/decision.mjs', 'runKararCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, args: o._, what: o.what === true ? '' : String(o.what ?? ''), why: o.why === true ? '' : String(o.why ?? ''), kapsam: o.scope === true || o.scope === undefined ? (o.kapsam === true ? '' : String(o.kapsam ?? '')) : String(o.scope), cls: o.class === true ? '' : String(o.class ?? o.cls ?? ''), approvedBy: o['approved-by'] === true ? '' : String(o['approved-by'] ?? ''), son: o.last === true ? 5 : Number(o.last ?? 5), asJson: !!o.json }),
  instruction: (o) => lazy('./lib/instruction.mjs', 'runTalimatCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, _: o._, said: o.said, understood: o.understood, plan: o.plan, doneWhen: o['done-when'], session: o.session, result: o.result, evidence: o.evidence, note: o.note, open: !!o.open, json: !!o.json }),
  chat: (o) => lazy('./lib/chat.mjs', 'runSohbetCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, _: o._, ad: o.name === true || o.name === undefined ? (o.ad === true ? '' : String(o.ad ?? '')) : String(o.name), kaynak: o.source === true || o.source === undefined ? (o.kaynak === true ? '' : String(o.kaynak ?? '')) : String(o.source), neden: o.reason === true || o.reason === undefined ? (o.neden === true ? '' : String(o.neden ?? '')) : String(o.reason), tz: o.tz === true ? '' : String(o.tz ?? ''), bg: !!(o.bg || o.async), payload: o.payload === true ? '' : String(o.payload ?? ''), json: !!o.json }),
  capability: (o) => { const s = (k) => (o[k] === undefined || o[k] === true ? '' : String(o[k])); return lazy('./lib/capability.mjs', 'runYetenekCli')({ root: path.resolve(String(o.path ?? o.root ?? defaultRoot)), _: o._ ?? [], json: !!o.json, cevap: s('answer') || s('cevap'), deger: s('value') || s('deger'), why: s('why'), by: s('by'), kaynak: s('source') || s('kaynak'), kaynaklar: s('sources') || s('kaynaklar'), ne: s('what') || s('ne'), adres: s('url') || s('adres'), surum: s('version') || s('surum'), lisans: s('license') || s('lisans') }); },
  close: (o) => { const s = (k) => (o[k] === undefined || o[k] === true ? '' : String(o[k])); return lazy('./lib/close.mjs', 'runKapatCli')({ root: path.resolve(String(o.path ?? o.root ?? defaultRoot)), id: s('id'), ozet: s('summary') || s('ozet'), sonraki: s('next') || s('sonraki'), devret: s('handoff') || s('devret'), sohbetYok: s('no-chat') || s('sohbet-yok'), push: s('push'), pushYok: s('no-push') || s('push-yok'), dryRun: !!o['dry-run'] }); },
  step: (o) => lazy('./lib/step.mjs', 'runAdimCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, _: o._, raw: o.__raw, by: o.by === true ? '' : String(o.by ?? ''), note: o.note === true ? '' : String(o.note ?? ''), json: !!o.json }),
  queue: (o) => lazy('./lib/queue.mjs', 'runQueueCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, _: o._, p: o.p ?? o.prio, later: !!o.later, note: o.note, refs: o.refs, session: o.session, agent: o.agent, scope: o.scope, clear: !!o.clear, force: !!o.force, json: !!o.json, dryRun: !!o['dry-run'], file: o.file }),
  identity: (o) => lazy('./lib/identity.mjs', 'runKimlikCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, json: !!o.json }),
  lesson: (o) => lazy('./lib/lesson.mjs', 'runDersCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, _: o._, ne: o.what ?? o.ne, neden: o.reason ?? o.neden, duzey: o.level ?? o.duzey, cozum: o.solution ?? o.cozum, kanit: o.evidence ?? o.kanit, iz: o.trace ?? o.iz, keel: !!o.keel, by: o.by === true ? '' : String(o.by ?? ''), why: o.why === true ? '' : String(o.why ?? ''), note: o.note === true ? '' : String(o.note ?? ''), json: !!o.json }),
  linux: (o) => lazy('./lib/safety.mjs', 'runLinuxCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, raw: o.__raw, imaj: o.image === true ? '' : String(o.image ?? '') }),
  load: (o) => lazy('./lib/load.mjs', 'runYukCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, json: !!o.json }),
  archive: (o) => lazy('./lib/archive.mjs', 'runArsivCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, _: o._, dryRun: !!o['dry-run'] }),
  encoding: (o) => lazy('./lib/encoding.mjs', 'runEncodingCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, baseline: !!o.baseline, fixBom: !!o['fix-bom'], files: o.files, json: !!o.json }),
  graph: (o) => lazy('./lib/graph.mjs', 'runGraphCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, _: o._, format: o.format, focus: o.focus, depth: o.depth, json: !!o.json }),
  toolbox: (o) => lazy('./lib/toolbox.mjs', 'runToolboxCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, _: o._, raw: o.__raw, desc: o.desc, run: o.run, file: o.file, force: !!o.force, json: !!o.json }),
  agent: (o) => lazy('./lib/agent.mjs', 'runAgentCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, args: o._, env: process.env }),
  board: (o) => lazy('./lib/board.mjs', 'runBoardCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, log: console.log }),
  version: () => {
    // Sürüm kaynağı: repo'da package.json + .agents/VERSION; projede .agents/bin altından .agents/VERSION.
    for (const c of [path.join(here, '..', 'package.json'), path.join(here, '..', '..', '.agents', 'VERSION'), path.join(here, '..', 'VERSION')]) {
      try {
        const t = readFileSync(c, 'utf8');
        const m = /"version"\s*:\s*"([^"]+)"/.exec(t) ?? /^(\d+\.\d+\.\d+\S*)/m.exec(t.trim());
        if (m) { console.log(`keel ${m[1]}`); return 0; }
      } catch { /* sonraki aday */ }
    }
    console.log('keel: sürüm okunamadı');
    return 1;
  },
  recon: (o) => lazy('./lib/repo-scan.mjs', 'runKesifCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, args: o._, write: !o['dry-run'], asJson: !!o.json, env: process.env }),
  conform: (o) => lazy('./lib/conform.mjs', 'runConformCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, fix: !!o.fix, asJson: !!o.json }),
  status: (o) => lazy('./lib/lock.mjs', 'runStatusCli')({ root: o.root ? path.resolve(String(o.root)) : defaultRoot, asJson: !!o.json }),
  attach: (o) => lazy('./lib/harness.mjs', 'runAttachCli')(o),
  detach: (o) => lazy('./lib/harness.mjs', 'runDetachCli')(o),
  workspaces: (o) => lazy('./lib/harness.mjs', 'runWorkspacesCli')(o),
  hook: (o) => lazy('./lib/harness.mjs', 'runHookCli')(o),
  pack: (o) => lazy('./lib/pack.mjs', 'runPackCli')(o),
  deliver: (o) => lazy('./lib/pack.mjs', 'runDeliverCli')(o),
  export: (o) => lazy('./lib/backup.mjs', 'runExportCli')(o),
  import: (o) => lazy('./lib/backup.mjs', 'runImportCli')(o),
  setup: (o) => lazy('./lib/setup.mjs', 'runSetupCli')(o),
  update: (o) => lazy('./lib/update.mjs', 'runUpdateCli')(o),
  help: (o) => {
    const all = helpText();
    // Tam metin her soruda 11 KB okutur: varsayılan yalnız ad ve ilk söz, ayrıntı istenince (ADR 0048).
    if (o.full) { console.log(all); return 0; }
    const items = helpItems();
    const word = String(o._[0] ?? '').toLowerCase();
    if (!word) console.log(`${LOGO}\n`);
    if (word) {
      const exact = items.filter((x) => x.trim().split(/\s+/)[0] === word);
      const hits = exact.length ? exact : items.filter((x) => x.toLowerCase().includes(word));
      console.log(hits.length ? hits.join('\n') : `"${word}" geçen komut yok (help --full)`);
      return hits.length ? 0 : 2;
    }
    console.log(`kullanım: node ${self} <komut> [seçenekler]   ayrıntı: help <komut ya da kelime> · hepsi: help --full`);
    for (const x of items) {
      const [, name, rest] = /^  (\S+)\s+([^\n]*)/.exec(x) ?? [, x.trim(), ''];
      const first = rest.split(/(?:: |; |  \(|\. | — )/)[0].trim();
      console.log(`  ${name.padEnd(14)} ${first.length > 72 ? `${first.slice(0, 70)}…` : first}`);
    }
    return 0;
  },
};

// ── Makine girişi (eski scripts/keel.mjs sarmalayıcısı, ADR 0021 eki) ──
// İki rol tek dosyada: üretilen projedeki .agents/bin/keel.mjs doğrudan CLI çalıştırır.
// Keel kökündeki scripts/keel.mjs ise global `keel` komutudur: projeyi bulur, onun kendi kopyasına devreder.
const SELF = path.resolve(fileURLToPath(import.meta.url));
const IS_BIN_COPY = /[\\/]\.agents[\\/]bin[\\/]/.test(SELF) || process.env.KEEL_DELEGATED === '1';
{ const h = wantsHelp(process.argv.slice(2)); if (h) process.exit(COMMANDS.help({ _: [h] })); }
if (!IS_BIN_COPY) {
  const cwd0 = process.cwd();
  const args0 = process.argv.slice(2);
  const own = args0.includes('--') ? args0.slice(0, args0.indexOf('--')) : args0;
  let pathFlag = null;
  for (let i = 0; i < own.length; i++) {
    const m = /^--?(root|path|project)(?:=(.*))?$/i.exec(own[i]);
    if (m && (m[2] ?? own[i + 1])) { pathFlag = { name: m[1].toLowerCase(), value: m[2] ?? own[i + 1] }; break; }
  }
  const cmd0 = String(args0[0] ?? 'help').toLowerCase();
  const FROM_KEEL = new Set(['install', 'uninstall', 'init', 'adopt', 'lock', 'workflow-init', 'attach', 'detach', 'workspaces', 'hook', 'pack', 'export', 'import', 'setup', 'update']);
  const PATH_IS_OUTPUT = /^(new-|extend-skill$|upgrade$|align$|sync$|rebuild$|production-converge$|alignment-test$)/;
  const findProject = (from) => {
    const ws = resolveWorkspace(from);
    if (isManagedMode(ws.mode)) return { root: ws.projectRoot, keel: SELF, managed: true };
    for (let d = path.resolve(from); ; d = path.dirname(d)) {
      if (existsSync(path.join(d, 'agent.config.json'))) {
        const cands = ['.agents/bin/keel.mjs', 'scripts/keel.mjs'];
        return { root: d, keel: cands.map((f) => path.join(d, f)).find((f) => existsSync(f)), managed: false };
      }
      if (path.dirname(d) === d) return null;
    }
  };
  let target = SELF, spawnArgs = args0, perr = '';
  if (!FROM_KEEL.has(cmd0)) {
    const at = path.resolve(cwd0, PATH_IS_OUTPUT.test(cmd0) ? '.' : (pathFlag?.value ?? '.'));
    const proj = findProject(at);
    const opening = cmd0 === 'session' && args0[1] === 'open';
    if (!proj) {
      if (!(cmd0 === 'help' || cmd0 === 'upgrade' || opening)) perr = `burada Keel projesi yok (${at}). Proje klasörüne geç ya da bağla: keel attach [--mode thin|attached]`;
    } else if (proj.managed) {
      // Harness (thin/attached) projede motor olarak kurulu Keel (SELF) doğrudan çalışır; hedef kök --root/--path olarak geçilir.
      if (!pathFlag && path.resolve(cwd0) !== path.resolve(defaultRoot)) {
        const flagName = (cmd0 === 'session' || cmd0 === 'project-workflow') ? '--path' : (cmd0 === 'checkpoint' ? '--project' : '--root');
        process.env.KEEL_HARNESS_ROOT = proj.root;
        if (!['help', 'workspaces'].includes(cmd0)) {
          const dd = process.argv.indexOf('--');
          if (dd >= 0) process.argv.splice(dd, 0, flagName, proj.root);
          else process.argv.push(flagName, proj.root);
        }
      }
    } else if (!proj.keel) {
      if (!(opening || cmd0 === 'help' || (cmd0 === 'upgrade' && args0[1] && !args0[1].startsWith('-')))) perr = `${proj.root} künyeli ama keel kopyası yok. Kur: keel adopt "${proj.root}" (veya keel attach --migrate)`;
    } else if (realpathSync(proj.keel) !== realpathSync(SELF)) {
      target = proj.keel;
      const add = (cmd0 === 'session' || cmd0 === 'project-workflow') && pathFlag?.name !== 'path' && path.resolve(cwd0) !== proj.root;
      // Komut adları İngilizce olmadan önceki kopya yalnız eski adları bilir: komutu onun diline çevir.
      const fresh = existsSync(path.join(path.dirname(proj.keel), 'lib/aliases.mjs'));
      const known = fresh ? args0 : legacyArgs(args0);
      if (!fresh && known !== args0) stopOnClash(cmd0, parseArgs(args0.slice(1), canonCommand(cmd0)));
      spawnArgs = add ? [...known, '--path', proj.root] : known;
    }
  }
  if (perr) { console.error(`keel: ${perr}`); process.exit(2); }
  if (target !== SELF) {
    const r = spawnSync(process.execPath, [target, ...spawnArgs], { stdio: 'inherit', cwd: cwd0, env: { ...process.env, KEEL_DELEGATED: '1' } });
    process.exit(r.status ?? 1);
  }
}

// PowerShell sarmalayıcıları argümanları tek parça base64 JSON dizisi olarak geçer
// (--powershell-args=<b64>): tırnak, boşluk ve Türkçe karakterler PS 5.1'de bozulmadan ulaşır.
// Eski Node'da kapılar anlaşılmaz hatayla ya da yanlış sonuçla çalışmasın.
if (Number(process.versions.node.split('.')[0]) < 18) { console.error(`keel: Node 18 veya üstü gerekli (bulunan ${process.versions.node}): https://nodejs.org`); process.exit(2); }
let argv = process.argv.slice(2);
const b64 = argv.find((a) => a.startsWith('--powershell-args='));
if (b64) argv = JSON.parse(Buffer.from(b64.slice('--powershell-args='.length), 'base64').toString('utf8')).map(String);
{ const h = wantsHelp(argv); if (h) process.exit(COMMANDS.help({ _: [h] })); }
const [rawCmd = 'help', ...rest] = argv;
const cmd = canonCommand(rawCmd);
const fn = COMMANDS[cmd] ?? (['--version', '-v'].includes(rawCmd) ? COMMANDS.version : null);
if (!fn) { console.error(`bilinmeyen komut: ${rawCmd}  (node ${self} help)`); process.exit(2); }
const given = parseArgs(rest, cmd);
// `toolbox run <ad> …`: addan sonrası aracın kendi argümanıdır, Keel bayrağı sayılmaz.
if (!(cmd === 'toolbox' && takesPayload(cmd, given._[0]))) stopOnClash(rawCmd, given);
const opts = normalizeOpts(cmd, given);
// install ve uninstall kendi seçenek listesiyle durur (onlyFlags).
if (!['install', 'uninstall'].includes(cmd) && !(cmd === 'toolbox' && takesPayload(cmd, given._[0]))) {
  hyphenate(cmd, opts);
  const odd = unknownFlags(cmd, opts).map((k) => `--${k}`).join(' ');
  if (odd && STOP_ON_UNKNOWN.has(cmd)) { console.error(`${cmd}: tanınmayan seçenek: ${odd} — hiçbir şey yazılmadı. Geçerliler: help ${cmd}`); process.exit(2); }
  if (odd) console.error(`[keel] ${cmd}: tanınmayan seçenek, yok sayıldı: ${odd}  (geçerliler: help ${cmd})`);
}
const at = opts.root ?? opts.path;
// Bağlı projede scripts/keel.mjs yoktur: önerilen komutlar kurulu `keel` adıyla yazılır.
// JSON çıktısı veridir, dokunulmaz.
if (!opts.json) {
  const place = [at, cmd === 'checkpoint' ? opts.project : ''].find((x) => typeof x === 'string' && x) ?? (cmd === 'hook' ? process.cwd() : defaultRoot);
  if (isManagedMode(resolveWorkspace(path.resolve(place)).mode)) for (const k of ['log', 'error']) {
    const write = console[k].bind(console);
    console[k] = (...a) => write(...a.map((x) => (typeof x === 'string' ? x.replace(/\bnode (?:scripts|\.agents\/bin|<bin>)\/keel\.mjs\b/g, 'keel').replace(/(?<![\w/.\\-])keel\.mjs (?=[a-z<])/g, 'keel ') : x)));
  }
}
const done = bind(typeof at === 'string' ? path.resolve(at) : defaultRoot, cmd, opts);
const rc = await fn(opts);
done(rc);
process.exit(rc);
