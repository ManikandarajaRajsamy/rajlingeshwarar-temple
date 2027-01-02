import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth';
import { Public } from './common/common';
import { ContentModule } from './content/content';
import { ReactionsModule } from './content/reactions';
import { Db, DbModule } from './db/db.service';
import { FilesModule } from './files/files';
import { FinanceModule } from './finance/finance';
import { ReceiptsModule } from './receipts/receipts';
import { RecordsModule } from './records/records';
import { StateModule } from './state/state';

@Controller('health')
class HealthController {
  constructor(private readonly db: Db) {}
  @Public() @Get()
  async health() { await this.db.query('select 1'); return { ok: true }; }
}

@Module({
  imports: [ThrottlerModule.forRoot([{ limit: 300, ttl: 60_000 }]), DbModule, AuthModule, FinanceModule, RecordsModule, ContentModule, ReactionsModule, FilesModule, ReceiptsModule, StateModule],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
