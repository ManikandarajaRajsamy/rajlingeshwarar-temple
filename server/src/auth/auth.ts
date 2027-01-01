import { ApiBody } from '@nestjs/swagger';
import { Body, CanActivate, Controller, ExecutionContext, ForbiddenException, Get, HttpCode, HttpException, Injectable, Module, OnApplicationBootstrap, Post, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { CurrentUser, FounderOnly, Public, User, audit } from '../common/common';
import { config } from '../config';
import { Db } from '../db/db.service';
import { checkPassword, hashPassword } from './passwords';

const MAX_ATTEMPTS = 5, LOCK_MINUTES = 5, MIN_PASSWORD = 6;

/** The first guesses anyone would try: one digit repeated, a counting run, or a piece of the sign-in name. */
const obvious = (password: string, username: string) =>
  /^(.)\1*$/.test(password) || '01234567890'.includes(password) || '09876543210'.includes(password) || username.includes(password);
const refuse = (password: string, username: string) => {
  if (obvious(password, username)) throw new BadRequestException('This password is too easy to guess. Choose another.');
};

class LoginDto {
  @IsString() @MaxLength(40) username: string;
  @IsString() @MaxLength(200) password: string;
}
class PasswordDto {
  @IsString() @MaxLength(200) current: string;
  @IsString() @MinLength(MIN_PASSWORD) @MaxLength(200) next: string;
}

class ResetDto {
  @IsString() @MaxLength(200) password: string;
  @IsString() @MinLength(MIN_PASSWORD) @MaxLength(200) next: string;
}

interface UserRow { username: string; role: User['role']; password_hash: string; failed_count: number; locked_until: Date | null; token_version: number; }

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly jwt: JwtService, private readonly db: Db) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const flag = (key: string) => this.reflector.getAllAndOverride<boolean>(key, [context.getHandler(), context.getClass()]);
    if (flag('public')) return true;
    const request = context.switchToHttp().getRequest();
    const token = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
    const claims = token ? await this.jwt.verifyAsync<{ sub: string; v: number }>(token).catch(() => null) : null;
    if (!claims) throw new UnauthorizedException('Sign in first');
    // a changed password ends the sessions opened with the old one
    const [row] = await this.db.query<UserRow>('select username, role, token_version from users where username = $1', [claims.sub]);
    if (!row || row.token_version !== claims.v) throw new UnauthorizedException('Sign in again');
    if (flag('founderOnly') && row.role !== 'founder') throw new ForbiddenException('Founder only');
    request.user = { username: row.username, role: row.role } satisfies User;
    return true;
  }
}

@Controller('auth')
export class AuthController {
  constructor(private readonly db: Db, private readonly jwt: JwtService) {}

  @Public() @Throttle({ default: { limit: 10, ttl: 60_000 } }) @Post('login') @HttpCode(200)
  @ApiBody({ schema: { type: 'object', required: ['username', 'password'], properties: { username: { type: 'string' }, password: { type: 'string', format: 'password' } } } })
  async login(@Body() body: LoginDto) {
    const [user] = await this.db.query<UserRow>('select * from users where username = $1', [body.username.trim().toLowerCase()]);
    if (user?.locked_until && user.locked_until.getTime() > Date.now()) throw new HttpException('Too many wrong attempts. Try again later.', 429);
    if (!user || !(await checkPassword(body.password, user.password_hash))) {
      if (user) await this.db.query(
        `update users set failed_count = case when failed_count + 1 >= $2 then 0 else failed_count + 1 end,
           locked_until = case when failed_count + 1 >= $2 then now() + make_interval(mins => $3) else null end where username = $1`,
        [user.username, MAX_ATTEMPTS, LOCK_MINUTES]);
      throw new UnauthorizedException('Wrong username or password');
    }
    await this.db.query('update users set failed_count = 0, locked_until = null where username = $1', [user.username]);
    await audit(this.db.query, user.username, 'login', 'signed in');
    return this.session(user.username, user.role, user.token_version);
  }

  @Get('me') me(@CurrentUser() user: User) { return user; }

  @Post('password') @HttpCode(200)
  async password(@CurrentUser() user: User, @Body() body: PasswordDto) {
    const [row] = await this.db.query<UserRow>('select * from users where username = $1', [user.username]);
    if (!(await checkPassword(body.current, row.password_hash))) throw new BadRequestException('The current password is wrong');
    refuse(body.next, user.username);
    const [updated] = await this.db.query<UserRow>('update users set password_hash = $2, token_version = token_version + 1 where username = $1 returning token_version',
      [user.username, await hashPassword(body.next)]);
    await audit(this.db.query, user.username, 'password-change');
    return this.session(user.username, user.role, updated.token_version);
  }

  /** The founder gives the admin a new password if it is forgotten. */
  @FounderOnly() @Throttle({ default: { limit: 5, ttl: 60_000 } }) @Post('reset-admin') @HttpCode(200)
  async resetAdmin(@CurrentUser() user: User, @Body() body: ResetDto) {
    const [founder] = await this.db.query<UserRow>('select * from users where username = $1', [user.username]);
    if (!(await checkPassword(body.password, founder.password_hash))) throw new BadRequestException('Your password is not correct');
    // the account is found by its role: its sign-in name may be a mobile number
    const [target] = await this.db.query<UserRow>(`select username from users where role = 'admin'`);
    refuse(body.next, target?.username ?? 'admin');
    const hash = await hashPassword(body.next);
    const reset = await this.db.query(`update users set password_hash = $1, token_version = token_version + 1, failed_count = 0, locked_until = null
      where role = 'admin' returning 1`, [hash]);
    if (!reset.length) await this.db.query(`insert into users (username, role, password_hash) values ('admin', 'admin', $1)`, [hash]);
    await audit(this.db.query, user.username, 'password-reset', 'admin password set by founder');
    return { ok: true };
  }

  private async session(username: string, role: User['role'], v: number) {
    return { token: await this.jwt.signAsync({ sub: username, v }), username, role };
  }
}

/** Creates the two accounts the first time, from passwords given in the environment. There is no built-in password. */
@Injectable()
export class FirstAccounts implements OnApplicationBootstrap {
  constructor(private readonly db: Db) {}

  async onApplicationBootstrap(): Promise<void> {
    if ((await this.db.query('select 1 from users limit 1')).length) return;
    const { founderPassword, adminPassword } = config();
    if (!founderPassword || founderPassword.length < MIN_PASSWORD) throw new Error(`Set FOUNDER_PASSWORD (at least ${MIN_PASSWORD} characters) for the first start`);
    for (const [name, password] of [['founder', founderPassword], ['admin', adminPassword]] as const) {
      if (!password) continue;
      if (password.length < MIN_PASSWORD) throw new Error(`ADMIN_PASSWORD needs at least ${MIN_PASSWORD} characters`);
      await this.db.query('insert into users (username, role, password_hash) values ($1, $1, $2) on conflict do nothing', [name, await hashPassword(password)]);
    }
  }
}

@Module({
  imports: [JwtModule.registerAsync({ useFactory: () => ({ secret: config().jwtSecret, signOptions: { expiresIn: '8h' } }) })],
  controllers: [AuthController],
  providers: [FirstAccounts, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AuthModule {}
