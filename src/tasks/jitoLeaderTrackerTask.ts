import { TypeJitoClient } from '../clients/jitoClient';
import * as context from '../util/context';
import logger from '../util/logger';

async function safeJitoLeaderTrackerTask(client: TypeJitoClient) {
  try {
    const nextSclLeader = await client.getNextScheduledLeader();
    if (!nextSclLeader.ok) {
      return;
    }

    const diff = nextSclLeader.value.nextLeaderSlot - nextSclLeader.value.currentSlot;

    if (!Number.isNaN(diff)) {
      context.setJitoNextLeaderDiff(diff);
    }
  } catch (error) {
    logger.error({ error }, 'error on updating the jto leader tracker');
    context.setJitoNextLeaderDiff(0);
  }
}

async function jitoLeaderTrackerTask(client: TypeJitoClient) {
  await safeJitoLeaderTrackerTask(client);

  setTimeout(async () => {
    await jitoLeaderTrackerTask(client);
  }, 1000);
}

export default jitoLeaderTrackerTask;
