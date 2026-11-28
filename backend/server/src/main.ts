import * as path from 'path';

import * as dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '..', '.env'), quiet: true });

import { BadRequestException, Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import { config, getJwtSecret } from './config';
import { setupSwagger } from './swagger';

const logger: Logger = new Logger('Main');
const port = process.env.NODE_SERVER_PORT || config.get('server.port');

function resolveCorsOptions(): boolean | { origin: string[]; credentials: boolean } {
  const configuredOrigins = process.env.CORS_ALLOWED_ORIGINS;
  if (configuredOrigins && configuredOrigins.trim().length > 0) {
    const origins = configuredOrigins
      .split(',')
      .map(origin => origin.trim())
      .filter(Boolean);
    return { origin: origins, credentials: true };
  }

  const env = process.env.BACKEND_ENV || 'dev';
  if (env === 'prod') {
    return false;
  }

  return {
    origin: ['http://localhost:3000', 'http://localhost:4200', 'http://localhost:5173', 'http://localhost:8080', 'http://127.0.0.1:8080'],
    credentials: true,
  };
}

function shouldEnableSwagger(): boolean {
  if (process.env.SWAGGER_ENABLED !== undefined) {
    return process.env.SWAGGER_ENABLED === 'true';
  }
  return (process.env.BACKEND_ENV || 'dev') !== 'prod';
}

async function bootstrap(): Promise<void> {
  // Fail fast if JWT signing secret is missing or weak
  getJwtSecret();

  const appOptions = { cors: resolveCorsOptions() };
  const app = await NestFactory.create(AppModule, appOptions);
  app.useGlobalPipes(
    new ValidationPipe({
      exceptionFactory: (): BadRequestException => new BadRequestException('Validation error'),
      // https://github.com/nestjs/nest/issues/10683#issuecomment-1349614194
      forbidUnknownValues: false,
    }),
  );

  // Harden HTTP headers and disable cache ETag
  const httpInstance = app.getHttpAdapter().getInstance();
  httpInstance.disable('x-powered-by');
  httpInstance.set('etag', false);

  if (shouldEnableSwagger()) {
    setupSwagger(app);
  } else {
    logger.log('Swagger UI is disabled for this environment (set SWAGGER_ENABLED=true to enable)');
  }

  await app.listen(port);
  logger.log(`Application listening on port ${port}`);
}

bootstrap();
