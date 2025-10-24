import { initCetusSDK, normalizeCoinType } from '@cetusprotocol/cetus-sui-clmm-sdk';
import { SuiClient } from '@mysten/sui/client';
import { Transaction } from '@mysten/sui/transactions';
import { ChainId } from '../constants';
import { SUI_ROUTES } from '../constants/routes';
import RPC from '../rpc';
import {
  ChainConfig,
  EstimateAmountOutParams,
  INativeToken,
  TokenAccount,
  TokenMetadata,
  TokenWithBalance,
  TProgramConfig,
} from '../types';
import { timeDecimals } from '../utils';
import { AbstractChain } from './abstract';

const SUI: INativeToken = {
  chainId: ChainId.SUI,
  address: '0x2::sui::SUI',
  name: 'Sui',
  symbol: 'SUI',
  base: 1e9,
  decimals: 9,
};

export class Sui extends AbstractChain {
  private readonly suiRpc: RPC;
  private readonly suiClient: SuiClient;
  private readonly suiProgramConfig: TProgramConfig;

  static COIN_X_TYPE =
    '0x0000000000000000000000000000000000000000000000000000000000000002::sui::SUI';

  constructor({ gasFeeConfig, rpcConfig, programConfig }: ChainConfig) {
    super(ChainId.SUI, 'Sui', SUI, gasFeeConfig);
    this.suiRpc = new RPC(rpcConfig);
    this.suiClient = new SuiClient({
      url: rpcConfig.url,
    });
    this.shouldEstimateAmountOut = true;
    this.suiProgramConfig = programConfig;
  }

  async getBalances(addresses: string[]): Promise<string[]> {
    const balances = await Promise.all(
      addresses.map(async (address) => {
        const balance = await this.suiClient.getBalance({
          owner: address,
          coinType: this.nativeToken.address,
        });
        return balance.totalBalance;
      }),
    );
    return balances;
  }

  async getAccountsOwnedToken(
    addresses: string[],
    tokenAddress: string,
  ): Promise<(TokenWithBalance | undefined)[]> {
    const results = await Promise.all(
      addresses.map(async (address) => {
        try {
          const res = await this.suiRpc.rpcCall([
            {
              method: 'suix_getBalance',
              params: [address, tokenAddress],
            },
          ]);
          const resultArr = Array.isArray(res) ? res : [res];
          if (resultArr[0]?.result) {
            return {
              address: tokenAddress,
              balance: resultArr[0].result.totalBalance,
            };
          }
          return undefined;
        } catch (error) {
          console.error(`Error fetching balance for address ${address}:`, error);
          return undefined;
        }
      }),
    );

    return results;
  }

  async getAccountOwnedTokens(addresses: string[]): Promise<TokenAccount[][]> {
    const results = await Promise.all(
      addresses.map(async (address) => {
        try {
          const res = await this.suiRpc.rpcCall([
            {
              method: 'suix_getAllBalances',
              params: [address],
            },
          ]);
          const resultArr = Array.isArray(res) ? res : [res];
          if (resultArr[0]?.result) {
            return resultArr[0].result.map((c: any) => ({
              address: c.coinType,
              balance: c.totalBalance,
              decimals: c.decimals || this.nativeToken.decimals,
            }));
          }
          return [];
        } catch (error) {
          console.error(`Error fetching tokens for address ${address}:`, error);
          return [];
        }
      }),
    );

    return results;
  }

  async estimateAmountOut({ amountInRaw, routes }: EstimateAmountOutParams): Promise<string> {
    const { poolAddress, tokenIn, tokenOut, route } = routes[0];
    const slippage = 0;
    const tokenInMetadata = await this.suiClient.getCoinMetadata({
      coinType: tokenIn,
    });
    const tokenOutMetadata = await this.suiClient.getCoinMetadata({
      coinType: tokenOut,
    });
    const tokenInDecimals = tokenInMetadata?.decimals;
    const tokenOutDecimals = tokenOutMetadata?.decimals;
    if (!tokenInDecimals || !tokenOutDecimals) {
      throw new Error('Token metadata not found');
    }
    if (route === SUI_ROUTES.CETUS) {
      const estimate = await estimateSwapOutput(
        amountInRaw,
        slippage,
        poolAddress,
        tokenIn,
        tokenOut,
        tokenInDecimals,
        tokenOutDecimals,
        true,
      );
      return estimate?.amountOut ?? '0';
    } else if (route === SUI_ROUTES.MOVE_PUMP) {
      const poolReserves = await getPoolReserves(this.suiClient, poolAddress);
      let amountOut;
      if (tokenIn === this.nativeToken.address) {
        amountOut = calculateTokenAmountBuy(
          poolReserves.virtualSui,
          poolReserves.virtualToken,
          BigInt(amountInRaw),
          slippage.toString(),
        );
      } else {
        amountOut = calculateTokenAmountSell(
          poolReserves.virtualSui,
          poolReserves.virtualToken,
          BigInt(amountInRaw),
          slippage.toString(),
        );
      }
      return amountOut?.amountOut.toString() ?? '0';
    } else {
      throw new Error('Unsupported route');
    }
  }

  async getTokenMetadata(address: string): Promise<TokenMetadata | null> {
    const metadata = await this.suiClient.getCoinMetadata({
      coinType: address,
    });
    if (!metadata) return null;
    const iconUrl = `https://dd.dexscreener.com/ds-data/tokens/sui/${address.toLowerCase()}.png`;
    return {
      name: metadata.name,
      symbol: metadata.symbol,
      decimals: metadata.decimals,
      tokenAddress: address,
      iconUrl: iconUrl,
      chainId: this.chainId,
    };
  }

  private async buildTxCoin(tx: Transaction, coinType: string, owner: string, amount: bigint) {
    let newCoin: any;
    if (coinType === Sui.COIN_X_TYPE) {
      [newCoin] = tx.splitCoins(tx.gas, [amount]);
    } else {
      const coinObjects = await this.suiClient.getCoins({
        owner,
        limit: 100,
        coinType,
      });

      if (coinObjects.data.length > 1) {
        const [primaryCoin, ...mergeCoins] = coinObjects.data;
        tx.mergeCoins(
          tx.object(primaryCoin.coinObjectId),
          mergeCoins.map((coin: { coinObjectId: string }) => tx.object(coin.coinObjectId)),
        );
        [newCoin] = tx.splitCoins(tx.object(primaryCoin.coinObjectId), [amount]);
      } else {
        const coinObject = tx.object(coinObjects.data[0].coinObjectId);
        [newCoin] = tx.splitCoins(coinObject, [amount]);
      }
    }
    return [newCoin];
  }

  async deposit(receiver: string, amount: string, senderAddress: string) {
    try {
      const tx = new Transaction();

      const amountInMist = timeDecimals(amount, SUI.decimals);

      const [paymentCoin] = await this.buildTxCoin(
        tx,
        Sui.COIN_X_TYPE,
        senderAddress,
        amountInMist,
      );

      if (!this.suiProgramConfig.depositDiscriminator) {
        throw new Error('depositDiscriminator is required for deposit');
      }

      tx.moveCall({
        target: `${this.suiProgramConfig.packageId}::main::deposit_to`,
        typeArguments: [Sui.COIN_X_TYPE],
        arguments: [
          tx.object(this.suiProgramConfig.depositDiscriminator.toString()),
          paymentCoin,
          tx.pure.address(receiver),
        ],
      });

      tx.transferObjects([paymentCoin], senderAddress);

      return tx;
    } catch (error) {
      console.error('Deposit error:', error);
      throw error;
    }
  }
}

export async function estimateSwapOutput(
  amountIn: string,
  slippage: number,
  poolAddress: string,
  coinA: string,
  coinB: string,
  coinADecimals: number,
  coinBDecimals: number,
  a2b: boolean,
): Promise<{ amountOut: string; amountLimit: string } | undefined> {
  try {
    if (!poolAddress || !amountIn || !coinA || !coinB || !coinADecimals || !coinBDecimals) {
      throw new Error('Missing required parameters');
    }

    if (amountIn === '0') {
      return { amountOut: '0', amountLimit: '0' };
    }

    const sdk = initCetusSDK({ network: 'mainnet' });
    const pool = await sdk.Pool.getPool(poolAddress);

    if (normalizeCoinType(pool.coinTypeA) === normalizeCoinType(coinB)) {
      const t1 = coinADecimals;
      coinADecimals = coinBDecimals;
      coinBDecimals = t1;
      a2b = false;
    }

    const res = await sdk.Swap.preswap({
      pool: pool,
      currentSqrtPrice: pool.current_sqrt_price,
      coinTypeA: pool.coinTypeA,
      coinTypeB: pool.coinTypeB,
      decimalsA: coinADecimals,
      decimalsB: coinBDecimals,
      a2b: a2b,
      byAmountIn: true,
      amount: amountIn,
    });

    const amountOut = res?.estimatedAmountOut || '0';

    // Calculate minimum amount out based on slippage
    const slippagePercentage = slippage / 100;
    const amountLimit = (Number(amountOut) * (1 - slippagePercentage)).toString();

    return {
      amountOut,
      amountLimit,
    };
  } catch (error) {
    console.error('Failed to estimate swap output:', error);
  }
}

export interface PoolReserves {
  virtualSui: bigint; // μ‑SUI   (virtual_sui_reserves)
  virtualToken: bigint; // smallest unit of T (virtual_token_reserves)
}

export async function getPoolReserves(client: SuiClient, poolId: string): Promise<PoolReserves> {
  const obj = await client.getObject({
    id: poolId,
    options: { showContent: true },
  });

  if (obj.data?.content?.dataType !== 'moveObject') {
    throw new Error('Not a Move object');
  }

  // fields are returned as strings → convert to BigInt
  const fields = obj.data.content.fields as any;
  return {
    virtualSui: BigInt(fields.virtual_sui_reserves),
    virtualToken: BigInt(fields.virtual_token_reserves),
  };
}

export function calculateTokenAmountBuy(
  virtualSuiReserves: bigint,
  virtualTokenReserves: bigint,
  amountIn: bigint,
  slippage: string, // The slippage percentage (e.g. "0.5" for 0.5%)
): { amountOut: bigint; minAmountOut: bigint } {
  if (amountIn <= BigInt(0)) {
    throw new Error('Amount in must be greater than 0');
  }

  const numerator = virtualTokenReserves * virtualSuiReserves;
  const denominator = virtualSuiReserves + amountIn;
  const tokenAfterSwap = numerator / denominator;
  const amountOut = virtualTokenReserves - tokenAfterSwap;

  // Slippage adjustment
  const slippageMultiplier = BigInt(Math.floor((1 - Number(slippage) / 100) * 1_000_000));
  const minAmountOut = (amountOut * slippageMultiplier) / BigInt(1_000_000);

  return {
    amountOut,
    minAmountOut,
  };
}

/**
 * Calculates the required input amount (amountIn) needed to receive a specific output amount (amountOut)
 * This is the inverse of calculateTokenAmountBuy
 *
 * @param virtualSuiReserves - Current virtual SUI reserves in the pool
 * @param virtualTokenReserves - Current virtual token reserves in the pool
 * @param amountOut - Desired amount of tokens to receive
 * @param slippage - Maximum acceptable slippage (e.g., 0.01 for 1%)
 * @returns Object containing the required input amount and maximum input amount considering slippage
 */
export function calculateTokenAmountSell(
  virtualSuiReserves: bigint,
  virtualTokenReserves: bigint,
  sellAmount: bigint,
  slippage: string, // The slippage percentage (e.g. "0.5" for 0.5%), min value will be 2% because of the fee
): { amountOut: bigint; minAmountOut: bigint } {
  if (sellAmount <= BigInt(0)) {
    throw new Error('Amount out must be greater than 0');
  }

  if (sellAmount >= virtualTokenReserves) {
    throw new Error('Amount out cannot exceed token reserves');
  }

  // minimum value of slippage is 1 since there will be some fee for the swap
  if (Number(slippage) < 2) {
    slippage = '2';
  }

  // Calculate the new token reserves after the swap
  const newTokenReserves = virtualTokenReserves - sellAmount;

  // Calculate required input amount using the constant product formula
  // x * y = k where k is constant
  // amountOut = (k / newTokenReserves) - virtualSuiReserves
  const k = virtualSuiReserves * virtualTokenReserves;
  const amountOut = k / newTokenReserves - virtualSuiReserves;

  // Slippage adjustment - calculate maximum input amount considering slippage
  const slippageMultiplier = BigInt(Math.ceil((1 - Number(slippage) / 100) * 1_000_000));
  const minAmountOut = (amountOut * slippageMultiplier) / BigInt(1_000_000);

  return {
    amountOut,
    minAmountOut,
  };
}
