# StoryCraft-AI 项目详细概览

> 完整的AI驱动小说创作平台 — 系统设计、核心价值与实现路径

---

## 📋 目录

1. [项目背景与愿景](#项目背景与愿景)
2. [核心价值主张](#核心价值主张)
3. [系统架构](#系统架构)
4. [功能模块详解](#功能模块详解)
5. [8大守护者体系](#8大守护者体系)
6. [技术选型理由](#技术选型理由)
7. [数据模型](#数据模型)
8. [安全与性能](#安全与性能)
9. [集成规划](#集成规划)

---

## 项目背景与愿景

### 问题陈述

创意写作者（编剧、小说家、网文作者）面临的核心痛点：

1. **工具割裂**：大纲在Word、人物卡在Excel、写作在Scrivener、发布在各平台
2. **孤立反馈**：写完才发现人物性格不一致、情节逻辑漏洞、节奏拖沓
3. **重复劳动**：手工维护人物档案、情节时间线、世界观规则
4. **创意枯竭**：缺少专业的"创作顾问"团队
5. **风格不稳定**：全书文风时好时坏、不够鲜明

### 解决方案

**StoryCraft-AI** 提出一个全新的写作生态：

- 🎯 **一站式工坊**：灵感到出版的完整闭环
- 🤖 **虚拟创意团队**：8位专业守护者实时协作
- 🧠 **AI驱动理解**：通过知识图谱实现故事内部一致性检查
- 🎨 **风格鲜明**：10位虚拟作家，让每部作品都有独特文风
- ⚡ **实时反馈**：写到哪、反馈到哪，不再写完才发现问题

### 愿景

**赋能创意工作者，让他们专注创意本身，而非技术细节。**

---

## 核心价值主张

### 1. 创意协作，而非简单的"写作助手"

传统写作工具是**被动的**——等你写完、遇到问题、才给建议。

StoryCraft-AI 是**主动的守护者网络**——在每个创作阶段主动出击：

| 阶段 | 传统工具 | StoryCraft-AI |
|------|--------|-------------|
| **灵感孵化** | 记笔记 | AI 扩展灵感、提炼核心 |
| **大纲架构** | 手工列提纲 | AI What-if 推演、伏笔跟踪 |
| **人物塑造** | 填人物卡 | AI 自动检查言行一致性、关系冲突 |
| **情节写作** | 自由创作 | AI 实时检查逻辑、节奏、因果 |
| **修订润色** | 手工改稿 | AI 建议汇总、版本对比、风格统一 |

### 2. 多维度AI支持，而非单一"聪明建议"

8位守护者各有专长，形成一个**无缝协作**的团队：

```
                    ChiefEditor (总编辑)
                          |
    ┌─────┬─────┬─────┬───┼───┬─────┬─────┬──────┐
    |     |     |     |   |   |     |     |      |
  人物  情节  世界  主题 情感 节奏  对白  语言  (可扩展)
```

每位守护者专注一个维度，但又能感知其他维度的变化，形成**全息反馈**。

### 3. 本地知识管理，而非云端黑盒

**故事是一个复杂系统**：人物有性格弧线、情节有因果链、世界有规则体系。

StoryCraft-AI 使用 Neo4j + ChromaDB 构建**本地知识图谱**：

- 人物节点：性格、目标、缺陷、成长轨迹
- 情节节点：事件、因果关系、冲突矛盾
- 世界节点：规则、背景、文化、物理法则
- 边关系：人物如何推动情节、世界如何约束人物

这个图谱使 AI 能够：
- ✅ 检查人物言行是否一致
- ✅ 追踪因果链是否完整
- ✅ 识别伏笔是否已回收
- ✅ 检测情节冲突是否合理

### 4. 风格鲜明，而非"通用改写"

**关键洞察**：好的作品 = 完整故事 + 鲜明风格

大多数工具只能帮助"润色文字"，而 StoryCraft-AI 引入**风格作家系统**：

- 10位虚拟作家，各具独特文风
- 每位作家都有量化的风格参数（句长、词汇、修辞等）
- 用户选定一位作家，AI 全程保持该风格
- 支持场景切换、风格融合、一致性检查

例如：同一个场景，不同作家的效果：

```
原文：他推开门，走进房间。里面很暗，一个人也没有。

墨白（古典）：推扉而入，室内幽暗，不见人影。
冷锋（简洁）：门开了。房间是黑的。没人。
苏晚（抒情）：他的手还停在门把上，房间里暗得像被遗忘的梦...
疾风（悬疑）：推门——暗。空无一人。人刚走。
```

每位作家都是一个**完整的创作人格**，而非"风格滤镜"。

---

## 系统架构

### 分层架构

```
┌─────────────────────────────────────────────────┐
│           Frontend Layer (React)                  │
│  WritingWorkspace | CharacterWorkshop | ...      │
└──────────────────┬──────────────────────────────┘
                   │ REST / WebSocket
┌──────────────────▼──────────────────────────────┐
│         API Gateway (FastAPI)                    │
│  Auth | Project | Character | Plot | ...        │
└──────────────────┬──────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────┐
│         Service Layer                            │
│  WritingService | InspirationService | ...      │
└──────────────────┬──────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────┐
│      8 AI Guardians (Agent Layer)                │
│  ChiefEditor | CharacterArchitect | ...         │
│  └─ StyleWriters (新增：10位风格作家)           │
└──────────────────┬──────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────┐
│      LLM Integration Layer                       │
│  DeepSeek API (OpenAI Compatible)               │
└──────────────────┬──────────────────────────────┘
                   │
┌────────┬─────────┼──────────┬─────────┐
│        │         │          │         │
▼        ▼         ▼          ▼         ▼
SQLite  Neo4j   ChromaDB    Redis    External
(SQL)   (Graph) (Vector)    (Cache)   APIs
```

### 关键设计原则

#### 1. **事件驱动架构**

系统内部通过事件总线（`StoryStateBus`）协调各个模块：

```python
# 当用户修改人物时，自动触发：
on_character_updated:
  ├─ CharacterArchitect 更新人物档案
  ├─ PlotArchitect 检查是否影响相关情节
  ├─ WorldBuilder 检查是否违反世界规则
  ├─ LanguageAlchemist 检查言行是否一致
  └─ WebSocket 实时推送前端
```

#### 2. **多模态存储**

不同类型的数据存储在最适合的地方：

| 数据类型 | 存储 | 用途 |
|---------|------|------|
| 结构化（用户、项目、设置） | SQLite | ACID保证、查询灵活 |
| 关系型（人物关系、情节因果） | Neo4j | 图查询、路径分析 |
| 向量型（文本相似度、语义） | ChromaDB | 向量检索、相似匹配 |
| 临时（会话、缓存） | Redis | 高性能读写、实时 |

#### 3. **异步优先**

所有 I/O 操作都是异步的，支持高并发：

```python
async def refine_with_style(project_id, content, style_id):
    # 并行执行多个Agent的分析
    char_check = asyncio.create_task(character_architect.check(content))
    plot_check = asyncio.create_task(plot_architect.check(content))
    style_check = asyncio.create_task(style_writer.refine(content, style_id))
    
    results = await asyncio.gather(char_check, plot_check, style_check)
    return results
```

#### 4. **知识图谱驱动**

系统的核心是一个不断演化的故事知识图谱：

```
知识图谱 = 故事模型 + 推理引擎

故事模型（拓扑）：
  Node: Character | Plot | World | Theme | ...
  Edge: causes | references | violates | ...

推理引擎（算法）：
  路径查询：从人物A到情节B，是否有因果链
  一致性检查：新信息是否与已有信息冲突
  伏笔追踪：哪些伏笔还未回收
  影响分析：人物性格改变会如何影响情节
```

---

## 功能模块详解

### 模块 1：灵感孵化工坊

**功能**：
- 灵感库的分类管理
- AI自动扩展灵感（一个题材 → 10个可能的故事角度）
- 灵感的"可行性评分"

**数据模型**：

```python
class InspirationNode:
    id: str
    title: str          # "寻宝冒险"
    description: str    # 灵感的简短描述
    category: str       # "adventure" | "romance" | ...
    tags: List[str]     # 便于分类和检索
    variations: List[str]  # AI扩展的变体
    feasibility: float   # 可行性评分 (0-1)
    created_at: datetime
    updated_at: datetime
```

### 模块 2：大纲架构工坊

**功能**：
- 章节和段落的树形管理
- What-if 推演（"如果这个角色死了会怎样"）
- 伏笔登记与回收清单

**关键能力**：

```python
# What-if 推演
what_if_results = plot_architect.simulate(
    original_plot="主角在第5章死亡",
    intervention="改为第15章死亡"
)
# 返回：后续情节需要的调整、角色关系的变化等

# 伏笔追踪
uncollected_foreshadowings = plot_architect.get_foreshadowing_report()
# 返回：哪些伏笔还未回收、建议在哪一章回收
```

### 模块 3：人物工坊

**功能**：
- 人物档案管理（性格、背景、目标、缺陷）
- **关系镜像同步**：自动检测人物关系，相互同步更新
- 言行一致性检查
- 人物成长轨迹可视化

**关键能力**：

```python
# 关系镜像同步
# 如果小红的档案说"她是小明的妹妹"
# 系统会自动检查小明的档案，如果不一致则提示冲突

# 言行一致性检查
inconsistencies = character_architect.check_consistency(
    character_id="xiaoming",
    new_dialogue="我这辈子最讨厌背叛"  # 新对白
)
if character_has_trait("背信弃义"):
    return ["警告：对白与性格特征冲突"]
```

### 模块 4：世界构建工坊

**功能**：
- 世界观规则体系
- 魔法系统 / 科技系统的详细定义
- 一致性检查（"魔法不应该凭空创造物质"）

**数据结构**：

```python
class WorldRule:
    name: str           # "能量守恒定律"
    description: str
    exceptions: List[str]  # 规则的例外
    enforcement_level: str  # "strict" | "soft" | "narrative"
```

### 模块 5：写作编辑工坊

**功能**：
- 实时写作界面
- 多Agent实时反馈
- 内联建议（鼠标悬停显示）

**反馈类型**：

| Agent | 反馈内容 |
|-------|--------|
| CharacterArchitect | "这个对话与人物性格不符" |
| PlotArchitect | "情节逻辑有漏洞，建议补充..." |
| WorldBuilder | "这违反了世界规则..." |
| RhythmConductor | "这段节奏过慢，建议..." |
| LanguageAlchemist | "重复词汇过多，可考虑..." |

### 模块 6：修订与润色工坊

**功能**：
- 多档润色（精准、诗意、凌厉等）
- 版本对比（高亮显示修改部分）
- 修改建议的追踪（作者可以接受/拒绝）
- **风格一致性检查**（新增）

**核心工作流**：

```
原文 → 分析 → 多档润色 → 版本对比 → 风格检查 → 最终稿
  ▲                                           │
  └───────────────────────────────────────────┘
                  用户选择
```

### 模块 7：出版中心

**功能**：
- 格式转换（EPUB、PDF、DOCX）
- 发布管理（纠正格式、添加元数据）
- 多平台导出

---

## 8大守护者体系

### 体系概览

```
              ChiefEditor (总编辑)
              编排、协调、最终决策
                      |
    ┌─────────────────┼─────────────────┐
    |         |         |         |
 Character  Plot    World    Theme
 Architect  Architect Builder  Deepener
    |         |         |         |
  └─────────────┬───────────────┘
                |
    ┌─────────┬─┴────────┬──────────┐
    |         |          |          |
 Emotion   Rhythm   Dialogue  Language
 Regulator Conductor Sculptor Alchemist
```

### 各个守护者的详细职责

#### ChiefEditor (总编辑)

**职责**：编排流程、协调所有Agent、做最终决策

**能力**：
- 理解用户的创作意图
- 向其他Agent分配任务
- 整合多个Agent的建议
- 做出一致性判断

**示例交互**：

```python
user_input: "我想改变主角的性格，从温柔变得冷硬"

chief_editor:
  1. 告知 CharacterArchitect 更新性格定义
  2. 询问 PlotArchitect 这是否影响情节
  3. 提醒 LanguageAlchemist 检查对白一致性
  4. 返回综合建议给用户
```

#### CharacterArchitect (人物建筑师)

**职责**：人物塑造、关系管理、一致性检查

**能力**：
- 生成人物档案
- 检查言行一致性
- 管理人物关系（关系镜像同步）
- 追踪人物成长轨迹

**数据管理**：

```python
Character = {
  "基础信息": {name, age, gender, background},
  "性格维度": {
    "开放性": 0.7,      # 五大人格模型
    "责任性": 0.5,
    ...
  },
  "动机与冲突": {
    "主要目标": "复仇",
    "内在冲突": "想复仇但又无法伤害朋友",
    "缺陷": "固执"
  },
  "关系网络": {
    "小红": {"type": "妹妹", "conflict": "背叛"},
    ...
  },
  "成长轨迹": [...轨迹点...],
  "言行库": [对白、动作示例]
}
```

#### PlotArchitect (情节建筑师)

**职责**：情节设计、因果检查、冲突分析

**能力**：
- 设计情节弧线（setup → conflict → climax → resolution）
- What-if 推演
- 伏笔登记与回收
- 因果链校验

**示例功能**：

```python
# 伏笔回收清单
foreshadowing_checklist = {
  "第3章：发现的神秘钥匙": {
    "引入": "第3章第5段",
    "回收": "未回收",  # ⚠️ 警告
    "建议": "在第25章回收，用来打开古城大门"
  },
  ...
}
```

#### WorldBuilder (世界构建师)

**职责**：世界观设置、规则体系、一致性检查

**能力**：
- 定义魔法/科技系统
- 建立世界规则
- 检查规则冲突
- 一致性验证

**规则示例**：

```python
world_rules = [
  {
    "name": "魔法消耗生命值",
    "description": "每次施法都会消耗施术者的生命值",
    "exceptions": ["圣杯可以补充生命值"],
    "enforcement": "strict"
  },
  ...
]
```

#### ThemeDeepener (主题深化师)

**职责**：主题提升、意义层面的分析

**能力**：
- 识别和追踪主题
- 建议主题深化的方式
- 分析象征意义

#### EmotionRegulator (情感调控师)

**职责**：情感管理、情感曲线分析

**能力**：
- 分析段落的情感基调
- 绘制整部作品的情感曲线
- 建议情感变化

**示例输出**：

```
情感曲线分析：
第1-5章：平缓（建立）
第6-10章：上升（冲突加剧）
第11-15章：低谷（绝望时刻）
第16-20章：回升（反转）
第21章：高峰（最终对决）

建议：第11-15章的低谷期可以加强一些温暖时刻，以避免过度沉闷
```

#### RhythmConductor (节奏指挥师)

**职责**：节奏把控、速度调整

**能力**：
- 分析每段的节奏（快/慢）
- 识别节奏问题（"中段过于拖沓"）
- 建议调整

**指标**：

```
节奏指标 = {
  "章节长度": 1200字,  # 平均
  "平均句长": 18字,
  "段落密度": 高,       # 段落切换频繁
  "对话占比": 35%,
  "动作占比": 45%,
  "描写占比": 20%
}
```

#### DialogueSculptor (对白雕刻师)

**职责**：对白分析与优化

**能力**：
- 检查对白是否符合人物特征
- 优化对白的自然性
- 提高潜台词的张力

#### LanguageAlchemist (语言炼金师)

**职责**：语言润色、文风优化

**能力**：
- 多档润色
- 重复词汇检测
- 修辞优化
- **风格作家集成**（与StyleWriters协作）

---

## 技术选型理由

### 为什么选择 FastAPI？

- ⚡ **性能高**：async/await 原生支持，可处理高并发
- 📚 **自动文档**：自动生成 OpenAPI 文档
- 🔒 **类型安全**：通过 Pydantic 验证请求/响应
- 🛠️ **开发快**：代码量少，生产力高

### 为什么选择 Neo4j？

故事天然是一个图：

- 人物 → 关系 → 人物
- 事件 → 因果 → 事件
- 世界规则 → 约束 → 角色行为

Neo4j 通过图查询实现：
- 路径查询："从人物A到人物B的最短影响路径"
- 关系分析："哪些人物形成了三角恋"
- 规则推演："如果X规则改变，Y会如何受影响"

### 为什么选择 ChromaDB？

- 📊 **向量存储**：快速找到相似的文本片段
- 🔍 **语义搜索**："找出所有表达'背叛'主题的段落"
- 💾 **轻量级**：无需部署大型向量数据库
- 🚀 **快速**：内存优先，查询极快

### 为什么选择 Redis？

- ⚡ **超快**：内存操作，适合会话/缓存
- 🔄 **Pub/Sub**：实时推送多个变化给前端
- 💾 **持久化**：可配置的持久化策略

### 为什么选择 React + TypeScript？

- 🎨 **组件化**：复杂UI易维护
- 📝 **类型安全**：TypeScript 捕捉大量错误
- ⚡ **性能**：虚拟DOM、高效渲染
- 📚 **生态**：丰富的库和工具

---

## 数据模型

### 核心实体

```python
# 用户与项目
User
  ├─ id
  ├─ email
  ├─ password_hash
  └─ projects: List[Project]

Project
  ├─ id
  ├─ title
  ├─ description
  ├─ owner_id
  ├─ style_writer_id  # 关联到风格作家
  ├─ characters: List[Character]
  ├─ plots: List[Plot]
  ├─ worlds: List[World]
  ├─ manuscript: Manuscript
  └─ created_at, updated_at

# 创意内容
Character
  ├─ id
  ├─ name
  ├─ age
  ├─ personality: Dict  # 五大人格模型
  ├─ background: str
  ├─ goals: List[str]
  ├─ flaws: List[str]
  ├─ relationships: Dict[str, Relationship]
  └─ consistent: bool  # 是否通过一致性检查

Plot
  ├─ id
  ├─ chapter
  ├─ content
  ├─ events: List[Event]
  ├─ foreshadowings: List[Foreshadowing]
  └─ consistency_score: float

World
  ├─ id
  ├─ name
  ├─ rules: List[WorldRule]
  ├─ magic_system: Optional[MagicSystem]
  └─ tech_system: Optional[TechSystem]

# 稿件
Manuscript
  ├─ id
  ├─ project_id
  ├─ content: str
  ├─ chapters: List[Chapter]
  ├─ version: int
  ├─ last_modified: datetime
  └─ style_report: StyleReport

# 风格相关
StyleWriter
  ├─ id
  ├─ name
  ├─ description
  ├─ characteristics: List[str]
  ├─ parameters: StyleParameters
  ├─ examples: List[str]
  └─ disabled_words: List[str]

StyleParameters
  ├─ sentence_length: Range  # (min, max, avg)
  ├─ adjective_density: float  # 0-1
  ├─ rhetoric_preference: Dict
  ├─ dialogue_percentage: float
  └─ ...其他参数
```

### 关系模型（Neo4j）

```
(:Character) -[:RELATES_TO]-> (:Character)  # 人物关系
(:Character) -[:APPEARS_IN]-> (:Plot)      # 人物出现在情节
(:Plot) -[:CAUSES]-> (:Plot)                # 情节因果
(:Plot) -[:VIOLATES]-> (:WorldRule)         # 违反世界规则
(:Character) -[:HAS]-> (:Goal)              # 人物目标
(:Plot) -[:CONTAINS]-> (:Foreshadowing)    # 伏笔
```

---

## 安全与性能

### 安全策略

1. **身份认证**：JWT token，包含用户ID和权限
2. **授权控制**：确保用户只能访问自己的项目
3. **输入验证**：Pydantic 自动验证所有输入
4. **SQL注入防护**：SQLAlchemy ORM 自动防护
5. **速率限制**：防止滥用

### 性能优化

1. **异步操作**：所有 I/O 都是异步的
2. **缓存策略**：
   - Redis 缓存热数据
   - 前端本地缓存
3. **查询优化**：
   - Neo4j 索引
   - ChromaDB 向量索引
4. **增量同步**：不是全量更新，而是增量
5. **连接池**：数据库连接复用

---

## 集成规划

### 第一阶段（v1.0）- 已完成

- ✅ 基础架构搭建
- ✅ 8个守护者框架
- ✅ 基本API接口
- ✅ 前端基础功能

### 第二阶段（v1.1）- 当前开发

- 🔄 风格作家系统完整实现
- 🔄 高级分析面板
- 🔄 更多Agent特性

### 第三阶段（v1.2+）- 规划中

- 📅 多语言支持
- 📅 移动端 App
- 📅 第三方平台集成
- 📅 更多虚拟作家风格

---

## 总结

StoryCraft-AI 不只是一个"写作工具"，而是一个**完整的创意生态**：

- 🎯 **以创意为中心**，而非工具
- 🤖 **多维度AI协作**，而非单一助手
- 📊 **知识图谱驱动**，确保一致性
- 🎨 **风格鲜明**，每部作品独特

通过这个系统，创意工作者可以专注于**创意本身**，而不是被工具细节所困扰。

