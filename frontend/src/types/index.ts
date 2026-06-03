// frontend/src/types/index.ts

// ─── 用户 ───────────────────────────────────────────────
export interface User {
  id: string;
  email: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
  role: string;
  subscriptionTier: string;
}

// ─── 项目 ───────────────────────────────────────────────
export type ProjectStatus = 'draft' | 'in_progress' | 'revision' | 'completed' | 'archived';
export type ProjectVisibility = 'private' | 'shared' | 'public';
export type ProjectStage = 'inspiration' | 'outline' | 'characters' | 'world' | 'write' | 'revision' | 'publication';

export interface Project {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  genre?: string;
  tags: string[];
  status: ProjectStatus;
  visibility: ProjectVisibility;
  currentStage: ProjectStage;
  totalWords: number;
  totalChapters: number;
  totalCharacters: number;
  completionPercentage: number;
  coverImageUrl?: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  lastWrittenAt?: string;
}

// ─── 章节 ───────────────────────────────────────────────
export interface Chapter {
  id: string;
  projectId: string;
  title: string;
  content: string;
  orderIndex: number;
  wordCount: number;
  status: 'draft' | 'writing' | 'revision' | 'completed';
  synopsis?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

// ─── 角色 ───────────────────────────────────────────────
export interface Character {
  id: string;
  projectId: string;
  name: string;
  role: 'protagonist' | 'antagonist' | 'supporting' | 'minor';
  description?: string;
  appearance?: string;
  personality?: string;
  backstory?: string;
  goals?: string;
  conflicts?: string;
  relationships: CharacterRelationship[];
  tags: string[];
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CharacterRelationship {
  targetCharacterId: string;
  targetCharacterName: string;
  relationshipType: string;
  description?: string;
}

// ─── 世界设定 ───────────────────────────────────────────
export type WorldElementCategory = 'geography' | 'faction' | 'rule' | 'history' | 'culture' | 'technology' | 'magic' | 'other';

export interface WorldElement {
  id: string;
  projectId: string;
  name: string;
  category: WorldElementCategory;
  description: string;
  details?: string;
  parentId?: string;
  children?: WorldElement[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

// ─── 大纲 ───────────────────────────────────────────────
export interface OutlineNode {
  id: string;
  projectId: string;
  title: string;
  summary?: string;
  orderIndex: number;
  depth: number;
  parentId?: string;
  children?: OutlineNode[];
  linkedChapterId?: string;
  tags: string[];
}

// ─── AI Agent ───────────────────────────────────────────
export type CoreGuardianElement =
  | 'character'
  | 'plot'
  | 'world'
  | 'theme'
  | 'emotion'
  | 'rhythm'
  | 'dialogue'
  | 'language';

export type SupportGuardianElement = 'inspiration' | 'publication';
export type GuardianElement = CoreGuardianElement | SupportGuardianElement;

export interface AgentMessage {
  id: string;
  role: 'user' | 'agent';
  content: string;
  agentName?: string;
  element?: GuardianElement;
  emoji?: string;
  timestamp: number;
}

export interface GuardianInfo {
  element: GuardianElement;
  name: string;
  emoji: string;
  description: string;
  color: string;
  group: 'core' | 'support';
}

export const GUARDIANS: Record<GuardianElement, GuardianInfo> = {
  character: { element: 'character', name: '人物塑造师', emoji: '👤', description: '人设、弧光、关系与一致性', color: '#4A90D9', group: 'core' },
  plot: { element: 'plot', name: '情节架构师', emoji: '🎬', description: '大纲、冲突、伏笔与因果', color: '#E67E22', group: 'core' },
  world: { element: 'world', name: '世界构建师', emoji: '🌍', description: '设定、规则与场景质感', color: '#27AE60', group: 'core' },
  theme: { element: 'theme', name: '主题深化师', emoji: '💡', description: '主题、象征与隐喻一致性', color: '#8E44AD', group: 'core' },
  emotion: { element: 'emotion', name: '情感调控师', emoji: '🔴', description: '情绪曲线、节拍与共鸣', color: '#E74C3C', group: 'core' },
  rhythm: { element: 'rhythm', name: '节奏指挥家', emoji: '⏱️', description: '叙事节奏与信息密度', color: '#F39C12', group: 'core' },
  dialogue: { element: 'dialogue', name: '对白雕刻师', emoji: '🩵', description: '角色语音、潜台词、标签优化', color: '#1ABC9C', group: 'core' },
  language: { element: 'language', name: '语言炼金师', emoji: '✍️', description: '润色、重复检测、语感评分', color: '#95A5A6', group: 'core' },
  inspiration: { element: 'inspiration', name: '灵感捕手', emoji: '💡', description: '灵感孵化与创意扩展', color: '#f97316', group: 'support' },
  publication: { element: 'publication', name: '出版大师', emoji: '📚', description: '成稿审校与发布导出', color: '#6366f1', group: 'support' },
};

export const CORE_GUARDIAN_ORDER: CoreGuardianElement[] = [
  'character',
  'plot',
  'world',
  'theme',
  'emotion',
  'rhythm',
  'dialogue',
  'language',
];

export const SUPPORT_GUARDIAN_ORDER: SupportGuardianElement[] = [
  'inspiration',
  'publication',
];

// ─── 灵感 ───────────────────────────────────────────────
export interface Inspiration {
  id: string;
  projectId: string;
  title: string;
  content: string;
  type: 'idea' | 'reference' | 'snippet' | 'image' | 'link';
  tags: string[];
  isStarred: boolean;
  createdAt: string;
}

// ─── 发布 ───────────────────────────────────────────────
export type ExportFormat = 'docx' | 'pdf' | 'epub' | 'txt' | 'markdown';

export interface PublicationConfig {
  format: ExportFormat;
  includeTableOfContents: boolean;
  includeCover: boolean;
  chapterIds?: string[];
}

// ─── 通用 ───────────────────────────────────────────────
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
