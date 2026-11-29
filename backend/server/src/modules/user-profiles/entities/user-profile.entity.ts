import { Column, Entity, Index, JoinColumn, ManyToOne, OneToOne, Unique } from 'typeorm';

import { AuditableOwnedEntity } from '../../../common/entities/auditable-owned.entity';
import { User } from '../../../domain/user.entity';
import { LifeArea } from '../../life-areas/entities/life-area.entity';
import { ThemePreference } from '../enums/theme-preference.enum';
import { WeekStartDay } from '../enums/week-start-day.enum';

@Entity('user_profiles')
@Unique('uq_user_profiles_owner_id', ['ownerId'])
export class UserProfile extends AuditableOwnedEntity {
  @Column({ name: 'display_name', type: 'varchar', length: 120, nullable: true })
  displayName?: string | null;

  @Column({ name: 'bio', type: 'varchar', length: 500, nullable: true })
  bio?: string | null;

  @Column({ name: 'timezone', type: 'varchar', length: 64, default: 'UTC' })
  timezone: string;

  @Column({ name: 'locale', type: 'varchar', length: 16, default: 'en' })
  locale: string;

  @Column({ name: 'week_starts_on', type: 'varchar', length: 16, default: WeekStartDay.MONDAY })
  weekStartsOn: WeekStartDay;

  @Column({ name: 'theme_preference', type: 'varchar', length: 16, default: ThemePreference.SYSTEM })
  themePreference: ThemePreference;

  @Column({ name: 'gentle_mode_enabled', type: 'boolean', default: true })
  gentleModeEnabled: boolean;

  @Column({ name: 'notifications_enabled', type: 'boolean', default: true })
  notificationsEnabled: boolean;

  @Column({ name: 'quiet_hours_start', type: 'varchar', length: 5, nullable: true, default: '22:00' })
  quietHoursStart?: string | null;

  @Column({ name: 'quiet_hours_end', type: 'varchar', length: 5, nullable: true, default: '07:00' })
  quietHoursEnd?: string | null;

  @Index('idx_user_profiles_default_life_area_id')
  @Column({ name: 'default_life_area_id', type: 'integer', nullable: true })
  defaultLifeAreaId?: number | null;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'owner_id' })
  owner?: User;

  @ManyToOne(() => LifeArea, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'default_life_area_id' })
  defaultLifeArea?: LifeArea | null;
}
