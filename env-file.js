'use strict';

const fs = require('fs');
const path = require('path');

const TEMPLATE_CANDIDATES = ['.env.example', '.env.template', '.env.sample', '.env.dist'];
const LINE_RE = /^\s*#?\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/;

function findEnvFile(root, explicit) {
  if (explicit) {
    const file = path.resolve(explicit);
    if (!fs.existsSync(file)) throw new Error(`template not found: ${explicit}`);
    return file;
  }
  for (const name of TEMPLATE_CANDIDATES) {
    const candidate = path.join(root, name);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function parseEnvFile(file, root) {
  const documented = new Map();
  const rel = path.relative(root, file);
  fs.readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .forEach((text, index) => {
      const match = LINE_RE.exec(text);
      if (match && !documented.has(match[1])) {
        documented.set(match[1], { file: rel, line: index + 1 });
      }
    });
  return documented;
}

function appendMissing(file, names) {
  const existing = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const separator = existing && !existing.endsWith('\n') ? '\n' : '';
  const block = names.map((name) => `${name}=`).join('\n');
  fs.writeFileSync(file, `${existing}${separator}\n# added by ghostenv\n${block}\n`);
}

module.exports = { findEnvFile, parseEnvFile, appendMissing };
