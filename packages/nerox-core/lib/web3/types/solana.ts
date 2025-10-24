export type GetTokenAccountsByOwnerResponse = {
  value: Array<{
    account: {
      data: {
        parsed: {
          info: {
            mint: string;
            owner: string;
            decimals: number;
            tokenAmount: {
              decimals: number;
              amount: string;
              uiAmount: number;
              uiAmountString: string;
            };
          };
          type: string;
        };
        program: string;
        space: number;
      };
      executable: boolean;
      lamports: number;
      owner: string;
      rentEpoch: number;
      space: number;
    };
    pubkey: string;
  }>;
};

interface SwapInfo {
  ammKey: string;
  label: string;
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  feeAmount: string;
  feeMint: string;
}

interface RoutePlan {
  swapInfo: SwapInfo;
  percent: number;
}

export interface TEstimateAmountOutResponse {
  mode: string;
  swapType: string;
  router: string;
  requestId: string;
  inAmount: string;
  outAmount: string;
  otherAmountThreshold: string;
  swapMode: string;
  slippageBps: number;
  priceImpactPct: string;
  routePlan: RoutePlan[];
  inputMint: string;
  outputMint: string;
  feeMint: string;
  feeBps: number;
  prioritizationFeeLamports: number;
  transaction: null;
  gasless: boolean;
  taker: null;
  totalTime: number;
}
