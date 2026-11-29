import { BadRequestException } from '@nestjs/common';
import { registerDecorator, ValidationOptions } from 'class-validator';

import { ThemePreference } from '../enums/theme-preference.enum';
import { WeekStartDay } from '../enums/week-start-day.enum';

export const QUIET_HOURS_TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
export const BCP47_LOCALE_REGEX = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

export const DEFAULT_USER_PROFILE = Object.freeze({
  displayName: null as string | null,
  bio: null as string | null,
  timezone: 'UTC',
  locale: 'en',
  weekStartsOn: WeekStartDay.MONDAY,
  themePreference: ThemePreference.SYSTEM,
  gentleModeEnabled: true,
  notificationsEnabled: true,
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  defaultLifeAreaId: null as number | null,
});

const SUPPORTED_IANA_TIMEZONES: ReadonlySet<string> = (() => {
  const zones = new Set<string>(['UTC']);
  const intlAny = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
  if (typeof intlAny.supportedValuesOf === 'function') {
    for (const tz of intlAny.supportedValuesOf('timeZone')) {
      zones.add(tz);
    }
  }
  return zones;
})();

export function isValidIanaTimeZone(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > 64 || trimmed !== value) return false;
  if (!SUPPORTED_IANA_TIMEZONES.has(trimmed)) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export function isValidBcp47Locale(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (trimmed.length < 2 || trimmed.length > 16 || trimmed !== value) return false;
  if (!BCP47_LOCALE_REGEX.test(trimmed)) return false;
  try {
    return Intl.getCanonicalLocales(trimmed).length > 0;
  } catch {
    return false;
  }
}

export function isValidQuietHoursTime(value: unknown): value is string {
  return typeof value === 'string' && QUIET_HOURS_TIME_REGEX.test(value);
}

/**
 * Validates the complete merged quiet-hours pair (D-4):
 * - Both null (quiet hours disabled) -> valid
 * - One null and one non-null -> invalid (400)
 * - Both non-null -> both must match strict 24-hour HH:mm and start !== end (overnight ranges allowed)
 */
export function assertValidQuietHoursPair(start: string | null, end: string | null): void {
  if (start === null && end === null) {
    return;
  }
  if (start === null || end === null) {
    throw new BadRequestException({
      message: 'Validation failed',
      details: [
        {
          field: start === null ? 'quietHoursStart' : 'quietHoursEnd',
          constraints: ['quietHoursStart and quietHoursEnd must both be provided or both be null'],
        },
      ],
    });
  }
  if (!isValidQuietHoursTime(start)) {
    throw new BadRequestException({
      message: 'Validation failed',
      details: [{ field: 'quietHoursStart', constraints: ['quietHoursStart must be a valid 24-hour HH:mm time'] }],
    });
  }
  if (!isValidQuietHoursTime(end)) {
    throw new BadRequestException({
      message: 'Validation failed',
      details: [{ field: 'quietHoursEnd', constraints: ['quietHoursEnd must be a valid 24-hour HH:mm time'] }],
    });
  }
  if (start === end) {
    throw new BadRequestException({
      message: 'Validation failed',
      details: [{ field: 'quietHoursEnd', constraints: ['quietHoursStart and quietHoursEnd must not be identical'] }],
    });
  }
}

export function IsIanaTimeZone(validationOptions?: ValidationOptions): PropertyDecorator {
  return (object: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'isIanaTimeZone',
      target: object.constructor,
      propertyName: String(propertyName),
      options: { message: 'timezone must be a valid IANA time-zone identifier (e.g. UTC, America/New_York)', ...validationOptions },
      validator: {
        validate(value: unknown): boolean {
          return isValidIanaTimeZone(value);
        },
      },
    });
  };
}

export function IsBcp47Locale(validationOptions?: ValidationOptions): PropertyDecorator {
  return (object: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'isBcp47Locale',
      target: object.constructor,
      propertyName: String(propertyName),
      options: { message: 'locale must be a valid BCP-47 locale tag (e.g. en, en-US)', ...validationOptions },
      validator: {
        validate(value: unknown): boolean {
          return isValidBcp47Locale(value);
        },
      },
    });
  };
}
