import * as arbTokenAdapter from '../adapters/arbTokensAdapter';

function getActiveArbTokens() {
  return arbTokenAdapter.getArbTokensByStatus(true);
}

export { getActiveArbTokens };
