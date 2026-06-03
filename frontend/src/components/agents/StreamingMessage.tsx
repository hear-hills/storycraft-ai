import React, { useState } from 'react';
import { cn } from '@/lib/utils';

type StreamPhase =
  | 'idle'
  | 'analyzing'
  | 'routing'
  | 'guardian_thinking'
  | 'streaming'
  | 'generating_card'
  | 'complete'
  | 'error';

interface StreamingMessageProps {
  messageId: string;
  phase: StreamPhase;
  guardian?: {
    name: string;
    element: string;
    emoji: string;
    color: string;
  };
  content: string;
  metadata?: {
    tokens?: number;
    responseTime?: number;
    confidence?: number;
  };
  cardData?: any;
  isLastMessage: boolean;
  onRetry?: () => void;
  onCopy?: () => void;
  onAdopt?: (content: string) => void;
  onDiscard?: () => void;
  onEdit?: (content: string) => void;
  onAutoApply?: (
    target: 'auto' | 'character' | 'world' | 'plot',
    strategy: 'skip' | 'merge' | 'replace'
  ) => Promise<{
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
  }>;
}

export const StreamingMessage: React.FC<StreamingMessageProps> = ({
  phase,
  guardian,
  content,
  metadata,
  onRetry,
  onCopy,
  onAutoApply,
}) => {
  const [strategy, setStrategy] = useState<'skip' | 'merge' | 'replace'>('merge');
  const [applyDetail, setApplyDetail] = useState<null | {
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
  }>(null);
  const [isApplying, setIsApplying] = useState(false);

  const runAutoApply = async (target: 'auto' | 'character' | 'world' | 'plot') => {
    if (!onAutoApply) return;
    setIsApplying(true);
    const detail = await onAutoApply(target, strategy);
    setApplyDetail(detail);
    setIsApplying(false);
  };

  return (
    <div className="rounded-lg border border-gray-800 bg-gray-900/70 p-4 mb-3">
      <div className="flex items-center justify-between mb-2 text-xs text-gray-400">
        <span>
          {guardian ? `${guardian.emoji} ${guardian.name}` : 'AI助手'} · {phase}
        </span>
        {metadata?.responseTime ? <span>{metadata.responseTime}ms</span> : null}
      </div>
      <div className={cn('whitespace-pre-wrap text-sm leading-relaxed', phase === 'error' ? 'text-red-300' : 'text-gray-200')}>
        {content || (phase === 'streaming' ? '正在生成...' : '...')}
      </div>
      {phase === 'complete' && !!content?.trim() && (
        <div className="mt-3 flex items-center gap-2">
          <label className="text-[11px] text-gray-500">策略</label>
          <select
            value={strategy}
            onChange={(e) => setStrategy(e.target.value as 'skip' | 'merge' | 'replace')}
            className="rounded bg-gray-800 border border-gray-700 px-2 py-1 text-xs text-gray-200"
          >
            <option value="skip">skip</option>
            <option value="merge">merge</option>
            <option value="replace">replace</option>
          </select>
        </div>
      )}
      <div className="mt-3 flex items-center gap-2">
        <button onClick={onCopy} className="px-2 py-1 rounded bg-gray-800 text-xs text-gray-300 hover:bg-gray-700">
          复制
        </button>
        <button onClick={onRetry} className="px-2 py-1 rounded bg-gray-800 text-xs text-gray-300 hover:bg-gray-700">
          重试
        </button>
        {phase === 'complete' && !!content?.trim() && (
          <>
            <button
              onClick={() => runAutoApply('auto')}
              disabled={isApplying}
              className="px-2 py-1 rounded bg-emerald-700/80 text-xs text-white hover:bg-emerald-600 disabled:opacity-50"
            >
              {isApplying ? '入库中...' : '自动入库'}
            </button>
            <button onClick={() => runAutoApply('character')} className="px-2 py-1 rounded bg-gray-800 text-xs text-gray-300 hover:bg-gray-700">
              入人物
            </button>
            <button onClick={() => runAutoApply('world')} className="px-2 py-1 rounded bg-gray-800 text-xs text-gray-300 hover:bg-gray-700">
              入世界
            </button>
            <button onClick={() => runAutoApply('plot')} className="px-2 py-1 rounded bg-gray-800 text-xs text-gray-300 hover:bg-gray-700">
              入章节
            </button>
          </>
        )}
      </div>

      {applyDetail && (
        <div className="mt-3 rounded border border-gray-700 bg-gray-950/80 p-3 text-xs text-gray-300 space-y-1">
          <div className="flex items-center justify-between">
            <span className={applyDetail.success ? 'text-emerald-400' : 'text-amber-400'}>
              {applyDetail.success ? '写入完成' : '写入未完全成功'} · {applyDetail.intent} · {applyDetail.strategy}
            </span>
            <button onClick={() => setApplyDetail(null)} className="text-gray-500 hover:text-gray-300">关闭</button>
          </div>
          <p>结果：人物 {applyDetail.synced.characters}，世界 {applyDetail.synced.world_settings}，章节 {applyDetail.synced.plot_outline}</p>
          <p>说明：{applyDetail.message}</p>
          {applyDetail.failures.length > 0 && (
            <div className="max-h-28 overflow-y-auto rounded bg-gray-900 border border-gray-800 p-2 text-[11px] text-amber-200 whitespace-pre-wrap">
              {JSON.stringify(applyDetail.failures, null, 2)}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
