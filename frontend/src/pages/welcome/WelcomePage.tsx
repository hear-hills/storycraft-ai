// frontend/src/pages/welcome/WelcomePage.tsx

import React from 'react';
import { Link } from 'react-router-dom';
import { motion, type Variants } from 'framer-motion';

/* ===== 图标组件（内联 SVG，避免额外依赖） ===== */

const LogoIcon: React.FC = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
    <rect width="32" height="32" rx="8" fill="#19B7A5" />
    <path d="M8 22V10l6 6-6 6z" fill="#fff" opacity="0.9" />
    <path d="M16 22V10l6 6-6 6z" fill="#fff" opacity="0.6" />
    <path d="M24 22V10l6 6-6 6z" fill="#fff" opacity="0.3" />
  </svg>
);

const BulbIcon: React.FC = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 18h6" />
    <path d="M10 22h4" />
    <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
  </svg>
);

const ShieldIcon: React.FC = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

const PenIcon: React.FC = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
  </svg>
);

const SparkleIcon: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
    <path d="M8 0a.5.5 0 0 1 .5.5v1.5a.5.5 0 0 1-1 0V.5A.5.5 0 0 1 8 0zM8 13.5a.5.5 0 0 1 .5.5v1.5a.5.5 0 0 1-1 0V14a.5.5 0 0 1 .5-.5zM3.05 3.05a.5.5 0 0 1 .707 0l1.06 1.06a.5.5 0 0 1-.707.707L3.05 3.757a.5.5 0 0 1 0-.707zM11.183 11.183a.5.5 0 0 1 .707 0l1.06 1.06a.5.5 0 0 1-.707.707l-1.06-1.06a.5.5 0 0 1 0-.707zM.5 8a.5.5 0 0 1 .5-.5h1.5a.5.5 0 0 1 0 1H1A.5.5 0 0 1 .5 8zM13.5 8a.5.5 0 0 1 .5-.5h1.5a.5.5 0 0 1 0 1H14a.5.5 0 0 1-.5-.5zM3.757 12.95a.5.5 0 0 1 0-.707l1.06-1.06a.5.5 0 0 1 .707.707l-1.06 1.06a.5.5 0 0 1-.707 0zM11.183 4.817a.5.5 0 0 1 0-.707l1.06-1.06a.5.5 0 0 1 .707.707l-1.06 1.06a.5.5 0 0 1-.707 0z"/>
  </svg>
);

/* ===== 动画变体 ===== */

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, delay: i * 0.08, ease: 'easeOut' as const },
  }),
};

const staggerContainer: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.08, delayChildren: 0.1 },
  },
};

/* ===== 子组件 ===== */

/** 顶部导航 */
const TopNav: React.FC = () => (
  <nav
    style={{
      height: 72,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
    }}
    className="welcome-container"
  >
    {/* Logo */}
    <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none' }}>
      <LogoIcon />
      <span style={{ fontSize: 18, fontWeight: 600, color: 'var(--text-strong)', letterSpacing: '0.02em' }}>
        故事工坊 <span style={{ fontWeight: 400, color: 'var(--text-muted)', fontSize: 14 }}>StoryCraft</span>
      </span>
    </Link>

    {/* 按钮组 */}
    <div style={{ display: 'flex', gap: 12 }}>
      <Link to="/login" className="btn btn-secondary btn-h40">
        登录
      </Link>
      <Link to="/register" className="btn btn-primary btn-h40">
        免费开始
      </Link>
    </div>
  </nav>
);

/** Hero 首屏 */
const HeroSection: React.FC = () => (
  <section
    className="hero-gradient"
    style={{
      position: 'relative',
      minHeight: 620,
      display: 'flex',
      alignItems: 'center',
    }}
  >
    <div className="welcome-container" style={{ width: '100%' }}>
      <div style={{ display: 'flex', gap: 80, alignItems: 'center' }}>
        {/* 左栏 */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={staggerContainer}
          style={{ flex: '7 0 0', maxWidth: 680 }}
        >
          <motion.h1
            variants={fadeUp}
            custom={0}
            style={{
              fontSize: 56,
              lineHeight: 1.15,
              fontWeight: 700,
              color: 'var(--text-strong)',
              margin: 0,
              letterSpacing: '-0.02em',
            }}
          >
            把灵感，写成一部能发布的作品
          </motion.h1>

          <motion.p
            variants={fadeUp}
            custom={1}
            style={{
              fontSize: 20,
              lineHeight: 1.6,
              fontWeight: 400,
              color: 'var(--text-muted)',
              maxWidth: 560,
              marginTop: 24,
              marginBottom: 0,
            }}
          >
            从人物设定到情节推进，从世界观校验到文风统一，故事工坊用多位创作守护者陪你完成整本创作。
          </motion.p>

          {/* CTA 按钮组 */}
          <motion.div
            variants={fadeUp}
            custom={2}
            style={{ display: 'flex', gap: 12, marginTop: 40 }}
          >
            <Link to="/register" className="btn btn-primary btn-h52" style={{ padding: '0 32px', fontSize: 17 }}>
              开始创作
            </Link>
            <Link to="/login" className="btn btn-secondary btn-h52" style={{ padding: '0 32px', fontSize: 17 }}>
              已有账号，去登录
            </Link>
          </motion.div>

          {/* 辅助信息行 */}
          <motion.div
            variants={fadeUp}
            custom={3}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              height: 24,
              marginTop: 20,
              color: 'var(--text-muted)',
              fontSize: 14,
            }}
          >
            <SparkleIcon />
            <span>已服务 12,000+ 创作者，累计生成 3,200 万字草稿</span>
          </motion.div>
        </motion.div>

        {/* 右栏 - 主视觉卡片 */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.3, ease: 'easeOut' }}
          style={{ flex: '5 0 0', display: 'flex', justifyContent: 'flex-end' }}
        >
          <div
            className="card"
            style={{
              width: 520,
              height: 420,
              borderRadius: 'var(--r4)',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              padding: 0,
            }}
          >
            {/* 顶部状态条 */}
            <div
              style={{
                height: 48,
                display: 'flex',
                alignItems: 'center',
                padding: '0 20px',
                borderBottom: '1px solid var(--border-soft)',
                gap: 8,
              }}
            >
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#E06C6C' }} />
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#F0B35F' }} />
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#2AB673' }} />
              <span style={{ marginLeft: 12, fontSize: 12, color: 'var(--text-muted)' }}>故事工坊 · 创作工作区</span>
            </div>

            {/* 中部故事流程可视区 */}
            <div
              style={{
                flex: 1,
                padding: '24px 20px',
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
              }}
            >
              {/* 模拟故事卡片 */}
              {[
                { label: '当前章节', value: '第三章 · 迷雾中的灯塔', color: 'var(--brand-500)' },
                { label: '写作进度', value: '已完成 2,340 / 5,000 字', color: 'var(--accent-500)' },
                { label: 'AI 建议', value: '2 条情节冲突待处理', color: 'var(--text-muted)' },
              ].map((item, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: 'var(--r1)',
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid var(--border-soft)',
                  }}
                >
                  <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{item.label}</span>
                  <span style={{ fontSize: 13, fontWeight: 500, color: item.color }}>{item.value}</span>
                </div>
              ))}
            </div>

            {/* 底部风格预览区 */}
            <div
              style={{
                height: 120,
                padding: '16px 20px',
                borderTop: '1px solid var(--border-soft)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>风格预览 · 诗意叙事</span>
              <p style={{ fontSize: 13, lineHeight: 1.7, color: 'var(--text-main)', margin: 0 }}>
                "雾气在灯塔周围盘旋，像是被遗忘的思绪。她握紧手中的信笺，纸页边缘已被汗水浸湿。"
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  </section>
);

/** 三大价值卡 */
const ValueCards: React.FC = () => {
  const cards = [
    {
      icon: <BulbIcon />,
      title: '灵感不再断档',
      desc: '输入一句想法，立刻扩展为可写的大纲分支与场景候选。',
    },
    {
      icon: <ShieldIcon />,
      title: '全局一致性守护',
      desc: '自动检查人物言行、情节因果、世界规则，减少返工。',
    },
    {
      icon: <PenIcon />,
      title: '风格稳定输出',
      desc: '选择你的写作风格后，章节改写与润色始终保持统一语气。',
    },
  ];

  return (
    <section style={{ padding: '96px 0' }}>
      <div className="welcome-container">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-80px' }}
          variants={staggerContainer}
          style={{ display: 'flex', gap: 24 }}
        >
          {cards.map((card, i) => (
            <motion.div
              key={i}
              variants={fadeUp}
              custom={i}
              className="card"
              style={{
                flex: 1,
                padding: 28,
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
              }}
            >
              {/* 图标容器 */}
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 'var(--r1)',
                  background: 'rgba(25, 183, 165, 0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--brand-500)',
                }}
              >
                {card.icon}
              </div>
              <h3 style={{ fontSize: 24, fontWeight: 600, color: 'var(--text-strong)', margin: 0 }}>
                {card.title}
              </h3>
              <p style={{ fontSize: 16, lineHeight: 1.7, color: 'var(--text-muted)', margin: 0 }}>
                {card.desc}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
};

/** 创作流程轴 */
const ProcessFlow: React.FC = () => {
  const steps = [
    { title: '灵感孵化', desc: '一句种子，扩展多条故事线' },
    { title: '大纲架构', desc: '章节目标与冲突自动对齐' },
    { title: '角色塑造', desc: '动机、缺陷、关系一图可见' },
    { title: '正文写作', desc: '边写边给结构与节奏建议' },
    { title: '修订强化', desc: '问题汇总，逐章精准改写' },
    { title: '发布准备', desc: '导出前一致性与完整度检查' },
  ];

  return (
    <section style={{ padding: '96px 0' }}>
      <div className="welcome-container">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-80px' }}
          variants={staggerContainer}
          style={{ textAlign: 'center' }}
        >
          <motion.h2
            variants={fadeUp}
            custom={0}
            style={{ fontSize: 36, fontWeight: 700, color: 'var(--text-strong)', margin: '0 0 64px' }}
          >
            从灵感到发布，完整创作链路
          </motion.h2>

          {/* 桌面端：水平流程 */}
          <motion.div
            variants={fadeUp}
            custom={1}
            className="desktop-flow"
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              position: 'relative',
              paddingTop: 8,
            }}
          >
            {/* 连接线 */}
            <div
              style={{
                position: 'absolute',
                top: 8,
                left: '8.3%',
                right: '8.3%',
                height: 2,
                background: 'var(--border-soft)',
              }}
            />
            {/* 已激活连接线 */}
            <div
              style={{
                position: 'absolute',
                top: 8,
                left: '8.3%',
                width: '83.4%',
                height: 2,
                background: 'linear-gradient(90deg, var(--brand-500) 0%, var(--brand-400) 50%, var(--border-soft) 100%)',
              }}
            />

            {steps.map((step, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  width: 160,
                  position: 'relative',
                }}
              >
                {/* 圆点 */}
                <div
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: '50%',
                    background: i < 3 ? 'var(--brand-500)' : 'var(--bg-2)',
                    border: '2px solid',
                    borderColor: i < 3 ? 'var(--brand-500)' : 'var(--border-soft)',
                    zIndex: 1,
                    marginBottom: 20,
                  }}
                />
                {/* 文案 */}
                <h4 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-strong)', margin: '0 0 6px' }}>
                  {step.title}
                </h4>
                <p style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-muted)', margin: 0 }}>
                  {step.desc}
                </p>
              </div>
            ))}
          </motion.div>

          {/* 移动端：竖向时间线 */}
          <motion.div
            variants={fadeUp}
            custom={1}
            className="mobile-flow"
            style={{ display: 'none', flexDirection: 'column', gap: 18, textAlign: 'left' }}
          >
            {steps.map((step, i) => (
              <div key={i} style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                <div
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: '50%',
                    background: 'var(--brand-500)',
                    marginTop: 4,
                    flexShrink: 0,
                  }}
                />
                <div>
                  <h4 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-strong)', margin: 0 }}>
                    {step.title}
                  </h4>
                  <p style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-muted)', margin: '4px 0 0' }}>
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};

/** 风格对比模块 */
const StyleCompare: React.FC = () => (
  <section style={{ padding: '96px 0' }}>
    <div className="welcome-container">
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: '-80px' }}
        variants={staggerContainer}
      >
        <motion.h2
          variants={fadeUp}
          custom={0}
          style={{
            fontSize: 36,
            fontWeight: 700,
            color: 'var(--text-strong)',
            textAlign: 'center',
            margin: '0 0 48px',
          }}
        >
          同一段内容，不同风格的表达力度
        </motion.h2>

        <motion.div
          variants={fadeUp}
          custom={1}
          style={{ display: 'flex', gap: 24 }}
        >
          {/* 左卡：原句 */}
          <div className="card" style={{ flex: 1, padding: 24 }}>
            <div
              style={{
                display: 'inline-block',
                padding: '4px 12px',
                borderRadius: 'var(--r1)',
                background: 'rgba(160,185,220,0.08)',
                fontSize: 13,
                fontWeight: 500,
                color: 'var(--text-muted)',
                marginBottom: 16,
              }}
            >
              原句
            </div>
            <p style={{ fontSize: 15, lineHeight: 1.8, color: 'var(--text-main)', margin: 0 }}>
              他走进房间，看到桌子上有一封信。他拿起信，读了起来。信的内容让他很惊讶，他没想到事情会是这样。
            </p>
          </div>

          {/* 右卡：风格改写 */}
          <div
            className="card"
            style={{
              flex: 1,
              padding: 24,
              borderColor: 'rgba(25, 183, 165, 0.3)',
              background: 'linear-gradient(135deg, rgba(25,183,165,0.06), rgba(25,183,165,0.02))',
            }}
          >
            <div
              style={{
                display: 'inline-block',
                padding: '4px 12px',
                borderRadius: 'var(--r1)',
                background: 'rgba(25, 183, 165, 0.12)',
                fontSize: 13,
                fontWeight: 500,
                color: 'var(--brand-500)',
                marginBottom: 16,
              }}
            >
              风格改写示例
            </div>
            <p style={{ fontSize: 15, lineHeight: 1.8, color: 'var(--text-main)', margin: 0 }}>
              门被推开时，午后的光线斜斜地切进房间。他的目光落在桌面上——那封米黄色的信笺静静躺着，像在等待一个早已注定的读者。指尖触到纸面的瞬间，一行行字迹将某个他从未设想过的真相，缓缓铺开。
            </p>
          </div>
        </motion.div>

        <motion.p
          variants={fadeUp}
          custom={2}
          style={{
            textAlign: 'center',
            fontSize: 14,
            color: 'var(--text-muted)',
            marginTop: 24,
          }}
        >
          你可以为整本书固定风格，也可按章节局部切换
        </motion.p>
      </motion.div>
    </div>
  </section>
);

/** 底部行动区 */
const BottomCTA: React.FC = () => (
  <section
    style={{
      height: 260,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      textAlign: 'center',
      borderTop: '1px solid var(--border-soft)',
    }}
  >
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-80px' }}
      variants={staggerContainer}
    >
      <motion.h2
        variants={fadeUp}
        custom={0}
        style={{ fontSize: 36, fontWeight: 700, color: 'var(--text-strong)', margin: '0 0 16px' }}
      >
        从今天开始，写完你的下一部作品
      </motion.h2>
      <motion.p
        variants={fadeUp}
        custom={1}
        style={{ fontSize: 14, color: 'var(--text-muted)', margin: '0 0 32px' }}
      >
        注册后即可创建第一个项目，体验完整创作链路。
      </motion.p>
      <motion.div variants={fadeUp} custom={2} style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
        <Link to="/register" className="btn btn-primary btn-h52" style={{ padding: '0 36px', fontSize: 17 }}>
          免费创建账号
        </Link>
        <Link to="/login" className="btn btn-secondary btn-h52" style={{ padding: '0 36px', fontSize: 17 }}>
          我已有账号
        </Link>
      </motion.div>
    </motion.div>
  </section>
);

/* ===== 主页面 ===== */

export const WelcomePage: React.FC = () => {
  return (
    <div style={{ background: 'var(--bg-0)', minHeight: '100vh' }}>
      {/* 顶部导航 */}
      <TopNav />

      {/* Hero 首屏 */}
      <HeroSection />

      {/* 三大价值卡 */}
      <ValueCards />

      {/* 创作流程轴 */}
      <ProcessFlow />

      {/* 风格对比模块 */}
      <StyleCompare />

      {/* 底部行动区 */}
      <BottomCTA />

      {/* 页脚 */}
      <footer
        style={{
          padding: '24px 0',
          textAlign: 'center',
          fontSize: 13,
          color: 'var(--text-muted)',
          borderTop: '1px solid var(--border-soft)',
        }}
      >
        © 2024 故事工坊 · AI辅助创作平台
      </footer>

      {/* 移动端适配样式 */}
      <style>{`
        @media (max-width: 768px) {
          .desktop-flow { display: none !important; }
          .mobile-flow { display: flex !important; }
        }
      `}</style>
    </div>
  );
};
