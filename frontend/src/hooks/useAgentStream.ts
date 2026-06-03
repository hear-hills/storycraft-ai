// frontend/src/hooks/useAgentStream.ts

import { useState, useCallback, useRef, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { useAuth } from '@/hooks/useAuth';
import { emitProjectSync } from '@/lib/workspaceSyncBus';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api';

interface Message {
  id: string;
  role: 'user' | 'agent';
  phase: StreamPhase;
  content: string;
  guardian?: Guardian;
  metadata?: MessageMetadata;
  cardData?: any;
  timestamp: number;
}

interface Guardian {
  name: string;
  element: string;
  emoji: string;
  color: string;
}

interface MessageMetadata {
  tokens?: number;
  responseTime?: number;
  confidence?: number;
}

interface ApiErrorDetail {
  code?: string;
  message?: string;
  hint?: string;
}

interface AutoApplyResult {
  success: boolean;
  intent: 'character' | 'world' | 'plot' | 'general';
  strategy: 'skip' | 'merge' | 'replace';
  synced: {
    characters: number;
    world_settings: number;
    plot_outline: number;
  };
  failures: any[];
  message: string;
}

type StreamPhase = 
  | 'idle'
  | 'analyzing' 
  | 'routing' 
  | 'guardian_thinking' 
  | 'streaming' 
  | 'generating_card' 
  | 'complete' 
  | 'error';

interface UseAgentStreamOptions {
  projectId: string;
}

interface UseAgentStreamReturn {
  messages: Message[];
  isStreaming: boolean;
  currentPhase: StreamPhase;
  currentGuardian?: Guardian;
  sendMessage: (text: string) => Promise<void>;
  stopStreaming: () => void;
  retryMessage: (messageId: string) => Promise<void>;
  adoptContent: (messageId: string, content: string) => void;
  discardContent: (messageId: string) => void;
  editContent: (messageId: string, content: string) => void;
  autoApplyMessage: (
    messageId: string,
    target: 'auto' | 'character' | 'world' | 'plot',
    strategy: 'skip' | 'merge' | 'replace'
  ) => Promise<AutoApplyResult>;
  clearMessages: () => void;
}

export function useAgentStream({ projectId }: UseAgentStreamOptions): UseAgentStreamReturn {
  const { accessToken } = useAuth();

  const [messages, setMessages] = useState<Message[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [currentPhase, setCurrentPhase] = useState<StreamPhase>('idle');
  const [currentGuardian, setCurrentGuardian] = useState<Guardian | undefined>();
  
  const abortControllerRef = useRef<AbortController | null>(null);
  const streamBufferRef = useRef<string>('');
  const messageQueueRef = useRef<Message[]>([]);

  // 更新消息
  const updateMessage = useCallback((messageId: string, updates: Partial<Message>) => {
    setMessages(prev => prev.map(msg => 
      msg.id === messageId ? { ...msg, ...updates } : msg
    ));
  }, []);

  // 添加消息
  const addMessage = useCallback((message: Message) => {
    setMessages(prev => [...prev, message]);
  }, []);

  // 处理流式数据
  const processStreamChunk = useCallback((
    agentMessageId: string,
    data: any
  ) => {
    switch (data.type) {
      case 'routing':
        setCurrentPhase('routing');
        updateMessage(agentMessageId, {
          phase: 'routing',
          content: `正在分析: ${data.data.elements_involved?.map((e: any) => e.element).join(', ')}`,
        });
        break;

      case 'guardian_start':
        setCurrentPhase('guardian_thinking');
        setCurrentGuardian({
          name: data.guardian,
          element: data.guardian.toLowerCase(),
          emoji: GUARDIAN_EMOJI_MAP[data.guardian] || '🤖',
          color: GUARDIAN_COLOR_MAP[data.guardian] || '#8E44AD',
        });
        updateMessage(agentMessageId, {
          phase: 'guardian_thinking',
          guardian: currentGuardian,
        });
        break;

      case 'content':
        setCurrentPhase('streaming');
        streamBufferRef.current += data.data;
        updateMessage(agentMessageId, {
          phase: 'streaming',
          content: streamBufferRef.current,
        });
        break;

      case 'card_data':
        setCurrentPhase('generating_card');
        updateMessage(agentMessageId, {
          phase: 'generating_card',
          cardData: data.data,
        });
        break;

      case 'guardian_end':
        setCurrentPhase('complete');
        updateMessage(agentMessageId, {
          phase: 'complete',
          metadata: {
            ...data.metadata,
            responseTime: Date.now() - (messages.find(m => m.id === agentMessageId)?.timestamp || Date.now()),
          },
        });
        setIsStreaming(false);
        break;

      case 'error':
        setCurrentPhase('error');
        updateMessage(agentMessageId, {
          phase: 'error',
          content: `${data.message || '生成失败，请重试'}${data.hint ? `\n建议：${data.hint}` : ''}`,
        });
        setIsStreaming(false);
        break;
    }
  }, [currentGuardian, messages, updateMessage]);

  // 发送消息
  const sendMessage = useCallback(async (text: string) => {
    if (isStreaming) return;

    const userMessageId = uuidv4();
    const agentMessageId = uuidv4();
    const startTime = Date.now();

    // 添加用户消息
    addMessage({
      id: userMessageId,
      role: 'user',
      phase: 'complete',
      content: text,
      timestamp: startTime,
    });

    // 添加Agent消息占位
    addMessage({
      id: agentMessageId,
      role: 'agent',
      phase: 'analyzing',
      content: '',
      timestamp: startTime,
    });

    setIsStreaming(true);
    setCurrentPhase('analyzing');
    streamBufferRef.current = '';

    // 创建AbortController
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      const response = await fetch(`${API_BASE_URL}/chat/message/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { 'Authorization': `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({
          project_id: projectId,
          message: text,
          conversation_history: messages.slice(-10).map(m => ({
            role: m.role,
            content: m.content,
          })),
        }),
        signal: abortController.signal,
      });

      if (!response.ok) {
        let detail: ApiErrorDetail | null = null;
        try {
          const body = await response.json();
          detail = body?.detail || body || null;
        } catch {
          detail = null;
        }

        const message = detail?.message || `请求失败(${response.status})`;
        const hint = detail?.hint ? `\n建议：${detail.hint}` : '';
        throw new Error(`${message}${hint}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No reader available');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        
        // 处理SSE格式
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              processStreamChunk(agentMessageId, data);
            } catch (e) {
              console.error('Failed to parse stream data:', e);
            }
          }
        }
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        updateMessage(agentMessageId, {
          phase: 'complete',
          content: streamBufferRef.current + '\n\n[生成已停止]',
        });
      } else {
        updateMessage(agentMessageId, {
          phase: 'error',
          content: `生成失败: ${error.message}`,
        });
      }
    } finally {
      setIsStreaming(false);
      setCurrentPhase('idle');
      setCurrentGuardian(undefined);
      abortControllerRef.current = null;
    }
  }, [isStreaming, projectId, messages, addMessage, processStreamChunk, updateMessage]);

  // 停止生成
  const stopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  // 重试消息
  const retryMessage = useCallback(async (messageId: string) => {
    const messageIndex = messages.findIndex(m => m.id === messageId);
    if (messageIndex === -1) return;

    // 找到对应的用户消息
    const userMessage = messages
      .slice(0, messageIndex)
      .reverse()
      .find(m => m.role === 'user');

    if (userMessage) {
      // 移除失败的消息
      setMessages(prev => prev.filter(m => m.id !== messageId));
      // 重新发送
      await sendMessage(userMessage.content);
    }
  }, [messages, sendMessage]);

  // 采纳内容
  const adoptContent = useCallback((messageId: string, content: string) => {
    updateMessage(messageId, {
      content,
      phase: 'complete',
      metadata: {
        ...messages.find(m => m.id === messageId)?.metadata,
        adopted: true,
      },
    });
  }, [messages, updateMessage]);

  // 丢弃内容
  const discardContent = useCallback((messageId: string) => {
    updateMessage(messageId, {
      phase: 'complete',
      content: '[建议已丢弃]',
      metadata: {
        ...messages.find(m => m.id === messageId)?.metadata,
        discarded: true,
      },
    });
  }, [messages, updateMessage]);

  // 编辑内容
  const editContent = useCallback((messageId: string, content: string) => {
    updateMessage(messageId, {
      content,
      metadata: {
        ...messages.find(m => m.id === messageId)?.metadata,
        edited: true,
      },
    });
  }, [messages, updateMessage]);

  const autoApplyMessage = useCallback(async (
    messageId: string,
    target: 'auto' | 'character' | 'world' | 'plot',
    strategy: 'skip' | 'merge' | 'replace'
  ): Promise<AutoApplyResult> => {
    const source = messages.find((m) => m.id === messageId);
    if (!source || !source.content?.trim()) {
      return {
        success: false,
        intent: 'general',
        strategy,
        synced: { characters: 0, world_settings: 0, plot_outline: 0 },
        failures: [],
        message: '消息为空，无法自动入库',
      };
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    try {
      let intent: 'character' | 'world' | 'plot' | 'general' = 'general';
      if (target === 'auto') {
        const intentResp = await fetch(`${API_BASE_URL}/inspiration/chat/intent`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            project_id: projectId,
            message: source.content,
          }),
        });
        if (!intentResp.ok) {
          throw new Error(`意图识别失败(${intentResp.status})`);
        }
        const intentData = await intentResp.json();
        intent = intentData?.intent || 'general';
      } else {
        intent = target;
      }

      if (!['character', 'world', 'plot'].includes(intent)) {
        const result: AutoApplyResult = {
          success: false,
          intent,
          strategy,
          synced: { characters: 0, world_settings: 0, plot_outline: 0 },
          failures: [],
          message: '未识别到人物/世界/章节结构化草案，已跳过写入',
        };
        updateMessage(messageId, {
          content: `${source.content}\n\n[自动写入未执行：${result.message}]`,
        });
        return result;
      }

      const taskResp = await fetch(`${API_BASE_URL}/inspiration/chat/task`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          project_id: projectId,
          message: source.content,
          intent,
          conversation_history: messages
            .slice(-10)
            .map((item) => ({
              role: item.role === 'user' ? 'user' : 'assistant',
              content: item.content,
            })),
          options: { count: 3 },
        }),
      });
      if (!taskResp.ok) {
        throw new Error(`任务生成失败(${taskResp.status})`);
      }
      const taskData = await taskResp.json();

      const applyResp = await fetch(`${API_BASE_URL}/inspiration/chat/apply`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          project_id: projectId,
          intent,
          draft: taskData?.draft || {},
          overwrite_strategy: strategy,
          source_trace_id: taskData?.trace_id,
        }),
      });
      if (!applyResp.ok) {
        let detail: any = null;
        try {
          const body = await applyResp.json();
          detail = body?.detail || body;
        } catch {
          detail = null;
        }
        const errMsg = detail?.message || `写入失败(${applyResp.status})`;
        const errHint = detail?.hint ? `；${detail.hint}` : '';
        throw new Error(`${errMsg}${errHint}`);
      }
      const applyData = await applyResp.json();
      const synced = applyData?.synced || {};
      const failures = applyData?.task?.failures || [];
      const summary = `人物${synced.characters || 0}，世界${synced.world_settings || 0}，章节${synced.plot_outline || 0}`;
      const result: AutoApplyResult = {
        success: (applyData?.task?.status || '').toLowerCase() === 'success',
        intent,
        strategy,
        synced: {
          characters: synced.characters || 0,
          world_settings: synced.world_settings || 0,
          plot_outline: synced.plot_outline || 0,
        },
        failures,
        message: failures.length > 0 ? `写入完成（含 ${failures.length} 条冲突/失败）` : '写入完成',
      };

      emitProjectSync({
        projectId,
        source: 'writing-auto-apply',
        timestamp: Date.now(),
        changes: {
          characters: result.synced.characters,
          worldSettings: result.synced.world_settings,
          plotOutline: result.synced.plot_outline,
        },
      });

      updateMessage(messageId, {
        content: `${source.content}\n\n[已自动写入项目资料(${strategy})：${summary}]`,
      });
      return result;
    } catch (error: any) {
      const result: AutoApplyResult = {
        success: false,
        intent: 'general',
        strategy,
        synced: { characters: 0, world_settings: 0, plot_outline: 0 },
        failures: [],
        message: error?.message || '未知错误',
      };
      updateMessage(messageId, {
        content: `${source.content}\n\n[自动写入失败：${result.message}]`,
      });
      return result;
    }
  }, [messages, accessToken, projectId, updateMessage]);

  // 清除消息
  const clearMessages = useCallback(() => {
    setMessages([]);
    streamBufferRef.current = '';
  }, []);

  return {
    messages,
    isStreaming,
    currentPhase,
    currentGuardian,
    sendMessage,
    stopStreaming,
    retryMessage,
    adoptContent,
    discardContent,
    editContent,
    autoApplyMessage,
    clearMessages,
  };
}

// 守护者映射
const GUARDIAN_EMOJI_MAP: Record<string, string> = {
  '人物塑造师': '👤',
  '情节架构师': '🎬',
  '世界构建师': '🌍',
  '主题深化师': '💡',
  '情感调控师': '🔴',
  '节奏指挥家': '⏱️',
  '对白雕刻师': '🩵',
  '语言炼金师': '✍️',
  '灵感孵化器': '💡',
  '完稿导出专家': '📦',
  '主编': '🐱',
};

const GUARDIAN_COLOR_MAP: Record<string, string> = {
  '人物塑造师': '#4A90D9',
  '情节架构师': '#E67E22',
  '世界构建师': '#27AE60',
  '主题深化师': '#8E44AD',
  '情感调控师': '#E74C3C',
  '节奏指挥家': '#F39C12',
  '对白雕刻师': '#1ABC9C',
  '语言炼金师': '#95A5A6',
  '灵感孵化器': '#F1C40F',
  '完稿导出专家': '#27AE60',
  '主编': '#8E44AD',
};