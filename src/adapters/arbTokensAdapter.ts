import db from '../clients/dbClient';
import * as config from 'config';

export type TypeArbToken = {
  public_key: string;
  symbol: string;
  is_active: boolean;
};

const appName = config.get<string>('app.name');

async function getArbTokensByStatus(isActive: boolean = true): Promise<TypeArbToken[]> {
  const q = `
    SELECT 
      public_key, symbol, is_active
    FROM 
      arb_tokens
    WHERE 
      is_active = $1
      AND
      runner = $2
    ORDER BY id
  `;

  const { rows } = await db.query(q, [isActive, appName]);

  return rows;
}

export { getArbTokensByStatus };
