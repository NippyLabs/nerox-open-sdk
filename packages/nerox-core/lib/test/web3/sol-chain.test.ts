import { assertType, describe, expect, it } from 'vitest';
import { Solana } from '../../web3/chains/solana';
import { ChainId } from '../../web3/constants';

const solana = new Solana({
  rpcConfig: {
    url: 'https://mainnet.helius-rpc.com',
    params: { 'api-key': '767f42d9-06c2-46f8-8031-9869035d6ce4' },
  },
  gasFeeConfig: {
    buy: 15_000_000,
    sell: 10_000_000,
  },
});

describe('SolChain', () => {
  it('should have the correct chain ID', () => {
    expect(solana.chainId).toBe(ChainId.SOL);
  });

  it('should get token balances', async () => {
    const tokenAccounts = await solana.getAccountOwnedTokens([
      '8fxe1qGoDVLtqe9PAFyV4kR6zryTDyGQYb9AZQVUCvpM',
    ]);
    // console.log('tokenAccounts :', tokenAccounts);
    assertType<any>(tokenAccounts);
  });

  it('should have the correct chain name', async () => {
    const routes = [
      {
        route: 'pumpfun' as any,
        poolAddress: 'FTuYJWdrMSFh5MWVR8ZRoSmwoSST5eC89YwtAKuPu7Hr',
        poolFee: 0,
        tokenIn: '5J94LnxyUgjBee7W79KPTvtLNkbv7kvj1M6nVxiopump',
        tokenOut: 'So11111111111111111111111111111111111111112',
      },
    ];
    const result = await solana.estimateAmountOut({
      amountIn: '2',
      amountInRaw: '2000000000',
      routes: routes,
    });
    assertType<string>(result);
  });

  // it('Should estimate amount out', async () => {
  //   const routes = [
  //     {
  //       route: 'meteora',
  //       poolAddress: 'HTePbU6UtkTyABU9KsWAVz8YeGwZYFaGfUHvDfbzt2Gs',
  //       poolFee: 0,
  //       tokenOut: 'EXqG9gU7U9EcBJ5UaafFCN3forrguysktygK54ZWvBLV',
  //       tokenIn: 'So11111111111111111111111111111111111111112',
  //     },
  //   ] as any;
  //   const amountOut = await solana.estimateAmountOut({
  //     amountIn: '0.01',
  //     amountInRaw: '10000000',
  //     routes,
  //   });
  //   console.log('amountOut :', amountOut);
  //   assertType<string>(amountOut);
  // });

  // it('Should create buy order', async () => {
  //   const routes = [
  //     {
  //       route: 'meteora' as any,
  //       poolAddress: 'HTePbU6UtkTyABU9KsWAVz8YeGwZYFaGfUHvDfbzt2Gs',
  //       poolFee: 0,
  //       tokenOut: 'EXqG9gU7U9EcBJ5UaafFCN3forrguysktygK54ZWvBLV',
  //       tokenIn: 'So11111111111111111111111111111111111111112',
  //     },
  //   ];

  //   const buyOrder = await createBuyOrder({
  //     buyAmount: BigInt(10000000),
  //     chain: solana,
  //     routes,
  //     slippage: '5',
  //     tokenAddress: '5J94LnxyUgjBee7W79KPTvtLNkbv7kvj1M6nVxiopump',
  //     wallets: ['9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM'],
  //     fee: solana.gasFee.buy,
  //   });
  //   console.log('buyOrder :', buyOrder);

  //   assert.equal(buyOrder.length, 1);
  // });
});
