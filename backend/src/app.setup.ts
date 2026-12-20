import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter, NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import express, { Express } from 'express';
import { AppModule } from './app.module';
import { DomainExceptionFilter } from './core/filters/domain-exception.filter';
import { PrismaExceptionFilter } from './core/filters/prisma-exception.filter';

export function parseAllowedOrigins(): string[] | boolean {
  const raw = process.env.FRONTEND_URL;
  if (!raw || raw.trim() === '*') return true;
  return raw
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function configureNestApp(app: INestApplication): void {
  app.setGlobalPrefix('api', { exclude: ['/'] });

  app.enableCors({
    origin: parseAllowedOrigins(),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  });

  app.useGlobalFilters(new DomainExceptionFilter(), new PrismaExceptionFilter());

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('High School Library Management API (THPT)')
    .setDescription(
      'Hệ thống Quản lý Thư viện Trường Trung học Phổ thông (NestJS + Prisma + NeonDB)',
    )
    .setVersion('2.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    customCssUrl:
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.2/swagger-ui.min.css',
    customJs: [
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.2/swagger-ui-bundle.min.js',
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.18.2/swagger-ui-standalone-preset.min.js',
    ],
  });
}

let cachedServer: Express | null = null;

/**
 * Serverless handler factory for Vercel deployment (caches NestJS app across warm invocations).
 */
export async function getVercelServer(): Promise<Express> {
  if (cachedServer) return cachedServer;

  const expressApp = express();
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
    new ExpressAdapter(expressApp),
  );
  configureNestApp(app);
  await app.init();

  cachedServer = expressApp;
  return expressApp;
}
