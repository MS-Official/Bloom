import { BadRequestException, INestApplication, ValidationError, ValidationPipe } from '@nestjs/common';

import { ValidationErrorDetailDto } from './common/dto/error-response.dto';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

export function flattenValidationErrors(errors: ValidationError[], parentPath = ''): ValidationErrorDetailDto[] {
  const details: ValidationErrorDetailDto[] = [];

  for (const error of errors) {
    const field = parentPath ? `${parentPath}.${error.property}` : error.property;
    if (error.constraints) {
      details.push({
        field,
        constraints: Object.values(error.constraints),
      });
    }
    if (error.children && error.children.length > 0) {
      details.push(...flattenValidationErrors(error.children, field));
    }
  }

  return details;
}

export function resolveCorsOptions(): boolean | { origin: string[]; credentials: boolean; exposedHeaders: string[] } {
  const exposedHeaders = ['X-Total-Count', 'Link', 'Authorization'];
  const configuredOrigins = process.env.CORS_ALLOWED_ORIGINS;
  if (configuredOrigins && configuredOrigins.trim().length > 0) {
    const origins = configuredOrigins
      .split(',')
      .map(origin => origin.trim())
      .filter(Boolean);
    return { origin: origins, credentials: true, exposedHeaders };
  }

  const env = process.env.BACKEND_ENV || 'dev';
  if (env === 'prod') {
    return false;
  }

  return {
    origin: ['http://localhost:3000', 'http://localhost:4200', 'http://localhost:5173', 'http://localhost:8080', 'http://127.0.0.1:8080'],
    credentials: true,
    exposedHeaders,
  };
}

export function configureApp(app: INestApplication): void {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      forbidUnknownValues: false,
      exceptionFactory: (errors: ValidationError[]): BadRequestException => {
        const details = flattenValidationErrors(errors);
        return new BadRequestException({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Validation failed',
          details,
        });
      },
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());

  const httpInstance = app.getHttpAdapter().getInstance();
  httpInstance.disable('x-powered-by');
  httpInstance.set('etag', false);
}
