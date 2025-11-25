import * as web3 from '@solana/web3.js';
import * as config from 'config';
import jupyterSwapApi from '../clients/jupyterSwapApi';
import { TypeJupyterSwapInstructionResponse } from './swapResponseType';
import { bool } from '../util/typeUtil';

export type TypeQuoteParams = {
  inputMint: web3.PublicKey;
  outputMint: web3.PublicKey;
  amount: number;
  onlyDirectRoutes?: boolean;
  slippageBps?: number;
  maxAccounts?: number;
};

export type TypeQuote = {
  inputMint: string;
  inAmount: string;
  outputMint: string;
  outAmount: string;
  otherAmountThreshold: string;
  swapMode: string;
  slippageBps: number;
  platformFee: any;
  priceImpactPct: string;
  routePlan: TypeRoutePlan[];
  scoreReport: any;
  contextSlot: number;
  timeTaken: number;
};

export type TypeRoutePlan = {
  swapInfo: TypeSwapInfo;
  percent: number;
};

export type TypeSwapInfo = {
  ammKey: string;
  label: string;
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  feeAmount: string;
  feeMint: string;
};

export type TypeSwapParameters = {
  userPublicKey: web3.PublicKey;
  wrapAndUnwrapSol: boolean;
  useSharedAccounts: boolean;
  computeUnitPriceMicroLamports: number;
  dynamicComputeUnitLimit: boolean;
  skipUserAccountsRpcCalls: boolean;
  quoteResponse: TypeQuote;
};

export type TypeRawJupyterConfig = {
  apiUrl: string;
  wrapAndUnwrapSol: string;
  useSharedAccounts: string;
  dynamicComputeUnitLimit: string;
  skipUserAccountsRpcCalls: string;
  computeUnitPriceMicroLamports: string;
  blockhashSlotsToExpiry: string;
};

export type TypeJupyterConfig = Omit<TypeSwapParameters, 'userPublicKey' | 'quoteResponse'> & {
  apiUrl: string;
  blockhashSlotsToExpiry: number;
};

function getConfig(): TypeJupyterConfig {
  const rawConfig = config.get<TypeRawJupyterConfig>('jupyter');
  return {
    apiUrl: String(rawConfig.apiUrl),
    wrapAndUnwrapSol: bool(rawConfig.wrapAndUnwrapSol),
    useSharedAccounts: bool(rawConfig.useSharedAccounts),
    dynamicComputeUnitLimit: bool(rawConfig.dynamicComputeUnitLimit),
    skipUserAccountsRpcCalls: bool(rawConfig.skipUserAccountsRpcCalls),
    computeUnitPriceMicroLamports: Number(rawConfig.computeUnitPriceMicroLamports),
    blockhashSlotsToExpiry: Number(rawConfig.blockhashSlotsToExpiry),
  };
}

async function getQuote(params: TypeQuoteParams): Promise<TypeQuote> {
  const response = await jupyterSwapApi.get('/quote', {
    params: {
      ...params,
      inputMint: params.inputMint.toBase58(),
      outputMint: params.outputMint.toBase58(),
    },
  });

  return response.data;
}

async function getSwapInstruction(swapParameters: TypeSwapParameters): Promise<TypeJupyterSwapInstructionResponse> {
  const instructions = await jupyterSwapApi.post('/swap-instructions', {
    ...swapParameters,
    userPublicKey: swapParameters.userPublicKey.toBase58(),
  });

  return instructions.data;
}

export { getQuote, getSwapInstruction, getConfig };
