import axios from 'axios';

type MetamaskTokenType = {
  object: string;
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  balance: string;
  chainId: number;
};

export async function getMetamaskTokenBalance(address: string, network: number) {
  const res = await axios.get<{ count: number; balances: Array<MetamaskTokenType> }>(
    `https://accounts.api.cx.metamask.io/v2/accounts/${address}/balances?networks=${network}&includeUnverifiedAssets=true&includeStakedAssets=true&filterSupportedTokens=false`,
  );
  return res.data;
}
