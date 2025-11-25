require('./util/configLoad').configLoad();

import { isFunction } from 'lodash';
import logger from './util/logger';
import * as context from './util/context';

export type TypeApplicationReturn = () => Promise<number> | number;

export type TypeApplication = {
  start: () => Promise<TypeApplicationReturn> | TypeApplicationReturn;
};

export type TypePreRequisite = () => Promise<void> | Promise<unknown> | unknown;

const defaultTerminate = () => {
  process.exit(0);
};

function logUncaughtException(error: Error) {
  logger.error({ error }, 'uncaught exception');
}

async function run(program: TypeApplication, prerequisites: TypePreRequisite[] = []) {
  try {
    await Promise.all(
      prerequisites.map((fn) => {
        if (isFunction(fn)) {
          return fn();
        }
        return Promise.resolve();
      }),
    );

    const terminate = await program.start();

    const terminator = async () => {
      logger.info('terminating the program');
      try {
        if (isFunction(terminate)) {
          const result = await terminate();
          process.exit(result);
        } else {
          defaultTerminate();
        }
      } catch (error) {
        logger.error({ error }, 'error on termination');
      }
    };

    process.once('SIGTERM', terminator);
    process.once('SIGINT', terminator);
    process.on('uncaughtException', logUncaughtException);
  } catch (error) {
    logger.error({ error }, 'error on application');
    process.exit(1);
  }
}

const runContext = context.runInContext(run) as typeof run;

export default {
  run: runContext,
};
