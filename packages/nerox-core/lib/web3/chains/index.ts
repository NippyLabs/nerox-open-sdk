import { ChainId } from '../constants';
import {
  createBuyOrder,
  createSellOrder,
  TCreateBuyOrderParams,
  TCreateSellOrderParams,
} from '../swap';
import { ChainConfig } from '../types';
import { AbstractChain } from './abstract';
import { Aptos, TAptosConfig } from './aptos';
import { BASE } from './base';
import { BSC } from './bsc';
import { Solana } from './solana';
import { Sui } from './sui';

export type ChainProviderConfig = {
  [ChainId.SOL]: ChainConfig;
  [ChainId.APT]: TAptosConfig;
  [ChainId.BSC]: ChainConfig;
  [ChainId.SUI]: ChainConfig;
  [ChainId.BASE]: ChainConfig;
};

export class ChainProvider {
  public chains: Record<ChainId, AbstractChain>;
  private activeChainId: ChainId;
  private activeChain: AbstractChain;

  constructor(public config: ChainProviderConfig) {
    this.chains = {
      [ChainId.SOL]: new Solana(config[ChainId.SOL]),
      [ChainId.APT]: new Aptos(config[ChainId.APT]),
      [ChainId.BSC]: new BSC(config[ChainId.BSC]),
      [ChainId.SUI]: new Sui(config[ChainId.SUI]),
      [ChainId.BASE]: new BASE(config[ChainId.BASE]),
    };
    this.activeChainId = ChainId.SOL;
    this.activeChain = this.chains[this.activeChainId];
  }

  switchChain(chainId: ChainId) {
    this.activeChainId = chainId;
    this.activeChain = this.chains[chainId];
  }

  getChainId() {
    return this.activeChainId;
  }

  getActiveChain() {
    return this.activeChain;
  }

  async createBuyOrder(params: Omit<TCreateBuyOrderParams, 'chain'>) {
    return createBuyOrder({
      ...params,
      chain: this.activeChain,
    });
  }

  async createSellOrder(params: Omit<TCreateSellOrderParams, 'chain'>) {
    return createSellOrder({
      ...params,
      chain: this.activeChain,
    });
  }

  getChain(chainId: ChainId) {
    return this.chains[chainId];
  }

  getNativeToken(chainId: ChainId) {
    return this.chains[chainId].nativeToken;
  }

  getNativeTokens() {
    return Object.values(this.chains).map((chain) => chain.nativeToken);
  }
}
