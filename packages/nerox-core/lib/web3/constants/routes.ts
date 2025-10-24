export type ROUTES = BNB_ROUTES | SUI_ROUTES | SOLANA_ROUTES | APTOS_ROUTES | BASE_ROUTES;

export enum BNB_ROUTES {
  FOURMEME_BONDING_CURVE = 'fourmeme',
  PANCAKE_SWAP_V2 = 'pancakeswap_v2',
  PANCAKE_SWAP_V3 = 'pancakeswap_v3',
}

// all routes have to has the same name as the dexId, if dex has version label, then add _versionLabel
export enum SUI_ROUTES {
  MOVE_PUMP = 'movepump',
  CETUS = 'cetus',
}

// all routes have to has the same name as the dexId, if dex has version label, then add _versionLabel
export enum SOLANA_ROUTES {
  PUMPFUN_BONDING_CURVE = 'pumpfun',
  RAYDIUM = 'raydium',
  PUMPSWAP = 'pumpswap',
  METEORA = 'meteora',
  JUPITER = 'jupiter',
}

// all routes have to has the same name as the dexId, if dex has version label, then add _versionLabel
export enum APTOS_ROUTES {
  PANORA = 'panora',
}

// all routes have to has the same name as the dexId, if dex has version label, then add _versionLabel
export enum BASE_ROUTES {
  UNISWAP_V3 = 'uniswap_v3',
  UNISWAP_V2 = 'uniswap_v2',
}

export type TRoute = {
  route: BNB_ROUTES | SUI_ROUTES | SOLANA_ROUTES | APTOS_ROUTES | BASE_ROUTES;
  poolAddress: string;
  poolFee: number;
  tokenIn: string;
  tokenOut: string;
};
