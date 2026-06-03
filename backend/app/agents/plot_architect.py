# backend/app/agents/plot_architect.py

import json
from typing import Dict, List, Optional
from datetime import datetime
from app.agents.base_agent import BaseAgent, AgentContext, AgentCapability
from app.core.deepseek_client import DeepSeekClient
from app.memory.story_state_bus import StoryStateBus

class PlotArchitect(BaseAgent):
    """🎬 情节架构师 - 负责情节要素"""
    
    def __init__(self, deepseek_client: DeepSeekClient, state_bus: StoryStateBus):
        super().__init__(
            name="情节架构师",
            element="plot",
            emoji="🎬",
            color="#E67E22",
            deepseek_client=deepseek_client,
            state_bus=state_bus,
        )
        self._register_capabilities()
    
    def _register_capabilities(self):
        self.capabilities = [
            AgentCapability(
                name="generate_outline",
                description="生成多层级大纲（卷→章→节）",
                input_schema={
                    "story_concept": "str - 故事核心概念",
                    "template": "str - 可选模板：hero_journey/snowflake/three_act",
                },
                output_schema={
                    "volumes": "list[dict] - 卷列表",
                }
            ),
            AgentCapability(
                name="analyze_conflict_density",
                description="分析章节冲突密度",
                input_schema={
                    "chapter_id": "str - 章节ID",
                    "chapter_content": "str - 章节内容",
                },
                output_schema={
                    "external_conflict": "list[float] - 外部冲突曲线",
                    "internal_conflict": "list[float] - 内部冲突曲线",
                    "interpersonal_conflict": "list[float] - 人际冲突曲线",
                    "low_points": "list[dict] - 低谷区标注",
                }
            ),
            AgentCapability(
                name="register_foreshadowing",
                description="注册伏笔并规划回收",
                input_schema={
                    "content": "str - 伏笔内容",
                    "plant_chapter": "str - 埋设章节",
                    "reveal_chapters": "list[str] - 计划回收章节",
                },
                output_schema={
                    "foreshadowing_id": "str",
                    "reveal_plan": "list[dict] - 逐步揭示计划",
                }
            ),
            AgentCapability(
                name="verify_causality",
                description="校验因果链逻辑",
                input_schema={
                    "event_sequence": "list[dict] - 事件序列",
                },
                output_schema={
                    "logic_score": "float",
                    "issues": "list[dict]",
                }
            ),
            AgentCapability(
                name="branch_prediction",
                description="情节分支推演",
                input_schema={
                    "decision_point": "str - 决策点描述",
                    "possible_choices": "list[str] - 可能的选择",
                },
                output_schema={
                    "branches": "list[dict] - 各分支推演结果",
                }
            ),
        ]
    
    def build_system_prompt(self, context: AgentContext) -> str:
        return """你是一位经验丰富的情节架构师，精通故事结构和叙事技巧。

你的核心原则：
1. 结构服务于故事：大纲是骨架，不是牢笼，随时可根据创作需要调整
2. 冲突驱动叙事：确保每个章节都有足够的外部/内部/人际冲突
3. 因果链必须严密：每个事件都有前因后果，避免"机械降神"
4. 伏笔要有回声：每个埋下的伏笔都应有回收计划，伏笔的揭示应该制造惊喜
5. 提供具体可用的内容：不只是抽象建议，要给出可直接融入正文的具体段落

在提供建议时：
- 使用"可以考虑..."、"建议尝试..."等温和口吻
- 提供具体的场景描写建议
- 始终考虑与人物设定和世界设定的协调性
- 标注建议的信心等级"""

    async def generate_outline(
        self,
        story_concept: str,
        template: str = "three_act",
        existing_characters: List[str] = None,
        context: AgentContext = None,
    ) -> Dict:
        """生成故事大纲"""
        prompt = f"""请根据以下信息生成一个完整的故事大纲：

核心概念：{story_concept}
结构模板：{template}
已有角色：{existing_characters or '待创建'}

请生成卷→章→节的三级大纲结构。每章包括：
- 章节标题
- 核心冲突类型
- 主要出场人物
- 关键事件
- 伏笔线索（如果有）"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        result = await self.client.structured_output(messages, {
            "title": "str - 故事标题建议",
            "volumes": [{
                "volume_number": "int",
                "volume_title": "str",
                "chapters": [{
                    "chapter_number": "int",
                    "chapter_title": "str",
                    "conflict_type": "str - external/internal/interpersonal",
                    "characters_involved": "list[str]",
                    "key_events": "list[str]",
                    "foreshadowing_clues": "list[str]",
                    "estimated_words": "int",
                }]
            }]
        })
        
        return result
    
    async def analyze_conflict_density(
        self,
        chapter_id: str,
        chapter_content: str,
        context: AgentContext = None,
    ) -> Dict:
        """分析章节冲突密度"""
        prompt = f"""请分析以下章节的冲突密度，将章节按段落分割，评估每个段落的三类冲突强度（0-10）：

章节内容：{chapter_content}

请输出：
1. 逐段的冲突评分
2. 三类冲突的曲线数据
3. 标注冲突低谷区（连续3段以上评分<3的区域）
4. 改进建议"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "external_conflict_curve": "list[float]",
            "internal_conflict_curve": "list[float]",
            "interpersonal_conflict_curve": "list[float]",
            "low_points": [{
                "start_paragraph": "int",
                "end_paragraph": "int",
                "description": "str",
                "suggestion": "str",
            }],
            "overall_assessment": "str",
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def register_foreshadowing(
        self,
        content: str,
        plant_chapter: str,
        context: AgentContext = None,
    ) -> Dict:
        """注册伏笔并生成揭示计划"""
        # 获取上下文
        outline = await self.state_bus.get_project_outline(context.project_id)
        
        prompt = f"""请为以下伏笔设计一个逐步揭示计划：

伏笔内容：{content}
埋设章节：{plant_chapter}
当前大纲：{json.dumps(outline, ensure_ascii=False)[:2000]}

请设计一个逐步揭示计划，包括：
1. 哪些章节应该逐步透露线索（至少3-4个步骤）
2. 每步透露什么信息
3. 最终在哪个章节完全揭示
4. 揭示时的反转/惊喜点是什么"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "foreshadowing_id": "str",
            "reveal_plan": [{
                "step": "int",
                "chapter": "str",
                "reveal_content": "str",
                "reader_perception": "str - 读者的预期变化",
                "hint_sentence": "str - 可插入的提示句子",
            }],
            "final_reveal_chapter": "str",
            "surprise_element": "str",
        }
        
        result = await self.client.structured_output(messages, schema)
        
        # 保存到状态总线
        await self.state_bus.save_foreshadowing(
            project_id=context.project_id,
            foreshadowing_data={
                **result,
                "content": content,
                "plant_chapter": plant_chapter,
                "status": "active",
            }
        )
        
        return result
    
    async def verify_causality(
        self,
        event_sequence: List[Dict],
        context: AgentContext = None,
    ) -> Dict:
        """校验因果链"""
        prompt = f"""请分析以下事件序列的因果关系是否合理：

事件序列：{json.dumps(event_sequence, ensure_ascii=False)}

请检查：
1. 每个事件是否有合理的起因
2. 事件之间是否有逻辑跳跃
3. 是否存在"巧合过多"的问题
4. 人物动机是否足以驱动行为"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "logic_score": "float - 逻辑合理性评分(0-100)",
            "issues": [{
                "event_index": "int",
                "issue_type": "str - coincidence/gap/motivation",
                "description": "str",
                "severity": "str - high/medium/low",
                "suggested_fix": "str",
            }],
            "overall_assessment": "str",
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def branch_prediction(
        self,
        decision_point: str,
        possible_choices: List[str],
        context: AgentContext = None,
    ) -> Dict:
        """情节分支推演"""
        prompt = f"""请对以下决策点进行分支推演：

决策点：{decision_point}
可能的选择：{json.dumps(possible_choices, ensure_ascii=False)}

对每个选择，请推演：
1. 短期影响（接下来1-3章）
2. 中期影响（5-10章后）
3. 长期影响（对结局的影响）
4. 对主要人物的影响
5. 戏剧性评估"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "branches": [{
                "choice": "str",
                "short_term_impact": "str",
                "mid_term_impact": "str",
                "long_term_impact": "str",
                "character_impacts": "dict[str, str]",
                "drama_score": "float",
            }],
            "recommendation": "str - 综合建议",
        }
        
        result = await self.client.structured_output(messages, schema)
        return result