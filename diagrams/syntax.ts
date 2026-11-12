/** Parse one diagram command. Each definition supplies its command and attributes. */
export function parseAttributes(source:string, command:string, allowed:string[]):Record<string,string> {
  const lines=source.trim().split(/\r?\n/);
  if(lines.shift()?.trim()!==command)throw new Error('Start with "'+command+'". Select the matching diagram before running it.');
  const values:Record<string,string>={};
  for(const line of lines){
    if(!line.trim())continue;
    const match=line.trim().match(/^\/([\w-]+):\s*(.*)$/);
    if(!match)throw new Error('Expected /parameter: value. Run one diagram block at a time.');
    const [,key,value]=match;
    if(!allowed.includes(key))throw new Error('Unknown parameter: '+key);
    if(key in values)throw new Error('Duplicate parameter: '+key);
    values[key]=value;
  }
  return values;
}
