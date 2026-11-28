import { TypeOrmModuleOptions } from '@nestjs/typeorm';

import { Authority } from './domain/authority.entity';
import { User } from './domain/user.entity';
import { CreateTables1570200270081 } from './migrations/1570200270081-CreateTables';
import { SeedUsersRoles1570200490072 } from './migrations/1570200490072-SeedUsersRoles';
// jhipster-needle-add-entity-to-ormconfig-imports - JHipster will add code here, do not remove

function ormConfig(): TypeOrmModuleOptions {
  let ormconfig: TypeOrmModuleOptions;

  if (process.env.BACKEND_ENV === 'prod') {
    ormconfig = {
      type: 'postgres',
      driver: require('pg'),
      database: 'bloomApp',
      host: 'postgresql',
      port: 5432,
      username: 'bloomApp',
      password: '',
      logging: false,
    };
  } else if (process.env.BACKEND_ENV === 'test') {
    ormconfig = {
      type: 'better-sqlite3',
      driver: require('better-sqlite3'),
      database: ':memory:',
      logging: true,
    };
  } else if (process.env.BACKEND_ENV === 'dev') {
    ormconfig = {
      type: 'postgres',
      driver: require('pg'),
      database: 'bloomApp',
      host: '127.0.0.1',
      port: 5432,
      username: 'bloomApp',
      password: '',
      logging: false,
    };
  } else {
    ormconfig = {
      type: 'better-sqlite3',
      driver: require('better-sqlite3'),
      database: `${__dirname}../../target/db/sqlite-dev-db.sql`,
      logging: true,
    };
  }

  return {
    synchronize: process.env.BACKEND_ENV === 'test',
    migrationsRun: true,
    entities: [
      User,
      Authority,
      // jhipster-needle-add-entity-to-ormconfig-entities - JHipster will add code here, do not remove
    ],
    migrations: [
      CreateTables1570200270081,
      SeedUsersRoles1570200490072,
      // jhipster-needle-add-migration-to-ormconfig-migrations - JHipster will add code here, do not remove
    ],
    autoLoadEntities: true,
    ...ormconfig,
  };
}

export { ormConfig };
