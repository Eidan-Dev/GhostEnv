'use strict';

function globToRegExp(glob) {
  const escaped = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`);
}

function diffVars(used, documented, ignoreGlobs = []) {
  const ignored = ignoreGlobs.map(globToRegExp);
  const isIgnored = (name) => ignored.some((re) => re.test(name));

  const missing = [...used.keys()]
    .filter((name) => !documented.has(name) && !isIgnored(name))
    .sort()
    .map((name) => ({ name, locations: used.get(name) }));

  const unused = [...documented.keys()]
    .filter((name) => !used.has(name) && !isIgnored(name))
    .sort()
    .map((name) => ({ name, ...documented.get(name) }));

  return { missing, unused };
}

module.exports = { diffVars, globToRegExp };
