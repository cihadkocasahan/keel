#!/usr/bin/env node
// parse-cmd-output.mjs — komut satırı çıktısını (cmd, PowerShell, Linux/macOS shell)
// JSON, CSV veya Markdown tablosuna çevirir. Girdi: dosya ya da stdin.
//   node parse-cmd-output.mjs <dosya> [--mode auto|kv|table|csv] [--format json|csv|md] [--output DOSYA]
import { readFileSync, writeFileSync } from 'node:fs';

const PROMPT_RE = /^\s*([A-Za-z]:\\[^>]*>|PS [^>]*>|[\w.-]+@[\w.-]+[:~$#].*[$#]\s)/;
const KV_RE = /^\s*([A-Za-zÀ-ɏ][^:]*?)(?:\s*(?:\.\s?){2,})?\s*:\s*(.*?)\s*$/;
const SEP_RE = /^\s*([=\-]{2,}\s*)+$/;

function cleanLines(text) {
  return text.split(/\r?\n/).map((ln) => ln.replace(/\t/g, '    ')).filter((ln) => !PROMPT_RE.test(ln));
}

function detect(lines) {
  const nonblank = lines.filter((l) => l.trim());
  if (!nonblank.length) return 'kv';
  if (lines.some((l) => SEP_RE.test(l) && l.trim().includes(' '))) return 'table';
  const commas = nonblank.map((l) => (l.match(/,/g) || []).length);
  if (Math.min(...commas) >= 1 && new Set(commas).size <= 2 && nonblank.length > 1) return 'csv';
  const kv = nonblank.filter((l) => KV_RE.test(l)).length;
  return kv / nonblank.length >= 0.5 ? 'kv' : 'table';
}

function parseKV(lines) {
  const records = [];
  let cur = {}, firstKey = null, section = null, lastKey = null;
  const flush = () => {
    if (Object.keys(cur).length) records.push(cur);
    cur = {}; firstKey = null; lastKey = null;
  };
  for (const ln of lines) {
    if (!ln.trim()) { flush(); continue; }
    const m = ln.match(KV_RE);
    if (!m) {
      if (lastKey && ln.startsWith(' ')) {
        const v = ln.trim();
        if (!Array.isArray(cur[lastKey])) cur[lastKey] = [cur[lastKey]];
        cur[lastKey].push(v);
      }
      continue;
    }
    const k = m[1].replace(/[\s.]+$/, '').trim();
    const v = m[2];
    if (v === '' && !ln.startsWith(' ')) { flush(); section = k; continue; }
    if (firstKey === null) {
      firstKey = k;
      if (section) cur._section = section;
    } else if (k === firstKey) {
      flush(); firstKey = k;
      if (section) cur._section = section;
    }
    if (k in cur) {
      if (!Array.isArray(cur[k])) cur[k] = [cur[k]];
      cur[k].push(v);
    } else {
      cur[k] = v;
    }
    lastKey = k;
  }
  flush();
  return records;
}

function spansFromSep(sep) {
  const spans = [];
  const re = /\S+/g;
  let m;
  while ((m = re.exec(sep))) spans.push([m.index, m.index + m[0].length]);
  return spans;
}

function spansFromHeader(header) {
  const starts = [];
  const re = /(?:(?<=\s{2})|^)\S+(?: \S+)*/g;
  let m;
  while ((m = re.exec(header))) starts.push(m.index);
  return starts.map((s, i) => [s, i + 1 < starts.length ? starts[i + 1] : null]);
}

const cut = (l, s, e) => (e != null ? l.slice(s, e) : l.slice(s)).trim();

function parseTable(lines) {
  const idx = lines.findIndex((l) => SEP_RE.test(l) && l.trim().includes(' '));
  let headerI, body, spans;
  if (idx !== -1 && idx > 0) {
    headerI = idx - 1;
    while (headerI >= 0 && !lines[headerI].trim()) headerI--;
    spans = spansFromSep(lines[idx]).map(([s, e], i, arr) => [s, i + 1 < arr.length ? arr[i + 1][0] : null]);
    body = lines.slice(idx + 1);
  } else {
    const first = lines.findIndex((l) => l.trim());
    if (first === -1) return [];
    headerI = first;
    body = lines.slice(first + 1);
    spans = spansFromHeader(lines[headerI]);
  }
  const headers = spans.map(([s, e]) => cut(lines[headerI], s, e));
  const rows = [];
  for (const ln of body) {
    if (!ln.trim() || SEP_RE.test(ln)) continue;
    const row = {};
    headers.forEach((h, i) => { row[h] = cut(ln, spans[i][0], spans[i][1]); });
    rows.push(row);
  }
  return rows;
}

// Minimal RFC-4180 CSV çözümleyici: tırnaklı alan, "" kaçışı, alan içi satır sonu.
function parseCSVRows(text) {
  const rows = [];
  let row = [], field = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false;
      } else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function parseCSV(lines) {
  const text = lines.filter((l) => l.trim()).join('\n');
  const rows = parseCSVRows(text);
  if (!rows.length) return [];
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

function allKeys(rows) {
  return [...new Set(rows.flatMap((r) => Object.keys(r)))];
}

function cellStr(v) {
  return Array.isArray(v) ? v.join('; ') : String(v ?? '');
}

function toCSV(rows) {
  const keys = allKeys(rows);
  const esc = (v) => {
    const s = cellStr(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [keys.map(esc).join(',')];
  for (const r of rows) lines.push(keys.map((k) => esc(r[k])).join(','));
  return lines.join('\n') + '\n';
}

function toMD(rows) {
  const keys = allKeys(rows);
  const fmt = (v) => cellStr(v).replace(/\|/g, '\\|');
  const out = [`| ${keys.join(' | ')} |`, `|${keys.map(() => '---').join('|')}|`];
  for (const r of rows) out.push(`| ${keys.map((k) => fmt(r[k])).join(' | ')} |`);
  return out.join('\n') + '\n';
}

function main() {
  const args = process.argv.slice(2);
  const opt = { mode: 'auto', format: 'json', output: null, input: null };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--mode') opt.mode = args[++i];
    else if (a === '--format') opt.format = args[++i];
    else if (a === '--output') opt.output = args[++i];
    else if (!a.startsWith('--')) opt.input = a;
    else { console.error(`bilinmeyen argüman: ${a}`); process.exit(2); }
  }
  const text = opt.input ? readFileSync(opt.input, 'utf8') : readFileSync(0, 'utf8');
  const lines = cleanLines(text);
  const mode = opt.mode === 'auto' ? detect(lines) : opt.mode;
  const rows = { kv: parseKV, table: parseTable, csv: parseCSV }[mode](lines);
  const res = opt.format === 'json' ? JSON.stringify(rows, null, 2) + '\n' : opt.format === 'csv' ? toCSV(rows) : toMD(rows);
  if (opt.output) writeFileSync(opt.output, res, 'utf8');
  else process.stdout.write(res);
  console.error(`[mode=${mode}, records=${rows.length}]`);
}

main();
