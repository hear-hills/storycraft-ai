# Agent 去重与项目设置补充说明

## 背景

项目中已存在多类 Agent，命名与职责在历史阶段出现过重叠（如“角色工坊/人物塑造师”“架构师/情节架构师+伏笔审查官”“文笔打磨师/语言炼金师”）。

为避免重复建设，采用“核心 8 + 辅助 2”分层设置：

- 核心 8：character/plot/world/theme/emotion/rhythm/dialogue/language
- 辅助 2：inspiration/publication

## 本次设置变更

1. 后端新增统一配置文件
- 文件：`backend/app/core/agent_settings.py`
- 内容：
  - `CORE_AGENT_ORDER`
  - `SUPPORT_AGENT_ORDER`
  - `AGENT_ALIASES`（历史名称映射）
  - `AGENT_GROUP`

2. 后端守护者列表接口去重
- 文件：`backend/app/api/routes/chat.py`
- 接口：`GET /api/chat/guardians`
- 行为：
  - 默认仅返回核心 8（`include_support=false`）
  - 需要辅助 agent 时显式传 `include_support=true`

3. 前端 Guardian 类型与目录对齐
- 文件：`frontend/src/types/index.ts`
- 变更：
  - `GuardianElement` 扩展为核心+辅助
  - `GUARDIANS` 增加 `group` 字段（core/support）
  - 新增 `CORE_GUARDIAN_ORDER`、`SUPPORT_GUARDIAN_ORDER`

## 命名映射（节选）

- 角色工坊 -> 人物塑造师（character）
- 架构师 + 伏笔审查官 -> 情节架构师（plot）
- 世界百科官 -> 世界构建师（world）
- 文笔打磨师 -> 语言炼金师（language）
- 忠诚读者（情绪模拟）-> 情感调控师（emotion）

## 使用建议

- 所有新功能优先挂接核心 8，避免再新增平行 agent。
- 辅助 agent 仅用于灵感与发布场景，不在默认编辑守护者列表中展示。
- 如果需要新增 agent，请先确认是否属于核心 8 的能力扩展。
