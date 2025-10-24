import { assert, assertType, describe, it } from 'vitest';
import { BASE } from '../../web3/chains/base';
import { TokenAccount } from '../../web3/types';

const base = new BASE({
  rpcConfig: { url: 'https://mainnet.base.org' },
  gasFeeConfig: { buy: 1e15, sell: 1e15 },
  programConfig: { packageId: '0x0000000000000000000000000000000000000000' },
});

describe('BASE chain test', () => {
  it('Should fetch balances', async () => {
    const result = await base.getBalances([
      '0x8DB61D1D2E5ecbf70E592FC6c4EedEB72457Ac8e',
      '0xc0F0d03b7Ed50856AE34ff8aB270529d28Bbf2B7',
    ]);
    assertType<Array<string>>(result);
    assert.equal(result.length, 2);
  });

  it('Should getAccountOwnedTokens', async () => {
    const result = await base.getAccountOwnedTokens(['0x5e26372F1fD9B6876142E3Ad0052EB53c0aCF100']);
    console.log('result :', result);
    assertType<Array<Array<TokenAccount>>>(result);
  });
});
