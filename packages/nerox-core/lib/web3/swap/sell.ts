import { AbstractChain } from '../chains/abstract';
import { TRoute } from '../constants/routes';
import { DistributedAmount, TSwapOrder, TWalletWithTokenAmount } from '../types/swap';
import { divideBigIntToFloat, isValidBigInt, NumberLike, timeBigInt } from '../utils/bigint';

export const getMaxSellAmount = (walletWithTokens: TWalletWithTokenAmount[], fee: NumberLike) => {
  const feeBigInt = BigInt(fee);

  let maxSellAmount = BigInt(0);

  for (const wallet of walletWithTokens) {
    if (wallet.balance > feeBigInt) {
      maxSellAmount = maxSellAmount + wallet.tokenAmount;
    }
  }

  return maxSellAmount;
};

function distributeAmountAmongWalletsForSell(
  wallets: TWalletWithTokenAmount[],
  totalAmount: bigint,
  fee: bigint,
): DistributedAmount[] {
  const validWallets = wallets.filter(
    (wallet) => wallet.balance > fee && wallet.tokenAmount > BigInt(0),
  );

  let totalBalance = BigInt(0);
  const walletTokenAmounts = validWallets.map((wallet) => {
    const tokenBalance = wallet.tokenAmount;
    totalBalance = totalBalance + tokenBalance;
    return { wallet: wallet.address, tokenBalance };
  });

  if (totalAmount > totalBalance) {
    throw new Error('Total amount to sell exceeds the total available balance across wallets.');
  }

  let remainingAmount = totalAmount;
  const distributedAmounts: DistributedAmount[] = [];
  walletTokenAmounts.sort((a, b) => {
    if (a.tokenBalance > b.tokenBalance) return -1;
    if (a.tokenBalance < b.tokenBalance) return 1;
    return 0;
  });

  for (let i = 0; i < walletTokenAmounts.length; i++) {
    const { wallet, tokenBalance } = walletTokenAmounts[i];
    const allocatedAmount = tokenBalance < remainingAmount ? tokenBalance : remainingAmount;

    if (allocatedAmount > BigInt(0)) {
      distributedAmounts.push({
        wallet,
        allocatedAmount,
      });

      remainingAmount = remainingAmount - allocatedAmount;
    }

    if (remainingAmount <= BigInt(0)) {
      break;
    }
  }

  return distributedAmounts;
}

export type TCreateSellOrderParams = {
  sellAmount: NumberLike; // raw value
  tokenAddress: string;
  tokenDecimals: number;
  wallets: { address: string; tokenAmount: NumberLike }[];
  fee: NumberLike;
  slippage: string;
  chain: AbstractChain;
  routes: TRoute[];
};

export const createSellOrder = async ({
  sellAmount,
  tokenAddress,
  tokenDecimals,
  wallets,
  fee,
  slippage,
  chain,
  routes,
}: TCreateSellOrderParams): Promise<TSwapOrder[]> => {
  if (!tokenAddress) throw new Error('Token address is required');

  // get wallets with balance and token amount
  const walletBalances = await chain.getBalances(wallets.map((wallet) => wallet.address));
  const walletDataToken = wallets.map((wallet, index) => {
    return {
      ...wallet,
      tokenAmount: isValidBigInt(wallet.tokenAmount) ? BigInt(wallet.tokenAmount) : BigInt(0),
      balance: isValidBigInt(walletBalances[index]) ? BigInt(walletBalances[index]) : BigInt(0),
    };
  });

  const distributedAmounts = distributeAmountAmongWalletsForSell(
    walletDataToken,
    BigInt(sellAmount),
    BigInt(fee),
  );

  if (distributedAmounts.length === 0) {
    const minRequired = divideBigIntToFloat(
      BigInt(fee),
      BigInt(chain.nativeToken.base),
      chain.nativeToken.decimals,
    );
    throw new Error(
      `No wallets eligible for quick sell. Minimum ${minRequired} ${chain.nativeToken.symbol} per wallet is required to trade.`,
    );
  }

  const orders = await Promise.all(
    distributedAmounts.map(async (wallet) => {
      const slippageNumber = Number(slippage);
      const order: TSwapOrder = {
        wallet: wallet.wallet,
        token: tokenAddress,
        amount: wallet.allocatedAmount.toString(),
        amountOutMin: '0',
        slippage: slippage,
        isBuy: false,
      };

      if (slippageNumber >= 100 || !chain.shouldEstimateAmountOut) {
        return order;
      }

      // Convert allocated amount to decimal string for amountIn
      const amountIn = divideBigIntToFloat(
        wallet.allocatedAmount,
        BigInt(10 ** tokenDecimals),
        tokenDecimals,
      );

      const amountOut = await chain.estimateAmountOut({
        routes,
        amountIn: amountIn,
        amountInRaw: wallet.allocatedAmount.toString(),
      });

      const amountOutMin = timeBigInt(BigInt(amountOut), 1 - slippageNumber / 100);

      order.amountOutMin = amountOutMin < BigInt(0) ? '0' : amountOutMin.toString();

      return order;
    }),
  );

  return orders;
};
