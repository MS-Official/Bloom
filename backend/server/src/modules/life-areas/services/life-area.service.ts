import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { Repository } from 'typeorm';

import { PaginatedResponseDto, parseSortParam } from '../../../common/dto/pagination.dto';
import { AuthenticatedActor, assertOwnedOrNotFound, requireAuthenticatedUserId } from '../../../common/security/ownership.util';
import { assertValidEntityVersion, MAX_ENTITY_VERSION } from '../../../common/validation/version.util';
import { UserProfile } from '../../user-profiles/entities/user-profile.entity';
import { CreateLifeAreaDto } from '../dto/create-life-area.dto';
import { LifeAreaQueryDto } from '../dto/life-area-query.dto';
import { LifeAreaResponseDto } from '../dto/life-area-response.dto';
import { ReplaceLifeAreaDto, UpdateLifeAreaDto } from '../dto/update-life-area.dto';
import { LifeArea } from '../entities/life-area.entity';
import { LifeAreaMapper, LifeAreaRawRow } from '../mappers/life-area.mapper';

const ALLOWED_SORT_FIELDS = ['id', 'name', 'sortOrder', 'isArchived', 'createdDate', 'lastModifiedDate'] as const;
type LifeAreaSortField = (typeof ALLOWED_SORT_FIELDS)[number];

const SORT_COLUMN_MAP: Record<LifeAreaSortField, string> = {
  id: 'lifeArea.id',
  name: 'lifeArea.name',
  sortOrder: 'lifeArea.sortOrder',
  isArchived: 'lifeArea.isArchived',
  createdDate: 'lifeArea.createdDate',
  lastModifiedDate: 'lifeArea.lastModifiedDate',
};

const ACTIVE_NAME_UNIQUE_INDEX = 'uq_life_areas_owner_name_active';

const RETURNING_COLUMNS =
  'id, name, description, color_hex, icon, sort_order, is_archived, version, created_by, created_date, last_modified_by, last_modified_date';

@Injectable()
export class LifeAreaService {
  constructor(
    @InjectRepository(LifeArea)
    private readonly lifeAreaRepository: Repository<LifeArea>,
  ) {}

  async findAll(query: LifeAreaQueryDto, actor?: AuthenticatedActor): Promise<PaginatedResponseDto<LifeAreaResponseDto>> {
    const ownerId = requireAuthenticatedUserId(actor);
    const sortOrder = parseSortParam(query.sort, ALLOWED_SORT_FIELDS, 'sortOrder', 'ASC');
    const [[sortField, sortDirection]] = Object.entries(sortOrder) as [[LifeAreaSortField, 'ASC' | 'DESC']];

    const qb = this.lifeAreaRepository
      .createQueryBuilder('lifeArea')
      .where('lifeArea.owner_id = :ownerId', { ownerId })
      .andWhere('lifeArea.deleted_at IS NULL');

    if (query.isArchived !== undefined) {
      qb.andWhere('lifeArea.is_archived = :isArchived', { isArchived: query.isArchived });
    }

    if (query.search && query.search.trim().length > 0) {
      const pattern = `%${query.search.trim().toLowerCase()}%`;
      qb.andWhere("(LOWER(lifeArea.name) LIKE :pattern OR LOWER(COALESCE(lifeArea.description, '')) LIKE :pattern)", { pattern });
    }

    qb.orderBy(SORT_COLUMN_MAP[sortField], sortDirection);
    if (sortField !== 'id') {
      qb.addOrderBy('lifeArea.id', 'ASC');
    }

    qb.skip(query.page * query.size).take(query.size);

    const [entities, total] = await qb.getManyAndCount();
    const data = entities.map(entity => LifeAreaMapper.toResponseDto(entity));
    return PaginatedResponseDto.from(data, total, query.page, query.size);
  }

  async findOne(id: number, actor?: AuthenticatedActor): Promise<LifeAreaResponseDto> {
    const ownerId = requireAuthenticatedUserId(actor);
    const entity = await this.lifeAreaRepository.findOne({ where: { id, ownerId } });
    return LifeAreaMapper.toResponseDto(assertOwnedOrNotFound(entity, actor, 'LifeArea'));
  }

  async create(dto: CreateLifeAreaDto, actor?: AuthenticatedActor): Promise<LifeAreaResponseDto> {
    const ownerId = requireAuthenticatedUserId(actor);
    const trimmedName = dto.name.trim();
    await this.assertUniqueActiveName(ownerId, trimmedName);

    const entity = this.lifeAreaRepository.create({
      ownerId,
      name: trimmedName,
      description: dto.description ?? null,
      colorHex: dto.colorHex ?? '#4F46E5',
      icon: dto.icon ?? null,
      sortOrder: dto.sortOrder ?? 0,
      isArchived: dto.isArchived ?? false,
      createdBy: actor?.login ?? null,
      lastModifiedBy: actor?.login ?? null,
    });

    try {
      const saved = await this.lifeAreaRepository.save(entity);
      return LifeAreaMapper.toResponseDto(saved);
    } catch (error) {
      this.rethrowIfDuplicateActiveName(error, trimmedName);
      throw error;
    }
  }

  async replace(id: number, dto: ReplaceLifeAreaDto, actor?: AuthenticatedActor): Promise<LifeAreaResponseDto> {
    if (dto.id !== undefined && dto.id !== id) {
      throw new BadRequestException('Payload id does not match path id');
    }
    const ownerId = requireAuthenticatedUserId(actor);
    const trimmedName = dto.name.trim();
    await this.assertUniqueActiveName(ownerId, trimmedName, id);

    const updateValues: QueryDeepPartialEntity<LifeArea> = {
      name: trimmedName,
      description: dto.description ?? null,
      colorHex: dto.colorHex ?? '#4F46E5',
      icon: dto.icon ?? null,
      sortOrder: dto.sortOrder ?? 0,
      isArchived: dto.isArchived ?? false,
      lastModifiedBy: actor?.login ?? null,
      lastModifiedDate: new Date(),
      version: () => '"version" + 1',
    };

    return this.executeAtomicUpdate(id, ownerId, updateValues, dto.version, trimmedName);
  }

  async update(id: number, dto: UpdateLifeAreaDto, actor?: AuthenticatedActor): Promise<LifeAreaResponseDto> {
    const ownerId = requireAuthenticatedUserId(actor);
    const updateValues: QueryDeepPartialEntity<LifeArea> = {
      lastModifiedBy: actor?.login ?? null,
      lastModifiedDate: new Date(),
      version: () => '"version" + 1',
    };

    let trimmedName: string | undefined;
    if (dto.name !== undefined) {
      trimmedName = dto.name.trim();
      await this.assertUniqueActiveName(ownerId, trimmedName, id);
      updateValues.name = trimmedName;
    }
    if (dto.description !== undefined) updateValues.description = dto.description;
    if (dto.colorHex !== undefined) updateValues.colorHex = dto.colorHex;
    if (dto.icon !== undefined) updateValues.icon = dto.icon;
    if (dto.sortOrder !== undefined) updateValues.sortOrder = dto.sortOrder;
    if (dto.isArchived !== undefined) updateValues.isArchived = dto.isArchived;

    return this.executeAtomicUpdate(id, ownerId, updateValues, dto.version, trimmedName);
  }

  async archive(id: number, isArchived: boolean, expectedVersion: number, actor?: AuthenticatedActor): Promise<LifeAreaResponseDto> {
    const ownerId = requireAuthenticatedUserId(actor);
    const updateValues: QueryDeepPartialEntity<LifeArea> = {
      isArchived,
      lastModifiedBy: actor?.login ?? null,
      lastModifiedDate: new Date(),
      version: () => '"version" + 1',
    };

    return this.executeAtomicUpdate(id, ownerId, updateValues, expectedVersion);
  }

  async softDelete(id: number, expectedVersion: number, actor?: AuthenticatedActor): Promise<void> {
    assertValidEntityVersion(expectedVersion);
    const ownerId = requireAuthenticatedUserId(actor);
    const now = new Date();
    const isPostgres = this.lifeAreaRepository.manager.connection.options.type === 'postgres';

    await this.lifeAreaRepository.manager.transaction(async manager => {
      // Canonical lock order: lock & soft-delete life_areas BEFORE locking user_profiles
      const result = await manager
        .createQueryBuilder()
        .update(LifeArea)
        .set({
          deletedAt: now,
          lastModifiedBy: actor?.login ?? null,
          lastModifiedDate: now,
          version: () => '"version" + 1',
        })
        .where('id = :id', { id })
        .andWhere('owner_id = :ownerId', { ownerId })
        .andWhere('deleted_at IS NULL')
        .andWhere('version = :expectedVersion', { expectedVersion })
        .andWhere('version < :maxVersion', { maxVersion: MAX_ENTITY_VERSION })
        .execute();

      if (!result.affected || result.affected === 0) {
        await this.throwNotFoundOrVersionConflict(id, ownerId, expectedVersion, manager);
      }

      // D-2: Clear UserProfile.defaultLifeAreaId transactionally, incrementing profile version once
      const profileQb = manager
        .createQueryBuilder(UserProfile, 'profile')
        .select(['profile.id', 'profile.version'])
        .where('profile.owner_id = :ownerId', { ownerId })
        .andWhere('profile.default_life_area_id = :id', { id })
        .andWhere('profile.deleted_at IS NULL');

      if (isPostgres) {
        profileQb.setLock('pessimistic_write');
      }

      const referencingProfile = await profileQb.getOne();
      if (referencingProfile) {
        if (referencingProfile.version >= MAX_ENTITY_VERSION) {
          throw new ConflictException(
            `Version exhausted: referenced UserProfile has reached maximum version ${MAX_ENTITY_VERSION} and cannot be incremented further`,
          );
        }

        const profileUpdate = await manager
          .createQueryBuilder()
          .update(UserProfile)
          .set({
            defaultLifeAreaId: null,
            lastModifiedBy: actor?.login ?? null,
            lastModifiedDate: now,
            version: () => '"version" + 1',
          })
          .where('id = :profileId', { profileId: referencingProfile.id })
          .andWhere('owner_id = :ownerId', { ownerId })
          .andWhere('default_life_area_id = :id', { id })
          .andWhere('deleted_at IS NULL')
          .andWhere('version = :profileVersion', { profileVersion: referencingProfile.version })
          .andWhere('version < :maxVersion', { maxVersion: MAX_ENTITY_VERSION })
          .execute();

        if (!profileUpdate.affected || profileUpdate.affected === 0) {
          throw new ConflictException('Conflict while clearing defaultLifeAreaId on UserProfile');
        }
      }
    });
  }

  /**
   * Executes a single atomic conditional UPDATE scoped by (id, owner_id, deleted_at IS NULL, version, version < MAX_ENTITY_VERSION).
   * On PostgreSQL, returns the exact committed row via `UPDATE ... RETURNING` with zero post-update read,
   * guaranteeing response isolation even under concurrent writes or subsequent soft-deletes.
   * On SQLite (test driver), runs UPDATE + read inside a single write transaction.
   */
  private async executeAtomicUpdate(
    id: number,
    ownerId: number,
    updateValues: QueryDeepPartialEntity<LifeArea>,
    expectedVersion: number,
    nameForConflictMessage?: string,
  ): Promise<LifeAreaResponseDto> {
    assertValidEntityVersion(expectedVersion);
    const isPostgres = this.lifeAreaRepository.manager.connection.options.type === 'postgres';

    if (isPostgres) {
      let result;
      try {
        result = await this.lifeAreaRepository
          .createQueryBuilder()
          .update(LifeArea)
          .set(updateValues)
          .where('id = :id', { id })
          .andWhere('owner_id = :ownerId', { ownerId })
          .andWhere('deleted_at IS NULL')
          .andWhere('version = :expectedVersion', { expectedVersion })
          .andWhere('version < :maxVersion', { maxVersion: MAX_ENTITY_VERSION })
          .returning(RETURNING_COLUMNS)
          .execute();
      } catch (error) {
        if (nameForConflictMessage) {
          this.rethrowIfDuplicateActiveName(error, nameForConflictMessage);
        }
        throw error;
      }

      if (!result.affected || result.affected === 0) {
        await this.throwNotFoundOrVersionConflict(id, ownerId, expectedVersion);
      }

      const rawRows = Array.isArray(result.raw) ? (result.raw as LifeAreaRawRow[]) : [];
      if (rawRows.length === 0) {
        throw new NotFoundException('LifeArea not found');
      }
      return LifeAreaMapper.fromRawRow(rawRows[0]);
    }

    // SQLite test compatibility: keep UPDATE + read inside a single write transaction
    return this.lifeAreaRepository.manager.transaction(async manager => {
      try {
        const result = await manager
          .createQueryBuilder()
          .update(LifeArea)
          .set(updateValues)
          .where('id = :id', { id })
          .andWhere('owner_id = :ownerId', { ownerId })
          .andWhere('deleted_at IS NULL')
          .andWhere('version = :expectedVersion', { expectedVersion })
          .andWhere('version < :maxVersion', { maxVersion: MAX_ENTITY_VERSION })
          .execute();

        if (!result.affected || result.affected === 0) {
          await this.throwNotFoundOrVersionConflict(id, ownerId, expectedVersion);
        }
      } catch (error) {
        if (nameForConflictMessage) {
          this.rethrowIfDuplicateActiveName(error, nameForConflictMessage);
        }
        throw error;
      }

      const updated = await manager.findOne(LifeArea, { where: { id, ownerId } });
      if (!updated) {
        throw new NotFoundException('LifeArea not found');
      }
      return LifeAreaMapper.toResponseDto(updated);
    });
  }

  /**
   * Distinguishes between missing/foreign/deleted records (404), maximum-version exhaustion (409),
   * and stale version conflicts (409) without ever exposing foreign-owner records.
   */
  private async throwNotFoundOrVersionConflict(
    id: number,
    ownerId: number,
    expectedVersion: number,
    manager = this.lifeAreaRepository.manager,
  ): Promise<never> {
    const liveOwned = await manager
      .createQueryBuilder(LifeArea, 'lifeArea')
      .select(['lifeArea.id', 'lifeArea.version'])
      .where('lifeArea.id = :id', { id })
      .andWhere('lifeArea.owner_id = :ownerId', { ownerId })
      .andWhere('lifeArea.deleted_at IS NULL')
      .getOne();

    if (!liveOwned) {
      throw new NotFoundException('LifeArea not found');
    }
    if (liveOwned.version >= MAX_ENTITY_VERSION && expectedVersion === liveOwned.version) {
      throw new ConflictException(
        `Version exhausted: record has reached maximum version ${MAX_ENTITY_VERSION} and cannot be incremented further`,
      );
    }
    throw new ConflictException(`Version conflict: expected ${expectedVersion}, current is ${liveOwned.version}`);
  }

  private async assertUniqueActiveName(ownerId: number, name: string, excludeId?: number): Promise<void> {
    const qb = this.lifeAreaRepository
      .createQueryBuilder('lifeArea')
      .where('lifeArea.owner_id = :ownerId', { ownerId })
      .andWhere('LOWER(lifeArea.name) = :lowerName', { lowerName: name.toLowerCase() })
      .andWhere('lifeArea.deleted_at IS NULL');

    if (excludeId !== undefined) {
      qb.andWhere('lifeArea.id != :excludeId', { excludeId });
    }

    const existing = await qb.getOne();
    if (existing) {
      throw new ConflictException(`LifeArea with name "${name}" already exists`);
    }
  }

  private rethrowIfDuplicateActiveName(error: unknown, name: string): void {
    const dbError = error as {
      code?: string;
      constraint?: string;
      driverError?: { code?: string; constraint?: string; message?: string };
      message?: string;
    };
    const code = dbError?.driverError?.code ?? dbError?.code;
    const constraint = dbError?.driverError?.constraint ?? dbError?.constraint;
    const message = dbError?.driverError?.message ?? dbError?.message ?? '';

    if (
      (code === '23505' && (!constraint || constraint === ACTIVE_NAME_UNIQUE_INDEX)) ||
      code === 'SQLITE_CONSTRAINT_UNIQUE' ||
      message.includes(ACTIVE_NAME_UNIQUE_INDEX)
    ) {
      throw new ConflictException(`LifeArea with name "${name}" already exists`);
    }
  }
}
