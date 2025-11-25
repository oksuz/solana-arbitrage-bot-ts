import { AsyncLocalStorage } from 'async_hooks';
import * as web3 from '@solana/web3.js';
import { TypeArbToken } from '../adapters/arbTokensAdapter';
import NonceManager from '../services/NonceManager';

const asyncLocalStorage = new AsyncLocalStorage();

const LATEST_BLOCK_BASH = 'latestBlockHash';
const JITO_NEXT_LEAD_DIFF = 'jtoNextLeaderDiff';
const APPLICATION_KEYPAIR = 'appOwnerKeyPair';
const ARB_TOKENS = 'arbTokens';
const NONCE_MANAGER = 'nonceManger';

const set = <T>(k: string, v: T) => {
  const store = asyncLocalStorage.getStore() as Map<string, any>;
  if (store) {
    store.set(k, v);
  }
};

const get = <T>(k: string): T | null => {
  const store = asyncLocalStorage.getStore() as Map<string, T>;
  if (store) {
    const val = store.get(k) as T;
    return val != null ? val : null;
  }

  return null;
};

const setLatestBlockHash = (blockhash: string) => {
  set<string>(LATEST_BLOCK_BASH, blockhash);
};

const getLatestBlockHash = () => {
  return get<string>(LATEST_BLOCK_BASH);
};

const setJitoNextLeaderDiff = (diff: number) => {
  set<number>(JITO_NEXT_LEAD_DIFF, diff);
};

const getJitoNextLeaderDiff = () => {
  return get<number>(JITO_NEXT_LEAD_DIFF);
};

const setApplicationKeypair = (kp: web3.Keypair) => {
  set<web3.Keypair>(APPLICATION_KEYPAIR, kp);
};

const getApplicationKeyPair = () => {
  return get<web3.Keypair>(APPLICATION_KEYPAIR);
};

const getArbTokens = (): TypeArbToken[] => {
  return get<TypeArbToken[]>(ARB_TOKENS) || [];
};

const setArbTokens = (activeArbTokens: TypeArbToken[]) => {
  set<TypeArbToken[]>(ARB_TOKENS, activeArbTokens);
};

const setNonceManager = (manager: NonceManager) => {
  set<NonceManager>(NONCE_MANAGER, manager);
};

const getNonceManager = (): NonceManager => {
  return get<NonceManager>(NONCE_MANAGER) as NonceManager;
};

const runInContext = <T>(task: T) => {
  return (...args: unknown[]) => {
    const existingMap = (asyncLocalStorage.getStore() as Map<string, any>) || new Map();
    asyncLocalStorage.run(new Map(existingMap), () => {
      if (typeof task === 'function') {
        return task(...args);
      }

      throw new Error('the task is not a function');
    });
  };
};

export {
  runInContext,
  getLatestBlockHash,
  setLatestBlockHash,
  setJitoNextLeaderDiff,
  getJitoNextLeaderDiff,
  setApplicationKeypair,
  getApplicationKeyPair,
  getArbTokens,
  setArbTokens,
  setNonceManager,
  getNonceManager,
};
