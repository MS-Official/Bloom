import { LifeAreaResponseDto } from '../dto/life-area-response.dto';
import { LifeArea } from '../entities/life-area.entity';

export class LifeAreaMapper {
  static toResponseDto(entity: LifeArea): LifeAreaResponseDto {
    return {
      id: entity.id,
      name: entity.name,
      description: entity.description ?? null,
      colorHex: entity.colorHex ?? null,
      icon: entity.icon ?? null,
      sortOrder: entity.sortOrder,
      isArchived: entity.isArchived,
      version: entity.version,
      createdBy: entity.createdBy ?? null,
      createdDate: entity.createdDate,
      lastModifiedBy: entity.lastModifiedBy ?? null,
      lastModifiedDate: entity.lastModifiedDate,
    };
  }
}
