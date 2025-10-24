import { assert, assertType, describe, it } from 'vitest';
import { Sui } from '../../web3/chains/sui';
import { TokenAccount } from '../../web3/types';

const sui = new Sui({
  rpcConfig: { url: 'https://fullnode.mainnet.sui.io' },
  gasFeeConfig: { buy: 1e9, sell: 1e9 },
});

describe('Sui chain test', () => {
  it('Should getAccountOwnedTokens', async () => {
    const result = await sui.getAccountOwnedTokens([
      '0x32501ea568747704e7cb246f9679ab25eab138b3a5e54335f107ac64a9adaf86',
      '0xe525b63acd1147cd6bcf0749e37a22668b816c6306bd936e38be0428e18a2',
    ]);

    console.log(result);

    assertType<Array<Array<TokenAccount>>>(result);
    assert.equal(result.length, 2);

    console.log('Account 1 tokens:', result[0]);
    console.log('Account 2 tokens:', result[1]);

    // Verify the structure of returned data
    result.forEach((accountTokens, index) => {
      assertType<Array<TokenAccount>>(accountTokens);

      accountTokens.forEach((token) => {
        assertType<TokenAccount>(token);
        assert(typeof token.address === 'string', 'Token address should be a string');
        assert(typeof token.balance === 'string', 'Token balance should be a string');
        assert(typeof token.decimals === 'number', 'Token decimals should be a number');
        assert(token.address.length > 0, 'Token address should not be empty');
      });
    });
  });

  it('Should handle empty addresses array', async () => {
    const result = await sui.getAccountOwnedTokens([]);
    assertType<Array<Array<TokenAccount>>>(result);
    assert.equal(result.length, 0);
  });

  it('Should handle single address', async () => {
    const result = await sui.getAccountOwnedTokens([
      '0x32501ea568747704e7cb246f9679ab25eab138b3a5e54335f107ac64a9adaf86',
    ]);

    assertType<Array<Array<TokenAccount>>>(result);
    assert.equal(result.length, 1);
    assertType<Array<TokenAccount>>(result[0]);

    console.log('Single account tokens:', result[0]);
  });

  it('Should get token metadata for SUI native token', async () => {
    const metadata = await sui.getTokenMetadata('0x2::sui::SUI');
    assert(metadata !== null, 'SUI token metadata should not be null');
    if (metadata) {
      assert(metadata.name === 'Sui', 'SUI token name should be "Sui"');
      assert(metadata.symbol === 'SUI', 'SUI token symbol should be "SUI"');
      assert(metadata.decimals === 9, 'SUI token decimals should be 9');
      console.log('SUI token metadata:', metadata);
    }
  });
});
