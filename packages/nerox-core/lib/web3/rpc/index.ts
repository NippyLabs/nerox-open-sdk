/* eslint-disable @typescript-eslint/no-explicit-any */
import axios, { CreateAxiosDefaults } from 'axios';
import { TIME_OUT_API } from '../constants';

export type RpcResponse<T> = {
  jsonrpc: string;
  result: T;
  id: number;
};

export type RPCParams<P extends any[] = string[]> = {
  method: string;
  params: P;
};

export interface RPCConfig extends Omit<CreateAxiosDefaults, 'baseURL'> {
  url: string;
}

class RPC {
  private instance;

  constructor(public config: RPCConfig, public version = '2.0') {
    const CancelToken = axios.CancelToken.source();

    const { url, ...otherConfig } = config;

    this.instance = axios.create({
      cancelToken: CancelToken.token,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: TIME_OUT_API,
      baseURL: url,
      ...otherConfig,
    });

    this.instance.interceptors.request.use((config) => {
      return config;
    });

    this.instance.interceptors.response.use(
      (response) => {
        return response?.data;
      },
      (error) => {
        return Promise.reject(error);
      },
    );
  }

  async rpcCall<
    P extends any[] = string[],
    Params extends RPCParams<P>[] = RPCParams<P>[],
    R = any,
  >(params: Params) {
    const payload =
      params.length === 1
        ? { jsonrpc: this.version, id: 1, ...params[0] }
        : params.map((param, index) => ({
            jsonrpc: this.version,
            id: index + 1,
            ...param,
          }));
    return this.instance.post<any, RpcResponse<R> | RpcResponse<R>[]>('/', payload);
  }

  async rpcBatchCall<
    P extends any[] = string[],
    Params extends RPCParams<P>[] = RPCParams<P>[],
    R = any,
  >(params: Params) {
    return this.instance.post<any, RpcResponse<R>[]>(
      '/',
      params.map((param, index) => ({
        jsonrpc: this.version,
        id: index + 1,
        ...param,
      })),
    );
  }
}

export default RPC;
