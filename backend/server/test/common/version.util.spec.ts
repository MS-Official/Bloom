import { describe, expect, it } from '@jest/globals';
import { BadRequestException } from '@nestjs/common';

import {
  assertValidEntityVersion,
  isValidEntityVersion,
  MAX_ENTITY_VERSION,
  MIN_ENTITY_VERSION,
  parseStrictEntityVersionQuery,
} from '../../src/common/validation/version.util';

describe('version.util (shared signed 32-bit optimistic concurrency bounds)', () => {
  it('accepts integers within [1, 2147483647]', () => {
    expect(isValidEntityVersion(MIN_ENTITY_VERSION)).toBe(true);
    expect(isValidEntityVersion(42)).toBe(true);
    expect(isValidEntityVersion(MAX_ENTITY_VERSION)).toBe(true);
    expect(() => assertValidEntityVersion(1)).not.toThrow();
    expect(() => assertValidEntityVersion(MAX_ENTITY_VERSION)).not.toThrow();
  });

  it('rejects out-of-range, unsafe, fractional, null, missing, and non-numeric values', () => {
    const invalidValues: unknown[] = [undefined, null, 0, -1, 1.5, NaN, Infinity, MAX_ENTITY_VERSION + 1, 9007199254740992, '1', 'abc'];
    for (const val of invalidValues) {
      expect(isValidEntityVersion(val)).toBe(false);
      expect(() => assertValidEntityVersion(val)).toThrow(BadRequestException);
    }
  });

  it('parses strict query version values without silently coercing unsafe or malformed strings', () => {
    expect(parseStrictEntityVersionQuery('1')).toBe(1);
    expect(parseStrictEntityVersionQuery('2147483647')).toBe(2147483647);
    expect(parseStrictEntityVersionQuery('2147483648')).toBe(2147483648);
    expect(parseStrictEntityVersionQuery('9007199254740992')).toBe(MAX_ENTITY_VERSION + 1);
    expect(parseStrictEntityVersionQuery('99999999999999999999')).toBe(MAX_ENTITY_VERSION + 1);
    expect(parseStrictEntityVersionQuery('1.5')).toBe('1.5');
    expect(parseStrictEntityVersionQuery('-1')).toBe('-1');
    expect(parseStrictEntityVersionQuery('')).toBe('');
    expect(parseStrictEntityVersionQuery('abc')).toBe('abc');
  });
});
