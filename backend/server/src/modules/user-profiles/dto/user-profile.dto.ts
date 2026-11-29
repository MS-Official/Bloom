import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsDefined, IsEnum, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';

import { MAX_ENTITY_VERSION, MIN_ENTITY_VERSION } from '../../../common/validation/version.util';
import { ThemePreference } from '../enums/theme-preference.enum';
import { WeekStartDay } from '../enums/week-start-day.enum';
import { IsBcp47Locale, IsIanaTimeZone, QUIET_HOURS_TIME_REGEX } from '../validation/profile-validators';

function trimIfString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class ReplaceUserProfileDto {
  @ApiPropertyOptional({ example: 'Maya', maxLength: 120, nullable: true, description: 'Omitted resets to null on PUT' })
  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MaxLength(120)
  displayName?: string | null;

  @ApiPropertyOptional({
    example: 'Building calm daily rhythms',
    maxLength: 500,
    nullable: true,
    description: 'Omitted resets to null on PUT',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string | null;

  @ApiProperty({ example: 'UTC', maxLength: 64, description: 'Valid IANA time-zone identifier' })
  @IsDefined({ message: 'timezone is required' })
  @IsIanaTimeZone()
  timezone: string;

  @ApiProperty({ example: 'en', maxLength: 16, description: 'Valid BCP-47 locale tag' })
  @IsDefined({ message: 'locale is required' })
  @IsBcp47Locale()
  locale: string;

  @ApiProperty({ enum: WeekStartDay, example: WeekStartDay.MONDAY })
  @IsDefined({ message: 'weekStartsOn is required' })
  @IsEnum(WeekStartDay)
  weekStartsOn: WeekStartDay;

  @ApiProperty({ enum: ThemePreference, example: ThemePreference.SYSTEM })
  @IsDefined({ message: 'themePreference is required' })
  @IsEnum(ThemePreference)
  themePreference: ThemePreference;

  @ApiProperty({ example: true })
  @IsDefined({ message: 'gentleModeEnabled is required' })
  @IsBoolean()
  gentleModeEnabled: boolean;

  @ApiProperty({ example: true })
  @IsDefined({ message: 'notificationsEnabled is required' })
  @IsBoolean()
  notificationsEnabled: boolean;

  @ApiPropertyOptional({
    example: '22:00',
    maxLength: 5,
    nullable: true,
    pattern: '^([01]\\d|2[0-3]):[0-5]\\d$',
    description: '24-hour HH:mm quiet-hours start (must be paired with quietHoursEnd, or both null)',
  })
  @IsOptional()
  @IsString()
  @Matches(QUIET_HOURS_TIME_REGEX, { message: 'quietHoursStart must be a valid 24-hour HH:mm time' })
  quietHoursStart?: string | null;

  @ApiPropertyOptional({
    example: '07:00',
    maxLength: 5,
    nullable: true,
    pattern: '^([01]\\d|2[0-3]):[0-5]\\d$',
    description: '24-hour HH:mm quiet-hours end (must be paired with quietHoursStart, or both null; cannot equal quietHoursStart)',
  })
  @IsOptional()
  @IsString()
  @Matches(QUIET_HOURS_TIME_REGEX, { message: 'quietHoursEnd must be a valid 24-hour HH:mm time' })
  quietHoursEnd?: string | null;

  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    maximum: MAX_ENTITY_VERSION,
    nullable: true,
    description: 'Optional ID of an owned, active (non-archived, non-deleted) LifeArea; null clears the preference',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_ENTITY_VERSION)
  defaultLifeAreaId?: number | null;

  @ApiProperty({
    example: 1,
    minimum: MIN_ENTITY_VERSION,
    maximum: MAX_ENTITY_VERSION,
    description: `Required expected entity version (${MIN_ENTITY_VERSION}..${MAX_ENTITY_VERSION}) for atomic optimistic concurrency control`,
  })
  @IsDefined({ message: 'version is required' })
  @IsInt()
  @Min(MIN_ENTITY_VERSION)
  @Max(MAX_ENTITY_VERSION)
  version: number;
}

export class UpdateUserProfileDto {
  @ApiPropertyOptional({ example: 'Maya', maxLength: 120, nullable: true })
  @IsOptional()
  @Transform(({ value }) => trimIfString(value))
  @IsString()
  @MaxLength(120)
  displayName?: string | null;

  @ApiPropertyOptional({ example: 'Building calm daily rhythms', maxLength: 500, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string | null;

  @ApiPropertyOptional({
    example: 'America/New_York',
    maxLength: 64,
    description: 'Non-null valid IANA time-zone identifier when provided',
  })
  @ValidateIf((_object, value) => value !== undefined)
  @IsIanaTimeZone()
  timezone?: string;

  @ApiPropertyOptional({ example: 'en-US', maxLength: 16, description: 'Non-null valid BCP-47 locale tag when provided' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsBcp47Locale()
  locale?: string;

  @ApiPropertyOptional({ enum: WeekStartDay, example: WeekStartDay.SUNDAY, description: 'Non-null enum when provided' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(WeekStartDay)
  weekStartsOn?: WeekStartDay;

  @ApiPropertyOptional({ enum: ThemePreference, example: ThemePreference.DARK, description: 'Non-null enum when provided' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(ThemePreference)
  themePreference?: ThemePreference;

  @ApiPropertyOptional({ example: true, description: 'Non-null boolean when provided' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  gentleModeEnabled?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Non-null boolean when provided' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  notificationsEnabled?: boolean;

  @ApiPropertyOptional({
    example: '22:00',
    maxLength: 5,
    nullable: true,
    pattern: '^([01]\\d|2[0-3]):[0-5]\\d$',
  })
  @IsOptional()
  @IsString()
  @Matches(QUIET_HOURS_TIME_REGEX, { message: 'quietHoursStart must be a valid 24-hour HH:mm time' })
  quietHoursStart?: string | null;

  @ApiPropertyOptional({
    example: '07:00',
    maxLength: 5,
    nullable: true,
    pattern: '^([01]\\d|2[0-3]):[0-5]\\d$',
  })
  @IsOptional()
  @IsString()
  @Matches(QUIET_HOURS_TIME_REGEX, { message: 'quietHoursEnd must be a valid 24-hour HH:mm time' })
  quietHoursEnd?: string | null;

  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    maximum: MAX_ENTITY_VERSION,
    nullable: true,
    description: 'Optional ID of an owned, active LifeArea; null clears the preference',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_ENTITY_VERSION)
  defaultLifeAreaId?: number | null;

  @ApiProperty({
    example: 1,
    minimum: MIN_ENTITY_VERSION,
    maximum: MAX_ENTITY_VERSION,
    description: `Required expected entity version (${MIN_ENTITY_VERSION}..${MAX_ENTITY_VERSION}) for atomic optimistic concurrency control`,
  })
  @IsDefined({ message: 'version is required' })
  @IsInt()
  @Min(MIN_ENTITY_VERSION)
  @Max(MAX_ENTITY_VERSION)
  version: number;
}

export class UserProfileResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiPropertyOptional({ example: 'Maya', nullable: true })
  displayName: string | null;

  @ApiPropertyOptional({ example: 'Building calm daily rhythms', nullable: true })
  bio: string | null;

  @ApiProperty({ example: 'UTC' })
  timezone: string;

  @ApiProperty({ example: 'en' })
  locale: string;

  @ApiProperty({ enum: WeekStartDay, example: WeekStartDay.MONDAY })
  weekStartsOn: WeekStartDay;

  @ApiProperty({ enum: ThemePreference, example: ThemePreference.SYSTEM })
  themePreference: ThemePreference;

  @ApiProperty({ example: true })
  gentleModeEnabled: boolean;

  @ApiProperty({ example: true })
  notificationsEnabled: boolean;

  @ApiPropertyOptional({ example: '22:00', nullable: true })
  quietHoursStart: string | null;

  @ApiPropertyOptional({ example: '07:00', nullable: true })
  quietHoursEnd: string | null;

  @ApiPropertyOptional({ example: null, nullable: true })
  defaultLifeAreaId: number | null;

  @ApiProperty({ example: 1, minimum: MIN_ENTITY_VERSION, maximum: MAX_ENTITY_VERSION })
  version: number;

  @ApiPropertyOptional({ example: 'user', nullable: true })
  createdBy: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  createdDate: Date;

  @ApiPropertyOptional({ example: 'user', nullable: true })
  lastModifiedBy: string | null;

  @ApiProperty({ type: String, format: 'date-time' })
  lastModifiedDate: Date;
}
