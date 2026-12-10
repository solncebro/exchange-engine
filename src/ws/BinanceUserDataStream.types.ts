import type { NotifyHandler } from '@solncebro/websocket-engine';
import type { ExchangeLogger } from '../types/common';

export interface BinanceUserDataStreamArgs {
  label: string;
  listenKey: string;
  baseWebSocketUrl: string;
  logger: ExchangeLogger;
  onNotify?: NotifyHandler;
  onMessage: (event: Record<string, unknown>) => void;
  onConnectionLost?: () => void;
  onConnectionRestored?: () => void;
}
