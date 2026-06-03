// frontend/src/pages/workspace/WorldBuilder.tsx

import React, { useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { api } from '@/services/api';
import { toast } from 'react-hot-toast';
import type { WorldElementCategory } from '@/types';
import {
  GlobeAltIcon,
  PlusIcon,
  MagnifyingGlassIcon,
  MapPinIcon,
  ShieldCheckIcon,
  ScaleIcon,
  ClockIcon,
  SparklesIcon,
  BeakerIcon,
  BookOpenIcon,
  ChevronRightIcon,
  PencilIcon,
  TrashIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';

interface LayoutContext {
  projectId: string;
  project: any;
}

interface WorldItem {
  id: string;
  name: string;
  category: WorldElementCategory;
  description: string;
  details?: string;
  parentId?: string;
  children?: WorldItem[];
}

const categories: { id: WorldElementCategory; name: string; icon: any; color: string }[] = [
  { id: 'geography', name: '地理', icon: MapPinIcon, color: '#10b981' },
  { id: 'faction', name: '势力', icon: ShieldCheckIcon, color: '#8b5cf6' },
  { id: 'rule', name: '规则', icon: ScaleIcon, color: '#f59e0b' },
  { id: 'history', name: '历史', icon: ClockIcon, color: '#6366f1' },
  { id: 'culture', name: '文化', icon: BookOpenIcon, color: '#ec4899' },
  { id: 'magic', name: '魔法/修炼', icon: SparklesIcon, color: '#a855f7' },
  { id: 'technology', name: '科技', icon: BeakerIcon, color: '#06b6d4' },
  { id: 'other', name: '其他', icon: GlobeAltIcon, color: '#94a3b8' },
];

export const WorldBuilder: React.FC = () => {
  const { projectId } = useOutletContext<LayoutContext>();
  const [items, setItems] = useState<WorldItem[]>([]);
  const [flatItems, setFlatItems] = useState<WorldItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeCategory, setActiveCategory] = useState<WorldElementCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<WorldItem | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingItem, setEditingItem] = useState<WorldItem | null>(null);
  const [parentForCreate, setParentForCreate] = useState<WorldItem | null>(null);
  const [newItem, setNewItem] = useState({ name: '', category: 'geography' as WorldElementCategory, description: '', details: '' });

  const mapApiItem = (payload: any): WorldItem => ({
    id: payload.id,
    name: payload.name || '',
    category: (payload.category || 'other') as WorldElementCategory,
    description: payload.description || '',
    details: payload.details || '',
    parentId: payload.parent_id || undefined,
    children: [],
  });

  const loadItems = async () => {
    if (!projectId) return;
    setIsLoading(true);
    try {
      const response = await api.get(`/world/${projectId}`);
      const rows: WorldItem[] = (response.data?.items || []).map(mapApiItem);

      const byParent = new Map<string, WorldItem[]>();
      const roots: WorldItem[] = [];

      rows.forEach((item) => {
        if (item.parentId) {
          byParent.set(item.parentId, [...(byParent.get(item.parentId) || []), item]);
        } else {
          roots.push(item);
        }
      });

      const attach = (node: WorldItem): WorldItem => ({
        ...node,
        children: (byParent.get(node.id) || []).map(attach),
      });

      const tree = roots.map(attach);
      setItems(tree);
      setFlatItems(rows);

      if (selectedItem) {
        setSelectedItem(rows.find((it) => it.id === selectedItem.id) || null);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.detail || '加载世界设定失败');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, [projectId]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchCategory = activeCategory === 'all' || item.category === activeCategory;
      const matchSearch = !searchQuery || item.name.includes(searchQuery) || item.description.includes(searchQuery);
      return matchCategory && matchSearch;
    });
  }, [items, activeCategory, searchQuery]);

  const getCategoryInfo = (cat: WorldElementCategory) => categories.find((c) => c.id === cat) || categories[categories.length - 1];

  const resetModal = () => {
    setShowAddModal(false);
    setEditingItem(null);
    setParentForCreate(null);
    setNewItem({ name: '', category: 'geography', description: '', details: '' });
  };

  const openCreateRoot = () => {
    setEditingItem(null);
    setParentForCreate(null);
    setNewItem({ name: '', category: 'geography', description: '', details: '' });
    setShowAddModal(true);
  };

  const openCreateChild = (parent: WorldItem) => {
    setEditingItem(null);
    setParentForCreate(parent);
    setNewItem({
      name: '',
      category: parent.category,
      description: '',
      details: '',
    });
    setShowAddModal(true);
  };

  const handleSubmit = async () => {
    if (!projectId || !newItem.name.trim()) return;

    setIsSubmitting(true);
    try {
      if (editingItem) {
        await api.put(`/world/${projectId}/${editingItem.id}`, {
          name: newItem.name.trim(),
          category: newItem.category,
          description: newItem.description.trim(),
          details: newItem.details.trim(),
          parent_id: editingItem.parentId || null,
        });
        toast.success('设定已更新');
      } else {
        await api.post('/world', {
          project_id: projectId,
          name: newItem.name.trim(),
          category: newItem.category,
          description: newItem.description.trim(),
          details: newItem.details.trim(),
          parent_id: parentForCreate?.id || null,
        });
        toast.success('设定已创建');
      }
      resetModal();
      await loadItems();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || (editingItem ? '更新失败' : '创建失败'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (item: WorldItem) => {
    setEditingItem(item);
    setNewItem({
      name: item.name,
      category: item.category,
      description: item.description,
      details: item.details || '',
    });
    setParentForCreate(null);
    setShowAddModal(true);
  };

  const handleDelete = async (item: WorldItem) => {
    if (!projectId) return;
    if (!window.confirm(`确认删除设定“${item.name}”？`)) return;

    try {
      await api.delete(`/world/${projectId}/${item.id}`);
      toast.success('设定已删除');
      if (selectedItem?.id === item.id) {
        setSelectedItem(null);
      }
      await loadItems();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || '删除失败');
    }
  };

  return (
    <div className="flex h-full overflow-hidden">
      <div className="w-80 flex-shrink-0 border-r border-gray-800 bg-gray-900/60 flex flex-col">
        <div className="p-4 border-b border-gray-800">
          <div className="flex items-center gap-2 bg-gray-800 rounded-lg px-3 py-2 border border-gray-700">
            <MagnifyingGlassIcon className="w-4 h-4 text-gray-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="搜索设定..."
              className="flex-1 bg-transparent text-sm text-gray-200 outline-none placeholder-gray-600"
            />
          </div>
        </div>

        <div className="px-4 py-3 border-b border-gray-800 flex flex-wrap gap-1.5">
          <button
            onClick={() => setActiveCategory('all')}
            className={cn(
              'px-2.5 py-1 rounded-full text-xs transition-colors',
              activeCategory === 'all' ? 'bg-gray-700 text-gray-200' : 'text-gray-500 hover:text-gray-300'
            )}
          >
            全部
          </button>
          {categories.map(cat => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={cn(
                  'flex items-center gap-1 px-2.5 py-1 rounded-full text-xs transition-colors',
                  activeCategory === cat.id ? 'text-white' : 'text-gray-500 hover:text-gray-300'
                )}
                style={activeCategory === cat.id ? { backgroundColor: `${cat.color}25`, color: cat.color } : undefined}
              >
                <Icon className="w-3 h-3" />
                {cat.name}
              </button>
            );
          })}
        </div>

        <div className="px-4 py-2 border-b border-gray-800 text-xs text-gray-500">
          {isLoading ? '加载中...' : `${flatItems.length} 条设定`}
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredItems.map(item => {
            const catInfo = getCategoryInfo(item.category);
            const Icon = catInfo.icon;
            const isSelected = selectedItem?.id === item.id;

            return (
              <div key={item.id}>
                <button
                  onClick={() => setSelectedItem(item)}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors',
                    isSelected ? 'bg-gray-800 border border-gray-700' : 'hover:bg-gray-800/50'
                  )}
                >
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${catInfo.color}15` }}>
                    <Icon className="w-3.5 h-3.5" style={{ color: catInfo.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-gray-200 truncate">{item.name}</div>
                    <div className="text-[10px] text-gray-600 truncate">{item.description}</div>
                  </div>
                  {item.children && item.children.length > 0 && <ChevronRightIcon className="w-3.5 h-3.5 text-gray-600 flex-shrink-0" />}
                </button>

                {isSelected && item.children && item.children.length > 0 && (
                  <div className="ml-6 mt-1 space-y-1">
                    {item.children.map(child => (
                      <button
                        key={child.id}
                        onClick={() => setSelectedItem(child)}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left hover:bg-gray-800/50 text-xs text-gray-400"
                      >
                        <div className="w-1.5 h-1.5 rounded-full bg-gray-600" />
                        {child.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="p-3 border-t border-gray-800">
          <button
            onClick={openCreateRoot}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-gradient-to-r from-purple-600/20 to-blue-600/20 border border-purple-500/20 text-purple-400 text-sm hover:from-purple-600/30 hover:to-blue-600/30 transition-all"
          >
            <PlusIcon className="w-4 h-4" />
            添加设定
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {selectedItem ? (
          <motion.div key={selectedItem.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="p-8 max-w-3xl">
            {(() => {
              const catInfo = getCategoryInfo(selectedItem.category);
              const Icon = catInfo.icon;
              return (
                <div className="space-y-6">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${catInfo.color}15` }}>
                        <Icon className="w-5 h-5" style={{ color: catInfo.color }} />
                      </div>
                      <div>
                        <h1 className="text-xl font-bold text-gray-100">{selectedItem.name}</h1>
                        <span className="text-xs" style={{ color: catInfo.color }}>{catInfo.name}</span>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => openCreateChild(selectedItem)} className="p-2 rounded-lg hover:bg-gray-800 text-gray-500" title="创建子设定">
                        <PlusIcon className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleEdit(selectedItem)} className="p-2 rounded-lg hover:bg-gray-800 text-gray-500">
                        <PencilIcon className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(selectedItem)} className="p-2 rounded-lg hover:bg-gray-800 text-gray-500">
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-gray-800 bg-gray-900/40 p-5">
                    <h3 className="text-sm font-medium text-gray-300 mb-2">描述</h3>
                    <p className="text-sm text-gray-400 leading-relaxed">{selectedItem.description || '暂无描述'}</p>
                  </div>

                  {selectedItem.details && (
                    <div className="rounded-xl border border-gray-800 bg-gray-900/40 p-5">
                      <h3 className="text-sm font-medium text-gray-300 mb-2">详细设定</h3>
                      <p className="text-sm text-gray-400 leading-relaxed whitespace-pre-wrap">{selectedItem.details}</p>
                    </div>
                  )}
                </div>
              );
            })()}
          </motion.div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-gray-600">
            <GlobeAltIcon className="w-16 h-16 mb-4 text-gray-700" />
            <h3 className="text-lg font-medium text-gray-500 mb-1">世界构建器</h3>
            <p className="text-sm">选择左侧设定查看详情，或创建新的世界元素</p>
          </div>
        )}
      </div>

      <AnimatePresence>
        {showAddModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
            onClick={resetModal}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-gray-700 bg-gray-900 p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-lg font-bold text-gray-100">{editingItem ? '编辑世界设定' : parentForCreate ? '添加子设定' : '添加世界设定'}</h2>
                <button onClick={resetModal} className="p-1 hover:bg-gray-800 rounded-lg text-gray-400">
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>

              {parentForCreate && !editingItem && (
                <div className="mb-4 rounded-lg border border-blue-500/20 bg-blue-500/10 px-3 py-2 text-xs text-blue-300">
                  将在父设定「{parentForCreate.name}」下创建子设定
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">名称</label>
                  <input
                    type="text"
                    value={newItem.name}
                    onChange={e => setNewItem(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm outline-none focus:border-purple-500"
                    placeholder="如：九天大陆"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">分类</label>
                  <div className="flex flex-wrap gap-1.5">
                    {categories.map(cat => {
                      const Icon = cat.icon;
                      return (
                        <button
                          key={cat.id}
                          onClick={() => setNewItem(prev => ({ ...prev, category: cat.id }))}
                          className={cn(
                            'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs border transition-colors',
                            newItem.category === cat.id ? 'border-current text-white' : 'border-gray-700 text-gray-400 hover:border-gray-600'
                          )}
                          style={newItem.category === cat.id ? { borderColor: cat.color, color: cat.color, backgroundColor: `${cat.color}15` } : undefined}
                        >
                          <Icon className="w-3 h-3" />
                          {cat.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">简述</label>
                  <textarea
                    value={newItem.description}
                    onChange={e => setNewItem(prev => ({ ...prev, description: e.target.value }))}
                    rows={2}
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm outline-none focus:border-purple-500 resize-none"
                    placeholder="简要描述该设定..."
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">详细设定</label>
                  <textarea
                    value={newItem.details}
                    onChange={e => setNewItem(prev => ({ ...prev, details: e.target.value }))}
                    rows={4}
                    className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm outline-none focus:border-purple-500 resize-none"
                    placeholder="详细描述..."
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button onClick={resetModal} className="flex-1 py-2 rounded-xl bg-gray-800 text-gray-300 text-sm hover:bg-gray-700 transition-colors">
                  取消
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={isSubmitting || !newItem.name.trim()}
                  className="flex-1 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 text-white text-sm font-medium disabled:opacity-40 hover:from-purple-500 hover:to-blue-500 transition-all"
                >
                  {isSubmitting ? '提交中...' : editingItem ? '保存' : '创建'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
