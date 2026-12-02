#!/usr/bin/env node
'use strict';

const path = require('path');
const { scanProject } = require('../src/scan');
const { findEnvFile, parseEnvFile, appendMissing } = require('../src/env-file');
const { diffVars } = require('../src/diff');
const { printHuman } = require('../src/report');

const HELP = `ghostenv - find env vars your code reads but your template forgets

Usage: ghostenv [dir] [options]

Options:
  --env <file>       template to compare against (default: .env.example)
  --ignore <globs>   comma-separated names to ignore, e.g. "CI_*,NODE_ENV"
  --json             machine-readable output
  --fix              append missing variables to the template
  -h, --help         show this help

Exit codes: 0 = all documented, 1 = undocumented variables, 2 = error`;

function parseArgs(argv) {
  const opts = { dir: '.', env: null, ignore: [], json: false, fix: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    switch (arg) {
      case '--env':
        opts.env = argv[++i];
        break;
      case '--ignore':
        opts.ignore = (argv[++i] || '').split(',').map((s) => s.trim()).filter(Boolean);
        break;
      case '--json':
        opts.json = true;
        break;
      case '--fix':
        opts.fix = true;
        break;
      case '-h':
      case '--help':
        opts.help = true;
        break;
      default:
        if (arg.startsWith('-')) throw new Error(`unknown option: ${arg}`);
        opts.dir = arg;
    }
  }
  return opts;
}

function main(argv) {
  const opts = parseArgs(argv);
  if (opts.help) {
    console.log(HELP);
    return 0;
  }

  const root = path.resolve(opts.dir);
  const { vars, filesScanned } = scanProject(root);
  const envFile = findEnvFile(root, opts.env);
  const documented = envFile ? parseEnvFile(envFile, root) : new Map();
  const { missing, unused } = diffVars(vars, documented, opts.ignore);

  if (opts.fix && missing.length > 0) {
    const target = envFile || path.join(root, '.env.example');
    appendMissing(target, missing.map((m) => m.name));
    console.log(`Added ${missing.length} variable(s) to ${path.relative(process.cwd(), target)}.`);
    return 0;
  }

  const summary = {
    filesScanned,
    usedCount: vars.size,
    templateFile: envFile ? path.relative(process.cwd(), envFile) : null,
    missing,
    unused,
  };

  if (opts.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    printHuman(summary);
  }

  return missing.length > 0 ? 1 : 0;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    console.error(`ghostenv: ${err.message}`);
    process.exitCode = 2;
  }
}

module.exports = { main, parseArgs };
