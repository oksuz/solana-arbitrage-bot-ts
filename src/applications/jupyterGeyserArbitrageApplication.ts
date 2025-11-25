import * as arbTokenService from '../services/arbTokenServices';
import * as geyserClient from '../clients/geyserClient';
import * as _ from 'lodash';
import * as web3 from '@solana/web3.js';
import * as config from 'config';
import { CommitmentLevel, SubscribeRequest, txEncode } from '@triton-one/yellowstone-grpc';
import { TypeApplicationReturn } from '../application';
import { NATIVE_MINT } from '@solana/spl-token';
import { checkAndSendArbitrageTx } from '../services/arbitrageProcessService';
import logger from '../util/logger';
import sleep from '../util/sleep';

const SOL = NATIVE_MINT.toBase58();
const USDT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

let ARB_TOKENS: string[] = [];

const minDiffLamportsAfterTx = Number(config.get<string>('arbitrage.minDiffLamportsAfterTx'));

export type TypeTokenBalanceDiff = {
  diff: number;
  owner: string;
  mint: string;
};

function findArbTokenByTokens(accountKeys: readonly any[]) {
  return ARB_TOKENS.filter((v) => {
    return accountKeys.includes(v);
  });
}

function getTotalBalanceSum(diffs: TypeTokenBalanceDiff[]) {
  return diffs.reduce((sum, data) => {
    return sum + data.diff;
  }, 0);
}

const getSubscribeTxCommand = (
  accountInclude: string[] = [],
  accountExclude: string[] = [],
  transactionSubcriptionKey: string = 'arbitrage',
  commitment = CommitmentLevel.PROCESSED,
): SubscribeRequest => {
  return {
    slots: {},
    accounts: {},
    transactions: {
      [transactionSubcriptionKey]: {
        vote: false,
        failed: false,
        signature: undefined,
        accountInclude,
        accountExclude,
        accountRequired: [],
      },
    },
    blocks: {},
    blocksMeta: {},
    entry: {},
    transactionsStatus: {},
    accountsDataSlice: [],
    commitment,
  };
};

const dataHandler = async (data: any) => {
  if (data.ping) {
    return;
  }

  const message = data.transaction.transaction;
  if (!message) {
    return;
  }

  const tx = txEncode.encode(message, txEncode.encoding.Json, 255, true);

  const [sig] = tx.transaction.signatures;
  const [signer] = tx.transaction.message.accountKeys;

  const postTokenBalances = tx.meta.postTokenBalances || [];
  const preTokenBalances = tx.meta.preTokenBalances || [];

  const tokenBalanceDiff = preTokenBalances
    .map((preTokenBalance) => {
      const postTokenBalance = postTokenBalances.find((currPostTokenBalance) => {
        return (
          currPostTokenBalance.accountIndex === preTokenBalance.accountIndex &&
          currPostTokenBalance.mint === preTokenBalance.mint &&
          currPostTokenBalance.owner === preTokenBalance.owner
        );
      });

      if (postTokenBalance == null) {
        return null;
      }

      const diff = Number(postTokenBalance.uiTokenAmount.amount) - Number(preTokenBalance.uiTokenAmount.amount);

      return {
        diff,
        mint: preTokenBalance.mint,
        owner: preTokenBalance.owner,
      };
    })
    .filter((v) => v != null) as TypeTokenBalanceDiff[];

  if (tokenBalanceDiff.every((v) => v.diff === 0)) {
    // empty tx
    return;
  }

  const groupedByMint = _.groupBy(tokenBalanceDiff, 'mint');
  const solBalanceDiffs = groupedByMint[SOL] || [];
  const usdcBalanceDiffs = groupedByMint[USDC] || [];
  const usdtBalanceDiffs = groupedByMint[USDT] || [];
  if (solBalanceDiffs.length === 0 && usdcBalanceDiffs.length === 0 && usdtBalanceDiffs.length === 0) {
    // no diff
    return;
  }

  const negativeBalanceDiffs = solBalanceDiffs.filter((v) => v.diff < 0);
  const positiveBalanceDiffs = solBalanceDiffs.filter((v) => v.diff > 0);
  const totalPositiveBalance = getTotalBalanceSum(positiveBalanceDiffs);
  const totalNegativeBalance = getTotalBalanceSum(negativeBalanceDiffs);

  const involvedMints = Object.keys(groupedByMint).filter((v) => v !== SOL);
  const mints = findArbTokenByTokens(involvedMints);

  const isBalanceChangesValid = totalPositiveBalance >= minDiffLamportsAfterTx || Math.abs(totalNegativeBalance) > minDiffLamportsAfterTx;

  if (mints.length > 0 && isBalanceChangesValid) {
    await Promise.allSettled(
      mints.map((m) => {
        return checkAndSendArbitrageTx(
          {
            public_key: m,
            symbol: m,
            is_active: true,
          },
          `https://solscan.io/tx/${sig}`,
        );
      }),
    );
  }
};

async function main(): Promise<TypeApplicationReturn> {
  const tokens = await arbTokenService.getActiveArbTokens();
  const arbTokens = tokens.map((v) => v.public_key);
  ARB_TOKENS.push(...new Set(arbTokens));

  const cmd = getSubscribeTxCommand(ARB_TOKENS);

  const arbitrageConfig = config.get<any>('arbitrage');
  const jupConfig = config.get<any>('jupyter');

  logger.info({ arbConfig: arbitrageConfig, jupConfig, arbTokenSize: ARB_TOKENS.length }, 'arbitrage service will be started');

  await sleep(3000);

  await geyserClient.subscribe<any>(
    {
      ...cmd,
      onWriteEnd: () => {},
    },
    dataHandler,
  );

  return () => {
    return 0;
  };
}

export default {
  start: main,
};
