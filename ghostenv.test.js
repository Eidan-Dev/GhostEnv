'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { scanProject } = require('../src/scan');
const { parseEnvFile } = require('../src/env-file');
const { diffVars } = require('../src/diff');

const BIN = path.join(__dirname, '..', 'bin', 'ghostenv.js');

function makeProject(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ghostenv-'));
  for (const [name, content] of Object.entries(files)) {
    const full = path.join(dir, name);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  return dir;
}

test('detects env vars across languages with line numbers', () => {
  const dir = makeProject({
    'a.js': 'const x = process.env.API_KEY;\nconst y = process.env["DB_URL"];',
    'b.py': 'import os\nos.getenv("REDIS_URL")\nos.environ["SECRET"]',
    'c.go': 'v := os.Getenv("PORT")',
    'd.rb': 'ENV.fetch("RAILS_ENV")',
  });
  const { vars, filesScanned } = scanProject(dir);
  assert.equal(filesScanned, 4);
  assert.deepEqual(
    [...vars.keys()].sort(),
    ['API_KEY', 'DB_URL', 'PORT', 'RAILS_ENV', 'REDIS_URL', 'SECRET']
  );
  assert.equal(vars.get('API_KEY')[0].line, 1);
  assert.equal(vars.get('DB_URL')[0].line, 2);
});

test('ignores node_modules and .gitignored directories', () => {
  const dir = makeProject({
    'node_modules/lib/index.js': 'process.env.HIDDEN_LIB',
    'generated/x.js': 'process.env.GENERATED',
    '.gitignore': 'generated/\n',
    'src/app.js': 'process.env.VISIBLE',
  });
  const { vars } = scanProject(dir);
  assert.deepEqual([...vars.keys()], ['VISIBLE']);
});

test('commented-out variables count as documented', () => {
  const dir = makeProject({
    '.env.example': '# REDIS_URL=redis://localhost\nAPI_KEY=\n# just a note\n',
  });
  const documented = parseEnvFile(path.join(dir, '.env.example'), dir);
  assert.deepEqual([...documented.keys()].sort(), ['API_KEY', 'REDIS_URL']);
});

test('diff reports missing and unused, honoring ignore globs', () => {
  const used = new Map([
    ['DATABASE_URL', [{ file: 'a.js', line: 1 }]],
    ['CI_JOB_ID', [{ file: 'a.js', line: 2 }]],
    ['NEW_FLAG', [{ file: 'b.js', line: 3 }]],
  ]);
  const documented = new Map([
    ['DATABASE_URL', { file: '.env.example', line: 1 }],
    ['OLD_VAR', { file: '.env.example', line: 2 }],
  ]);
  const { missing, unused } = diffVars(used, documented, ['CI_*']);
  assert.deepEqual(missing.map((m) => m.name), ['NEW_FLAG']);
  assert.deepEqual(unused.map((u) => u.name), ['OLD_VAR']);
});

test('CLI exits 1 when undocumented variables exist', () => {
  const dir = makeProject({
    '.env.example': 'API_KEY=\n',
    'app.js': 'process.env.API_KEY; process.env.STRIPE_SECRET;',
  });
  const res = spawnSync(process.execPath, [BIN, dir], { encoding: 'utf8' });
  assert.equal(res.status, 1);
  assert.match(res.stdout, /STRIPE_SECRET/);
});
