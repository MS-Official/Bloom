import * as path from 'path';

import * as dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '..', '.env'), quiet: true });

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import { configureApp, resolveCorsOptions } from './app.setup';
import { config, getJwtSecret } from './config';
import { setupSwagger } from './swagger';

const logger: Logger = new Logger('Main');
const port = process.env.NODE_SERVER_PORT || config.get('server.port');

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
  configureApp(app);

  if (shouldEnableSwagger()) {
    setupSwagger(app);
  } else {
    logger.log('Swagger UI is disabled for this environment (set SWAGGER_ENABLED=true to enable)');
  }

  await app.listen(port);
  logger.log(`Application listening on port ${port}`);
}

bootstrap();
