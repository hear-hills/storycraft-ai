// frontend/src/hooks/useAgent.ts

import { useState, useCallback, useRef } from 'react';
import { chatStream } from '../services/api';

interface AgentContext {
  projectId: string;
  currentChapterId?: string;
  selectedText?: string;
  focusCharacters: string[];
  conversationHistory: Message[];
}

interface Message {
  role: 'user' | 'agent';
  content: string;
  agentName?: string;
  element?: string;
  emoji?: string;
  timestamp: number;
}

interface UseAgentReturn {
  messages: Message[];
  isLoading: boolean;
  currentGuardian: string | null;
  sendMessage: (text: string) => Promise<void>;
  clearMessages: () => void;
  switchGuardian: (element: string) => void;
}

export function useAgent(context: AgentContext): UseAgentReturn {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [currentGuardian, setCurrentGuardian] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(async (text: string) => {
    // 添加用户消息
    const userMessage: Message = {
      role: 'user',
      content: text,
      timestamp: Date.now(),
    };
    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    try {
      // 使用流式API
      const reader = await chatStream({
        project_id: context.projectId,
        message: text,
        current_chapter_id: context.currentChapterId,
        selected_text: context.selectedText,
        focus_characters: context.focusCharacters,
        conversation_history: context.conversationHistory,
      });
      const decoder = new TextDecoder();
      let agentMessage: Message = {
        role: 'agent',
        content: '',
        timestamp: Date.now(),
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = JSON.parse(line.slice(6));
            
            switch (data.type) {
              case 'routing':
                // 显示路由信息
                setCurrentGuardian(data.data.elements_involved[0]?.element);
                break;
              
              case 'guardian_start':
                agentMessage.agentName = data.guardian;
                setCurrentGuardian(data.guardian);
                break;
              
              case 'content':
                agentMessage.content += data.data;
                setMessages(prev => {
                  const updated = [...prev];
                  const lastMsg = updated[updated.length - 1];
                  if (lastMsg?.role === 'agent') {
                    lastMsg.content = agentMessage.content;
                    return [...updated];
                  }
                  return [...updated, { ...agentMessage }];
                });
                break;
              
              case 'guardian_end':
                // 完成一个守护者的输出
                break;
            }
          }
        }
      }
    } catch (error) {
      console.error('Agent communication error:', error);
    } finally {
      setIsLoading(false);
    }
  }, [context]);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setCurrentGuardian(null);
  }, []);

  const switchGuardian = useCallback((element: string) => {
    setCurrentGuardian(element);
  }, []);

  return {
    messages,
    isLoading,
    currentGuardian,
    sendMessage,
    clearMessages,
    switchGuardian,
  };
}