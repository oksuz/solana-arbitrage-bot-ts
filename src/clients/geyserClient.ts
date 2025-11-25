import * as config from 'config';
import GrpcClient, { SubscribeUpdate } from '@triton-one/yellowstone-grpc';
import { SubscribeRequest } from '@triton-one/yellowstone-grpc';
import { ClientDuplexStream } from '@grpc/grpc-js';
import logger from '../util/logger';
import sleep from '../util/sleep';

export type TypeGeyserConfig = {
  url: string;
  token?: string;
};

const geyserConfig = config.get<TypeGeyserConfig>('rpc.geyser');

const client = new GrpcClient(geyserConfig.url, geyserConfig.token || undefined, {
  'grpc.max_receive_message_length': 64 * 1024 * 1024,
});

function addDefaultHandlers(stream: ClientDuplexStream<SubscribeRequest, SubscribeUpdate>) {
  return new Promise<void>((resolve, reject) => {
    stream.on('error', (error) => {
      reject(error);
      stream.end();
    });
    stream.on('end', () => {
      resolve();
    });
    stream.on('close', () => {
      resolve();
    });
  });
}

export interface SubscribeRequestWithWriteEndHandler extends SubscribeRequest {
  onWriteEnd: (err?: Error) => void;
}

async function subscribe<T>(request: SubscribeRequestWithWriteEndHandler, handler: (data: T) => Promise<void> | void): Promise<void> {
  while (true) {
    let stream = null;
    try {
      stream = await client.subscribe();
      const streamEndHandlers = addDefaultHandlers(stream);
      const { onWriteEnd, ...subscribeReq } = request;
      stream.write(subscribeReq, onWriteEnd);
      stream.on('data', handler);
      await streamEndHandlers;
    } catch (error) {
      logger.error({ error }, 'error on handling the stream');
      stream?.end();
      await sleep(1000);
    }
  }
}

export { subscribe };
