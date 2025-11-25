import * as web3 from '@solana/web3.js';
import * as config from 'config';
import logger from '../util/logger';
import valueHolder from '../util/valueHolder';

const connectionHolder = valueHolder<web3.Connection>();

type TypeRpcConfig = {
  url?: string;
  wsUrl?: string;
  commitment: web3.Commitment;
};

export default (singleton = true): web3.Connection => {
  if (connectionHolder.get() != null && singleton === true) {
    return connectionHolder.get();
  }

  const rpcConfig = config.get<TypeRpcConfig>('rpc');
  const solanaNetwork = config.get<web3.Cluster>('solana.network');

  const connectionOpts: web3.ConnectionConfig = {
    ...(rpcConfig.wsUrl ? { wsEndpoint: rpcConfig.wsUrl } : {}),
    commitment: rpcConfig.commitment,
  };

  let rpcUrl: string | null = null;
  if (rpcConfig.url != null) {
    rpcUrl = rpcConfig.url;
  } else if (solanaNetwork != null) {
    rpcUrl = web3.clusterApiUrl(solanaNetwork);
  }

  if (rpcUrl == null) {
    throw new Error('rpcUrl is empty. either set solana network or rpcUrl');
  }

  const { host: rpcHost } = new URL(rpcUrl);
  const { host: wsHost } = rpcConfig.wsUrl != null ? new URL(rpcConfig.wsUrl) : { host: null };

  logger.info({ rpcHost, wsHost }, 'solana connection will be created');

  const connection = new web3.Connection(rpcUrl, connectionOpts);

  return connectionHolder.set(connection);
};
