import { useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

/**
 * Connects to the backend Socket.io server once and lets components
 * subscribe to specific events via the handlers map, e.g.:
 *   useSocket({ 'ticket:updated': (t) => ..., 'sla:breach': (b) => ... })
 */
export function useSocket(handlers = {}) {
  const socketRef = useRef(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const socket = io(SOCKET_URL, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    const registered = [];
    Object.entries(handlersRef.current).forEach(([event, fn]) => {
      const wrapped = (...args) => handlersRef.current[event]?.(...args);
      socket.on(event, wrapped);
      registered.push([event, wrapped]);
    });

    return () => {
      registered.forEach(([event, wrapped]) => socket.off(event, wrapped));
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return socketRef;
}
