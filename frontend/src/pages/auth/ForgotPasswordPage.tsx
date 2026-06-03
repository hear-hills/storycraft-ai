// frontend/src/pages/auth/ForgotPasswordPage.tsx

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { api } from '@/services/api';
import { toast } from 'react-hot-toast';
import {
  EnvelopeIcon,
  ArrowLeftIcon,
  CheckCircleIcon,
  SparklesIcon,
  ClipboardDocumentIcon,
  KeyIcon,
} from '@heroicons/react/24/outline';

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error('请输入邮箱地址');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await api.post('/auth/forgot-password', { email: email.trim() });
      // 开发模式下后端会返回 reset_token
      if (res.data?.reset_token) {
        setResetToken(res.data.reset_token);
      }
      setIsSent(true);
    } catch (err) {
      // 无论成功失败都显示成功，防止邮箱枚举
      setIsSent(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyToken = () => {
    if (resetToken) {
      navigator.clipboard.writeText(resetToken);
      setCopied(true);
      toast.success('已复制重置令牌');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDirectReset = () => {
    if (resetToken) {
      navigate(`/reset-password/${encodeURIComponent(resetToken)}`);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-950 px-4">
      {/* 背景装饰 */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-600/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-600/5 rounded-full blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-md"
      >
        {/* Logo */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center">
            <SparklesIcon className="w-6 h-6 text-white" />
          </div>
          <span className="text-xl font-bold bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
            故事工坊
          </span>
        </div>

        <div className="rounded-2xl border border-gray-800 bg-gray-900/80 backdrop-blur-sm p-8 shadow-2xl">
          {!isSent ? (
            <>
              <h1 className="text-xl font-bold text-gray-100 text-center mb-2">找回密码</h1>
              <p className="text-sm text-gray-500 text-center mb-6">
                输入注册邮箱，我们将发送重置链接
              </p>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">邮箱地址</label>
                  <div className="relative">
                    <EnvelopeIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <input
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="your@email.com"
                      className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm outline-none focus:border-purple-500 transition-colors"
                      autoFocus
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || !email.trim()}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white text-sm font-medium transition-all disabled:opacity-50 shadow-lg shadow-purple-500/20"
                >
                  {isSubmitting ? (
                    <span className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                      发送中…
                    </span>
                  ) : (
                    '发送重置链接'
                  )}
                </button>
              </form>
            </>
          ) : (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-4"
            >
              <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center mx-auto mb-4">
                <CheckCircleIcon className="w-8 h-8 text-green-400" />
              </div>
              <h2 className="text-lg font-bold text-gray-100 mb-2">邮件已发送</h2>
              <p className="text-sm text-gray-400 mb-1">
                如果 <span className="text-gray-200 font-medium">{email}</span> 已注册，
              </p>
              <p className="text-sm text-gray-400 mb-6">
                你将收到一封包含重置链接的邮件。
              </p>

              {/* 开发模式：显示重置令牌 */}
              {resetToken && (
                <div className="mb-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-left">
                  <div className="flex items-center gap-2 mb-2">
                    <KeyIcon className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-medium text-amber-400">开发模式 - 重置令牌</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-xs text-amber-200 bg-amber-950/50 px-2 py-1.5 rounded break-all select-all font-mono">
                      {resetToken}
                    </code>
                    <button
                      onClick={handleCopyToken}
                      className="flex-shrink-0 p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 transition-colors"
                      title="复制令牌"
                    >
                      <ClipboardDocumentIcon className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    onClick={handleDirectReset}
                    className="mt-3 w-full py-2 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white text-sm font-medium transition-all shadow-lg shadow-amber-500/20"
                  >
                    立即重置密码
                  </button>
                </div>
              )}

              <button
                onClick={() => { setIsSent(false); setEmail(''); setResetToken(null); }}
                className="text-sm text-purple-400 hover:text-purple-300"
              >
                重新发送
              </button>
            </motion.div>
          )}

          <div className="mt-6 text-center">
            <Link to="/login" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-300 transition-colors">
              <ArrowLeftIcon className="w-3.5 h-3.5" />
              返回登录
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
