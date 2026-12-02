import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { handleKitchenSockets } from '../sockets/kitchenSocket.js';
import { handleAdminSockets } from '../sockets/adminSocket.js';
import { handleWaiterSockets } from '../sockets/waiterSocket.js';
import { handleCashierSockets } from '../sockets/cashierSocket.js';

let io;

const parseCookieToken = (cookieHeader = '') => {
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  for (const part of cookieHeader.split(';')) {
    const [rawKey, ...rawValue] = part.trim().split('=');
    if (rawKey === 'token') {
      return decodeURIComponent(rawValue.join('='));
    }
  }
  return null;
};

const parseAllowedOrigins = () => {
  const raw = process.env.FRONTEND_URL || 'http://localhost:5173';
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
};

export const initSocket = (server) => {
  const allowedOrigins = parseAllowedOrigins();

  io = new Server(server, {
    cors: {
      origin: allowedOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        parseCookieToken(socket.handshake.headers?.cookie);

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = {
        id: decoded.id ? String(decoded.id) : null,
        role: decoded.role || null,
        branchId: decoded.branchId ? String(decoded.branchId) : null,
      };
      return next();
    } catch {
      return next(new Error('Invalid or expired socket token'));
    }
  });

  io.on('connection', (socket) => {
    const role = socket.user?.role;
    if (socket.user?.branchId) {
      socket.join(`branch:${socket.user.branchId}`);
    }

    if (role === 'chef') {
      handleKitchenSockets(socket);
    } else if (role === 'waiter') {
      handleWaiterSockets(socket);
    } else if (role === 'cashier') {
      handleCashierSockets(socket);
    } else if (role === 'admin' || role === 'manager') {
      handleAdminSockets(socket);
    }
  });

  return io;
};

export const getIo = () => {
  if (!io) {
    throw new Error('Socket.io not initialized!');
  }
  return io;
};

export const emitEvent = (event, payload) => {
  if (!io) return;
  io.emit(event, payload);
};
