import { ethers, getAddress } from 'ethers';
import { ChainId, EVM_CHAINS_ID } from '../constants';
import { BASE_ROUTES } from '../constants/routes';
import { Multicall3__factory, QuoterV2__factory } from '../contracts/factories';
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

export class BASE extends AbstractChain {
  // Contract addresses
  static readonly WETH_ADDRESS = '0x4200000000000000000000000000000000000006';
  static readonly USDC_ADDRESS = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
  static readonly UNISWAP_V3_FACTORY = '0x33128a8fc17869897dce68ed026d694621f6fdfd';
  static readonly UNISWAP_V3_QUOTER_V2 = '0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a';
  static readonly MULTICALL3_CONTRACT_ADDRESS = '0x8297279820F625eFf806319F2ea7B8c4a0F43d2E';
  static readonly UNISWAP_V2_ROUTER = '0x4752ba5dbc23f44d87826276bf6fd6b1c372ad24';
  static readonly UNISWAP_V2_ROUTER_ABI = [
    'function getAmountsOut(uint256 amountIn, address[] calldata path) external view returns (uint256[] memory amounts)',
  ];

  static readonly ETH: INativeToken = {
    chainId: ChainId.BASE,
    address: BASE.WETH_ADDRESS,
    name: 'Ethereum',
    symbol: 'ETH',
    base: 1e18,
    decimals: 18,
  };

  // Contract ABIs
  static readonly POOL_ABI = ['function fee() external view returns (uint24)'];
  static readonly FACTORY_ABI = [
    'function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool)',
  ];

  // Calculation constants
  static readonly DEFAULT_SQRT_PRICE_LIMIT = 0;

  private readonly rpc: RPC;
  private readonly provider: ethers.JsonRpcProvider;
  private readonly programConfig: TProgramConfig;
  evmChainId = EVM_CHAINS_ID[ChainId.BASE];

  constructor({ rpcConfig, gasFeeConfig, programConfig }: ChainConfig) {
    super(ChainId.BASE, 'Base', BASE.ETH, gasFeeConfig);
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
        throw new Error('Routes are required for Base chain');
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
          case BASE_ROUTES.UNISWAP_V2:
            amountOut = await this.calculateUniswapV2Amount(tokenA, tokenB, currentAmountIn);
            break;

          case BASE_ROUTES.UNISWAP_V3:
            if (!route.poolAddress) {
              throw new Error('Pool address is required for Uniswap V3');
            }
            amountOut = await this.calculateUniswapV3Amount(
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
   * Normalizes token addresses by converting zero address to WETH
   */
  private normalizeTokens(tokenIn: string, tokenOut: string): { tokenA: string; tokenB: string } {
    return {
      tokenA:
        tokenIn.toLowerCase() === ethers.ZeroAddress.toLowerCase() ? BASE.WETH_ADDRESS : tokenIn,
      tokenB:
        tokenOut.toLowerCase() === ethers.ZeroAddress.toLowerCase() ? BASE.WETH_ADDRESS : tokenOut,
    };
  }

  /**
   * Calculates amount out for Uniswap V3 pool trades
   */
  async calculateUniswapV3Amount(
    tokenA: string,
    tokenB: string,
    amountInWei: bigint,
    poolAddress: string,
  ): Promise<string> {
    if (!poolAddress || poolAddress === ethers.ZeroAddress) {
      throw new Error('Invalid pool address');
    }

    const poolContract = new ethers.Contract(poolAddress, BASE.POOL_ABI, this.provider);
    const fee = await poolContract.fee();

    if (!fee) {
      throw new Error('Failed to fetch pool fee');
    }

    const quoterV2Contract = QuoterV2__factory.connect(BASE.UNISWAP_V3_QUOTER_V2, this.provider);

    const res = await quoterV2Contract.quoteExactInputSingle.staticCall({
      tokenIn: tokenA,
      tokenOut: tokenB,
      fee,
      amountIn: amountInWei.toString(),
      sqrtPriceLimitX96: BASE.DEFAULT_SQRT_PRICE_LIMIT,
    });

    return res.amountOut.toString();
  }
  /**
   * Calculates amount out for PancakeSwap V2 pool trades
   * Uses the V2 router to get amounts out directly
   */
  async calculateUniswapV2Amount(
    tokenA: string,
    tokenB: string,
    amountInWei: bigint,
  ): Promise<string> {
    try {
      const routerContract = new ethers.Contract(
        BASE.UNISWAP_V2_ROUTER,
        BASE.UNISWAP_V2_ROUTER_ABI,
        this.provider,
      );

      // Create path array for the swap
      const path = [tokenA, tokenB];

      // Get amounts out from router
      const amounts = await routerContract.getAmountsOut.staticCall(amountInWei.toString(), path);

      // Return the amount out (last element in amounts array)
      return amounts[1].toString();
    } catch (error) {
      console.error('Error calculating Uniswap V2 amount:', error);
      throw new Error('Failed to calculate Uniswap V2 amount out');
    }
  }

  /**
   * Gets metadata for a token
   * @param tokenAddress Address of the token
   * @returns Promise<TokenMetadata | null> Token metadata or null if not found
   */
  async getTokenMetadata(tokenAddress: string) {
    const multicallContract = Multicall3__factory.connect(
      BASE.MULTICALL3_CONTRACT_ADDRESS,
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

      const iconUrl = `https://dd.dexscreener.com/ds-data/tokens/base/${tokenAddress.toLowerCase()}.png`;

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
