import axios from 'axios';

import { Exchange } from '../../src/exchanges/Exchange';
import { createMockLogger } from '../fixtures/mockLogger';
import { createMockAxiosInstance } from '../fixtures/mockAxios';
import { ExchangeNameEnum, MarketTypeEnum } from '../../src/types/common';

jest.mock('axios');
jest.mock('../../src/exchanges/BinanceFutures');
jest.mock('../../src/exchanges/BinanceSpot');
jest.mock('../../src/exchanges/BybitLinear');
jest.mock('../../src/exchanges/BybitSpot');

const mockedAxios = axios as jest.Mocked<typeof axios>;

const FUTURES_ONLY_MESSAGE =
  'The spot market is not available: this Exchange instance is created for the futures market only (config.marketType)';
const SPOT_ONLY_MESSAGE =
  'The futures market is not available: this Exchange instance is created for the spot market only (config.marketType)';

function createExchange(name: ExchangeNameEnum, marketType?: MarketTypeEnum): Exchange {
  return new Exchange(name, {
    config: { apiKey: 'testKey', secret: 'testSecret', passphrase: 'testPassphrase', marketType },
    logger: createMockLogger(),
  });
}

beforeEach(() => {
  mockedAxios.create.mockReturnValue(createMockAxiosInstance() as never);
});

describe.each([ExchangeNameEnum.Binance, ExchangeNameEnum.Bybit, ExchangeNameEnum.Okx])('Exchange marketType (%s)', (name) => {
  it('serves only futures when marketType is Futures', async () => {
    const exchange = createExchange(name, MarketTypeEnum.Futures);

    expect(exchange.marketType).toBe(MarketTypeEnum.Futures);
    expect(exchange.futures).toBeDefined();
    expect(() => exchange.spot).toThrow(FUTURES_ONLY_MESSAGE);
    expect(exchange.hasMarket(MarketTypeEnum.Futures)).toBe(true);
    expect(exchange.hasMarket(MarketTypeEnum.Spot)).toBe(false);
    expect(() => exchange.getWebSocketConnectionInfoList()).not.toThrow();
    await expect(exchange.close()).resolves.toBeUndefined();
  });

  it('serves only spot when marketType is Spot', async () => {
    const exchange = createExchange(name, MarketTypeEnum.Spot);

    expect(exchange.marketType).toBe(MarketTypeEnum.Spot);
    expect(exchange.spot).toBeDefined();
    expect(() => exchange.futures).toThrow(SPOT_ONLY_MESSAGE);
    expect(exchange.hasMarket(MarketTypeEnum.Spot)).toBe(true);
    expect(exchange.hasMarket(MarketTypeEnum.Futures)).toBe(false);
    expect(() => exchange.getWebSocketConnectionInfoList()).not.toThrow();
    await expect(exchange.close()).resolves.toBeUndefined();
  });

  it('creates both markets when marketType is omitted', async () => {
    const exchange = createExchange(name);

    expect(exchange.marketType).toBeUndefined();
    expect(exchange.futures).toBeDefined();
    expect(exchange.spot).toBeDefined();
    expect(exchange.hasMarket(MarketTypeEnum.Futures)).toBe(true);
    expect(exchange.hasMarket(MarketTypeEnum.Spot)).toBe(true);
    expect(() => exchange.getWebSocketConnectionInfoList()).not.toThrow();
    await expect(exchange.close()).resolves.toBeUndefined();
  });

  it('closes and lists streams of the created market only', async () => {
    const exchange = createExchange(name, MarketTypeEnum.Futures);
    const closeSpy = jest.spyOn(exchange.futures, 'close').mockResolvedValue(undefined);
    const infoSpy = jest.spyOn(exchange.futures, 'getWebSocketConnectionInfoList').mockReturnValue([]);

    await exchange.close();
    exchange.getWebSocketConnectionInfoList();

    expect(closeSpy).toHaveBeenCalledTimes(1);
    expect(infoSpy).toHaveBeenCalledTimes(1);
  });
});
