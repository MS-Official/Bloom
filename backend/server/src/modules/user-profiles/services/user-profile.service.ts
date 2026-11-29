import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';

import { AuthenticatedActor, requireAuthenticatedUserId } from '../../../common/security/ownership.util';
import { assertValidEntityVersion, MAX_ENTITY_VERSION } from '../../../common/validation/version.util';
import { LifeArea } from '../../life-areas/entities/life-area.entity';
import { ReplaceUserProfileDto, UpdateUserProfileDto, UserProfileResponseDto } from '../dto/user-profile.dto';
import { UserProfile } from '../entities/user-profile.entity';
import { UserProfileMapper, UserProfileRawRow } from '../mappers/user-profile.mapper';
import { assertValidQuietHoursPair, DEFAULT_USER_PROFILE } from '../validation/profile-validators';

const RETURNING_COLUMNS =
  'id, display_name, bio, timezone, locale, week_starts_on, theme_preference, gentle_mode_enabled, notifications_enabled, quiet_hours_start, quiet_hours_end, default_life_area_id, version, created_by, created_date, last_modified_by, last_modified_date';

@Injectable()
export class UserProfileService {
  constructor(
    @InjectRepository(UserProfile)
    private readonly userProfileRepository: Repository<UserProfile>,
  ) {}

  /**
   * Lazy, idempotent singleton profile provisioning (D-1).
   * Safe under concurrent first-access requests via UNIQUE (owner_id) + ON CONFLICT DO NOTHING.
   */
  async getOrProvision(actor?: AuthenticatedActor): Promise<UserProfileResponseDto> {
    const ownerId = requireAuthenticatedUserId(actor);
    const existing = await this.findLiveOwned(this.userProfileRepository.manager, ownerId);
    if (existing) {
      return UserProfileMapper.toResponseDto(existing);
    }

    const now = new Date();
    const login = actor?.login ?? null;
    await this.userProfileRepository
      .createQueryBuilder()
      .insert()
      .into(UserProfile)
      .values({
        ownerId,
        displayName: DEFAULT_USER_PROFILE.displayName,
        bio: DEFAULT_USER_PROFILE.bio,
        timezone: DEFAULT_USER_PROFILE.timezone,
        locale: DEFAULT_USER_PROFILE.locale,
        weekStartsOn: DEFAULT_USER_PROFILE.weekStartsOn,
        themePreference: DEFAULT_USER_PROFILE.themePreference,
        gentleModeEnabled: DEFAULT_USER_PROFILE.gentleModeEnabled,
        notificationsEnabled: DEFAULT_USER_PROFILE.notificationsEnabled,
        quietHoursStart: DEFAULT_USER_PROFILE.quietHoursStart,
        quietHoursEnd: DEFAULT_USER_PROFILE.quietHoursEnd,
        defaultLifeAreaId: DEFAULT_USER_PROFILE.defaultLifeAreaId,
        version: 1,
        createdBy: login,
        createdDate: now,
        lastModifiedBy: login,
        lastModifiedDate: now,
      })
      .orIgnore()
      .execute();

    const provisioned = await this.findLiveOwned(this.userProfileRepository.manager, ownerId);
    if (!provisioned) {
      throw new NotFoundException('UserProfile not found');
    }
    return UserProfileMapper.toResponseDto(provisioned);
  }

  /**
   * Full replacement of writable profile preferences (PUT /api/profile).
   * Omitted optional nullable fields reset to null.
   */
  async replace(dto: ReplaceUserProfileDto, actor?: AuthenticatedActor): Promise<UserProfileResponseDto> {
    assertValidEntityVersion(dto.version);
    const ownerId = requireAuthenticatedUserId(actor);

    const quietHoursStart = dto.quietHoursStart ?? null;
    const quietHoursEnd = dto.quietHoursEnd ?? null;
    assertValidQuietHoursPair(quietHoursStart, quietHoursEnd);

    const defaultLifeAreaId = dto.defaultLifeAreaId ?? null;
    const now = new Date();

    return this.userProfileRepository.manager.transaction(async manager => {
      // Canonical lock order: lock life_areas (FOR SHARE) BEFORE user_profiles to prevent deadlocks
      if (defaultLifeAreaId !== null) {
        await this.assertOwnedActiveLifeArea(manager, ownerId, defaultLifeAreaId);
      }

      const updateValues: QueryDeepPartialEntity<UserProfile> = {
        displayName: dto.displayName ?? null,
        bio: dto.bio ?? null,
        timezone: dto.timezone,
        locale: dto.locale,
        weekStartsOn: dto.weekStartsOn,
        themePreference: dto.themePreference,
        gentleModeEnabled: dto.gentleModeEnabled,
        notificationsEnabled: dto.notificationsEnabled,
        quietHoursStart,
        quietHoursEnd,
        defaultLifeAreaId,
        lastModifiedBy: actor?.login ?? null,
        lastModifiedDate: now,
        version: () => '"version" + 1',
      };

      return this.executeAtomicUpdate(manager, ownerId, updateValues, dto.version);
    });
  }

  /**
   * Partial update of selected profile preferences (PATCH /api/profile).
   * Validates the complete merged state (including quiet-hours pairing) inside a transaction.
   * An empty patch (`{ version }`) still validates the current merged state and increments version atomically.
   */
  async update(dto: UpdateUserProfileDto, actor?: AuthenticatedActor): Promise<UserProfileResponseDto> {
    assertValidEntityVersion(dto.version);
    const ownerId = requireAuthenticatedUserId(actor);
    const isPostgres = this.userProfileRepository.manager.connection.options.type === 'postgres';

    return this.userProfileRepository.manager.transaction(async manager => {
      // Canonical lock order: lock life_areas (FOR SHARE) BEFORE user_profiles to prevent deadlocks
      if (dto.defaultLifeAreaId !== undefined && dto.defaultLifeAreaId !== null) {
        await this.assertOwnedActiveLifeArea(manager, ownerId, dto.defaultLifeAreaId);
      }

      const currentQb = manager
        .createQueryBuilder(UserProfile, 'profile')
        .where('profile.owner_id = :ownerId', { ownerId })
        .andWhere('profile.deleted_at IS NULL');
      if (isPostgres) {
        currentQb.setLock('pessimistic_write');
      }

      const current = await currentQb.getOne();
      if (!current) {
        throw new NotFoundException('UserProfile not found');
      }

      const mergedQuietHoursStart = dto.quietHoursStart !== undefined ? dto.quietHoursStart : (current.quietHoursStart ?? null);
      const mergedQuietHoursEnd = dto.quietHoursEnd !== undefined ? dto.quietHoursEnd : (current.quietHoursEnd ?? null);
      assertValidQuietHoursPair(mergedQuietHoursStart, mergedQuietHoursEnd);

      const updateValues: QueryDeepPartialEntity<UserProfile> = {
        lastModifiedBy: actor?.login ?? null,
        lastModifiedDate: new Date(),
        version: () => '"version" + 1',
      };

      if (dto.displayName !== undefined) updateValues.displayName = dto.displayName;
      if (dto.bio !== undefined) updateValues.bio = dto.bio;
      if (dto.timezone !== undefined) updateValues.timezone = dto.timezone;
      if (dto.locale !== undefined) updateValues.locale = dto.locale;
      if (dto.weekStartsOn !== undefined) updateValues.weekStartsOn = dto.weekStartsOn;
      if (dto.themePreference !== undefined) updateValues.themePreference = dto.themePreference;
      if (dto.gentleModeEnabled !== undefined) updateValues.gentleModeEnabled = dto.gentleModeEnabled;
      if (dto.notificationsEnabled !== undefined) updateValues.notificationsEnabled = dto.notificationsEnabled;
      if (dto.quietHoursStart !== undefined) updateValues.quietHoursStart = dto.quietHoursStart;
      if (dto.quietHoursEnd !== undefined) updateValues.quietHoursEnd = dto.quietHoursEnd;
      if (dto.defaultLifeAreaId !== undefined) updateValues.defaultLifeAreaId = dto.defaultLifeAreaId;

      return this.executeAtomicUpdate(manager, ownerId, updateValues, dto.version);
    });
  }

  private async executeAtomicUpdate(
    manager: EntityManager,
    ownerId: number,
    updateValues: QueryDeepPartialEntity<UserProfile>,
    expectedVersion: number,
  ): Promise<UserProfileResponseDto> {
    const isPostgres = manager.connection.options.type === 'postgres';

    if (isPostgres) {
      const result = await manager
        .createQueryBuilder()
        .update(UserProfile)
        .set(updateValues)
        .where('owner_id = :ownerId', { ownerId })
        .andWhere('deleted_at IS NULL')
        .andWhere('version = :expectedVersion', { expectedVersion })
        .andWhere('version < :maxVersion', { maxVersion: MAX_ENTITY_VERSION })
        .returning(RETURNING_COLUMNS)
        .execute();

      if (!result.affected || result.affected === 0) {
        await this.throwNotFoundOrVersionConflict(manager, ownerId, expectedVersion);
      }

      const rawRows = Array.isArray(result.raw) ? (result.raw as UserProfileRawRow[]) : [];
      if (rawRows.length === 0) {
        throw new NotFoundException('UserProfile not found');
      }
      return UserProfileMapper.fromRawRow(rawRows[0]);
    }

    const result = await manager
      .createQueryBuilder()
      .update(UserProfile)
      .set(updateValues)
      .where('owner_id = :ownerId', { ownerId })
      .andWhere('deleted_at IS NULL')
      .andWhere('version = :expectedVersion', { expectedVersion })
      .andWhere('version < :maxVersion', { maxVersion: MAX_ENTITY_VERSION })
      .execute();

    if (!result.affected || result.affected === 0) {
      await this.throwNotFoundOrVersionConflict(manager, ownerId, expectedVersion);
    }

    const updated = await this.findLiveOwned(manager, ownerId);
    if (!updated) {
      throw new NotFoundException('UserProfile not found');
    }
    return UserProfileMapper.toResponseDto(updated);
  }

  /**
   * Validates that `defaultLifeAreaId` exists, belongs to `ownerId`, and is neither soft-deleted
   * nor archived (D-2). Uses `FOR SHARE` on PostgreSQL to serialize against concurrent archive/delete.
   * Returns a uniform 400 error without revealing foreign-owned records.
   */
  private async assertOwnedActiveLifeArea(manager: EntityManager, ownerId: number, lifeAreaId: number): Promise<void> {
    const isPostgres = manager.connection.options.type === 'postgres';
    const qb = manager
      .createQueryBuilder(LifeArea, 'lifeArea')
      .select(['lifeArea.id', 'lifeArea.isArchived'])
      .where('lifeArea.id = :lifeAreaId', { lifeAreaId })
      .andWhere('lifeArea.owner_id = :ownerId', { ownerId })
      .andWhere('lifeArea.deleted_at IS NULL');

    if (isPostgres) {
      qb.setLock('pessimistic_read');
    }

    const area = await qb.getOne();
    if (!area || area.isArchived) {
      throw new BadRequestException({
        message: 'Validation failed',
        details: [{ field: 'defaultLifeAreaId', constraints: ['defaultLifeAreaId is invalid or unavailable'] }],
      });
    }
  }

  private async findLiveOwned(manager: EntityManager, ownerId: number): Promise<UserProfile | null> {
    return manager
      .createQueryBuilder(UserProfile, 'profile')
      .where('profile.owner_id = :ownerId', { ownerId })
      .andWhere('profile.deleted_at IS NULL')
      .getOne();
  }

  private async throwNotFoundOrVersionConflict(manager: EntityManager, ownerId: number, expectedVersion: number): Promise<never> {
    const liveOwned = await manager
      .createQueryBuilder(UserProfile, 'profile')
      .select(['profile.id', 'profile.version'])
      .where('profile.owner_id = :ownerId', { ownerId })
      .andWhere('profile.deleted_at IS NULL')
      .getOne();

    if (!liveOwned) {
      throw new NotFoundException('UserProfile not found');
    }
    if (liveOwned.version >= MAX_ENTITY_VERSION && expectedVersion === liveOwned.version) {
      throw new ConflictException(
        `Version exhausted: record has reached maximum version ${MAX_ENTITY_VERSION} and cannot be incremented further`,
      );
    }
    throw new ConflictException(`Version conflict: expected ${expectedVersion}, current is ${liveOwned.version}`);
  }
}
