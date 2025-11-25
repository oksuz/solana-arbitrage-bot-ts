import * as web3 from '@solana/web3.js';
import * as jito from 'jito-ts';
import * as config from 'config';
import db from './dbClient';
import valueHolder from '../util/valueHolder';
import { BundleResult } from 'jito-ts/dist/gen/block-engine/bundle';
import { GenericObject } from '../commonTypes';
import logger from '../util/logger';
import { bool, getPubKey } from '../util/typeUtil';

const jitoClients = valueHolder<jito.searcher.SearcherClient[]>();

function _onBundleSucces(result: BundleResult) {
  logger.info({ result }, 'jito bundle success result');
}

function _onBundleError(error: Error) {
  logger.error({ error, errorStr: JSON.stringify(error) }, 'jito bundle error');

  if (String(error?.message).toLowerCase().includes('stream error')) {
    logger.info('jito got client error initializing the client');
    initJitoClient()
      .then(() => {
        logger.info('jito client re-initialized');
      })
      .catch((error) => {
        logger.error({ error }, 'error on initializing the jito client');
        process.exit(-1);
      });
  }
}

type BundleSuccessHandler = typeof _onBundleSucces;
type BundleErrorHandler = typeof _onBundleError;

function jitoClientFactory(
  jitoGrpcUrl: string,
  keyPair: web3.Keypair,
  onBundleSucces: BundleSuccessHandler = _onBundleSucces,
  onBundleError: BundleErrorHandler = _onBundleError,
): jito.searcher.SearcherClient {
  const cli = jito.searcher.searcherClient(jitoGrpcUrl, keyPair);

  if (typeof onBundleSucces === 'function' && typeof onBundleError === 'function') {
    logger.info('jito-client has been constructed with the bundle handlers');
    cli.onBundleResult(onBundleSucces, onBundleError);
  } else {
    logger.info('jito-client has been constructed without the bundle handlers');
  }

  return cli;
}

async function initJitoClient() {
  const jitoEnabled = bool(config.get<string>('jito.enabled'));

  if (!jitoEnabled) {
    logger.info('JITO is disabled');
    return;
  }

  const { rows } = await db.query('SELECT * FROM key_pairs WHERE public_key = $1', [config.get('jito.authorizationKey')]);

  if (rows.length === 0) {
    throw new Error('cannot find jito authorization key');
  }

  const [kp] = rows;

  const jitoAuthKp = web3.Keypair.fromSecretKey(Uint8Array.from(kp.private_key));

  logger.info(
    {
      ...config.get<GenericObject>('jito'),
      publicKey: jitoAuthKp.publicKey.toBase58(),
    },
    'jito client is initialized',
  );

  const searcherClients = config
    .get<string>('jito.grpcUrl')
    .split(',')
    .map((grpcUrl) => grpcUrl.trim())
    .map((grpcUrl) => {
      logger.info('jito client construction for the region: %s', grpcUrl);
      return jitoClientFactory(grpcUrl, jitoAuthKp, _onBundleSucces, _onBundleError);
    });

  jitoClients.set(searcherClients);
}

function getClients() {
  if (jitoClients.get().length === 0) {
    throw new Error('there is no constructed jito client has been found, init first');
  }

  return jitoClients.get();
}

async function sendBundle(bundle: jito.bundle.Bundle): Promise<{ ok: boolean; error?: Error; result?: string }[]> {
  const results = await Promise.all(
    getClients().map((jitoCli) => {
      return jitoCli.sendBundle(bundle);
    }),
  );

  return results.map((result) => {
    return {
      ok: result.ok,
      // @ts-ignore
      result: result?.value,
      // @ts-ignore
      error: result?.error,
    };
  });
}

function getTipTxInstruction(sender: web3.PublicKey, tipAddress: string, lamports: number): web3.TransactionInstruction {
  return web3.SystemProgram.transfer({
    fromPubkey: sender,
    toPubkey: getPubKey(tipAddress),
    lamports,
  });
}

function getNextScheduledLeader() {
  const [jitoClient] = getClients();
  return jitoClient.getNextScheduledLeader();
}

export type TypeJitoClient = {
  initJitoClient: typeof initJitoClient;
  sendBundle: typeof sendBundle;
  getTipTxInstruction: typeof getTipTxInstruction;
  getNextScheduledLeader: typeof getNextScheduledLeader;
};

export { initJitoClient, sendBundle, getTipTxInstruction, getNextScheduledLeader };
