import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';

import { AuditableOwnedEntity } from '../../../common/entities/auditable-owned.entity';
import { User } from '../../../domain/user.entity';

@Entity('life_areas')
export class LifeArea extends AuditableOwnedEntity {
  @Column({ name: 'name', type: 'varchar', length: 80 })
  name: string;

  @Column({ name: 'description', type: 'varchar', length: 500, nullable: true })
  description?: string | null;

  @Column({ name: 'color_hex', type: 'varchar', length: 7, nullable: true, default: '#4F46E5' })
  colorHex?: string | null;

  @Column({ name: 'icon', type: 'varchar', length: 50, nullable: true })
  icon?: string | null;

  @Column({ name: 'sort_order', type: 'integer', default: 0 })
  sortOrder: number;

  @Column({ name: 'is_archived', type: 'boolean', default: false })
  isArchived: boolean;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'owner_id' })
  owner?: User;
}
