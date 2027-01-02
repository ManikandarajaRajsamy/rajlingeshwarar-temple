import { BadRequestException, Body, Controller, Delete, Get, HttpCode, HttpException, Module, NotFoundException, Param, Post, Put, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { CurrentUser, Public, User, audit, newId } from '../common/common';
import { Db } from '../db/db.service';

const READER = /^[\w-]{8,64}$/;
/** More than this on one article is a flood, not a conversation. */
const MAX_COMMENTS = 500;
/** The ready-made names: nobody may type one that was handed to someone else. */
const READY_NAME = /^அன்பர்\s*\d+$/;
const trim = ({ value }: { value: unknown }) => typeof value === 'string' ? value.trim() : value;

class LikeDto {
  @Matches(READER) reader: string;
  @IsBoolean() liked: boolean;
}
class ReaderDto {
  @Matches(READER) reader: string;
  @IsOptional() @IsBoolean() visit?: boolean;
}
class NameDto {
  @Matches(READER) reader: string;
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(60) name: string;
}
class CommentDto {
  @Matches(READER) reader: string;
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(60) name: string;
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(1000) body: string;
}
class HideDto {
  @IsBoolean() hidden: boolean;
}

/** Likes and comments on news articles: anyone may add them, and the temple staff can hide or delete a comment. */
@Controller()
export class ReactionsController {
  constructor(private readonly db: Db) {}

  /** The ready-made name of this browser; the same one every time it asks. */
  @Public() @Throttle({ default: { limit: 20, ttl: 60_000 } }) @Post('public/reader') @HttpCode(200)
  async name(@Body() body: ReaderDto) {
    const name = await this.readyName(body.reader);
    await this.db.query('update reader_names set last_seen = now(), visits = visits + $2 where reader = $1', [body.reader, body.visit ? 1 : 0]);
    return { name };
  }

  /** A new name goes onto everything this browser has already written. */
  @Public() @Throttle({ default: { limit: 10, ttl: 60_000 } }) @Post('public/reader/name') @HttpCode(200)
  async rename(@Body() body: NameDto) {
    if (/https?:|www\./i.test(body.name)) throw new BadRequestException('Links are not allowed in comments');
    return { name: await this.useName(body.reader, body.name) };
  }

  /** For the admin: every browser that has visited, the latest first. */
  @Get('news/readers')
  async readers() {
    const [{ total }] = await this.db.query<{ total: number }>('select count(*)::int as total from reader_names');
    const list = await this.db.query(`select r.number, r.typed_name as "typedName", r.first_seen as "firstSeen", r.last_seen as "lastSeen", r.visits,
        (select count(*)::int from article_likes l where l.reader = r.reader) as likes,
        (select count(*)::int from article_comments c where c.reader = r.reader) as comments,
        array(select h.name from reader_name_history h where h.reader = r.reader order by h.id) as names
      from reader_names r order by r.last_seen desc, r.number desc limit 500`);
    return { total, list };
  }

  @Public() @Get('public/news/:id/reactions')
  async forArticle(@Param('id') id: string, @Query('reader') reader?: string) {
    const article = await this.article(id);
    const [likes] = await this.db.query<{ likes: number; liked: boolean }>(
      'select count(*)::int as likes, coalesce(bool_or(reader = $2), false) as liked from article_likes where article_id = $1', [id, reader ?? '']);
    const comments = article.commentsOff ? [] : await this.db.query(
      // "mine" lets a visitor take back their own; whose the others are is never sent out
      'select id, name, body, created_at as at, coalesce(reader = $2, false) as mine from article_comments where article_id = $1 and not hidden order by created_at', [id, reader ?? '']);
    return { ...likes, open: !article.commentsOff, comments };
  }

  @Public() @Throttle({ default: { limit: 30, ttl: 60_000 } }) @Post('public/news/:id/like') @HttpCode(200)
  async like(@Param('id') id: string, @Body() body: LikeDto) {
    await this.article(id);
    await this.db.query(body.liked ? 'insert into article_likes values ($1, $2) on conflict do nothing' : 'delete from article_likes where article_id = $1 and reader = $2', [id, body.reader]);
    const [row] = await this.db.query<{ likes: number }>('select count(*)::int as likes from article_likes where article_id = $1', [id]);
    return { likes: row.likes, liked: body.liked };
  }

  @Public() @Throttle({ default: { limit: 5, ttl: 60_000 } }) @Post('public/news/:id/comments') @HttpCode(201)
  async comment(@Param('id') id: string, @Body() body: CommentDto) {
    if ((await this.article(id)).commentsOff) throw new BadRequestException('Comments are closed for this article');
    // links are what spam is made of, and a temple page should not send readers elsewhere
    if (/https?:|www\./i.test(`${body.name} ${body.body}`)) throw new BadRequestException('Links are not allowed in comments');
    const [{ count }] = await this.db.query<{ count: number }>('select count(*)::int as count from article_comments where article_id = $1', [id]);
    if (count >= MAX_COMMENTS) throw new HttpException('This article cannot take more comments', 429);
    const comment = newId('c');
    const name = await this.useName(body.reader, body.name);
    await this.db.query('insert into article_comments (id, article_id, name, body, reader) values ($1, $2, $3, $4, $5)', [comment, id, name, body.body, body.reader]);
    return { id: comment };
  }

  /** A visitor takes back what they wrote: only from the browser that wrote it. */
  @Public() @Throttle({ default: { limit: 20, ttl: 60_000 } }) @Post('public/news/:id/comments/:comment/undo') @HttpCode(200)
  async undo(@Param('id') id: string, @Param('comment') comment: string, @Body() body: ReaderDto) {
    const rows = await this.db.query('delete from article_comments where id = $1 and article_id = $2 and reader = $3 returning id', [comment, id, body.reader]);
    if (!rows.length) throw new NotFoundException();
    return { id: comment };
  }

  /** For the admin: the counts shown on each article. */
  @Get('news/reactions')
  async counts() {
    const rows = await this.db.query<{ id: string; likes: number; comments: number }>(`
      select coalesce(l.article_id, c.article_id) as id, coalesce(l.n, 0) as likes, coalesce(c.n, 0) as comments
      from (select article_id, count(*)::int as n from article_likes group by article_id) l
      full join (select article_id, count(*)::int as n from article_comments group by article_id) c on c.article_id = l.article_id`);
    return Object.fromEntries(rows.map(r => [r.id, { likes: r.likes, comments: r.comments }]));
  }

  @Get('news/:id/comments')
  all(@Param('id') id: string) {
    return this.db.query(`select c.id, c.name, c.body, c.hidden, c.created_at as at, r.number from article_comments c
      left join reader_names r on r.reader = c.reader where c.article_id = $1 order by c.created_at desc`, [id]);
  }

  @Put('news/comments/:id')
  async hide(@CurrentUser() user: User, @Param('id') id: string, @Body() body: HideDto) {
    const rows = await this.db.query('update article_comments set hidden = $2 where id = $1 returning id', [id, body.hidden]);
    if (!rows.length) throw new NotFoundException();
    await audit(this.db.query, user.username, body.hidden ? 'hide-comment' : 'show-comment', id);
    return { id };
  }

  @Delete('news/comments/:id')
  async remove(@CurrentUser() user: User, @Param('id') id: string) {
    const rows = await this.db.query('delete from article_comments where id = $1 returning id', [id]);
    if (!rows.length) throw new NotFoundException();
    await audit(this.db.query, user.username, 'delete-comment', id);
    return { id };
  }

  private async readyName(reader: string): Promise<string> {
    const find = 'select number from reader_names where reader = $1';
    let [row] = await this.db.query<{ number: number }>(find, [reader]);
    if (!row) await this.db.tx(async query => {
      // one newcomer at a time, each taking the next number; a database counter would jump ahead after an unclean restart
      await query('select pg_advisory_xact_lock(1001)');
      [row] = await query(find, [reader]) as { number: number }[];
      if (!row) [row] = await query('insert into reader_names (reader, number) select $1, coalesce(max(number), 0) + 1 from reader_names returning number', [reader]) as { number: number }[];
    });
    return `அன்பர் ${row.number}`;
  }

  /** The name this browser now goes by: kept on its record and history, and put on all its comments. */
  private async useName(reader: string, asked: string): Promise<string> {
    const ready = await this.readyName(reader);
    const name = READY_NAME.test(asked) ? ready : asked;
    await this.db.query('update article_comments set name = $2 where reader = $1 and name <> $2', [reader, name]);
    await this.db.query('update reader_names set last_seen = now(), typed_name = $2 where reader = $1', [reader, name === ready ? null : name]);
    await this.db.query(`insert into reader_name_history (reader, name) select $1, $2
      where $2 is distinct from coalesce((select name from reader_name_history where reader = $1 order by id desc limit 1), $3)`, [reader, name, ready]);
    return name;
  }

  private async article(id: string): Promise<{ commentsOff?: boolean }> {
    const [news] = await this.db.query<{ data: any[] }>(`select data from documents where key = 'news'`);
    const article = news?.data.find(n => n.id === id);
    if (!article) throw new NotFoundException();
    return article;
  }
}

@Module({ controllers: [ReactionsController] })
export class ReactionsModule {}
