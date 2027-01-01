// aliases.mjs — komut adlarının Türkçe→İngilizce takma ad katmanı (Q-057).
// Kanonik adlar İngilizce; Türkçe adlar eski projelerin ve alışkanlığın çağrılarını
// kırmadan çalışmaya devam eder. Eşleme yalnız buradadır: keel.mjs çağrı yüzeyinde, lib'ler canonSub ile kullanır.
// Yalnız komut, alt komut ve bayrak adları çevrilir; dosya alanları (sdlc.ders, adim.json → sohbet), adım
// kimlikleri (talimat, kimlik) ve Türkçe iletiler çevrilmez.

// Üst düzey komut: eski ad → kanonik ad.
export const COMMAND_ALIASES = {
  surum: 'release',
  karar: 'decision',
  talimat: 'instruction',
  sohbet: 'chat',
  yetenek: 'capability',
  kapat: 'close',
  adim: 'step',
  kimlik: 'identity',
  ders: 'lesson',
  yuk: 'load',
  arsiv: 'archive',
  kesif: 'recon',
  calisma: 'workstyle',
};

// Alt komut (ilk konumsal argüman): komut → { eski → kanonik }.
export const SUB_ALIASES = {
  instruction: { duzelt: 'correct', ac: 'reopen' },
  step: { onayla: 'approve', devral: 'takeover', uygula: 'apply', kos: 'run', gizli: 'secrets', 'commit-oncesi': 'pre-commit', 'push-oncesi': 'pre-push' },
  chat: { kaydet: 'save', yeni: 'new', islendi: 'processed' },
  capability: { karar: 'decide', ekle: 'add', alan: 'field', ekosistem: 'ecosystem', arac: 'tool', dene: 'try', tara: 'scan', bosluk: 'gap' },
  lesson: { yok: 'none', onayla: 'approve', al: 'apply' },
  decision: { 'geri-al': 'revert' },
};

// Bayrak takma adları: eski → kanonik. Hedef anahtar zaten doluysa eski değer korunur.
export const FLAG_ALIASES = {
  kanit: 'evidence',
  onayla: 'approve',
  ozet: 'summary',
  sonraki: 'next',
  devret: 'handoff',
  'sohbet-yok': 'no-chat',
  'push-yok': 'no-push',
  deger: 'value',
  kaynak: 'source',
  kaynaklar: 'sources',
  ne: 'what',
  adres: 'url',
  surum: 'version',
  lisans: 'license',
  cevap: 'answer',
  neden: 'reason',
  duzey: 'level',
  cozum: 'solution',
  iz: 'trace',
  kapsam: 'scope',
  ad: 'name',
  talimat: 'instruction',
  imaj: 'image',
  son: 'last',
  tam: 'full',
};

// Komut adını kanoniğe çevirir; bilinmeyen ad aynen döner.
// Yalnız tablonun kendi anahtarı: `constructor` gibi sözcükler nesnenin kalıtılan üyesine gitmesin.
const pick = (map, key) => (map && Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined);
export const canonCommand = (name) => pick(COMMAND_ALIASES, String(name).toLowerCase()) ?? String(name).toLowerCase();

// Alt komutu kanoniğe çevirir; bilinmeyen ad aynen döner.
export const canonSub = (canon, sub) => pick(pick(SUB_ALIASES, canon), String(sub).toLowerCase()) ?? String(sub);

// Alt komutun kendi sözcükleri: komut → kanonik alt komut → { eski → kanonik }.
export const WORD_ALIASES = { step: { secrets: { gecmis: 'history' } } };
export const canonWord = (canon, sub, word) => {
  const map = pick(pick(WORD_ALIASES, canon), sub), w = String(word).toLowerCase();
  return pick(map, w) ?? (map && Object.values(map).includes(w) ? w : String(word));
};

// `--` yalnız çalıştırılacak komut alan çağrılarda ayırıcıdır (step run, toolbox run, linux). Başka komutta
// sonrasındaki bayraklar da okunur: `checkpoint … -- --dry-run` önizleme olarak kalır.
export const takesPayload = (canon, sub) => canon === 'linux' || (['step', 'toolbox'].includes(canon) && canonSub(canon, sub ?? '') === 'run');

// Argümanları keel.mjs gibi okur: konumsal sözcüklerin ve bayrakların yerleri, yükün başladığı yer.
export function scanArgs(canon, args) {
  const words = [], flags = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--' && takesPayload(canon, args[words[0]])) return { words, flags, cut: i };
    const m = /^--?([A-Za-z][\w-]*)(?:=([\s\S]*))?$/.exec(args[i]);
    if (!m) { words.push(i); continue; }
    const next = m[2] === undefined && args[i + 1] !== undefined && !args[i + 1].startsWith('-');
    flags.push({ name: m[1].toLowerCase(), value: m[2] ?? (next ? args[i + 1] : true), glued: m[2] !== undefined });
    if (next) i++;
  }
  return { words, flags, cut: args.length };
}

// Ters yön: global `keel` komutu, bu katmanı taşımayan eski (<= 0.52.0) proje kopyasına eski adlarla konuşur.
// Bayrağın iki adı da geçer; eski kopya bilmediğini yok sayar. Çalıştırılacak komuta dokunulmaz.
const flip = (map) => Object.fromEntries(Object.entries(map).map(([a, b]) => [b, a]));
export function legacyArgs(args) {
  const canon = canonCommand(args[0] ?? '');
  const old = pick(flip(COMMAND_ALIASES), canon) ?? canon;
  if (old === canon && !['sprint', 'committer', 'checkpoint', 'linux', 'help'].includes(canon)) return args;
  const rest = args.slice(1), names = flip(FLAG_ALIASES);
  const { words: [first, second], flags, cut } = scanArgs(canon, rest);
  const out = rest.slice(0, cut);
  if (first !== undefined) {
    const sub = canonSub(canon, rest[first]);
    out[first] = pick(flip(pick(SUB_ALIASES, canon) ?? {}), sub) ?? rest[first];
    if (canon === 'help') out[first] = pick(flip(COMMAND_ALIASES), canonCommand(rest[first])) ?? rest[first];
    if (second !== undefined) out[second] = pick(flip(pick(pick(WORD_ALIASES, canon), sub) ?? {}), canonWord(canon, sub, rest[second])) ?? rest[second];
  }
  for (const { name, value, glued } of flags) {
    if (!pick(names, name)) continue;
    out.push(...(glued ? [`--${names[name]}=${value}`] : value === true ? [`--${names[name]}`] : [`--${names[name]}`, value]));
  }
  return [old, ...out, ...rest.slice(cut)];
}

// Bir bayrağın eski ve yeni adı farklı değerlerle verildiyse hangisinin geçerli olduğu bilinemez.
export const flagConflicts = (opts) => Object.entries(FLAG_ALIASES)
  .filter(([a, b]) => opts[a] !== undefined && opts[b] !== undefined && opts[a] !== opts[b]).map(([a, b]) => `--${a} ve --${b}`);

// parseArgs çıktısındaki alt komutu ve bayrakları kanoniğe çevirir (yerinde değil, kopya döner).
export function normalizeOpts(canon, opts) {
  const o = { ...opts, _: [...(opts._ ?? [])] };
  if (o._.length) o._[0] = canonSub(canon, o._[0]);
  for (const [a, b] of Object.entries(FLAG_ALIASES)) {
    if (o[a] !== undefined && o[b] === undefined) { o[b] = o[a]; delete o[a]; }
  }
  // 0.63.1 ve öncesinde bağlanan thin projelerin AGENTS.md'si `checkpoint -m` öğretir; git alışkanlığı da budur.
  if (canon === 'checkpoint' && o.m !== undefined && o.message === undefined) { o.message = o.m; delete o.m; }
  // checkpoint'in `--session-id`si session'da da geçer; `sync --check` CI alışkanlığıyla yazılır ve yazmamalıdır.
  if (canon === 'session' && o['session-id'] !== undefined && o.id === undefined) { o.id = o['session-id']; delete o['session-id']; }
  if (canon === 'sync' && o.check !== undefined) { o['dry-run'] ??= true; delete o.check; }
  return o;
}
