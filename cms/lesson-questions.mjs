// A directive is the first nonblank line of a numbered step. Later examples
// of the tutor's question: Q01 output protocol are ordinary instruction text.
export function questionRefs(markdown) {
  const blocks = markdown.split(/^## (?:Step )?([\w][\w-]*)(?:[ \t]+\([^)]+\))?[ \t]*\r?$/gm);
  const refs = new Map();
  for (let i=1;i<blocks.length;i+=2) {
    const body = blocks[i+1].trimStart();
    if (!/^question:/i.test(body)) continue;
    const step = blocks[i];
    const match = body.split(/\r?\n/,1)[0].match(/^question:\s*([a-zA-Z0-9][\w-]*)\s*$/i);
    if (!match) throw Error('Step '+step+' needs a question resource ID.');
    const rest = body.slice(body.indexOf('\n')<0?body.length:body.indexOf('\n')+1);
    if (/^\s*(play|state|redirect|practice):/im.test(rest)) throw Error('Step '+step+' can display a question only on a regular step.');
    if (/^\s*question:/i.test(rest)||refs.has(step)) throw Error('Use one question per step at '+step+'.');
    refs.set(step,match[1]);
  }
  return refs;
}
