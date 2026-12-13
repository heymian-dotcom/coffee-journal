// Initialize an encrypted journal with a new 128-bit pairing code.
// Only the public key and sealed private scalar are written inside the project.
import { webcrypto as crypto, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../', import.meta.url));
const journal=path.join(root,'journal.enc.json');
if(!process.argv[2] || fs.existsSync(journal))throw Error('Specify a new external recovery path. Never overwrite an existing journal.');
const out=path.resolve(process.argv[2]);
const real=path.join(fs.realpathSync(path.dirname(out)),path.basename(out));
if(!path.relative(fs.realpathSync(root),real).startsWith('..'+path.sep))throw Error('Keep the pairing code outside the repository.');
const ec=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
const {x,y,d,kty,crv}=await crypto.subtle.exportKey('jwk',ec.privateKey);
const secret=randomBytes(16), nonce=randomBytes(12);
const key=await crypto.subtle.importKey('raw',secret,'AES-GCM',false,['encrypt']);
const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},key,Buffer.from(d,'base64url'));
const catalog={version:1,recipient:{kty,crv,x,y},unlock:{iv:nonce.toString('base64url'),box:Buffer.from(sealed).toString('base64url')},entries:[]};
fs.writeFileSync(out,secret.toString('base64url')+'\n',{mode:0o600,flag:'wx'});
fs.writeFileSync(journal,JSON.stringify(catalog,null,2)+'\n',{flag:'wx'});
