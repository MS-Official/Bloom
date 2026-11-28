import { Column, CreateDateColumn, DeleteDateColumn, Index, PrimaryGeneratedColumn, UpdateDateColumn, VersionColumn } from 'typeorm';

/**
 * Standard base entity for all new user-owned business entities.
 * Follows approved ADR-001 (numeric PK for CRUDForge 1.0.3 compatibility)
 * and ADR-004 (soft deletion + optimistic concurrency version column).
 */
export abstract class AuditableOwnedEntity {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Index()
  @Column({ name: 'owner_id', type: 'integer' })
  ownerId: number;

  @VersionColumn({ default: 1 })
  version: number;

  @Column({ name: 'created_by', type: 'varchar', length: 100, nullable: true })
  createdBy?: string | null;

  @CreateDateColumn({ name: 'created_date' })
  createdDate: Date;

  @Column({ name: 'last_modified_by', type: 'varchar', length: 100, nullable: true })
  lastModifiedBy?: string | null;

  @UpdateDateColumn({ name: 'last_modified_date' })
  lastModifiedDate: Date;

  @DeleteDateColumn({ name: 'deleted_at', nullable: true })
  deletedAt?: Date | null;
}
