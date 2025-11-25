import application from '../application';
import jupyterArbitrageApplication from '../applications/jupyterPollingArbitrageApplication';
import * as jitoClient from '../clients/jitoClient';
import solanaClient from '../clients/solanaClient';
import jitoLeaderTrackerTask from '../tasks/jitoLeaderTrackerTask';
import latestBlockHashUpdaterTask from '../tasks/latestBlockHashUpdaterTask';
import refreshArbTokenTask from '../tasks/refreshArbTokenTask';
import * as config from 'config';
import logger from '../util/logger';
import * as walletService from '../services/walletService';
import { setApplicationKeypair, setNonceManager } from '../util/context';
import NonceManager from '../services/NonceManager';

const preRequisites = [
  async function initJito() {
    await jitoClient.initJitoClient();
    await jitoLeaderTrackerTask(jitoClient);
  },
  async function startLeaderTracker() {
    await latestBlockHashUpdaterTask(solanaClient());
  },
  async function startArbTokenRefreshed() {
    await refreshArbTokenTask();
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

application.run(jupyterArbitrageApplication, preRequisites);
