import * as path from 'path';

import * as dotenv from 'dotenv';
import { DataSource, DataSourceOptions } from 'typeorm';

import { ormConfig } from './src/orm.config';

dotenv.config({ path: path.resolve(__dirname, '.env'), quiet: true });

export default new DataSource(ormConfig() as DataSourceOptions);
