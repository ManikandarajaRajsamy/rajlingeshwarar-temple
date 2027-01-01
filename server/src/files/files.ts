import { BadRequestException, Controller, Get, Global, Headers, HttpCode, Injectable, Module, NotFoundException, Param, PayloadTooLargeException, Post, Req, Res, StreamableFile } from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { Request, Response } from 'express';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { CurrentUser, Public, User, audit } from '../common/common';
import { config } from '../config';
import { Db } from '../db/db.service';

const PICTURE = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
const NAME = /^[0-9a-f]{40}\.(jpg|png|webp)$/;
const VIDEO = /^[0-9a-f]{40}\.(mp4|mov|webm)$/;
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const TYPES: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };

/** What the first bytes say the file is, whatever its name claims. */
const videoType = (head: Buffer): string | null => {
  if (head.length < 12) return null;
  if (head.readUInt32BE(0) === 0x1a45dfa3) return 'webm';
  if (head.toString('latin1', 4, 8) !== 'ftyp') return null;
  const brand = head.toString('latin1', 8, 12);
  return /^(hei|mif|msf|avif)/.test(brand) ? null : brand === 'qt  ' ? 'mov' : 'mp4'; // the others are pictures
};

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

  /** Saves a video as it arrives, so a large one is never held in memory. */
  async saveVideo(source: Readable): Promise<string> {
    const folder = this.s3 ? tmpdir() : this.cfg.filesDir;
    await mkdir(folder, { recursive: true });
    const part = join(folder, `${randomUUID()}.part`);
    const hash = createHash('sha256');
    let size = 0, head = Buffer.alloc(0);
    const count = new Transform({
      transform(chunk: Buffer, _, done) {
        size += chunk.length;
        if (size > MAX_VIDEO_BYTES) return done(new PayloadTooLargeException('The video is too large. The limit is 100 MB.'));
        if (head.length < 12) head = Buffer.concat([head, chunk.subarray(0, 12 - head.length)]);
        hash.update(chunk);
        done(null, chunk);
      },
    });
    try {
      await pipeline(source, count, createWriteStream(part));
      const ext = videoType(head);
      if (!ext) throw new BadRequestException('This is not a video this site can play. Use MP4, MOV or WebM.');
      const name = `${hash.digest('hex').slice(0, 40)}.${ext}`;
      if (this.s3) await this.s3.send(new PutObjectCommand({ Bucket: this.cfg.s3Bucket, Key: name, Body: createReadStream(part), ContentLength: size, ContentType: TYPES[ext] }));
      else await rename(part, join(folder, name));
      return `${this.cfg.publicUrl}/api/files/${name}`;
    } finally {
      await rm(part, { force: true });
    }
  }

  /** Players ask for a video piece by piece (Range), and an iPhone will not play one any other way. */
  async sendVideo(name: string, range: string | undefined, res: Response): Promise<void> {
    if (!this.s3) return new Promise((done, fail) => res.sendFile(name, { root: resolve(this.cfg.filesDir), cacheControl: false }, (error: any) => {
      if (!error || res.headersSent) done(); // the visitor may stop watching half way
      else fail(error.code === 'ENOENT' || error.status === 404 ? new NotFoundException() : error);
    }));
    try {
      const found = await this.s3.send(new GetObjectCommand({ Bucket: this.cfg.s3Bucket, Key: name, Range: range }));
      res.status(found.ContentRange ? 206 : 200).set({ 'Content-Type': TYPES[name.split('.')[1]], 'Accept-Ranges': 'bytes', 'Content-Length': String(found.ContentLength) });
      if (found.ContentRange) res.set('Content-Range', found.ContentRange);
      await pipeline(found.Body as Readable, res).catch(() => {});
    } catch (error: any) {
      if (error?.name === 'NoSuchKey') throw new NotFoundException();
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
  async file(@Param('name') name: string, @Headers('range') range: string | undefined, @Res({ passthrough: true }) res: Response) {
    const video = VIDEO.test(name);
    const bytes = video ? null : await this.files.read(name);
    res.set({ 'Cache-Control': 'public, max-age=31536000, immutable', 'Cross-Origin-Resource-Policy': 'cross-origin', 'Access-Control-Allow-Origin': '*' });
    if (!bytes) return this.files.sendVideo(name, range, res);
    return new StreamableFile(bytes, { type: TYPES[name.split('.')[1]] });
  }
}

/** News videos are sent as the file itself, not inside a record, and written to disk as they arrive. */
@Controller('videos')
export class VideosController {
  constructor(private readonly files: Files, private readonly db: Db) {}

  @Throttle({ default: { limit: 10, ttl: 60_000 } }) @Post() @HttpCode(201)
  async upload(@CurrentUser() user: User, @Req() req: Request) {
    if (!/^video\//.test(req.headers['content-type'] ?? '')) throw new BadRequestException('Choose a video file');
    if (Number(req.headers['content-length'] ?? 0) > MAX_VIDEO_BYTES) throw new PayloadTooLargeException('The video is too large. The limit is 100 MB.');
    const url = await this.files.saveVideo(req);
    await audit(this.db.query, user.username, 'video', url.split('/').pop());
    return { url };
  }
}

@Global()
@Module({ controllers: [FilesController, VideosController], providers: [Files], exports: [Files] })
export class FilesModule {}
