import {
  Aptos as AptosChain,
  AptosConfig,
  DEFAULT_MAX_GAS_AMOUNT,
  MoveStructId,
  Network,
} from '@aptos-labs/ts-sdk';
import Panora from '@panoraexchange/swap-sdk';

import { ChainId } from '../constants';
import {
  ChainConfig,
  EstimateAmountOutParams,
  INativeToken,
  TokenAccount,
  TProgramConfig,
} from '../types';
import { timeDecimals } from '../utils';
import { AbstractChain } from './abstract';

const APT: INativeToken = {
  chainId: ChainId.APT,
  address: '0x1::aptos_coin::AptosCoin',
  name: 'Aptos',
  symbol: 'APT',
  base: 1e8,
  decimals: 8,
};

export type TAptosConfig = ChainConfig<{
  apiKey: string;
  url: string;
}>;

export class Aptos extends AbstractChain {
  private aptos = new AptosChain({
    network: Network.MAINNET,
  } as AptosConfig);

  private readonly panora: Panora;
  private readonly programConfig: TProgramConfig;

  constructor({ rpcConfig, gasFeeConfig, programConfig }: TAptosConfig) {
    super(ChainId.APT, 'Aptos', APT, gasFeeConfig);
    this.shouldEstimateAmountOut = false;
    this.panora = new Panora({
      panoraApiKey: rpcConfig.apiKey,
      rpcUrl: rpcConfig.url,
    });
    this.programConfig = programConfig;
  }

  async getBalances(addresses: string[]) {
    return Promise.allSettled(
      addresses.map((address) =>
        this.aptos
          .getAccountAPTAmount({
            accountAddress: address,
          })
          .then((res) => res?.toString()),
      ),
    ).then((res) => res.map((r) => (r.status === 'fulfilled' ? r.value : '0')));
  }

  async getAccountsOwnedToken(addresses: string[], tokenAddress: string) {
    const tokenAccountsPromise = await Promise.allSettled(
      addresses.map((address) => {
        return this.aptos
          .getAccountCoinAmount({
            accountAddress: address,
            coinType: tokenAddress as MoveStructId,
          })
          .then((res) => ({
            address,
            balance: res.toString(),
          }));
      }),
    );

    return tokenAccountsPromise.map((res) => {
      if (res.status === 'fulfilled') {
        return res.value;
      }
      return;
    });
  }

  async getAccountOwnedTokens(addresses: string[]) {
    const tokenAccountsPromise = await Promise.allSettled(
      addresses.map((address) => {
        return this.aptos
          .getAccountCoinsData({
            accountAddress: address,
          })
          .then((coins) => {
            const tokens: TokenAccount[] = [];
            for (const coin of coins) {
              if (
                !coin.asset_type ||
                coin.asset_type === this.nativeToken.address ||
                !coin.metadata?.decimals
              ) {
                continue;
              }
              tokens.push({
                address: coin.asset_type,
                balance: coin.amount,
                decimals: coin.metadata?.decimals,
              });
            }

            return tokens;
          });
      }),
    );

    return tokenAccountsPromise.map((res) => {
      if (res.status === 'fulfilled') {
        return res.value;
      }
      return [];
    });
  }

  async estimateAmountOut({ amountIn, routes }: EstimateAmountOutParams): Promise<string> {
    const { tokenIn, tokenOut } = routes[0];
    const quote = await this.panora.SwapQuote({
      params: {
        chainId: '1',
        fromTokenAddress: tokenIn as `0x${string}`,
        toTokenAddress: tokenOut as `0x${string}`,
        fromTokenAmount: amountIn,
        slippagePercentage: '0',
      },
    });
    const expectedAmountOut = (quote.quotes[0] as any).toTokenAmount;
    const tokenOutDecimals = (quote.toToken as any).decimals;
    return timeDecimals(expectedAmountOut, tokenOutDecimals).toString();
  }

  async getTokenMetadata(tokenAddress: string) {
    const result = await this.aptos.getFungibleAssetMetadata({
      options: {
        where: {
          asset_type: {
            _eq: tokenAddress,
          },
        },
      },
    });
    const metadata = result[0];
    const iconUrl = `https://dd.dexscreener.com/ds-data/tokens/aptos/${tokenAddress.toLowerCase()}.png`;
    try {
      if (metadata) {
        return {
          tokenAddress,
          name: metadata?.name || '',
          symbol: metadata?.symbol || '',
          decimals: metadata?.decimals || 0,
          iconUrl: iconUrl,
          chainId: this.chainId,
        };
      }
      return null;
    } catch (error) {
      console.error('Failed to fetch token info:', error);
      return null;
    }
  }

  async deposit(receiver: string, amount: string, senderAddress: string) {
    const scaledAmount = timeDecimals(amount, APT.decimals);
    return {
      data: {
        function: `${this.programConfig.depositDiscriminator}::depositor::deposit_to`,
        typeArguments: [],
        functionArguments: [receiver, scaledAmount],
      },
      options: {
        maxGasAmount: DEFAULT_MAX_GAS_AMOUNT,
      },
    };
  }
}
