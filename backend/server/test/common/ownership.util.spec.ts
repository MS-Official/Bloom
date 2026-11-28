import { describe, expect, it } from '@jest/globals';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';

import { assertOwnedOrNotFound, isAdminUser, requireAuthenticatedUserId, scopeByOwner } from '../../src/common/security/ownership.util';
import { RoleType } from '../../src/security/role-type';

describe('Ownership & Cross-User Isolation Helpers', () => {
  const userA = { id: 10, login: 'alice', authorities: [RoleType.USER] };
  const userB = { id: 20, login: 'bob', authorities: [RoleType.USER] };
  const admin = { id: 1, login: 'admin', authorities: [RoleType.ADMIN, RoleType.USER] };

  it('rejects missing or invalid authenticated actors', () => {
    expect(() => requireAuthenticatedUserId(undefined)).toThrow(UnauthorizedException);
    expect(() => requireAuthenticatedUserId({ login: 'anon' })).toThrow(UnauthorizedException);
    expect(requireAuthenticatedUserId(userA)).toBe(10);
  });

  it('scopes queries to authenticated owner and supports explicit admin bypass only when opted in', () => {
    expect(scopeByOwner({ isArchived: false }, userA)).toEqual({ isArchived: false, ownerId: 10 });
    expect(scopeByOwner({ isArchived: false }, admin)).toEqual({ isArchived: false, ownerId: 1 });
    expect(scopeByOwner({ isArchived: false }, admin, true)).toEqual({ isArchived: false });
    expect(isAdminUser(admin)).toBe(true);
    expect(isAdminUser(userA)).toBe(false);
  });

  it('returns owned record and throws 404 for foreign or missing records', () => {
    const aliceRecord = { id: 1, ownerId: 10, name: 'Health' };
    expect(assertOwnedOrNotFound(aliceRecord, userA, 'LifeArea')).toBe(aliceRecord);
    expect(() => assertOwnedOrNotFound(aliceRecord, userB, 'LifeArea')).toThrow(NotFoundException);
    expect(() => assertOwnedOrNotFound(null, userA, 'LifeArea')).toThrow(NotFoundException);
    expect(() => assertOwnedOrNotFound(aliceRecord, admin, 'LifeArea', false)).toThrow(NotFoundException);
    expect(assertOwnedOrNotFound(aliceRecord, admin, 'LifeArea', true)).toBe(aliceRecord);
  });
});
