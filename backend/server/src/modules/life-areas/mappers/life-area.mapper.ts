import { LifeAreaResponseDto } from '../dto/life-area-response.dto';
import { LifeArea } from '../entities/life-area.entity';

export interface LifeAreaRawRow {
  id: number | string;
  name: string;
  description?: string | null;
  color_hex?: string | null;
  icon?: string | null;
  sort_order: number | string;
  is_archived: boolean | number;
  version: number | string;
  created_by?: string | null;
  created_date: Date | string;
  last_modified_by?: string | null;
  last_modified_date: Date | string;
}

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

  /**
   * Maps a PostgreSQL `UPDATE ... RETURNING` row directly to the public response DTO
   * without exposing internal columns (`owner_id`, `deleted_at`).
   */
  static fromRawRow(row: LifeAreaRawRow): LifeAreaResponseDto {
    return {
      id: Number(row.id),
      name: row.name,
      description: row.description ?? null,
      colorHex: row.color_hex ?? null,
      icon: row.icon ?? null,
      sortOrder: Number(row.sort_order),
      isArchived: Boolean(row.is_archived),
      version: Number(row.version),
      createdBy: row.created_by ?? null,
      createdDate: row.created_date instanceof Date ? row.created_date : new Date(row.created_date),
      lastModifiedBy: row.last_modified_by ?? null,
      lastModifiedDate: row.last_modified_date instanceof Date ? row.last_modified_date : new Date(row.last_modified_date),
    };
  }
}
