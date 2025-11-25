import * as web3 from '@solana/web3.js';
import bs58 from 'bs58';
import { TxSender, TxSenderConfig, TxSenderCreator } from './TxLandingService';

class SolanaTxSender implements TxSender {
  constructor(
    private readonly solanaConnection: web3.Connection,
    private readonly tx: web3.VersionedTransaction,
    private readonly wallet: web3.Keypair,
    private readonly config: TxSenderConfig,
  ) {}

  private async simulateTx(): Promise<web3.SimulatedTransactionResponse> {
    const result = await this.solanaConnection.simulateTransaction(this.tx);
    return result.value;
  }

  async send(): Promise<{ signatures: string[]; result: string[]; errors: string[] }> {
    this.tx.sign([this.wallet]);
    const signatures = this.tx.signatures.map((sig) => {
      return bs58.encode(sig);
    });

    if (this.config.simulate) {
      const simResult = await this.simulateTx();
      return {
        signatures,
        errors: [JSON.stringify(simResult.err)],
        result: Array.from(simResult.logs || []).concat([`unit consumed: ${simResult.unitsConsumed}`]),
      };
    }

    const result = await this.solanaConnection.sendTransaction(this.tx, { skipPreflight: true, maxRetries: 10 });

    return {
      signatures,
      result: [result],
      errors: [],
    };
  }
}

class SolanaTxSenderCreator implements TxSenderCreator {
  constructor(private readonly connection: web3.Connection, private readonly config: TxSenderConfig) {}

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
      instructions: [...instuctions],
      recentBlockhash: blockhash,
      payerKey: wallet.publicKey,
    }).compileToV0Message(addressLookUpTables);

    const transaction = new web3.VersionedTransaction(message);

    return new SolanaTxSender(this.connection, transaction, wallet, this.config);
  }
}

export default SolanaTxSenderCreator;
