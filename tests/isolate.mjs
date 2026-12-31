// Testler deneme kimliğiyle commit atar; bu makinedeki kayıtlı kimlik (committer) onları durdurmasın.
import os from 'node:os';
import path from 'node:path';
process.env.KEEL_CONFIG ??= path.join(os.tmpdir(), 'keel-test-config-yok', 'config.json');
// Alt süreçler gerçek genel gitconfig'i okumasın: makine kaydı yokken ensureMachineCommitter
// global kimliği paylaşılan sahte KEEL_CONFIG'e yazıp sonraki test dosyalarını yabancı-kimlikle bozuyordu.
process.env.GIT_CONFIG_GLOBAL ??= path.join(os.tmpdir(), 'keel-test-config-yok', 'gitconfig-bos');
process.env.GIT_CONFIG_NOSYSTEM ??= '1';
// commit sonrası arka plan bakımı .git/objects/maintenance.lock açıp siler; o anda kopyalanan
// deneme projesi ENOENT ile düşerdi (tests/template.mjs). Denemelerde bakım kapalıdır.
if (!process.env.GIT_CONFIG_COUNT) Object.assign(process.env, {
  GIT_CONFIG_COUNT: '2', GIT_CONFIG_KEY_0: 'gc.auto', GIT_CONFIG_VALUE_0: '0', GIT_CONFIG_KEY_1: 'maintenance.auto', GIT_CONFIG_VALUE_1: 'false',
});
// Deneme commit'i kullanıcının mem0 belleğine yazılmasın.
process.env.KEEL_MEM0 = '0';
// Testlerin açtığı keel.mjs süreçleri iç çağrı saysın: kökün gerçek .agentwork/bag.json dosyasına
// komut izi yazılmasın (Q-047). baglar.test.mjs bağın kendisini ölçer, bu dosyayı içe aktarmaz.
process.env.KEEL_BAG_IC = '1';
// Testi koşan ajanın kendi oturumu deneme projesine sızmasın: sohbet kaynağı ve araç tanıma bu değişkenlere bakar.
for (const k of ['CLAUDECODE', 'CLAUDE_CODE_SESSION_ID', 'CLAUDE_CODE_ENTRYPOINT', 'AI_AGENT', 'DEVIN_PROJECT_DIR', 'CURSOR_TRACE_ID', 'CURSOR_AGENT', 'WINDSURF_CSRF_TOKEN', 'GEMINI_CLI', 'CODEX_CI', 'CODEX_THREAD_ID', 'COPILOT_AGENT', 'AIDER']) delete process.env[k];
