import db from '../clients/dbClient';
import * as web3 from '@solana/web3.js';

type RawKeyPair = {
  id: number;
  label: string;
  public_key: string;
  private_key: Array<number>;
};

type KeyPairCreate = Omit<RawKeyPair, 'private_key'> & {
  id: number;
  created_at: Date;
  updated_at: Date;
};

async function getKeyPair(publicKey: string): Promise<RawKeyPair> {
  const { rows } = await db.query(
    `SELECT 
      id, label, public_key, private_key
    FROM
      key_pairs 
    WHERE public_key = $1
  `,
    [publicKey],
  );

  return rows[0];
}

async function create(label: string, keyPair: web3.Keypair): Promise<KeyPairCreate> {
  const { rows } = await db.query(
    `
    INSERT INTO key_pairs(label, public_key, private_key) VALUES($1, $2, $3)
    RETURNING id, label, public_key, key_pair_type, updated_at, created_at
  `,
    [label, keyPair.publicKey.toBase58(), JSON.stringify(Array.from(keyPair.secretKey))],
  );

  return rows[0];
}

async function getKeyPairsByLabel(label: string): Promise<Array<RawKeyPair & { private_key: Array<number> }>> {
  const result = await db.query(`SELECT  id, label, public_key, private_key FROM key_pairs WHERE label = $1`, [label]);

  return result.rows;
}

export { getKeyPair, create, getKeyPairsByLabel };
