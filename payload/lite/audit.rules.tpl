# audit.rules (lite profil) - node .agents/bin/keel.mjs verify tarafindan uygulanir
# Kapsam: icerik denetimleri (links, placeholders, i18n) .gitignore ve
# .agents/verify.ignore'da yazili dizinleri atlar; boylece vendored klonlar,
# derleme ciktilari ve dagitim/icerik paketleri gurultu uretmez.
R01	FAIL	file-exists	AGENTS.md		Ajan giris sozlesmesi (AGENTS.md) yok.
R02	FAIL	file-exists	CONTEXT.md		Canli durum dosyasi (CONTEXT.md) yok.
R03	FAIL	file-exists	.agents/workflows/lifecycle.md		Is akisi dosyasi yok.
R04	FAIL	file-exists	.agents/rules/terminology.md		Terim sozlugu yok.
R05	FAIL	heading-exists	AGENTS.md	## 2. Değişmez kurallar	AGENTS.md icinde degismez kurallar bolumu yok.
R06	FAIL	heading-exists	AGENTS.md	## 3. Komutlar	AGENTS.md icinde komutlar bolumu yok.
R07	FAIL	heading-exists	AGENTS.md	## 6. Bitirme kriteri	AGENTS.md icinde bitirme kriteri bolumu yok.
R08	FAIL	placeholders	.		Uretilen dokumanda cozulmemis placeholder kaldi.
R09	FAIL	links	.		Kirik goreli markdown linki var.
R11	WARN	heading-exists	CONTEXT.md	Son güncelleme:	CONTEXT.md icinde tazelik damgasi yok.
R15	WARN	manifest	.		Kimlik karti (agent.config.json) yok veya tutarsiz.
R22	FAIL	file-exists	INDEX.md		Makine uretimi dizin yok; node .agents/bin/keel.mjs index calistir.
R25	FAIL	ref-integrity	.		Referans butunlugu bozuk: manifest ciktisi veya git hook hedefi eksik.
R30	FAIL	file-exists	.agents/claims.md		Paralel oturum sahiplenme dosyasi (.agents/claims.md) yok.
R31	FAIL	file-exists	.agents/adapters/README.md		Evrensel agent adaptor dizini (.agents/adapters/README.md) yok.
R26	WARN	max-lines	CONTEXT.md	60	tarihceyi docs/handoffs/ altina tasi.
R27	WARN	max-lines	AGENTS.md	160	detayi skill veya ADR'ye bol.
R32	FAIL	generated-integrity	AGENTS.md,CONTEXT.md,CHANGELOG.md		Uretilen dosyada kacis bozulmasi (kontrol karakteri / acilmamis degisken); node <Keel>/scripts/keel.mjs init ile yeniden uret.
R33	FAIL	path-refs	AGENTS.md,CONTEXT.md,docs/handoff.md,.agents/workflows,.agents/adapters,.agents/rules,skills,teams	.agents/sessions.json,.agents/logs/,.agents/keel-alignment.json,.agents/kit-alignment.json,.agents/keel.lock.json,.agents/kit.lock.json,.agents/skills,.claude/skills,.kiro/skills,docs/handoffs/,docs/chats/,docs/sohbet/,tools/,.agents/project-workflow.json,research/,specs/,.agents/queue.md,.agents/toolbox.json,docs/decisions.md,.agentwork/,.agents/graph.json,.agents/encoding-baseline.json	Ajanin okudugu metin var olmayan yola yonlendiriyor; yolu duzelt veya metni kaldir.
R34	WARN	branch-strategy			Dal stratejisi (agent.config.json -> branchStrategy) depo dallariyla uyusmuyor; AGENTS.md Dal stratejisi kuralina bak.
R35	FAIL	link-graph	.		Bag haritasi: olmayan kimlige bag var (ADR 0029); kaynagi (queue refs, @id:REFS, SCOPE) duzelt, sonra node .agents/bin/keel.mjs graph.
R36	FAIL	encoding	.		Kodlama bozuk (ADR 0030): dosyayi UTF-8 olarak yeniden yaz, cift kodlanmis metni dogrusuyla degistir; .ps1 icin node .agents/bin/keel.mjs encoding --fix-bom.
R38	WARN	i18n	.		i18n altyapisi varken UI kaynaklarinda sabit metin var; ceviri anahtarina tasi.
R39	WARN	heading-exists	README.md	Getting Started	README'de standart 'Getting Started' bölümü yok; readme şemasıyla üret (node .agents/bin/keel.mjs ask readme).
R40	WARN	heading-exists	README.md	Documentation	README'de standart 'Documentation' bölümü yok; readme şemasıyla üret (node .agents/bin/keel.mjs ask readme).
