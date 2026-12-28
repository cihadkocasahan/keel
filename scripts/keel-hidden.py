# keel-hidden.py — keel hook komutlarını konsol penceresi açmadan çalıştırır.
#
# Ajan host'ları (Devin, Claude Code, Codex) hook komutlarını Windows'ta görünür
# konsolla spawn eder; node/cmd.exe konsol uygulaması olduğu için her hook
# ateşlemesinde bir cmd penceresi belirir. pythonw.exe GUI alt sistemindedir
# (konsol ayrılmaz) ve çocuk node süreci CREATE_NO_WINDOW ile başlatılır.
#
# stdin (hook JSON payload'ı) ve stdout (hook kontrol çıktısı, ör. SessionStart
# açılış raporu) olduğu gibi iletilir; stderr düşürülür. Herhangi bir hata
# ajan turunu asla bloklamaz (çıkış 0).
#
# Kullanım (hooks yapılandırmasında):
#   "command": "pythonw \".agents/bin/keel-hidden.py\" open --hook"
#   "command": "pythonw \".agents/bin/keel-hidden.py\" chat hook --bg"

import json
import os
import shutil
import subprocess
import sys

CREATE_NO_WINDOW = 0x08000000


def _keel_mjs():
    # Betik her profilde keel.mjs ile aynı klasörde durur (scripts/ veya .agents/bin/);
    # önce kardeş dosya, sonra findKeel (util.mjs) ile aynı öncelik:
    # env değişkenleri -> makine yapılandırması -> npm-global.
    sibling = os.path.join(os.path.dirname(os.path.abspath(__file__)), "keel.mjs")
    if os.path.exists(sibling):
        return sibling
    candidates = []
    for var in ("KEEL_HOME", "KEEL_KIT_DIR", "AGENT_KIT_DIR"):
        v = os.environ.get(var, "").strip()
        if v:
            candidates.append(os.path.join(v, "scripts", "keel.mjs"))
    appdata = os.environ.get("APPDATA") or os.path.join(
        os.path.expanduser("~"), "AppData", "Roaming")
    cfg = os.path.join(appdata, "keel", "config.json")
    try:
        with open(cfg, "r", encoding="utf-8-sig") as f:
            data = json.load(f)
        kit = str(data.get("keelDir") or data.get("kitDir") or "").strip()
        if kit:
            candidates.append(os.path.join(kit, "scripts", "keel.mjs"))
    except Exception:
        pass
    candidates.append(os.path.join(
        appdata, "npm", "node_modules", "keel-kit", "scripts", "keel.mjs"))
    for c in candidates:
        if os.path.exists(c):
            return c
    return candidates[-1]


def _read_fd0():
    # pythonw'nin konsolu yoktur; pipe'tan gelen payload'ı fd 0'dan doğruca okunur.
    try:
        if os.isatty(0):
            return b""
    except OSError:
        return b""
    chunks = []
    while True:
        try:
            block = os.read(0, 65536)
        except OSError:
            break
        if not block:
            break
        chunks.append(block)
    return b"".join(chunks)


def main():
    payload = _read_fd0()
    args = [a for a in sys.argv[1:] if a]
    node = shutil.which("node") or "node"
    try:
        proc = subprocess.Popen(
            [node, _keel_mjs()] + args,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            creationflags=CREATE_NO_WINDOW,
            cwd=os.getcwd(),
            env=os.environ.copy(),
            close_fds=True,
        )
    except OSError:
        return 0  # başlatıcı hatası ajan turunu asla bloklamaz
    try:
        out, _ = proc.communicate(payload, timeout=90)
    except subprocess.TimeoutExpired:
        proc.kill()
        out, _ = proc.communicate()
    if out:
        try:
            os.write(1, out)
        except OSError:
            pass
    return 0  # hook hatası ajan turunu asla bloklamaz


if __name__ == "__main__":
    sys.exit(main())
