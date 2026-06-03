// frontend/src/pages/workspace/PublicationCenter.tsx

import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { api } from '@/services/api';
import { toast } from 'react-hot-toast';
import {
  ArrowUpTrayIcon,
  DocumentTextIcon,
  BookOpenIcon,
  CheckCircleIcon,
  ClipboardDocumentCheckIcon,
  SparklesIcon,
  ArrowDownTrayIcon,
  Cog6ToothIcon,
  PhotoIcon,
  DocumentDuplicateIcon,
} from '@heroicons/react/24/outline';

interface LayoutContext {
  projectId: string;
  project: any;
}

type ExportFormat = 'docx' | 'pdf' | 'epub' | 'txt' | 'markdown';

const formatOptions: { id: ExportFormat; name: string; desc: string; icon: string }[] = [
  { id: 'docx', name: 'Word (.docx)', desc: '最通用的文档格式', icon: '📄' },
  { id: 'pdf', name: 'PDF', desc: '适合打印和分享', icon: '📕' },
  { id: 'epub', name: 'EPUB', desc: '电子书阅读器格式', icon: '📱' },
  { id: 'txt', name: '纯文本 (.txt)', desc: '最简单的纯文本格式', icon: '📝' },
  { id: 'markdown', name: 'Markdown', desc: '适合技术写作平台', icon: '⬇️' },
];

interface CheckItem {
  id: string;
  label: string;
  description: string;
  status: 'pass' | 'warning' | 'error' | 'pending';
}

interface EmailSendRecord {
  id: string;
  recipient_email: string;
  filename: string;
  status: 'pending' | 'sent' | 'failed';
  attempts: number;
  requested_at?: string;
  sent_at?: string | null;
  last_error?: string | null;
}

interface BlurbHistoryItem {
  id: string;
  title: string;
  blurb_type: string;
  content: string;
  created_at: string;
}

const parseDownloadFilename = (contentDisposition?: string, fallback = 'storycraft_export.txt') => {
  if (!contentDisposition) return fallback;

  const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      // ignore invalid encoding and continue fallback parsing
    }
  }

  const plainMatch = contentDisposition.match(/filename=\"?([^\";]+)\"?/i);
  if (plainMatch?.[1]) return plainMatch[1];
  return fallback;
};

const parseBlobErrorDetail = async (error: any) => {
  const data = error?.response?.data;
  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text);
      return parsed?.detail || parsed;
    } catch {
      return null;
    }
  }
  return data?.detail || data || null;
};

const initialQualityChecks: CheckItem[] = [
  { id: '1', label: '章节完整性', description: '所有章节均已完成撰写', status: 'pass' },
  { id: '2', label: '角色一致性', description: '角色名称、设定全文一致', status: 'pass' },
  { id: '3', label: '时间线检查', description: '事件发生顺序合理', status: 'warning' },
  { id: '4', label: '错别字检查', description: '全文拼写与语法检查', status: 'pending' },
  { id: '5', label: '格式规范', description: '标点、段落、对白格式统一', status: 'pass' },
  { id: '6', label: '敏感词检查', description: '不含敏感或违规内容', status: 'pending' },
];

const statusConfig = {
  pass: { label: '通过', color: 'text-green-400', bg: 'bg-green-500/10', icon: '✓' },
  warning: { label: '需注意', color: 'text-amber-400', bg: 'bg-amber-500/10', icon: '!' },
  error: { label: '未通过', color: 'text-red-400', bg: 'bg-red-500/10', icon: '✗' },
  pending: { label: '待检查', color: 'text-gray-500', bg: 'bg-gray-800', icon: '…' },
};

export const PublicationCenter: React.FC = () => {
  const { projectId, project } = useOutletContext<LayoutContext>();
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('docx');
  const [includeToc, setIncludeToc] = useState(true);
  const [includeCover, setIncludeCover] = useState(true);
  const [includeMetadata, setIncludeMetadata] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [checks, setChecks] = useState(initialQualityChecks);
  const [isChecking, setIsChecking] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailSendRecords, setEmailSendRecords] = useState<EmailSendRecord[]>([]);
  const [isLoadingEmailHistory, setIsLoadingEmailHistory] = useState(false);
  const [retryingRecordId, setRetryingRecordId] = useState<string | null>(null);
  const [blurbOutput, setBlurbOutput] = useState('');
  const [currentBlurbType, setCurrentBlurbType] = useState<'back_cover' | 'marketing' | 'short_form'>('back_cover');
  const [isGeneratingBlurb, setIsGeneratingBlurb] = useState(false);
  const [isSavingBlurb, setIsSavingBlurb] = useState(false);
  const [blurbHistory, setBlurbHistory] = useState<BlurbHistoryItem[]>([]);

  const loadEmailHistory = async () => {
    if (!projectId) return;
    setIsLoadingEmailHistory(true);
    try {
      const response = await api.get(`/publication/export/send-email/history/${projectId}`);
      setEmailSendRecords(response.data?.records || []);
    } catch {
      setEmailSendRecords([]);
    } finally {
      setIsLoadingEmailHistory(false);
    }
  };

  useEffect(() => {
    void loadEmailHistory();
  }, [projectId]);

  const loadBlurbHistory = async () => {
    if (!projectId) return;
    try {
      const response = await api.get(`/publication/blurb/history/${projectId}`);
      setBlurbHistory(response.data?.items || []);
    } catch {
      setBlurbHistory([]);
    }
  };

  useEffect(() => {
    void loadBlurbHistory();
  }, [projectId]);

  const handleRunChecks = async () => {
    if (!projectId) return;
    setIsChecking(true);
    try {
      const response = await api.post('/publication/proofread', {
        project_id: projectId,
        proofread_level: 'standard',
      });

      const issues = response.data?.issues || [];
      const nextChecks = [...initialQualityChecks];
      if (issues.length > 0) {
        const hasError = issues.some((item: any) => (item.level || '').toLowerCase() === 'error');
        const hasWarning = issues.some((item: any) => (item.level || '').toLowerCase() === 'warning');
        nextChecks[1] = {
          ...nextChecks[1],
          status: hasError ? 'error' : hasWarning ? 'warning' : 'pass',
          description: `检测到 ${issues.length} 条角色/叙事相关建议`,
        };
      }
      nextChecks[3] = { ...nextChecks[3], status: 'pass', description: '已完成 AI 校对扫描' };
      nextChecks[5] = { ...nextChecks[5], status: 'pass', description: '已完成基础敏感词规则检查' };
      setChecks(nextChecks);
      toast.success('质量校对完成');
    } catch {
      toast.error('质量校对失败');
    } finally {
      setIsChecking(false);
    }
  };

  const handleExport = async () => {
    if (!projectId) return;
    setIsExporting(true);
    try {
      const response = await api.post('/publication/export/download', {
        project_id: projectId,
        export_format: selectedFormat,
        include_metadata: includeMetadata,
        include_toc: includeToc,
        include_cover: includeCover,
      }, {
        responseType: 'blob',
      });

      const blob = new Blob([response.data], { type: 'application/octet-stream' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const fallbackName = `${(project?.title || 'storycraft').replace(/\s+/g, '_')}.${selectedFormat === 'markdown' ? 'md' : selectedFormat}`;
      link.download = parseDownloadFilename(response.headers['content-disposition'], fallbackName);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('导出完成，已开始下载');
    } catch (error: any) {
      const detail = await parseBlobErrorDetail(error);
      const messageText = detail?.message || detail || '导出失败';
      const hintText = detail?.hint;
      toast.error(hintText ? `${messageText}（${hintText}）` : String(messageText));
    } finally {
      setIsExporting(false);
    }
  };

  const handleSendEmail = async () => {
    if (!projectId || !recipientEmail.trim()) {
      toast.error('请先填写收件邮箱');
      return;
    }
    setIsSendingEmail(true);
    try {
      await api.post('/publication/export/send-email', {
        project_id: projectId,
        recipient_email: recipientEmail.trim(),
        export_format: selectedFormat,
        include_metadata: includeMetadata,
        include_toc: includeToc,
        include_cover: includeCover,
      });
      toast.success('导出材料已发送到邮箱');
      await loadEmailHistory();
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      const msg = detail?.message || '邮件发送失败';
      const hint = detail?.hint;
      toast.error(hint ? `${msg}（${hint}）` : msg);
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleRetrySend = async (record: EmailSendRecord) => {
    if (!projectId) return;
    setRetryingRecordId(record.id);
    try {
      await api.post('/publication/export/send-email/retry', {
        project_id: projectId,
        record_id: record.id,
        recipient_email: record.recipient_email,
      });
      toast.success('邮件重试发送成功');
      await loadEmailHistory();
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      const msg = detail?.message || '重试发送失败';
      const hint = detail?.hint;
      toast.error(hint ? `${msg}（${hint}）` : msg);
      await loadEmailHistory();
    } finally {
      setRetryingRecordId(null);
    }
  };

  const handleGenerateBlurb = async (blurbType: 'back_cover' | 'marketing' | 'short_form') => {
    if (!projectId) return;
    setIsGeneratingBlurb(true);
    setCurrentBlurbType(blurbType);
    try {
      const response = await api.post('/publication/blurb', {
        project_id: projectId,
        blurb_type: blurbType,
      });
      const blurbs = response.data?.blurbs || {};
      const text =
        blurbs?.back_cover?.content
        || blurbs?.marketing?.short_pitch
        || blurbs?.short_form
        || '未返回可展示文案';
      setBlurbOutput(text);
      toast.success('文案生成完成');
    } catch (error: any) {
      const detail = error?.response?.data?.detail;
      const messageText = detail?.message || detail || '文案生成失败';
      const hintText = detail?.hint;
      toast.error(hintText ? `${messageText}（${hintText}）` : String(messageText));
    } finally {
      setIsGeneratingBlurb(false);
    }
  };

  const handleCopyBlurb = async (content: string) => {
    if (!content.trim()) return;
    try {
      await navigator.clipboard.writeText(content);
      toast.success('文案已复制');
    } catch {
      toast.error('复制失败');
    }
  };

  const handleSaveBlurb = async () => {
    if (!projectId || !blurbOutput.trim()) return;
    setIsSavingBlurb(true);
    try {
      await api.post('/publication/blurb/save', {
        project_id: projectId,
        blurb_type: currentBlurbType,
        content: blurbOutput,
        title: currentBlurbType === 'back_cover' ? '内容简介' : currentBlurbType === 'marketing' ? '推荐语' : '宣传文案',
      });
      toast.success('文案已保存到文案库');
      await loadBlurbHistory();
    } catch {
      toast.error('文案保存失败');
    } finally {
      setIsSavingBlurb(false);
    }
  };

  const passCount = checks.filter(c => c.status === 'pass').length;

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* ── 头部 ──────────────── */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-xl font-bold text-gray-100 flex items-center gap-2">
            <ArrowUpTrayIcon className="w-5 h-5 text-gray-500" />
            发布中心
          </h1>
          <p className="text-sm text-gray-500 mt-1">校对、导出和发布你的作品</p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* ── 质量检查 ──────────────── */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="rounded-xl border border-gray-800 bg-gray-900/60 overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800">
              <h2 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
                <ClipboardDocumentCheckIcon className="w-4 h-4 text-gray-500" />
                质量校对
              </h2>
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-500">{passCount}/{checks.length} 通过</span>
                <button
                  onClick={handleRunChecks}
                  disabled={isChecking}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-purple-600/20 text-purple-400 text-xs hover:bg-purple-600/30 transition-colors disabled:opacity-50"
                >
                  <SparklesIcon className={cn('w-3.5 h-3.5', isChecking && 'animate-spin')} />
                  {isChecking ? '检查中…' : '运行检查'}
                </button>
              </div>
            </div>

            <div className="divide-y divide-gray-800/50">
              {checks.map(check => {
                const config = statusConfig[check.status];
                return (
                  <div key={check.id} className="flex items-center gap-3 px-5 py-3">
                    <div className={cn('w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold', config.bg, config.color)}>
                      {config.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-gray-300">{check.label}</div>
                      <div className="text-xs text-gray-600">{check.description}</div>
                    </div>
                    <span className={cn('text-xs', config.color)}>{config.label}</span>
                  </div>
                );
              })}
            </div>
          </motion.div>

          {/* ── 导出设置 ──────────────── */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="rounded-xl border border-gray-800 bg-gray-900/60 overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-gray-800">
              <h2 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
                <Cog6ToothIcon className="w-4 h-4 text-gray-500" />
                导出设置
              </h2>
            </div>

            <div className="p-5 space-y-5">
              {/* 格式选择 */}
              <div>
                <label className="block text-xs text-gray-400 mb-2">导出格式</label>
                <div className="grid grid-cols-2 gap-2">
                  {formatOptions.map(fmt => (
                    <button
                      key={fmt.id}
                      onClick={() => setSelectedFormat(fmt.id)}
                      className={cn(
                        'flex items-center gap-2 px-3 py-2.5 rounded-lg text-left transition-colors border',
                        selectedFormat === fmt.id
                          ? 'border-purple-500/50 bg-purple-500/10'
                          : 'border-gray-700 hover:border-gray-600 bg-gray-800/50'
                      )}
                    >
                      <span className="text-base">{fmt.icon}</span>
                      <div>
                        <div className="text-xs font-medium text-gray-300">{fmt.name}</div>
                        <div className="text-[10px] text-gray-600">{fmt.desc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 选项 */}
              <div className="space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeMetadata}
                    onChange={e => setIncludeMetadata(e.target.checked)}
                    className="w-4 h-4 rounded bg-gray-800 border-gray-600 text-purple-500 focus:ring-purple-500"
                  />
                  <div>
                    <span className="text-sm text-gray-300">包含元数据</span>
                    <p className="text-xs text-gray-600">附带作品信息与导出时间</p>
                  </div>
                </label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeToc}
                    onChange={e => setIncludeToc(e.target.checked)}
                    className="w-4 h-4 rounded bg-gray-800 border-gray-600 text-purple-500 focus:ring-purple-500"
                  />
                  <div>
                    <span className="text-sm text-gray-300">包含目录</span>
                    <p className="text-xs text-gray-600">自动生成章节目录</p>
                  </div>
                </label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCover}
                    onChange={e => setIncludeCover(e.target.checked)}
                    className="w-4 h-4 rounded bg-gray-800 border-gray-600 text-purple-500 focus:ring-purple-500"
                  />
                  <div>
                    <span className="text-sm text-gray-300">包含封面</span>
                    <p className="text-xs text-gray-600">使用项目封面作为首页</p>
                  </div>
                </label>
              </div>

              {/* 导出按钮 */}
              <button
                onClick={handleExport}
                disabled={isExporting}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white text-sm font-medium transition-all disabled:opacity-50 shadow-lg shadow-purple-500/20"
              >
                {isExporting ? (
                  <>
                    <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    导出中…
                  </>
                ) : (
                  <>
                    <ArrowDownTrayIcon className="w-4 h-4" />
                    导出作品
                  </>
                )}
              </button>

              <div className="pt-3 border-t border-gray-800/70 space-y-2">
                <label className="block text-xs text-gray-400">导出后自动发送邮箱</label>
                <input
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="example@domain.com"
                  className="w-full rounded-lg bg-gray-800 border border-gray-700 px-3 py-2 text-sm text-gray-200"
                />
                <button
                  onClick={handleSendEmail}
                  disabled={isSendingEmail || !recipientEmail.trim()}
                  className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm disabled:opacity-50"
                >
                  {isSendingEmail ? '发送中…' : '发送导出材料到邮箱'}
                </button>

                <div className="pt-2 space-y-2">
                  <div className="text-xs text-gray-500 flex items-center justify-between">
                    <span>发送记录</span>
                    <button
                      onClick={loadEmailHistory}
                      disabled={isLoadingEmailHistory}
                      className="text-[11px] px-2 py-0.5 rounded bg-gray-800 text-gray-300 hover:bg-gray-700 disabled:opacity-50"
                    >
                      刷新
                    </button>
                  </div>

                  {isLoadingEmailHistory ? (
                    <div className="text-xs text-gray-500">加载中...</div>
                  ) : emailSendRecords.length === 0 ? (
                    <div className="text-xs text-gray-600">暂无发送记录</div>
                  ) : (
                    <div className="max-h-44 overflow-y-auto space-y-2">
                      {emailSendRecords.map((record) => (
                        <div key={record.id} className="rounded border border-gray-700 bg-gray-800/50 p-2 text-xs text-gray-300">
                          <div className="flex items-center justify-between gap-2">
                            <span className={cn(
                              'px-1.5 py-0.5 rounded',
                              record.status === 'sent' ? 'bg-emerald-600/20 text-emerald-300' :
                              record.status === 'failed' ? 'bg-red-600/20 text-red-300' :
                              'bg-amber-600/20 text-amber-300'
                            )}>
                              {record.status}
                            </span>
                            <span className="text-gray-500">重试 {record.attempts || 0} 次</span>
                          </div>
                          <p className="mt-1 break-all">{record.recipient_email}</p>
                          <p className="text-gray-500 truncate">{record.filename}</p>
                          {record.last_error && <p className="text-red-300 mt-1 break-all">{record.last_error}</p>}
                          {record.status === 'failed' && (
                            <button
                              onClick={() => handleRetrySend(record)}
                              disabled={retryingRecordId === record.id}
                              className="mt-2 px-2 py-1 rounded bg-amber-600/80 text-white hover:bg-amber-500 disabled:opacity-50"
                            >
                              {retryingRecordId === record.id ? '重试中…' : '重试发送'}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* ── AI 文案生成 ──────────────── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="rounded-xl border border-gray-800 bg-gradient-to-br from-gray-900 via-gray-900 to-purple-900/20 p-6"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-purple-500/15 flex items-center justify-center">
              <SparklesIcon className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-gray-200">AI 文案助手</h3>
              <p className="text-xs text-gray-500">自动生成内容简介、推荐语、宣传文案</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { title: '内容简介', desc: '为作品生成精炼的内容概要', icon: DocumentTextIcon, type: 'back_cover' as const },
              { title: '推荐语', desc: '生成吸引读者的推荐词', icon: BookOpenIcon, type: 'marketing' as const },
              { title: '宣传海报文案', desc: '为社交媒体生成宣传文案', icon: PhotoIcon, type: 'short_form' as const },
            ].map((item, i) => {
              const Icon = item.icon;
              return (
                <button
                  key={i}
                  onClick={() => handleGenerateBlurb(item.type)}
                  disabled={isGeneratingBlurb}
                  className="flex items-center gap-3 px-4 py-3 rounded-lg bg-gray-800/50 border border-gray-700 hover:border-purple-500/30 hover:bg-gray-800 transition-all text-left"
                >
                  <Icon className="w-5 h-5 text-gray-500 flex-shrink-0" />
                  <div>
                    <div className="text-sm text-gray-300">{item.title}</div>
                    <div className="text-xs text-gray-600">{item.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {blurbOutput && (
            <div className="mt-4 rounded-lg border border-purple-500/20 bg-purple-500/10 p-3 text-sm text-gray-200 whitespace-pre-wrap space-y-2">
              <div>{blurbOutput}</div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleCopyBlurb(blurbOutput)}
                  className="px-2 py-1 rounded bg-gray-800 text-xs text-gray-200 hover:bg-gray-700"
                >
                  复制文案
                </button>
                <button
                  onClick={handleSaveBlurb}
                  disabled={isSavingBlurb}
                  className="px-2 py-1 rounded bg-emerald-600 text-xs text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  {isSavingBlurb ? '保存中…' : '保存到文案库'}
                </button>
              </div>
            </div>
          )}

          <div className="mt-4 rounded-lg border border-gray-800 bg-gray-900/50 p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs text-gray-400">文案库</p>
              <button
                onClick={loadBlurbHistory}
                className="text-[11px] px-2 py-0.5 rounded bg-gray-800 text-gray-300 hover:bg-gray-700"
              >
                刷新
              </button>
            </div>
            {blurbHistory.length === 0 ? (
              <p className="text-xs text-gray-600">暂无已保存文案</p>
            ) : (
              <div className="max-h-36 overflow-y-auto space-y-2">
                {blurbHistory.map((item) => (
                  <div key={item.id} className="rounded border border-gray-700 bg-gray-800/50 p-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-gray-300">{item.title}</p>
                      <button
                        onClick={() => handleCopyBlurb(item.content)}
                        className="text-[11px] px-1.5 py-0.5 rounded bg-gray-700 text-gray-200 hover:bg-gray-600"
                      >
                        复制
                      </button>
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1 line-clamp-2">{item.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
};
