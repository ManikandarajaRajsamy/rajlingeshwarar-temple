import { BadRequestException, Body, Controller, Delete, Get, Module, NotFoundException, Param, Post, Put } from '@nestjs/common';
import { CurrentUser, FounderOnly, User, audit, newId } from '../common/common';
import { Db } from '../db/db.service';

/** Donors and events are saved as the web app describes them; these checks keep out records that would break screens. */
function object(body: unknown, required: string[]): Record<string, unknown> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequestException('Expected an object');
  const record = body as Record<string, unknown>;
  const missing = required.filter(k => typeof record[k] !== 'string' || !(record[k] as string).trim());
  if (missing.length) throw new BadRequestException(`Missing: ${missing.join(', ')}`);
  return record;
}

@Controller()
export class RecordsController {
  constructor(private readonly db: Db) {}

  @Get('families') families() { return this.list('select data from families order by created_at'); }
  @Post('families') addFamily(@CurrentUser() u: User, @Body() body: unknown) { return this.save(u, 'families', newId('m'), object(body, ['name', 'member'])); }
  @Put('families/:id') setFamily(@CurrentUser() u: User, @Param('id') id: string, @Body() body: unknown) { return this.replace(u, 'families', id, object(body, ['name', 'member'])); }

  @Get('events') events() { return this.list(`select data from events order by data->>'date'`); }
  @Post('events') addEvent(@CurrentUser() u: User, @Body() body: unknown) { return this.save(u, 'events', newId('e'), object(body, ['title', 'date', 'status'])); }
  @Put('events/:id') setEvent(@CurrentUser() u: User, @Param('id') id: string, @Body() body: unknown) { return this.replace(u, 'events', id, object(body, ['title', 'date', 'status'])); }

  @Delete('events/:id')
  async removeEvent(@CurrentUser() user: User, @Param('id') id: string) {
    if ((await this.db.query('select 1 from donations where event_id = $1 limit 1', [id])).length) throw new BadRequestException('Money was received for this event, so it is kept');
    const gone = await this.db.query('delete from events where id = $1 returning id', [id]);
    if (!gone.length) throw new NotFoundException();
    await audit(this.db.query, user.username, 'delete-event', id);
    return { id };
  }

  @Get('enquiries') enquiries() { return this.list('select data from enquiries order by created_at desc'); }

  @FounderOnly() @Get('audit')
  log() { return this.db.query('select at as time, username as user, action, detail from audit order by id desc limit 500'); }

  private async list(sql: string) { return (await this.db.query<{ data: unknown }>(sql)).map(r => r.data); }

  private async save(user: User, table: 'families' | 'events', id: string, record: Record<string, unknown>) {
    const data = { ...record, id };
    await this.db.query(`insert into ${table} (id, data) values ($1, $2)`, [id, JSON.stringify(data)]);
    await audit(this.db.query, user.username, `add-${table}`, id);
    return data;
  }

  private async replace(user: User, table: 'families' | 'events', id: string, record: Record<string, unknown>) {
    const data = { ...record, id };
    const rows = await this.db.query(`update ${table} set data = $2 where id = $1 returning id`, [id, JSON.stringify(data)]);
    if (!rows.length) throw new NotFoundException();
    await audit(this.db.query, user.username, `edit-${table}`, id);
    return data;
  }
}

@Module({ controllers: [RecordsController] })
export class RecordsModule {}
