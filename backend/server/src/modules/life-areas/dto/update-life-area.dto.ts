import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsDefined, IsInt, IsNotEmpty, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';

import { MAX_ENTITY_VERSION, MIN_ENTITY_VERSION, parseStrictEntityVersionQuery } from '../../../common/validation/version.util';
import { CreateLifeAreaDto } from './create-life-area.dto';

export class UpdateLifeAreaDto {
  @ApiPropertyOptional({ example: 'Health & Rest', maxLength: 80, description: 'Non-null, non-blank name when provided' })
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'name must not be empty or whitespace' })
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional({ example: 'Sleep, gentle movement, and energy care', maxLength: 500, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional({ example: '#10B981', maxLength: 7, pattern: '^#[0-9A-Fa-f]{6}$', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(7)
  @Matches(/^#[0-9A-Fa-f]{6}$/, { message: 'colorHex must be a valid 6-digit hex color (e.g. #10B981)' })
  colorHex?: string | null;

  @ApiPropertyOptional({ example: 'leaf', maxLength: 50, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  icon?: string | null;

  @ApiPropertyOptional({ example: 0, minimum: 0, description: 'Non-null integer when provided' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ example: false, description: 'Non-null boolean when provided' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isArchived?: boolean;

  @ApiProperty({
    example: 1,
    minimum: MIN_ENTITY_VERSION,
    maximum: MAX_ENTITY_VERSION,
    description: `Required expected entity version (${MIN_ENTITY_VERSION}..${MAX_ENTITY_VERSION}) for atomic optimistic concurrency control`,
  })
  @IsDefined({ message: 'version is required' })
  @IsInt()
  @Min(MIN_ENTITY_VERSION)
  @Max(MAX_ENTITY_VERSION)
  version: number;
}

export class ReplaceLifeAreaDto extends CreateLifeAreaDto {
  @ApiPropertyOptional({ example: 1, description: 'Optional identifier echoed by CRUDForge PUT payloads; must match path :id if provided' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(1)
  id?: number;

  @ApiProperty({
    example: 1,
    minimum: MIN_ENTITY_VERSION,
    maximum: MAX_ENTITY_VERSION,
    description: `Required expected entity version (${MIN_ENTITY_VERSION}..${MAX_ENTITY_VERSION}) for atomic optimistic concurrency control`,
  })
  @IsDefined({ message: 'version is required' })
  @IsInt()
  @Min(MIN_ENTITY_VERSION)
  @Max(MAX_ENTITY_VERSION)
  version: number;
}

export class ArchiveLifeAreaDto {
  @ApiProperty({
    example: 1,
    minimum: MIN_ENTITY_VERSION,
    maximum: MAX_ENTITY_VERSION,
    description: `Required expected entity version (${MIN_ENTITY_VERSION}..${MAX_ENTITY_VERSION}) for atomic optimistic concurrency control`,
  })
  @IsDefined({ message: 'version is required' })
  @IsInt()
  @Min(MIN_ENTITY_VERSION)
  @Max(MAX_ENTITY_VERSION)
  version: number;
}

export class DeleteLifeAreaQueryDto {
  @ApiProperty({
    example: 1,
    minimum: MIN_ENTITY_VERSION,
    maximum: MAX_ENTITY_VERSION,
    description: `Required expected entity version (${MIN_ENTITY_VERSION}..${MAX_ENTITY_VERSION}) for atomic soft-delete concurrency control`,
  })
  @IsDefined({ message: 'version query parameter is required' })
  @Transform(({ value }) => parseStrictEntityVersionQuery(value))
  @IsInt()
  @Min(MIN_ENTITY_VERSION)
  @Max(MAX_ENTITY_VERSION)
  version: number;
}
