import * as config from 'config';
import * as web3 from '@solana/web3.js';
import { checkNaNOrException, getPubKey } from '../util/typeUtil';
import * as jupyterAdapter from '../adapters/jupyterAdapter';
import * as _ from 'lodash';
import logger from '../util/logger';
import { TypeJupyterSwapInstructionResponse, TypeSetupInstruction, TypeSwapInstruction } from '../adapters/swapResponseType';
import * as jitoService from './jitoService';
import bs58 from 'bs58';

function getRandomInAmount(decimals = web3.LAMPORTS_PER_SOL) {
  const minInAmount = parseFloat(config.get<string>('arbitrage.tradeMinAmount'));
  const maxInAmount = parseFloat(config.get<string>('arbitrage.tradeMaxAmount'));

  checkNaNOrException(minInAmount, 'arbitrage.tradeMinAmount is not a number');
  checkNaNOrException(maxInAmount, 'arbitrage.tradeMaxAmount is not a number');

  const amountIn = Math.random() * (maxInAmount - minInAmount + minInAmount);

  return Math.floor(amountIn * decimals);
}

async function getQuote(params: jupyterAdapter.TypeQuoteParams): Promise<jupyterAdapter.TypeQuote | null> {
  try {
    const quoteInfo = await jupyterAdapter.getQuote({
      onlyDirectRoutes: false,
      slippageBps: 0,
      maxAccounts: parseInt(config.get<string>('arbitrage.quoteMaxAccounts')),
      ...params,
    });

    return quoteInfo;
  } catch (error: any) {
    logger.error({ response: error?.response?.data, quoteParams: params }, 'error on fetching the quote');
  }

  return null;
}

async function getSwapInstructions(inQuote: jupyterAdapter.TypeQuote, outQuote: jupyterAdapter.TypeQuote, userPubkey: web3.PublicKey, lamportDiff: number) {
  const minProfitLamports = parseFloat(config.get<string>('arbitrage.minProfitLamports'));
  checkNaNOrException(minProfitLamports, 'arbitrage.minProfitLamports is not a number');

  if (lamportDiff < minProfitLamports) {
    return null;
  }

  const arbitragePlan = {
    ...inQuote,
    outAmount: String(outQuote.outAmount),
    otherAmountThreshold: String(outQuote.outAmount),
    priceImpactPct: '0',
    routePlan: inQuote.routePlan.concat(outQuote.routePlan),
  };

  const jupConfig = jupyterAdapter.getConfig();

  const swapParameters = {
    userPublicKey: userPubkey,
    computeUnitPriceMicroLamports: jupConfig.computeUnitPriceMicroLamports,
    blockhashSlotsToExpiry: jupConfig.blockhashSlotsToExpiry,
    wrapAndUnwrapSol: jupConfig.wrapAndUnwrapSol,
    useSharedAccounts: jupConfig.useSharedAccounts,
    dynamicComputeUnitLimit: jupConfig.dynamicComputeUnitLimit,
    skipUserAccountsRpcCalls: jupConfig.skipUserAccountsRpcCalls,
    quoteResponse: arbitragePlan,
  };

  const swapInstructions = await jupyterAdapter.getSwapInstruction(swapParameters);
  return swapInstructions;
}

function createInstructionFromRawData(instruction: TypeSetupInstruction | TypeSwapInstruction) {
  return {
    programId: getPubKey(instruction.programId),
    keys: instruction.accounts.map((account: any) => ({
      pubkey: getPubKey(account.pubkey),
      isSigner: account.isSigner,
      isWritable: account.isWritable,
    })),
    data: Buffer.from(instruction.data, 'base64'),
  };
}

function prepareTransactionSwapInstruction(swapInstructions: TypeJupyterSwapInstructionResponse): web3.TransactionInstruction[] {
  const instructions: web3.TransactionInstruction[] = [];

  const cu = web3.ComputeBudgetProgram.setComputeUnitLimit({ units: swapInstructions.computeUnitLimit });
  instructions.push(cu);

  const setupInstructions = swapInstructions.setupInstructions.map(createInstructionFromRawData);
  instructions.push(...setupInstructions);

  const swapInstruction = createInstructionFromRawData(swapInstructions.swapInstruction);
  instructions.push(swapInstruction);

  return instructions;
}

function calculateTipLamports(possibleProfit: number): number {
  const tipPercent = parseFloat(config.get('arbitrage.tipPercent'));
  checkNaNOrException(tipPercent, 'arbitrage.tipPercent is not a number');

  if (tipPercent >= 1 && tipPercent <= 99) {
    return possibleProfit * (tipPercent / 100);
  }

  throw new Error(`arbitrage.tipPercent should be between 0-100`);
}

/**
 * @deprecated: use TxSenderCreator->TxSender structure instead
 * @param params
 * @returns
 */
async function sendArbitrageTransaction(params: {
  instructions: web3.TransactionInstruction[];
  addressLookUpTables: web3.AddressLookupTableAccount[];
  wallet: web3.Keypair;
  blockhash: string;
  nextLeader: number;
}) {
  const { instructions, addressLookUpTables, wallet, blockhash, nextLeader } = params;

  const message = new web3.TransactionMessage({
    instructions,
    recentBlockhash: blockhash,
    payerKey: wallet.publicKey,
  }).compileToV0Message(addressLookUpTables);

  const transaction = new web3.VersionedTransaction(message);
  transaction.sign([wallet]);

  const [signature] = transaction.signatures.map((buff) => {
    return bs58.encode(buff);
  });

  const result = await jitoService.sendTransaction(transaction);

  return {
    txId: result,
    signature,
  };
}

export { getRandomInAmount, getQuote, getSwapInstructions, prepareTransactionSwapInstruction, calculateTipLamports, sendArbitrageTransaction };
