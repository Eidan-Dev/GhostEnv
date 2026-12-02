'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_IGNORED_DIRS = [
  'node_modules', 'dist', 'build', 'vendor', 'venv', '__pycache__',
  'coverage', 'target', 'tmp',
];
const MAX_FILE_SIZE = 1024 * 1024;

const LANGUAGES = [
  {
    extensions: ['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs'],
    patterns: [
      /process\.env\.([A-Za-z_][A-Za-z0-9_]*)/g,
      /process\.env\[\s*['"`]([A-Za-z_][A-Za-z0-9_]*)['"`]\s*\]/g,
      /import\.meta\.env\.([A-Za-z_][A-Za-z0-9_]*)/g,
    ],
  },
  {
    extensions: ['.py'],
    patterns: [
      /os\.environ\[\s*['"]([A-Za-z_][A-Za-z0-9_]*)['"]\s*\]/g,
      /os\.environ\.get\(\s*['"]([A-Za-z_][A-Za-z0-9_]*)['"]/g,
      /os\.getenv\(\s*['"]([A-Za-z_][A-Za-z0-9_]*)['"]/g,
    ],
  },
  {
    extensions: ['.go'],
    patterns: [/os\.(?:Getenv|LookupEnv)\(\s*"([A-Za-z_][A-Za-z0-9_]*)"/g],
  },
  {
    extensions: ['.rb'],
    patterns: [
      /ENV\[\s*['"]([A-Za-z_][A-Za-z0-9_]*)['"]\s*\]/g,
      /ENV\.fetch\(\s*['"]([A-Za-z_][A-Za-z0-9_]*)['"]/g,
    ],
  },
];

const PATTERNS_BY_EXT = new Map();
for (const lang of LANGUAGES) {
  for (const ext of lang.extensions) PATTERNS_BY_EXT.set(ext, lang.patterns);
}

function readGitignoredNames(root) {
  const file = path.join(root, '.gitignore');
  if (!fs.existsSync(file)) return [];
  return fs
    .readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && !/[*!?]/.test(line))
    .map((line) => line.replace(/^\/|\/$/g, ''))
    .filter((line) => line && !line.includes('/'));
}

function* walk(dir, ignored) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.isSymbolicLink() || ignored.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.startsWith('.')) continue;
      yield* walk(full, ignored);
    } else if (entry.isFile()) {
      yield full;
    }
  }
}

function scanProject(root) {
  const ignored = new Set([...DEFAULT_IGNORED_DIRS, ...readGitignoredNames(root)]);
  const vars = new Map();
  let filesScanned = 0;

  for (const file of walk(root, ignored)) {
    const patterns = PATTERNS_BY_EXT.get(path.extname(file));
    if (!patterns) continue;
    if (fs.statSync(file).size > MAX_FILE_SIZE) continue;

    filesScanned++;
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(root, file);

    for (const pattern of patterns) {
      for (const match of content.matchAll(pattern)) {
        const name = match[1];
        const line = 1 + (content.slice(0, match.index).match(/\n/g) || []).length;
        if (!vars.has(name)) vars.set(name, []);
        vars.get(name).push({ file: rel, line });
      }
    }
  }

  return { vars, filesScanned };
}

module.exports = { scanProject };
