import { BadRequestException } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class PageQueryDto {
  @ApiPropertyOptional({ example: 0, default: 0, minimum: 0, description: 'Zero-based page index' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  page = 0;

  @ApiPropertyOptional({ example: 20, default: 20, minimum: 1, maximum: 100, description: 'Items per page (max 100)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  size = 20;

  @ApiPropertyOptional({ example: 'id,ASC', description: 'Sort specification in field,ASC|DESC format' })
  @IsOptional()
  @IsString()
  sort?: string;
}

export class PaginationMetaDto {
  @ApiProperty({ example: 0, description: 'Zero-based page index' })
  page: number;

  @ApiProperty({ example: 20, description: 'Items per page' })
  size: number;

  @ApiProperty({ example: 42, description: 'Total matching items' })
  total: number;

  @ApiProperty({ example: 3, description: 'Total pages (0 when total is 0)' })
  totalPages: number;
}

export class PaginatedResponseDto<T> {
  @ApiProperty({ isArray: true, description: 'Page items' })
  data: T[];

  @ApiProperty({ type: PaginationMetaDto, description: 'Pagination metadata' })
  meta: PaginationMetaDto;

  static from<T>(data: T[], total: number, page: number, size: number): PaginatedResponseDto<T> {
    const safeSize = Math.max(1, size);
    const totalPages = total === 0 ? 0 : Math.ceil(total / safeSize);
    return {
      data,
      meta: {
        page,
        size: safeSize,
        total,
        totalPages,
      },
    };
  }
}

export type SortDirection = 'ASC' | 'DESC';

export function parseSortParam<const TField extends string>(
  sort: string | undefined,
  allowedFields: readonly TField[],
  defaultField: TField,
  defaultDirection: SortDirection = 'ASC',
): Record<TField, SortDirection> {
  if (!sort || !sort.trim()) {
    return { [defaultField]: defaultDirection } as Record<TField, SortDirection>;
  }

  const parts = sort.split(',').map(part => part.trim());
  const [rawField, rawDirection] = parts;

  if (parts.length > 2 || !rawField || !(allowedFields as readonly string[]).includes(rawField)) {
    throw new BadRequestException(`Invalid sort field "${rawField ?? ''}". Allowed fields: ${allowedFields.join(', ')}`);
  }

  const direction = (rawDirection || defaultDirection).toUpperCase();
  if (direction !== 'ASC' && direction !== 'DESC') {
    throw new BadRequestException(`Invalid sort direction "${rawDirection}". Expected ASC or DESC`);
  }

  return { [rawField as TField]: direction } as Record<TField, SortDirection>;
}
