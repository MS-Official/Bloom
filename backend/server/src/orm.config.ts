import * as path from 'path';

import { TypeOrmModuleOptions } from '@nestjs/typeorm';

import { Authority } from './domain/authority.entity';
import { User } from './domain/user.entity';
import { CreateTables1570200270081 } from './migrations/1570200270081-CreateTables';
import { SeedUsersRoles1570200490072 } from './migrations/1570200490072-SeedUsersRoles';
import { CreateLifeAreasTable1796000000000 } from './migrations/1796000000000-CreateLifeAreasTable';
import { CreateUserProfilesTable1797000000000 } from './migrations/1797000000000-CreateUserProfilesTable';
import { LifeArea } from './modules/life-areas/entities/life-area.entity';
import { UserProfile } from './modules/user-profiles/entities/user-profile.entity';
// jhipster-needle-add-entity-to-ormconfig-imports - JHipster will add code here, do not remove

function ormConfig(): TypeOrmModuleOptions {
  const env = process.env.BACKEND_ENV || 'dev';
  let ormconfig: TypeOrmModuleOptions;

  if (env === 'prod') {
    ormconfig = {
      type: 'postgres',
      driver: require('pg'),
      database: process.env.DB_NAME || 'bloomApp',
      host: process.env.DB_HOST || 'postgresql',
      port: Number(process.env.DB_PORT) || 5432,
      username: process.env.DB_USERNAME || 'bloomApp',
      password: process.env.DB_PASSWORD ?? '',
      logging: false,
    };
  } else if (env === 'test') {
    ormconfig = {
      type: 'better-sqlite3',
      driver: require('better-sqlite3'),
      database: ':memory:',
      logging: true,
    };
  } else if (env === 'dev') {
    ormconfig = {
      type: 'postgres',
      driver: require('pg'),
      database: process.env.DB_NAME || 'bloomApp',
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT) || 5432,
      username: process.env.DB_USERNAME || 'bloomApp',
      password: process.env.DB_PASSWORD ?? '',
      logging: false,
    };
  } else {
    ormconfig = {
      type: 'better-sqlite3',
      driver: require('better-sqlite3'),
      database: path.join(__dirname, '..', '..', 'target', 'db', 'sqlite-dev-db.sql'),
      logging: true,
    };
  }

  return {
    synchronize: env === 'test',
    migrationsRun: true,
    migrationsTransactionMode: 'each',
    entities: [
      User,
      Authority,
      LifeArea,
      UserProfile,
      // jhipster-needle-add-entity-to-ormconfig-entities - JHipster will add code here, do not remove
    ],
    migrations: [
      CreateTables1570200270081,
      SeedUsersRoles1570200490072,
      CreateLifeAreasTable1796000000000,
      CreateUserProfilesTable1797000000000,
      // jhipster-needle-add-migration-to-ormconfig-migrations - JHipster will add code here, do not remove
    ],
    autoLoadEntities: true,
    ...ormconfig,
  };
}

export { ormConfig };
