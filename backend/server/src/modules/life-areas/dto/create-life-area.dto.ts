import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, Min, ValidateIf } from 'class-validator';

export class CreateLifeAreaDto {
  @ApiProperty({ example: 'Health & Rest', maxLength: 80, description: 'Unique active name of the life area (trimmed, non-blank)' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'name must not be empty or whitespace' })
  @MaxLength(80)
  name: string;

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

  @ApiPropertyOptional({ example: 0, default: 0, minimum: 0 })
  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ example: false, default: false })
  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isArchived?: boolean;
}
