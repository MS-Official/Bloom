import { describe, expect, it, jest } from '@jest/globals';
import { Response } from 'express';

import { HeaderUtil } from '../../src/client/header-util';
import { Page, PageRequest } from '../../src/domain/base/pagination.entity';

describe('HeaderUtil.addPaginationHeaders', () => {
  const createMockResponse = (url: string): { res: Response; headers: Record<string, string> } => {
    const headers: Record<string, string> = {};
    const res = {
      req: { url },
      set: jest.fn((key: string, value: string) => {
        headers[key] = value;
      }),
    } as unknown as Response;
    return { res, headers };
  };

  it('computes total pages correctly on middle page instead of using total item count', () => {
    const { res, headers } = createMockResponse('/api/users?page=1&size=20');
    HeaderUtil.addPaginationHeaders(res, new Page([], 45, new PageRequest(1, 20)));

    expect(headers['X-Total-Count']).toBe('45');
    expect(headers.Link).toContain('page=2&size=20>; rel="next"');
    expect(headers.Link).toContain('page=0&size=20>; rel="prev"');
    expect(headers.Link).toContain('page=2&size=20>; rel="last"');
    expect(headers.Link).toContain('page=0&size=20>; rel="first"');
  });

  it('omits next link on the last page and handles empty datasets cleanly', () => {
    const lastPageMock = createMockResponse('/api/users?page=2&size=20');
    HeaderUtil.addPaginationHeaders(lastPageMock.res, new Page([], 45, new PageRequest(2, 20)));
    expect(lastPageMock.headers.Link).not.toContain('rel="next"');
    expect(lastPageMock.headers.Link).toContain('page=1&size=20>; rel="prev"');
    expect(lastPageMock.headers.Link).toContain('page=2&size=20>; rel="last"');

    const emptyMock = createMockResponse('/api/users?page=0&size=20');
    HeaderUtil.addPaginationHeaders(emptyMock.res, new Page([], 0, new PageRequest(0, 20)));
    expect(emptyMock.headers['X-Total-Count']).toBe('0');
    expect(emptyMock.headers.Link).not.toContain('rel="next"');
    expect(emptyMock.headers.Link).not.toContain('rel="prev"');
    expect(emptyMock.headers.Link).toContain('page=0&size=20>; rel="last"');
  });
});
