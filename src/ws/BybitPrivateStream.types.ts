import type { NotifyHandler } from '@solncebro/websocket-engine';
import type { ExchangeLogger } from '../types/common';
import type { BybitBaseWebSocketMessage } from './bybitWebSocketUtils.types';

export interface BybitPrivateMessage extends BybitBaseWebSocketMessage {
  topic?: string;
}

export interface BybitPrivateStreamArgs {
  label: string;
  url: string;
  apiKey: string;
  secret: string;
  logger: ExchangeLogger;
  onNotify?: NotifyHandler;
  onMessage: (event: Record<string, unknown>) => void;
  topicList?: string[];
  onConnectionLost?: () => void;
  onConnectionRestored?: () => void;
}
