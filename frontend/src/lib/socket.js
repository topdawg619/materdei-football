import { io } from 'socket.io-client';

const socket = io('http://localhost:3025', { autoConnect: false });

export function connectSocket(userId, role) {
  if (!socket.connected) {
    socket.connect();
    socket.on('connect', () => {
      if (role === 'coach') {
        socket.emit('join:coach');
      } else {
        socket.emit('join', userId);
      }
    });
  }
}

export function disconnectSocket() {
  socket.disconnect();
}

export default socket;
