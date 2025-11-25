import pino from 'pino';
import * as config from 'config';
import { error } from './logSerializers';

const loggerConfig = config.get<{ [key: string]: unknown[] | unknown }>('app.logger');

const logger = pino({
  timestamp: true,
  serializers: {
    error,
  },
  transport: {
    target: 'pino-pretty',
    options: {
      colorize: false,
      translateTime: 'SYS:yyyy-mm-dd HH:MM:ss.l',
    },
  },
  ...loggerConfig,
});

export default logger;
