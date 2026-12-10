import type { NotifyHandler } from '@solncebro/websocket-engine';
import type { ExchangeLogger } from '../types/common';

export interface BinanceSpotPublicStreamArgs {
  webSocketUrl: string;
  logger: ExchangeLogger;
  onNotify?: NotifyHandler;
  label: string;
}

export interface BinanceSpotWebSocketEnvelope {
  stream?: string;
  data?: unknown;
  e?: string;
  [key: string]: unknown;
}
