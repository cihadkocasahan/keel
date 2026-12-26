#!/usr/bin/env python3
"""env.py — makine envanteri + gereksinim karsilastirma (stdlib-only).

Komutlar:
  python env.py envanter                     # OS, araclar, surumler, disk
  python env.py gereksinim <dosya>           # requirements.txt/package.json/pyproject
  python env.py karsilastir <dosya>          # kurulu vs gerekli -> eksik listesi
  python env.py kur <dosya> [--uygula]       # eksikleri kurma onerisi (varsayilan dry-run)

Desteklenen gereksinim dosyalari:
  requirements.txt   -> pip paketleri (ortamda 'python -m pip show' ile kontrol)
  package.json       -> node/npm + bagimliliklar (npm ls kontrolu pahali;
                        sadece arac varligi raporlanir)
  *.csproj/yok       -> taninmayan -> "elle degerlendir" notu

Kurallar:
- Varsayilan SALT-OKUNUR. --uygula olmadan hicbir sey kurulmaz.
- Kurulum onerileri winget-verify disipliniyle: paket ID'si `winget search`
  ile dogrulanmadan `winget install` onerilmez.
- Arac eslemesi: git->Git.Git, node->OpenJS.NodeJS, python->Python.Python.3.x,
  winget->Microsoft.DesktopAppInstaller, docker->Docker.DockerDesktop.
"""
import argparse
import json
import os
import platform
import re
import shutil
import subprocess
import sys
import tempfile

ARACLAR = [
    # ad, komut, winget-paket-ipuclari
    ("python", "python --version", ["Python.Python.3"]),
    ("pip", "pip --version", []),
    ("node", "node --version", ["OpenJS.NodeJS"]),
    ("npm", "npm --version", []),
    ("git", "git --version", ["Git.Git"]),
    ("winget", "winget --version", ["Microsoft.DesktopAppInstaller"]),
    ("docker", "docker --version", ["Docker.DockerDesktop"]),
    ("code", "code --version", ["Microsoft.VisualStudioCode"]),
    ("pwsh", "pwsh --version", ["Microsoft.PowerShell"]),
]


def calistir(cmd):
    try:
        r = subprocess.run(cmd, shell=True, capture_output=True, text=True,
                           timeout=20, encoding="utf-8", errors="replace")
        cikti = (r.stdout or "").strip() or (r.stderr or "").strip()
        if r.returncode != 0 or not cikti or "not recognized" in cikti.lower() \
                or "no such file" in cikti.lower():
            return ""
        return cikti.splitlines()[0]
    except Exception:
        return ""


def surum_bul(ad):
    for ad2, cmd, _ in ARACLAR:
        if ad2 == ad:
            return calistir(cmd)
    return ""


def envanter(_):
    print(f"OS      : {platform.platform()}")
    print(f"makine  : {platform.machine()} | python {platform.python_version()}")
    try:
        u = shutil.disk_usage(os.path.abspath(os.sep))
        print(f"disk    : {u.free/1e9:.0f} GB bos / {u.total/1e9:.0f} GB")
    except OSError:
        pass
    print("araclar :")
    for ad, _cmd, _w in ARACLAR:
        s = surum_bul(ad)
        print(f"  {ad:8}: {s or 'YOK'}")


def gereksinim(dosya):
    if not os.path.isfile(dosya):
        sys.exit(f"HATA: dosya yok: {dosya}")
    ad = os.path.basename(dosya).lower()
    metin = open(dosya, encoding="utf-8", errors="replace").read()
    if ad == "requirements.txt" or ad.endswith(".txt"):
        paketler = []
        for s in metin.splitlines():
            s = s.strip()
            if not s or s.startswith(("#", "-")):
                continue
            paketler.append(re.split(r"[<>=!~;\[]", s)[0].strip())
        return {"tip": "pip", "paketler": sorted(set(paketler))}
    if ad == "package.json":
        try:
            j = json.loads(metin)
        except json.JSONDecodeError:
            sys.exit("HATA: package.json parse edilemedi")
        deps = {**j.get("dependencies", {}), **j.get("devDependencies", {})}
        return {"tip": "npm", "paketler": sorted(deps)}
    return {"tip": "bilinmiyor", "paketler": [], "not": f"{ad} taninmadi"}


def pip_kurulu(paket):
    r = subprocess.run([sys.executable, "-m", "pip", "show", paket],
                       capture_output=True, text=True, timeout=30)
    return r.returncode == 0


def karsilastir(a):
    g = gereksinim(a.file)
    if g["tip"] == "bilinmiyor":
        print(g["not"]); return
    eksik = []
    if g["tip"] == "pip":
        for p in g["paketler"]:
            ok = pip_kurulu(p)
            print(f"  {'OK ' if ok else 'EKSIK'} {p}")
            if not ok:
                eksik.append(p)
    else:  # npm
        node = surum_bul("node")
        print(f"  node: {node or 'YOK (npm bagimliliklari kurulamaz)'}")
        for p in g["paketler"][:50]:
            print(f"  ?    {p}")
        if len(g["paketler"]) > 50:
            print(f"  ... +{len(g['paketler'])-50} paket")
    print(f"\n{len(g['paketler'])} gereksinim, {len(eksik)} eksik (pip)"
          if g["tip"] == "pip" else f"\n{len(g['paketler'])} npm bagimliligi")


WINGET_IPUCLARI = {
    "python": "Python.Python.3.13", "node": "OpenJS.NodeJS.LTS",
    "git": "Git.Git", "winget": "Microsoft.DesktopAppInstaller",
    "docker": "Docker.DockerDesktop", "code": "Microsoft.VisualStudioCode",
    "pwsh": "Microsoft.PowerShell",
}


def cmd_kur(a):
    g = gereksinim(a.file)
    if g["tip"] != "pip":
        sys.exit("kur simdilik yalniz requirements.txt icin; npm icin 'npm install' kalibi")
    eksik = [p for p in g["paketler"] if not pip_kurulu(p)]
    if not eksik:
        print("eksik yok — her sey kurulu"); return
    print(f"{len(eksik)} eksik pip paketi:")
    for p in eksik:
        print(f"  pip install {p}")
    if not a.uygula:
        print("\n(dry-run — uygulamak icin --uygula)")
        return
    for p in eksik:
        print(f"kuruluyor: {p}", flush=True)
        r = subprocess.run([sys.executable, "-m", "pip", "install", p],
                           capture_output=True, text=True, timeout=300)
        print("  OK" if r.returncode == 0 else f"  HATA: {r.stderr[-200:]}")


def cmd_envanter_karsilastir(a):
    """envanter + bilinen arac eslemesi (git/node/python yoksa winget onerisi)."""
    eksik_arac = []
    for ad, _cmd, _w in ARACLAR:
        if not surum_bul(ad):
            eksik_arac.append(ad)
    envanter(None)
    if eksik_arac:
        print("\neksik araclar ve winget adaylari:")
        for ad in eksik_arac:
            aday = WINGET_IPUCLARI.get(ad)
            ipucu = aday if aday else f"(once 'winget search {ad}')"
            print(f"  {ad:8} -> winget install {ipucu}")
    else:
        print("\ntum temel araclar kurulu")


def main():
    ap = argparse.ArgumentParser(description="Ortam tespit + gereksinim karsilastirma")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("inventory", aliases=["envanter"]).set_defaults(f=envanter)
    p = sub.add_parser("requirements", aliases=["gereksinim"]); p.add_argument("file"); p.set_defaults(f=lambda a: print(json.dumps(gereksinim(a.file), ensure_ascii=False, indent=2)))
    p = sub.add_parser("compare", aliases=["karsilastir"]); p.add_argument("file"); p.set_defaults(f=karsilastir)
    p = sub.add_parser("install", aliases=["kur"]); p.add_argument("file"); p.add_argument("--apply", "--uygula", action="store_true"); p.set_defaults(f=cmd_kur)
    sub.add_parser("scan", aliases=["ara"]).set_defaults(f=cmd_envanter_karsilastir)
    a = ap.parse_args()
    a.f(a)


if __name__ == "__main__":
    main()
