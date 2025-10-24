import { AbstractChain } from '../chains/abstract';
import { TRoute } from '../constants/routes';
import { DistributedAmount, TSwapOrder, WalletWithBalance } from '../types/swap';
import { divideBigIntToFloat, NumberLike, timeBigInt } from '../utils/bigint';

export const getMaxBuyAmount = (validWallets: WalletWithBalance[], fee: NumberLike) => {
  const feeBigInt = BigInt(fee);

  let maxPurchasableAmount = BigInt(0);

  for (const wallet of validWallets) {
    const effectiveBalance = wallet.balance - feeBigInt;
    if (effectiveBalance > BigInt(0)) {
      maxPurchasableAmount = maxPurchasableAmount + effectiveBalance;
    }
  }

  return maxPurchasableAmount;
};

export type TCreateBuyOrderParams = {
  buyAmount: bigint; // raw value
  tokenAddress: string;
  wallets: string[];
  fee: NumberLike;
  slippage: string;
  chain: AbstractChain;
  routes: TRoute[];
};

export const createBuyOrder = async ({
  buyAmount,
  tokenAddress,
  wallets,
  fee,
  slippage,
  chain,
  routes,
}: TCreateBuyOrderParams): Promise<TSwapOrder[]> => {
  if (!tokenAddress) throw new Error('Token address is required');

  const feeBigInt = BigInt(fee);

  const walletBalances = await chain.getBalances(wallets);
  const validWallets = wallets.map((wallet, index) => ({
    address: wallet,
    balance: walletBalances[index] ? BigInt(walletBalances[index]) : BigInt(0),
  }));

  const maxBuyAmount = getMaxBuyAmount(validWallets, fee);

  if (buyAmount > maxBuyAmount) {
    return Promise.reject('Total amount plus gas fee exceeds total balance of all wallets');
  }

  let remainingAmount = buyAmount;
  const distributedAmounts: DistributedAmount[] = [];
  const sortedWallets = [...validWallets].sort((a, b) => {
    if (a.balance > b.balance) return -1;
    if (a.balance < b.balance) return 1;
    return 0;
  });

  for (let i = 0; i < sortedWallets.length; i++) {
    const wallet = sortedWallets[i];
    const effectiveBalance = wallet.balance - feeBigInt;

    if (effectiveBalance <= BigInt(0)) continue;

    const allocatedAmount = effectiveBalance < remainingAmount ? effectiveBalance : remainingAmount;

    if (allocatedAmount > BigInt(0)) {
      distributedAmounts.push({
        wallet: wallet.address,
        allocatedAmount,
      });
      remainingAmount = remainingAmount - allocatedAmount;
    }

    if (remainingAmount <= BigInt(0)) {
      break;
    }
  }

  if (distributedAmounts.length === 0) {
    const minRequired = feeBigInt / BigInt(chain.nativeToken.base);
    return Promise.reject(
      `No wallets eligible for quick buy. Minimum ${minRequired} ${chain.nativeToken.symbol} per wallet is required to trade.`,
    );
  }

  return await Promise.all(
    distributedAmounts.map(async (wallet) => {
      const slippageNumber = Number(slippage);

      const order: TSwapOrder = {
        wallet: wallet.wallet,
        token: tokenAddress,
        amount: wallet.allocatedAmount.toString(),
        amountOutMin: '0',
        slippage: slippage,
        isBuy: true,
      };

      if (slippageNumber >= 100 || !chain.shouldEstimateAmountOut) {
        return order;
      }

      // amount in UI
      const amountIn = divideBigIntToFloat(
        wallet.allocatedAmount,
        BigInt(chain.nativeToken.base),
        chain.nativeToken.decimals,
      );

      const amountOut = await chain.estimateAmountOut({
        amountIn: amountIn,
        amountInRaw: wallet.allocatedAmount.toString(),
        routes: routes,
      });

      const amountOutMin = timeBigInt(BigInt(amountOut), 1 - slippageNumber / 100);

      order.amountOutMin = amountOutMin < BigInt(0) ? '0' : amountOutMin.toString();

      return order;
    }),
  );
};
