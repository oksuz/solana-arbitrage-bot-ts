import * as transactionHistoryAdapter from '../adapters/transactionHistoryAdapter';
import { TypeJupyterSwapInstructionResponse } from '../adapters/swapResponseType';

async function saveTx(
  result: { signatures: string[]; result: string[]; errors: string[] },
  token: string,
  elapsedTime: number,
  lamportDiff: number,
  swapInstructionsData: TypeJupyterSwapInstructionResponse,
  triggeredBy: string,
): Promise<void> {
  const [signature] = result.signatures;
  const [landingServiceId] = result.result;

  await transactionHistoryAdapter.create(signature, landingServiceId, token, elapsedTime, swapInstructionsData, lamportDiff, triggeredBy);
}

export { saveTx };
