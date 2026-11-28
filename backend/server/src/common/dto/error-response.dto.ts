import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ValidationErrorDetailDto {
  @ApiProperty({ example: 'email', description: 'Field path that failed validation' })
  field: string;

  @ApiProperty({
    type: [String],
    example: ['email must be an email'],
    description: 'Validation failure messages for this field',
  })
  constraints: string[];
}

export class ErrorResponseDto {
  @ApiProperty({ example: 400, description: 'HTTP status code' })
  statusCode: number;

  @ApiProperty({ example: 'Bad Request', description: 'HTTP error name' })
  error: string;

  @ApiProperty({ example: 'Validation failed', description: 'Human-readable summary message' })
  message: string;

  @ApiPropertyOptional({
    type: [ValidationErrorDetailDto],
    description: 'Field-level validation errors when statusCode is 400',
  })
  details?: ValidationErrorDetailDto[];

  @ApiProperty({ example: '/api/register', description: 'Request path' })
  path: string;

  @ApiProperty({ example: '2026-11-28T09:00:00.000Z', description: 'UTC ISO-8601 timestamp' })
  timestamp: string;
}
