import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Request, Response } from 'express';

import { ErrorResponseDto, ValidationErrorDetailDto } from '../dto/error-response.dto';

interface StructuredHttpResponse {
  message?: string | string[];
  error?: string;
  details?: ValidationErrorDetailDto[];
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const path = request?.originalUrl?.split('?')[0] || request?.url || '/';
    const timestamp = new Date().toISOString();

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      const body = this.normalizeHttpException(statusCode, exceptionResponse, path, timestamp);
      response.status(statusCode).json(body);
      return;
    }

    // Handle PostgreSQL constraint errors safely without leaking SQL details
    const pgCode =
      (exception as { driverError?: { code?: string }; code?: string })?.driverError?.code ?? (exception as { code?: string })?.code;
    if (pgCode === '23505') {
      const conflictBody: ErrorResponseDto = {
        statusCode: HttpStatus.CONFLICT,
        error: 'Conflict',
        message: 'Resource already exists',
        path,
        timestamp,
      };
      response.status(HttpStatus.CONFLICT).json(conflictBody);
      return;
    }
    if (pgCode === '23503') {
      const badRefBody: ErrorResponseDto = {
        statusCode: HttpStatus.BAD_REQUEST,
        error: 'Bad Request',
        message: 'Referenced resource does not exist',
        path,
        timestamp,
      };
      response.status(HttpStatus.BAD_REQUEST).json(badRefBody);
      return;
    }

    // Sanitized 500 response — never leak stack traces or request bodies
    const errorMessage = exception instanceof Error ? exception.message : 'Unexpected error';
    this.logger.error(`Unhandled exception on ${request?.method ?? 'UNKNOWN'} ${path}: ${errorMessage}`);
    const internalBody: ErrorResponseDto = {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: 'Internal server error',
      path,
      timestamp,
    };
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(internalBody);
  }

  private normalizeHttpException(
    statusCode: number,
    exceptionResponse: string | object,
    path: string,
    timestamp: string,
  ): ErrorResponseDto {
    const defaultError = HttpStatus[statusCode]
      ? String(HttpStatus[statusCode])
          .toLowerCase()
          .replace(/_/g, ' ')
          .replace(/\b\w/g, char => char.toUpperCase())
      : 'Error';

    if (typeof exceptionResponse === 'string') {
      return {
        statusCode,
        error: defaultError,
        message: statusCode >= 500 ? 'Internal server error' : exceptionResponse,
        path,
        timestamp,
      };
    }

    const structured = exceptionResponse as StructuredHttpResponse;
    const rawMessage = structured.message;
    const message =
      statusCode >= 500 ? 'Internal server error' : Array.isArray(rawMessage) ? rawMessage[0] || defaultError : rawMessage || defaultError;

    const body: ErrorResponseDto = {
      statusCode,
      error: structured.error || defaultError,
      message,
      path,
      timestamp,
    };

    if (Array.isArray(structured.details) && structured.details.length > 0 && statusCode < 500) {
      body.details = structured.details;
    }

    return body;
  }
}
