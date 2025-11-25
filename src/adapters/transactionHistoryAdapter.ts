import { TypeJupyterSwapInstructionResponse } from './swapResponseType';
import db from '../clients/dbClient';

function create(
  signature: string,
  landingServiceId: string,
  token: string,
  elapsedTime: number,
  swapInstructionsData: TypeJupyterSwapInstructionResponse,
  lamportDiff: number,
  triggeredBy: string,
) {
  const query = `
    INSERT INTO transaction_history(token, signature, langind_service_id, elapsed_time, swap_instructions, lamport_diff, triggered_by)
    VALUES($1, $2, $3, $4, $5, $6, $7)
  `;

  return db.query(query, [token, signature, landingServiceId, elapsedTime, JSON.stringify(swapInstructionsData), lamportDiff, triggeredBy]);
}

export { create };
