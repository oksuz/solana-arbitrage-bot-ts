import solanaClient from '../clients/solanaClient';
import inMemoryCache from '../services/inMemorCache';
import { getPubKey } from '../util/typeUtil';
import * as web3 from '@solana/web3.js';

async function getAddressLookupTable(
  addressLookupTableAddress: string | web3.PublicKey,
): Promise<web3.RpcResponseAndContext<web3.AddressLookupTableAccount | null>> {
  const pubkey = getPubKey(addressLookupTableAddress);
  return inMemoryCache(
    () => {
      return solanaClient().getAddressLookupTable(pubkey);
    },
    `adddressLookup::${pubkey.toBase58()}`,
    60,
  );
}

function getAccountInfo(pubkey: web3.PublicKey) {
  return solanaClient().getAccountInfo(pubkey);
}

export { getAddressLookupTable, getAccountInfo };
