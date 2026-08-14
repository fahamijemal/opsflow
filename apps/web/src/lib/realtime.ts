import { SOCKET_NAMESPACE } from '@opsflow/shared';
import { io, type Socket } from 'socket.io-client';
import { getAccessToken } from './auth-token';

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '') ||
  'http://localhost:3001';

let socket: Socket | null = null;
let refCount = 0;

export function connectRealtime(): Socket {
  refCount += 1;
  if (!socket) {
    socket = io(`${API_BASE}${SOCKET_NAMESPACE}`, {
      autoConnect: false,
      auth: () => ({ token: getAccessToken() ?? '' }),
    });
  } else {
    socket.auth = { token: getAccessToken() ?? '' };
  }
  if (!socket.connected) {
    socket.connect();
  }
  return socket;
}

export function releaseRealtimeRef(): void {
  refCount = Math.max(0, refCount - 1);
  if (refCount === 0 && socket?.connected) {
    socket.disconnect();
  }
}
