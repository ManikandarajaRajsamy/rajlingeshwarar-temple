/** Password protection for a PDF: the AES-256 standard security handler of PDF 2.0 (revision 6). */
type Bytes = Uint8Array<ArrayBuffer>;

const join = (...parts: Uint8Array[]): Bytes => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  parts.reduce((at, p) => { out.set(p, at); return at + p.length; }, 0);
  return out;
};
const random = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n));
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');

async function cbc(key: Bytes, iv: Bytes, data: Bytes): Promise<Bytes> {
  const imported = await crypto.subtle.importKey('raw', key, 'AES-CBC', false, ['encrypt']);
  return new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv }, imported, data));
}
/** For data that is a whole number of blocks: the padding block the browser adds is dropped. */
const unpadded = async (key: Bytes, iv: Bytes, data: Bytes) => (await cbc(key, iv, data)).slice(0, data.length);

/** The slow password hash of the PDF standard (algorithm 2.B). */
async function hash(password: Bytes, salt: Bytes, extra: Bytes): Promise<Bytes> {
  let k: Bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', join(password, salt, extra)));
  for (let round = 0; ;) {
    const block = join(password, k, extra);
    const e = await unpadded(k.slice(0, 16), k.slice(16, 32), join(...Array<Bytes>(64).fill(block)));
    const next = ['SHA-256', 'SHA-384', 'SHA-512'][e.slice(0, 16).reduce((sum, b) => sum + b, 0) % 3];
    k = new Uint8Array(await crypto.subtle.digest(next, e));
    if (++round >= 64 && e[e.length - 1] <= round - 32) return k.slice(0, 32);
  }
}

/** The file key follows from the two salts: whoever holds the lock already has the receipt, only the PDF needs the password. */
const fileKey = async (salts: Bytes): Promise<Bytes> => new Uint8Array(await crypto.subtle.digest('SHA-256', salts));

/**
 * What is needed to lock a PDF with a password, without the password itself:
 * salts (16 bytes), password check (32) and the sealed file key (32).
 */
export async function userLock(password: string): Promise<Bytes> {
  const user = new TextEncoder().encode(password), salts = random(16), uv = salts.slice(0, 8), uk = salts.slice(8);
  const check = await hash(user, uv, new Uint8Array(0));
  const sealed = await unpadded(await hash(user, uk, new Uint8Array(0)), new Uint8Array(16), await fileKey(salts));
  return join(salts, check, sealed);
}

export async function pdfLock(lock: Uint8Array) {
  const salts: Bytes = new Uint8Array(lock.slice(0, 16)), check = lock.slice(16, 48), ue = lock.slice(48, 80);
  const key = await fileKey(salts), u = join(check, salts);
  // there is no owner password: these two only have to be there
  const o = random(48), oe = random(32);
  const perms = await unpadded(key, new Uint8Array(16), join(new Uint8Array([0xfc, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff]), new TextEncoder().encode('Tadb'), random(4)));
  return {
    id: hex(random(16)),
    dictionary: `<< /Filter /Standard /V 5 /R 6 /Length 256 /P -4 /CF << /StdCF << /CFM /AESV3 /Length 32 /AuthEvent /DocOpen >> >> /StmF /StdCF /StrF /StdCF /U <${hex(u)}> /O <${hex(o)}> /UE <${hex(ue)}> /OE <${hex(oe)}> /Perms <${hex(perms)}> >>`,
    encrypt: async (data: Uint8Array): Promise<Bytes> => { const iv = random(16); return join(iv, await cbc(key, iv, new Uint8Array(data))); },
  };
}
