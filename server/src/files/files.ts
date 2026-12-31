import { Controller, Get, Global, Injectable, Module, NotFoundException, Param, Res, StreamableFile } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { Response } from 'express';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Public } from '../common/common';
import { config } from '../config';

const PICTURE = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
const NAME = /^[0-9a-f]{40}\.(jpg|png|webp)$/;
const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/**
 * Pictures are kept as files, not inside the records: on this server's disk, or in an S3 bucket when S3_BUCKET is set.
 * A file is named after its own content, so its address cannot be guessed and never changes.
 */
@Injectable()
export class Files {
  private readonly cfg = config();
  private readonly s3 = this.cfg.s3Bucket ? new S3Client(this.cfg.s3Endpoint ? { endpoint: this.cfg.s3Endpoint, forcePathStyle: true } : {}) : null;

  /** A copy of the value in which every picture sent inside it is saved and replaced by its address. */
  async extract<T>(value: T): Promise<T> {
    if (typeof value === 'string') {
      const m = PICTURE.exec(value);
      return m ? await this.save(Buffer.from(m[2], 'base64'), m[1] === 'jpeg' ? 'jpg' : m[1]) as T : value;
    }
    if (Array.isArray(value)) { const out = []; for (const item of value) out.push(await this.extract(item)); return out as T; }
    if (value && typeof value === 'object') {
      const out: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(value)) out[key] = await this.extract(item);
      return out as T;
    }
    return value;
  }

  async read(name: string): Promise<Buffer> {
    if (!NAME.test(name)) throw new NotFoundException();
    try {
      if (!this.s3) return await readFile(join(this.cfg.filesDir, name));
      const found = await this.s3.send(new GetObjectCommand({ Bucket: this.cfg.s3Bucket, Key: name }));
      return Buffer.from(await found.Body!.transformToByteArray());
    } catch (error: any) {
      if (error?.code === 'ENOENT' || error?.name === 'NoSuchKey') throw new NotFoundException();
      throw error;
    }
  }

  private async save(bytes: Buffer, ext: string): Promise<string> {
    const name = `${createHash('sha256').update(bytes).digest('hex').slice(0, 40)}.${ext}`;
    if (this.s3) await this.s3.send(new PutObjectCommand({ Bucket: this.cfg.s3Bucket, Key: name, Body: bytes, ContentType: TYPES[ext] }));
    else {
      await mkdir(this.cfg.filesDir, { recursive: true });
      await writeFile(join(this.cfg.filesDir, name), bytes);
    }
    return `${this.cfg.publicUrl}/api/files/${name}`;
  }
}

@Controller('files')
export class FilesController {
  constructor(private readonly files: Files) {}

  @Public() @SkipThrottle() @Get(':name')
  async file(@Param('name') name: string, @Res({ passthrough: true }) res: Response) {
    const bytes = await this.files.read(name);
    res.set({ 'Cache-Control': 'public, max-age=31536000, immutable', 'Cross-Origin-Resource-Policy': 'cross-origin', 'Access-Control-Allow-Origin': '*' });
    return new StreamableFile(bytes, { type: TYPES[name.split('.')[1]] });
  }
}

@Global()
@Module({ controllers: [FilesController], providers: [Files], exports: [Files] })
export class FilesModule {}
