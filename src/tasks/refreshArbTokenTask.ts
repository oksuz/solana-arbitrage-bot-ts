import logger from '../util/logger';
import * as context from '../util/context';
import * as arbTokenService from '../services/arbTokenServices';

async function safeRefreshArbTokenTask() {
  try {
    const existingArbTokens = context.getArbTokens();

    logger.info({ existingLength: existingArbTokens.length }, 'refreshing arb tokens');

    const activeArbTokens = await arbTokenService.getActiveArbTokens();

    logger.info({ newArbTokensLength: activeArbTokens.length }, 'new arb tokens will be set');

    context.setArbTokens(activeArbTokens);
  } catch (error) {
    logger.error({ error }, 'error updating arb tokens');
  }
}

async function refreshArbTokenTask() {
  await safeRefreshArbTokenTask();

  // recursuion
  setTimeout(async () => {
    await refreshArbTokenTask();
  }, 120 * 1000).unref();
}

export default refreshArbTokenTask;
