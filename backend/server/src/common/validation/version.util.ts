import { BadRequestException } from '@nestjs/common';

/**
 * Shared optimistic concurrency version bounds matching PostgreSQL signed 32-bit `integer` (`int4`).
 */
export const MIN_ENTITY_VERSION = 1;
export const MAX_ENTITY_VERSION = 2147483647;

export function isValidEntityVersion(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= MIN_ENTITY_VERSION && value <= MAX_ENTITY_VERSION;
}

export function assertValidEntityVersion(value: unknown): asserts value is number {
  if (!isValidEntityVersion(value)) {
    throw new BadRequestException(`version must be an integer between ${MIN_ENTITY_VERSION} and ${MAX_ENTITY_VERSION}`);
  }
}

/**
 * Strictly parses a query-string version parameter (`?version=N`) before class-validator runs.
 * Rejects decimals, signs, empty strings, whitespace-only values, non-numeric tokens, and
 * out-of-range/unsafe integers so they fail DTO validation with structured HTTP 400.
 */
export function parseStrictEntityVersionQuery(value: unknown): unknown {
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d+$/.test(trimmed)) {
      if (trimmed.length > 10) {
        return MAX_ENTITY_VERSION + 1;
      }
      return Number(trimmed);
    }
  }
  return value;
}
