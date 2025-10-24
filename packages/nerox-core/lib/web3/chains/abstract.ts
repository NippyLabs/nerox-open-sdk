import { EstimateAmountOutParams, INativeToken, TokenAccount, TokenMetadata } from '../types';

export abstract class AbstractChain {
  protected constructor(
    public readonly chainId: string,
    public readonly name: string,
    public readonly nativeToken: INativeToken,
    public readonly gasFee: {
      buy: number;
      sell: number;
    },
  ) {}
  public shouldEstimateAmountOut = true;

  // abstract deriveFromPrivateKey(privateKey: string): string;

  abstract getBalances(address: string[]): Promise<string[]>;

  // abstract getAccountsOwnedToken(
  //   addresses: string[],
  //   tokenAddress: string,
  // ): Promise<(TokenWithBalance | undefined)[]>;
  abstract getAccountOwnedTokens(addresses: string[]): Promise<Array<Array<TokenAccount>>>;

  /**
   * @param amountIn pass divided by base value
   * @param amountInRaw pass raw value
   */
  abstract estimateAmountOut(params: EstimateAmountOutParams): Promise<string>;

  // abstract getExplorer(address: string, type?: ExplorerType): string;
  abstract getTokenMetadata(address: string): Promise<TokenMetadata | null>;

  abstract deposit(receiver: string, amount: string, senderAddress: string): Promise<any>;
}
