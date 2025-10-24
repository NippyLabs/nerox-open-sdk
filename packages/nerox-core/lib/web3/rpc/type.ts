export type GetTokenAccountsByOwnerResponse = {
  value: Array<{
    account: {
      data: {
        parsed: {
          info: {
            mint: string;
            owner: string;
            decimals: number;
            tokenAmount: {
              decimals: number;
              amount: string;
              uiAmount: number;
              uiAmountString: string;
            };
          };
          type: string;
        };
        program: string;
        space: number;
      };
      executable: boolean;
      lamports: number;
      owner: string;
      rentEpoch: number;
      space: number;
    };
    pubkey: string;
  }>;
};
