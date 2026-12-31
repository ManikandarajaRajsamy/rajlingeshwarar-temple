import { pdfLock } from './pdf-lock';

/** A one-page A4 PDF holding a single JPEG, centred with a margin. With a lock, it opens only with that lock's password. */
export async function jpegToPdf(jpeg: Uint8Array, width: number, height: number, userKey?: Uint8Array): Promise<Blob> {
  const lock = userKey ? await pdfLock(userKey) : null;
  const page = { w: 595.28, h: 841.89 }, margin = 24;
  const scale = Math.min((page.w - margin * 2) / width, (page.h - margin * 2) / height);
  const w = width * scale, h = height * scale;
  const draw = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${((page.w - w) / 2).toFixed(2)} ${(page.h - margin - h).toFixed(2)} cm /Im0 Do Q`;
  const text = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const add = (data: string | Uint8Array) => {
    const bytes = typeof data === 'string' ? text.encode(data) : data;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (body: string, stream?: Uint8Array) => {
    offsets.push(length);
    add(`${offsets.length} 0 obj\n${body}\n`);
    if (stream) { add('stream\n'); add(stream); add('\nendstream\n'); }
    add('endobj\n');
  };

  const image = lock ? await lock.encrypt(jpeg) : jpeg;
  const content = lock ? await lock.encrypt(text.encode(draw)) : text.encode(draw);

  add(lock ? '%PDF-2.0\n' : '%PDF-1.4\n');
  object('<< /Type /Catalog /Pages 2 0 R >>');
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${page.w} ${page.h}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  object(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>`, image);
  object(`<< /Length ${content.length} >>`, content);
  if (lock) object(lock.dictionary);
  const xref = length;
  add(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`);
  add(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R${lock ? ` /Encrypt ${offsets.length} 0 R /ID [<${lock.id}> <${lock.id}>]` : ''} >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}
