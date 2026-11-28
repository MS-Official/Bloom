import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTables1570200270081 implements MigrationInterface {
  // Run outside a migration transaction so dataSource.synchronize() does not
  // conflict with MigrationExecutor's transaction lifecycle (avoids TransactionNotStartedError).
  transaction = false as const;

  public async up(queryRunner: QueryRunner): Promise<any> {
    await queryRunner.dataSource.synchronize();
  }

  // eslint-disable-next-line
  public async down(queryRunner: QueryRunner): Promise<any> {}
}
