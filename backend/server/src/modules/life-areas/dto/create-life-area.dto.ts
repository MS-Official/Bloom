import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';

export class CreateLifeAreaDto {
  @ApiProperty({ example: 'Health & Rest', maxLength: 80, description: 'Unique active name of the life area' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;

  @ApiPropertyOptional({ example: 'Sleep, gentle movement, and energy care', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional({ example: '#10B981', maxLength: 7, pattern: '^#[0-9A-Fa-f]{6}$' })
  @IsOptional()
  @IsString()
  @MaxLength(7)
  @Matches(/^#[0-9A-Fa-f]{6}$/, { message: 'colorHex must be a valid 6-digit hex color (e.g. #10B981)' })
  colorHex?: string | null;

  @ApiPropertyOptional({ example: 'leaf', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  icon?: string | null;

  @ApiPropertyOptional({ example: 0, default: 0, minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  isArchived?: boolean;
}
