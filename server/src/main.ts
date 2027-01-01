import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { config } from './config';

async function main(): Promise<void> {
  const { port, origins } = config();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  app.set('trust proxy', 1); // behind the HTTPS proxy, so rate limits see the visitor's address
  app.use(helmet());
  // behind CloudFront: only requests that carry its secret header are answered
  const secret = process.env.ORIGIN_SECRET;
  if (secret) app.use((req: any, res: any, next: () => void) => req.headers['x-origin-secret'] === secret ? next() : res.status(403).end());
  app.enableCors({ origin: origins });
  app.useBodyParser('json', { limit: '30mb' }); // a backup file or a save can carry pictures
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  // Swagger page at /api/docs. It only lists the routes: every private one still needs a sign-in token.
  const docs = new DocumentBuilder().setTitle('Temple API').setDescription('Sign in with POST /api/auth/login, then press Authorize and paste the token.')
    .addBearerAuth().addSecurityRequirements('bearer').build();
  SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, docs));
  await app.listen(port);
  app.getHttpServer().requestTimeout = 30 * 60_000; // a video on a slow mobile connection takes a while
}

main().catch(error => { console.error(error.message ?? error); process.exit(1); });
