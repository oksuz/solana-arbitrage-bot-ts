import * as web3 from '@solana/web3.js';
import * as walletService from './walletService';
import logger from '../util/logger';

export default class NonceManager {
  private index = 0;
  private constructor(
    private readonly connection: web3.Connection,
    private readonly owner: web3.PublicKey,
    private readonly nonceAccounts: walletService.TypeNonceAccountWithKeypair[],
  ) {}

  static async load(connection: web3.Connection, owner: web3.PublicKey) {
    const nonceAccountsWithOwner = await walletService.getNonceAccountsForKey(owner);
    return new NonceManager(connection, owner, nonceAccountsWithOwner);
  }

  async nextNonceAccount() {
    for (let i = 0; i < 5; i++) {
      try {
        const totalNonceAccountsLen = this.nonceAccounts.length;
        const storedNonceAccount = this.nonceAccounts[this.index++ % totalNonceAccountsLen];
        const accountInfo = await this.connection.getAccountInfo(storedNonceAccount.keypair.publicKey);
        if (accountInfo?.data == null) {
          continue;
        }

        const nonceAccount = web3.NonceAccount.fromAccountData(accountInfo.data);
        return {
          account: nonceAccount,
          keypair: storedNonceAccount.keypair,
        };
      } catch (error) {
        logger.error({ error }, 'error on finding nonce');
      }
    }
  }

  getNonceInstruction(nonceAccount: walletService.TypeNonceAccountWithKeypair | undefined | null): web3.TransactionInstruction[] {
    if (nonceAccount == null) {
      return [];
    }

    return [
      web3.SystemProgram.nonceAdvance({
        authorizedPubkey: this.owner,
        noncePubkey: nonceAccount.keypair.publicKey,
      }),
    ];
  }
}
