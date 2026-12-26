import { io } from 'socket.io-client';

let socketInstance = null;
let lastToken = null;

export function getSocket() {
  const token = localStorage.getItem('musiccollab_token') || null;
  if (socketInstance && lastToken === token) {
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  lastToken = token;
  socketInstance = io(window.location.origin, {
    auth: token ? { token } : {},
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 8,
    reconnectionDelay: 1200
  });

  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    lastToken = null;
  }
}
