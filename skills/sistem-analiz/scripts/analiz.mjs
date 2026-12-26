#!/usr/bin/env node
// sistem-analiz toplayicisi — dizini tarar, normalize nodes/edges JSONL uretir.
//
// Kullanim:
//   node analiz.mjs tara <dizin> [--cikti <klasor>]
//   node analiz.mjs tara <dizin> --stdout
//
// Kaynaklar: plugin.json, gemini-extension.json, SKILL.md frontmatter,
// package.json (name + dependencies), .mcp.json / mcp config bloklari.
// Bilinmeyen -> 'unknown' node; sessizce atlanmaz.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, statSync } from "node:fs";
import path from "node:path";

const ATLA = new Set([".git", "node_modules", "__pycache__", ".venv", "venv",
  "dist", "build", ".next", "target", ".idea", ".vscode"]);

function* taraKok(dizin) {
  const yigin = [dizin];
  while (yigin.length) {
    const kok = yigin.pop();
    let girdiler;
    try { girdiler = readdirSync(kok, { withFileTypes: true }); }
    catch { continue; }
    const dosyalar = [];
    const altlar = [];
    for (const g of girdiler) {
      if (g.isDirectory()) {
        if (!ATLA.has(g.name)) altlar.push(path.join(kok, g.name));
      } else if (g.isFile()) {
        dosyalar.push(g.name);
      }
    }
    // os.walk DFS sirasi: ilk alt dizin once islenir.
    for (let i = altlar.length - 1; i >= 0; i--) yigin.push(altlar[i]);
    yield [kok, dosyalar];
  }
}

function okuJson(yol) {
  try { return JSON.parse(readFileSync(yol, "utf8")); }
  catch { return null; }
}

function skillFrontmatter(yol) {
  let metin;
  try { metin = readFileSync(yol, "utf8").slice(0, 8192); }
  catch { return [null, null]; }
  const m = metin.match(/^---\s*\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return [null, null];
  const blok = m[1];
  const ad = blok.match(/^name:\s*(.+)$/m);
  const aciklama = blok.match(/^description:\s*(.+)$/m);
  return [ad ? ad[1].trim() : null, aciklama ? aciklama[1].trim() : null];
}

const nodes = new Map();
const edges = [];

function dugum(nid, ntype, name, source, attrs = {}) {
  if (!nodes.has(nid)) {
    nodes.set(nid, { id: nid, type: ntype, name: name || nid, source, ...attrs });
  }
  return nodes.get(nid);
}

function kenarEkle(frm, to, kind, protocol = null, auth = null) {
  if (edges.some((e) => e.from === frm && e.to === to && e.kind === kind)) return;
  edges.push({ id: "e" + edges.length, from: frm, to: to, kind, protocol, auth });
}

function tara(dizin) {
  dugum("dir:", "dir", path.basename(dizin), dizin);
  const goreliKok = new Map();
  for (const [kok, dosyalar] of taraKok(dizin)) {
    const goreli = path.relative(dizin, kok).split(path.sep).join("/");
    const parentId = goreli === "" ? "dir:" : "dir:" + goreli;
    goreliKok.set(kok, parentId);
    if (goreli !== "" && !nodes.has(parentId)) {
      dugum(parentId, "dir", path.basename(kok), kok);
    }
    for (const dosya of dosyalar) {
      const yol = path.join(kok, dosya);
      const rel = path.relative(dizin, yol).split(path.sep).join("/");
      const kucuk = dosya.toLowerCase();
      const ust = goreliKok.get(kok);

      if (kucuk === "plugin.json" || kucuk === "gemini-extension.json") {
        const veri = okuJson(yol) || {};
        const ad = veri.name || path.basename(dosya, path.extname(dosya));
        const nid = "plugin:" + ad;
        dugum(nid, "plugin", ad, rel, { version: veri.version ?? undefined });
        kenarEkle(nid, ust, "located-in");
      } else if (kucuk === "skill.md") {
        const [ad0, aciklama] = skillFrontmatter(yol);
        const ad = ad0 || path.basename(kok);
        const nid = "skill:" + ad;
        dugum(nid, "skill", ad, rel, { description: aciklama ?? undefined });
        kenarEkle(nid, ust, "located-in");
      } else if (kucuk === "package.json") {
        const veri = okuJson(yol);
        if (veri && veri.name) {
          const nid = "app:" + veri.name;
          dugum(nid, "app", veri.name, rel, { version: veri.version ?? undefined });
          for (const dep of Object.keys(veri.dependencies || {})) {
            kenarEkle(nid, "pkg:" + dep, "depends-on", "npm");
          }
        }
      } else if (kucuk === ".mcp.json" || kucuk === "mcp.json" ||
                 (kucuk.includes("mcp") && kucuk.endsWith(".json"))) {
        const veri = okuJson(yol);
        if (veri && typeof veri === "object") {
          const sunucular = veri.mcpServers || veri.servers || {};
          if (sunucular && typeof sunucular === "object") {
            for (const [ad, cfg] of Object.entries(sunucular)) {
              const nid = "mcp:" + ad;
              dugum(nid, "mcp-server", ad, rel);
              const cmd = cfg && typeof cfg === "object" ? cfg.command : null;
              if (cmd) kenarEkle(nid, "proc:" + cmd, "spawns", "stdio");
            }
          }
        }
      } else if (["docker-compose.yml", "docker-compose.yaml",
                  "compose.yml", "compose.yaml"].includes(kucuk)) {
        dugum("compose:" + goreli, "deployment", "compose:" + goreli, rel);
      } else if (kucuk === ".env" || kucuk === ".env.example") {
        dugum("env:" + rel, "config", rel, rel);
      }
    }
  }
  return [[...nodes.values()].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0), edges];
}

// Python json.dumps(varsayilan) bicimi: ', ' ogeler arasi, ': ' anahtar-deger.
function pyDumps(v) {
  if (v === null || v === undefined) return "null";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "number") return String(v);
  if (typeof v === "string") return JSON.stringify(v);
  if (Array.isArray(v)) return "[" + v.map(pyDumps).join(", ") + "]";
  return "{" + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ": " + pyDumps(x)).join(", ") + "}";
}

// Python text-mode davranisi: Windows'ta \r\n, digerlerinde \n.
const NL = process.platform === "win32" ? "\r\n" : "\n";

function yazJsonl(yol, kayitlar) {
  writeFileSync(yol, kayitlar.map((k) => pyDumps(k)).join(NL) + NL, "utf8");
}

function main() {
  const args = process.argv.slice(2);
  if (args[0] !== "tara" || !args[1]) {
    console.error("kullanim: node analiz.mjs tara <dizin> [--cikti <klasor>|--stdout]");
    return 2;
  }
  const dizin = path.resolve(args[1]);
  let cikti = null, stdout = false;
  for (let i = 2; i < args.length; i++) {
    if (args[i] === "--stdout") stdout = true;
    else if (args[i] === "--cikti" && args[i + 1]) cikti = args[++i];
  }
  const [nodes, edges] = tara(dizin);
  if (stdout) {
    const ciktiMetin = nodes.concat(edges).map(pyDumps).join(NL) + NL;
    process.stdout.write(ciktiMetin);
    return 0;
  }
  const hedef = cikti || path.join(process.cwd(), "analiz-cikti");
  mkdirSync(hedef, { recursive: true });
  yazJsonl(path.join(hedef, "nodes.jsonl"), nodes);
  yazJsonl(path.join(hedef, "edges.jsonl"), edges);
  console.log(`nodes: ${nodes.length}  edges: ${edges.length}  -> ${hedef}`);
  return 0;
}

process.exit(main());
