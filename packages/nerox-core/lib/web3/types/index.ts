import { ChainId } from '../constants';
import { TRoute } from '../constants/routes';
import { RPCConfig } from '../rpc';

export type GasFeeConfig = {
  buy: number;
  sell: number;
};

export type TProgramConfig = {
  packageId?: string;
  depositDiscriminator?: number[] | string;
};

export type ChainConfig<T extends object = RPCConfig> = {
  rpcConfig: T;
  gasFeeConfig: GasFeeConfig;
  programConfig: TProgramConfig;
};

export interface INativeToken {
  chainId: ChainId;
  address: string;
  name: string;
  symbol: string;
  base: number;
  decimals: number;
}

export type TokenAccount = {
  address: string;
  balance: string;
  decimals: number;
};

export type TokenWithBalance = {
  address: string;
  balance: string;
};

export type ExplorerType = 'account' | 'tx';

export type EstimateAmountOutParams = {
  /**
   * @param amountIn divided by base
   */
  amountIn: string;
  /**
   * @param amountInRaw raw value
   */
  amountInRaw: string;
  routes: TRoute[];
};

export interface TokenMetadata {
  tokenAddress: string;
  name: string;
  symbol: string;
  decimals: number;
  iconUrl?: string;
  chainId?: string | null;
  isWatched?: boolean;
}
