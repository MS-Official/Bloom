import { describe, expect, it } from '@jest/globals';
import { BadRequestException } from '@nestjs/common';

import { PaginatedResponseDto, parseSortParam } from '../../src/common/dto/pagination.dto';

describe('Pagination DTO & Sort Allow-List (ADR-002)', () => {
  it('builds standardized JSON envelope with accurate totalPages', () => {
    expect(PaginatedResponseDto.from(['a', 'b'], 42, 0, 20)).toEqual({
      data: ['a', 'b'],
      meta: { page: 0, size: 20, total: 42, totalPages: 3 },
    });

    expect(PaginatedResponseDto.from([], 0, 0, 20)).toEqual({
      data: [],
      meta: { page: 0, size: 20, total: 0, totalPages: 0 },
    });
  });

  it('parses allow-listed sort fields and defaults cleanly', () => {
    const allowed = ['id', 'name', 'createdDate'] as const;
    expect(parseSortParam(undefined, allowed, 'id', 'ASC')).toEqual({ id: 'ASC' });
    expect(parseSortParam('createdDate,desc', allowed, 'id')).toEqual({ createdDate: 'DESC' });
    expect(parseSortParam('name', allowed, 'id', 'DESC')).toEqual({ name: 'DESC' });
  });

  it('rejects disallowed sort fields and invalid directions with BadRequestException', () => {
    const allowed = ['id', 'name'] as const;
    expect(() => parseSortParam('password,ASC', allowed, 'id')).toThrow(BadRequestException);
    expect(() => parseSortParam('id,SIDEWAYS', allowed, 'id')).toThrow(BadRequestException);
  });
});
