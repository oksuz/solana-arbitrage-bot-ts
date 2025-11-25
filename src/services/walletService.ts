import * as keypairAdapter from '../adapters/keyPairAdapter';
import * as web3 from '@solana/web3.js';
import * as _ from 'lodash';
import bs58 from 'bs58';
import * as solanaAdapter from '../adapters/solanaAdapter';
import { getPubKey } from '../util/typeUtil';

export type TypeNonceAccountWithKeypair = {
  account: web3.NonceAccount;
  keypair: web3.Keypair;
};

function getKeyPairFromParameters(publicKey: string, privateKey: Array<number> | string) {
  const key = _.isArray(privateKey) ? privateKey : bs58.decode(privateKey);
  const keyPair = web3.Keypair.fromSecretKey(Uint8Array.from(key));
  if (keyPair.publicKey.toBase58() !== publicKey) {
    throw new Error('public key doesnt match the private key you provided');
  }

  return keyPair;
}

async function getKeyPairByPubkey(pubkey: string | web3.PublicKey): Promise<web3.Keypair | null> {
  const kp = await keypairAdapter.getKeyPair(getPubKey(pubkey).toBase58());

  if (kp == null) {
    return null;
  }

  return web3.Keypair.fromSecretKey(Uint8Array.from(kp.private_key));
}

async function getKeyPairsByLabel(label: string): Promise<Array<web3.Keypair>> {
  const kps = await keypairAdapter.getKeyPairsByLabel(label);

  return kps.map((kp) => {
    return getKeyPairFromParameters(kp.public_key, kp.private_key);
  });
}

async function getNonceAccountsForKey(pubkey: web3.PublicKey): Promise<TypeNonceAccountWithKeypair[]> {
  const nonceKey = `nonce-${pubkey.toBase58()}`;
  const kps = await getKeyPairsByLabel(nonceKey);

  const nonceAccounts = await Promise.all(
    kps.map(async (kp) => {
      const accountInfo = await solanaAdapter.getAccountInfo(kp.publicKey);
      if (accountInfo?.data == null) {
        return null;
      }

      const nonceAccount = web3.NonceAccount.fromAccountData(accountInfo.data);
      if (nonceAccount.authorizedPubkey.equals(pubkey)) {
        return {
          account: nonceAccount,
          keypair: kp,
        };
      }
    }),
  );

  const onChainAccounts = nonceAccounts.filter((na) => na != null);
  return onChainAccounts as TypeNonceAccountWithKeypair[];
}

export { getKeyPairByPubkey, getKeyPairsByLabel, getNonceAccountsForKey };
