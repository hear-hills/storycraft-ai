// frontend/src/components/agents/sub-components/CardRenderer.tsx

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { 
  CheckIcon, 
  XMarkIcon, 
  PencilIcon,
  ArrowPathIcon,
  SparklesIcon,
  ChevronDownIcon,
} from '@heroicons/react/24/outline';

type CardType = 'suggestion' | 'comparison' | 'inquiry' | 'ghost_text' | 'character_profile' | 'outline_node';

interface CardRendererProps {
  cardData: any;
  onAdopt?: (content: string) => void;
  onDiscard?: () => void;
  onEdit?: (content: string) => void;
}

export const CardRenderer: React.FC<CardRendererProps> = ({
  cardData,
  onAdopt,
  onDiscard,
  onEdit,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [localContent, setLocalContent] = useState(cardData.content || '');
  const [isEditing, setIsEditing] = useState(false);

  const cardType: CardType = cardData.type || 'suggestion';

  const renderCardContent = () => {
    switch (cardType) {
      case 'suggestion':
        return <SuggestionCardContent data={cardData} />;
      case 'comparison':
        return <ComparisonCardContent data={cardData} />;
      case 'inquiry':
        return <InquiryCardContent data={cardData} />;
      case 'ghost_text':
        return <GhostTextContent data={cardData} isEditing={isEditing} />;
      case 'character_profile':
        return <CharacterProfileContent data={cardData} />;
      case 'outline_node':
        return <OutlineNodeContent data={cardData} />;
      default:
        return <div className="text-gray-300">{JSON.stringify(cardData)}</div>;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: -10 }}
      transition={{ type: 'spring', damping: 25, stiffness: 300 }}
      className={cn(
        'mt-3 border rounded-lg overflow-hidden',
        'bg-gradient-to-br from-gray-900 to-gray-800',
        'border-gray-700 hover:border-gray-600 transition-colors',
        'shadow-lg shadow-black/20'
      )}
    >
      {/* 卡片头部 */}
      <div className="flex items-center justify-between px-4 py-2 bg-black/20">
        <div className="flex items-center gap-2">
          <SparklesIcon className="w-4 h-4 text-yellow-400" />
          <span className="text-sm font-medium text-gray-300">
            {cardData.title || 'AI建议'}
          </span>
          {cardData.confidence && (
            <span className={cn(
              'text-xs px-1.5 py-0.5 rounded-full',
              cardData.confidence > 80 ? 'bg-green-900/50 text-green-400' :
              cardData.confidence > 50 ? 'bg-yellow-900/50 text-yellow-400' :
              'bg-red-900/50 text-red-400'
            )}>
              置信度 {cardData.confidence}%
            </span>
          )}
        </div>
        
        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 rounded hover:bg-white/10 transition-colors"
          >
            <motion.div
              animate={{ rotate: isExpanded ? 180 : 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChevronDownIcon className="w-4 h-4 text-gray-400" />
            </motion.div>
          </button>
        </div>
      </div>

      {/* 卡片内容 */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="p-4">
              {renderCardContent()}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 操作按钮 */}
      {isExpanded && (
        <div className="flex items-center gap-2 px-4 py-2 bg-black/20 border-t border-gray-700/50">
          <ActionButton
            icon={<CheckIcon className="w-4 h-4" />}
            label="采纳"
            onClick={() => onAdopt?.(localContent)}
            variant="primary"
          />
          <ActionButton
            icon={<PencilIcon className="w-4 h-4" />}
            label="编辑"
            onClick={() => setIsEditing(!isEditing)}
            variant="secondary"
          />
          <ActionButton
            icon={<ArrowPathIcon className="w-4 h-4" />}
            label="重新生成"
            onClick={() => onDiscard?.()}
            variant="secondary"
          />
          <ActionButton
            icon={<XMarkIcon className="w-4 h-4" />}
            label="忽略"
            onClick={() => onDiscard?.()}
            variant="ghost"
          />
        </div>
      )}
    </motion.div>
  );
};

// 操作按钮子组件
const ActionButton: React.FC<{
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  variant: 'primary' | 'secondary' | 'ghost';
}> = ({ icon, label, onClick, variant }) => {
  const variants = {
    primary: 'bg-purple-600 hover:bg-purple-500 text-white',
    secondary: 'bg-white/10 hover:bg-white/20 text-gray-300',
    ghost: 'hover:bg-white/10 text-gray-400',
  };

  return (
    <motion.button
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 px-3 py-1.5 rounded-md',
        'text-xs font-medium transition-colors',
        variants[variant]
      )}
    >
      {icon}
      {label}
    </motion.button>
  );
};

// 建议卡片内容
const SuggestionCardContent: React.FC<{ data: any }> = ({ data }) => {
  return (
    <div className="space-y-3">
      <p className="text-gray-300 text-sm leading-relaxed">
        {data.content}
      </p>
      {data.alternatives && (
        <div className="space-y-2">
          <p className="text-xs text-gray-500 font-medium">其他方案：</p>
          {data.alternatives.map((alt: string, i: number) => (
            <div
              key={i}
              className="p-2 rounded bg-white/5 border border-white/5 text-sm text-gray-400"
            >
              {alt}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// 对比卡片内容
const ComparisonCardContent: React.FC<{ data: any }> = ({ data }) => {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div className="space-y-2">
        <p className="text-xs text-gray-500 font-medium">原文</p>
        <div className="p-3 rounded bg-white/5 border border-white/5 text-sm text-gray-400">
          {data.original}
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-xs text-purple-400 font-medium">建议</p>
        <div className="p-3 rounded bg-purple-900/20 border border-purple-500/20 text-sm text-gray-300">
          {data.suggested}
        </div>
      </div>
      {data.diff_highlights && (
        <div className="col-span-2">
          <p className="text-xs text-gray-500 mb-1">变化说明：</p>
          <div className="text-xs text-gray-400">
            {data.diff_highlights.map((highlight: string, i: number) => (
              <span key={i} className="inline-block mr-2 px-2 py-0.5 rounded bg-yellow-900/20 text-yellow-400">
                {highlight}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// 追问卡片内容
const InquiryCardContent: React.FC<{ data: any }> = ({ data }) => {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-300">{data.question}</p>
      {data.options && (
        <div className="space-y-2">
          {data.options.map((option: any, i: number) => (
            <motion.div
              key={i}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => setAnswers({ ...answers, [data.id]: option.value })}
              className={cn(
                'p-3 rounded-lg border cursor-pointer transition-colors',
                answers[data.id] === option.value
                  ? 'border-purple-500 bg-purple-900/20'
                  : 'border-gray-700 hover:border-gray-600 bg-white/5'
              )}
            >
              <div className="flex items-center gap-2">
                <div className={cn(
                  'w-4 h-4 rounded-full border-2 flex items-center justify-center',
                  answers[data.id] === option.value
                    ? 'border-purple-500 bg-purple-500'
                    : 'border-gray-600'
                )}>
                  {answers[data.id] === option.value && (
                    <div className="w-2 h-2 rounded-full bg-white" />
                  )}
                </div>
                <span className="text-sm text-gray-300">{option.label}</span>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
};

// 幽灵文本内容
const GhostTextContent: React.FC<{ data: any; isEditing: boolean }> = ({ data, isEditing }) => {
  return (
    <div className={cn(
      'p-3 rounded-lg border-2 border-dashed',
      'border-purple-500/30 bg-purple-900/10',
      'transition-colors'
    )}>
      {isEditing ? (
        <textarea
          className="w-full bg-transparent text-gray-300 text-sm resize-none focus:outline-none"
          rows={4}
          defaultValue={data.content}
          placeholder="编辑AI生成的内容..."
        />
      ) : (
        <p className="text-gray-300 text-sm italic">
          {data.content}
        </p>
      )}
      <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
        <kbd className="px-1.5 py-0.5 rounded bg-gray-800 border border-gray-700">
          Tab
        </kbd>
        <span>采纳</span>
        <span className="mx-1">·</span>
        <kbd className="px-1.5 py-0.5 rounded bg-gray-800 border border-gray-700">
          Esc
        </kbd>
        <span>丢弃</span>
      </div>
    </div>
  );
};

// 人物档案卡片内容
const CharacterProfileContent: React.FC<{ data: any }> = ({ data }) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center text-xl">
          {data.emoji || '👤'}
        </div>
        <div>
          <h3 className="text-lg font-semibold text-gray-200">{data.name}</h3>
          <p className="text-xs text-gray-400">{data.role || '角色'}</p>
        </div>
      </div>
      
      {data.traits && (
        <div className="flex flex-wrap gap-1">
          {data.traits.map((trait: string, i: number) => (
            <span key={i} className="px-2 py-0.5 rounded-full bg-white/10 text-xs text-gray-300">
              {trait}
            </span>
          ))}
        </div>
      )}
      
      {data.description && (
        <p className="text-sm text-gray-400">{data.description}</p>
      )}
    </div>
  );
};

// 大纲节点卡片内容
const OutlineNodeContent: React.FC<{ data: any }> = ({ data }) => {
  return (
    <div className="space-y-2">
      <h4 className="text-sm font-medium text-gray-200">{data.title}</h4>
      {data.summary && (
        <p className="text-xs text-gray-400">{data.summary}</p>
      )}
      {data.children && (
        <div className="pl-4 border-l border-gray-700 space-y-1">
          {data.children.map((child: any, i: number) => (
            <div key={i} className="text-xs text-gray-500">
              {child.title}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
