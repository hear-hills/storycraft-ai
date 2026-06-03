// frontend/src/pages/auth/RegisterPage.tsx

import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'react-hot-toast';
import { cn } from '@/lib/utils';

import {
  EnvelopeIcon,
  LockClosedIcon,
  UserIcon,
  EyeIcon,
  EyeSlashIcon,
  SparklesIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline';

const registerSchema = z.object({
  email: z.string().email('请输入有效的邮箱地址'),
  username: z
    .string()
    .min(3, '用户名至少3位')
    .max(20, '用户名最多20位')
    .regex(/^[a-zA-Z0-9_\u4e00-\u9fa5]+$/, '用户名只能包含字母、数字、下划线和中文'),
  displayName: z.string().optional(),
  password: z.string().min(1, '密码不能为空'),
  confirmPassword: z.string(),
  agreeToTerms: z.boolean().refine((val) => val === true, '请同意服务条款'),
}).refine((data) => data.password === data.confirmPassword, {
  message: '两次密码不一致',
  path: ['confirmPassword'],
});

type RegisterFormData = z.infer<typeof registerSchema>;

const PasswordStrength: React.FC<{ password: string }> = ({ password }) => {
  const checks = [
    { label: '密码非空', valid: password.trim().length > 0 },
  ];

  const strength = checks.filter((c) => c.valid).length;

  return (
    <div className="mt-2 space-y-1">
      <div className="flex gap-1">
        {[1, 2, 3, 4].map((level) => (
          <div
            key={level}
            className={cn(
              'h-1 flex-1 rounded-full transition-colors',
              level <= strength
                ? strength <= 2
                  ? 'bg-red-500'
                  : strength <= 3
                  ? 'bg-yellow-500'
                  : 'bg-green-500'
                : 'bg-gray-700'
            )}
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1">
        {checks.map((check, i) => (
          <div key={i} className="flex items-center gap-1">
            <CheckCircleIcon
              className={cn(
                'w-3 h-3',
                check.valid ? 'text-green-400' : 'text-gray-600'
              )}
            />
            <span
              className={cn(
                'text-xs',
                check.valid ? 'text-green-400' : 'text-gray-500'
              )}
            >
              {check.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { register: registerUser, isLoading } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      email: '',
      username: '',
      displayName: '',
      password: '',
      confirmPassword: '',
      agreeToTerms: false,
    },
  });

  const watchedPassword = watch('password');

  const onSubmit = async (data: RegisterFormData) => {
    try {
      await registerUser({
        email: data.email,
        username: data.username,
        password: data.password,
        displayName: data.displayName || data.username,
      });
      toast.success('注册成功！欢迎加入故事工坊');
      navigate('/dashboard');
    } catch (error: any) {
      const message = error.message || error.response?.data?.detail || '注册失败，请重试';
      toast.error(message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        {/* 返回欢迎页 */}
        <div className="text-center mb-2">
          <Link to="/" className="text-sm text-gray-500 hover:text-gray-300 transition-colors">
            ← 返回欢迎页
          </Link>
        </div>

        <div className="text-center mb-8">
          <motion.div
            whileHover={{ scale: 1.05, rotate: 5 }}
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 mb-4"
          >
            <SparklesIcon className="w-8 h-8 text-white" />
          </motion.div>
          <h1 className="text-2xl font-bold text-gray-200">创建你的账号</h1>
          <p className="text-gray-400 mt-2">开始你的AI辅助创作之旅</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                用户名 *
              </label>
              <div className="relative">
                <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                <input
                  type="text"
                  {...register('username')}
                  className={cn(
                    'w-full pl-10 pr-4 py-2.5 rounded-lg bg-gray-800 border text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-2 transition-colors',
                    errors.username
                      ? 'border-red-500 focus:ring-red-500/50'
                      : 'border-gray-700 focus:ring-purple-500/50 focus:border-purple-500'
                  )}
                  placeholder="你的笔名"
                />
              </div>
              {errors.username && (
                <p className="mt-1 text-sm text-red-400">{errors.username.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                显示名称
              </label>
              <input
                type="text"
                {...register('displayName')}
                className="w-full px-4 py-2.5 rounded-lg bg-gray-800 border border-gray-700 text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 transition-colors"
                placeholder="可选"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              邮箱地址 *
            </label>
            <div className="relative">
              <EnvelopeIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <input
                type="email"
                {...register('email')}
                className={cn(
                  'w-full pl-10 pr-4 py-2.5 rounded-lg bg-gray-800 border text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-2 transition-colors',
                  errors.email
                    ? 'border-red-500 focus:ring-red-500/50'
                    : 'border-gray-700 focus:ring-purple-500/50 focus:border-purple-500'
                )}
                placeholder="your@email.com"
              />
            </div>
            {errors.email && (
              <p className="mt-1 text-sm text-red-400">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              密码 *
            </label>
            <div className="relative">
              <LockClosedIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <input
                type={showPassword ? 'text' : 'password'}
                {...register('password')}
                className={cn(
                  'w-full pl-10 pr-12 py-2.5 rounded-lg bg-gray-800 border text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-2 transition-colors',
                  errors.password
                    ? 'border-red-500 focus:ring-red-500/50'
                    : 'border-gray-700 focus:ring-purple-500/50 focus:border-purple-500'
                )}
                placeholder="至少8位，包含大小写字母和数字"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
              >
                {showPassword ? (
                  <EyeSlashIcon className="w-5 h-5" />
                ) : (
                  <EyeIcon className="w-5 h-5" />
                )}
              </button>
            </div>
            <PasswordStrength password={watchedPassword} />
            {errors.password && (
              <p className="mt-1 text-sm text-red-400">{errors.password.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              确认密码 *
            </label>
            <div className="relative">
              <LockClosedIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                {...register('confirmPassword')}
                className={cn(
                  'w-full pl-10 pr-12 py-2.5 rounded-lg bg-gray-800 border text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-2 transition-colors',
                  errors.confirmPassword
                    ? 'border-red-500 focus:ring-red-500/50'
                    : 'border-gray-700 focus:ring-purple-500/50 focus:border-purple-500'
                )}
                placeholder="再次输入密码"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
              >
                {showConfirmPassword ? (
                  <EyeSlashIcon className="w-5 h-5" />
                ) : (
                  <EyeIcon className="w-5 h-5" />
                )}
              </button>
            </div>
            {errors.confirmPassword && (
              <p className="mt-1 text-sm text-red-400">{errors.confirmPassword.message}</p>
            )}
          </div>

          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              {...register('agreeToTerms')}
              className="mt-1 w-4 h-4 rounded border-gray-600 bg-gray-800 text-purple-600 focus:ring-purple-500"
            />
            <span className="text-sm text-gray-400">
              我已阅读并同意{' '}
              <a href="/terms" className="text-purple-400 hover:text-purple-300">
                服务条款
              </a>
              {' '}和{' '}
              <a href="/privacy" className="text-purple-400 hover:text-purple-300">
                隐私政策
              </a>
            </span>
          </label>
          {errors.agreeToTerms && (
            <p className="text-sm text-red-400">{errors.agreeToTerms.message}</p>
          )}

          <motion.button
            type="submit"
            disabled={isLoading}
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            className={cn(
              'w-full py-2.5 rounded-lg font-medium transition-colors',
              isLoading
                ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
                : 'bg-purple-600 hover:bg-purple-500 text-white'
            )}
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                注册中...
              </span>
            ) : (
              '创建账号'
            )}
          </motion.button>
        </form>

        <p className="text-center text-gray-500 mt-6">
          已有账号？{' '}
          <Link to="/login" className="text-purple-400 hover:text-purple-300 font-medium">
            立即登录
          </Link>
        </p>
      </motion.div>
    </div>
  );
};