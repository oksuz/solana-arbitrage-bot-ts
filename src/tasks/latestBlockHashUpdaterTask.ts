import * as web3 from '@solana/web3.js';
import logger from '../util/logger';
import * as context from '../util/context';

async function safeLatestBlockHashUpdaterTask(client: web3.Connection) {
  try {
    const existingBlockHash = context.getLatestBlockHash();
    const { blockhash } = await client.getLatestBlockhash();

    logger.info({ blockhash, existingBlockHash }, 'blockhash will be updated');

    context.setLatestBlockHash(blockhash);
  } catch (error) {
    logger.error({ error }, 'error on getting latest blockhash');
  }
}

async function latestBlockHashUpdaterTask(client: web3.Connection) {
  await safeLatestBlockHashUpdaterTask(client);

  // recursuion
  setTimeout(async () => {
    await latestBlockHashUpdaterTask(client);
  }, 30 * 1000).unref();
}

export default latestBlockHashUpdaterTask;
