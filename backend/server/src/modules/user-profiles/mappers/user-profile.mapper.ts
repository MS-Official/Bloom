import { UserProfileResponseDto } from '../dto/user-profile.dto';
import { UserProfile } from '../entities/user-profile.entity';
import { ThemePreference } from '../enums/theme-preference.enum';
import { WeekStartDay } from '../enums/week-start-day.enum';

export interface UserProfileRawRow {
  id: number | string;
  display_name?: string | null;
  bio?: string | null;
  timezone: string;
  locale: string;
  week_starts_on: WeekStartDay;
  theme_preference: ThemePreference;
  gentle_mode_enabled: boolean | number;
  notifications_enabled: boolean | number;
  quiet_hours_start?: string | null;
  quiet_hours_end?: string | null;
  default_life_area_id?: number | string | null;
  version: number | string;
  created_by?: string | null;
  created_date: Date | string;
  last_modified_by?: string | null;
  last_modified_date: Date | string;
}

export class UserProfileMapper {
  static toResponseDto(entity: UserProfile): UserProfileResponseDto {
    return {
      id: entity.id,
      displayName: entity.displayName ?? null,
      bio: entity.bio ?? null,
      timezone: entity.timezone,
      locale: entity.locale,
      weekStartsOn: entity.weekStartsOn,
      themePreference: entity.themePreference,
      gentleModeEnabled: entity.gentleModeEnabled,
      notificationsEnabled: entity.notificationsEnabled,
      quietHoursStart: entity.quietHoursStart ?? null,
      quietHoursEnd: entity.quietHoursEnd ?? null,
      defaultLifeAreaId: entity.defaultLifeAreaId ?? null,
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
  static fromRawRow(row: UserProfileRawRow): UserProfileResponseDto {
    return {
      id: Number(row.id),
      displayName: row.display_name ?? null,
      bio: row.bio ?? null,
      timezone: row.timezone,
      locale: row.locale,
      weekStartsOn: row.week_starts_on,
      themePreference: row.theme_preference,
      gentleModeEnabled: Boolean(row.gentle_mode_enabled),
      notificationsEnabled: Boolean(row.notifications_enabled),
      quietHoursStart: row.quiet_hours_start ?? null,
      quietHoursEnd: row.quiet_hours_end ?? null,
      defaultLifeAreaId:
        row.default_life_area_id === null || row.default_life_area_id === undefined ? null : Number(row.default_life_area_id),
      version: Number(row.version),
      createdBy: row.created_by ?? null,
      createdDate: row.created_date instanceof Date ? row.created_date : new Date(row.created_date),
      lastModifiedBy: row.last_modified_by ?? null,
      lastModifiedDate: row.last_modified_date instanceof Date ? row.last_modified_date : new Date(row.last_modified_date),
    };
  }
}
