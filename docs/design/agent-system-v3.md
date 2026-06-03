# StoryCraft 多 Agent 设计方案 V3

## 1. 设计目标

- 将创作过程拆分为可协同的 8 个专业 Agent，减少单一助手的泛化建议。
- 所有建议默认非侵入式（灯泡提示、幽灵文本、侧边栏卡片），作者始终保有最终决策权。
- 支持“章节级即时反馈 + 全书级一致性追踪”。
- 提供可落地的数据结构、接口契约和前端交互形态，便于分阶段实施。

## 2. Agent 总览（8 个）

### 2.1 人物塑造师

基础能力：
- 标签生成人设（外貌、性格、背景、核心欲望、谎言、秘密）

增强能力：
- 人物弧光引擎：追踪“平凡→觉醒→抗争→牺牲”等阶段推进
- 言行指纹：惯用词、句式、禁忌语一致性检测
- 关系动力学：好感度/冲突值动态变化和升级建议

### 2.2 情节架构师

基础能力：
- 卷/章/节大纲生成、分支推演、伏笔登记与追踪

增强能力：
- 冲突密度图（外部/内部/人际三曲线）
- 因果链校验（巧合过多、逻辑跳跃）
- 伏笔回声（自动建议回收位置与反转点）

### 2.3 世界构建师

基础能力：
- 设定知识库、自然语言检索、一致性维护

增强能力：
- 五感注入器（场景感官细节）
- 规则推演器（设定违例警告与合理化）
- 文化深度生成（节日、俚语、饮食、阶层）

### 2.4 主题深化师

基础能力：
- 主题词云提取与确认

增强能力：
- 偏题检测与回钩建议
- 象征物植入机会提示
- 隐喻系统一致性检查

### 2.5 情感调控师

基础能力：
- 章节情绪曲线（主角/读者）

增强能力：
- 情绪节拍点建议（爆点/呼吸位）
- 读者共鸣模拟（爽感/刀片指数）

### 2.6 节奏指挥家

基础能力：
- 动作/描写/对话/心理四类文本比例分析

增强能力：
- 节奏色块图（编辑器可视化）
- 连续同色区变速建议

### 2.7 对白雕刻师

基础能力：
- 角色语音模型匹配

增强能力：
- 潜台词分析
- 对话标签优化（动作/神态替代“说道”）

### 2.8 语言炼金师

基础能力：
- 多风格润色（精准/诗意/凌厉/温润）

增强能力：
- 重复模式检测（词、句式、段落结构、比喻类型）
- 语感评分（流畅度/音韵美/画面感）

## 3. 协同编排机制

- 总控：Chief Editor 负责意图识别、任务路由、冲突仲裁与融合输出。
- 路由策略：
  - 单要素：直接调用对应 Agent。
  - 多要素：并行执行后按优先级融合。
- 融合优先级（默认）：人物 -> 情节 -> 世界 -> 主题 -> 情感 -> 节奏 -> 对白 -> 语言。
- 输出策略：
  - 默认建议态，不自动覆盖正文。
  - 需要覆盖时必须显式“应用改写”。

## 4. 数据模型（建议）

### 4.1 章节与分析

- chapter.summary：章节内容介绍
- chapter.notes：大纲说明/创作备注
- chapter.analysis：多要素分析快照

### 4.2 人物域

- character.profile：基础设定与标签
- character.arc：弧光阶段与进度
- character.speech_fingerprint：语言指纹
- character.relationships：当前关系快照
- character_relationship_events（建议新增）：关系变化日志

### 4.3 情节域

- foreshadowings：伏笔与回收计划
- plot_conflict_metrics（建议新增）：冲突密度时序数据
- plot_causality_edges（建议新增）：因果图

### 4.4 世界域

- world_settings：设定条目
- world_entities/world_rules（建议新增）：实体与规则图

### 4.5 主题/情感/节奏/语言域

- theme_signals（建议新增）
- emotion_curve_points（建议新增）
- rhythm_blocks（建议新增）
- language_quality_reports（建议新增）

## 5. API 设计（V3）

已存在（当前可用）示例：
- POST /api/plot/what-if
- POST /api/plot/foreshadowings
- GET /api/plot/foreshadowings/{project_id}/checklist
- POST /api/editor/chapter/{chapter_id}/co-create
- POST /api/editor/chapter/{chapter_id}/assistant

建议新增（V3）：
- POST /api/character/{project_id}/{character_id}/fingerprint/verify
- POST /api/character/{project_id}/{character_id}/arc/check
- POST /api/plot/{project_id}/conflict-density
- POST /api/plot/{project_id}/causality-verify
- POST /api/world/{project_id}/rules/verify
- POST /api/theme/{project_id}/extract
- POST /api/emotion/{project_id}/curve
- POST /api/rhythm/{project_id}/blocks
- POST /api/dialogue/{project_id}/subtext-analyze
- POST /api/language/{project_id}/quality-score

## 6. 前端交互设计

- 写作页：
  - 章节内容介绍固定展示
  - AI 写作助手（全文/局部改写，多轮会话记忆）
  - 改写前逐行块级 diff 预览
- 大纲页：
  - 章节共创弹窗（对话生成章节简介与大纲说明）
  - 变体推演 + 伏笔清单
- 人物页：
  - 分区编辑 tab（基础/画像/弧光/语言/关系）
  - 关系图视图与双向镜像同步

## 7. 关键工作流示例：竹林决战

1. 世界构建师：注入竹林五感细节并提醒禁制规则。
2. 人物塑造师：展示双方状态，检测台词是否串口癖。
3. 情节架构师：提示真相披露比例，衔接后续反转。
4. 情感调控师：将文本引导至“悲愤交加”目标区间。
5. 节奏指挥家：建议插入慢镜头呼吸位。
6. 对白雕刻师：增强潜台词和双关暗示。
7. 语言炼金师：替换重复高频动词。
8. 主题深化师：提醒“仇恨循环”主题关键抉择点。

## 8. 非功能要求

- 响应延迟目标：普通建议 <= 2.5s，复杂结构化任务 <= 8s。
- 容错：LLM失败时回退到规则引擎或缓存建议。
- 审计：保留关键建议与采纳记录，支持回溯。
- 安全：所有 API 需项目级权限校验。

## 9. 验收标准

- 8 个 Agent 至少各有 1 个可点可用 UI 入口。
- 章节共创、局部改写、关系双向同步均有 smoke 验证脚本。
- 关键建议非侵入式展示，未授权不覆盖正文。
- 文档、接口、前端交互三者一致。
