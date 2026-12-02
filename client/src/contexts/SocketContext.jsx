import React, { createContext, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { SOCKET_URL } from '../config/api.js';
import axios from '../api/axios.js';

const SocketContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useSocket = () => useContext(SocketContext);

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const { user } = useAuth();
  const userId = user?.id;

  useEffect(() => {
    let disposed = false;
    let activeSocket = null;

    if (!userId) {
      return undefined;
    }

    const connectSocket = async () => {
      try {
        const [{ default: io }, tokenRes] = await Promise.all([
          import('socket.io-client'),
          axios.get('/auth/socket-token', { cacheTtl: 0 }).catch(() => null),
        ]);

        if (disposed) return;

        const socketToken = tokenRes?.data?.token;
        activeSocket = io(SOCKET_URL, {
          withCredentials: true,
          auth: socketToken ? { token: socketToken } : undefined,
        });
        setSocket(activeSocket);
      } catch (error) {
        console.error('Failed to initialize socket connection:', error);
      }
    };

    connectSocket();

    return () => {
      disposed = true;
      activeSocket?.close();
      setSocket(null);
    };
  }, [userId]);

  return (
    <SocketContext.Provider value={socket}>
      {children}
    </SocketContext.Provider>
  );
};
