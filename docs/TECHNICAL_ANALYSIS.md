# 🔬 StoryCraft-AI 技术特点深度分析

> 从 MCP、Hooks、Skills 到多 Agent 协作 — 全面解析项目的技术架构与设计模式

---

## 📑 目录

1. [MCP 服务器实现（CodeGraph 知识图谱引擎）](#1-mcp-服务器实现codegraph-知识图谱引擎)
2. [前端 React Hooks 体系](#2-前端-react-hooks-体系)
3. [后端 AI Agent 系统](#3-后端-ai-agent-系统)
4. [API 与服务层架构](#4-api-与服务层架构)
5. [多模态存储策略](#5-多模态存储策略)
6. [安全与中间件体系](#6-安全与中间件体系)
7. [Skills / 技能系统](#7-skills--技能系统)
8. [部署与 DevOps](#8-部署与-devops)

---

## 1. MCP 服务器实现（CodeGraph 知识图谱引擎）

### 1.1 什么是 MCP？

**MCP（Model Context Protocol）** 是 Anthropic 提出的开放协议，用于让 AI 模型安全地访问外部工具和数据源。StoryCraft-AI 通过 **CodeGraph** 内置了完整的 MCP 服务器实现。

### 1.2 MCP 服务器架构（三层模式）

```
┌─────────────────────────────────────────────────┐
│                  MCP Server                       │
│                                                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐       │
│  │  Direct   │  │  Proxy   │  │  Daemon  │       │
│  │   Mode    │  │   Mode   │  │   Mode   │       │
│  └─────┬────┘  └────┬─────┘  └────┬─────┘       │
│        │            │             │              │
│  ┌─────┴────────────┴─────────────┴──────┐       │
│  │            MCP Engine                  │       │
│  │  (CodeGraph Instance Manager)          │       │
│  └────────────────┬──────────────────────┘       │
│                   │                               │
│  ┌────────────────▼──────────────────────┐       │
│  │         Tool Handler                   │       │
│  │  9 个 MCP 工具：search, context, ...  │       │
│  └───────────────────────────────────────┘       │
└─────────────────────────────────────────────────┘
```

| 模式 | 说明 | 适用场景 |
|------|------|---------|
| **Direct 模式** | 单进程服务单个 MCP 客户端，通过 stdio 通信 | 开发调试、单用户使用 |
| **Proxy 模式** | 薄层 stdio↔socket 管道，连接到共享守护进程 | 多进程共享同一引擎实例 |
| **Daemon 模式** | 后台独立进程，通过 Unix domain socket / named pipe 服务多个客户端 | 生产环境、多用户并发 |

### 1.3 暴露的 MCP 工具（9个）

| 工具 | 功能 |
|------|------|
| `codegraph_search` | 语义搜索代码库 |
| `codegraph_context` | 获取符号的上下文信息 |
| `codegraph_callers` | 查找函数的所有调用者 |
| `codegraph_callees` | 查找函数调用的所有子函数 |
| `codegraph_impact` | 分析修改的影响范围 |
| `codegraph_node` | 获取知识图谱中节点的详细信息 |
| `codegraph_explore` | 探索知识图谱的邻接关系 |
| `codegraph_status` | 获取引擎状态 |
| `codegraph_files` | 列出项目文件 |
| `codegraph_trace` | 追踪数据流路径 |

### 1.4 通信协议

- **JSON-RPC 2.0** 作为通信协议
- **StdioTransport**：标准输入/输出传输
- **SocketTransport**：TCP socket 传输
- 支持 **PPID 看门狗**（Proxy 模式自动检测父进程退出）

### 1.5 CodeGraph 知识图谱引擎

```
┌─────────────────────────────────────────────┐
│              CodeGraph Engine                │
├─────────────────────────────────────────────┤
│  AST Parser (tree-sitter)                    │
│  ├─ Python, TypeScript, JavaScript           │
│  ├─ Rust, Go, Java, C/C++                   │
│  └─ 更多语言支持                             │
├─────────────────────────────────────────────┤
│  SQLite Storage (WAL 模式)                   │
│  ├─ Nodes (符号节点)                         │
│  ├─ Edges (引用关系边)                       │
│  └─ Files (文件映射)                         │
├─────────────────────────────────────────────┤
│  Graph Traversal                             │
│  ├─ BFS 遍历                                 │
│  ├─ 调用图分析                               │
│  ├─ 类型层次分析                             │
│  └─ 影响范围分析                             │
├─────────────────────────────────────────────┤
│  File Watcher (chokidar)                     │
│  └─ 自动同步文件变更到图谱                    │
└─────────────────────────────────────────────┘
```

**核心价值**：CodeGraph 将代码库转化为可查询的知识图谱，使 AI 能够理解代码结构、追踪调用关系、分析变更影响，从而提供更精准的代码智能支持。

---

## 2. 前端 React Hooks 体系

### 2.1 状态管理架构（双轨制）

```
┌─────────────────────────────────────────────────┐
│              前端状态管理层                        │
│                                                   │
│  ┌─────────────────┐    ┌───────────────────┐   │
│  │  Zustand Stores  │    │  React Contexts    │   │
│  │  (全局持久状态)   │    │  (全局配置状态)    │   │
│  ├─────────────────┤    ├───────────────────┤   │
│  │ useAuth         │    │ AuthContext        │   │
│  │ useEditor       │    │ ProjectContext     │   │
│  │                 │    │ ThemeContext       │   │
│  │                 │    │ WebSocketContext   │   │
│  └─────────────────┘    └───────────────────┘   │
│                                                   │
│  ┌───────────────────────────────────────────┐   │
│  │  业务逻辑 Hooks (useState + useCallback)   │   │
│  ├───────────────────────────────────────────┤   │
│  │ useAgent │ useAgentStream │ useProjects   │   │
│  │ useEditor (编辑器) │ useWebSocket         │   │
│  │ useThrottledStream │ useAuth (认证)       │   │
│  └───────────────────────────────────────────┘   │
└─────────────────────────────────────────────────┘
```

### 2.2 核心 Hooks 详解

#### `useAuth` — 认证状态管理（Zustand + persist）

```typescript
// 设计特点：
// 1. Zustand + persist 中间件，自动持久化到 localStorage
// 2. partialize 选择性持久化（排除 isLoading）
// 3. get() 方法内部读取最新状态，避免闭包陷阱
// 4. 支持多种登录方式：邮箱密码、桌面自动登录
// 5. 自动 token 刷新机制
```

**关键设计**：
- 使用 `persist` 中间件实现状态持久化
- `partialize` 过滤掉不需要持久化的字段（如 `isLoading`）
- 通过 `get()` 在异步方法中获取最新状态，避免闭包过期问题
- 支持 `desktopLogin` 桌面端自动登录模式

#### `useEditor` — 编辑器状态管理（Zustand）

```typescript
// 设计特点：
// 1. 完整的撤销/重做历史栈（最多 80 条记录）
// 2. 自动去重机制（比较前后内容）
// 3. 脏标记追踪（isDirty）
// 4. 自动保存触发
// 5. 中英文混合字数统计
```

**关键设计**：
- 历史栈实现：`past: string[]` + `future: string[]`
- 自动去重：`pushHistory()` 比较 `past[past.length - 1] !== content`
- 字数统计：同时支持中文字符和英文单词混合计数

#### `useAgent` / `useAgentStream` — AI Agent 对话管理

```typescript
// useAgent 设计特点：
// 1. AbortController 支持取消请求
// 2. SSE 流式数据解析（data: 前缀的 JSON 行）
// 3. 消息类型路由：routing → guardian_start → content → guardian_end
// 4. 当前守护者状态追踪

// useAgentStream 增强特性：
// 1. 更丰富的流式阶段状态机
//    idle → analyzing → routing → guardian_thinking → streaming → generating_card → complete/error
// 2. stopStreaming() — 通过 AbortController 中断
// 3. retryMessage() — 自动找到前一条用户消息重发
// 4. adoptContent() / discardContent() / editContent() — 内容管理
// 5. autoApplyMessage() — 自动应用 AI 建议到编辑器
```

**流式阶段状态机**：
```
idle → analyzing → routing → guardian_thinking → streaming → generating_card → complete
                                                                                  ↓
                                                                               error
```

#### `useWebSocket` — WebSocket 连接管理

```typescript
// 设计特点：
// 1. 自动重连机制（指数退避）
// 2. 连接状态追踪（connected / disconnected / reconnecting）
// 3. 消息路由分发
// 4. 心跳检测
// 5. 组件卸载自动断开
```

#### `useThrottledStream` — 节流失效控制

```typescript
// 设计特点：
// 1. 控制流式更新的频率，避免高频刷新导致 UI 卡顿
// 2. 可配置节流时间窗口
// 3. 保证最终数据一致性
```

### 2.3 工作区同步总线（`workspaceSyncBus.ts`）

```
┌─────────────────────────────────────────────────┐
│              WorkspaceSyncBus                     │
│                                                   │
│  事件类型：                                        │
│  ├─ character:updated — 人物更新                  │
│  ├─ plot:updated — 情节更新                       │
│  ├─ world:updated — 世界设定更新                  │
│  ├─ chapter:updated — 章节更新                    │
│  └─ project:switched — 项目切换                   │
│                                                   │
│  功能：                                            │
│  ├─ 跨组件状态同步（无需 prop drilling）           │
│  ├─ 防抖批量更新                                  │
│  └─ 组件生命周期自动清理                          │
└─────────────────────────────────────────────────┘
```

### 2.4 数据获取策略（TanStack React Query）

```typescript
// 设计特点：
// 1. 自动缓存管理（stale time / cache time）
// 2. 后台自动刷新（refetchOnWindowFocus）
// 3. 乐观更新（optimistic updates）
// 4. 错误重试机制
// 5. 加载状态统一管理（isLoading / isError / isSuccess）
```

---

## 3. 后端 AI Agent 系统

### 3.1 Agent 架构设计模式

```
┌─────────────────────────────────────────────────┐
│              Agent 架构模式                        │
│                                                   │
│  模板方法模式 (Template Method)                   │
│  ┌───────────────────────────────────────┐       │
│  │          BaseAgent (抽象基类)          │       │
│  │  ├─ execute() — 通用执行骨架          │       │
│  │  ├─ execute_stream() — 流式执行骨架   │       │
│  │  └─ build_system_prompt() — 抽象方法  │       │
│  └──────────┬────────────────────────────┘       │
│             │ 继承                                │
│  ┌──────────▼────────────────────────────┐       │
│  │  CharacterArchitect │ PlotArchitect   │       │
│  │  WorldBuilder │ ThemeDeepener         │       │
│  │  EmotionRegulator │ RhythmConductor   │       │
│  │  DialogueSculptor │ LanguageAlchemist │       │
│  └───────────────────────────────────────┘       │
│                                                   │
│  注册模式 (Registry)                               │
│  ┌───────────────────────────────────────┐       │
│  │         AgentRegistry (单例)           │       │
│  │  ├─ init_agents() — 启动时初始化      │       │
│  │  ├─ get_chief_editor() — 获取主编     │       │
│  │  └─ switch_llm_config() — 切换 LLM   │       │
│  └───────────────────────────────────────┘       │
│                                                   │
│  编排模式 (Orchestrator)                          │
│  ┌───────────────────────────────────────┐       │
│  │         ChiefEditor (主编)             │       │
│  │  ├─ 意图分析 → 路由决策               │       │
│  │  ├─ 单 Agent / 多 Agent 协同          │       │
│  │  └─ 结果融合 → 流式推送               │       │
│  └───────────────────────────────────────┘       │
└─────────────────────────────────────────────────┘
```

### 3.2 8 大守护者体系

| 守护者 | 类名 | 职责 | 核心能力 |
|--------|------|------|---------|
| 🎯 **总编辑** | `ChiefEditor` | 流程编排与协调 | 意图分析、路由决策、多 Agent 协同、结果融合 |
| 👤 **人物建筑师** | `CharacterArchitect` | 人物塑造与管理 | 人物设定、关系同步、言行一致性检查 |
| 📊 **情节建筑师** | `PlotArchitect` | 情节设计与推演 | What-if 推演、伏笔追踪、因果链校验 |
| 🌍 **世界构建师** | `WorldBuilder` | 世界观设置 | 规则体系管理、一致性检查 |
| 🎭 **主题深化师** | `ThemeDeepener` | 主题提升 | 主题词云、意义层次分析 |
| 💗 **情感调控师** | `EmotionRegulator` | 情感管理 | 情感曲线分析、情绪节拍建议 |
| 🎵 **节奏指挥师** | `RhythmConductor` | 节奏把控 | 节奏分析、变速建议、多章对比 |
| ✨ **语言炼金师** | `LanguageAlchemist` | 语言润色 | 多档润色、重复检测、修辞优化 |

### 3.3 多 Agent 协作机制（事件总线模式）

```
┌─────────────────────────────────────────────────┐
│              StoryStateBus                        │
│              (共享记忆中心)                        │
│                                                   │
│  功能：                                            │
│  ├─ 所有 Agent 通过 StateBus 读写共享状态         │
│  ├─ 提供 get_relevant_context() 获取上下文        │
│  ├─ 事件驱动：character_updated → 自动通知        │
│  └─ 增量更新，避免全量传输                       │
│                                                   │
│  工作流示例：                                      │
│  用户修改人物 → StateBus 通知 →                   │
│  ├─ CharacterArchitect 更新人物档案               │
│  ├─ PlotArchitect 检查情节影响                    │
│  ├─ WorldBuilder 检查世界规则冲突                 │
│  └─ WebSocket 实时推送到前端                      │
└─────────────────────────────────────────────────┘
```

### 3.4 LLM 集成层

```
┌─────────────────────────────────────────────────┐
│              LLM 集成架构                         │
│                                                   │
│  ┌───────────────────────────────────────┐       │
│  │         DeepSeekClient                │       │
│  │  ├─ 支持 DeepSeek API                 │       │
│  │  ├─ 支持 Ollama 本地部署              │       │
│  │  ├─ 运行时切换 LLM 配置               │       │
│  │  ├─ 自动回滚机制（切换失败恢复）       │       │
│  │  └─ 健康检查 / 模型信息查询           │       │
│  └───────────────────────────────────────┘       │
│                                                   │
│  错误处理：                                        │
│  ├─ LLMServiceError — 自定义异常层次              │
│  ├─ 重试机制（指数退避）                          │
│  ├─ 超时控制                                     │
│  └─ 降级策略（LLM 不可用时返回缓存/默认值）       │
└─────────────────────────────────────────────────┘
```

### 3.5 风格作家系统

```
┌─────────────────────────────────────────────────┐
│              风格作家系统                          │
│                                                   │
│  每位作家 = 系统提示词 + 风格参数 + Few-shot 示例  │
│              + 偏好词汇 + 禁用词汇                 │
│                                                   │
│  ┌───────────────────────────────────────┐       │
│  │          StyleWriter 基类              │       │
│  │  ├─ build_system_prompt()             │       │
│  │  ├─ get_style_parameters()            │       │
│  │  ├─ get_few_shot_examples()           │       │
│  │  └─ check_consistency()               │       │
│  └──────────┬────────────────────────────┘       │
│             │ 10 位作家实现                        │
│  ┌──────────▼────────────────────────────┐       │
│  │ 墨白 │ 冷锋 │ 苏晚 │ 疾风 │ 幕后人    │       │
│  │ 意识流·澜 │ 苍山 │ 夜行者 │ 白描     │       │
│  │ 段子手·老白                            │       │
│  └───────────────────────────────────────┘       │
│                                                   │
│  风格参数体系：                                     │
│  ├─ 句长控制 (min/max/average/variance)           │
│  ├─ 词汇等级 (文言词占比/成语频率/形容词密度)     │
│  ├─ 修辞偏好 (比喻/拟人/排比/通感频率)            │
│  ├─ 节奏参数 (整体速度/段落长度偏好)              │
│  ├─ 描写密度 (环境/外貌/动作/心理占比)            │
│  └─ 对话参数 (对话占比/潜台词密度)                │
└─────────────────────────────────────────────────┘
```

---

## 4. API 与服务层架构

### 4.1 路由设计（模块化 APIRouter）

| 路由模块 | 前缀 | 核心端点 |
|---------|------|---------|
| `auth.py` | `/api/auth` | login, register, refresh, logout, desktop-login |
| `project.py` | `/api/projects` | CRUD, collaborators, stats, overview |
| `editor.py` | `/api/editor` | chapters CRUD, reorder, ai-assist, revision |
| `chat.py` | `/api/chat` | message (stream/non-stream), llm-config |
| `character.py` | `/api/character` | characters CRUD, sync |
| `world.py` | `/api/world` | world-settings CRUD, sync |
| `inspiration.py` | `/api/inspiration` | cards, chat, branching, sync |
| `publication.py` | `/api/publication` | review, export, email, proofread |
| `plot.py` | `/api/plot` | what-if, foreshadowing |
| `license.py` | `/api/license` | status, activate |
| `backup.py` | `/api/backup` | list, create, download, restore |

### 4.2 WebSocket 双通道设计

```
通道一：/api/ws（通用 WebSocket）
├─ 连接认证（Token 验证）
├─ 消息类型：
│  ├─ agent:message — AI Agent 流式响应
│  ├─ editor:sync — 编辑器同步
│  ├─ project:update — 项目更新通知
│  └─ system:notification — 系统通知
└─ 心跳检测（ping/pong）

通道二：/api/chat/message/stream（专用流式通道）
├─ POST 请求，返回 SSE (Server-Sent Events)
├─ 专用于 AI Agent 对话的流式响应
└─ 支持 AbortController 中断
```

### 4.3 服务层架构

```
┌─────────────────────────────────────────────────┐
│              服务层架构                           │
│                                                   │
│  ┌───────────────────────────────────────┐       │
│  │         Service Layer                 │       │
│  │  ├─ WritingService — 写作服务         │       │
│  │  ├─ CharacterService — 人物服务       │       │
│  │  ├─ PlotService — 情节服务            │       │
│  │  ├─ WorldService — 世界设定服务       │       │
│  │  ├─ InspirationService — 灵感服务     │       │
│  │  ├─ ProjectService — 项目服务         │       │
│  │  ├─ AuthService — 认证服务            │       │
│  │  ├─ PublicationService — 出版服务     │       │
│  │  ├─ ExportService — 导出服务          │       │
│  │  ├─ LicenseService — 授权服务         │       │
│  │  └─ ConsistencyService — 一致性服务   │       │
│  └───────────────────────────────────────┘       │
│                                                   │
│  设计特点：                                        │
│  ├─ 业务逻辑与路由分离                             │
│  ├─ 服务间通过依赖注入协作                         │
│  ├─ 异步优先（async/await）                       │
│  └─ 统一错误处理（HTTPException 映射）             │
└─────────────────────────────────────────────────┘
```

---

## 5. 多模态存储策略

```
┌─────────────────────────────────────────────────┐
│              多模态存储架构                        │
│                                                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐       │
│  │  SQLite   │  │  Neo4j   │  │ ChromaDB │       │
│  │  (关系型)  │  │  (图数据库)│  │ (向量库) │       │
│  ├──────────┤  ├──────────┤  ├──────────┤       │
│  │ 用户     │  │ 人物关系  │  │ 文本语义  │       │
│  │ 项目     │  │ 情节因果  │  │ 相似度   │       │
│  │ 章节     │  │ 世界规则  │  │ 向量检索  │       │
│  │ 人物     │  │ 影响路径  │  │ 聚类分析  │       │
│  │ 授权     │  │ 冲突检测  │  │ 主题建模  │       │
│  └──────────┘  └──────────┘  └──────────┘       │
│                                                   │
│  ┌───────────────────────────────────────┐       │
│  │              Redis                     │       │
│  │  ├─ 会话缓存                          │       │
│  │  ├─ 实时通信 (Pub/Sub)                │       │
│  │  ├─ 速率限制计数器                    │       │
│  │  └─ 临时数据存储                      │       │
│  └───────────────────────────────────────┘       │
└─────────────────────────────────────────────────┘
```

| 存储 | 用途 | 优势 |
|------|------|------|
| **SQLite** | 结构化数据（用户、项目、章节） | ACID 保证、零配置、文件级便携 |
| **Neo4j** | 关系数据（人物关系、情节因果） | 图查询、路径分析、关系遍历 |
| **ChromaDB** | 向量数据（文本语义、相似度） | 向量检索、语义搜索、轻量级 |
| **Redis** | 缓存数据（会话、实时通信） | 高性能、Pub/Sub、内存操作 |

---

## 6. 安全与中间件体系

### 6.1 中间件链

```
请求进入 → CORSMiddleware → AuthMiddleware → LicenseCheckMiddleware → RateLimitMiddleware → 路由处理
                ↓                ↓                  ↓                      ↓
            跨域允许        JWT 验证         授权检查              速率限制
```

| 中间件 | 职责 | 实现方式 |
|--------|------|---------|
| **CORSMiddleware** | 跨域资源共享 | FastAPI 内置，配置允许的 origins |
| **AuthMiddleware** | JWT 认证 | 从 Header/Query/Cookie 提取 Token，验证签名和过期时间 |
| **LicenseCheckMiddleware** | 授权检查 | 检查用户授权状态，402 返回试用过期 |
| **RateLimitMiddleware** | 速率限制 | 基于 Redis 的滑动窗口计数器 |

### 6.2 安全机制

```
┌─────────────────────────────────────────────────┐
│              安全体系                             │
│                                                   │
│  认证 (Authentication)                            │
│  ├─ JWT (access_token + refresh_token)           │
│  ├─ 桌面端自动登录 (desktop-login)               │
│  └─ Token 刷新/撤销机制                          │
│                                                   │
│  授权 (Authorization)                             │
│  ├─ License 激活码验证                           │
│  ├─ 项目级权限控制                               │
│  └─ 角色权限 (user / admin)                      │
│                                                   │
│  防护 (Protection)                                │
│  ├─ 速率限制 (基于 Redis)                        │
│  ├─ 输入验证 (Pydantic)                          │
│  ├─ SQL 注入防护 (SQLAlchemy ORM)                │
│  └─ 密码加密 (bcrypt)                            │
└─────────────────────────────────────────────────┘
```

---

## 7. Skills / 技能系统

### 7.1 项目中的 Skills 概念

StoryCraft-AI 虽然没有独立的 "Skills 商店" 或 "技能市场"，但整个系统本质上是一个 **多技能协作平台**：

| 技能类型 | 实现方式 | 示例 |
|---------|---------|------|
| **Agent 技能** | 每个 Agent 是一个专业技能单元 | CharacterArchitect 的人物一致性检查技能 |
| **风格作家技能** | 每位作家是一种写作技能 | 墨白的古典文言写作技能 |
| **API 技能** | 每个 API 端点是一个可调用技能 | What-if 推演、伏笔追踪 |
| **MCP 工具技能** | CodeGraph 提供的代码智能工具 | codegraph_search、codegraph_impact |

### 7.2 Agent 能力自描述

每个 Agent 通过 `AgentCapability` 模型自描述其能力：

```python
class AgentCapability(BaseModel):
    name: str                    # 能力名称
    description: str             # 能力描述
    input_schema: dict           # 输入 Schema
    output_schema: dict          # 输出 Schema
```

这种设计使得：
- 前端可以动态发现 Agent 的能力
- 系统可以智能路由请求到合适的 Agent
- 新 Agent 可以即插即用，无需修改编排逻辑

### 7.3 技能组合与编排

```
用户请求 → ChiefEditor 分析意图
         ├─ 单一技能 → 直接路由到对应 Agent
         ├─ 组合技能 → 并行调用多个 Agent → 结果融合
         └─ 流程技能 → 按步骤编排多个 Agent
```

---

## 8. 部署与 DevOps

### 8.1 Docker 容器化

```yaml
# docker-compose.yml 定义了 5 个服务
services:
  backend:    # FastAPI 应用 (Python 3.11)
  frontend:   # Vite 开发服务器 (Node 20)
  redis:      # 缓存与实时通信 (Redis 7)
  chroma:     # 向量数据库 (ChromaDB)
  neo4j:      # 图数据库 (Neo4j 5)
```

### 8.2 部署架构

```
┌─────────────────────────────────────────────────┐
│              部署架构                             │
│                                                   │
│  开发环境：                                        │
│  ├─ 后端: uvicorn --reload (热重载)               │
│  ├─ 前端: vite dev (HMR 热更新)                   │
│  └─ 数据库: SQLite (文件级)                       │
│                                                   │
│  生产环境 (Docker)：                               │
│  ├─ 后端: uvicorn (多 worker)                     │
│  ├─ 前端: nginx + 静态文件                        │
│  ├─ 数据库: Neo4j + ChromaDB + Redis              │
│  └─ 反向代理: nginx/traefik                       │
│                                                   │
│  桌面端 (Electron)：                               │
│  ├─ main.js — 主进程                              │
│  ├─ preload.js — 预加载脚本                       │
│  └─ 内置 Python 后端                              │
└─────────────────────────────────────────────────┘
```

### 8.3 桌面端支持

项目通过 `desktop/` 目录提供 **Electron 桌面应用** 支持：
- `main.js` — Electron 主进程，管理窗口和系统菜单
- `preload.js` — 预加载脚本，暴露安全的 IPC 接口
- 内置 Python 后端，实现本地离线运行

---

## 📊 技术特点总结

| 维度 | 技术特点 | 设计模式 |
|------|---------|---------|
| **MCP** | CodeGraph 内置完整 MCP 服务器，三层模式（Direct/Proxy/Daemon） | JSON-RPC 2.0、传输层抽象 |
| **Hooks** | Zustand + React Context 双轨制，流式状态机，自动重连 | 观察者模式、状态机、发布订阅 |
| **Skills** | Agent 能力自描述，动态路由，即插即用 | 策略模式、注册模式、编排模式 |
| **Agent** | 8 大守护者 + 10 位风格作家，事件总线协作 | 模板方法、中介者、编排器 |
| **存储** | SQLite + Neo4j + ChromaDB + Redis 四库联动 | CQRS、多模态存储 |
| **安全** | JWT + License + 速率限制三层防护 | 中间件链、滑动窗口 |
| **部署** | Docker 容器化 + Electron 桌面端 | 微服务、容器化 |

---

> **StoryCraft-AI 的核心技术哲学**：通过 MCP 协议连接 AI 与工具，通过 Hooks 体系管理前端状态，通过 Skills/Agent 系统组织 AI 能力，最终构建一个可扩展、可协作的智能创作平台。
