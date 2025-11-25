import * as config from 'config';
import * as context from '../util/context';
import AsyncTaskRunner from '../AsyncTaskRunner';
import logger from '../util/logger';
import * as arbitrageProcessService from '../services/arbitrageProcessService';
import { TypeApplicationReturn } from '../application';
import { TypeArbToken } from '../adapters/arbTokensAdapter';

const submit = async (token: TypeArbToken) => {
  await arbitrageProcessService.checkAndSendArbitrageTx(token, 'asyncTaskRunner');
};

async function start(): Promise<TypeApplicationReturn> {
  const poolSize = Number(config.get<string>('arbitrage.arbCheckerPoolSize'));
  let counter = 0;

  logger.info({ poolSize }, 'arb will be started soon!');

  const asyncTaskRunner = new AsyncTaskRunner(poolSize);
  const arbTokens = context.getArbTokens();

  asyncTaskRunner.on('taskComplete', () => {
    const arbTokens = context.getArbTokens();

    const token = arbTokens[counter++];
    if (token) {
      asyncTaskRunner.submit(async () => {
        await arbitrageProcessService.checkAndSendArbitrageTx(token, 'asyncTaskRunner');
      });
    } else {
      counter = 0;
      asyncTaskRunner.submit(async () => {
        await arbitrageProcessService.checkAndSendArbitrageTx(arbTokens[counter++], 'asyncTaskRunner');
      });
    }
  });

  // start
  for (let i = 0; i < poolSize; i++) {
    if (arbTokens[i]) {
      asyncTaskRunner.submit(async () => {
        await arbitrageProcessService.checkAndSendArbitrageTx(arbTokens[i], 'asyncTaskRunner');
      });
      counter = i;
    }
  }

  asyncTaskRunner.start();

  return () => {
    return 0;
  };
}

export default {
  start,
};
