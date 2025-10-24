import { ethers, getAddress } from 'ethers';
import { ChainId, EVM_CHAINS_ID } from '../constants';
import { BNB_ROUTES } from '../constants/routes';
import {
  FourmemeAbi__factory,
  Multicall3__factory,
  QuoterV2__factory,
} from '../contracts/factories';
import RPC, { RpcResponse } from '../rpc';
import {
  ChainConfig,
  EstimateAmountOutParams,
  INativeToken,
  TokenAccount,
  TProgramConfig,
} from '../types';
import { getMetamaskTokenBalance, timeDecimals } from '../utils';
import { AbstractChain } from './abstract';

export class BSC extends AbstractChain {
  // Contract addresses
  static readonly WBNB_ADDRESS = '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c';
  static readonly USD1_ADDRESS = '0x8d0D000Ee44948FC98c9B98A4FA4921476f08B0d';
  static readonly PANCAKESWAP_FACTORY_CA = '0x0bfbcf9fa4f9c56b0f40a671ad40e0805a091865';
  static readonly PANCAKESWAP_V2_ROUTER = '0x10ED43C718714eb63d5aA57B78B54704E256024E';
  static readonly FOURMEME_TOKEN_MANAGER_V3 = '0x5c952063c7fc8610FFDB798152D69F0B9550762b';
  static readonly FOURMEME_TOKEN_HELPER = '0xF251F83e40a78868FcfA3FA4599Dad6494E46034';
  static readonly QUOTER_V2_ROUTER_CONTRACT_ADDRESS = '0xB048Bbc1Ee6b733FFfCFb9e9CeF7375518e25997';
  static readonly MULTICALL3_CONTRACT_ADDRESS = '0xcA11bde05977b3631167028862bE2a173976CA11';

  static readonly BNB: INativeToken = {
    chainId: ChainId.BSC,
    address: BSC.WBNB_ADDRESS,
    name: 'Binance Coin',
    symbol: 'BNB',
    base: 1e18,
    decimals: 18,
  };

  // Contract ABIs
  static readonly POOL_ABI = ['function fee() external view returns (uint24)'];
  static readonly FACTORY_ABI = [
    'function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool)',
  ];
  static readonly PANCAKESWAP_V2_ROUTER_ABI = [
    'function getAmountsOut(uint amountIn, address[] memory path) public view returns (uint[] memory amounts)',
  ];

  // Calculation constants
  static readonly FOURMEME_SLIPPAGE_MULTIPLIER = BigInt(99);
  static readonly FOURMEME_SLIPPAGE_DENOMINATOR = BigInt(100);
  static readonly DEFAULT_SQRT_PRICE_LIMIT = 0;

  private readonly rpc: RPC;
  private readonly provider: ethers.JsonRpcProvider;
  private readonly programConfig: TProgramConfig;
  evmChainId = EVM_CHAINS_ID[ChainId.BSC];

  constructor({ rpcConfig, gasFeeConfig, programConfig }: ChainConfig) {
    super(ChainId.BSC, 'BNB Chain', BSC.BNB, gasFeeConfig);
    this.rpc = new RPC(rpcConfig);
    this.provider = new ethers.JsonRpcProvider(rpcConfig.url);
    this.programConfig = programConfig;
  }

  /**
   * Gets balances for multiple addresses
   * @param addresses Array of addresses to check balances for
   * @returns Promise<string[]> Array of balance strings
   */
  async getBalances(addresses: string[]): Promise<string[]> {
    return this.rpc
      .rpcBatchCall(
        addresses.map((address) => ({ method: 'eth_getBalance', params: [address, 'latest'] })),
      )
      .then((res: Array<RpcResponse<string>>) =>
        res.map((r) => (r.result ? ethers.toBigInt(r.result).toString() : '0')),
      );
  }

  /**
   * Gets token accounts for multiple addresses
   * @param addresses Array of addresses to check token balances for
   * @returns Promise<Array<Array<TokenAccount>>> Array of token accounts
   */
  async getAccountOwnedTokens(addresses: string[]): Promise<Array<Array<TokenAccount>>> {
    try {
      const tokenPromises = addresses.map(async (address) => {
        const tokens = await getMetamaskTokenBalance(address, this.evmChainId);

        return tokens.balances.map((token) => ({
          address: getAddress(token.address),
          decimals: token.decimals,
          balance: timeDecimals(token.balance, token.decimals).toString(),
        }));
      });
      return Promise.all(tokenPromises);
    } catch (error) {
      console.error('Error fetching wallets:', error);
      throw error;
    }
  }

  async estimateAmountOut(params: EstimateAmountOutParams): Promise<string> {
    try {
      const { amountInRaw, routes } = params;

      if (!routes || routes.length === 0) {
        throw new Error('Routes are required for BNB chain');
      }

      // Initialize with the first token pair and amount
      let currentTokenIn = routes[0].tokenIn;
      let currentTokenOut = routes[0].tokenOut;
      let currentAmountIn = BigInt(amountInRaw);

      // Process each route in sequence
      for (let i = 0; i < routes.length; i++) {
        const route = routes[i];
        const { tokenA, tokenB } = this.normalizeTokens(currentTokenIn, currentTokenOut);

        // Calculate amount out based on route type
        let amountOut: string;
        switch (route.route) {
          case BNB_ROUTES.FOURMEME_BONDING_CURVE:
            amountOut = await this.calculateBondingCurveAmount(tokenA, tokenB, currentAmountIn);
            break;

          case BNB_ROUTES.PANCAKE_SWAP_V2:
            amountOut = await this.calculatePancakeV2Amount(tokenA, tokenB, currentAmountIn);
            break;

          case BNB_ROUTES.PANCAKE_SWAP_V3:
            if (!route.poolAddress) {
              throw new Error('Pool address is required for PancakeSwap V3');
            }
            amountOut = await this.calculatePancakeV3Amount(
              tokenA,
              tokenB,
              currentAmountIn,
              route.poolAddress,
            );
            break;

          default:
            throw new Error(`Unsupported route type: ${route.route}`);
        }

        // If this is not the last route, update for next iteration
        if (i < routes.length - 1) {
          currentTokenIn = currentTokenOut;
          currentTokenOut = routes[i + 1].tokenOut;
          currentAmountIn = BigInt(amountOut);
        } else {
          // Return final amount out
          return amountOut;
        }
      }

      throw new Error('Failed to process routes');
    } catch (error) {
      console.error('Error estimating amount out:', error);
      throw error;
    }
  }

  /**
   * Normalizes token addresses by converting zero address to WBNB
   */
  private normalizeTokens(tokenIn: string, tokenOut: string): { tokenA: string; tokenB: string } {
    return {
      tokenA:
        tokenIn.toLowerCase() === ethers.ZeroAddress.toLowerCase() ? BSC.WBNB_ADDRESS : tokenIn,
      tokenB:
        tokenOut.toLowerCase() === ethers.ZeroAddress.toLowerCase() ? BSC.WBNB_ADDRESS : tokenOut,
    };
  }

  /**
   * Calculates amount out for bonding curve trades
   * Handles both buy and sell operations with slippage calculation
   */
  async calculateBondingCurveAmount(
    tokenA: string,
    tokenB: string,
    amountInWei: bigint,
  ): Promise<string> {
    const fourMemeContract = new ethers.Contract(
      BSC.FOURMEME_TOKEN_HELPER,
      FourmemeAbi__factory.abi_token_helper,
      this.provider,
    );

    let tokenInfo: any;

    if (
      tokenA.toLowerCase() === BSC.WBNB_ADDRESS.toLowerCase() ||
      tokenA.toLowerCase() === BSC.USD1_ADDRESS.toLowerCase()
    ) {
      tokenInfo = await fourMemeContract.tryBuy(tokenB, '0', amountInWei);
    } else {
      tokenInfo = await fourMemeContract.trySell(tokenA, amountInWei);
    }

    return tokenInfo[2].toString();
  }

  /**
   * Calculates amount out for pool trades
   */
  async calculatePancakeV3Amount(
    tokenA: string,
    tokenB: string,
    amountInWei: bigint,
    poolAddress: string,
  ): Promise<string> {
    if (!poolAddress || poolAddress === ethers.ZeroAddress) {
      throw new Error('Invalid pool address');
    }

    const poolContract = new ethers.Contract(poolAddress, BSC.POOL_ABI, this.provider);
    const fee = await poolContract.fee();

    if (!fee) {
      throw new Error('Failed to fetch pool fee');
    }

    const quoterV2Contract = QuoterV2__factory.connect(
      BSC.QUOTER_V2_ROUTER_CONTRACT_ADDRESS,
      this.provider,
    );

    const res = await quoterV2Contract.quoteExactInputSingle.staticCall({
      tokenIn: tokenA,
      tokenOut: tokenB,
      fee,
      amountIn: amountInWei.toString(),
      sqrtPriceLimitX96: BSC.DEFAULT_SQRT_PRICE_LIMIT,
    });

    return res.amountOut.toString();
  }

  /**
   * Calculates amount out for PancakeSwap V2 pool trades
   * Uses the V2 router to get amounts out directly
   */
  async calculatePancakeV2Amount(
    tokenA: string,
    tokenB: string,
    amountInWei: bigint,
  ): Promise<string> {
    try {
      const routerContract = new ethers.Contract(
        BSC.PANCAKESWAP_V2_ROUTER,
        BSC.PANCAKESWAP_V2_ROUTER_ABI,
        this.provider,
      );

      // Create path array for the swap
      const path = [tokenA, tokenB];

      // Get amounts out from router
      const amounts = await routerContract.getAmountsOut.staticCall(amountInWei.toString(), path);

      // Return the amount out (last element in amounts array)
      return amounts[1].toString();
    } catch (error) {
      console.error('Error calculating PancakeSwap V2 amount:', error);
      throw new Error('Failed to calculate PancakeSwap V2 amount out');
    }
  }

  /**
   * Gets metadata for a token
   * @param tokenAddress Address of the token
   * @returns Promise<TokenMetadata | null> Token metadata or null if not found
   */
  async getTokenMetadata(tokenAddress: string) {
    const multicallContract = Multicall3__factory.connect(
      BSC.MULTICALL3_CONTRACT_ADDRESS,
      this.provider,
    );

    const nameSelector = ethers.keccak256(ethers.toUtf8Bytes('name()')).slice(0, 10);
    const symbolSelector = ethers.keccak256(ethers.toUtf8Bytes('symbol()')).slice(0, 10);
    const decimalsSelector = ethers.keccak256(ethers.toUtf8Bytes('decimals()')).slice(0, 10);

    const calls = [
      {
        target: tokenAddress,
        callData: nameSelector,
        allowFailure: false,
      },
      {
        target: tokenAddress,
        callData: symbolSelector,
        allowFailure: false,
      },
      {
        target: tokenAddress,
        callData: decimalsSelector,
        allowFailure: false,
      },
    ];

    try {
      type Aggregate3Response = { success: boolean; returnData: string };
      const response: Aggregate3Response[] = await multicallContract.aggregate3.staticCall(calls);

      const coder = new ethers.AbiCoder();

      const name = response[0]?.success ? coder.decode(['string'], response[0]?.returnData)[0] : '';
      const symbol = response[1]?.success
        ? coder.decode(['string'], response[1]?.returnData)[0]
        : '';
      const decimals = response[2]?.success ? Number(ethers.toBigInt(response[2]?.returnData)) : 18;

      const iconUrl = `https://dd.dexscreener.com/ds-data/tokens/bsc/${tokenAddress.toLowerCase()}.png`;

      if (name) {
        return {
          tokenAddress,
          name,
          symbol,
          decimals,
          iconUrl,
          chainId: this.chainId,
        };
      }
      return null;
    } catch (error) {
      return null;
    }
  }

  async deposit(
    receiver: string,
    amount: string,
    senderAddress: string,
  ): Promise<ethers.TransactionRequest> {
    const abi = ['function depositTo(address) payable'];

    const iface = new ethers.Interface(abi);
    const data = iface.encodeFunctionData('depositTo', [receiver]);

    const txRequest: ethers.TransactionRequest = {
      to: this.programConfig.packageId,
      from: senderAddress,
      data,
      value: ethers.parseEther(amount),
      gasLimit: BigInt(300_000),
    };

    return txRequest;
  }
}
