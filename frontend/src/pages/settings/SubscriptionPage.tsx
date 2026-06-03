// frontend/src/pages/settings/SubscriptionPage.tsx

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import {
  CreditCardIcon,
  CheckIcon,
  SparklesIcon,
  RocketLaunchIcon,
  StarIcon,
} from '@heroicons/react/24/outline';

const plans = [
  {
    id: 'free',
    name: '免费版',
    price: '¥0',
    period: '/月',
    description: '适合初次尝试的创作者',
    icon: SparklesIcon,
    color: 'gray',
    gradient: 'from-gray-600 to-gray-500',
    features: [
      '3 个项目',
      '基础 AI 对话',
      '每日 50 次 AI 请求',
      '基础导出 (TXT)',
      '社区支持',
    ],
    limitations: [
      '不含高级 Agent',
      '无一致性检查',
      '无优先客服',
    ],
  },
  {
    id: 'pro',
    name: '专业版',
    price: '¥49',
    period: '/月',
    description: '适合认真创作的个人写作者',
    icon: RocketLaunchIcon,
    color: 'purple',
    gradient: 'from-purple-600 to-blue-600',
    popular: true,
    features: [
      '无限项目',
      '所有 AI 守护者',
      '每日 500 次 AI 请求',
      '全格式导出',
      '一致性检查',
      '优先客服',
      '版本历史 (30天)',
    ],
    limitations: [],
  },
  {
    id: 'team',
    name: '团队版',
    price: '¥149',
    period: '/月',
    description: '适合工作室和创作团队',
    icon: StarIcon,
    color: 'amber',
    gradient: 'from-amber-500 to-orange-500',
    features: [
      '专业版全部功能',
      '多人实时协作',
      '不限 AI 请求',
      '团队管理面板',
      '自定义 Agent',
      'API 接口访问',
      '永久版本历史',
      '专属客户经理',
    ],
    limitations: [],
  },
];

export const SubscriptionPage: React.FC = () => {
  const { user } = useAuth();
  const currentTier = user?.subscriptionTier || 'free';
  const [selectedPlan, setSelectedPlan] = useState(currentTier);
  const [isAnnual, setIsAnnual] = useState(false);

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-xl font-bold text-gray-100 flex items-center gap-2">
          <CreditCardIcon className="w-5 h-5 text-gray-500" />
          订阅管理
        </h1>
        <p className="text-sm text-gray-500 mt-1">选择适合你的创作计划</p>
      </motion.div>

      {/* 年/月切换 */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="flex items-center justify-center gap-3"
      >
        <span className={cn('text-sm', !isAnnual ? 'text-gray-200' : 'text-gray-500')}>月付</span>
        <button
          onClick={() => setIsAnnual(v => !v)}
          className={cn(
            'relative w-12 h-6 rounded-full transition-colors',
            isAnnual ? 'bg-purple-600' : 'bg-gray-700'
          )}
        >
          <motion.div
            animate={{ x: isAnnual ? 24 : 2 }}
            className="absolute top-1 w-4 h-4 rounded-full bg-white"
          />
        </button>
        <span className={cn('text-sm', isAnnual ? 'text-gray-200' : 'text-gray-500')}>
          年付
          <span className="ml-1 text-xs text-green-400">省20%</span>
        </span>
      </motion.div>

      {/* 套餐卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {plans.map((plan, i) => {
          const Icon = plan.icon;
          const isCurrent = currentTier === plan.id;
          const isSelected = selectedPlan === plan.id;
          const price = isAnnual && plan.price !== '¥0'
            ? `¥${Math.round(parseInt(plan.price.slice(1)) * 12 * 0.8)}`
            : plan.price;
          const period = plan.price === '¥0' ? '' : isAnnual ? '/年' : plan.period;

          return (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.1 }}
              onClick={() => setSelectedPlan(plan.id)}
              className={cn(
                'relative rounded-2xl border p-6 cursor-pointer transition-all',
                isSelected
                  ? 'border-purple-500/50 bg-gradient-to-br from-gray-900 to-purple-900/20 shadow-lg shadow-purple-500/10'
                  : 'border-gray-800 bg-gray-900/60 hover:border-gray-700'
              )}
            >
              {plan.popular && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-purple-600 to-blue-600 text-white text-xs font-medium shadow-lg">
                  最受欢迎
                </div>
              )}

              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    'w-10 h-10 rounded-xl flex items-center justify-center bg-gradient-to-br',
                    plan.gradient
                  )}>
                    <Icon className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-gray-100">{plan.name}</h3>
                    <p className="text-xs text-gray-500">{plan.description}</p>
                  </div>
                </div>

                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-gray-100">{price}</span>
                  <span className="text-sm text-gray-500">{period}</span>
                </div>

                {/* 功能列表 */}
                <div className="space-y-2 pt-2 border-t border-gray-800">
                  {plan.features.map((feature, j) => (
                    <div key={j} className="flex items-center gap-2 text-sm text-gray-300">
                      <CheckIcon className="w-4 h-4 text-green-500 flex-shrink-0" />
                      {feature}
                    </div>
                  ))}
                  {plan.limitations.map((lim, j) => (
                    <div key={j} className="flex items-center gap-2 text-sm text-gray-600">
                      <span className="w-4 h-4 flex items-center justify-center text-xs flex-shrink-0">✗</span>
                      {lim}
                    </div>
                  ))}
                </div>

                {/* 按钮 */}
                <button
                  className={cn(
                    'w-full py-2.5 rounded-xl text-sm font-medium transition-all',
                    isCurrent
                      ? 'bg-gray-800 text-gray-400 cursor-default'
                      : plan.popular
                        ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:from-purple-500 hover:to-blue-500 shadow-lg shadow-purple-500/20'
                        : 'bg-gray-800 text-gray-300 hover:bg-gray-700 border border-gray-700'
                  )}
                  disabled={isCurrent}
                >
                  {isCurrent ? '当前方案' : plan.price === '¥0' ? '降级' : '升级'}
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* 底部提示 */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="text-center text-xs text-gray-600"
      >
        所有方案均包含 7 天无理由退款保证 · 随时取消订阅
      </motion.p>
    </div>
  );
};
