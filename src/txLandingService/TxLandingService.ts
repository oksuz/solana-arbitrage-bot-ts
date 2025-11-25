import * as web3 from '@solana/web3.js';

export interface TxSender {
  send(): Promise<{ signatures: string[]; result: string[]; errors: string[] }>;
}

export interface TxSenderCreator {
  isEnabled: () => boolean;
  fromInstruction: (
    instuctions: web3.TransactionInstruction[],
    addressLookUpTables: web3.AddressLookupTableAccount[],
    wallet: web3.Keypair,
    blockhash: string,
    tip: number,
  ) => TxSender;
}

export type TxSenderConfig = {
  simulate: boolean;
};
