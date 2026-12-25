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
export const canonCommand = (name) => COMMAND_ALIASES[String(name).toLowerCase()] ?? String(name).toLowerCase();

// Alt komutu kanoniğe çevirir; bilinmeyen ad aynen döner.
export const canonSub = (canon, sub) => SUB_ALIASES[canon]?.[String(sub).toLowerCase()] ?? String(sub);

// Ters yön: global `keel` komutu, bu katmanı taşımayan eski (<= 0.52.0) proje kopyasına eski adlarla konuşur.
// Bayrağın iki adı da geçer; eski kopya bilmediğini yok sayar. `--` sonrasına dokunulmaz.
const flip = (map) => Object.fromEntries(Object.entries(map).map(([a, b]) => [b, a]));
export function legacyArgs(args) {
  const canon = canonCommand(args[0] ?? '');
  const old = flip(COMMAND_ALIASES)[canon] ?? canon;
  if (old === canon && !['sprint', 'committer', 'checkpoint', 'linux', 'help'].includes(canon)) return args;
  const subs = flip(SUB_ALIASES[canon] ?? {}), flags = flip(FLAG_ALIASES);
  const cut = args.indexOf('--');
  const own = args.slice(1, cut < 0 ? undefined : cut), tail = cut < 0 ? [] : args.slice(cut);
  if (own.length && subs[own[0]]) own[0] = subs[own[0]];
  if (canon === 'help' && own.length) own[0] = flip(COMMAND_ALIASES)[own[0]] ?? own[0];
  const extra = [];
  own.forEach((x, i) => {
    const m = /^--([a-z][\w-]*)(=[\s\S]*)?$/i.exec(x);
    const f = m && flags[m[1].toLowerCase()];
    if (!f) return;
    const value = own[i + 1];
    if (m[2]) extra.push(`--${f}${m[2]}`);
    else extra.push(`--${f}`, ...(value !== undefined && !value.startsWith('-') ? [value] : []));
  });
  return [old, ...own, ...extra, ...tail];
}

// parseArgs çıktısındaki alt komutu ve bayrakları kanoniğe çevirir (yerinde değil, kopya döner).
export function normalizeOpts(canon, opts) {
  const o = { ...opts, _: [...(opts._ ?? [])] };
  if (o._.length) o._[0] = canonSub(canon, o._[0]);
  for (const [a, b] of Object.entries(FLAG_ALIASES)) {
    if (o[a] !== undefined && o[b] === undefined) { o[b] = o[a]; delete o[a]; }
  }
  return o;
}
