import { BadRequestException, Body, Controller, Delete, Get, HttpCode, HttpException, Module, NotFoundException, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { CurrentUser, Public, User, audit, newId } from '../common/common';
import { Db } from '../db/db.service';
import { Files } from '../files/files';

/** No more than this may wait for approval, so the open form cannot fill the database. */
const MAX_WAITING = 300;
const DATE = /^(\d{4}-\d{2}-\d{2})?$/;
const PHONE = /^(\+[\d ]{7,18}|\d{10})?$/;
const PICTURE = /^(data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+)?$/;
const PICTURE_SIZE = 600_000;

class PersonDto {
  @IsOptional() @IsString() @MaxLength(30) rasi?: string;
  @IsOptional() @IsString() @MaxLength(30) star?: string;
  @IsOptional() @Matches(DATE) birthDate?: string;
  @IsOptional() @Matches(DATE) weddingDate?: string;
}
class MemberDto extends PersonDto {
  @IsString() @MinLength(1) @MaxLength(100) name: string;
  @IsOptional() @IsString() @MaxLength(40) relation?: string;
  @IsOptional() @Matches(PHONE) mobile?: string;
  @IsOptional() @IsString() @MaxLength(PICTURE_SIZE) @Matches(PICTURE) photo?: string;
}
class RegistrationDto extends PersonDto {
  @IsIn(['Family', 'Individual']) kind: 'Family' | 'Individual';
  @IsString() @MinLength(1) @MaxLength(120) name: string;
  @IsOptional() @IsString() @MaxLength(100) member?: string;
  @Matches(/^(\+[\d ]{7,18}|\d{10})$/) mobile: string;
  @IsOptional() @Matches(PHONE) whatsapp?: string;
  @IsOptional() @IsString() @MaxLength(100) place?: string;
  @IsOptional() @IsString() @MaxLength(300) address?: string;
  @IsOptional() @IsString() @MaxLength(PICTURE_SIZE) @Matches(PICTURE) photo?: string;
  @IsOptional() @IsString() @MaxLength(PICTURE_SIZE) @Matches(PICTURE) headPhoto?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(15) @ValidateNested({ each: true }) @Type(() => MemberDto) people?: MemberDto[];
  @IsBoolean() agreed: boolean;
  @IsBoolean() consent: boolean;
}

@Controller()
export class RegistrationsController {
  constructor(private readonly db: Db, private readonly files: Files) {}

  @Public() @Throttle({ default: { limit: 5, ttl: 60_000 } }) @Post('public/registrations') @HttpCode(201)
  async send(@Body() body: RegistrationDto) {
    if (!body.agreed) throw new BadRequestException('Please agree that the temple may keep these details');
    const [{ count }] = await this.db.query<{ count: string }>('select count(*) from registrations');
    if (Number(count) >= MAX_WAITING) throw new HttpException('The form is full for now. Please contact the temple.', 429);
    const { agreed, ...data } = body;
    await this.db.query('insert into registrations (id, data) values ($1, $2)', [newId('g'), JSON.stringify(data)]);
    return { ok: true };
  }

  @Get('registrations')
  list() { return this.db.query('select id, data, created_at as "sentAt" from registrations order by created_at'); }

  /** Makes the donor record and removes the waiting entry in one step, so neither can happen alone. */
  @Post('registrations/:id/approve') @HttpCode(200)
  async approve(@Param('id') id: string, @CurrentUser() user: User) {
    const [waiting] = await this.db.query<{ data: any }>('select data from registrations where id = $1', [id]);
    if (!waiting) throw new NotFoundException('This registration is no longer waiting');
    const saved = await this.files.extract(waiting.data);
    const today = new Date().toISOString().slice(0, 10);
    const family = {
      ...saved, id: newId('m'), member: saved.kind === 'Family' ? saved.member ?? '' : saved.name,
      people: saved.kind === 'Family' ? saved.people ?? [] : [], celebrations: [], dedication: '', fundId: '',
      registeredOn: today, year: Number(today.slice(0, 4)),
    };
    await this.db.tx(async query => {
      if (!(await query('delete from registrations where id = $1 returning id', [id])).length) throw new NotFoundException('This registration is no longer waiting');
      await query('insert into families (id, data) values ($1, $2)', [family.id, JSON.stringify(family)]);
      await audit(query, user.username, 'approve-registration', family.name);
    });
    return { id: family.id };
  }

  @Delete('registrations/:id')
  async remove(@Param('id') id: string, @CurrentUser() user: User) {
    await this.db.query('delete from registrations where id = $1', [id]);
    await audit(this.db.query, user.username, 'delete-registration', id);
    return { ok: true };
  }
}

@Module({ controllers: [RegistrationsController] })
export class RegistrationsModule {}
