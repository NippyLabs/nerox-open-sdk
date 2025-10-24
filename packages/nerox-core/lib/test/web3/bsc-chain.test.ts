import { assert, assertType, describe, it } from 'vitest';
import { BSC } from '../../web3/chains/bsc';
import { TokenAccount } from '../../web3/types';
import { BNB_ROUTES } from '../../web3/constants/routes';
import { createSellOrder } from '../../web3/swap';
import { timeDecimals } from '../../web3/utils';

const bsc = new BSC({
  rpcConfig: { url: 'https://bsc-dataseed.binance.org/' },
  gasFeeConfig: { buy: 1e15, sell: 1e15 },
});

describe('BSC chain test', () => {
  it('Should fetch balances', async () => {
    const result = await bsc.getBalances([
      '0x8DB61D1D2E5ecbf70E592FC6c4EedEB72457Ac8e',
      '0xc0F0d03b7Ed50856AE34ff8aB270529d28Bbf2B7',
    ]);
    assertType<Array<string>>(result);
    assert.equal(result.length, 2);
  });
  it('Should getAccountOwnedTokens', async () => {
    const result = await bsc.getAccountOwnedTokens([
      '0x8DB61D1D2E5ecbf70E592FC6c4EedEB72457Ac8e',
      '0xc0F0d03b7Ed50856AE34ff8aB270529d28Bbf2B7',
    ]);
    assertType<Array<Array<TokenAccount>>>(result);
  });
  it('Should estimate amount out', async () => {
    const result = await bsc.estimateAmountOut({
      amountIn: '1',
      amountInRaw: '100000000000000000000',
      routes: [
        {
          route: BNB_ROUTES.PANCAKE_SWAP_V3,
          poolAddress: '0x8F45b99BF65CDBF9bC0C0b4846D6a324d2DE5314',
          poolFee: 100,
          tokenIn: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c',
          tokenOut: '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56',
        },
        {
          route: BNB_ROUTES.PANCAKE_SWAP_V3,
          poolAddress: '0x22536030B9cE783B6Ddfb9a39ac7F439f568E5e6',
          poolFee: 100,
          tokenIn: '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56',
          tokenOut: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
        },
        {
          route: BNB_ROUTES.PANCAKE_SWAP_V3,
          poolAddress: '0x92b7807bF19b7DDdf89b706143896d05228f3121',
          poolFee: 100,
          tokenIn: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
          tokenOut: '0x55d398326f99059fF775485246999027B3197955',
        },
        {
          route: BNB_ROUTES.PANCAKE_SWAP_V2,
          poolAddress: '0x5794815f4a8144BbCf99104b78F27Ca4031Dc559',
          poolFee: 0,
          tokenIn: '0x55d398326f99059fF775485246999027B3197955',
          tokenOut: '0x072eF16A59bDc14E25f33Ff4509870660548C107',
        },
      ],
    });
    // double check the result with pancakeswap
    // https://pancakeswap.finance/swap?outputCurrency=0x1AE369A6AB222aFF166325B7b87Eb9aF06C86E57&chainId=56&inputCurrency=0x6952c5408b9822295ba4a7e694d0C5FfDB8fE320
    console.log('result: ', result);
    assertType<string>(result);
  });
  it('Should estimate amount out', async () => {
    const result = await bsc.calculateBondingCurveAmount(
      '0x4411a286b4f922f65fe2831b42dfe13e91634444',
      '0x8d0D000Ee44948FC98c9B98A4FA4921476f08B0d',
      BigInt('1000000000000000000000'),
    );
    console.log('result: ', result);
  });

  // it('should create sell order', async () => {
  //   const routes = [
  //     {
  //       route: 'fourmeme',
  //       poolAddress: '',
  //       poolFee: 0,
  //       tokenIn: '0x709b49f299CdE4D4951D3Cc9732d073553044444',
  //       tokenOut: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c',
  //     },
  //   ];
  //   const result = await createSellOrder({
  //     routes: routes as any,
  //     chain: bsc,
  //     fee: bsc.gasFee.sell,
  //     sellAmount: timeDecimals('12926.979465592', 18),
  //     slippage: '5',
  //     tokenAddress: '0x709b49f299CdE4D4951D3Cc9732d073553044444',
  //     tokenDecimals: 18,
  //     wallets: ['0x8f817e9BC2F7ba8535F7460579c56B1efdE73D87'],
  //   });

  //   console.log('result :', result);
  // });
});
