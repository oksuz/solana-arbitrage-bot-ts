import * as web3 from '@solana/web3.js';
import * as jito from 'jito-ts';
import * as config from 'config';
import * as jitoClient from '../clients/jitoClient';

function getJitoTipAddress(): string {
  const tipAddresses = config.get<string[]>('jito.tipAddresses');
  const idx = Math.floor(Math.random() * tipAddresses.length);
  return tipAddresses[idx];
}

function getJitoTipInstruction(sender: web3.PublicKey, lamports = 1000): web3.TransactionInstruction {
  const tipAddress = getJitoTipAddress();
  return jitoClient.getTipTxInstruction(sender, tipAddress, lamports < 1000 ? 1000 : Math.floor(lamports));
}

export function sendTransaction(transaction: web3.VersionedTransaction) {
  const txBundle = new jito.bundle.Bundle([transaction], 5);
  return jitoClient.sendBundle(txBundle);
}

export { getJitoTipInstruction };
