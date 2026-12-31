/**
 * The password part of a protected PDF (AES-256, PDF 2.0 revision 6), worked out here so the donor's mobile
 * number never travels to the page. The same steps as the web app's shared/pdf-lock.ts.
 */
import { webcrypto } from 'node:crypto';

type Bytes = Uint8Array<ArrayBuffer>;
const { subtle } = webcrypto;

const join = (...parts: Uint8Array[]): Bytes => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  parts.reduce((at, p) => { out.set(p, at); return at + p.length; }, 0);
  return out;
};

async function cbc(key: Bytes, iv: Bytes, data: Bytes): Promise<Bytes> {
  const imported = await subtle.importKey('raw', key, 'AES-CBC', false, ['encrypt']);
  return new Uint8Array(await subtle.encrypt({ name: 'AES-CBC', iv }, imported, data));
}
const unpadded = async (key: Bytes, iv: Bytes, data: Bytes) => (await cbc(key, iv, data)).slice(0, data.length);

/** The slow password hash of the PDF standard (algorithm 2.B). */
async function hash(password: Bytes, salt: Bytes, extra: Bytes): Promise<Bytes> {
  let k: Bytes = new Uint8Array(await subtle.digest('SHA-256', join(password, salt, extra)));
  for (let round = 0; ;) {
    const one = join(password, k, extra);
    const e = await unpadded(k.slice(0, 16), k.slice(16, 32), join(...Array<Bytes>(64).fill(one)));
    k = new Uint8Array(await subtle.digest(['SHA-256', 'SHA-384', 'SHA-512'][e.slice(0, 16).reduce((sum, b) => sum + b, 0) % 3], e));
    if (++round >= 64 && e[e.length - 1] <= round - 32) return k.slice(0, 32);
  }
}

/** salts (16 bytes), password check (32) and the sealed file key (32), as base64. */
export async function userLock(password: string): Promise<string> {
  const user = new TextEncoder().encode(password), salts: Bytes = webcrypto.getRandomValues(new Uint8Array(16));
  const fileKey: Bytes = new Uint8Array(await subtle.digest('SHA-256', salts));
  const check = await hash(user, salts.slice(0, 8), new Uint8Array(0));
  const sealed = await unpadded(await hash(user, salts.slice(8), new Uint8Array(0)), new Uint8Array(16), fileKey);
  return Buffer.from(join(salts, check, sealed)).toString('base64');
}
