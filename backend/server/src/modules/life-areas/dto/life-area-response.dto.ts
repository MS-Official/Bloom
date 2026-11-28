import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import { PaginationMetaDto } from '../../../common/dto/pagination.dto';

export class LifeAreaResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Health & Rest' })
  name: string;

  @ApiPropertyOptional({ example: 'Sleep, gentle movement, and energy care', nullable: true })
  description: string | null;

  @ApiPropertyOptional({ example: '#10B981', nullable: true })
  colorHex: string | null;

  @ApiPropertyOptional({ example: 'leaf', nullable: true })
  icon: string | null;

  @ApiProperty({ example: 0 })
  sortOrder: number;

  @ApiProperty({ example: false })
  isArchived: boolean;

  @ApiProperty({ example: 1, description: 'Optimistic locking version' })
  version: number;

  @ApiPropertyOptional({ example: 'user', nullable: true })
  createdBy: string | null;

  @ApiProperty({ example: '2026-11-28T14:00:00.000Z' })
  createdDate: Date;

  @ApiPropertyOptional({ example: 'user', nullable: true })
  lastModifiedBy: string | null;

  @ApiProperty({ example: '2026-11-28T14:00:00.000Z' })
  lastModifiedDate: Date;
}

export class PaginatedLifeAreaResponseDto {
  @ApiProperty({ type: [LifeAreaResponseDto] })
  data: LifeAreaResponseDto[];

  @ApiProperty({ type: PaginationMetaDto })
  meta: PaginationMetaDto;
}
