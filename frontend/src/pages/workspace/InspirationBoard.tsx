// frontend/src/pages/workspace/InspirationBoard.tsx

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { api } from '@/services/api';
import { toast } from 'react-hot-toast';
import { emitProjectSync } from '@/lib/workspaceSyncBus';

import {
  PlusIcon,
  SparklesIcon,
  TrashIcon,
  LightBulbIcon,
  MagnifyingGlassIcon,
  ArrowsPointingOutIcon,
  PencilIcon,
  TagIcon,
  XMarkIcon,
  LinkIcon,
  ArrowPathIcon,
  FunnelIcon,
} from '@heroicons/react/24/outline';

interface InspirationCard {
  id: string;
  title: string;
  hook: string;
  coreConflict: string;
  genreTags: string[];
  noveltyScore: number;
  feasibilityScore: number;
  mood: string;
  color: string;
  position: { x: number; y: number };
  connected: string[];
}

interface InspirationChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface DailyDigestState {
  summary: string;
  ideas: string[];
  raw: any;
}

type InspirationTaskIntent = 'auto' | 'general' | 'character' | 'world' | 'plot';

interface PendingTaskDraft {
  intent: Exclude<InspirationTaskIntent, 'auto'>;
  draft: any;
  traceId?: string;
}

type OverwriteStrategy = 'skip' | 'merge' | 'replace';

type ChatSyncState = 'idle' | 'syncing' | 'synced' | 'failed';
const CHAT_SYNC_QUEUE_KEY = 'storycraft:inspiration-chat-sync-queue';

const CARD_COLORS = [
  '#E74C3C', '#E67E22', '#F1C40F', '#2ECC71',
  '#1ABC9C', '#3498DB', '#9B59B6', '#E91E63',
  '#00BCD4', '#FF5722', '#795548', '#607D8B',
];

export const InspirationBoard: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const [cards, setCards] = useState<InspirationCard[]>([]);
  const [selectedCards, setSelectedCards] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [drawingConnection, setDrawingConnection] = useState<string | null>(null);
  const [canvasOffset, setCanvasOffset] = useState({ x: 0, y: 0 });
  const [canvasScale, setCanvasScale] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [draggedCard, setDraggedCard] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<InspirationChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatIntent, setChatIntent] = useState<InspirationTaskIntent>('auto');
  const [pendingTaskDraft, setPendingTaskDraft] = useState<PendingTaskDraft | null>(null);
  const [applyStrategy, setApplyStrategy] = useState<OverwriteStrategy>('merge');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [isLoadingDailyDigest, setIsLoadingDailyDigest] = useState(false);
  const [dailyDigest, setDailyDigest] = useState<DailyDigestState | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isLoadingInitialData, setIsLoadingInitialData] = useState(false);
  const [syncingMessageId, setSyncingMessageId] = useState<string | null>(null);
  const [chatSyncState, setChatSyncState] = useState<ChatSyncState>('idle');
  const [chatPanelWidth, setChatPanelWidth] = useState(380);
  const [isResizingChatPanel, setIsResizingChatPanel] = useState(false);
  
  const canvasRef = useRef<HTMLDivElement>(null);
  const retryTimerRef = useRef<number | null>(null);
  const panelResizeStartXRef = useRef(0);
  const panelResizeStartWidthRef = useRef(380);

  const saveSyncQueue = (project: string, messages: InspirationChatMessage[]) => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(
      CHAT_SYNC_QUEUE_KEY,
      JSON.stringify({ project_id: project, messages: toHistoryPayload(messages), ts: Date.now() })
    );
  };

  const clearSyncQueue = () => {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(CHAT_SYNC_QUEUE_KEY);
  };

  const makeCardFromPayload = (card: any, index: number): InspirationCard => ({
    id: card.id || `${Date.now()}_${index}`,
    title: card.title || `灵感 ${index + 1}`,
    hook: card.hook || card.summary || '',
    coreConflict: card.core_conflict || card.conflict || '未指定',
    genreTags: card.genre_tags || [],
    noveltyScore: card.novelty_score || 75,
    feasibilityScore: card.feasibility_score || 75,
    mood: card.mood || '中性',
    color: CARD_COLORS[index % CARD_COLORS.length],
    position: {
      x: Math.random() * 400 + 50,
      y: Math.random() * 300 + 50,
    },
    connected: [],
  });

  const toHistoryPayload = (messages: InspirationChatMessage[]) =>
    messages.map(item => ({ id: item.id, role: item.role, content: item.content }));

  const cloneDraft = (draft: any) => JSON.parse(JSON.stringify(draft || {}));

  const updateDraftListItem = (listKey: string, index: number, field: string, value: any) => {
    setPendingTaskDraft(prev => {
      if (!prev) return prev;
      const nextDraft = cloneDraft(prev.draft);
      if (!Array.isArray(nextDraft[listKey]) || !nextDraft[listKey][index]) return prev;
      nextDraft[listKey][index][field] = value;
      return { ...prev, draft: nextDraft };
    });
  };

  const removeDraftListItem = (listKey: string, index: number) => {
    setPendingTaskDraft(prev => {
      if (!prev) return prev;
      const nextDraft = cloneDraft(prev.draft);
      if (!Array.isArray(nextDraft[listKey])) return prev;
      nextDraft[listKey] = nextDraft[listKey].filter((_: any, i: number) => i !== index);
      return { ...prev, draft: nextDraft };
    });
  };

  const addDraftListItem = (listKey: string, template: any) => {
    setPendingTaskDraft(prev => {
      if (!prev) return prev;
      const nextDraft = cloneDraft(prev.draft);
      if (!Array.isArray(nextDraft[listKey])) {
        nextDraft[listKey] = [];
      }
      nextDraft[listKey].push(template);
      return { ...prev, draft: nextDraft };
    });
  };

  useEffect(() => {
    const loadInitialData = async () => {
      if (!projectId) return;

      setIsLoadingInitialData(true);
      const [cardsResult, historyResult] = await Promise.allSettled([
        api.get(`/inspiration/cards/${projectId}`),
        api.get(`/inspiration/chat/history/${projectId}`),
      ]);

      if (cardsResult.status === 'fulfilled') {
        const loadedCards = (cardsResult.value.data?.cards || []).map((card: any, index: number) =>
          makeCardFromPayload(card, index)
        );
        setCards(loadedCards);
      }

      if (historyResult.status === 'fulfilled') {
        const history = (historyResult.value.data?.messages || [])
          .filter((msg: any) => msg?.role === 'user' || msg?.role === 'assistant')
          .map((msg: any) => ({
            id: msg.id || `${msg.role}_${Date.now()}_${Math.random()}`,
            role: msg.role,
            content: msg.content || '',
          }));
        setChatMessages(history);
      }

      if (cardsResult.status === 'rejected' && historyResult.status === 'rejected') {
        // 不阻断页面使用，仅在双失败时提示
        toast.error('灵感数据加载失败，请稍后重试');
      }

      setIsLoadingInitialData(false);
    };

    loadInitialData();
  }, [projectId]);

  useEffect(() => {
    const persist = async () => {
      if (!projectId) return;
      if (isLoadingInitialData) return;

      try {
        setChatSyncState('syncing');
        saveSyncQueue(projectId, chatMessages);
        await api.put('/inspiration/chat/history', {
          project_id: projectId,
          messages: toHistoryPayload(chatMessages),
        });
        clearSyncQueue();
        setChatSyncState('synced');
      } catch {
        setChatSyncState('failed');
        if (retryTimerRef.current) {
          window.clearTimeout(retryTimerRef.current);
        }
        retryTimerRef.current = window.setTimeout(() => {
          void persist();
        }, 3000);
      }
    };

    if (chatMessages.length === 0) return;
    const timer = setTimeout(persist, 300);
    return () => clearTimeout(timer);
  }, [chatMessages, projectId, isLoadingInitialData]);

  useEffect(() => {
    if (!projectId || typeof window === 'undefined') return;
    const raw = window.localStorage.getItem(CHAT_SYNC_QUEUE_KEY);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (parsed?.project_id !== projectId || !Array.isArray(parsed?.messages)) return;

      setChatSyncState('syncing');
      void api.put('/inspiration/chat/history', {
        project_id: projectId,
        messages: parsed.messages,
      }).then(() => {
        clearSyncQueue();
        setChatSyncState('synced');
      }).catch(() => {
        setChatSyncState('failed');
      });
    } catch {
      // ignore malformed queue payload
    }
  }, [projectId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const raw = window.localStorage.getItem('storycraft:inspiration-chat-panel-width');
    const parsed = raw ? Number(raw) : NaN;
    if (!Number.isNaN(parsed)) {
      setChatPanelWidth(Math.min(640, Math.max(300, parsed)));
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem('storycraft:inspiration-chat-panel-width', String(chatPanelWidth));
  }, [chatPanelWidth]);

  useEffect(() => {
    if (!isResizingChatPanel) return;

    const onMouseMove = (event: MouseEvent) => {
      const delta = panelResizeStartXRef.current - event.clientX;
      const nextWidth = Math.min(640, Math.max(300, panelResizeStartWidthRef.current + delta));
      setChatPanelWidth(nextWidth);
    };

    const onMouseUp = () => {
      setIsResizingChatPanel(false);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isResizingChatPanel]);

  const handleGenerateCards = async () => {
    if (!projectId) {
      toast.error('缺少项目ID');
      return;
    }

    setIsGenerating(true);
    try {
      const response = await api.post('/inspiration/cards/generate', {
        project_id: projectId,
        keywords: ['剧情', '人物', '冲突'],
        category: 'hook',
        card_count: 5,
      });

      const generated = (response.data?.cards || []).map((card: any, index: number) =>
        makeCardFromPayload(card, index)
      );

      if (generated.length === 0) {
        throw new Error('未返回卡片');
      }

      setCards((prev) => [...prev, ...generated]);
      toast.success(`已生成${generated.length}张灵感卡片`);
    } catch (error) {
      toast.error('生成失败');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCardDragStart = (cardId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDraggedCard(cardId);
  };

  const handleCardDrag = (e: React.MouseEvent) => {
    if (!draggedCard) return;
    
    setCards(prev => prev.map(card => {
      if (card.id === draggedCard) {
        return {
          ...card,
          position: {
            x: card.position.x + e.movementX / canvasScale,
            y: card.position.y + e.movementY / canvasScale,
          },
        };
      }
      return card;
    }));
  };

  const handleCardDragEnd = () => {
    setDraggedCard(null);
  };

  const handleCanvasDragStart = (e: React.MouseEvent) => {
    if (draggedCard) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - canvasOffset.x, y: e.clientY - canvasOffset.y });
  };

  const handleCanvasDrag = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setCanvasOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleCanvasDragEnd = () => {
    setIsDragging(false);
  };

  const handleConnectCards = (cardId: string) => {
    if (drawingConnection === null) {
      setDrawingConnection(cardId);
    } else if (drawingConnection !== cardId) {
      setCards(prev => prev.map(card => {
        if (card.id === drawingConnection && !card.connected.includes(cardId)) {
          return { ...card, connected: [...card.connected, cardId] };
        }
        if (card.id === cardId && !card.connected.includes(drawingConnection)) {
          return { ...card, connected: [...card.connected, drawingConnection] };
        }
        return card;
      }));
      setDrawingConnection(null);
    }
  };

  const handleDeleteCard = (cardId: string) => {
    setCards(prev => prev.filter(card => card.id !== cardId));
    setSelectedCards(prev => prev.filter(id => id !== cardId));
  };

  const handleIncubateOutline = async () => {
    if (selectedCards.length < 2) {
      toast.error('请至少选择2张卡片');
      return;
    }

    if (!projectId) {
      toast.error('缺少项目ID');
      return;
    }

    try {
      await api.post('/inspiration/cards/connect', {
        project_id: projectId,
        card_ids: selectedCards,
      });
      toast.success('孵化请求已提交');
    } catch {
      toast.error('孵化失败');
    }
  };

  const sendChatMessage = async (message: string) => {
    if (!projectId) {
      toast.error('缺少项目ID');
      return;
    }
    const text = message.trim();
    if (!text || isChatLoading) return;

    const userMsg: InspirationChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: text,
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    setChatInput('');
    setIsChatLoading(true);

    try {
      const historyPayload = nextHistory.map(item => ({ role: item.role, content: item.content }));
      const intentResponse = await api.post('/inspiration/chat/intent', {
        project_id: projectId,
        message: text,
        conversation_history: historyPayload,
        forced_intent: chatIntent,
      });

      const resolvedIntent = (intentResponse.data?.intent || 'general') as InspirationTaskIntent;

      const taskResponse = await api.post('/inspiration/chat/task', {
        project_id: projectId,
        message: text,
        intent: resolvedIntent,
        conversation_history: historyPayload,
        options: { count: resolvedIntent === 'plot' ? 6 : 4 },
      });

      const reply = taskResponse.data?.reply || '我先记录下这个方向，你可以继续补充人物、背景或冲突。';
      const draft = taskResponse.data?.draft || {};
      const traceId = taskResponse.data?.trace_id;
      const warnings = taskResponse.data?.warnings || [];
      const hintLine = resolvedIntent === 'general' ? '' : `\n\n[识别任务：${resolvedIntent}]`;
      const warningLine = warnings.length > 0 ? `\n注意：${warnings.join('；')}` : '';

      if (resolvedIntent === 'character' && Array.isArray(draft.characters) && draft.characters.length > 0) {
        const mapped = draft.characters.map((item: any, idx: number) =>
          makeCardFromPayload(
            {
              id: `char_card_${Date.now()}_${idx}`,
              title: item.name || `角色 ${idx + 1}`,
              hook: item.summary || '',
              core_conflict: item.conflict || item.goal || '',
              genre_tags: ['人物设定', item.role || 'supporting'],
              novelty_score: 78,
              feasibility_score: 82,
              mood: '中性',
              category: 'character',
            },
            cards.length + idx,
          )
        );
        setCards(prev => [...prev, ...mapped]);
      }

      if (resolvedIntent === 'world' && Array.isArray(draft.world_settings) && draft.world_settings.length > 0) {
        const mapped = draft.world_settings.map((item: any, idx: number) =>
          makeCardFromPayload(
            {
              id: `world_card_${Date.now()}_${idx}`,
              title: item.name || `世界设定 ${idx + 1}`,
              hook: item.description || '',
              core_conflict: item.details || '',
              genre_tags: ['世界设定', item.category || 'other'],
              novelty_score: 75,
              feasibility_score: 84,
              mood: '中性',
              category: 'world',
            },
            cards.length + idx,
          )
        );
        setCards(prev => [...prev, ...mapped]);
      }

      if (resolvedIntent === 'plot' && Array.isArray(draft.plot_outline) && draft.plot_outline.length > 0) {
        const mapped = draft.plot_outline.map((item: any, idx: number) =>
          makeCardFromPayload(
            {
              id: `plot_card_${Date.now()}_${idx}`,
              title: item.title || `剧情节点 ${idx + 1}`,
              hook: item.summary || '',
              core_conflict: item.summary || '',
              genre_tags: ['情节推进'],
              novelty_score: 73,
              feasibility_score: 86,
              mood: '中性',
              category: 'plot',
            },
            cards.length + idx,
          )
        );
        setCards(prev => [...prev, ...mapped]);
      }

      if (resolvedIntent !== 'general') {
        setPendingTaskDraft({
          intent: resolvedIntent,
          draft,
          traceId,
        });
        setApplyStrategy('merge');
      }

      const assistantMsg: InspirationChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: `${reply}${hintLine}${warningLine}`,
      };
      setChatMessages(prev => [...prev, assistantMsg]);
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      const messageText = detail?.message || 'AI 对话失败';
      const hintText = detail?.hint;
      toast.error(hintText ? `${messageText}（${hintText}）` : messageText);

      const assistantMsg: InspirationChatMessage = {
        id: `a_err_${Date.now()}`,
        role: 'assistant',
        content: hintText ? `当前 AI 暂不可用：${messageText}\n建议：${hintText}` : `当前 AI 暂不可用：${messageText}`,
      };
      setChatMessages(prev => [...prev, assistantMsg]);
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleDailyDigest = async () => {
    if (!projectId || isLoadingDailyDigest) return;
    setIsLoadingDailyDigest(true);
    try {
      const response = await api.post('/inspiration/daily', {
        project_id: projectId,
        user_preferences: {
          tags: ['背景', '人物', '情节'],
          mode: 'board_daily',
        },
      });
      const payload = response.data || {};
      const ideas = payload.ideas || payload.inspirations || payload.suggestions || [];
      const summary = payload.summary || payload.message || '今日灵感已生成';
      const normalizedIdeas: string[] = Array.isArray(ideas)
        ? ideas.map((item: any) => typeof item === 'string' ? item : JSON.stringify(item, null, 2))
        : [JSON.stringify(payload, null, 2)];
      setDailyDigest({
        summary,
        ideas: normalizedIdeas.slice(0, 6),
        raw: payload,
      });
      toast.success('今日灵感已更新');
    } catch {
      toast.error('获取每日灵感失败');
    } finally {
      setIsLoadingDailyDigest(false);
    }
  };

  const handleApplyTaskDraft = async () => {
    if (!projectId || !pendingTaskDraft) return;

    try {
      const response = await api.post('/inspiration/chat/apply', {
        project_id: projectId,
        intent: pendingTaskDraft.intent,
        draft: pendingTaskDraft.draft,
        overwrite_strategy: applyStrategy,
        source_trace_id: pendingTaskDraft.traceId,
      });
      const synced = response.data?.synced || {};
      emitProjectSync({
        projectId,
        source: 'inspiration-task-apply',
        timestamp: Date.now(),
        changes: {
          worldSettings: synced.world_settings || 0,
          characters: synced.characters || 0,
          plotOutline: synced.plot_outline || 0,
        },
      });
      toast.success(`已写入资料：世界${synced.world_settings || 0}，人物${synced.characters || 0}，情节${synced.plot_outline || 0}`);
      setPendingTaskDraft(null);
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      const messageText = detail?.message || '写入资料失败';
      const hintText = detail?.hint;
      toast.error(hintText ? `${messageText}（${hintText}）` : messageText);
    }
  };

  const handleSummarizeToCards = async () => {
    if (!projectId) {
      toast.error('缺少项目ID');
      return;
    }
    if (chatMessages.length < 2) {
      toast.error('请先进行一轮对话');
      return;
    }

    setIsSummarizing(true);
    try {
      const response = await api.post('/inspiration/chat/summarize-to-cards', {
        project_id: projectId,
        conversation_history: chatMessages.map(item => ({ role: item.role, content: item.content })),
        card_count: 5,
      });

      const generated = (response.data?.cards || []).map((card: any, index: number) =>
        makeCardFromPayload(card, index)
      );

      if (generated.length === 0) {
        throw new Error('未返回卡片');
      }

      setCards(prev => [...prev, ...generated]);
      toast.success(`已从对话提炼 ${generated.length} 张卡片`);
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      const messageText = detail?.message || '对话提炼失败';
      const hintText = detail?.hint;
      toast.error(hintText ? `${messageText}（${hintText}）` : messageText);
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleConfirmAndSync = async (message: InspirationChatMessage) => {
    if (!projectId) {
      toast.error('缺少项目ID');
      return;
    }

    setSyncingMessageId(message.id);
    try {
      const response = await api.post('/inspiration/chat/confirm-sync', {
        project_id: projectId,
        message_content: message.content,
        conversation_history: chatMessages.map(item => ({ role: item.role, content: item.content })),
        card_count: 4,
      });

      const generated = (response.data?.cards || []).map((card: any, index: number) =>
        makeCardFromPayload(card, cards.length + index)
      );
      if (generated.length > 0) {
        setCards(prev => [...prev, ...generated]);
      }

      const synced = response.data?.synced || {};
      emitProjectSync({
        projectId,
        source: 'inspiration-confirm-sync',
        timestamp: Date.now(),
        changes: {
          worldSettings: synced.world_settings || 0,
          characters: synced.characters || 0,
          plotOutline: synced.plot_outline || 0,
        },
      });
      toast.success(
        `已同步：世界${synced.world_settings || 0}，人物${synced.characters || 0}，情节${synced.plot_outline || 0}`
      );
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      const messageText = detail?.message || '确认同步失败';
      const hintText = detail?.hint;
      toast.error(hintText ? `${messageText}（${hintText}）` : messageText);
    } finally {
      setSyncingMessageId(null);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-950">
      {/* 顶部工具栏 */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-gray-200">灵感广场</h1>
          <span className="text-sm text-gray-500">{cards.length} 张卡片</span>
          {selectedCards.length > 0 && (
            <span className="text-sm text-purple-400">
              已选 {selectedCards.length} 张
            </span>
          )}
        </div>
        
        <div className="flex items-center gap-3">
          {/* 连接模式提示 */}
          {drawingConnection && (
            <span className="text-sm text-yellow-400 flex items-center gap-1">
              <LinkIcon className="w-4 h-4" />
              点击另一张卡片建立连接
            </span>
          )}

          <button
            onClick={handleGenerateCards}
            disabled={isGenerating}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium transition-colors disabled:opacity-50"
          >
            <SparklesIcon className="w-4 h-4" />
            {isGenerating ? '生成中...' : 'AI生成灵感'}
          </button>

          <button
            onClick={handleDailyDigest}
            disabled={isLoadingDailyDigest}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-medium transition-colors disabled:opacity-50"
          >
            <LightBulbIcon className="w-4 h-4" />
            {isLoadingDailyDigest ? '刷新中...' : '每日灵感'}
          </button>

          {selectedCards.length >= 2 && (
            <button
              onClick={handleIncubateOutline}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-green-600 hover:bg-green-500 text-white text-sm font-medium transition-colors"
            >
              <LightBulbIcon className="w-4 h-4" />
              孵化大纲
            </button>
          )}

          <button
            onClick={() => setSelectedCards([])}
            className="px-4 py-2 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm transition-colors"
          >
            清除选择
          </button>
        </div>
      </div>

      <div className="flex-1 flex min-h-0">
      {/* 画布区域 */}
      <div
        ref={canvasRef}
        className="flex-1 relative overflow-hidden cursor-grab active:cursor-grabbing border-r border-gray-800"
        onMouseDown={handleCanvasDragStart}
        onMouseMove={(e) => {
          handleCanvasDrag(e);
          handleCardDrag(e);
        }}
        onMouseUp={() => {
          handleCanvasDragEnd();
          handleCardDragEnd();
        }}
        onMouseLeave={() => {
          handleCanvasDragEnd();
          handleCardDragEnd();
        }}
        style={{
          backgroundImage: 'radial-gradient(circle, #1f2937 1px, transparent 1px)',
          backgroundSize: '30px 30px',
        }}
      >
        <div
          style={{
            transform: `translate(${canvasOffset.x}px, ${canvasOffset.y}px) scale(${canvasScale})`,
            transformOrigin: '0 0',
            width: '100%',
            height: '100%',
          }}
        >
          <AnimatePresence>
            {cards.map(card => (
              <motion.div
                key={card.id}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className={cn(
                  'absolute w-64 rounded-xl overflow-hidden shadow-xl cursor-pointer',
                  'border-2 transition-all',
                  selectedCards.includes(card.id)
                    ? 'border-purple-500 shadow-purple-500/20'
                    : drawingConnection === card.id
                    ? 'border-yellow-500 shadow-yellow-500/20'
                    : 'border-gray-700 hover:border-gray-500',
                )}
                style={{
                  left: card.position.x,
                  top: card.position.y,
                  zIndex: draggedCard === card.id ? 1000 : 1,
                }}
                onMouseDown={(e) => handleCardDragStart(card.id, e)}
                onClick={() => {
                  if (drawingConnection) {
                    handleConnectCards(card.id);
                  } else {
                    setSelectedCards(prev =>
                      prev.includes(card.id)
                        ? prev.filter(id => id !== card.id)
                        : [...prev, card.id]
                    );
                  }
                }}
              >
                {/* 卡片颜色条 */}
                <div
                  className="h-2"
                  style={{ backgroundColor: card.color }}
                />

                <div className="p-4 bg-gray-900">
                  <h3 className="font-semibold text-gray-200 mb-2">{card.title}</h3>
                  <p className="text-sm text-gray-400 mb-3">{card.hook}</p>

                  <div className="flex flex-wrap gap-1 mb-3">
                    {card.genreTags.map(tag => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-full bg-gray-800 text-xs text-gray-400"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-between text-xs text-gray-600">
                    <span>新颖度: {card.noveltyScore}</span>
                    <span>可行性: {card.feasibilityScore}</span>
                    <span>{card.mood}</span>
                  </div>

                  {/* 连接线 */}
                  {card.connected.length > 0 && (
                    <div className="mt-2 text-xs text-purple-400">
                      已连接: {card.connected.length} 张卡片
                    </div>
                  )}
                </div>

                {/* 悬浮操作 */}
                <div className="absolute top-2 right-2 opacity-0 hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteCard(card.id);
                    }}
                    className="p-1 rounded bg-red-500/80 text-white hover:bg-red-500"
                  >
                    <TrashIcon className="w-3 h-3" />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {/* 空状态 */}
          {cards.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-500">
              <LightBulbIcon className="w-16 h-16 mb-4" />
              <p className="text-lg mb-2">灵感广场是空的</p>
              <p className="text-sm mb-6">点击"AI生成灵感"开始收集创意</p>
              <button
                onClick={handleGenerateCards}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm"
              >
                <SparklesIcon className="w-4 h-4" />
                生成灵感
              </button>
            </div>
          )}
        </div>

        {/* 缩放控制 */}
        <div className="absolute bottom-4 right-4 flex items-center gap-2 bg-gray-900/80 backdrop-blur rounded-lg p-2 border border-gray-700">
          <button
            onClick={() => setCanvasScale(prev => Math.max(0.25, prev - 0.25))}
            className="p-1 rounded hover:bg-gray-800 text-gray-400"
          >
            -
          </button>
          <span className="text-xs text-gray-400 w-12 text-center">
            {Math.round(canvasScale * 100)}%
          </span>
          <button
            onClick={() => setCanvasScale(prev => Math.min(2, prev + 0.25))}
            className="p-1 rounded hover:bg-gray-800 text-gray-400"
          >
            +
          </button>
          <button
            onClick={() => {
              setCanvasScale(1);
              setCanvasOffset({ x: 0, y: 0 });
            }}
            className="p-1 rounded hover:bg-gray-800 text-gray-400"
          >
            <ArrowsPointingOutIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 右侧共创对话 */}
      <div className="relative bg-gray-900/60 flex flex-col" style={{ width: chatPanelWidth }}>
        <div
          role="separator"
          aria-orientation="vertical"
          title="拖拽调整对话面板宽度"
          onMouseDown={(e) => {
            e.preventDefault();
            panelResizeStartXRef.current = e.clientX;
            panelResizeStartWidthRef.current = chatPanelWidth;
            setIsResizingChatPanel(true);
          }}
          className={cn(
            'absolute left-0 top-0 h-full w-1.5 -translate-x-1/2 cursor-col-resize bg-transparent transition-colors',
            isResizingChatPanel ? 'bg-purple-500/60' : 'hover:bg-purple-500/35'
          )}
        />
        <div className="px-4 py-3 border-b border-gray-800">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-200">AI 共创对话</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={handleSummarizeToCards}
                disabled={isSummarizing || isChatLoading}
                className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-xs disabled:opacity-50"
              >
                {isSummarizing ? '提炼中...' : '对话生成卡片'}
              </button>
              <div className="flex items-center gap-1 px-1 py-1 rounded bg-gray-800 border border-gray-700">
                <button
                  onClick={() => setChatPanelWidth((w) => Math.max(320, w - 40))}
                  className="px-1.5 py-0.5 text-xs text-gray-300"
                  title="缩小对话面板"
                >
                  -
                </button>
                <span className="text-[11px] text-gray-500 w-9 text-center">{chatPanelWidth}</span>
                <button
                  onClick={() => setChatPanelWidth((w) => Math.min(620, w + 40))}
                  className="px-1.5 py-0.5 text-xs text-gray-300"
                  title="放大对话面板"
                >
                  +
                </button>
              </div>
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-1">通过对话共创背景、人物与情节，再一键提炼到画布</p>
          <div className="mt-2">
            <label className="text-[11px] text-gray-500">任务类型</label>
            <select
              value={chatIntent}
              onChange={(e) => setChatIntent(e.target.value as InspirationTaskIntent)}
              className="mt-1 w-full rounded-md bg-gray-800 border border-gray-700 px-2 py-1 text-xs text-gray-200"
            >
              <option value="auto">自动识别</option>
              <option value="character">人物设定</option>
              <option value="world">世界设定</option>
              <option value="plot">情节推进</option>
              <option value="general">自由共创</option>
            </select>
          </div>
          {chatSyncState === 'failed' && (
            <div className="mt-2 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-200">
              对话历史暂未同步到项目库，将自动重试。建议暂时不要关闭页面。
            </div>
          )}
          <div className="flex flex-wrap gap-2 mt-3">
            {[
              '请帮我构建故事背景环境',
              '请给我三个关键人物设定',
              '请设计主线情节推进节点',
            ].map(prompt => (
              <button
                key={prompt}
                onClick={() => sendChatMessage(prompt)}
                className="px-2.5 py-1 rounded-full bg-gray-800 hover:bg-gray-700 text-xs text-gray-300"
              >
                {prompt}
              </button>
            ))}
          </div>
          {dailyDigest && (
            <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 space-y-2">
              <p className="text-xs text-amber-200">每日灵感：{dailyDigest.summary}</p>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {dailyDigest.ideas.map((idea, index) => (
                  <button
                    key={`digest_${index}`}
                    onClick={() => setChatInput(idea)}
                    className="w-full text-left text-xs text-gray-200 px-2 py-1 rounded bg-gray-800/70 hover:bg-gray-700"
                    title="点击填入输入框"
                  >
                    {idea}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {chatMessages.length === 0 ? (
            <div className="text-xs text-gray-500 leading-6">
              你可以先描述你想写的题材、时代、人物关系或冲突。AI 会和你来回讨论，再提炼成卡片。
            </div>
          ) : (
            chatMessages.map(msg => (
              <div key={msg.id}>
                <div
                  className={cn(
                    'rounded-lg px-3 py-2 text-sm whitespace-pre-wrap',
                    msg.role === 'user'
                      ? 'bg-purple-600/20 text-purple-100 border border-purple-500/30 ml-6'
                      : 'bg-gray-800 text-gray-200 border border-gray-700 mr-6'
                  )}
                >
                  {msg.content}
                </div>
                {msg.role === 'assistant' && (
                  <div className="mt-1 mr-6 flex justify-end">
                    <button
                      onClick={() => handleConfirmAndSync(msg)}
                      disabled={syncingMessageId === msg.id || isChatLoading || isSummarizing}
                      className="px-2.5 py-1 rounded-md bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs disabled:opacity-50"
                    >
                      {syncingMessageId === msg.id ? '同步中...' : '确认并同步到资料'}
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
          {isChatLoading && (
            <div className="text-xs text-gray-500">AI 思考中...</div>
          )}
        </div>

        <div className="p-4 border-t border-gray-800 space-y-2">
          <textarea
            value={chatInput}
            onChange={e => setChatInput(e.target.value)}
            rows={3}
            placeholder="输入你的创作想法，和 AI 一起打磨..."
            className="w-full min-h-[4.5rem] max-h-56 resize-y rounded-lg bg-gray-800 border border-gray-700 px-3 py-2 text-sm text-gray-200 outline-none focus:border-purple-500"
          />
          <button
            onClick={() => sendChatMessage(chatInput)}
            disabled={!chatInput.trim() || isChatLoading || isSummarizing}
            className="w-full py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm disabled:opacity-50"
          >
            发送
          </button>
          {pendingTaskDraft && (
            <div className="rounded-lg border border-gray-700 bg-gray-900/70 p-3 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-gray-300">草案预览与修订（{pendingTaskDraft.intent}）</p>
                <button
                  onClick={() => setPendingTaskDraft(null)}
                  className="text-[11px] px-2 py-1 rounded bg-gray-800 text-gray-300 hover:bg-gray-700"
                >
                  关闭草案
                </button>
              </div>

              <div>
                <label className="text-[11px] text-gray-500">写入策略</label>
                <select
                  value={applyStrategy}
                  onChange={(e) => setApplyStrategy(e.target.value as OverwriteStrategy)}
                  className="mt-1 w-full rounded-md bg-gray-800 border border-gray-700 px-2 py-1 text-xs text-gray-200"
                >
                  <option value="skip">skip（冲突跳过）</option>
                  <option value="merge">merge（冲突合并）</option>
                  <option value="replace">replace（冲突覆盖）</option>
                </select>
              </div>

              {pendingTaskDraft.intent === 'character' && (
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {(pendingTaskDraft.draft?.characters || []).map((item: any, index: number) => (
                    <div key={`char_${index}`} className="rounded border border-gray-700 p-2 space-y-1">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={item.name || ''}
                          onChange={(e) => updateDraftListItem('characters', index, 'name', e.target.value)}
                          placeholder="角色名"
                          className="rounded bg-gray-800 border border-gray-700 px-2 py-1 text-xs text-gray-200"
                        />
                        <input
                          value={item.role || ''}
                          onChange={(e) => updateDraftListItem('characters', index, 'role', e.target.value)}
                          placeholder="角色类型"
                          className="rounded bg-gray-800 border border-gray-700 px-2 py-1 text-xs text-gray-200"
                        />
                      </div>
                      <textarea
                        value={item.summary || ''}
                        onChange={(e) => updateDraftListItem('characters', index, 'summary', e.target.value)}
                        placeholder="角色摘要"
                        className="w-full rounded bg-gray-800 border border-gray-700 px-2 py-1 text-xs text-gray-200"
                        rows={2}
                      />
                      <div className="flex justify-end">
                        <button
                          onClick={() => removeDraftListItem('characters', index)}
                          className="text-[11px] px-2 py-1 rounded bg-red-600/80 text-white"
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    onClick={() => addDraftListItem('characters', { name: '', role: 'supporting', summary: '', traits: [], goal: '', conflict: '' })}
                    className="w-full text-[11px] px-2 py-1 rounded bg-gray-800 text-gray-300 hover:bg-gray-700"
                  >
                    + 新增人物条目
                  </button>
                </div>
              )}

              {pendingTaskDraft.intent === 'world' && (
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {(pendingTaskDraft.draft?.world_settings || []).map((item: any, index: number) => (
                    <div key={`world_${index}`} className="rounded border border-gray-700 p-2 space-y-1">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          value={item.name || ''}
                          onChange={(e) => updateDraftListItem('world_settings', index, 'name', e.target.value)}
                          placeholder="设定名"
                          className="rounded bg-gray-800 border border-gray-700 px-2 py-1 text-xs text-gray-200"
                        />
                        <input
                          value={item.category || ''}
                          onChange={(e) => updateDraftListItem('world_settings', index, 'category', e.target.value)}
                          placeholder="分类"
                          className="rounded bg-gray-800 border border-gray-700 px-2 py-1 text-xs text-gray-200"
                        />
                      </div>
                      <textarea
                        value={item.description || ''}
                        onChange={(e) => updateDraftListItem('world_settings', index, 'description', e.target.value)}
                        placeholder="描述"
                        className="w-full rounded bg-gray-800 border border-gray-700 px-2 py-1 text-xs text-gray-200"
                        rows={2}
                      />
                      <textarea
                        value={item.details || ''}
                        onChange={(e) => updateDraftListItem('world_settings', index, 'details', e.target.value)}
                        placeholder="细节"
                        className="w-full rounded bg-gray-800 border border-gray-700 px-2 py-1 text-xs text-gray-200"
                        rows={2}
                      />
                      <div className="flex justify-end">
                        <button
                          onClick={() => removeDraftListItem('world_settings', index)}
                          className="text-[11px] px-2 py-1 rounded bg-red-600/80 text-white"
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    onClick={() => addDraftListItem('world_settings', { name: '', category: 'other', description: '', details: '' })}
                    className="w-full text-[11px] px-2 py-1 rounded bg-gray-800 text-gray-300 hover:bg-gray-700"
                  >
                    + 新增世界设定条目
                  </button>
                </div>
              )}

              {pendingTaskDraft.intent === 'plot' && (
                <div className="space-y-2 max-h-52 overflow-y-auto">
                  {(pendingTaskDraft.draft?.plot_outline || []).map((item: any, index: number) => (
                    <div key={`plot_${index}`} className="rounded border border-gray-700 p-2 space-y-1">
                      <input
                        value={item.title || ''}
                        onChange={(e) => updateDraftListItem('plot_outline', index, 'title', e.target.value)}
                        placeholder="节点标题"
                        className="w-full rounded bg-gray-800 border border-gray-700 px-2 py-1 text-xs text-gray-200"
                      />
                      <textarea
                        value={item.summary || ''}
                        onChange={(e) => updateDraftListItem('plot_outline', index, 'summary', e.target.value)}
                        placeholder="节点摘要"
                        className="w-full rounded bg-gray-800 border border-gray-700 px-2 py-1 text-xs text-gray-200"
                        rows={2}
                      />
                      <div className="flex justify-end">
                        <button
                          onClick={() => removeDraftListItem('plot_outline', index)}
                          className="text-[11px] px-2 py-1 rounded bg-red-600/80 text-white"
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    onClick={() => addDraftListItem('plot_outline', { title: '', summary: '' })}
                    className="w-full text-[11px] px-2 py-1 rounded bg-gray-800 text-gray-300 hover:bg-gray-700"
                  >
                    + 新增情节节点条目
                  </button>
                </div>
              )}

              <button
                onClick={handleApplyTaskDraft}
                className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm"
              >
                确认写入资料（{pendingTaskDraft.intent}，{applyStrategy}）
              </button>
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
};