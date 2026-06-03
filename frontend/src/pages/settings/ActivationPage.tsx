// frontend/src/pages/settings/ActivationPage.tsx

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';
import { cn } from '@/lib/utils';
import {
  ShieldCheckIcon,
  ShieldExclamationIcon,
  ClipboardDocumentIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  KeyIcon,
} from '@heroicons/react/24/outline';
import { fetchLicenseStatus, activateLicense, LicenseStatus } from '@/services/licenseApi';

export const ActivationPage: React.FC = () => {
  const [status, setStatus] = useState<LicenseStatus | null>(null);
  const [licenseKey, setLicenseKey] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isActivating, setIsActivating] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchLicenseStatus()
      .then(setStatus)
      .catch(() => toast.error('获取授权状态失败'))
      .finally(() => setIsLoading(false));
  }, []);

  const handleCopyMachineCode = () => {
    if (!status) return;
    navigator.clipboard.writeText(status.machine_code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const formatKeyInput = (value: string): string => {
    // 仅保留十六进制字符，自动补全横线
    const clean = value.replace(/[^0-9a-fA-F]/g, '').toUpperCase();
    const parts = [];
    for (let i = 0; i < clean.length && i < 24; i += 6) {
      parts.push(clean.slice(i, i + 6));
    }
    return parts.join('-');
  };

  const handleKeyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setLicenseKey(formatKeyInput(e.target.value));
  };

  const handleActivate = async () => {
    const cleanKey = licenseKey.replace(/-/g, '');
    if (cleanKey.length !== 24) {
      toast.error('激活码格式不正确，应为 XXXXXX-XXXXXX-XXXXXX-XXXXXX');
      return;
    }
    setIsActivating(true);
    try {
      const result = await activateLicense(licenseKey);
      setStatus(result.status);
      toast.success(result.message);
      setLicenseKey('');
    } catch (err: any) {
      const msg = err?.response?.data?.detail || '激活失败，请检查激活码是否正确';
      toast.error(msg);
    } finally {
      setIsActivating(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const isActivated = status?.is_activated ?? false;
  const isExpired = status?.is_expired ?? false;
  const trialDaysLeft = status?.trial_days_left ?? 0;
  const machineCode = status?.machine_code ?? '——';

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-100">软件激活</h1>
        <p className="text-gray-400 mt-1">管理您的软件授权，激活后可无限期使用</p>
      </div>

      {/* 授权状态卡片 */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn(
          'rounded-xl border p-6',
          isActivated
            ? 'bg-green-500/10 border-green-500/30'
            : isExpired
            ? 'bg-red-500/10 border-red-500/30'
            : 'bg-yellow-500/10 border-yellow-500/30'
        )}
      >
        <div className="flex items-start gap-4">
          <div className={cn(
            'w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0',
            isActivated ? 'bg-green-500/20' : isExpired ? 'bg-red-500/20' : 'bg-yellow-500/20'
          )}>
            {isActivated ? (
              <ShieldCheckIcon className="w-6 h-6 text-green-400" />
            ) : isExpired ? (
              <ShieldExclamationIcon className="w-6 h-6 text-red-400" />
            ) : (
              <ExclamationTriangleIcon className="w-6 h-6 text-yellow-400" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className={cn(
              'text-lg font-semibold',
              isActivated ? 'text-green-400' : isExpired ? 'text-red-400' : 'text-yellow-400'
            )}>
              {isActivated ? '已激活（无限期使用）' : isExpired ? '试用期已结束' : `试用中（剩余 ${trialDaysLeft} 天）`}
            </h2>
            <p className="text-sm text-gray-400 mt-1">
              {isActivated
                ? '软件已成功激活，感谢您的支持！'
                : isExpired
                ? '您的 30 天试用期已到期，请输入激活码以继续使用。'
                : `您正在使用试用版，试用期共 30 天，剩余 ${trialDaysLeft} 天。激活后可永久使用。`}
            </p>
          </div>
        </div>
      </motion.div>

      {/* 机器码 */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-3">
        <h3 className="text-sm font-medium text-gray-300 flex items-center gap-2">
          <KeyIcon className="w-4 h-4 text-purple-400" />
          您的机器码
        </h3>
        <p className="text-xs text-gray-500">
          将此机器码发送给开发者，开发者会根据此码生成专属激活码。
        </p>
        <div className="flex items-center gap-3">
          <code className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-purple-300 font-mono text-lg tracking-widest text-center select-all">
            {machineCode}
          </code>
          <button
            onClick={handleCopyMachineCode}
            className="flex-shrink-0 flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-gray-800 hover:bg-gray-700 border border-gray-700 text-gray-300 text-sm transition-colors"
          >
            {copied ? (
              <CheckCircleIcon className="w-4 h-4 text-green-400" />
            ) : (
              <ClipboardDocumentIcon className="w-4 h-4" />
            )}
            {copied ? '已复制' : '复制'}
          </button>
        </div>
      </div>

      {/* 激活码输入（已激活时隐藏） */}
      {!isActivated && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-4"
        >
          <h3 className="text-sm font-medium text-gray-300">输入激活码</h3>
          <p className="text-xs text-gray-500">
            激活码格式：XXXXXX-XXXXXX-XXXXXX-XXXXXX（不区分大小写）
          </p>
          <input
            type="text"
            value={licenseKey}
            onChange={handleKeyChange}
            placeholder="XXXXXX-XXXXXX-XXXXXX-XXXXXX"
            maxLength={29}  // 24 hex + 3 dashes
            className={cn(
              'w-full bg-gray-800 border rounded-lg px-4 py-3',
              'text-gray-100 font-mono text-base tracking-widest text-center',
              'placeholder:text-gray-600 placeholder:tracking-normal',
              'focus:outline-none focus:ring-2 focus:ring-purple-500',
              'border-gray-700'
            )}
            spellCheck={false}
          />
          <button
            onClick={handleActivate}
            disabled={isActivating || licenseKey.replace(/-/g, '').length < 24}
            className={cn(
              'w-full py-3 rounded-lg font-medium text-sm transition-colors',
              isActivating || licenseKey.replace(/-/g, '').length < 24
                ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                : 'bg-purple-600 hover:bg-purple-700 text-white'
            )}
          >
            {isActivating ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                激活中…
              </span>
            ) : (
              '立即激活'
            )}
          </button>
        </motion.div>
      )}

      {/* 激活成功提示 */}
      {isActivated && (
        <div className="flex items-center gap-3 text-sm text-green-400 bg-green-500/10 border border-green-500/20 rounded-xl px-5 py-4">
          <CheckCircleIcon className="w-5 h-5 flex-shrink-0" />
          软件已激活，感谢您的支持！您可以无限期使用全部功能。
        </div>
      )}
    </div>
  );
};
