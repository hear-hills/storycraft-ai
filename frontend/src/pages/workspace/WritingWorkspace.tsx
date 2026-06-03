// frontend/src/pages/workspace/WritingWorkspace.tsx

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useProjects } from '@/hooks/useProjects';
import { useAgentStream } from '@/hooks/useAgentStream';
import { useThrottledStream } from '@/hooks/useThrottledStream';
import { cn } from '@/lib/utils';
import { api } from '@/services/api';
import { toast } from 'react-hot-toast';
import { debounce } from '@/lib/utils';

import {
  PencilIcon,
  EyeIcon,
  DocumentTextIcon,
  SparklesIcon,
  Cog6ToothIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  XMarkIcon,
  CheckIcon,
  ArrowPathIcon,
  BookOpenIcon,
  ClockIcon,
  ChartBarIcon,
  UserGroupIcon,
  GlobeAltIcon,
  LightBulbIcon,
  HeartIcon,
  MusicalNoteIcon,
  ChatBubbleLeftRightIcon,
  PencilSquareIcon,
} from '@heroicons/react/24/outline';

import { StreamingChatContainer } from '@/components/agents/StreamingChatContainer';
import { ElementRadar } from '@/components/dashboard/ElementRadar';
import { RhythmColorBar } from '@/components/editor/RhythmColorBar';
import { GhostTextBlock } from '@/components/agents/sub-components/GhostTextBlock';

interface Chapter {
  id: string;
  title: string;
  content: string;
  summary?: string;
  notes?: string;
  chapterNumber: number;
  wordCount: number;
  status: string;
}

interface WritingAssistantMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface StyleWriterOption {
  id: string;
  name: string;
  emoji: string;
  style: string;
  positioning: string;
}

type RewriteMode = 'full' | 'selection';

interface LineDiffBlock {
  type: 'equal' | 'remove' | 'add';
  lines: string[];
}

export const WritingWorkspace: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const location = useLocation();
  const { currentProject } = useProjects();
  const normalizeId = (value?: string | null) => (value || '').replace(/-/g, '').toLowerCase();
  
  // 编辑器状态
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [currentChapter, setCurrentChapter] = useState<Chapter | null>(null);
  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [wordCount, setWordCount] = useState(0);
  const [chapterIntro, setChapterIntro] = useState('');
  const [isSaved, setIsSaved] = useState(true);
  const [isSavingNow, setIsSavingNow] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [assistantMessages, setAssistantMessages] = useState<WritingAssistantMessage[]>([]);
  const [assistantInput, setAssistantInput] = useState('');
  const [isAssistantWorking, setIsAssistantWorking] = useState(false);
  const [pendingRevisedContent, setPendingRevisedContent] = useState('');
  const [pendingOriginalContent, setPendingOriginalContent] = useState('');
  const [assistantSessions, setAssistantSessions] = useState<Record<string, WritingAssistantMessage[]>>({});
  const [rewriteMode, setRewriteMode] = useState<RewriteMode>('full');
  const [selectedTextForRewrite, setSelectedTextForRewrite] = useState('');
  const [styleWriters, setStyleWriters] = useState<StyleWriterOption[]>([]);
  const [selectedStyleWriterId, setSelectedStyleWriterId] = useState<string>('');
  const [historySnapshots, setHistorySnapshots] = useState<Array<{ title: string; content: string }>>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  
  // UI状态
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [rightPanelWidth, setRightPanelWidth] = useState(380);
  const [isResizingRightPanel, setIsResizingRightPanel] = useState(false);
  const [showElementPerspective, setShowElementPerspective] = useState(false);
  const [activeGuardian, setActiveGuardian] = useState<string | null>(null);
  const [ghostText, setGhostText] = useState<{
    text: string;
    visible: boolean;
    position: number;
  }>({ text: '', visible: false, position: 0 });
  
  // 编辑器引用
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const resizeStartXRef = useRef(0);
  const resizeStartWidthRef = useRef(380);
  const isRestoringHistoryRef = useRef(false);
  const isHydratingChapterRef = useRef(false);
  
  // Agent流
  const { sendMessage, isStreaming, currentGuardian } = useAgentStream({
    projectId: projectId || '',
  });

  // 单词计数
  useEffect(() => {
    const words = content.trim().split(/\s+/).filter(w => w.length > 0).length;
    setWordCount(words);
  }, [content]);

  const persistChapter = useCallback(async (chapterId: string, newContent: string, newTitle: string) => {
    if (!projectId) return;
    await api.post('/editor/chapter/save', {
      project_id: projectId,
      chapter_id: chapterId,
      title: newTitle,
      content: newContent,
      chapter_number: currentChapter?.chapterNumber || 1,
      volume_number: 1,
    });
  }, [projectId, currentChapter]);

  const saveNow = useCallback(async () => {
    if (!currentChapter) return;
    await persistChapter(currentChapter.id, content, title);
    setIsSaved(true);
    setLastSavedAt(new Date());
  }, [currentChapter, content, title, persistChapter]);

  const handleManualSave = useCallback(async () => {
    if (!currentChapter || isSavingNow) return;
    setIsSavingNow(true);
    try {
      await saveNow();
      toast.success('已保存');
    } catch {
      setIsSaved(false);
      toast.error('保存失败');
    } finally {
      setIsSavingNow(false);
    }
  }, [currentChapter, isSavingNow, saveNow]);

  // 自动保存
  const autoSave = useCallback(
    debounce(async (chapterId: string, newContent: string, newTitle: string) => {
      try {
        await persistChapter(chapterId, newContent, newTitle);
        setIsSaved(true);
        setLastSavedAt(new Date());
      } catch (error) {
        toast.error('自动保存失败');
        setIsSaved(false);
      }
    }, 2000),
    [persistChapter]
  );

  useEffect(() => {
    if (currentChapter) {
      if (isHydratingChapterRef.current) {
        return;
      }
      setIsSaved(false);
      autoSave(currentChapter.id, content, title);
    }
  }, [content, title, currentChapter, autoSave]);

  useEffect(() => {
    const flushOnExit = () => {
      if (!currentChapter || isSaved) return;
      void saveNow().catch(() => {
        setIsSaved(false);
      });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushOnExit();
      }
    };

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!currentChapter || isSaved) return;
      flushOnExit();
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('pagehide', flushOnExit);
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      flushOnExit();
      window.removeEventListener('pagehide', flushOnExit);
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [currentChapter, isSaved, saveNow]);

  const recordHistorySnapshot = useCallback((nextTitle: string, nextContent: string) => {
    if (isRestoringHistoryRef.current) return;
    setHistorySnapshots((prev) => {
      const current = historyIndex >= 0 ? prev[historyIndex] : null;
      if (current && current.title === nextTitle && current.content === nextContent) {
        return prev;
      }
      const truncated = historyIndex >= 0 ? prev.slice(0, historyIndex + 1) : [];
      const merged = [...truncated, { title: nextTitle, content: nextContent }];
      const next = merged.length > 80 ? merged.slice(merged.length - 80) : merged;
      setHistoryIndex(next.length - 1);
      return next;
    });
  }, [historyIndex]);

  const handleUndoEdit = useCallback(() => {
    if (historyIndex <= 0) return;
    const target = historySnapshots[historyIndex - 1];
    if (!target) return;
    isRestoringHistoryRef.current = true;
    setTitle(target.title);
    setContent(target.content);
    setHistoryIndex(historyIndex - 1);
    setIsSaved(false);
    setTimeout(() => {
      isRestoringHistoryRef.current = false;
    }, 0);
  }, [historyIndex, historySnapshots]);

  const handleRedoEdit = useCallback(() => {
    if (historyIndex < 0 || historyIndex >= historySnapshots.length - 1) return;
    const target = historySnapshots[historyIndex + 1];
    if (!target) return;
    isRestoringHistoryRef.current = true;
    setTitle(target.title);
    setContent(target.content);
    setHistoryIndex(historyIndex + 1);
    setIsSaved(false);
    setTimeout(() => {
      isRestoringHistoryRef.current = false;
    }, 0);
  }, [historyIndex, historySnapshots]);

  useEffect(() => {
    const loadStyleWriters = async () => {
      try {
        const response = await api.get('/chat/style-writers');
        const writers = Array.isArray(response.data) ? response.data : [];
        setStyleWriters(writers);
      } catch {
        setStyleWriters([]);
      }
    };

    loadStyleWriters();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const raw = window.localStorage.getItem('storycraft:writing-right-panel-width');
    const parsed = raw ? Number(raw) : NaN;
    if (!Number.isNaN(parsed)) {
      setRightPanelWidth(Math.min(620, Math.max(300, parsed)));
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem('storycraft:writing-right-panel-width', String(rightPanelWidth));
  }, [rightPanelWidth]);

  useEffect(() => {
    if (!isResizingRightPanel) return;

    const onMouseMove = (event: MouseEvent) => {
      const delta = resizeStartXRef.current - event.clientX;
      const nextWidth = Math.min(620, Math.max(300, resizeStartWidthRef.current + delta));
      setRightPanelWidth(nextWidth);
    };

    const onMouseUp = () => {
      setIsResizingRightPanel(false);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [isResizingRightPanel]);

  // 键盘快捷键
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+S 保存
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (currentChapter) {
          void handleManualSave();
        }
      }

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndoEdit();
      }

      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        e.preventDefault();
        handleRedoEdit();
      }
      
      // Tab 采纳幽灵文本
      if (e.key === 'Tab' && ghostText.visible) {
        e.preventDefault();
        adoptGhostText();
      }
      
      // Esc 丢弃幽灵文本
      if (e.key === 'Escape' && ghostText.visible) {
        e.preventDefault();
        setGhostText({ text: '', visible: false, position: 0 });
      }
      
      // Ctrl+Shift+P 打开命令面板
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'P') {
        e.preventDefault();
        toast('AI命令面板即将上线，当前可在右侧助手区对话');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [ghostText, currentChapter, handleManualSave, handleUndoEdit, handleRedoEdit]);

  const adoptGhostText = () => {
    if (!ghostText.visible || !editorRef.current) return;
    
    const before = content.slice(0, ghostText.position);
    const after = content.slice(ghostText.position);
    const newContent = before + ghostText.text + after;
    
    setContent(newContent);
    setGhostText({ text: '', visible: false, position: 0 });
    
    // 聚焦编辑器
    editorRef.current.focus();
    const newPosition = ghostText.position + ghostText.text.length;
    editorRef.current.setSelectionRange(newPosition, newPosition);
  };

  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextContent = e.target.value;
    setContent(nextContent);
    recordHistorySnapshot(title, nextContent);
  };

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTitle = e.target.value;
    setTitle(nextTitle);
    recordHistorySnapshot(nextTitle, content);
  };

  const captureSelection = useCallback(() => {
    const input = editorRef.current;
    if (!input) return;
    const start = input.selectionStart || 0;
    const end = input.selectionEnd || 0;
    if (end > start) {
      setSelectedTextForRewrite(content.slice(start, end));
    } else {
      setSelectedTextForRewrite('');
    }
  }, [content]);

  const handleAISuggestion = (suggestion: string) => {
    if (!editorRef.current) return;
    const cursorPos = editorRef.current.selectionStart;
    setGhostText({
      text: suggestion,
      visible: true,
      position: cursorPos,
    });
  };

  useEffect(() => {
    const loadChapters = async () => {
      if (!projectId) return;
      try {
        const response = await api.get(`/editor/project/${projectId}/chapters`);
        const items = (response.data?.chapters || []).map((chapter: any) => ({
          id: chapter.id,
          title: chapter.title,
          content: '',
          summary: chapter.summary || '',
          notes: chapter.notes || '',
          chapterNumber: chapter.chapter_number,
          wordCount: chapter.word_count || 0,
          status: chapter.status || 'draft',
        }));
        setChapters(items);
        if (items.length > 0) {
          const preferredChapterIdFromState = (location.state as { preferredChapterId?: string } | null)?.preferredChapterId || '';
          const preferredChapterIdFromStorage = localStorage.getItem(`storycraft:lastSavedChapter:${projectId}`) || '';
          const preferredChapterId = preferredChapterIdFromState || preferredChapterIdFromStorage;
          const preferredChapter = preferredChapterId
            ? items.find((item: Chapter) => normalizeId(item.id) === normalizeId(preferredChapterId))
            : null;
          setCurrentChapter(preferredChapter || items[0]);
          if (preferredChapter && preferredChapterIdFromStorage) {
            localStorage.removeItem(`storycraft:lastSavedChapter:${projectId}`);
          }
        }
      } catch {
        toast.error('加载章节失败');
      }
    };

    loadChapters();
  }, [projectId, location.state]);

  useEffect(() => {
    const loadChapterContent = async () => {
      if (!currentChapter?.id) return;
      isHydratingChapterRef.current = true;
      try {
        const response = await api.get(`/editor/chapter/${currentChapter.id}`);
        const chapter = response.data;
        setTitle(chapter.title || '');
        setContent(chapter.content || '');
        setChapterIntro(chapter.summary || chapter.notes || '');
        setAssistantSessions(prev => {
          if (prev[currentChapter.id]) return prev;
          return {
            ...prev,
            [currentChapter.id]: [
              {
                role: 'assistant',
                content: '我已读取本章节信息。你可以让我扩写、精简、改语气，或按大纲重写某一段。',
              },
            ],
          };
        });
        setPendingRevisedContent('');
        setHistorySnapshots([{ title: chapter.title || '', content: chapter.content || '' }]);
        setHistoryIndex(0);
        setIsSaved(true);
      } catch {
        setTitle(currentChapter.title || '');
        setContent(currentChapter.content || '');
        setChapterIntro(currentChapter.summary || currentChapter.notes || '');
        setHistorySnapshots([{ title: currentChapter.title || '', content: currentChapter.content || '' }]);
        setHistoryIndex(0);
        setIsSaved(true);
      } finally {
        // Skip autosave while loading chapter content to avoid writing placeholder/empty content.
        isHydratingChapterRef.current = false;
      }
    };

    loadChapterContent();
  }, [currentChapter?.id]);

  const handleCreateChapter = async () => {
    if (!projectId) return;

    if (currentChapter && !isSaved) {
      try {
        await saveNow();
      } catch {
        toast.error('当前章节自动保存失败，请稍后重试');
        return;
      }
    }

    const nextNumber = chapters.length + 1;
    const draftTitle = `第${nextNumber}章`;
    try {
      const response = await api.post('/editor/chapter/save', {
        project_id: projectId,
        title: draftTitle,
        content: '',
        chapter_number: nextNumber,
        volume_number: 1,
      });

      const newChapter: Chapter = {
        id: response.data?.chapter_id || Date.now().toString(),
        title: draftTitle,
        content: '',
        chapterNumber: nextNumber,
        wordCount: 0,
        status: 'draft',
      };

      setChapters((prev) => [...prev, newChapter]);
      setCurrentChapter(newChapter);
      setTitle(newChapter.title);
      setContent('');
      toast.success('已新建章节');
    } catch {
      toast.error('新建章节失败');
    }
  };

  const handleSelectChapter = async (chapter: Chapter) => {
    if (currentChapter?.id === chapter.id) return;
    if (currentChapter && !isSaved) {
      try {
        await saveNow();
      } catch {
        toast.error('切换章节前自动保存失败，请先处理后再切换');
        return;
      }
    }
    setCurrentChapter(chapter);
  };

  const handleAssistantSend = async () => {
    if (!projectId || !currentChapter || !assistantInput.trim()) return;

    const sourceSnapshot = content;
    const chapterSession = assistantSessions[currentChapter.id] || [];
    const userMessage = assistantInput.trim();
    setAssistantInput('');
    const nextMessages = [...chapterSession, { role: 'user' as const, content: userMessage }];
    setAssistantSessions(prev => ({ ...prev, [currentChapter.id]: nextMessages }));
    setIsAssistantWorking(true);

    try {
      const response = await api.post(`/editor/chapter/${currentChapter.id}/assistant`, {
        project_id: projectId,
        instruction: userMessage,
        content,
        rewrite_mode: rewriteMode,
        style_writer_id: selectedStyleWriterId || null,
        selected_text: rewriteMode === 'selection' ? selectedTextForRewrite : '',
        conversation_history: nextMessages,
      });

      const reply = response.data?.assistant_reply || '已生成建议改写文本。';
      const revised = response.data?.revised_content || '';

      setAssistantSessions(prev => ({
        ...prev,
        [currentChapter.id]: [...nextMessages, { role: 'assistant', content: reply }],
      }));
      setPendingOriginalContent(sourceSnapshot);
      setPendingRevisedContent(revised);
      toast.success('AI 已生成改写内容，可一键应用');
    } catch {
      toast.error('写作助手请求失败');
    } finally {
      setIsAssistantWorking(false);
    }
  };

  const applyRevisedContent = () => {
    if (!pendingRevisedContent) return;
    setContent(pendingRevisedContent);
    setPendingOriginalContent('');
    setPendingRevisedContent('');
    toast.success('已应用AI改写');
  };

  const buildLineDiffBlocks = useCallback((originalText: string, revisedText: string): LineDiffBlock[] => {
    const a = (originalText || '').split('\n');
    const b = (revisedText || '').split('\n');

    if (a.length * b.length > 40000) {
      // Fallback for very long chapters to avoid expensive LCS memory/time.
      return [
        { type: 'remove', lines: a },
        { type: 'add', lines: b },
      ];
    }

    const n = a.length;
    const m = b.length;
    const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));

    for (let i = n - 1; i >= 0; i -= 1) {
      for (let j = m - 1; j >= 0; j -= 1) {
        if (a[i] === b[j]) {
          dp[i][j] = dp[i + 1][j + 1] + 1;
        } else {
          dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }
    }

    const blocks: LineDiffBlock[] = [];
    const pushLine = (type: 'equal' | 'remove' | 'add', line: string) => {
      const last = blocks[blocks.length - 1];
      if (last && last.type === type) {
        last.lines.push(line);
      } else {
        blocks.push({ type, lines: [line] });
      }
    };

    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        pushLine('equal', a[i]);
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        pushLine('remove', a[i]);
        i += 1;
      } else {
        pushLine('add', b[j]);
        j += 1;
      }
    }
    while (i < n) {
      pushLine('remove', a[i]);
      i += 1;
    }
    while (j < m) {
      pushLine('add', b[j]);
      j += 1;
    }

    return blocks;
  }, []);

  const lineDiffBlocks = buildLineDiffBlocks(pendingOriginalContent, pendingRevisedContent);

  useEffect(() => {
    if (!currentChapter) {
      setAssistantMessages([]);
      return;
    }
    setAssistantMessages(assistantSessions[currentChapter.id] || []);
  }, [currentChapter, assistantSessions]);

  const guardians = [
    { id: 'character', name: '人物塑造师', emoji: '👤', color: '#4A90D9' },
    { id: 'plot', name: '情节架构师', emoji: '🎬', color: '#E67E22' },
    { id: 'world', name: '世界构建师', emoji: '🌍', color: '#27AE60' },
    { id: 'theme', name: '主题深化师', emoji: '💡', color: '#8E44AD' },
    { id: 'emotion', name: '情感调控师', emoji: '🔴', color: '#E74C3C' },
    { id: 'rhythm', name: '节奏指挥家', emoji: '⏱️', color: '#F39C12' },
    { id: 'dialogue', name: '对白雕刻师', emoji: '🩵', color: '#1ABC9C' },
    { id: 'language', name: '语言炼金师', emoji: '✍️', color: '#95A5A6' },
  ];

  return (
    <div className="flex h-full bg-gray-950">
      {/* 左侧面板：章节导航 */}
      <AnimatePresence>
        {showLeftPanel && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 260, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            className="border-r border-gray-800 bg-gray-900/50 overflow-hidden flex-shrink-0"
          >
            <div className="p-4 h-full flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-gray-300">章节列表</h3>
                <button
                  onClick={handleCreateChapter}
                  className="p-1 rounded hover:bg-gray-800 text-gray-400"
                >
                  <SparklesIcon className="w-4 h-4" />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto space-y-1">
                {chapters.map((chapter) => (
                  <button
                    key={chapter.id}
                    onClick={() => {
                      void handleSelectChapter(chapter);
                    }}
                    className={cn(
                      'w-full text-left px-3 py-2 rounded-lg text-sm transition-colors',
                      currentChapter?.id === chapter.id
                        ? 'bg-purple-600/20 text-purple-400'
                        : 'text-gray-400 hover:text-gray-200 hover:bg-gray-800'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span>第{chapter.chapterNumber}章</span>
                      <span className="text-xs text-gray-600">
                        {chapter.wordCount}字
                      </span>
                    </div>
                    <p className="text-xs truncate mt-0.5">{chapter.title}</p>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 中央：编辑器 */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* 编辑器工具栏 */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-gray-800 bg-gray-900/50">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowLeftPanel(!showLeftPanel)}
              className="p-1.5 rounded hover:bg-gray-800 text-gray-400"
            >
              {showLeftPanel ? <ChevronLeftIcon className="w-4 h-4" /> : <ChevronRightIcon className="w-4 h-4" />}
            </button>
            
            <input
              type="text"
              value={title}
              onChange={handleTitleChange}
              placeholder="章节标题..."
              className="bg-transparent text-gray-200 text-lg font-medium focus:outline-none placeholder-gray-600"
            />
          </div>

          <div className="flex items-center gap-2">
            {/* 保存状态 */}
            <span className="text-xs text-gray-500">
              {isSaved ? '已保存' : '未保存'} · {wordCount}字
            </span>

            <button
              onClick={() => {
                void handleManualSave();
              }}
              disabled={!currentChapter || isSavingNow}
              className="px-3 py-1 rounded bg-emerald-600 text-xs text-white hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed"
              title="保存到数据库"
            >
              {isSavingNow ? '保存中...' : '保存'}
            </button>

            <button
              onClick={handleUndoEdit}
              disabled={historyIndex <= 0}
              className="px-2 py-1 rounded bg-gray-800 text-xs text-gray-300 hover:bg-gray-700 disabled:opacity-50"
              title="回退"
            >
              回退
            </button>

            <button
              onClick={handleRedoEdit}
              disabled={historyIndex < 0 || historyIndex >= historySnapshots.length - 1}
              className="px-2 py-1 rounded bg-gray-800 text-xs text-gray-300 hover:bg-gray-700 disabled:opacity-50"
              title="重做"
            >
              重做
            </button>

            {/* 要素透视切换 */}
            <button
              onClick={() => setShowElementPerspective(!showElementPerspective)}
              className={cn(
                'p-1.5 rounded hover:bg-gray-800 transition-colors',
                showElementPerspective ? 'text-purple-400' : 'text-gray-400'
              )}
              title="要素透视"
            >
              <EyeIcon className="w-4 h-4" />
            </button>

            {/* 专注模式 */}
            <button className="p-1.5 rounded hover:bg-gray-800 text-gray-400" title="专注模式">
              <BookOpenIcon className="w-4 h-4" />
            </button>

            {/* 设置 */}
            <button className="p-1.5 rounded hover:bg-gray-800 text-gray-400" title="编辑器设置">
              <Cog6ToothIcon className="w-4 h-4" />
            </button>

            <button
              onClick={() => setShowRightPanel(!showRightPanel)}
              className="p-1.5 rounded hover:bg-gray-800 text-gray-400"
            >
              {showRightPanel ? <ChevronRightIcon className="w-4 h-4" /> : <ChevronLeftIcon className="w-4 h-4" />}
            </button>
            {showRightPanel && (
              <div className="flex items-center gap-1 ml-1 px-1 py-1 rounded bg-gray-800/70 border border-gray-700">
                <button
                  onClick={() => setRightPanelWidth((w) => Math.max(320, w - 40))}
                  className="px-1.5 py-0.5 text-xs text-gray-300 hover:text-white"
                  title="缩小右侧面板"
                >
                  -
                </button>
                <span className="text-[11px] text-gray-500 w-9 text-center">{rightPanelWidth}</span>
                <button
                  onClick={() => setRightPanelWidth((w) => Math.min(620, w + 40))}
                  className="px-1.5 py-0.5 text-xs text-gray-300 hover:text-white"
                  title="放大右侧面板"
                >
                  +
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 编辑器主体 */}
        <div className="flex-1 relative overflow-hidden">
          {chapterIntro && (
            <div className="mx-6 mt-4 mb-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 text-sm text-indigo-100">
              <p className="text-xs text-indigo-200/80 mb-1">章节内容介绍</p>
              <p>{chapterIntro}</p>
            </div>
          )}

          {/* 要素透视色条 */}
          {showElementPerspective && (
            <RhythmColorBar content={content} />
          )}

          {/* 文本编辑器 */}
          <textarea
            ref={editorRef}
            value={content}
            onChange={handleContentChange}
            onMouseUp={captureSelection}
            onKeyUp={captureSelection}
            placeholder="开始写作... (Ctrl+Shift+P 召唤AI助手)"
            className="w-full h-full min-h-[320px] bg-transparent text-gray-200 p-8 resize-y focus:outline-none placeholder-gray-600 leading-relaxed text-lg font-serif"
            style={{ lineHeight: '2' }}
          />

          {/* 幽灵文本 */}
          <AnimatePresence>
            {ghostText.visible && (
              <GhostTextBlock
                text={ghostText.text}
                onAdopt={adoptGhostText}
                onDiscard={() => setGhostText({ text: '', visible: false, position: 0 })}
              />
            )}
          </AnimatePresence>
        </div>

        {/* 底部状态栏 */}
        <div className="flex items-center justify-between px-4 py-1.5 border-t border-gray-800 bg-gray-900/50 text-xs text-gray-500">
          <div className="flex items-center gap-4">
            <span>字数: {wordCount}</span>
            <span>段落: {content.split('\n\n').length}</span>
            <span>行数: {content.split('\n').length}</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <ClockIcon className="w-3 h-3" />
              {lastSavedAt ? `上次保存: ${lastSavedAt.toLocaleTimeString()}` : '未保存'}
            </span>
            {currentGuardian && (
              <span className="flex items-center gap-1 text-purple-400">
                <SparklesIcon className="w-3 h-3" />
                {currentGuardian.name} 工作中
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 右侧面板：AI助手 */}
      <AnimatePresence>
        {showRightPanel && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: rightPanelWidth, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            className="relative border-l border-gray-800 bg-gray-900/50 overflow-hidden flex-shrink-0"
          >
            <div
              role="separator"
              aria-orientation="vertical"
              title="拖拽调整右侧面板宽度"
              onMouseDown={(e) => {
                e.preventDefault();
                resizeStartXRef.current = e.clientX;
                resizeStartWidthRef.current = rightPanelWidth;
                setIsResizingRightPanel(true);
              }}
              className={cn(
                'absolute left-0 top-0 h-full w-1.5 -translate-x-1/2 cursor-col-resize bg-transparent transition-colors',
                isResizingRightPanel ? 'bg-purple-500/60' : 'hover:bg-purple-500/35'
              )}
            />
            <div className="h-full flex flex-col">
              {/* 守护者标签切换 */}
              <div className="flex items-center gap-1 p-2 border-b border-gray-800 overflow-x-auto">
                {guardians.map((guardian) => (
                  <button
                    key={guardian.id}
                    onClick={() => setActiveGuardian(
                      activeGuardian === guardian.id ? null : guardian.id
                    )}
                    className={cn(
                      'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs whitespace-nowrap transition-colors',
                      activeGuardian === guardian.id
                        ? 'bg-gray-700 text-gray-200'
                        : 'text-gray-500 hover:text-gray-300 hover:bg-gray-800'
                    )}
                    title={guardian.name}
                  >
                    <span>{guardian.emoji}</span>
                    <span className="hidden xl:inline">{guardian.name}</span>
                  </button>
                ))}
              </div>

              {/* AI对话区域 */}
              <div className="flex-1 overflow-hidden">
                <StreamingChatContainer projectId={projectId || ''} />
              </div>

              <div className="border-t border-gray-800 p-3 space-y-2">
                <h4 className="text-xs font-semibold text-gray-300">AI写作助手（修改/扩写）</h4>
                <div className="space-y-1">
                  <label className="text-xs text-gray-400">风格作家（10位）</label>
                  <div className="overflow-x-auto pb-1">
                    <div className="flex items-center gap-1 min-w-max">
                      <button
                        onClick={() => setSelectedStyleWriterId('')}
                        className={cn(
                          'px-2 py-1 rounded text-xs border transition-colors whitespace-nowrap',
                          !selectedStyleWriterId
                            ? 'bg-purple-600/30 text-purple-200 border-purple-500/30'
                            : 'bg-gray-800 text-gray-400 border-gray-700 hover:bg-gray-700'
                        )}
                      >
                        默认
                      </button>
                      {styleWriters.map((writer) => (
                        <button
                          key={writer.id}
                          onClick={() => setSelectedStyleWriterId(writer.id)}
                          className={cn(
                            'px-2 py-1 rounded text-xs border transition-colors whitespace-nowrap',
                            selectedStyleWriterId === writer.id
                              ? 'bg-purple-600/30 text-purple-200 border-purple-500/30'
                              : 'bg-gray-800 text-gray-400 border-gray-700 hover:bg-gray-700'
                          )}
                          title={`${writer.name} · ${writer.style}`}
                        >
                          {`${writer.emoji} ${writer.name}`}
                        </button>
                      ))}
                    </div>
                  </div>
                  {selectedStyleWriterId ? (
                    <p className="text-[11px] text-gray-500">
                      {styleWriters.find((writer) => writer.id === selectedStyleWriterId)?.positioning}
                    </p>
                  ) : (
                    <p className="text-[11px] text-gray-500">默认写作助手，不强制指定风格作家。</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setRewriteMode('full')}
                    className={cn(
                      'px-2 py-1 rounded text-xs',
                      rewriteMode === 'full'
                        ? 'bg-purple-600/30 text-purple-200 border border-purple-500/30'
                        : 'bg-gray-800 text-gray-400'
                    )}
                  >
                    全文改写
                  </button>
                  <button
                    onClick={() => setRewriteMode('selection')}
                    className={cn(
                      'px-2 py-1 rounded text-xs',
                      rewriteMode === 'selection'
                        ? 'bg-purple-600/30 text-purple-200 border border-purple-500/30'
                        : 'bg-gray-800 text-gray-400'
                    )}
                  >
                    局部段落改写
                  </button>
                </div>
                {rewriteMode === 'selection' && (
                  <div className="text-xs text-gray-500 rounded bg-gray-800/60 border border-gray-700 px-2 py-1">
                    {selectedTextForRewrite
                      ? `已选中 ${selectedTextForRewrite.length} 字，将仅改写选中片段。`
                      : '请先在左侧写作区选中要改写的段落。'}
                  </div>
                )}
                <div className="max-h-40 overflow-y-auto space-y-2">
                  {assistantMessages.map((msg, index) => (
                    <div
                      key={`${msg.role}_${index}`}
                      className={cn(
                        'text-xs rounded-lg px-2 py-1.5 whitespace-pre-wrap',
                        msg.role === 'user'
                          ? 'bg-purple-600/25 text-purple-100 border border-purple-500/30'
                          : 'bg-gray-800 text-gray-200 border border-gray-700'
                      )}
                    >
                      {msg.content}
                    </div>
                  ))}
                </div>

                <textarea
                  value={assistantInput}
                  onChange={(e) => setAssistantInput(e.target.value)}
                  placeholder="例如：把这段扩写到800字，并强化压迫感"
                  className="w-full min-h-[4rem] max-h-56 resize-y rounded-lg bg-gray-800 border border-gray-700 p-2 text-xs text-gray-200"
                />
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleAssistantSend}
                      disabled={
                        isAssistantWorking
                        || !assistantInput.trim()
                        || (rewriteMode === 'selection' && !selectedTextForRewrite)
                      }
                    className="px-2.5 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs disabled:opacity-50"
                  >
                    {isAssistantWorking ? '处理中...' : '发送指令'}
                  </button>
                  {pendingRevisedContent && (
                    <>
                      <button
                        onClick={applyRevisedContent}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                      >
                        应用改写
                      </button>
                      <button
                        onClick={() => {
                          setPendingOriginalContent('');
                          setPendingRevisedContent('');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-gray-700 hover:bg-gray-600 text-gray-200 text-xs"
                      >
                        放弃改写
                      </button>
                    </>
                  )}
                </div>

                {pendingRevisedContent && (
                  <div className="rounded-lg bg-gray-800/70 border border-gray-700 p-2 text-xs text-gray-300 space-y-2">
                    <p className="text-gray-400">逐行块级差异预览（应用前）</p>
                    <div className="max-h-56 overflow-y-auto rounded bg-gray-900/70 border border-gray-700">
                      {lineDiffBlocks.map((block, blockIndex) => (
                        <div
                          key={`diff_block_${blockIndex}`}
                          className={cn(
                            'border-b border-gray-800/60',
                            block.type === 'remove' && 'bg-red-500/10',
                            block.type === 'add' && 'bg-emerald-500/10',
                            block.type === 'equal' && 'bg-transparent'
                          )}
                        >
                          {block.lines.slice(0, 18).map((line, lineIndex) => (
                            <div
                              key={`line_${blockIndex}_${lineIndex}`}
                              className="grid grid-cols-[18px_1fr] gap-2 px-2 py-1 whitespace-pre-wrap"
                            >
                              <span className={cn(
                                'text-[10px] mt-0.5',
                                block.type === 'remove' && 'text-red-300',
                                block.type === 'add' && 'text-emerald-300',
                                block.type === 'equal' && 'text-gray-500'
                              )}>
                                {block.type === 'remove' ? '-' : block.type === 'add' ? '+' : ' '}
                              </span>
                              <span className={cn(
                                'text-[11px]',
                                block.type === 'remove' && 'text-red-100',
                                block.type === 'add' && 'text-emerald-100',
                                block.type === 'equal' && 'text-gray-400'
                              )}>
                                {line || ' '}
                              </span>
                            </div>
                          ))}
                          {block.lines.length > 18 && (
                            <p className="px-2 pb-1 text-[10px] text-gray-500">
                              ... 省略 {block.lines.length - 18} 行
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* 要素雷达图（底部） */}
              <div className="p-3 border-t border-gray-800">
                <ElementRadar chapterContent={content} compact />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};