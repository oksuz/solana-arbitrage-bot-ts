import * as pg from 'pg';
import * as config from 'config';
import logger from '../util/logger';

const { Pool } = pg;

const fullDbConfig = config.get<{ [key: string]: string }>('database');

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const { password, ...dbconfig } = fullDbConfig;

logger.info({ dbconfig }, 'db config');

const dbClient = new Pool({
  max: 50,
  min: 5,
  idleTimeoutMillis: 5000,
  ...fullDbConfig,
});

export default dbClient;
