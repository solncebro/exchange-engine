import type { ExchangeClient, ExchangeArgs, SubAccountClient } from '../types/exchange';
import type { WebSocketConnectionInfo } from '../types/common';
import { ExchangeNameEnum, MarketTypeEnum } from '../types/common';
import { BinanceFutures } from './BinanceFutures';
import { BinanceSpot } from './BinanceSpot';
import { BybitLinear } from './BybitLinear';
import { BybitSpot } from './BybitSpot';
import { OkxSwap } from './OkxSwap';
import { OkxSpot } from './OkxSpot';
import { BinanceSubAccount } from './BinanceSubAccount';
import { BybitSubAccount } from './BybitSubAccount';
import { UnsupportedSubAccount } from './UnsupportedSubAccount';

class Exchange {
  readonly name: ExchangeNameEnum;
  /** The single market this instance serves; `undefined` — both markets (deprecated combined form). */
  readonly marketType: MarketTypeEnum | undefined;
  private readonly futuresClient: ExchangeClient | undefined;
  private readonly spotClient: ExchangeClient | undefined;
  /**
   * Подсчёты главного счёта — уровень СЧЁТА, а не рынка: ключ один на спот и фьючерсы, а перевод
   * не принадлежит ни одному рынку. В демо-режиме и на OKX — отказ с объяснением: демо-службы
   * Binance и Bybit этих входов не обслуживают, OKX не реализован.
   */
  readonly subAccount: SubAccountClient;

  constructor(name: ExchangeNameEnum, args: ExchangeArgs) {
    this.name = name;
    this.marketType = args.config.marketType;

    const isFuturesCreated = this.hasMarket(MarketTypeEnum.Futures);
    const isSpotCreated = this.hasMarket(MarketTypeEnum.Spot);

    if (name === ExchangeNameEnum.Binance) {
      this.futuresClient = isFuturesCreated ? new BinanceFutures(args) : undefined;
      this.spotClient = isSpotCreated ? new BinanceSpot(args) : undefined;
      this.subAccount = Exchange.createSubAccountClient(args, () => new BinanceSubAccount(args), 'binance');
    } else if (name === ExchangeNameEnum.Bybit) {
      this.futuresClient = isFuturesCreated ? new BybitLinear(args) : undefined;
      this.spotClient = isSpotCreated ? new BybitSpot(args) : undefined;
      this.subAccount = Exchange.createSubAccountClient(args, () => new BybitSubAccount(args), 'bybit');
    } else if (name === ExchangeNameEnum.Okx) {
      this.futuresClient = isFuturesCreated ? new OkxSwap(args) : undefined;
      this.spotClient = isSpotCreated ? new OkxSpot(args) : undefined;
      this.subAccount = new UnsupportedSubAccount({ exchange: 'okx', reason: 'not implemented for OKX' });
    } else {
      const exhaustiveCheck: never = name;

      throw new Error(`Unknown exchange: ${exhaustiveCheck}`);
    }
  }

  get futures(): ExchangeClient {
    return Exchange.requireMarket(this.futuresClient, MarketTypeEnum.Futures);
  }

  get spot(): ExchangeClient {
    return Exchange.requireMarket(this.spotClient, MarketTypeEnum.Spot);
  }

  hasMarket(marketType: MarketTypeEnum): boolean {
    return this.marketType === undefined || this.marketType === marketType;
  }

  private static requireMarket(client: ExchangeClient | undefined, marketType: MarketTypeEnum): ExchangeClient {
    if (client === undefined) {
      const servedMarket = marketType === MarketTypeEnum.Spot ? MarketTypeEnum.Futures : MarketTypeEnum.Spot;

      throw new Error(
        `The ${marketType} market is not available: this Exchange instance is created for the ${servedMarket} market only (config.marketType)`,
      );
    }

    return client;
  }

  private static createSubAccountClient(
    args: ExchangeArgs,
    createLiveClient: () => SubAccountClient,
    exchange: string,
  ): SubAccountClient {
    if (args.config.isDemoMode === true) {
      return new UnsupportedSubAccount({ exchange, reason: 'the demo trading service does not serve sub-account endpoints' });
    }

    return createLiveClient();
  }

  getWebSocketConnectionInfoList(): WebSocketConnectionInfo[] {
    return this.getCreatedClientList().flatMap((client) => client.getWebSocketConnectionInfoList());
  }

  async close(): Promise<void> {
    await Promise.allSettled(this.getCreatedClientList().map((client) => client.close()));
  }

  private getCreatedClientList(): ExchangeClient[] {
    return [this.futuresClient, this.spotClient].filter((client): client is ExchangeClient => client !== undefined);
  }
}

export { Exchange };
