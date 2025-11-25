import * as web3 from '@solana/web3.js';
import * as jito from 'jito-ts';
import bs58 from 'bs58';
import { TxSender, TxSenderConfig, TxSenderCreator } from './TxLandingService';
import { TypeJitoClient } from '../clients/jitoClient';
import { getJitoTipInstruction } from '../services/jitoService';

class JitoTxSender implements TxSender {
  constructor(
    private readonly jitoClient: TypeJitoClient,
    private readonly tx: web3.VersionedTransaction,
    private readonly wallet: web3.Keypair,
    private readonly config: TxSenderConfig,
  ) {}

  async send(): Promise<{ signatures: string[]; result: string[]; errors: string[] }> {
    this.tx.sign([this.wallet]);
    const signatures = this.tx.signatures.map((sig) => {
      return bs58.encode(sig);
    });

    if (this.config.simulate) {
      return {
        signatures,
        result: [],
        errors: [],
      };
    }

    const txBundle = new jito.bundle.Bundle([this.tx], 5);
    const result = await this.jitoClient.sendBundle(txBundle);

    return {
      signatures,
      result: result.map((res) => res.result || '').filter((v) => v),
      errors: result.map((res) => res.error?.message || '').filter((v) => v),
    };
  }
}

class JitoTxSenderCreator implements TxSenderCreator {
  constructor(private readonly jitoClient: TypeJitoClient, private readonly config: TxSenderConfig) {}

  private addTipInstruction(tip: number, wallet: web3.PublicKey): web3.TransactionInstruction[] {
    return [getJitoTipInstruction(wallet, tip)];
  }

  isEnabled() {
    return true;
  }

  fromInstruction(
    instuctions: web3.TransactionInstruction[],
    addressLookUpTables: web3.AddressLookupTableAccount[],
    wallet: web3.Keypair,
    blockhash: string,
    tip: number,
  ): TxSender {
    const message = new web3.TransactionMessage({
      instructions: [...instuctions, ...this.addTipInstruction(tip, wallet.publicKey)],
      recentBlockhash: blockhash,
      payerKey: wallet.publicKey,
    }).compileToV0Message(addressLookUpTables);

    const transaction = new web3.VersionedTransaction(message);

    return new JitoTxSender(this.jitoClient, transaction, wallet, this.config);
  }
}

export default JitoTxSenderCreator;
