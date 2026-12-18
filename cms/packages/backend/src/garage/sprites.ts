import { createHash } from 'node:crypto';

export function decodeSprite(data: unknown) {
  const prefix = 'data:image/png;base64,';
  if (typeof data !== 'string' || !data.startsWith(prefix)) return null;
  const bytes = Buffer.from(data.slice(prefix.length),'base64');
  if (bytes.length < 57 || bytes.length > 2800000 ||
      bytes.subarray(0,16).toString('hex') !== '89504e470d0a1a0a0000000d49484452' ||
      bytes.subarray(-12).toString('hex') !== '0000000049454e44ae426082') return null;
  const width = bytes.readUInt32BE(16);
  if (!width || width > 4096 || width % 2 || width !== bytes.readUInt32BE(20)) return null;
  const file = createHash('sha256').update(bytes).digest('hex') + '.png';
  return {file,bytes};
}
