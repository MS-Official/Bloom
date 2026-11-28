import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

import { PageQueryDto } from '../../../common/dto/pagination.dto';

export class LifeAreaQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ example: false, description: 'Filter by archive state' })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true) return true;
    if (value === 'false' || value === false) return false;
    return value;
  })
  @IsBoolean()
  isArchived?: boolean;

  @ApiPropertyOptional({ example: 'health', maxLength: 80, description: 'Case-insensitive substring search on name or description' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string;
}
