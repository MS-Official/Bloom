import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, Min, ValidateIf } from 'class-validator';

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

  @ApiPropertyOptional({ example: 1, minimum: 1, description: 'Expected entity version for atomic optimistic concurrency control' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(1)
  version?: number;
}

export class ReplaceLifeAreaDto extends CreateLifeAreaDto {
  @ApiPropertyOptional({ example: 1, description: 'Optional identifier echoed by CRUDForge PUT payloads; must match path :id if provided' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(1)
  id?: number;

  @ApiPropertyOptional({ example: 1, minimum: 1, description: 'Expected entity version for atomic optimistic concurrency control' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(1)
  version?: number;
}

export class ArchiveLifeAreaDto {
  @ApiPropertyOptional({ example: 1, minimum: 1, description: 'Expected entity version for atomic optimistic concurrency control' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(1)
  version?: number;
}

export class DeleteLifeAreaQueryDto {
  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    description: 'Optional expected entity version for atomic soft-delete concurrency control',
  })
  @ValidateIf((_object, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version?: number;
}
