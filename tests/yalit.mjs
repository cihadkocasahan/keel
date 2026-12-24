// Testler deneme kimliğiyle commit atar; bu makinedeki kayıtlı kimlik (committer) onları durdurmasın.
import os from 'node:os';
import path from 'node:path';
process.env.KEEL_KIT_CONFIG ??= path.join(os.tmpdir(), 'keel-test-config-yok', 'config.json');
// Deneme commit'i kullanıcının mem0 belleğine yazılmasın.
process.env.KEEL_MEM0 = '0';
// Testlerin açtığı kit.mjs süreçleri iç çağrı saysın: kökün gerçek .agentwork/bag.json dosyasına
// komut izi yazılmasın (Q-047). baglar.test.mjs bağın kendisini ölçer, bu dosyayı içe aktarmaz.
process.env.KEEL_BAG_IC = '1';
