// Pipe one tasting or a v1 backup into stdin. Plaintext never goes to disk here.
import { webcrypto, randomUUID } from 'node:crypto';
import { readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { text } from 'node:stream/consumers';

const { subtle } = webcrypto;
const utf8 = new TextEncoder();
const curve = { name: 'ECDH', namedCurve: 'P-256' };
const encode = bytes => Buffer.from(bytes).toString('base64url');
const random = size => webcrypto.getRandomValues(new Uint8Array(size));
const check = condition => { if (!condition) throw Error(); };
const validDate = s => !s || (/^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s).toISOString().slice(0, 10) === s);

function normalize(input, example) {
  const backup = Array.isArray(input?.records);
  if (backup) check(input.version === 1 && input.records.length);
  const records = backup ? input.records : [input];
  const ids = new Set();
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  return records.map(source => {
    const id = source?.id;
    check(typeof id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(id) && !ids.has(id));
    ids.add(id);
    check(Object.keys(source).every(k => Object.hasOwn(example, k)));
    const record = { id };
    // Display numbers are local to each browser and never sent.
    for (const key of Object.keys(example)) {
      if (key === 'id' || key === 'no') continue;
      const value = Object.hasOwn(source, key) ? source[key] : '';
      check(typeof value === 'string');
      record[key] = value;
    }
    record.logged ||= today;
    check(record.name.trim() && validDate(record.date) && validDate(record.logged));
    check(/^\d{0,5}$/.test(record.minutes));
    return record;
  });
}

function publicJwk({ kty, crv, x, y }) {
  check(kty === 'EC' && crv === 'P-256');
  check([x, y].every(v => typeof v === 'string' && /^[\w-]{43}$/.test(v)));
  return { kty, crv, x, y };
}

async function seal(record, recipient) {
  const pair = await subtle.generateKey(curve, false, ['deriveBits']);
  const shared = await subtle.deriveBits({ name: 'ECDH', public: recipient }, pair.privateKey, 256);
  const base = await subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
  const salt = random(32);
  const iv = random(12);
  const key = await subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt, info: utf8.encode('coffee-journal-v1') },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']
  );
  const box = await subtle.encrypt({ name: 'AES-GCM', iv, tagLength: 128 }, key, utf8.encode(JSON.stringify(record)));
  const epk = publicJwk(await subtle.exportKey('jwk', pair.publicKey));
  return { epk, salt: encode(salt), iv: encode(iv), box: encode(box) };
}

async function publish() {
  const args = process.argv.slice(2);
  if (args.length && !(args.length === 2 && args[0] === '--file' && args[1])) {
    console.error('Usage: node tools/publish.mjs [--file path] < input.json');
    process.exitCode = 1;
    return;
  }
  const path = args.length ? resolve(args[1]) : fileURLToPath(new URL('../journal.enc.json', import.meta.url));
  const example = JSON.parse(await readFile(new URL('../src/example.json', import.meta.url), 'utf8')).records[0];
  const records = normalize(JSON.parse(await text(process.stdin)), example);
  const original = await readFile(path, 'utf8');
  const { version, recipient, unlock, entries } = JSON.parse(original);
  check(version === 1 && Array.isArray(entries) && !Object.hasOwn(recipient, 'd'));
  if (unlock !== undefined) {
    check(typeof unlock.iv === 'string' && /^[\w-]{16}$/.test(unlock.iv));
    check(typeof unlock.box === 'string' && /^[\w-]{64}$/.test(unlock.box));
  }
  const jwk = publicJwk(recipient);
  const target = await subtle.importKey('jwk', jwk, curve, false, []);
  const fresh = [];
  for (const record of records) fresh.push(await seal(record, target));
  const result = {
    version, recipient: jwk,
    unlock: unlock && { iv: unlock.iv, box: unlock.box },
    entries: [...fresh, ...entries]
  };
  const temp = join(dirname(path), '.journal-' + randomUUID() + '.tmp');
  try {
    await writeFile(temp, JSON.stringify(result, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    check(await readFile(path, 'utf8') === original);
    await rename(temp, path);
  } finally {
    await unlink(temp).catch(() => {});
  }
  console.log('Encrypted journal updated.');
}

// Parser and filesystem exceptions may include private input or filenames.
publish().catch(() => {
  console.error('Update failed. Check the input, encrypted journal and file permissions.');
  process.exitCode = 1;
});
