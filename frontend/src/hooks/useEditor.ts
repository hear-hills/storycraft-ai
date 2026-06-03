// frontend/src/hooks/useEditor.ts
// 增强版编辑器状态管理 - 支持富文本、历史记录、自动保存

import { create } from 'zustand';
import { api } from '@/services/api';

interface HistoryEntry {
  title: string;
  content: string;
  timestamp: number;
}

interface EditorState {
  // 当前编辑的章节
  currentChapterId: string | null;
  content: string;
  title: string;
  wordCount: number;
  isDirty: boolean;
  isSaving: boolean;
  lastSavedAt: string | null;

  // 富文本模式
  isRichText: boolean;

  // 选中文本
  selectedText: string;
  selectionStart: number;
  selectionEnd: number;

  // 历史记录（撤销/重做）
  history: HistoryEntry[];
  historyIndex: number;
  maxHistorySize: number;

  // 操作
  setContent: (content: string) => void;
  setTitle: (title: string) => void;
  setRichText: (enabled: boolean) => void;
  setSelectedText: (text: string, start: number, end: number) => void;
  openChapter: (chapterId: string, title: string, content: string) => void;
  saveContent: (projectId: string) => Promise<void>;
  clearEditor: () => void;
  insertText: (text: string, position: number) => void;

  // 历史记录操作
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  recordSnapshot: (title: string, content: string) => void;
}

function countWords(text: string): number {
  // 如果是HTML，先去除标签
  const plainText = text.replace(/<[^>]*>/g, '');
  // 中文字符 + 英文单词混合计数
  const chineseChars = (plainText.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g) || []).length;
  const englishWords = plainText
    .replace(/[\u4e00-\u9fff\u3400-\u4dbf]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(w => w.length > 0).length;
  return chineseChars + englishWords;
}

export const useEditor = create<EditorState>()((set, get) => ({
  currentChapterId: null,
  content: '',
  title: '',
  wordCount: 0,
  isDirty: false,
  isSaving: false,
  lastSavedAt: null,
  isRichText: false,
  selectedText: '',
  selectionStart: 0,
  selectionEnd: 0,
  history: [],
  historyIndex: -1,
  maxHistorySize: 80,

  setContent: (content: string) => {
    const state = get();
    set({
      content,
      wordCount: countWords(content),
      isDirty: true,
    });
  },

  setTitle: (title: string) => {
    set({ title, isDirty: true });
  },

  setRichText: (enabled: boolean) => {
    set({ isRichText: enabled });
  },

  setSelectedText: (text: string, start: number, end: number) => {
    set({ selectedText: text, selectionStart: start, selectionEnd: end });
  },

  openChapter: (chapterId: string, title: string, content: string) => {
    set({
      currentChapterId: chapterId,
      title,
      content,
      wordCount: countWords(content),
      isDirty: false,
      selectedText: '',
      selectionStart: 0,
      selectionEnd: 0,
      history: [{ title, content, timestamp: Date.now() }],
      historyIndex: 0,
    });
  },

  saveContent: async (projectId: string) => {
    const { currentChapterId, content, title, isDirty } = get();
    if (!isDirty || !currentChapterId) return;

    set({ isSaving: true });
    try {
      await api.put(`/projects/${projectId}/chapters/${currentChapterId}`, {
        title,
        content,
      });
      set({
        isDirty: false,
        isSaving: false,
        lastSavedAt: new Date().toISOString(),
      });
    } catch (error) {
      set({ isSaving: false });
      throw error;
    }
  },

  clearEditor: () => {
    set({
      currentChapterId: null,
      content: '',
      title: '',
      wordCount: 0,
      isDirty: false,
      isRichText: false,
      selectedText: '',
      selectionStart: 0,
      selectionEnd: 0,
      history: [],
      historyIndex: -1,
    });
  },

  insertText: (text: string, position: number) => {
    const { content } = get();
    const newContent = content.slice(0, position) + text + content.slice(position);
    set({
      content: newContent,
      wordCount: countWords(newContent),
      isDirty: true,
    });
  },

  // 记录历史快照
  recordSnapshot: (title: string, content: string) => {
    const state = get();
    const { history, historyIndex, maxHistorySize } = state;

    // 如果当前不是最新位置，截断历史
    const truncated = historyIndex >= 0 ? history.slice(0, historyIndex + 1) : [];
    const entry = { title, content, timestamp: Date.now() };

    // 避免重复记录相同内容
    const lastEntry = truncated[truncated.length - 1];
    if (lastEntry && lastEntry.title === title && lastEntry.content === content) {
      return;
    }

    const newHistory = [...truncated, entry];
    // 限制历史大小
    const trimmed = newHistory.length > maxHistorySize
      ? newHistory.slice(newHistory.length - maxHistorySize)
      : newHistory;

    set({
      history: trimmed,
      historyIndex: trimmed.length - 1,
    });
  },

  // 撤销
  undo: () => {
    const { historyIndex, history } = get();
    if (historyIndex <= 0) return;

    const target = history[historyIndex - 1];
    if (!target) return;

    set({
      title: target.title,
      content: target.content,
      wordCount: countWords(target.content),
      isDirty: true,
      historyIndex: historyIndex - 1,
    });
  },

  // 重做
  redo: () => {
    const { historyIndex, history } = get();
    if (historyIndex < 0 || historyIndex >= history.length - 1) return;

    const target = history[historyIndex + 1];
    if (!target) return;

    set({
      title: target.title,
      content: target.content,
      wordCount: countWords(target.content),
      isDirty: true,
      historyIndex: historyIndex + 1,
    });
  },

  canUndo: () => {
    const { historyIndex } = get();
    return historyIndex > 0;
  },

  canRedo: () => {
    const { historyIndex, history } = get();
    return historyIndex >= 0 && historyIndex < history.length - 1;
  },
}));
