import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional } from 'class-validator';

/**
 * A DTO base object.
 */
export class BaseDTO {
  @ApiPropertyOptional({ description: 'Creator login' })
  @IsOptional()
  createdBy?: string;

  @ApiPropertyOptional({ description: 'Creation timestamp' })
  @IsOptional()
  createdDate?: Date;

  @ApiPropertyOptional({ description: 'Last modifier login' })
  @IsOptional()
  lastModifiedBy?: string;

  @ApiPropertyOptional({ description: 'Last modification timestamp' })
  @IsOptional()
  lastModifiedDate?: Date;
}
