// frontend/src/pages/settings/APISettingsPage.tsx

import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { toast } from 'react-hot-toast';
import { api } from '@/services/api';
import {
  KeyIcon,
  EyeIcon,
  EyeSlashIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  SparklesIcon,
  ArrowPathIcon,
  InformationCircleIcon,
} from '@heroicons/react/24/outline';

const onlineModelOptions = [
  { id: 'deepseek-chat', name: 'DeepSeek Chat', desc: '通用对话模型，快速且高质量', recommended: true },
  { id: 'deepseek-reasoner', name: 'DeepSeek Reasoner', desc: '推理增强模型，适合复杂创作', recommended: false },
];

export const APISettingsPage: React.FC = () => {
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [backendType, setBackendType] = useState<'deepseek' | 'ollama'>('deepseek');
  const [selectedModel, setSelectedModel] = useState('deepseek-chat');
  const [localModelOptions, setLocalModelOptions] = useState<string[]>([]);
  const [maxTokens, setMaxTokens] = useState(4096);
  const [temperature, setTemperature] = useState(0.7);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<'success' | 'error' | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPassword, setSmtpPassword] = useState('');
  const [smtpFrom, setSmtpFrom] = useState('');
  const [smtpUseTls, setSmtpUseTls] = useState(true);
  const [smtpHasPassword, setSmtpHasPassword] = useState(false);
  const [isSavingSMTP, setIsSavingSMTP] = useState(false);
  const [hasStoredKey, setHasStoredKey] = useState(false);

  const modelOptions = useMemo(() => {
    if (backendType === 'deepseek') {
      return onlineModelOptions.map(item => ({
        id: item.id,
        name: item.name,
        desc: item.desc,
        recommended: item.recommended,
      }));
    }
    return localModelOptions.map(name => ({
      id: name,
      name,
      desc: '本地 Ollama 模型',
      recommended: false,
    }));
  }, [backendType, localModelOptions]);

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const response = await api.get('/chat/llm/config');
        const current = response.data?.current || {};
        const options = response.data?.options || {};
        const backend = current.backend === 'ollama' ? 'ollama' : 'deepseek';
        setBackendType(backend);

        const local = Array.isArray(options.local) ? options.local : [];
        setLocalModelOptions(local);

        const active = current.active_model || (backend === 'ollama' ? local[0] : 'deepseek-chat');
        if (active) {
          setSelectedModel(active);
        }
        setHasStoredKey(!!response.data?.has_api_key);
      } catch {
        // keep UI usable with defaults
      }

      try {
        const smtpResponse = await api.get('/chat/smtp/config');
        const smtp = smtpResponse.data || {};
        setSmtpHost(smtp.host || '');
        setSmtpPort(Number(smtp.port || 587));
        setSmtpUser(smtp.user || '');
        setSmtpFrom(smtp.from_email || '');
        setSmtpUseTls(!!smtp.use_tls);
        setSmtpHasPassword(!!smtp.has_password);
      } catch {
        // keep UI usable with defaults
      }
    };

    void loadConfig();
  }, []);

  const handleTest = () => {
    if (backendType === 'deepseek' && !apiKey.trim() && !hasStoredKey) {
      toast.error('请先输入 API Key');
      return;
    }
    setIsTesting(true);
    setTestResult(null);
    void api.post('/chat/llm/test', {
      backend: backendType,
      model: selectedModel,
      api_key: backendType === 'deepseek' ? (apiKey.trim() || undefined) : undefined,
    }).then(() => {
      setTestResult('success');
      toast.success('连接成功');
    }).catch((error) => {
      setTestResult('error');
      const detail = error?.response?.data?.detail;
      const message = detail?.message || detail || '连接失败';
      const hint = detail?.hint;
      toast.error(hint ? `${message}（${hint}）` : String(message));
    }).finally(() => {
      setIsTesting(false);
    });
  };

  const handleSave = () => {
    if (backendType === 'deepseek' && !apiKey.trim() && !hasStoredKey) {
      toast.error('请先填写 DeepSeek API Key 或切换至本地 Ollama');
      return;
    }
    setIsSaving(true);
    const payload: Record<string, unknown> = {
      backend: backendType,
      model: selectedModel,
      persist: true,
    };
    if (backendType === 'deepseek' && apiKey.trim()) {
      payload.api_key = apiKey.trim();
    }
    void api.put('/chat/llm/config', payload).then((response) => {
      setHasStoredKey(!!response.data?.has_api_key);
      if (backendType === 'deepseek' && apiKey.trim()) {
        setApiKey('');
      }
      toast.success('模型设置已保存并生效');
    }).catch((error) => {
      const detail = error?.response?.data?.detail;
      const message = detail?.message || '保存失败';
      const hint = detail?.hint;
      toast.error(hint ? `${message}（${hint}）` : message);
    }).finally(() => {
      setIsSaving(false);
    });
  };

  const handleSaveSMTP = () => {
    if (!smtpHost.trim()) {
      toast.error('请填写 SMTP Host');
      return;
    }
    if (!smtpFrom.trim()) {
      toast.error('请填写发件人邮箱');
      return;
    }
    setIsSavingSMTP(true);
    void api.put('/chat/smtp/config', {
      host: smtpHost.trim(),
      port: smtpPort,
      user: smtpUser.trim(),
      password: smtpPassword,
      from_email: smtpFrom.trim(),
      use_tls: smtpUseTls,
      persist: true,
    }).then((response) => {
      setSmtpHasPassword(!!response.data?.config?.has_password || smtpPassword.length > 0);
      setSmtpPassword('');
      toast.success('邮箱配置已保存');
    }).catch((error) => {
      const detail = error?.response?.data?.detail;
      const message = detail?.message || detail || '保存邮箱配置失败';
      toast.error(String(message));
    }).finally(() => {
      setIsSavingSMTP(false);
    });
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-xl font-bold text-gray-100 flex items-center gap-2">
          <KeyIcon className="w-5 h-5 text-gray-500" />
          API 设置
        </h1>
        <p className="text-sm text-gray-500 mt-1">配置线上模型或本地 Ollama 模型，并切换当前使用模型</p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-xl border border-gray-800 bg-gray-900/60 p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-gray-300">模型来源</h2>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              setBackendType('deepseek');
              setSelectedModel('deepseek-chat');
            }}
            className={cn(
              'px-3 py-2 rounded-lg text-sm border transition-colors',
              backendType === 'deepseek'
                ? 'border-purple-500/50 bg-purple-500/10 text-purple-300'
                : 'border-gray-700 bg-gray-800/50 text-gray-300 hover:border-gray-600'
            )}
          >
            线上模型（DeepSeek）
          </button>
          <button
            onClick={() => {
              setBackendType('ollama');
              setSelectedModel(localModelOptions[0] || '');
            }}
            className={cn(
              'px-3 py-2 rounded-lg text-sm border transition-colors',
              backendType === 'ollama'
                ? 'border-purple-500/50 bg-purple-500/10 text-purple-300'
                : 'border-gray-700 bg-gray-800/50 text-gray-300 hover:border-gray-600'
            )}
          >
            本地模型（Ollama）
          </button>
        </div>
      </motion.div>

      {/* ── API Key ──────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="rounded-xl border border-gray-800 bg-gray-900/60 p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-gray-300">API Key</h2>

        <div className="space-y-3">
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              value={apiKey}
              onChange={e => { setApiKey(e.target.value); setTestResult(null); }}
              placeholder={hasStoredKey ? '已保存（留空则沿用现有 Key）' : 'sk-xxxxxxxxxxxxxxxxxxxxxxxx'}
              className="w-full px-3 py-2.5 pr-20 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm font-mono outline-none focus:border-purple-500 transition-colors"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              <button
                onClick={() => setShowKey(v => !v)}
                className="p-1 rounded hover:bg-gray-700 text-gray-500"
              >
                {showKey ? <EyeSlashIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleTest}
              disabled={isTesting || (backendType === 'deepseek' && !apiKey.trim() && !hasStoredKey)}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-gray-800 text-gray-300 text-sm hover:bg-gray-700 transition-colors disabled:opacity-40 border border-gray-700"
            >
              <ArrowPathIcon className={cn('w-3.5 h-3.5', isTesting && 'animate-spin')} />
              {isTesting ? '测试中…' : '测试连接'}
            </button>

            {testResult === 'success' && (
              <motion.span
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center gap-1 text-xs text-green-400"
              >
                <CheckCircleIcon className="w-4 h-4" />
                连接成功
              </motion.span>
            )}
            {testResult === 'error' && (
              <motion.span
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                className="flex items-center gap-1 text-xs text-red-400"
              >
                <ExclamationTriangleIcon className="w-4 h-4" />
                连接失败，请检查 Key
              </motion.span>
            )}
          </div>

          <div className="flex items-start gap-2 text-xs text-gray-600 bg-gray-800/50 rounded-lg px-3 py-2">
            <InformationCircleIcon className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>API Key 仅存储在您的本地浏览器中，不会上传到服务器。您可在 <a href="https://platform.deepseek.com" target="_blank" rel="noopener" className="text-purple-400 hover:underline">platform.deepseek.com</a> 获取密钥。</span>
          </div>
        </div>
      </motion.div>

      {/* ── 模型选择 ──────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="rounded-xl border border-gray-800 bg-gray-900/60 p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-gray-300">模型选择</h2>
        {backendType === 'ollama' && modelOptions.length === 0 && (
          <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
            未检测到本地 Ollama 模型，请先执行模型拉取后再选择。
          </div>
        )}
        <div className="space-y-2">
          {modelOptions.map(model => (
            <button
              key={model.id}
              onClick={() => setSelectedModel(model.id)}
              className={cn(
                'w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors border',
                selectedModel === model.id
                  ? 'border-purple-500/50 bg-purple-500/10'
                  : 'border-gray-700 hover:border-gray-600 bg-gray-800/50'
              )}
            >
              <SparklesIcon className={cn('w-5 h-5', selectedModel === model.id ? 'text-purple-400' : 'text-gray-600')} />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className={cn('text-sm font-medium', selectedModel === model.id ? 'text-purple-300' : 'text-gray-300')}>
                    {model.name}
                  </span>
                  {model.recommended && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] bg-purple-500/20 text-purple-400">推荐</span>
                  )}
                </div>
                <div className="text-xs text-gray-500">{model.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </motion.div>

      {/* ── 参数设置 ──────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="rounded-xl border border-gray-800 bg-gray-900/60 p-5 space-y-5"
      >
        <h2 className="text-sm font-semibold text-gray-300">生成参数</h2>

        <div className="space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs text-gray-400">最大 Token 数</label>
              <span className="text-xs text-gray-500 font-mono">{maxTokens}</span>
            </div>
            <input
              type="range"
              min={512}
              max={8192}
              step={256}
              value={maxTokens}
              onChange={e => setMaxTokens(Number(e.target.value))}
              className="w-full h-1.5 bg-gray-800 rounded-full appearance-none cursor-pointer accent-purple-500"
            />
            <div className="flex justify-between text-[10px] text-gray-600 mt-1">
              <span>512</span>
              <span>8192</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs text-gray-400">温度 (创造性)</label>
              <span className="text-xs text-gray-500 font-mono">{temperature.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1.5}
              step={0.1}
              value={temperature}
              onChange={e => setTemperature(Number(e.target.value))}
              className="w-full h-1.5 bg-gray-800 rounded-full appearance-none cursor-pointer accent-purple-500"
            />
            <div className="flex justify-between text-[10px] text-gray-600 mt-1">
              <span>精确 (0)</span>
              <span>创造性 (1.5)</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* ── 保存 ──────────────── */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}>
        <button
          onClick={handleSave}
          disabled={isSaving || !selectedModel}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white text-sm font-medium transition-all disabled:opacity-50 shadow-lg shadow-purple-500/20"
        >
          {isSaving ? '保存中…' : '保存设置'}
        </button>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="rounded-xl border border-gray-800 bg-gray-900/60 p-5 space-y-4"
      >
        <h2 className="text-sm font-semibold text-gray-300">邮箱发送配置（SMTP）</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            value={smtpHost}
            onChange={(e) => setSmtpHost(e.target.value)}
            placeholder="SMTP Host，例如 smtp.qq.com"
            className="w-full px-3 py-2.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm"
          />
          <input
            value={smtpPort}
            onChange={(e) => setSmtpPort(Number(e.target.value || 587))}
            placeholder="SMTP Port"
            type="number"
            className="w-full px-3 py-2.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm"
          />
          <input
            value={smtpUser}
            onChange={(e) => setSmtpUser(e.target.value)}
            placeholder="SMTP 用户名"
            className="w-full px-3 py-2.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm"
          />
          <input
            value={smtpFrom}
            onChange={(e) => setSmtpFrom(e.target.value)}
            placeholder="发件人邮箱"
            className="w-full px-3 py-2.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm"
          />
          <input
            value={smtpPassword}
            onChange={(e) => setSmtpPassword(e.target.value)}
            placeholder={smtpHasPassword ? 'SMTP 密码（留空则保持不变）' : 'SMTP 密码/授权码'}
            type="password"
            className="w-full px-3 py-2.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 text-sm md:col-span-2"
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-300">
          <input
            type="checkbox"
            checked={smtpUseTls}
            onChange={(e) => setSmtpUseTls(e.target.checked)}
            className="w-4 h-4"
          />
          启用 TLS
        </label>
        <button
          onClick={handleSaveSMTP}
          disabled={isSavingSMTP}
          className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-all disabled:opacity-50"
        >
          {isSavingSMTP ? '保存中…' : '保存邮箱配置'}
        </button>
      </motion.div>
    </div>
  );
};
