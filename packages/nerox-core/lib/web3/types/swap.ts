export type TSwapOrder = {
  wallet: string;
  token: string;
  amount: string;
  amountOutMin: string;
  slippage: string;
  isBuy: boolean;
};

export interface DistributedAmount {
  wallet: string;
  allocatedAmount: bigint;
}

export interface WalletWithBalance {
  address: string;
  balance: bigint;
}

export type TWalletWithTokenAmount = {
  address: string;
  balance: bigint;
  tokenAmount: bigint;
};
