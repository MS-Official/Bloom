import { MigrationInterface, QueryRunner, Table, TableForeignKey } from 'typeorm';

export class CreateUserProfilesTable1797000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const isPostgres = queryRunner.connection.options.type === 'postgres';
    const timestampType = isPostgres ? 'timestamptz' : 'datetime';

    const tableExists = await queryRunner.hasTable('user_profiles');
    if (!tableExists) {
      await queryRunner.createTable(
        new Table({
          name: 'user_profiles',
          columns: [
            {
              name: 'id',
              type: 'integer',
              isPrimary: true,
              isGenerated: true,
              generationStrategy: 'increment',
            },
            {
              name: 'owner_id',
              type: 'integer',
              isNullable: false,
            },
            {
              name: 'version',
              type: 'integer',
              isNullable: false,
              default: 1,
            },
            {
              name: 'created_by',
              type: 'varchar',
              length: '100',
              isNullable: true,
            },
            {
              name: 'created_date',
              type: timestampType,
              isNullable: false,
              default: isPostgres ? 'now()' : 'CURRENT_TIMESTAMP',
            },
            {
              name: 'last_modified_by',
              type: 'varchar',
              length: '100',
              isNullable: true,
            },
            {
              name: 'last_modified_date',
              type: timestampType,
              isNullable: false,
              default: isPostgres ? 'now()' : 'CURRENT_TIMESTAMP',
            },
            {
              name: 'deleted_at',
              type: timestampType,
              isNullable: true,
            },
            {
              name: 'display_name',
              type: 'varchar',
              length: '120',
              isNullable: true,
            },
            {
              name: 'bio',
              type: 'varchar',
              length: '500',
              isNullable: true,
            },
            {
              name: 'timezone',
              type: 'varchar',
              length: '64',
              isNullable: false,
              default: "'UTC'",
            },
            {
              name: 'locale',
              type: 'varchar',
              length: '16',
              isNullable: false,
              default: "'en'",
            },
            {
              name: 'week_starts_on',
              type: 'varchar',
              length: '16',
              isNullable: false,
              default: "'MONDAY'",
            },
            {
              name: 'theme_preference',
              type: 'varchar',
              length: '16',
              isNullable: false,
              default: "'SYSTEM'",
            },
            {
              name: 'gentle_mode_enabled',
              type: 'boolean',
              isNullable: false,
              default: true,
            },
            {
              name: 'notifications_enabled',
              type: 'boolean',
              isNullable: false,
              default: true,
            },
            {
              name: 'quiet_hours_start',
              type: 'varchar',
              length: '5',
              isNullable: true,
              default: "'22:00'",
            },
            {
              name: 'quiet_hours_end',
              type: 'varchar',
              length: '5',
              isNullable: true,
              default: "'07:00'",
            },
            {
              name: 'default_life_area_id',
              type: 'integer',
              isNullable: true,
            },
          ],
        }),
        true,
      );

      await queryRunner.createForeignKey(
        'user_profiles',
        new TableForeignKey({
          name: 'fk_user_profiles_owner_id',
          columnNames: ['owner_id'],
          referencedTableName: 'jhi_user',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      );

      await queryRunner.createForeignKey(
        'user_profiles',
        new TableForeignKey({
          name: 'fk_user_profiles_default_life_area_id',
          columnNames: ['default_life_area_id'],
          referencedTableName: 'life_areas',
          referencedColumnNames: ['id'],
          onDelete: 'SET NULL',
        }),
      );
    }

    if (isPostgres) {
      await queryRunner.query('CREATE UNIQUE INDEX IF NOT EXISTS "uq_user_profiles_owner_id" ON "user_profiles" ("owner_id")');
      await queryRunner.query(
        'CREATE INDEX IF NOT EXISTS "idx_user_profiles_default_life_area_id" ON "user_profiles" ("default_life_area_id")',
      );
      await queryRunner.query('CREATE INDEX IF NOT EXISTS "idx_user_profiles_sync" ON "user_profiles" ("owner_id", "last_modified_date")');
      await queryRunner.query(`
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_user_profiles_version_positive') THEN
            ALTER TABLE "user_profiles" ADD CONSTRAINT "chk_user_profiles_version_positive" CHECK ("version" >= 1);
          END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_user_profiles_quiet_hours_pair') THEN
            ALTER TABLE "user_profiles" ADD CONSTRAINT "chk_user_profiles_quiet_hours_pair"
              CHECK (
                ("quiet_hours_start" IS NULL AND "quiet_hours_end" IS NULL)
                OR ("quiet_hours_start" IS NOT NULL AND "quiet_hours_end" IS NOT NULL AND "quiet_hours_start" <> "quiet_hours_end")
              );
          END IF;
        END $$;
      `);
    } else {
      await queryRunner.query('CREATE UNIQUE INDEX IF NOT EXISTS "uq_user_profiles_owner_id" ON "user_profiles" ("owner_id")');
      await queryRunner.query(
        'CREATE INDEX IF NOT EXISTS "idx_user_profiles_default_life_area_id" ON "user_profiles" ("default_life_area_id")',
      );
      await queryRunner.query('CREATE INDEX IF NOT EXISTS "idx_user_profiles_sync" ON "user_profiles" ("owner_id", "last_modified_date")');
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const isPostgres = queryRunner.connection.options.type === 'postgres';
    if (isPostgres) {
      await queryRunner.query('ALTER TABLE "user_profiles" DROP CONSTRAINT IF EXISTS "chk_user_profiles_quiet_hours_pair"');
      await queryRunner.query('ALTER TABLE "user_profiles" DROP CONSTRAINT IF EXISTS "chk_user_profiles_version_positive"');
      await queryRunner.query('ALTER TABLE "user_profiles" DROP CONSTRAINT IF EXISTS "uq_user_profiles_owner_id"');
      await queryRunner.query('DROP INDEX IF EXISTS "idx_user_profiles_sync"');
      await queryRunner.query('DROP INDEX IF EXISTS "idx_user_profiles_default_life_area_id"');
      await queryRunner.query('DROP INDEX IF EXISTS "uq_user_profiles_owner_id"');
    }
    const tableExists = await queryRunner.hasTable('user_profiles');
    if (tableExists) {
      await queryRunner.dropTable('user_profiles', true);
    }
  }
}
