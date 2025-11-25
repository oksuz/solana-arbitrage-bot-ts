import * as config from 'config';
import * as walletService from '../services/walletService';
import * as splToken from '@solana/spl-token';
import * as arbTokensAdapter from '../adapters/arbTokensAdapter';
import * as web3 from '@solana/web3.js';
import solanaClient from '../clients/solanaClient';
import logger from '../util/logger';
import SolanaTxSenderCreator from '../txLandingService/Solana';
import { getPubKey } from '../util/typeUtil';

// the following accounts are manually managed
const SOL = getPubKey('So11111111111111111111111111111111111111112');
const USDC = getPubKey('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');

function hasError(simulationResult: { signatures: string[]; result: string[]; errors: string[] }) {
  return simulationResult.result.some((v) => {
    let res = (v || '').toLowerCase();
    return res.includes('error') || res.includes('failed');
  });
}

const getUnitConsumed = (logs: string[]): number => {
  const log = logs.find((v) => v.includes('unit consumed'));
  if (!log) {
    return 0;
  }

  const consumedUnits = `${log.split(':')[1]}`.trim();
  return parseInt(consumedUnits);
};

const getCuLimitInstruction = (cuLimit: number): web3.TransactionInstruction[] => {
  if (Number.isNaN(cuLimit) || cuLimit <= 0) {
    return [];
  }

  return [web3.ComputeBudgetProgram.setComputeUnitLimit({ units: cuLimit + 3000 })];
};

async function start() {
  const connection = solanaClient();
  const owner = config.get<string>('app.owner');

  logger.info({ owner }, 'the token account sync will be started');

  const simulator = new SolanaTxSenderCreator(connection, { simulate: true });
  const txSender = new SolanaTxSenderCreator(connection, { simulate: false });

  const wallet = await walletService.getKeyPairByPubkey(owner);

  if (wallet == null) {
    throw new Error('the wallet cannot be found');
  }

  const { value: onChainTokenAccountsLegacy } = await connection.getParsedTokenAccountsByOwner(wallet.publicKey, { programId: splToken.TOKEN_PROGRAM_ID });
  const { value: onChainTokenAccounts2022 } = await connection.getParsedTokenAccountsByOwner(wallet.publicKey, { programId: splToken.TOKEN_2022_PROGRAM_ID });
  const onChainTokenAccounts = [...onChainTokenAccountsLegacy, ...onChainTokenAccounts2022];

  const activeTokens = await arbTokensAdapter.getArbTokensByStatus(true);

  logger.info({ onChainTokenAccounts: onChainTokenAccounts.length, activeArbTokens: activeTokens.length }, 'on chain account / arb token counts');

  const tokenAccountsToBeCreated = activeTokens.filter((v) => {
    const tokenPubkey = getPubKey(v.public_key);
    const accountExists = onChainTokenAccounts.find((ta) => {
      const onChainMint = getPubKey(ta.account.data.parsed.info.mint);
      return tokenPubkey.equals(onChainMint);
    });

    return !accountExists;
  });

  logger.info({ total: tokenAccountsToBeCreated.length }, 'token accounts will be created');

  const tokenAccountsToBeClosed = onChainTokenAccounts
    .filter((ta) => {
      const mint = getPubKey(ta.account.data.parsed.info.mint);
      return !mint.equals(USDC) && !mint.equals(SOL);
    })
    .filter((ta) => {
      const mint = getPubKey(ta.account.data.parsed.info.mint);
      const accountExistInArbToken = activeTokens.find((at) => {
        const arbToken = getPubKey(at.public_key);
        return arbToken.equals(mint);
      });

      return !accountExistInArbToken;
    });

  const tokenAccountesToBeTerminated = tokenAccountsToBeClosed.filter((account) => {
    return account.account.data.parsed.info.tokenAmount.uiAmount === 0;
  });

  const tokenAccountsToBeBurnedAmount = tokenAccountsToBeClosed.filter((account) => {
    return account.account.data.parsed.info.tokenAmount.uiAmount > 0;
  });

  logger.info(
    { total: tokenAccountsToBeClosed.length, shouldBeAmountBurned: tokenAccountsToBeBurnedAmount.length, toBeTerminated: tokenAccountesToBeTerminated.length },
    'token accounts will be closed',
  );

  const createAccountInstructions = await Promise.all(
    tokenAccountsToBeCreated.map(async (arbToken) => {
      const mint = getPubKey(arbToken.public_key);

      const tokenAccountInfo = await connection.getAccountInfo(mint);

      const [accountAddress] = web3.PublicKey.findProgramAddressSync(
        [wallet.publicKey.toBuffer(), tokenAccountInfo!.owner.toBuffer(), mint.toBuffer()],
        splToken.ASSOCIATED_TOKEN_PROGRAM_ID,
      );

      return splToken.createAssociatedTokenAccountInstruction(
        wallet.publicKey,
        accountAddress,
        wallet.publicKey,
        mint,
        tokenAccountInfo!.owner,
        splToken.ASSOCIATED_TOKEN_PROGRAM_ID,
      );
    }),
  );

  const closeAccountInstructions = await Promise.all(
    tokenAccountesToBeTerminated.map(async (ta) => {
      const mint = getPubKey(ta.account.data.parsed.info.mint);
      const tokenAccountInfo = await connection.getAccountInfo(mint);
      return splToken.createCloseAccountInstruction(ta.pubkey, wallet.publicKey, wallet.publicKey, [], tokenAccountInfo!.owner);
    }),
  );

  if (closeAccountInstructions.length === 0 && createAccountInstructions.length === 0) {
    logger.info('accounts are already synced');
    process.exit(0);
  }

  const rentFee = await connection.getMinimumBalanceForRentExemption(splToken.AccountLayout.span);

  logger.info(
    {
      createAccountCost: (createAccountInstructions.length * rentFee) / web3.LAMPORTS_PER_SOL,
      refund: (tokenAccountesToBeTerminated.length * rentFee) / web3.LAMPORTS_PER_SOL,
    },
    'costs/refunds (in sol)',
  );

  const { blockhash } = await connection.getLatestBlockhash();

  if (tokenAccountesToBeTerminated.length > 0) {
    const simulationResult = await simulator.fromInstruction(closeAccountInstructions, [], wallet, blockhash, 0).send();
    const consumedUnits = getUnitConsumed(simulationResult.result);
    const cuLimitInstruction = getCuLimitInstruction(consumedUnits);
    if (!hasError(simulationResult)) {
      const tx = await txSender.fromInstruction([...cuLimitInstruction, ...closeAccountInstructions], [], wallet, blockhash, 0).send();
      const [sig] = tx.signatures;
      logger.info(
        {
          url: `https://solscan.io/tx/${sig}`,
        },
        'close account tx has been sent',
      );
    } else {
      logger.error({ errors: simulationResult.errors }, 'errors on terminating the accounts');
    }
  }

  if (createAccountInstructions.length) {
    const simulationResult = await simulator.fromInstruction(createAccountInstructions, [], wallet, blockhash, 0).send();
    const consumedUnits = getUnitConsumed(simulationResult.result);
    const cuLimitInstruction = getCuLimitInstruction(consumedUnits);

    if (!hasError(simulationResult)) {
      const tx = await txSender.fromInstruction([...cuLimitInstruction, ...createAccountInstructions], [], wallet, blockhash, 0).send();
      const [sig] = tx.signatures;
      logger.info(
        {
          url: `https://solscan.io/tx/${sig}`,
        },
        'create account tx has been sent',
      );
    } else {
      logger.error({ errors: simulationResult.errors }, 'errors on creating the accounts');
    }
  }

  return () => {
    return 0;
  };
}

export default {
  start,
};
