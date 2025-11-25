import * as web3 from '@solana/web3.js';
import * as solanaAdapter from '../adapters/solanaAdapter';

async function getAddressLookupTable(addressLookupTableAddresses: string[]): Promise<web3.AddressLookupTableAccount[]> {
  const results = await Promise.all(
    addressLookupTableAddresses.map((addr) => {
      return solanaAdapter.getAddressLookupTable(addr);
    }),
  );

  return results.map((res) => res.value).filter((v) => v != null);
}

export { getAddressLookupTable };
