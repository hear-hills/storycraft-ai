<p align="center">
  <h1 align="center">🎭 StoryCraft-AI</h1>
  <p align="center"><strong>AI驱动的全流程小说创作平台</strong></p>
  <p align="center">
    <em>为创意工作者打造的多Agent协作写作生态 | 从灵感到出版的完整陪伴</em>
  </p>
  <p align="center">
    <img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License">
    <img src="https://img.shields.io/badge/Python-3.11+-blue?logo=python" alt="Python">
    <img src="https://img.shields.io/badge/Node-18.0+-green?logo=node.js" alt="Node">
    <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react" alt="React">
    <img src="https://img.shields.io/badge/FastAPI-0.116-009688?logo=fastapi" alt="FastAPI">
    <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript" alt="TypeScript">
    <img src="https://img.shields.io/badge/PRs-welcome-brightgreen" alt="PRs Welcome">
  </p>
</p>

---

## 🎯 项目定位

**StoryCraft-AI** 是一个**智能小说创作工坊**，通过8个专业写作Agent（守护者）的协作，为编剧、小说家、网文作者提供**端到端的全流程创作支持**。

- 🚫 **不是**："写作助手" — 我们是**完整的创意团队**
- ✅ **是**：8个专业角色各司其职，从灵感孵化到最终出版的一站式解决方案

---

## ✨ 核心特性

### 1️⃣ **多Agent守护者网络** 
8个专业的AI写作守护者，实时协作：

| Agent | 职责 | 核心能力 |
|-------|------|--------|
| **ChiefEditor**（总编辑） | 流程编排与协调 | 统筹8个Agent，管理创作流程 |
| **CharacterArchitect**（人物建筑师） | 人物塑造与管理 | 人物设定、分区编辑、关系同步 |
| **PlotArchitect**（情节建筑师） | 情节设计与推演 | What-if推演、伏笔登记、冲突检测 |
| **WorldBuilder**（世界构建师） | 世界观设置 | 设定管理、规则推演、一致性检查 |
| **ThemeDeepener**（主题深化师） | 主题提升 | 主题词云、意义层次分析 |
| **EmotionRegulator**（情感调控师） | 情感管理 | 情感曲线、节拍建议、情绪分析 |
| **RhythmConductor**（节奏指挥师） | 节奏把控 | 节奏分析、变速建议、多章对比 |
| **LanguageAlchemist**（语言炼金师） | 语言润色 | 多档润色、重复检测、修辞优化 |

### 2️⃣ **全链路创作工坊**
覆盖小说创作的完整周期：

```
灵感孵化 → 大纲架构 → 人物塑造 → 世界构建 → 写作编辑 → 修订润色 → 出版中心
   ↓          ↓          ↓          ↓          ↓          ↓          ↓
灵感库    结构管理    关系镜像    规则体系    实时反馈    版本对比    格式转换
```

### 3️⃣ **AI驱动的语义理解**
集成 CodeGraph 知识图谱技术，提供：
- **代码级分析**：故事结构的逻辑校验
- **文本级理解**：语义、情感、一致性检测
- **关系图谱**：人物、情节、世界设定的关系网络

### 4️⃣ **实时协作与反馈**
- **WebSocket 实时通信**：编辑和AI反馈同步
- **Neo4j 关系图**：人物、情节、世界的知识管理
- **ChromaDB 语义索引**：快速检索相似内容
- **Redis 缓存**：高性能会话管理

### 5️⃣ **风格作家系统**（新增功能）
选择不同风格的虚拟作家来润色或撰写稿件：

🖌️ **墨白** — 古典文言风格  
🗡️ **冷锋** — 冷峻简洁风格  
🌸 **苏晚** — 诗意抒情风格  
⚡ **疾风** — 快节奏悬疑风格  
🎬 **幕后人** — 剧本式风格  
🌊 **意识流·澜** — 意识流风格  
🏔️ **苍山** — 史诗宏大风格  
🦇 **夜行者** — 暗黑哥特风格  
⬜ **白描** — 极简白描风格  
😏 **段子手·老白** — 幽默讽刺风格

---

## 🏗️ 项目架构

### 前端架构

**技术栈**：React 18 + TypeScript + Vite + TailwindCSS + Framer Motion

```
┌─────────────────────────────────────┐
│       StoryCraft Frontend            │
├─────────────────────────────────────┤
│  WritingWorkspace (核心编辑器)        │
│  OutlineEditor (大纲管理)            │
│  CharacterWorkshop (人物工坊)        │
│  WorldBuilder (世界构建)             │
│  RevisionMode (修订模式)             │
│  PublicationCenter (出版中心)        │
│  InspirationBoard (灵感库)           │
├─────────────────────────────────────┤
│  状态管理: Zustand + React Query    │
│  动画: Framer Motion                 │
│  样式: TailwindCSS                   │
└─────────────────────────────────────┘
```

### 后端架构

**技术栈**：FastAPI + SQLAlchemy + Neo4j + ChromaDB + Redis

```
┌─────────────────────────────────────┐
│        FastAPI Gateway               │
├─────────────────────────────────────┤
│ Auth | Project | Chat | Character   │
│ Editor | Inspiration | Plot | World  │
├─────────────────────────────────────┤
│      Service Layer                   │
│  WritingService | InspirationService │
├─────────────────────────────────────┤
│      8 AI Guardians                  │
│  (ChiefEditor, PlotArchitect, ...)  │
├─────────────────────────────────────┤
│      DeepSeek LLM API                │
├─────────────────────────────────────┤
│    Multi-Modal Storage               │
│  SQL(SQLite) | Graph(Neo4j)          │
│  Vector(ChromaDB) | Cache(Redis)     │
└─────────────────────────────────────┘
```

### 数据流

```mermaid
graph LR
    A["用户\n(Frontend)"] -->|REST/WebSocket| B["FastAPI\n(API Gateway)"]
    B --> C["Service Layer\n(WritingService)"]
    C --> D["ChiefEditor\n(Orchestrator)"]
    D --> E["8个Agent守护者\n(CharacterArchitect,PlotArchitect,...)"]
    E --> F["DeepSeek LLM\n(核心推理引擎)"]
    F --> G["存储层"]
    G -->|SQL| H["SQLite DB"]
    G -->|Graph| I["Neo4j\n(关系图)"]
    G -->|Vector| J["ChromaDB\n(语义索引)"]
    G -->|Cache| K["Redis"]
```

---

## 📦 项目结构

```
StoryCraft-ai/
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI 应用入口
│   │   ├── agents/                 # 8大守护者实现
│   │   │   ├── chief_editor.py
│   │   │   ├── character_architect.py
│   │   │   ├── plot_architect.py
│   │   │   ├── style_writers/      # 新增：风格作家模块
│   │   │   │   ├── base_writer.py
│   │   │   │   ├── writers/        # 10位风格作家实现
│   │   │   │   └── style_manager.py
│   │   │   └── ...
│   │   ├── api/                    # API 路由
│   │   │   ├── routes/
│   │   │   ├── auth.py
│   │   │   ├── character.py
│   │   │   └── ...
│   │   ├── services/               # 业务逻辑层
│   │   │   ├── writing_service.py
│   │   │   └── inspiration_service.py
│   │   ├── models/                 # 数据模型
│   │   ├── middleware/             # 中间件
│   │   ├── memory/                 # 内存管理
│   │   └── requirements.txt
│   └── ...
│
├── frontend/
│   ├── src/
│   │   ├── components/             # React 组件
│   │   │   ├── WritingWorkspace/
│   │   │   ├── CharacterWorkshop/
│   │   │   ├── StyleWriterPanel/   # 新增：风格作家UI
│   │   │   └── ...
│   │   ├── hooks/                  # React Hooks
│   │   ├── stores/                 # Zustand 状态
│   │   ├── services/               # API 服务
│   │   └── main.tsx
│   ├── vite.config.ts
│   └── package.json
│
├── codegraph/
│   ├── src/                        # 知识图谱引擎
│   ├── __tests__/
│   └── package.json
│
├── docs/
│   ├── PROJECT_OVERVIEW.md         # 详细项目说明
│   ├── ARCHITECTURE.md             # 架构设计文档
│   ├── STYLE_WRITERS.md            # 风格作家系统文档
│   └── API_GUIDE.md                # API 指南
│
└── README.md (本文件)
```

---

## 🚀 快速开始

### 环境要求

- **Node.js** ≥ 18.0
- **Python** ≥ 3.11
- **Docker** (可选，用于容器化)

### 后端启动

```bash
cd backend
python -m pip install -r app/requirements.txt
python -m uvicorn app.main:app --reload
```

后端将运行在 `http://localhost:8000`

### 前端启动

```bash
cd frontend
npm install
npm run dev
```

前端将运行在 `http://localhost:5173`

### Docker 启动（可选）

```bash
docker-compose up -d
```

---

## 📚 核心功能详解

### 1. 全流程创作

**灵感孵化**：
- 灵感库管理和分类
- AI 自动扩展灵感点

**大纲架构**：
- 章节结构管理
- What-if 推演系统

**人物塑造**：
- 人物设定卡（性格、背景、目标、缺陷）
- 人物关系镜像同步
- 言行一致性检查

**世界构建**：
- 世界观规则体系
- 一致性检查

**写作编辑**：
- 实时 AI 反馈
- 多Agent 建议汇总

**修订润色**：
- 多档润色选项
- 版本对比
- 修改建议追踪

**出版中心**：
- 格式转换（EPUB、PDF、DOCX）
- 发布管理

### 2. 风格作家系统（新增）

**核心特性**：
- 10 位虚拟作家，各具独特风格
- 风格参数化定义（句长、词汇、修辞等）
- 场景自适应风格切换
- 风格融合与混合
- 一致性检查

**使用流程**：
1. 在写作前选择风格作家
2. AI 按该风格进行创意、润色、建议
3. 支持中途切换风格
4. 修订时进行风格一致性检查

详见 [风格作家系统文档](docs/STYLE_WRITERS.md)

---

## 🔌 API 概览

### 认证

```bash
POST /api/auth/login
POST /api/auth/register
POST /api/auth/logout
```

### 项目管理

```bash
GET    /api/projects                # 获取用户项目列表
POST   /api/projects                # 创建新项目
GET    /api/projects/{id}           # 获取项目详情
PUT    /api/projects/{id}           # 更新项目
DELETE /api/projects/{id}           # 删除项目
```

### 人物管理

```bash
GET    /api/projects/{id}/characters
POST   /api/projects/{id}/characters
GET    /api/characters/{id}
PUT    /api/characters/{id}
DELETE /api/characters/{id}
```

### 写作与编辑

```bash
GET    /api/projects/{id}/manuscript
POST   /api/projects/{id}/manuscript/save
POST   /api/projects/{id}/manuscript/refine      # 调用风格作家进行润色
```

### 风格作家（新增）

```bash
GET    /api/style-writers              # 获取所有可用作家
GET    /api/style-writers/{id}         # 获取作家详情
POST   /api/projects/{id}/style-writer # 设置项目风格作家
POST   /api/refine/with-style          # 使用特定风格进行润色
```

更详见 [API 指南](docs/API_GUIDE.md)

---

## 🛠️ 技术栈详解

### 前端

| 技术 | 用途 |
|------|------|
| React 18 | UI 框架 |
| TypeScript | 类型安全 |
| Vite | 快速构建工具 |
| TailwindCSS | 样式方案 |
| Framer Motion | 动画库 |
| Zustand | 状态管理 |
| TanStack Query | 服务端数据同步 |
| Axios | HTTP 客户端 |
| Zod | 数据验证 |

### 后端

| 技术 | 用途 |
|------|------|
| FastAPI | Web 框架 |
| SQLAlchemy | ORM |
| Pydantic | 数据验证 |
| Neo4j | 关系图数据库 |
| ChromaDB | 向量存储 |
| Redis | 缓存/实时通信 |
| aiosqlite | 异步 SQLite |
| Python-jose | JWT 认证 |

### AI/LLM

| 技术 | 用途 |
|------|------|
| DeepSeek API | 核心 LLM 引擎 |
| OpenAI Client Lib | API 兼容客户端 |
| Embeddings | 文本向量化 |

### 代码智能

| 技术 | 用途 |
|------|------|
| CodeGraph | 知识图谱引擎 |
| Tree-sitter | 代码解析 |
| FTS5 | 全文搜索 |

---

## 📖 文档导航

| 文档 | 内容 |
|------|------|
| [项目详细介绍](docs/PROJECT_OVERVIEW.md) | 完整功能说明和设计思想 |
| [架构设计文档](docs/ARCHITECTURE.md) | 系统架构、数据流、设计模式 |
| [风格作家系统](docs/STYLE_WRITERS.md) | 10位作家详细设定、参数配置、使用指南 |
| [API 指南](docs/API_GUIDE.md) | 完整 API 参考和示例 |
| [开发指南](docs/DEVELOPMENT.md) | 本地开发、调试、测试指南 |

---

## 🎮 使用示例

### 场景 1：使用特定风格完成章节

```javascript
// 前端代码示例
const response = await api.refineWithStyle({
  projectId: 'project-123',
  content: '他推开门，走进房间。里面很暗，一个人也没有。',
  styleWriterId: 'mojbai',  // 墨白风格
  action: 'refine'
});

// 返回：古典文言风格的改写版本
```

### 场景 2：场景自适应风格

```javascript
// 标注场景类型，AI 自动选择合适风格
const response = await api.generateWithSceneStyle({
  projectId: 'project-123',
  sceneType: 'battle',  // 战斗场景自动选择"冷锋"风格
  prompt: '描写一场剑戟相交的决战...'
});
```

### 场景 3：风格一致性检查

```javascript
// 修订时进行风格一致性检查
const report = await api.checkStyleConsistency({
  projectId: 'project-123',
  styleWriterId: 'mojbai',
  fullManuscript: true
});

// 返回风格偏离报告、参数统计、改进建议
```

---

## 🤝 贡献指南

我们欢迎各种形式的贡献！

1. **Fork** 本仓库
2. 创建你的特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 打开一个 Pull Request

更详见 [CONTRIBUTING.md](CONTRIBUTING.md)

---

## 📝 许可证

本项目采用 [MIT 许可证](LICENSE)

---

## 👥 作者与维护者

- **创意设计**：StoryCraft 团队
- **技术实现**：Full-Stack AI Development Team

---

## 📞 联系与支持

- 📧 Email: support@storycraft.ai
- 💬 讨论区: [GitHub Discussions](https://github.com/storyCraft/issues)
- 🐛 问题反馈: [GitHub Issues](https://github.com/storyCraft/issues)

---

## 🎯 路线图

### 当前版本（v1.0）

✅ 8 大守护者基础框架  
✅ 全流程创作工坊  
✅ 基础 API 接口  
🔄 风格作家系统（开发中）  

### 计划中（v1.1+）

- 🎨 风格作家系统完整实现
- 📊 高级分析面板（冲突密度图、因果链校验）
- 🌐 多语言支持
- 🔗 集成第三方发布平台
- 📱 移动端 App
- 🤖 更多 Agent 特性

---

## 🌟 鸣谢

感谢所有贡献者和使用者的支持！

---

**Happy Writing! ✍️**
