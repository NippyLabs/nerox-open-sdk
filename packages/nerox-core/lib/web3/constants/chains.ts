export enum ChainId {
  SOL = 'solana',
  APT = 'aptos',
  BSC = 'bsc',
  SUI = 'sui',
  BASE = 'base',
}

export const EVM_CHAINS = [ChainId.BSC, ChainId.BASE] as const;
export const EVM_CHAINS_ID: Record<(typeof EVM_CHAINS)[number], number> = {
  [ChainId.BSC]: 56,
  [ChainId.BASE]: 8453,
};
