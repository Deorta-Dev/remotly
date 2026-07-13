import type { Transport } from './types';

const BUILTIN_TRANSPORTS: Transport[] = [];

let transports: Transport[] = [...BUILTIN_TRANSPORTS];

export const registerTransport = (transport: Transport): void => {
  const idx = transports.findIndex((t) => t.name === transport.name);
  if (idx >= 0) {
    transports[idx] = transport;
  } else {
    transports.push(transport);
  }
};

export const getTransports = (): Transport[] => [...transports];

export const resetTransports = (): void => {
  transports = [...BUILTIN_TRANSPORTS];
};

export { sshTransport } from './transports/ssh-transport';
export { localTransport } from './transports/local-transport';
