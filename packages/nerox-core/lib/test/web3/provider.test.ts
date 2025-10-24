import { assert, describe, it } from 'vitest';
import { ChainProvider } from '../../web3/chains';
import { ChainId } from '../../web3/constants';

const provider = new ChainProvider({
  sui: {
    rpcConfig: { url: 'https://fullnode.mainnet.sui.io' },
    gasFeeConfig: {
      buy: 15_000_000,
      sell: 10_000_000,
    },
    programConfig: {
      packageId: '0xebdb522af87127e7b8ad92880fd94358436d6f0cce496b83b3ea6276424f2bbb',
      depositDiscriminator: '0x72e434c44fb2cc7e24ca22dd654968fe0ddf38865980b90bde20b2343905dcf9',
    },
  },
  solana: {
    rpcConfig: {
      url: 'https://mainnet.helius-rpc.com',
      params: { 'api-key': '767f42d9-06c2-46f8-8031-9869035d6ce4' },
    },
    gasFeeConfig: {
      buy: 15_000_000,
      sell: 10_000_000,
    },
    programConfig: {
      packageId: 'CEduTxCYkvvtAcVpgUUEKaV5iKL42TeU3EjxRjp3eFbt',
      depositDiscriminator: [196, 82, 151, 183, 92, 214, 96, 73],
    },
  },
  aptos: {
    rpcConfig: {
      apiKey: 'a4^KV_EaTf4MW#ZdvgGKX#HUD^3IFEAOV_kzpIE^3BQGA8pDnrkT7JcIy#HNlLGi',
      url: 'https://api.mainnet.aptoslabs.com/v1',
    },
    gasFeeConfig: {
      buy: 1_500_000,
      sell: 1_000_000,
    },
    programConfig: {
      depositDiscriminator: '0x195812311d829852e5067be568f70320e85f1c53ec31db760934c796cac9e102',
    },
  },
  bsc: {
    rpcConfig: { url: 'https://bsc-dataseed.binance.org/' },
    gasFeeConfig: { buy: 1e15, sell: 1e15 },
    programConfig: {
      packageId: '0xbA28E176675Cd178F16f8e2C7de7cFE752D877d7',
    },
  },
  base: {
    rpcConfig: { url: 'https://base.llamarpc.com' },
    gasFeeConfig: { buy: 1e15, sell: 1e15 },
    programConfig: {
      packageId: '0xc58afb169e3ab2af4fc27dcdc742a385be436ada',
    },
  },
});

describe('provider', () => {
  it('Should change chain', () => {
    provider.switchChain(ChainId.APT);
    assert.equal(provider.getChainId(), ChainId.APT);
    provider.switchChain(ChainId.SOL);
    assert.equal(provider.getChainId(), ChainId.SOL);
    provider.switchChain(ChainId.BSC);
    assert.equal(provider.getChainId(), ChainId.BSC);
  });
});
