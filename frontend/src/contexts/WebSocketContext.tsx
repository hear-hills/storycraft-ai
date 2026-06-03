// frontend/src/contexts/WebSocketContext.tsx
// 增强版WebSocket - 支持指数退避重连、消息队列、心跳检测

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from '@/hooks/useAuth';

interface WebSocketContextType {
  socket: WebSocket | null;
  isConnected: boolean;
  connectionState: 'connecting' | 'connected' | 'disconnected' | 'error';
  sendMessage: (data: any) => void;
  lastMessage: any;
  reconnectCount: number;
}

const WebSocketContext = createContext<WebSocketContextType>({
  socket: null,
  isConnected: false,
  connectionState: 'disconnected',
  sendMessage: () => {},
  lastMessage: null,
  reconnectCount: 0,
});

// 重连配置
const RECONNECT_BASE_DELAY = 1000;   // 1秒
const RECONNECT_MAX_DELAY = 30000;   // 30秒
const RECONNECT_MAX_RETRIES = 10;
const HEARTBEAT_INTERVAL = 30000;     // 30秒
const HEARTBEAT_TIMEOUT = 10000;      // 10秒

export const WebSocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { accessToken, isAuthenticated } = useAuth();
  const [isConnected, setIsConnected] = useState(false);
  const [connectionState, setConnectionState] = useState<WebSocketContextType['connectionState']>('disconnected');
  const [lastMessage, setLastMessage] = useState<any>(null);
  const [reconnectCount, setReconnectCount] = useState(0);
  
  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const heartbeatIntervalRef = useRef<ReturnType<typeof setInterval>>();
  const heartbeatTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const messageQueueRef = useRef<any[]>([]);
  const isDestroyedRef = useRef(false);

  // 发送心跳
  const startHeartbeat = useCallback((socket: WebSocket) => {
    // 清除旧的心跳
    if (heartbeatIntervalRef.current) clearInterval(heartbeatIntervalRef.current);
    if (heartbeatTimeoutRef.current) clearTimeout(heartbeatTimeoutRef.current);

    heartbeatIntervalRef.current = setInterval(() => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'ping' }));
        
        // 设置心跳超时
        heartbeatTimeoutRef.current = setTimeout(() => {
          console.warn('[WebSocket] Heartbeat timeout, closing connection');
          socket.close();
        }, HEARTBEAT_TIMEOUT);
      }
    }, HEARTBEAT_INTERVAL);
  }, []);

  // 停止心跳
  const stopHeartbeat = useCallback(() => {
    if (heartbeatIntervalRef.current) clearInterval(heartbeatIntervalRef.current);
    if (heartbeatTimeoutRef.current) clearTimeout(heartbeatTimeoutRef.current);
  }, []);

  // 发送消息（支持队列）
  const sendMessage = useCallback((data: any) => {
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(data));
    } else {
      // 未连接时加入队列
      messageQueueRef.current.push(data);
      // 限制队列大小
      if (messageQueueRef.current.length > 100) {
        messageQueueRef.current = messageQueueRef.current.slice(-50);
      }
    }
  }, []);

  // 刷新消息队列
  const flushMessageQueue = useCallback(() => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) return;

    const queue = messageQueueRef.current;
    messageQueueRef.current = [];
    
    for (const data of queue) {
      try {
        socket.send(JSON.stringify(data));
      } catch (e) {
        console.error('[WebSocket] Failed to send queued message:', e);
      }
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      setConnectionState('disconnected');
      setIsConnected(false);
      return;
    }

    isDestroyedRef.current = false;
    let currentRetryCount = 0;

    const connect = () => {
      if (isDestroyedRef.current) return;

      setConnectionState('connecting');
      const wsBaseUrl = import.meta.env.VITE_WS_URL || 'ws://127.0.0.1:8000';
      const wsUrl = `${wsBaseUrl}/api/ws`;
      const socket = new WebSocket(`${wsUrl}?token=${accessToken}`);

      socket.onopen = () => {
        if (isDestroyedRef.current) {
          socket.close();
          return;
        }
        setIsConnected(true);
        setConnectionState('connected');
        setReconnectCount(currentRetryCount);
        currentRetryCount = 0;
        socketRef.current = socket;

        // 启动心跳
        startHeartbeat(socket);
        // 刷新消息队列
        flushMessageQueue();
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          // 处理心跳响应
          if (data.type === 'pong') {
            if (heartbeatTimeoutRef.current) clearTimeout(heartbeatTimeoutRef.current);
            return;
          }

          setLastMessage(data);
        } catch (e) {
          console.error('[WebSocket] Failed to parse message:', e);
        }
      };

      socket.onclose = (event) => {
        setIsConnected(false);
        setConnectionState('disconnected');
        stopHeartbeat();

        if (isDestroyedRef.current) return;

        // 指数退避重连
        if (currentRetryCount < RECONNECT_MAX_RETRIES) {
          const delay = Math.min(
            RECONNECT_BASE_DELAY * Math.pow(2, currentRetryCount),
            RECONNECT_MAX_DELAY
          );
          // 添加随机抖动
          const jitter = delay * 0.1 * (Math.random() * 2 - 1);
          const finalDelay = Math.max(1000, delay + jitter);

          console.log(`[WebSocket] Reconnecting in ${Math.round(finalDelay)}ms (attempt ${currentRetryCount + 1}/${RECONNECT_MAX_RETRIES})`);
          
          currentRetryCount += 1;
          setReconnectCount(currentRetryCount);

          reconnectTimeoutRef.current = setTimeout(connect, finalDelay);
        } else {
          setConnectionState('error');
          console.error('[WebSocket] Max reconnection attempts reached');
        }
      };

      socket.onerror = (error) => {
        console.error('[WebSocket] Error:', error);
        setConnectionState('error');
      };

      socketRef.current = socket;
    };

    connect();

    return () => {
      isDestroyedRef.current = true;
      stopHeartbeat();
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
      }
    };
  }, [isAuthenticated, accessToken, startHeartbeat, stopHeartbeat, flushMessageQueue]);

  return (
    <WebSocketContext.Provider value={{
      socket: socketRef.current,
      isConnected,
      connectionState,
      sendMessage,
      lastMessage,
      reconnectCount,
    }}>
      {children}
    </WebSocketContext.Provider>
  );
};

export const useWebSocket = () => useContext(WebSocketContext);
