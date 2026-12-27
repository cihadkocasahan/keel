// workspace.mjs — ajan çalışma alanı `.agentwork/` (keel ve her projede aynı ad, aynı iç düzen; git dışı).
// Keel’in ve projelerin bütün geçici, yerel ve arşiv işi buraya gider; ürün kodu ve keel dosyaları buraya girmez.
//   memory/         yerel bellek notları (checkpoint, memory-sink)
//   worktrees/      paralel oturum çalışma ağaçları (ADR 0025)
//   workflow-runs/  iş akışı kayıtları (workflow.mjs)
//   archive/        yükseltmede ezilen ya da Keel’den kalkan dosyalar (sürüm başına klasör, ARCHIVE.md listesi)
//   ref/            kullanıcının verdiği referans malzeme (dış repo kopyası, örnek çıktı)
//   chats/          sohbet dökümleri (chat.mjs, ADR 0036); yalnız bu bilgisayarda
//   tmp/            ara derleme, deneme çıktısı; silinebilir
// Buraya konmaz: sır, token, parola; gerçek kişisel veri (yeri projenin git dışı `.local/` klasörü).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { stateRootFor } from './harness.mjs';

export const AGENTWORK = '.agentwork';
// Eski ad (keel < 0.43.0). Göç (migrations/0.43.0.mjs) klasörü yeni ada taşır; taramalar ikisini de atlar.
export const LEGACY_WORKDIR = '.zwork';
export const WORK_DIRS = Object.freeze({
  memory: 'memory',
  worktrees: 'worktrees',
  workflowRuns: 'workflow-runs',
  archive: 'archive',
  ref: 'ref',
  chats: 'chats',
  tmp: 'tmp',
});

// Kökten `.agentwork/<alt>/...` mutlak yolu. Harness (thin/attached) projelerinde stateRoot (~/.keel/workspaces/<id>) kullanılır.
export function workPath(root, key, ...rest) {
  const base = stateRootFor(root);
  if (!key) return path.join(base, AGENTWORK, ...rest);
  const sub = WORK_DIRS[key];
  if (!sub) throw new Error(`.agentwork alt klasörü tanımsız: ${key} (izinli: ${Object.keys(WORK_DIRS).join(', ')})`);
  return path.join(base, AGENTWORK, sub, ...rest);
}

// Kök-göreli POSIX biçimi (rapor ve doküman için).
export const workRel = (key, ...rest) => [AGENTWORK, WORK_DIRS[key], ...rest].filter(Boolean).join('/');

export const WORKSPACE_README = `# .agentwork — ajan çalışma alanı

Bu klasör keel tarafından yönetilir, git dışıdır ve her projede aynı düzendedir.

| Klasör | İçerik |
|---|---|
| \`memory/\` | Yerel bellek notları (checkpoint) |
| \`worktrees/\` | Paralel oturum çalışma ağaçları |
| \`workflow-runs/\` | İş akışı kayıtları |
| \`archive/\` | Yükseltmede ezilen ya da elle değiştirilmişken Keel’den kalkan dosyalar; en fazla son 3 yükseltme arşivi tutulur, eskiler otomatik silinir |
| \`ref/\` | Kullanıcının verdiği referans malzeme |
| \`chats/\` | Sohbet dökümleri; özetleri docs/chats altında |
| \`tmp/\` | Ara derleme ve deneme çıktısı; silinebilir |

Buraya sır, token, parola ve gerçek kişisel veri konmaz. Kişisel veri projenin git dışı \`.local/\` klasöründe durur.
Bu dosyayı elle değiştirme; keel her yükseltmede yeniden yazar.
`;

// README'yi yazar (yoksa ya da farklıysa). Klasörleri önceden açmaz; her komut kendi alt klasörünü gerektiğinde açar.
export function ensureWorkspace(root, { dryRun = false } = {}) {
  const file = path.join(root, AGENTWORK, 'README.md');
  const cur = existsSync(file) ? readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : null;
  if (cur === WORKSPACE_README) return false;
  if (!dryRun) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, WORKSPACE_README);
  }
  return true;
}
