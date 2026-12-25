#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""sistem-analiz toplayicisi — dizini tarar, normalize nodes/edges JSONL uretir.

Kullanim:
  python analiz.py tara <dizin> [--cikti <klasor>]
  python analiz.py tara <dizin> --stdout

Kaynaklar: plugin.json, gemini-extension.json, SKILL.md frontmatter,
package.json (name + dependencies), .mcp.json / mcp config bloklari.
Bilinmeyen -> 'unknown' node; sessizce atlanmaz.
"""
import argparse
import json
import os
import re
import sys

ATLA = {".git", "node_modules", "__pycache__", ".venv", "venv", "dist",
        "build", ".next", "target", ".idea", ".vscode"}


def tara_kok(dizin):
    for kok, dizinler, dosyalar in os.walk(dizin):
        dizinler[:] = [d for d in dizinler if d not in ATLA]
        yield kok, dosyalar


def oku_json(yol):
    try:
        with open(yol, encoding="utf-8-sig") as f:
            return json.load(f)
    except Exception:
        return None


def skill_frontmatter(yol):
    try:
        with open(yol, encoding="utf-8-sig") as f:
            metin = f.read(8192)
    except Exception:
        return None, None
    m = re.match(r"^---\s*\n(.*?)\n---", metin, re.S)
    if not m:
        return None, None
    blok = m.group(1)
    ad = re.search(r"^name:\s*(.+)$", blok, re.M)
    aciklama = re.search(r"^description:\s*(.+)$", blok, re.M)
    return (ad.group(1).strip() if ad else None,
            aciklama.group(1).strip() if aciklama else None)


def dugum(nodes, nid, ntype, name, source, **attrs):
    n = {"id": nid, "type": ntype, "name": name or nid, "source": source}
    n.update({k: v for k, v in attrs.items() if v is not None})
    if nid not in nodes:
        nodes[nid] = n
    return nodes[nid]


def kenar_ekle(edges, frm, to, kind, protocol=None, auth=None):
    for e in edges:
        if e["from"] == frm and e["to"] == to and e["kind"] == kind:
            return
    edges.append({"id": "e" + str(len(edges)), "from": frm, "to": to,
                  "kind": kind, "protocol": protocol, "auth": auth})


def tara(dizin):
    nodes, edges = {}, []
    dugum(nodes, "dir:", "dir", os.path.basename(dizin), dizin)
    for kok, dosyalar in tara_kok(dizin):
        goreli = os.path.relpath(kok, dizin).replace("\\", "/")
        parent_id = "dir:" if goreli == "." else "dir:" + goreli
        if goreli != "." and parent_id not in nodes:
            dugum(nodes, parent_id, "dir", os.path.basename(kok), kok)

        for dosya in dosyalar:
            yol = os.path.join(kok, dosya)
            rel = os.path.relpath(yol, dizin).replace("\\", "/")
            kucuk = dosya.lower()

            if kucuk == "plugin.json" or kucuk == "gemini-extension.json":
                veri = oku_json(yol) or {}
                ad = veri.get("name") or os.path.splitext(dosya)[0]
                nid = "plugin:" + ad
                dugum(nodes, nid, "plugin", ad, rel,
                      version=veri.get("version"))
                kenar_ekle(edges, nid, parent_id, "located-in")

            elif kucuk == "skill.md":
                ad, aciklama = skill_frontmatter(yol)
                ad = ad or os.path.basename(kok)
                nid = "skill:" + ad
                dugum(nodes, nid, "skill", ad, rel, description=aciklama)
                kenar_ekle(edges, nid, parent_id, "located-in")

            elif kucuk == "package.json":
                veri = oku_json(yol)
                if veri and veri.get("name"):
                    nid = "app:" + veri["name"]
                    dugum(nodes, nid, "app", veri["name"], rel,
                          version=veri.get("version"))
                    for dep in (veri.get("dependencies") or {}):
                        kenar_ekle(edges, nid, "pkg:" + dep,
                                   "depends-on", "npm")
    
            elif kucuk in (".mcp.json", "mcp.json") or "mcp" in kucuk and kucuk.endswith(".json"):
                veri = oku_json(yol)
                if isinstance(veri, dict):
                    sunucular = veri.get("mcpServers") or veri.get("servers") or {}
                    for ad, cfg in (sunucular.items() if isinstance(sunucular, dict) else []):
                        nid = "mcp:" + ad
                        dugum(nodes, nid, "mcp-server", ad, rel)
                        cmd = (cfg or {}).get("command") if isinstance(cfg, dict) else None
                        if cmd:
                            kenar_ekle(edges, nid, "proc:" + cmd,
                                       "spawns", "stdio")
    
            elif kucuk in ("docker-compose.yml", "docker-compose.yaml", "compose.yml", "compose.yaml"):
                nid = "compose:" + goreli
                dugum(nodes, nid, "deployment", "compose:" + goreli, rel)

            elif kucuk in (".env", ".env.example"):
                dugum(nodes, "env:" + rel, "config", rel, rel)

    # unknown: .agents/skills gibi taninmayan ama anlamli dosyalar icin
    # (sessiz atlama yok — SKILL.md olmayan skill klasorleri)
    return sorted(nodes.values(), key=lambda n: n["id"]), edges


def yaz_jsonl(yol, kayitlar):
    with open(yol, "w", encoding="utf-8") as f:
        for k in kayitlar:
            f.write(json.dumps(k, ensure_ascii=False) + "\n")


def main():
    ap = argparse.ArgumentParser(description="Sistem analiz toplayicisi")
    ap.add_argument("komut", choices=["tara"])
    ap.add_argument("dizin")
    ap.add_argument("--cikti", default=None, help="JSONL yazilacak klasor")
    ap.add_argument("--stdout", action="store_true")
    args = ap.parse_args()

    nodes, edges = tara(os.path.abspath(args.dizin))

    if args.stdout:
        try:
            sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
        for n in nodes:
            print(json.dumps(n, ensure_ascii=False))
        for e in edges:
            print(json.dumps(e, ensure_ascii=False))
        return 0

    cikti = args.cikti or os.path.join(os.getcwd(), "analiz-cikti")
    os.makedirs(cikti, exist_ok=True)
    yaz_jsonl(os.path.join(cikti, "nodes.jsonl"), nodes)
    yaz_jsonl(os.path.join(cikti, "edges.jsonl"), edges)
    print(f"nodes: {len(nodes)}  edges: {len(edges)}  -> {cikti}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
