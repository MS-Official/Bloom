import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { PaginatedResponseDto, parseSortParam } from '../../../common/dto/pagination.dto';
import { AuthenticatedActor, assertOwnedOrNotFound, requireAuthenticatedUserId } from '../../../common/security/ownership.util';
import { CreateLifeAreaDto } from '../dto/create-life-area.dto';
import { LifeAreaQueryDto } from '../dto/life-area-query.dto';
import { LifeAreaResponseDto } from '../dto/life-area-response.dto';
import { ReplaceLifeAreaDto, UpdateLifeAreaDto } from '../dto/update-life-area.dto';
import { LifeArea } from '../entities/life-area.entity';
import { LifeAreaMapper } from '../mappers/life-area.mapper';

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

    qb.orderBy(SORT_COLUMN_MAP[sortField], sortDirection)
      .addOrderBy('lifeArea.id', 'ASC')
      .skip(query.page * query.size)
      .take(query.size);

    const [entities, total] = await qb.getManyAndCount();
    const data = entities.map(entity => LifeAreaMapper.toResponseDto(entity));
    return PaginatedResponseDto.from(data, total, query.page, query.size);
  }

  async findOne(id: number, actor?: AuthenticatedActor): Promise<LifeAreaResponseDto> {
    const entity = await this.findOwnedEntity(id, actor);
    return LifeAreaMapper.toResponseDto(entity);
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

    const saved = await this.lifeAreaRepository.save(entity);
    return LifeAreaMapper.toResponseDto(saved);
  }

  async replace(id: number, dto: ReplaceLifeAreaDto, actor?: AuthenticatedActor): Promise<LifeAreaResponseDto> {
    if (dto.id !== undefined && dto.id !== id) {
      throw new BadRequestException('Payload id does not match path id');
    }
    const entity = await this.findOwnedEntity(id, actor);
    this.assertVersionMatch(entity, dto.version);

    const trimmedName = dto.name.trim();
    if (trimmedName.toLowerCase() !== entity.name.toLowerCase()) {
      await this.assertUniqueActiveName(entity.ownerId, trimmedName, entity.id);
    }

    entity.name = trimmedName;
    entity.description = dto.description ?? null;
    entity.colorHex = dto.colorHex ?? '#4F46E5';
    entity.icon = dto.icon ?? null;
    entity.sortOrder = dto.sortOrder ?? 0;
    entity.isArchived = dto.isArchived ?? false;
    entity.lastModifiedBy = actor?.login ?? null;

    const saved = await this.lifeAreaRepository.save(entity);
    return LifeAreaMapper.toResponseDto(saved);
  }

  async update(id: number, dto: UpdateLifeAreaDto, actor?: AuthenticatedActor): Promise<LifeAreaResponseDto> {
    const entity = await this.findOwnedEntity(id, actor);
    this.assertVersionMatch(entity, dto.version);

    if (dto.name !== undefined) {
      const trimmedName = dto.name.trim();
      if (trimmedName.toLowerCase() !== entity.name.toLowerCase()) {
        await this.assertUniqueActiveName(entity.ownerId, trimmedName, entity.id);
      }
      entity.name = trimmedName;
    }
    if (dto.description !== undefined) entity.description = dto.description;
    if (dto.colorHex !== undefined) entity.colorHex = dto.colorHex;
    if (dto.icon !== undefined) entity.icon = dto.icon;
    if (dto.sortOrder !== undefined) entity.sortOrder = dto.sortOrder;
    if (dto.isArchived !== undefined) entity.isArchived = dto.isArchived;
    entity.lastModifiedBy = actor?.login ?? null;

    const saved = await this.lifeAreaRepository.save(entity);
    return LifeAreaMapper.toResponseDto(saved);
  }

  async archive(id: number, isArchived: boolean, actor?: AuthenticatedActor): Promise<LifeAreaResponseDto> {
    const entity = await this.findOwnedEntity(id, actor);
    entity.isArchived = isArchived;
    entity.lastModifiedBy = actor?.login ?? null;
    const saved = await this.lifeAreaRepository.save(entity);
    return LifeAreaMapper.toResponseDto(saved);
  }

  async softDelete(id: number, actor?: AuthenticatedActor): Promise<void> {
    const entity = await this.findOwnedEntity(id, actor);
    entity.lastModifiedBy = actor?.login ?? null;
    await this.lifeAreaRepository.save(entity);
    await this.lifeAreaRepository.softDelete(entity.id);
  }

  private async findOwnedEntity(id: number, actor?: AuthenticatedActor): Promise<LifeArea> {
    const entity = await this.lifeAreaRepository.findOne({ where: { id } });
    return assertOwnedOrNotFound(entity, actor, 'LifeArea');
  }

  private assertVersionMatch(entity: LifeArea, expectedVersion?: number): void {
    if (expectedVersion !== undefined && expectedVersion !== entity.version) {
      throw new ConflictException(`Version conflict: expected ${expectedVersion}, current is ${entity.version}`);
    }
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
}
