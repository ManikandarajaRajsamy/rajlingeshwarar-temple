import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Query } from '../db/db.service';

export interface User { username: string; role: 'founder' | 'admin'; }
/** Routes are closed unless marked with this. */
export const Public = () => SetMetadata('public', true);
export const FounderOnly = () => SetMetadata('founderOnly', true);
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): User => ctx.switchToHttp().getRequest().user);

export const newId = (prefix: string): string => `${prefix}-${randomUUID()}`;
export const audit = (query: Query, user: string, action: string, detail = '') =>
  query('insert into audit (username, action, detail) values ($1, $2, $3)', [user, action, detail]);
