// A directive is the first nonblank line of a numbered step. Later examples
// of the tutor's question: Q01 output protocol are ordinary instruction text.
export function questionSources(markdown) {
  const blocks = markdown.split(/^## (?:Step )?([\w][\w-]*)(?:[ \t]+\([^)]+\))?[ \t]*\r?$/gm);
  const refs = new Map();
  const banks = new Set();
  for (let i=1;i<blocks.length;i+=2) {
    const body = blocks[i+1].trimStart();
    const step = blocks[i];
    const [first,...lines] = body.split(/\r?\n/);
    const rest = lines.join('\n');
    if (/^questions:\s*assessing\s*$/i.test(first)) {
      if (/^\s*(play|state|redirect|practice|question|questions):/im.test(rest))
        throw Error('Step '+step+' must use a single question source.');
      banks.add(step);
      continue;
    }
    if (!/^question:/i.test(body)) continue;
    const match = first.match(/^question:\s*([a-zA-Z0-9][\w-]*)\s*$/i);
    if (!match) throw Error('Step '+step+' needs a question resource ID.');
    if (/^\s*(play|state|redirect|practice):/im.test(rest)) throw Error('Step '+step+' can display a question only on a regular step.');
    if (/^\s*questions?:/i.test(rest)||refs.has(step)) throw Error('Use one question per step at '+step+'.');
    refs.set(step,match[1]);
  }
  return {refs,banks};
}

export function questionRefs(markdown) { return questionSources(markdown).refs; }
