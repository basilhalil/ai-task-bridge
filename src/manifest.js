import { createHash } from 'node:crypto';

export const hash = value => createHash('sha256').update(value).digest('hex');
export const json = value => JSON.stringify(value, null, 2) + '\n';

// Latin-1 maps each byte directly, preserving every byte except CRLF pairs.
export const normalizeEol = value => Buffer.from(value.toString('latin1').replaceAll('\r\n', '\n'), 'latin1');

export function matchesManagedHash(current, normalized, digest) {
  if (!digest) return false;
  if (hash(normalized) === digest || hash(current) === digest) return true;
  // Older manifests could record a raw CRLF hash before Git normalized the file.
  const crlf = Buffer.from(normalized.toString('latin1').replaceAll('\n', '\r\n'), 'latin1');
  return hash(crlf) === digest;
}

export function parseManifest(value) {
  const parsed = JSON.parse(value);
  if (!parsed || typeof parsed.version !== 'string' || !parsed.files ||
      typeof parsed.files !== 'object' || Array.isArray(parsed.files) ||
      Object.values(parsed.files).some(digest => typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest))) {
    throw new Error('Invalid .ai/.atb-manifest.json');
  }
  return parsed;
}
