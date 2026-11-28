import * as fs from 'fs';
import * as path from 'path';

process.env.BACKEND_ENV = 'test';

import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from '../src/app.module';
import { config } from '../src/config';

async function exportOpenApi(): Promise<void> {
  const app = await NestFactory.create(AppModule, { logger: false });
  const options = new DocumentBuilder()
    .setTitle(config.get('jhipster.swagger.title'))
    .setDescription(config.get('jhipster.swagger.description'))
    .setVersion(config.get('jhipster.swagger.version'))
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, options);
  const outputPath = path.resolve(__dirname, '..', '..', '..', 'docs', 'api', 'openapi.json');
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(document, null, 2)}\n`, 'utf8');
  await app.close();
  console.log(`Exported OpenAPI 3.0 specification to ${outputPath}`);
}

exportOpenApi().catch(error => {
  console.error('Failed to export OpenAPI specification:', error);
  process.exit(1);
});
