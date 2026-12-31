// keel-hidden.js — keel hook komutlarını konsol penceresi açmadan çalıştırır (JScript / wscript).
//
// Ajan host'ları (Devin, Claude Code, Codex) hook komutlarını Windows'ta görünür
// konsolla spawn eder; node/cmd.exe konsol uygulaması olduğu için her hook
// ateşlemesinde bir pencere belirir. wscript.exe GUI alt sistemindedir (konsol
// ayrılmaz) ve WshShell.Run(..., 0, true) çocuğu gizli pencereyle başlatır;
// Python gerekmez — Windows'ta her zaman bulunur.
//
// stdin/stdout WshExec boru hattıyla DEĞİL dosyaya yönlendirmeyle iletilir:
// Exec.StdOut'u süreç bitene dek okuyamadığımız için pipe buffer'ı aşan
// çıktıda deadlock olur (keel open raporu ~5KB'ta node'u 85sn bloke ederdi).
// cmd /c içinde <girdi >çıktı 2>hata yönlendirmesi bunu tümüyle kaldırır.
//
// Çıktı WScript.StdOut.Write ile geri yazılır; bu API metni konsol OEM
// kodlamasıyla (ör. CP857) kodlar — ASCII dışı baytlar bozulur. Bu yüzden
// çocuk sürece KEEL_ASCII_OUT=1 verilir: keel hook JSON'unu \uXXXX kaçışlı
// saf-ASCII basar (geçerli JSON, host aynı şekilde ayrıştırır). Düz metin
// raporda Türkçe harfler CP857'de korunur, simgeler (→ · —) bozulabilir.
//
// Kullanım (hooks yapılandırmasında):
//   "command": "wscript \".agents/bin/keel-hidden.js\" open --hook"
//   "command": "wscript \".agents/bin/keel-hidden.js\" chat hook --bg"
//
// Herhangi bir hata ajan turunu asla bloklamaz (çıkış 0). stderr düşürülür
// (pythonw sürümüyle aynı davranış).

function keelMjsPath() {
    // Önce kardeş dosya (scripts/ veya .agents/bin/ içinde keel.mjs), sonra
    // util.mjs findKeel ile aynı öncelik: KEEL_HOME -> makine config -> npm-global.
    var fso = new ActiveXObject("Scripting.FileSystemObject");
    var self = fso.GetParentFolderName(WScript.ScriptFullName);
    var sibling = self + "\\keel.mjs";
    if (fso.FileExists(sibling)) return sibling;

    var candidates = [];
    var keelHome = "";
    try { keelHome = fso.GetEnvironmentVariable("KEEL_HOME"); } catch (e) {}
    if (keelHome) candidates.push(keelHome + "\\scripts\\keel.mjs");

    try {
        var appdata = fso.GetEnvironmentVariable("APPDATA");
        var cfg = appdata + "\\keel\\config.json";
        if (fso.FileExists(cfg)) {
            var text = "";
            var ts = fso.OpenTextFile(cfg, 1); // ForReading
            text = ts.ReadAll();
            ts.Close();
            var m = /"keelDir"\s*:\s*"([^"]+)"/.exec(text) || /"kitDir"\s*:\s*"([^"]+)"/.exec(text);
            if (m) {
                var kit = m[1].replace(/\//g, "\\").replace(/\\+$/, "");
                candidates.push(kit + "\\scripts\\keel.mjs");
            }
        }
    } catch (e) {}

    try {
        var appdata2 = fso.GetEnvironmentVariable("APPDATA");
        candidates.push(appdata2 + "\\npm\\node_modules\\keel-kit\\scripts\\keel.mjs");
    } catch (e) {}

    for (var i = 0; i < candidates.length; i++) {
        if (fso.FileExists(candidates[i])) return candidates[i];
    }
    return candidates.length ? candidates[candidates.length - 1] : "keel.mjs";
}

function tempDir() {
    var sh = new ActiveXObject("WScript.Shell");
    return sh.ExpandEnvironmentStrings("%TEMP%");
}

// ADODB.Stream UTF-8 yazar/okur (TextStream UTF-8 desteklemez).
function writeUtf8(file, text) {
    var stm = new ActiveXObject("ADODB.Stream");
    stm.Type = 2; // adTypeText
    stm.Charset = "utf-8";
    stm.Open();
    stm.WriteText(text);
    stm.SaveToFile(file, 2); // adSaveCreateOverWrite
    stm.Close();
}

function readUtf8(file) {
    var stm = new ActiveXObject("ADODB.Stream");
    stm.Type = 2;
    stm.Charset = "utf-8";
    stm.Open();
    stm.LoadFromFile(file);
    var text = stm.ReadText(-1); // adReadAll
    stm.Close();
    return text;
}

function main() {
    var fso = new ActiveXObject("Scripting.FileSystemObject");
    var sh = new ActiveXObject("WScript.Shell");

    var payload = "";
    try { payload = WScript.StdIn.ReadAll(); } catch (e) { payload = ""; }

    var args = [];
    for (var i = 0; i < WScript.Arguments.Length; i++) args.push(WScript.Arguments.Item(i));

    // Çocuk süreç saf-ASCII hook çıktısı üretsin (StdOut.Write OEM kodlar).
    try { sh.Environment("PROCESS")("KEEL_ASCII_OUT") = "1"; } catch (e) {}

    var stamp = new Date().getTime() + "-" + Math.floor(Math.random() * 100000);
    var dir = tempDir();
    var inF = dir + "\\keel-hidden-" + stamp + ".in";
    var outF = dir + "\\keel-hidden-" + stamp + ".out";
    var errF = dir + "\\keel-hidden-" + stamp + ".err";

    var argStr = "";
    for (var j = 0; j < args.length; j++) argStr += " " + args[j];
    // cmd /c çift tırnak kuralı: dış tırnaklar soyulur, içteki yollar korunur.
    // Run(intWindowStyle=0): konsol çocuğu gizli başlar — flash yok.
    // bWaitOnReturn=true: hook bitene dek bekle.
    var cmdline = 'cmd /c ""node" "' + keelMjsPath() + '"' + argStr +
        ' < "' + inF + '" > "' + outF + '" 2> "' + errF + '""';

    try {
        writeUtf8(inF, payload);
        sh.Run(cmdline, 0, true);
    } catch (e) {
        // Başlatma hatası ajan turunu asla bloklamaz.
    } finally {
        try {
            if (fso.FileExists(outF)) {
                var out = readUtf8(outF);
                if (out) {
                    try { WScript.StdOut.Write(out); } catch (e2) {}
                }
            }
        } catch (e3) {}
        try { if (fso.FileExists(inF)) fso.DeleteFile(inF); } catch (e4) {}
        try { if (fso.FileExists(outF)) fso.DeleteFile(outF); } catch (e5) {}
        try { if (fso.FileExists(errF)) fso.DeleteFile(errF); } catch (e6) {}
    }
    WScript.Quit(0);
}

main();
