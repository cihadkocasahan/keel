// aliases.mjs — komut adlarının Türkçe→İngilizce takma ad katmanı (Q-057).
// Kanonik adlar İngilizce; Türkçe adlar eski projelerin ve alışkanlığın çağrılarını
// kırmadan çalışmaya devam eder. Yalnız çağrı yüzeyinde eşleme yapılır; lib'ler
// kendi içlerinde iki adı da kabul eder.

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
  step: { onayla: 'approve', devral: 'takeover', uygula: 'apply', kos: 'run', gizli: 'secrets' },
  chat: { kaydet: 'save', yeni: 'new', islendi: 'processed' },
  capability: { karar: 'decide', ekle: 'add', alan: 'field', ekosistem: 'ecosystem', arac: 'tool', dene: 'try', tara: 'scan' },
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
};

// Komut adını kanoniğe çevirir; bilinmeyen ad aynen döner.
export const canonCommand = (name) => COMMAND_ALIASES[String(name).toLowerCase()] ?? String(name).toLowerCase();

// parseArgs çıktısındaki alt komutu ve bayrakları kanoniğe çevirir (yerinde değil, kopya döner).
export function normalizeOpts(canon, opts) {
  const o = { ...opts, _: [...(opts._ ?? [])] };
  const sub = SUB_ALIASES[canon];
  if (sub && o._.length) {
    const k = String(o._[0]).toLowerCase();
    if (sub[k]) o._[0] = sub[k];
  }
  for (const [a, b] of Object.entries(FLAG_ALIASES)) {
    if (o[a] !== undefined && o[b] === undefined) { o[b] = o[a]; delete o[a]; }
  }
  return o;
}
