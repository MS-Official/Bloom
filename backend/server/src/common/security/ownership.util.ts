import { NotFoundException, UnauthorizedException } from '@nestjs/common';

import { RoleType } from '../../security/role-type';

export interface AuthenticatedActor {
  id?: number;
  login?: string;
  authorities?: string[];
}

export interface OwnedRecord {
  ownerId: number;
}

export function isAdminUser(actor?: AuthenticatedActor | null): boolean {
  return !!actor?.authorities?.includes(RoleType.ADMIN);
}

export function requireAuthenticatedUserId(actor?: AuthenticatedActor | null): number {
  if (!actor || typeof actor.id !== 'number' || !Number.isInteger(actor.id) || actor.id <= 0) {
    throw new UnauthorizedException('Authenticated user identifier is required');
  }
  return actor.id;
}

export function scopeByOwner<TWhere extends Record<string, unknown>>(
  where: TWhere,
  actor?: AuthenticatedActor | null,
  allowAdminBypass = false,
): TWhere & { ownerId?: number } {
  const userId = requireAuthenticatedUserId(actor);
  if (allowAdminBypass && isAdminUser(actor)) {
    return { ...where };
  }
  return {
    ...where,
    ownerId: userId,
  };
}

/**
 * Enforces owner isolation on fetched records.
 * Throws 404 Not Found for both missing and cross-user records to prevent ID enumeration.
 */
export function assertOwnedOrNotFound<T extends OwnedRecord>(
  record: T | null | undefined,
  actor?: AuthenticatedActor | null,
  resourceName = 'Resource',
  allowAdminBypass = false,
): T {
  const userId = requireAuthenticatedUserId(actor);
  if (!record) {
    throw new NotFoundException(`${resourceName} not found`);
  }
  if (record.ownerId !== userId && !(allowAdminBypass && isAdminUser(actor))) {
    throw new NotFoundException(`${resourceName} not found`);
  }
  return record;
}
