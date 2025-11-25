import * as config from 'config';
import * as context from '../util/context';
import * as arbitrageService from './arbitrageService';
import * as addressLookupService from './addressLookupService';
import * as web3 from '@solana/web3.js';
import * as jitoClient from '../clients/jitoClient';
import * as txService from './txService';
import Duration from '../util/duration';
import JitoTxSenderCreator from '../txLandingService/Jito';
import logger from '../util/logger';
import sleep from '../util/sleep';
import Mutex, { MutexLock } from '../Mutex';
import NonceManager from './NonceManager';
import { TypeArbToken } from '../adapters/arbTokensAdapter';
import { bool, getPubKey } from '../util/typeUtil';
import { TxSenderCreator } from '../txLandingService/TxLandingService';
import SolanaTxSenderCreator from '../txLandingService/Solana';
import solanaClient from '../clients/solanaClient';

const txSendersCtors: TxSenderCreator[] = [new JitoTxSenderCreator(jitoClient, { simulate: false })];
const simulator: TxSenderCreator = new SolanaTxSenderCreator(solanaClient(), { simulate: true });

const mutex = new Mutex<string>();
const lockReleaseMs = Number(config.get<string>('arbitrage.processingTokenLockReleaseMs'));

async function getNonceInstructions(nonceManager: NonceManager): Promise<[web3.TransactionInstruction[], string | null]> {
  const useNonceAccounts = bool(config.get<string>('tx.useNonceAccounts'));
  if (!useNonceAccounts) {
    return [[], null];
  }

  const nonceAccount = await nonceManager.nextNonceAccount();
  if (nonceAccount) {
    nonceManager.getNonceInstruction(nonceAccount);
    return [nonceManager.getNonceInstruction(nonceAccount), nonceAccount!.account.nonce];
  }

  return [[], null];
}

async function checkAndSendArbitrageTx(token: TypeArbToken, triggeredBy: string = '') {
  let lock: MutexLock<string> | null = null;
  try {
    if (mutex.isLocked(token.public_key)) {
      await sleep(lockReleaseMs);
      return;
    }

    lock = mutex.lock(token.public_key);
    const checkArbitrateBegin = Duration.start();
    const baseMint = getPubKey(config.get('arbitrage.baseMint'));
    const tokenPubkey = getPubKey(token.public_key);
    const inAmount = arbitrageService.getRandomInAmount();

    const inQuote = await arbitrageService.getQuote({
      inputMint: baseMint,
      outputMint: tokenPubkey,
      amount: inAmount,
    });

    if (inQuote == null) {
      logger.warn({ pubkey: token.public_key }, 'cannot fetch in quote');
      return;
    }

    const outQuote = await arbitrageService.getQuote({
      inputMint: tokenPubkey,
      outputMint: baseMint,
      amount: Number(inQuote.outAmount),
    });

    if (outQuote == null) {
      logger.warn({ pubkey: token.public_key }, 'cannot fetch out quote');
      return;
    }

    const lamportDiff = Number(outQuote.outAmount) - Number(inQuote.inAmount);

    const swapInstructionsData = await arbitrageService.getSwapInstructions(inQuote, outQuote, context.getApplicationKeyPair()!.publicKey, lamportDiff);
    if (swapInstructionsData == null) {
      return;
    }

    const nonceManager = context.getNonceManager();
    const swapInstructions: web3.TransactionInstruction[] = arbitrageService.prepareTransactionSwapInstruction(swapInstructionsData);
    const [addressLookUpTables, [nonceInstructions, nonce]] = await Promise.all([
      addressLookupService.getAddressLookupTable(swapInstructionsData.addressLookupTableAddresses),
      getNonceInstructions(nonceManager),
    ]);

    swapInstructions.unshift(...nonceInstructions);

    const tip = arbitrageService.calculateTipLamports(lamportDiff);

    const fromInstructionArgs: [web3.TransactionInstruction[], web3.AddressLookupTableAccount[], web3.Keypair, string, number] = [
      swapInstructions,
      addressLookUpTables,
      context.getApplicationKeyPair()!,
      nonce != null ? nonce : context.getLatestBlockHash()!,
      tip,
    ];

    if (swapInstructionsData.simulationError != null) {
      return;
    }

    const txResultPromises = txSendersCtors
      .filter((txSendersCtors) => txSendersCtors.isEnabled())
      .map((senderCreator) => {
        return senderCreator.fromInstruction(...fromInstructionArgs);
      })
      .map((txSender) => {
        return txSender.send();
      });

    const txResults = await Promise.all(txResultPromises);

    const elapsedTime = checkArbitrateBegin.elapsed().asMiliseconds();

    logger.info(
      {
        token: token.public_key,
        lamportDiff,
        tip,
        took: elapsedTime,
        txId: txResults.map((v) => v.result),
        signature: txResults.map((s) => s.signatures[0]),
        link: txResults.map((s) => `https://solscan.io/tx/${s.signatures[0]}`),
        inAmount,
      },
      'arbitrage tx has been sent',
    );

    await Promise.all(
      txResults.map((result) => {
        return txService.saveTx(result, token.public_key, elapsedTime, lamportDiff, swapInstructionsData, triggeredBy);
      }),
    );
  } catch (error) {
    logger.error({ error, token: token.public_key }, 'error on arb');
  } finally {
    lock?.unlock();
  }
}

export { checkAndSendArbitrageTx };
