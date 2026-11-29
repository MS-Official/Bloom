import { MigrationInterface, QueryRunner, Table, TableForeignKey, TableIndex } from 'typeorm';

export class CreateLifeAreasTable1796000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    const isPostgres = queryRunner.connection.options.type === 'postgres';
    const timestampType = isPostgres ? 'timestamptz' : 'datetime';

    const tableExists = await queryRunner.hasTable('life_areas');
    if (!tableExists) {
      await queryRunner.createTable(
        new Table({
          name: 'life_areas',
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
              name: 'name',
              type: 'varchar',
              length: '80',
              isNullable: false,
            },
            {
              name: 'description',
              type: 'varchar',
              length: '500',
              isNullable: true,
            },
            {
              name: 'color_hex',
              type: 'varchar',
              length: '7',
              isNullable: true,
              default: "'#4F46E5'",
            },
            {
              name: 'icon',
              type: 'varchar',
              length: '50',
              isNullable: true,
            },
            {
              name: 'sort_order',
              type: 'integer',
              isNullable: false,
              default: 0,
            },
            {
              name: 'is_archived',
              type: 'boolean',
              isNullable: false,
              default: false,
            },
          ],
        }),
        true,
      );

      await queryRunner.createForeignKey(
        'life_areas',
        new TableForeignKey({
          name: 'fk_life_areas_owner_id',
          columnNames: ['owner_id'],
          referencedTableName: 'jhi_user',
          referencedColumnNames: ['id'],
          onDelete: 'CASCADE',
        }),
      );
    }

    if (isPostgres) {
      await queryRunner.query(
        'CREATE UNIQUE INDEX IF NOT EXISTS "uq_life_areas_owner_name_active" ON "life_areas" ("owner_id", LOWER("name")) WHERE "deleted_at" IS NULL',
      );
      await queryRunner.query(
        'CREATE INDEX IF NOT EXISTS "idx_life_areas_owner_sort" ON "life_areas" ("owner_id", "is_archived", "sort_order") WHERE "deleted_at" IS NULL',
      );
      await queryRunner.query('CREATE INDEX IF NOT EXISTS "idx_life_areas_sync" ON "life_areas" ("owner_id", "last_modified_date")');
    } else {
      await queryRunner.createIndex(
        'life_areas',
        new TableIndex({ name: 'idx_life_areas_owner_sort', columnNames: ['owner_id', 'is_archived', 'sort_order'] }),
      );
      await queryRunner.createIndex(
        'life_areas',
        new TableIndex({ name: 'idx_life_areas_sync', columnNames: ['owner_id', 'last_modified_date'] }),
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const isPostgres = queryRunner.connection.options.type === 'postgres';
    if (isPostgres) {
      await queryRunner.query('DROP INDEX IF EXISTS "idx_life_areas_sync"');
      await queryRunner.query('DROP INDEX IF EXISTS "idx_life_areas_owner_sort"');
      await queryRunner.query('DROP INDEX IF EXISTS "uq_life_areas_owner_name_active"');
    }
    const tableExists = await queryRunner.hasTable('life_areas');
    if (tableExists) {
      await queryRunner.dropTable('life_areas', true);
    }
  }
}
