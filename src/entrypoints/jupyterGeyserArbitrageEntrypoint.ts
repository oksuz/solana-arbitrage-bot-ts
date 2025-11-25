import application from '../application';
import jupyterGeyserArbitrageApplication from '../applications/jupyterGeyserArbitrageApplication';
import solanaClient from '../clients/solanaClient';
import logger from '../util/logger';
import NonceManager from '../services/NonceManager';
import * as jitoClient from '../clients/jitoClient';
import * as config from 'config';
import * as walletService from '../services/walletService';
import { setApplicationKeypair, setNonceManager } from '../util/context';
import latestBlockHashUpdaterTask from '../tasks/latestBlockHashUpdaterTask';
import { bool } from '../util/typeUtil';

const preRequisites = [
  async function initJito() {
    await jitoClient.initJitoClient();
  },
  async function startLeaderTracker() {
    const useNonceAccounts = bool(config.get<string>('tx.useNonceAccounts'));
    if (!useNonceAccounts) {
      await latestBlockHashUpdaterTask(solanaClient());
    }
  },
  async function loadApplicationKeyPair() {
    const owner = config.get<string>('app.owner');
    logger.info({ owner }, 'loading application owner kp');
    const kp = await walletService.getKeyPairByPubkey(owner);
    if (kp == null) {
      throw new Error(`${owner} kp not found`);
    }

    const nonceManager = await NonceManager.load(solanaClient(), kp.publicKey);

    setApplicationKeypair(kp);
    setNonceManager(nonceManager);
    logger.info({ owner }, 'kp has been set');
  },
];

application.run(jupyterGeyserArbitrageApplication, preRequisites);
