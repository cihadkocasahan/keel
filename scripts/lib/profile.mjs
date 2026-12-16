// profile.mjs — hedef klasörün stack / tür / doğrulama komutu tespiti.
// Eski _lib.ps1 → Get-ProjectProfile ile aynı kurallar.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const SKIP = new Set(['.git', 'node_modules', 'target', 'dist', 'site', '.venv', 'venv', '__pycache__', 'bin', 'obj', '.agentwork', '.zwork', '.qoder',
  'worktrees', 'samples', '.agents', 'scripts', 'teams', 'docs', 'templates', 'skills', 'designer', '.githooks', '.answers']);
const STACK_ORDER = ['rust', 'delphi', 'ts', 'py', 'go', 'flutter', 'dotnet'];
const read = (p) => { try { return readFileSync(p, 'utf8').replace(/^﻿/, ''); } catch { return ''; } };
const isDir = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };
// PowerShell -notin / -in dizi karşılaştırması büyük/küçük harf duyarsızdır.
const skipped = (name) => SKIP.has(name.toLowerCase()) || name.startsWith('.');
const byName = (a, b) => { const x = a.toLowerCase().replace(/-/g, ''), y = b.toLowerCase().replace(/-/g, ''); return x < y ? -1 : x > y ? 1 : a < b ? -1 : a > b ? 1 : 0; };

export function emptyProfile() {
  return { primaryStack: 'generic', stacks: [], projectKind: 'generic', isMonorepo: false, topDirs: [], verifyCommands: [], hasMkDocs: false, manifests: [] };
}

export function projectProfile(targetRoot) {
  if (!targetRoot || !isDir(targetRoot)) return emptyProfile();
  const root = path.resolve(targetRoot);
  const subdirs = (p) => { try { return readdirSync(p, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name); } catch { return []; } };
  const filesIn = (p) => { try { return readdirSync(p, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name); } catch { return []; } };

  const topDirs = subdirs(root).filter((n) => !skipped(n)).sort(byName).slice(0, 10);

  // Genişlik öncelikli, derinlik 0..3
  const scan = [{ full: root, rel: '', depth: 0 }];
  for (let i = 0; i < scan.length; i++) {
    const cur = scan[i];
    if (cur.depth >= 3) continue;
    for (const name of subdirs(cur.full)) {
      if (skipped(name)) continue;
      scan.push({ full: path.join(cur.full, name), rel: cur.rel ? `${cur.rel}/${name}` : name, depth: cur.depth + 1 });
    }
  }

  const found = new Set(), atRoot = new Set(), manifests = [];
  const paths = { rust: [], ts: [], py: [], delphi: [], go: [], dotnet: [], flutter: [] };
  let hasTauri = false, hasWeb = false, hasInfra = false, hasAndroid = false, hasIos = false;
  let hasMcp = /mcp/i.test(path.basename(root)) || existsSync(path.join(root, 'mcp'));
  const hasMkDocs = (() => { try { return statSync(path.join(root, 'mkdocs.yml')).isFile(); } catch { return false; } })();
  const hit = (stack, d, relF) => { found.add(stack); if (d.depth === 0) atRoot.add(stack); paths[stack].push(relF); manifests.push(relF); };

  for (const d of scan) {
    const leaf = path.basename(d.full).toLowerCase();
    if (leaf === 'src-tauri') hasTauri = true;
    if (leaf.endsWith('.xcodeproj')) hasIos = true;
    if (leaf === 'webui' || leaf === 'frontend') hasWeb = true;
    if (['backups', 'nas-recovery', 'ansible', 'terraform'].includes(leaf)) hasInfra = true;
    for (const fn of filesIn(d.full)) {
      const relF = d.rel ? `${d.rel}/${fn}` : fn;
      const lower = fn.toLowerCase();
      if (lower === 'cargo.toml') hit('rust', d, relF);
      else if (/\.(groupproj|dproj|dpr)$/.test(fn)) hit('delphi', d, relF);
      else if (lower === 'package.json') hit('ts', d, relF);
      else if (['pyproject.toml', 'requirements.txt', 'setup.py'].includes(lower)) hit('py', d, relF);
      else if (lower === 'go.mod') hit('go', d, relF);
      else if (lower === 'pubspec.yaml') hit('flutter', d, relF);
      else if (lower === 'androidmanifest.xml' || (/^build\.gradle(\.kts)?$/.test(lower) && d.depth <= 2)) hasAndroid = true;
      else if (/\.(sln|csproj)$/.test(fn)) hit('dotnet', d, relF);
      else if (lower === 'tauri.conf.json') hasTauri = true;
      else if (/^(next\.config\.|vite\.config\.)/.test(fn) || (d.depth === 0 && lower === 'index.html')) hasWeb = true;
      else if (['docker-compose.yml', 'docker-compose.yaml'].includes(lower) || /^OPNsense.*\.md$/.test(fn)) hasInfra = true;
    }
  }

  const stacks = STACK_ORDER.filter((s) => found.has(s));
  let primaryStack = STACK_ORDER.find((s) => atRoot.has(s)) || (stacks[0] ?? 'generic');

  // PowerShell List.Contains büyük/küçük harf duyarlıdır: yalnız tam 'Cargo.toml' kökte sayılır.
  let hasCargoWorkspace = false;
  if (paths.rust.includes('Cargo.toml')) {
    const t = read(path.join(root, 'Cargo.toml'));
    if (/\[workspace\]/.test(t)) hasCargoWorkspace = true;
    if (/(rmcp|modelcontextprotocol|\bmcp\b)/i.test(t)) hasMcp = true;
  }
  if (paths.ts.includes('package.json') && /(modelcontextprotocol|\bmcp\b)/i.test(read(path.join(root, 'package.json')))) hasMcp = true;
  if (paths.py.includes('pyproject.toml') && /(fastmcp|\bmcp\b)/i.test(read(path.join(root, 'pyproject.toml')))) hasMcp = true;

  // Select-Object -Unique büyük/küçük harf duyarlıdır.
  const subManifestDirs = new Set(manifests.filter((m) => m.includes('/')).map((m) => m.slice(0, m.lastIndexOf('/'))));
  const isMonorepo = stacks.length >= 2 || hasCargoWorkspace || subManifestDirs.size >= 2;

  let projectKind = 'generic';
  if (hasTauri) projectKind = 'desktop-tauri';
  else if (found.has('flutter') || (hasAndroid && hasIos)) projectKind = 'mobile-app';
  else if (stacks.includes('delphi')) projectKind = 'desktop-delphi';
  else if (hasMcp) projectKind = 'mcp-server';
  else if (isMonorepo) projectKind = 'monorepo';
  else if (hasWeb) projectKind = 'web-app';
  else if (stacks.length === 0 && hasInfra) projectKind = 'ops-infra';
  else if (stacks.length > 0) projectKind = 'service-cli';

  const cmds = [];
  const addCmd = (c) => { if (c && c.trim() && !cmds.includes(c)) cmds.push(c); };
  if (paths.rust.includes('Cargo.toml')) {
    addCmd('cargo test'); addCmd('cargo clippy --all-targets -- -D warnings'); addCmd('cargo fmt --check');
  } else for (const cp of paths.rust.slice(0, 2)) addCmd(`cargo test --manifest-path ${cp}`);

  if (paths.ts.length) {
    const target = paths.ts.includes('package.json') ? 'package.json' : paths.ts[0];
    const dir = target.includes('/') ? target.slice(0, target.lastIndexOf('/')) : '';
    const prefix = dir ? `--prefix ${dir} ` : '';
    try {
      const pkg = JSON.parse(read(path.join(root, target)));
      const s = pkg && pkg.scripts ? pkg.scripts : null;
      if (s) {
        const names = Object.keys(s).map((n) => n.toLowerCase());
        if (names.includes('check')) addCmd(`npm ${prefix}run check`);
        if (names.includes('test') && !/no test specified/i.test(String(s.test ?? ''))) addCmd(`npm ${prefix}test`);
        if (names.includes('build')) addCmd(`npm ${prefix}run build`);
        if (names.includes('lint')) addCmd(`npm ${prefix}run lint`);
      }
    } catch { /* bozuk package.json: komut çıkarılmaz */ }
  }

  if (paths.py.length) {
    const py = paths.py.includes('pyproject.toml') ? read(path.join(root, 'pyproject.toml')) : '';
    if (existsSync(path.join(root, 'tests')) || /pytest/i.test(py)) addCmd('pytest');
    if (/ruff/i.test(py) || primaryStack === 'py') addCmd('ruff check .');
  }
  if (paths.delphi.length) addCmd('# Delphi build: ' + (paths.delphi.find((p) => /\.groupproj$/.test(p)) ?? paths.delphi[0]));
  if (paths.go.length) { addCmd('go test ./...'); addCmd('go vet ./...'); }
  if (paths.dotnet.length) { addCmd('dotnet test'); addCmd('dotnet build'); }
  if (hasMkDocs) addCmd('node scripts/kit.mjs docs-site build');

  return { primaryStack, stacks, projectKind, isMonorepo, topDirs, verifyCommands: cmds, hasMkDocs, manifests };
}
