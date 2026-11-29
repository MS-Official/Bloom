import { describe, expect, it } from '@jest/globals';
import { BadRequestException } from '@nestjs/common';

import { ThemePreference } from '../../src/modules/user-profiles/enums/theme-preference.enum';
import { WeekStartDay } from '../../src/modules/user-profiles/enums/week-start-day.enum';
import { UserProfileMapper } from '../../src/modules/user-profiles/mappers/user-profile.mapper';
import {
  assertValidQuietHoursPair,
  DEFAULT_USER_PROFILE,
  isValidBcp47Locale,
  isValidIanaTimeZone,
  isValidQuietHoursTime,
} from '../../src/modules/user-profiles/validation/profile-validators';

describe('UserProfile validators, defaults, and mapper', () => {
  it('exposes approved default values (D-1, D-4, D-5)', () => {
    expect(DEFAULT_USER_PROFILE).toEqual({
      displayName: null,
      bio: null,
      timezone: 'UTC',
      locale: 'en',
      weekStartsOn: WeekStartDay.MONDAY,
      themePreference: ThemePreference.SYSTEM,
      gentleModeEnabled: true,
      notificationsEnabled: true,
      quietHoursStart: '22:00',
      quietHoursEnd: '07:00',
      defaultLifeAreaId: null,
    });
  });

  it('validates supported IANA time zones and rejects invalid identifiers', () => {
    expect(isValidIanaTimeZone('UTC')).toBe(true);
    expect(isValidIanaTimeZone('America/New_York')).toBe(true);
    expect(isValidIanaTimeZone('Asia/Colombo')).toBe(true);
    expect(isValidIanaTimeZone('Europe/London')).toBe(true);

    expect(isValidIanaTimeZone('')).toBe(false);
    expect(isValidIanaTimeZone(' UTC ')).toBe(false);
    expect(isValidIanaTimeZone('Mars/Olympus')).toBe(false);
    expect(isValidIanaTimeZone('UTC+5')).toBe(false);
    expect(isValidIanaTimeZone(null)).toBe(false);
  });

  it('validates BCP-47 locale tags and rejects invalid formats', () => {
    expect(isValidBcp47Locale('en')).toBe(true);
    expect(isValidBcp47Locale('en-US')).toBe(true);
    expect(isValidBcp47Locale('fr-CA')).toBe(true);

    expect(isValidBcp47Locale('')).toBe(false);
    expect(isValidBcp47Locale('e')).toBe(false);
    expect(isValidBcp47Locale('en_US')).toBe(false);
    expect(isValidBcp47Locale('123')).toBe(false);
    expect(isValidBcp47Locale('en-US-1234567890123')).toBe(false);
  });

  it('validates quiet-hours format, pairing, overnight ranges, and rejects identical or partial values', () => {
    expect(isValidQuietHoursTime('00:00')).toBe(true);
    expect(isValidQuietHoursTime('22:00')).toBe(true);
    expect(isValidQuietHoursTime('23:59')).toBe(true);
    expect(isValidQuietHoursTime('24:00')).toBe(false);
    expect(isValidQuietHoursTime('25:00')).toBe(false);
    expect(isValidQuietHoursTime('22:60')).toBe(false);
    expect(isValidQuietHoursTime('7:00')).toBe(false);

    expect(() => assertValidQuietHoursPair('22:00', '07:00')).not.toThrow();
    expect(() => assertValidQuietHoursPair('09:00', '17:00')).not.toThrow();
    expect(() => assertValidQuietHoursPair(null, null)).not.toThrow();

    expect(() => assertValidQuietHoursPair('22:00', null)).toThrow(BadRequestException);
    expect(() => assertValidQuietHoursPair(null, '07:00')).toThrow(BadRequestException);
    expect(() => assertValidQuietHoursPair('22:00', '22:00')).toThrow(BadRequestException);
    expect(() => assertValidQuietHoursPair('25:00', '07:00')).toThrow(BadRequestException);
  });

  it('maps PostgreSQL raw rows safely without exposing internal columns', () => {
    const now = new Date('2026-11-29T10:00:00.000Z');
    const dto = UserProfileMapper.fromRawRow({
      id: '7',
      display_name: 'Maya',
      bio: null,
      timezone: 'UTC',
      locale: 'en-US',
      week_starts_on: WeekStartDay.SUNDAY,
      theme_preference: ThemePreference.DARK,
      gentle_mode_enabled: true,
      notifications_enabled: false,
      quiet_hours_start: '22:00',
      quiet_hours_end: '07:00',
      default_life_area_id: '12',
      version: '3',
      created_by: 'user',
      created_date: now,
      last_modified_by: 'user',
      last_modified_date: now,
    });

    expect(dto).toEqual({
      id: 7,
      displayName: 'Maya',
      bio: null,
      timezone: 'UTC',
      locale: 'en-US',
      weekStartsOn: WeekStartDay.SUNDAY,
      themePreference: ThemePreference.DARK,
      gentleModeEnabled: true,
      notificationsEnabled: false,
      quietHoursStart: '22:00',
      quietHoursEnd: '07:00',
      defaultLifeAreaId: 12,
      version: 3,
      createdBy: 'user',
      createdDate: now,
      lastModifiedBy: 'user',
      lastModifiedDate: now,
    });
    expect((dto as unknown as Record<string, unknown>).ownerId).toBeUndefined();
    expect((dto as unknown as Record<string, unknown>).deletedAt).toBeUndefined();
  });
});
