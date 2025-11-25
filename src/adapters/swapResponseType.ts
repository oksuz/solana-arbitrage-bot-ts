export interface TypeJupyterSwapInstructionResponse {
  tokenLedgerInstruction: any;
  computeBudgetInstructions: TypeComputeBudgetInstruction[];
  setupInstructions: TypeSetupInstruction[];
  swapInstruction: TypeSwapInstruction;
  cleanupInstruction: TypeCleanupInstruction;
  otherInstructions: any[];
  addressLookupTableAddresses: string[];
  prioritizationFeeLamports: number;
  computeUnitLimit: number;
  prioritizationType: TypePrioritizationType;
  simulationSlot: number;
  dynamicSlippageReport: any;
  simulationError: TypeSimulationError;
}

export interface TypeComputeBudgetInstruction {
  programId: string;
  accounts: TypeAccount[];
  data: string;
}

export interface TypeSetupInstruction {
  programId: string;
  accounts: TypeAccount[];
  data: string;
}

export interface TypeAccount {
  pubkey: string;
  isSigner: boolean;
  isWritable: boolean;
}

export interface TypeSwapInstruction {
  programId: string;
  accounts: TypeAccount[];
  data: string;
}

export interface TypeCleanupInstruction {
  programId: string;
  accounts: TypeAccount[];
  data: string;
}

export interface TypePrioritizationType {
  computeBudget: TypeComputeBudget;
}

export interface TypeComputeBudget {
  microLamports: number;
  estimatedMicroLamports: number;
}

export interface TypeSimulationError {
  errorCode: string;
  error: string;
}
