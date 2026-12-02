'use strict';

const useColor = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;
const paint = (code) => (text) => (useColor ? `\x1b[${code}m${text}\x1b[0m` : text);
const red = paint('31');
const green = paint('32');
const yellow = paint('33');
const dim = paint('2');
const bold = paint('1');

function printHuman({ filesScanned, usedCount, templateFile, missing, unused }) {
  console.log(`Scanned ${filesScanned} source files, found ${usedCount} env vars.`);

  if (!templateFile) {
    console.log(yellow('! No template found (.env.example). Use --env <file> to pick one.'));
  }

  if (missing.length === 0) {
    console.log(green('✔ Every env var used in the code is documented.'));
  } else {
    const width = Math.max(...missing.map((m) => m.name.length));
    console.log('\n' + red(bold(`✖ ${missing.length} variable(s) used but not documented:`)));
    for (const { name, locations } of missing) {
      const [first, ...rest] = locations;
      const more = rest.length ? dim(` (+${rest.length} more)`) : '';
      console.log(`  ${name.padEnd(width)}  ${dim(`${first.file}:${first.line}`)}${more}`);
    }
  }

  if (unused.length > 0) {
    const width = Math.max(...unused.map((u) => u.name.length));
    console.log('\n' + yellow(`⚠ ${unused.length} documented variable(s) no longer used:`));
    for (const u of unused) {
      console.log(`  ${u.name.padEnd(width)}  ${dim(`${u.file}:${u.line}`)}`);
    }
  }

  if (missing.length > 0) {
    console.log(dim('\nFix: run `ghostenv --fix` or add them to your template.'));
  }
}

module.exports = { printHuman };
