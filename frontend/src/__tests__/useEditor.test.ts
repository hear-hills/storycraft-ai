// frontend/src/__tests__/useEditor.test.ts
// 编辑器状态管理测试

import { describe, it, expect, beforeEach } from 'vitest';
import { useEditor } from '@/hooks/useEditor';

describe('useEditor Store', () => {
  beforeEach(() => {
    // 重置 store 状态
    useEditor.setState({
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
    });
  });

  it('should initialize with default values', () => {
    const state = useEditor.getState();
    expect(state.currentChapterId).toBeNull();
    expect(state.content).toBe('');
    expect(state.title).toBe('');
    expect(state.wordCount).toBe(0);
    expect(state.isDirty).toBe(false);
    expect(state.isSaving).toBe(false);
    expect(state.isRichText).toBe(false);
  });

  it('should set content and update word count', () => {
    const { setContent } = useEditor.getState();
    setContent('Hello World 你好世界');
    
    const state = useEditor.getState();
    expect(state.content).toBe('Hello World 你好世界');
    expect(state.isDirty).toBe(true);
    expect(state.wordCount).toBeGreaterThan(0);
  });

  it('should set title', () => {
    const { setTitle } = useEditor.getState();
    setTitle('第一章');
    
    const state = useEditor.getState();
    expect(state.title).toBe('第一章');
    expect(state.isDirty).toBe(true);
  });

  it('should set rich text mode', () => {
    const { setRichText } = useEditor.getState();
    setRichText(true);
    
    expect(useEditor.getState().isRichText).toBe(true);
    
    setRichText(false);
    expect(useEditor.getState().isRichText).toBe(false);
  });

  it('should set selected text', () => {
    const { setSelectedText } = useEditor.getState();
    setSelectedText('selected text', 0, 13);
    
    const state = useEditor.getState();
    expect(state.selectedText).toBe('selected text');
    expect(state.selectionStart).toBe(0);
    expect(state.selectionEnd).toBe(13);
  });

  it('should open chapter and initialize history', () => {
    const { openChapter } = useEditor.getState();
    openChapter('ch_1', '第一章', '第一章内容');
    
    const state = useEditor.getState();
    expect(state.currentChapterId).toBe('ch_1');
    expect(state.title).toBe('第一章');
    expect(state.content).toBe('第一章内容');
    expect(state.isDirty).toBe(false);
    expect(state.history).toHaveLength(1);
    expect(state.historyIndex).toBe(0);
  });

  it('should clear editor', () => {
    // 先设置一些值
    useEditor.getState().openChapter('ch_1', '第一章', '内容');
    useEditor.getState().clearEditor();
    
    const state = useEditor.getState();
    expect(state.currentChapterId).toBeNull();
    expect(state.content).toBe('');
    expect(state.title).toBe('');
    expect(state.history).toHaveLength(0);
    expect(state.historyIndex).toBe(-1);
  });

  it('should insert text at position', () => {
    useEditor.getState().setContent('Hello World');
    useEditor.getState().insertText(' Beautiful', 5);
    
    expect(useEditor.getState().content).toBe('Hello Beautiful World');
    expect(useEditor.getState().isDirty).toBe(true);
  });

  it('should record history snapshots', () => {
    const { recordSnapshot } = useEditor.getState();
    
    recordSnapshot('第一章', '内容1');
    expect(useEditor.getState().history).toHaveLength(1);
    expect(useEditor.getState().historyIndex).toBe(0);
    
    recordSnapshot('第一章', '内容2');
    expect(useEditor.getState().history).toHaveLength(2);
    expect(useEditor.getState().historyIndex).toBe(1);
  });

  it('should not record duplicate history', () => {
    const { recordSnapshot } = useEditor.getState();
    
    recordSnapshot('第一章', '内容');
    recordSnapshot('第一章', '内容'); // 重复
    
    expect(useEditor.getState().history).toHaveLength(1);
  });

  it('should undo and redo', () => {
    const { setContent, recordSnapshot, undo, redo } = useEditor.getState();
    
    setContent('版本1');
    recordSnapshot('标题', '版本1');
    setContent('版本2');
    recordSnapshot('标题', '版本2');
    setContent('版本3');
    recordSnapshot('标题', '版本3');
    
    expect(useEditor.getState().historyIndex).toBe(2);
    
    // 撤销
    undo();
    expect(useEditor.getState().content).toBe('版本2');
    expect(useEditor.getState().historyIndex).toBe(1);
    
    // 再次撤销
    undo();
    expect(useEditor.getState().content).toBe('版本1');
    expect(useEditor.getState().historyIndex).toBe(0);
    
    // 重做
    redo();
    expect(useEditor.getState().content).toBe('版本2');
    expect(useEditor.getState().historyIndex).toBe(1);
  });

  it('should not undo when at beginning', () => {
    const { undo } = useEditor.getState();
    undo(); // 没有历史记录
    
    expect(useEditor.getState().historyIndex).toBe(-1);
  });

  it('should not redo when at end', () => {
    const { setContent, recordSnapshot, redo } = useEditor.getState();
    
    setContent('版本1');
    recordSnapshot('标题', '版本1');
    
    redo(); // 已经在最新位置
    
    expect(useEditor.getState().content).toBe('版本1');
  });

  it('should count words correctly', () => {
    const { setContent } = useEditor.getState();
    
    setContent('Hello World');
    expect(useEditor.getState().wordCount).toBe(2); // 2个英文单词
    
    setContent('你好世界');
    expect(useEditor.getState().wordCount).toBe(4); // 4个中文字
    
    setContent('Hello 你好 World 世界');
    expect(useEditor.getState().wordCount).toBe(6); // 2英文 + 4中文
  });

  it('should handle HTML content word count', () => {
    const { setContent } = useEditor.getState();
    
    setContent('<p>Hello World</p><h1>标题</h1>');
    const state = useEditor.getState();
    expect(state.wordCount).toBe(3); // 2英文 + 1中文
    expect(state.content).toBe('<p>Hello World</p><h1>标题</h1>');
  });
});
