# StoryCraft-AI 架构设计图

> 系统全景图、数据流、组件交互的可视化

---

## 📋 目录

1. [系统全景图](#系统全景图)
2. [分层架构](#分层架构)
3. [数据流](#数据流)
4. [8大守护者协作](#8大守护者协作)
5. [风格作家系统](#风格作家系统)
6. [实时通信](#实时通信)
7. [数据存储](#数据存储)
8. [部署架构](#部署架构)

---

## 系统全景图

```mermaid
graph TB
    subgraph Client["🖥️ 客户端层"]
        Web["Web 浏览器<br/>React + TypeScript"]
        Mobile["📱 移动端<br/>（计划中）"]
    end

    subgraph Frontend["🎨 前端应用"]
        WW["WritingWorkspace<br/>写作工坊"]
        CW["CharacterWorkshop<br/>人物工坊"]
        OE["OutlineEditor<br/>大纲编辑"]
        WB["WorldBuilder<br/>世界构建"]
        SWP["StyleWriterPanel<br/>风格面板"]
        RM["RevisionMode<br/>修订模式"]
        PC["PublicationCenter<br/>出版中心"]
        IB["InspirationBoard<br/>灵感库"]
    end

    subgraph Backend["⚙️ 后端服务"]
        API["FastAPI<br/>API Gateway"]
        Auth["AuthMiddleware<br/>认证中间件"]
        RL["RateLimit<br/>速率限制"]
    end

    subgraph Services["🔧 服务层"]
        WS["WritingService<br/>写作服务"]
        IS["InspirationService<br/>灵感服务"]
        PS["PublicationService<br/>出版服务"]
    end

    subgraph Agents["🤖 8大守护者"]
        CE["ChiefEditor<br/>总编辑"]
        CA["CharacterArchitect<br/>人物建筑师"]
        PA["PlotArchitect<br/>情节建筑师"]
        WBO["WorldBuilder<br/>世界构建师"]
        TD["ThemeDeepener<br/>主题深化师"]
        ER["EmotionRegulator<br/>情感调控师"]
        RC["RhythmConductor<br/>节奏指挥师"]
        DS["DialogueSculptor<br/>对白雕刻师"]
        LA["LanguageAlchemist<br/>语言炼金师"]
    end

    subgraph StyleWriters["🖌️ 风格作家"]
        SW1["墨白 - 古典"]
        SW2["冷锋 - 简洁"]
        SW3["苏晚 - 抒情"]
        SW4["其他7位..."]
    end

    subgraph LLM["🧠 LLM层"]
        DS1["DeepSeek API<br/>核心推理"]
        Embed["Embeddings<br/>向量化"]
    end

    subgraph Storage["💾 存储层"]
        SQLite["SQLite<br/>结构化数据"]
        Neo4j["Neo4j<br/>知识图谱"]
        ChromaDB["ChromaDB<br/>向量存储"]
        Redis["Redis<br/>缓存/实时"]
    end

    Web -->|REST/WebSocket| API
    Mobile -->|REST/WebSocket| API
    
    Frontend -->|数据| API
    API --> Auth
    Auth --> RL
    RL --> Services
    
    Services --> CE
    CE --> CA
    CE --> PA
    CE --> WBO
    CE --> TD
    CE --> ER
    CE --> RC
    CE --> DS
    LA --> SW1
    LA --> SW2
    LA --> SW3
    LA --> SW4
    
    CA & PA & WBO & TD & ER & RC & DS & LA -->|调用| DS1
    DS1 -->|返回结果| LA
    
    LA -->|返回建议| Services
    Services -->|更新| Storage
    
    Storage --> SQLite
    Storage --> Neo4j
    Storage --> ChromaDB
    Storage --> Redis
    
    Redis -->|实时推送| Web

    style Client fill:#e1f5ff
    style Frontend fill:#fff3e0
    style Backend fill:#f3e5f5
    style Services fill:#e8f5e9
    style Agents fill:#fce4ec
    style StyleWriters fill:#fff9c4
    style LLM fill:#ede7f6
    style Storage fill:#e0f2f1
```

---

## 分层架构

```mermaid
graph TD
    subgraph Presentation["表现层 (Presentation Layer)"]
        UI["Web UI (React)"]
        WS["WebSocket 实时更新"]
    end

    subgraph API_Layer["API 层 (API Layer)"]
        REST["REST Endpoints"]
        Auth_Middleware["Auth & Permission"]
        Request_Validation["Request Validation"]
        Response_Formatter["Response Formatting"]
    end

    subgraph Business["业务逻辑层 (Business Logic Layer)"]
        Services["Core Services"]
        State_Bus["State Bus<br/>事件总线"]
        Orchestration["Agent Orchestration<br/>Agent 编排"]
    end

    subgraph Agent_Layer["Agent 层 (Agent Layer)"]
        CE["ChiefEditor<br/>编排"]
        Core_Agents["7个专业 Agent"]
        Style_Writers["10位风格作家"]
    end

    subgraph LLM_Layer["LLM 层 (LLM Integration)"]
        Prompt_Engine["Prompt Engine<br/>提示词工程"]
        LLM_API["LLM API<br/>DeepSeek"]
        Cache["Response Cache<br/>响应缓存"]
    end

    subgraph Data_Layer["数据层 (Data Layer)"]
        SQL["SQL ORM<br/>SQLAlchemy"]
        Graph["Graph Query<br/>Neo4j"]
        Vector["Vector Store<br/>ChromaDB"]
        Cache_Layer["Cache Layer<br/>Redis"]
    end

    subgraph Infrastructure["基础设施层 (Infrastructure)"]
        DB["数据库"]
        Queue["消息队列"]
        Logging["日志系统"]
        Monitoring["监控告警"]
    end

    Presentation -->|请求| API_Layer
    API_Layer -->|业务逻辑| Business
    Business -->|编排| Agent_Layer
    Agent_Layer -->|调用| LLM_Layer
    LLM_Layer -->|持久化| Data_Layer
    Data_Layer -->|存储/检索| Infrastructure
    Infrastructure -->|返回| Data_Layer
    Data_Layer -->|结果| Agent_Layer
    Agent_Layer -->|响应| Business
    Business -->|更新| API_Layer
    API_Layer -->|推送| Presentation

    style Presentation fill:#e1f5ff
    style API_Layer fill:#fff3e0
    style Business fill:#f3e5f5
    style Agent_Layer fill:#fce4ec
    style LLM_Layer fill:#ede7f6
    style Data_Layer fill:#e0f2f1
    style Infrastructure fill:#ffe0b2
```

---

## 数据流

### 创建项目工作流

```mermaid
sequenceDiagram
    participant User as 用户
    participant Frontend as 前端
    participant API as API Gateway
    participant Service as WritingService
    participant CE as ChiefEditor
    participant DB as 数据库<br/>Neo4j/SQLite

    User->>Frontend: 创建项目
    Frontend->>API: POST /api/projects
    API->>API: 验证权限、格式
    API->>Service: create_project()
    Service->>CE: 初始化项目
    CE->>DB: 保存项目元数据
    CE->>DB: 创建知识图谱节点
    DB-->>CE: 确认
    CE-->>Service: 返回项目对象
    Service-->>API: 项目创建成功
    API-->>Frontend: 200 OK + project_id
    Frontend->>User: 显示项目
```

### 写作和实时反馈工作流

```mermaid
sequenceDiagram
    participant User as 用户
    participant Frontend as 前端
    participant WebSocket as WebSocket
    participant Service as WritingService
    participant Agents as 8个Agent
    participant LLM as LLM API
    participant Cache as Redis/ChromaDB

    User->>Frontend: 输入文本
    Frontend->>WebSocket: 发送增量更新
    WebSocket->>Service: 处理写作
    Service->>Service: 触发分析管道
    
    par Agent 并行分析
        Service->>Agents: 人物一致性检查
        Service->>Agents: 情节逻辑检查
        Service->>Agents: 世界规则检查
        Service->>Agents: 节奏分析
    end
    
    Agents->>Cache: 查询相关上下文
    Cache-->>Agents: 返回相似文本
    Agents->>LLM: 调用 DeepSeek
    LLM-->>Agents: 返回建议
    
    Agents->>Service: 建议汇总
    Service->>WebSocket: 实时推送建议
    WebSocket->>Frontend: 显示内联建议
    Frontend->>User: 用户看到建议
```

### 风格作家润色工作流

```mermaid
sequenceDiagram
    participant User as 用户
    participant Frontend as 前端
    participant API as API
    participant LA as LanguageAlchemist
    participant StyleWriters as 风格作家
    participant LLM as LLM
    participant Neo4j as Neo4j

    User->>Frontend: 选择文本 + 风格作家
    Frontend->>API: POST /api/refine/with-style
    API->>LA: 调用语言炼金师
    LA->>StyleWriters: 获取选定风格的参数
    StyleWriters-->>LA: 风格参数 + few-shot示例
    LA->>Neo4j: 查询上下文（人物、情节、世界）
    Neo4j-->>LA: 返回相关知识
    LA->>LLM: 生成提示词<br/>（风格参数 + 上下文 + 文本）
    LLM-->>LA: 返回改写版本
    LA->>LA: 验证改写符合风格参数
    LA-->>API: 返回改写结果 + 解释
    API-->>Frontend: 显示对比
    Frontend->>User: 用户选择接受/拒绝
```

---

## 8大守护者协作

```mermaid
graph TB
    User["👤 用户"]
    Input["📝 创意输入"]
    
    User -->|提供| Input
    Input -->|路由| CE["ChiefEditor<br/>总编辑"]
    
    CE -->|分析人物| CA["CharacterArchitect<br/>人物建筑师"]
    CE -->|分析情节| PA["PlotArchitect<br/>情节建筑师"]
    CE -->|分析世界| WBO["WorldBuilder<br/>世界构建师"]
    CE -->|分析主题| TD["ThemeDeepener<br/>主题深化师"]
    CE -->|分析情感| ER["EmotionRegulator<br/>情感调控师"]
    CE -->|分析节奏| RC["RhythmConductor<br/>节奏指挥师"]
    CE -->|分析对白| DS["DialogueSculptor<br/>对白雕刻师"]
    CE -->|润色语言| LA["LanguageAlchemist<br/>语言炼金师"]
    
    CA -->|人物数据| KB["知识图谱<br/>Neo4j"]
    PA -->|情节数据| KB
    WBO -->|世界数据| KB
    TD -->|主题数据| KB
    ER -->|情感数据| KB
    RC -->|节奏数据| KB
    DS -->|对白数据| KB
    LA -->|语言数据| KB
    
    KB -->|一致性检查反馈| CA
    KB -->|一致性检查反馈| PA
    KB -->|一致性检查反馈| WBO
    
    CA -->|建议| CE
    PA -->|建议| CE
    WBO -->|建议| CE
    TD -->|建议| CE
    ER -->|建议| CE
    RC -->|建议| CE
    DS -->|建议| CE
    LA -->|建议| CE
    
    CE -->|汇总建议| Output["📤 建议反馈"]
    Output -->|呈现给| User
    
    style CE fill:#ff6b6b,color:#fff
    style CA fill:#4ecdc4
    style PA fill:#45b7d1
    style WBO fill:#96ceb4
    style TD fill:#ffeaa7
    style ER fill:#dfe6e9
    style RC fill:#a29bfe
    style DS fill:#fd79a8
    style LA fill:#fdcb6e
    style KB fill:#74b9ff
```

---

## 风格作家系统

```mermaid
graph TD
    User["👤 用户"]
    Project["📖 项目"]
    
    User -->|创建项目| Project
    Project -->|选择| StyleGallery["🎨 风格画廊<br/>10位作家展示"]
    
    StyleGallery -->|选择| SelectedWriter["选定的风格作家"]
    
    subgraph Writers["🖌️ 10位虚拟作家"]
        W1["墨白<br/>古典"]
        W2["冷锋<br/>简洁"]
        W3["苏晚<br/>抒情"]
        W4["疾风<br/>悬疑"]
        W5["幕后人<br/>剧本"]
        W6["意识流<br/>深度"]
        W7["苍山<br/>史诗"]
        W8["夜行者<br/>哥特"]
        W9["白描<br/>极简"]
        W10["段子手<br/>讽刺"]
    end
    
    SelectedWriter -->|绑定| Writing["✍️ 写作阶段"]
    Writing -->|应用风格| Suggestions["💡 风格一致的建议"]
    Writing -->|应用风格| Refinement["✨ 风格润色"]
    
    Suggestions -->|实时推送| Frontend["🎨 前端展示"]
    Refinement -->|显示对比| Frontend
    
    Writing -->|结束| Revision["📋 修订阶段"]
    Revision -->|检查| ConsistencyCheck["✓ 风格一致性检查"]
    ConsistencyCheck -->|生成报告| Report["📊 一致性报告"]
    
    Report -->|建议修改| User
    
    Refinement -->|支持| Hybrid["融合风格<br/>主+辅风格混合"]
    Hybrid -->|更灵活的| Result["最终作品"]
    
    ConsistencyCheck -.->|不符合风格| User
    
    style Writers fill:#fff9c4
    style SelectedWriter fill:#ffe082
    style W1 fill:#c8e6c9
    style W2 fill:#bbdefb
    style W3 fill:#f8bbd0
    style W4 fill:#ffe0b2
    style W5 fill:#d1c4e9
    style W6 fill:#b3e5fc
    style W7 fill:#c8e6c9
    style W8 fill:#f0f4c3
    style W9 fill:#ece7dd
    style W10 fill:#ffd7a8
```

---

## 实时通信

```mermaid
graph LR
    subgraph Client["🖥️ 客户端"]
        UI["React UI"]
        Store["Zustand Store"]
        WS_Client["WebSocket Client"]
    end
    
    subgraph Network["🌐 网络"]
        WSConnection["WebSocket<br/>双向通道"]
    end
    
    subgraph Server["⚙️ 服务器"]
        API["FastAPI"]
        StateManager["State Manager"]
        EventBus["Event Bus"]
        WS_Server["WebSocket Handler"]
    end
    
    subgraph Data["💾 数据"]
        Redis["Redis<br/>Pub/Sub"]
        DB["数据库"]
    end
    
    UI -->|用户交互| Store
    Store -->|发送事件| WS_Client
    WS_Client -->|WebSocket| WSConnection
    WSConnection -->|接收| WS_Server
    WS_Server -->|路由| API
    API -->|处理| StateManager
    StateManager -->|发布| EventBus
    EventBus -->|订阅| Redis
    EventBus -->|持久化| DB
    
    Redis -->|推送更新| WS_Server
    WS_Server -->|WebSocket| WSConnection
    WSConnection -->|接收| WS_Client
    WS_Client -->|更新状态| Store
    Store -->|响应式| UI
    
    style Client fill:#e1f5ff
    style Network fill:#f3e5f5
    style Server fill:#fff3e0
    style Data fill:#e0f2f1
```

---

## 数据存储

```mermaid
graph TB
    subgraph DataModels["📊 数据模型"]
        Structured["结构化数据<br/>用户、项目、设置"]
        Relational["关系数据<br/>人物关系、情节因果"]
        Vector["向量数据<br/>文本相似度、语义"]
        Temporal["临时数据<br/>会话、缓存"]
    end
    
    subgraph Storage["💾 存储系统"]
        SQLite["SQLite<br/>ACID 保证<br/>灵活查询"]
        Neo4j["Neo4j<br/>图查询<br/>关系分析"]
        ChromaDB["ChromaDB<br/>向量检索<br/>语义搜索"]
        Redis["Redis<br/>高性能<br/>Pub/Sub"]
    end
    
    subgraph Access["🔍 访问模式"]
        CRUD["CRUD 操作"]
        PathQuery["路径查询"]
        VectorSearch["向量搜索"]
        RealTime["实时同步"]
    end
    
    Structured -->|存储于| SQLite
    Relational -->|存储于| Neo4j
    Vector -->|存储于| ChromaDB
    Temporal -->|存储于| Redis
    
    SQLite -->|支持| CRUD
    Neo4j -->|支持| PathQuery
    ChromaDB -->|支持| VectorSearch
    Redis -->|支持| RealTime
    
    style Structured fill:#c8e6c9
    style Relational fill:#bbdefb
    style Vector fill:#f8bbd0
    style Temporal fill:#ffe0b2
```

---

## 部署架构

```mermaid
graph TB
    subgraph CDN["🌐 CDN 和静态资源"]
        Static["静态文件<br/>CSS, JS, 图片"]
    end
    
    subgraph LoadBalancer["⚖️ 负载均衡"]
        LB["Load Balancer<br/>Nginx / AWS ALB"]
    end
    
    subgraph Backend["🖥️ 后端服务集群"]
        API1["API 实例 1"]
        API2["API 实例 2"]
        API3["API 实例 N"]
    end
    
    subgraph Cache["⚡ 缓存层"]
        Redis_Master["Redis Master"]
        Redis_Slave["Redis Slave<br/>主从复制"]
    end
    
    subgraph Database["💾 数据库集群"]
        SQLite_DB["SQLite<br/>主数据库"]
        Neo4j_Cluster["Neo4j 集群<br/>Core + Read Replica"]
        ChromaDB_Instance["ChromaDB<br/>向量存储"]
    end
    
    subgraph Monitoring["📊 监控和日志"]
        Prometheus["Prometheus<br/>指标采集"]
        Grafana["Grafana<br/>可视化"]
        ELK["ELK Stack<br/>日志分析"]
        Alerts["告警系统<br/>AlertManager"]
    end
    
    Client["👥 客户端<br/>Web/Mobile"]
    
    Client -->|请求| LB
    LB -->|分发| API1
    LB -->|分发| API2
    LB -->|分发| API3
    
    API1 -->|读写| Redis_Master
    API2 -->|读写| Redis_Master
    API3 -->|读写| Redis_Master
    
    Redis_Master -->|同步| Redis_Slave
    
    API1 -->|查询| SQLite_DB
    API2 -->|查询| Neo4j_Cluster
    API3 -->|查询| ChromaDB_Instance
    
    API1 -->|上报| Prometheus
    API2 -->|上报| Prometheus
    API3 -->|上报| Prometheus
    
    Prometheus -->|展示| Grafana
    ELK -->|分析| Alerts
    
    style CDN fill:#fff9c4
    style LoadBalancer fill:#ffcc80
    style Backend fill:#81c784
    style Cache fill:#ffab91
    style Database fill:#64b5f6
    style Monitoring fill:#ce93d8
```

---

## 知识图谱结构

```mermaid
graph TD
    Node["Node 节点类型"]
    Edge["Edge 关系类型"]
    
    subgraph Nodes["📍 节点"]
        C["Character<br/>人物"]
        P["Plot<br/>情节"]
        W["World<br/>世界"]
        T["Theme<br/>主题"]
        E["Event<br/>事件"]
        R["Rule<br/>规则"]
        F["Foreshadowing<br/>伏笔"]
    end
    
    subgraph Edges["🔗 关系"]
        Rel1["(:Character) -[:APPEARS_IN]-> (:Plot)"]
        Rel2["(:Plot) -[:CAUSES]-> (:Plot)"]
        Rel3["(:Character) -[:RELATES_TO]-> (:Character)"]
        Rel4["(:Plot) -[:VIOLATES]-> (:Rule)"]
        Rel5["(:Plot) -[:CONTAINS]-> (:Foreshadowing)"]
        Rel6["(:Character) -[:HAS]-> (:Goal)"]
        Rel7["(:Plot) -[:EMBODIES]-> (:Theme)"]
    end
    
    C -->|节点| Node
    P -->|节点| Node
    W -->|节点| Node
    T -->|节点| Node
    E -->|节点| Node
    R -->|节点| Node
    F -->|节点| Node
    
    Rel1 -->|关系| Edge
    Rel2 -->|关系| Edge
    Rel3 -->|关系| Edge
    Rel4 -->|关系| Edge
    Rel5 -->|关系| Edge
    Rel6 -->|关系| Edge
    Rel7 -->|关系| Edge
    
    QueryExamples["查询示例"]
    Q1["从人物A到情节B的最短路径"]
    Q2["查找违反世界规则的情节"]
    Q3["找出所有未回收的伏笔"]
    Q4["识别形成三角恋的人物"]
    
    QueryExamples -->|路径查询| Q1
    QueryExamples -->|规则查询| Q2
    QueryExamples -->|伏笔追踪| Q3
    QueryExamples -->|关系分析| Q4
    
    style Nodes fill:#c8e6c9
    style Edges fill:#bbdefb
    style QueryExamples fill:#ffe0b2
```

---

## 完整的请求响应周期

```mermaid
sequenceDiagram
    participant B as 浏览器
    participant FE as 前端<br/>React
    participant API as API<br/>FastAPI
    participant Auth as 认证
    participant SVC as 服务
    participant LLM as LLM
    participant DB as 数据库

    B->>FE: 用户交互
    FE->>FE: 状态更新
    FE->>API: HTTP/WebSocket 请求
    
    API->>Auth: 验证 Token
    Auth-->>API: ✓ 授权
    
    API->>SVC: 业务逻辑
    SVC->>DB: 读取上下文
    DB-->>SVC: 返回数据
    
    SVC->>LLM: 调用 DeepSeek
    LLM-->>SVC: 返回结果
    
    SVC->>DB: 保存结果
    DB-->>SVC: ✓ 完成
    
    SVC-->>API: 返回响应
    API-->>FE: JSON/事件
    
    FE->>FE: 更新状态
    FE->>B: 渲染 UI

    B->>B: 用户看到结果
```

---

**架构设计原则**：
- ✅ 分层设计，职责清晰
- ✅ 事件驱动，解耦通信
- ✅ 多模态存储，专款专用
- ✅ 实时同步，WebSocket 双向
- ✅ 可扩展，支持水平扩展
- ✅ 高可用，包含冗余和容错

