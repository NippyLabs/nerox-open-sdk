import {
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from '@solana/web3.js';
import { Schema, serialize } from 'borsh';
import { Buffer } from 'buffer';
import { ChainId } from '../constants';
import RPC, { RpcResponse } from '../rpc';
import { ChainConfig, EstimateAmountOutParams, INativeToken, TProgramConfig } from '../types';
import { GetTokenAccountsByOwnerResponse, TEstimateAmountOutResponse } from '../types/solana';
import { timeDecimals } from '../utils';
import { AbstractChain } from './abstract';

const SOL: INativeToken = {
  chainId: ChainId.SOL,
  address: 'So11111111111111111111111111111111111111112',
  name: 'Solana',
  symbol: 'SOL',
  base: LAMPORTS_PER_SOL,
  decimals: 9,
};

class DepositArgs {
  amount: bigint;

  constructor(props: { amount: bigint }) {
    this.amount = props.amount;
  }
}

const DepositToSchema: Schema = new Map([
  [
    DepositArgs,
    {
      kind: 'struct',
      fields: [['amount', 'u64']],
    },
  ],
]);

export class Solana extends AbstractChain {
  static SOLANA_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';

  private readonly rpc: RPC;
  private readonly programConfig: TProgramConfig;
  constructor({ gasFeeConfig, rpcConfig, programConfig }: ChainConfig) {
    super(ChainId.SOL, 'Solana', SOL, gasFeeConfig);
    this.rpc = new RPC(rpcConfig);
    this.programConfig = programConfig;
  }

  getBalances(addresses: string[]) {
    return this.rpc
      .rpcBatchCall(addresses.map((address) => ({ method: 'getBalance', params: [address] })))
      .then(
        (
          res: Array<
            RpcResponse<{
              value: string;
              context: { slot: number };
            }>
          >,
        ) => res.map((r) => r.result.value ?? 0),
      );
  }

  async getAccountOwnedTokens(addresses: string[]) {
    const res = (await this.rpc.rpcBatchCall<any[]>(
      addresses.map((address) => ({
        method: 'getTokenAccountsByOwner',
        params: [address, { programId: Solana.SOLANA_PROGRAM_ID }, { encoding: 'jsonParsed' }],
      })),
    )) as RpcResponse<GetTokenAccountsByOwnerResponse>[];

    return res.map((r) =>
      r.result.value.map((account) => ({
        address: account.account.data.parsed.info.mint,
        decimals: account.account.data.parsed.info.tokenAmount.decimals,
        balance: account.account.data.parsed.info.tokenAmount.amount,
      })),
    );
  }

  async estimateAmountOut({ amountInRaw, routes }: EstimateAmountOutParams) {
    const { tokenIn, tokenOut } = routes[0];
    const res = (await fetch(
      `https://ultra-api.jup.ag/order?inputMint=${tokenIn}&outputMint=${tokenOut}&amount=${amountInRaw}&slippageBps=0&swapMode=ExactIn&broadcastFeeType=maxCap&useWsol=false&asLegacyTransaction=false&excludeDexes=&excludeRouters=`,
    ).then((res) => res.json())) as TEstimateAmountOutResponse;

    // if (!res.success) {
    //   throw new Error("Failed to estimate amount out");
    // }
    return res.outAmount;
  }

  async getTokenMetadata(tokenAddress: string) {
    try {
      const response = await fetch(`https://api-v3.raydium.io/mint/ids?mints=${tokenAddress}`);
      const data = await response.json();

      if (data?.data?.length > 0) {
        const tokenInfo = data.data[0];
        const iconUrl = `https://dd.dexscreener.com/ds-data/tokens/solana/${tokenAddress.toLowerCase()}.png`;
        if (tokenInfo) {
          return {
            tokenAddress,
            name: tokenInfo?.name ?? 'Unknown',
            symbol: tokenInfo?.symbol ?? 'Unknown',
            decimals: tokenInfo?.decimals ?? 18,
            iconUrl: iconUrl,
            chainId: this.chainId,
          };
        }
      }

      return null;
    } catch (error) {
      console.error('Failed to fetch token info:', error);
      return null;
    }
  }

  async deposit(receiver: string, amount: string, senderAddress: string): Promise<any> {
    try {
      const sender = new PublicKey(senderAddress);
      if (!this.programConfig.packageId) {
        throw new Error('packageId is required for deposit');
      }
      if (!this.programConfig.depositDiscriminator) {
        throw new Error('depositDiscriminator is required for deposit');
      }
      const programId = new PublicKey(this.programConfig.packageId);
      const depositDiscriminator = Buffer.from(this.programConfig.depositDiscriminator);
      const [historyPda] = PublicKey.findProgramAddressSync(
        [Buffer.from('history'), sender.toBuffer()],
        programId,
      );

      const lamports = timeDecimals(amount, SOL.decimals);
      const depositArgs = new DepositArgs({ amount: BigInt(lamports.toString()) });
      const encodedArgs = serialize(DepositToSchema, depositArgs);

      const data = Buffer.concat([depositDiscriminator, Buffer.from(encodedArgs)]);

      const ix = new TransactionInstruction({
        programId: programId,
        keys: [
          { pubkey: sender, isSigner: true, isWritable: true },
          { pubkey: new PublicKey(receiver), isSigner: false, isWritable: true },
          { pubkey: historyPda, isSigner: false, isWritable: true },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        data,
      });

      const tx = new Transaction().add(ix);
      return tx;
    } catch (err) {
      console.error('Deposit failed:', err);
      throw err;
    }
  }
}
