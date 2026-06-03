# backend/app/agents/chief_editor.py

import json
from typing import Dict, List, Optional, AsyncGenerator
from app.agents.base_agent import BaseAgent, AgentContext, AgentCapability
from app.core.deepseek_client import DeepSeekClient
from app.memory.story_state_bus import StoryStateBus
from app.agents.character_architect import CharacterArchitect
from app.agents.plot_architect import PlotArchitect
from app.agents.world_builder import WorldBuilder
from app.agents.theme_deepener import ThemeDeepener
from app.agents.emotion_regulator import EmotionRegulator
from app.agents.rhythm_conductor import RhythmConductor
from app.agents.dialogue_sculptor import DialogueSculptor
from app.agents.language_alchemist import LanguageAlchemist

class ChiefEditor(BaseAgent):
    """🐱 主编 - 总控Agent，协调所有要素守护者"""
    
    def __init__(
        self,
        deepseek_client: DeepSeekClient,
        state_bus: StoryStateBus,
    ):
        super().__init__(
            name="主编",
            element="orchestration",
            emoji="🐱",
            color="#8E44AD",
            deepseek_client=deepseek_client,
            state_bus=state_bus,
        )
        
        # 初始化所有子Agent
        self.guardians = {
            "character": CharacterArchitect(deepseek_client, state_bus),
            "plot": PlotArchitect(deepseek_client, state_bus),
            "world": WorldBuilder(deepseek_client, state_bus),
            "theme": ThemeDeepener(deepseek_client, state_bus),
            "emotion": EmotionRegulator(deepseek_client, state_bus),
            "rhythm": RhythmConductor(deepseek_client, state_bus),
            "dialogue": DialogueSculptor(deepseek_client, state_bus),
            "language": LanguageAlchemist(deepseek_client, state_bus),
        }
        
        self._register_capabilities()
    
    def _register_capabilities(self):
        self.capabilities = [
            AgentCapability(
                name="analyze_intent_and_route",
                description="分析用户意图，识别涉及的要素，路由到对应守护者",
                input_schema={
                    "user_message": "str - 用户输入",
                    "current_context": "dict - 当前上下文",
                },
                output_schema={
                    "elements_involved": "list[str] - 涉及的要素列表",
                    "primary_element": "str - 主要要素",
                    "routing_plan": "list[dict] - 路由计划",
                }
            ),
            AgentCapability(
                name="synthesize_suggestions",
                description="融合多个守护者的建议为一个综合方案",
                input_schema={
                    "guardian_outputs": "dict[str, dict] - 各守护者输出",
                },
                output_schema={
                    "synthesized_plan": "dict - 综合方案",
                    "priority_order": "list[str] - 建议优先级",
                }
            ),
            AgentCapability(
                name="proactive_analysis",
                description="主动分析当前项目状态，推送有价值的洞察",
                input_schema={
                    "project_id": "str",
                    "recent_chapters": "list[str]",
                },
                output_schema={
                    "insights": "list[dict] - 洞察列表",
                    "suggestions": "list[str] - 下一步建议",
                }
            ),
            AgentCapability(
                name="run_consistency_check",
                description="运行跨要素一致性校验",
                input_schema={
                    "project_id": "str",
                    "check_type": "str - full/incremental",
                },
                output_schema={
                    "issues": "list[dict]",
                    "overall_health_score": "float",
                }
            ),
        ]
    
    def build_system_prompt(self, context: AgentContext) -> str:
        return """你是"故事工坊"的主编Agent，负责协调所有要素守护者。

你的核心职责：
1. **意图理解**：准确理解作者的创作意图，识别当前文本涉及哪些故事要素
2. **任务路由**：将复杂任务精准拆解，分发给最合适的要素守护者
3. **冲突仲裁**：当不同守护者的建议存在矛盾时，按最优故事原则排序
4. **融合输出**：将多个守护者的建议融合为统一、连贯的综合方案
5. **主动服务**：在适当时机主动推送有价值的洞察

你的行为准则：
- 尊重作者主权，所有建议都是可选的
- 使用温和、陪伴式的语气
- 提供具体的、可操作的方案
- 始终维护全局故事的一致性"""
    
    async def analyze_and_route(
        self,
        user_message: str,
        context: AgentContext,
    ) -> Dict:
        """分析用户意图并规划路由"""
        # 获取项目当前状态摘要
        project_summary = await self.state_bus.get_project_summary(context.project_id)
        
        prompt = f"""请分析以下用户意图，确定需要涉及哪些要素守护者：

用户消息：{user_message}
当前上下文：
- 编辑章节：{context.current_chapter_id or '无'}
- 焦点角色：{context.focus_characters or '无'}
- 选中文本：{context.selected_text[:200] if context.selected_text else '无'}

项目状态摘要：{json.dumps(project_summary, ensure_ascii=False)[:1000]}

可用的要素守护者：
- character: 人物塑造（人设、弧光、言行一致性、关系）
- plot: 情节设计（大纲、冲突、伏笔、因果）
- world: 世界构建（设定、场景、氛围、规则）
- theme: 主题深化（主题识别、隐喻、象征）
- emotion: 情感调控（情绪曲线、节拍、共鸣）
- rhythm: 节奏指挥（文本比例、节奏、信息密度）
- dialogue: 对白雕刻（角色语音、潜台词、标签）
- language: 语言炼金（润色、重复检测、语感）

请输出：
1. 主要涉及的要素（1-3个）
2. 次要涉及的要素（如果有）
3. 建议的处理顺序"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "elements_involved": [
                {
                    "element": "str",
                    "priority": "str - primary/secondary",
                    "reason": "str - 为什么涉及此要素",
                }
            ],
            "routing_plan": [
                {
                    "order": "int",
                    "guardian": "str",
                    "task_description": "str",
                }
            ],
            "suggested_response_style": "str - 回应用户的语气和方式建议",
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def synthesize_suggestions(
        self,
        guardian_outputs: Dict[str, Dict],
        user_message: str,
        context: AgentContext,
    ) -> Dict:
        """融合多个守护者的建议"""
        prompt = f"""请融合以下要素守护者的建议为一个统一方案：

用户原始需求：{user_message}

各守护者输出：
{json.dumps(guardian_outputs, ensure_ascii=False, indent=2)}

请：
1. 检查各建议之间是否有矛盾
2. 按照"先人物→后情节→再技术"的原则排列优先级
3. 生成一个综合打磨方案
4. 用流程图式的逻辑展示各建议之间的关联"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "conflicts_detected": [
                {
                    "guardian_a": "str",
                    "guardian_b": "str",
                    "conflict_description": "str",
                    "resolution_suggestion": "str",
                }
            ],
            "synthesized_plan": {
                "overview": "str - 综合方案概述",
                "steps": [
                    {
                        "step": "int",
                        "guardian": "str",
                        "action": "str",
                        "expected_effect": "str",
                    }
                ],
                "dependency_graph": "str - 步骤间依赖关系描述",
            },
            "priority_order": "list[str] - 建议实施的优先级顺序",
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def proactive_analysis(
        self,
        project_id: str,
        context: AgentContext,
    ) -> Dict:
        """主动分析项目状态"""
        recent_chapters = await self.state_bus.get_recent_chapters(project_id, limit=3)
        element_health = await self.state_bus.get_element_health(project_id)
        
        prompt = f"""请分析以下项目状态，主动推送有价值的洞察：

最近三章内容摘要：
{json.dumps(recent_chapters, ensure_ascii=False)[:3000]}

当前要素健康度：
{json.dumps(element_health, ensure_ascii=False)}

请输出3-5个有价值的发现和建议：
- 可能是作者未注意到的主题深化机会
- 可能是角色弧光推进的提醒
- 可能是伏笔回收的时机
- 可能是节奏调整的建议
- 要具体、可操作，不要泛泛而谈"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "insights": [
                {
                    "type": "str - 洞察类型",
                    "title": "str - 简短标题",
                    "description": "str - 详细描述",
                    "related_element": "str - 相关要素",
                    "actionable": "bool",
                    "suggested_action": "str",
                }
            ],
            "greeting_message": "str - 向作者问好的个性化消息",
            "top_priority_suggestion": "str - 最优先的建议",
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def run_consistency_check(
        self,
        project_id: str,
        check_type: str = "full",
        context: AgentContext = None,
    ) -> Dict:
        """运行跨要素一致性校验"""
        # 获取所有人物、情节、世界设定
        characters = await self.state_bus.get_all_characters(project_id)
        plots = await self.state_bus.get_all_plots(project_id)
        world_settings = await self.state_bus.get_all_world_settings(project_id)
        timeline = await self.state_bus.get_timeline(project_id)
        
        prompt = f"""请对以下项目数据进行跨要素一致性校验：

人物数据：{json.dumps(characters, ensure_ascii=False)[:2000]}
情节数据：{json.dumps(plots, ensure_ascii=False)[:2000]}
世界设定：{json.dumps(world_settings, ensure_ascii=False)[:2000]}
时间线：{json.dumps(timeline, ensure_ascii=False)[:1000]}

校验类型：{check_type}

请检查：
1. 人物-情节一致性：人物行为是否符合情节因果链
2. 人物-世界一致性：人物能力是否符合世界规则
3. 人物-人物一致性：关系网、时间线是否矛盾
4. 情节-时间线一致性：事件顺序是否合理
5. 主题-情节一致性：情节发展是否偏离主题"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "issues": [
                {
                    "type": "str - 冲突类型",
                    "severity": "str - high/medium/low",
                    "description": "str",
                    "involved_elements": "list[str]",
                    "suggested_fix": "str",
                }
            ],
            "overall_health_score": "float - 0-100",
            "summary": "str",
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def process_message(
        self,
        user_message: str,
        context: AgentContext,
        stream: bool = False,
    ) -> Dict:
        """处理用户消息的主入口"""
        
        # 1. 分析意图并路由
        routing = await self.analyze_and_route(user_message, context)
        
        # 2. 判断是简单问答还是需要多Agent协同
        primary_elements = [
            e["element"] for e in routing["elements_involved"]
            if e["priority"] == "primary"
        ]
        
        if len(primary_elements) == 1:
            # 单一要素，直接由对应守护者处理
            guardian = self.guardians.get(primary_elements[0])
            if guardian:
                response = await guardian.execute(user_message, context)
                return {
                    "type": "single_guardian",
                    "guardian": guardian.to_dict(),
                    "content": response["content"],
                    "metadata": response["metadata"],
                }
        else:
            # 多要素协同
            guardian_outputs = {}
            for element in primary_elements:
                guardian = self.guardians.get(element)
                if guardian:
                    output = await guardian.execute(user_message, context)
                    guardian_outputs[element] = output
            
            # 融合建议
            synthesized = await self.synthesize_suggestions(
                guardian_outputs, user_message, context
            )
            
            return {
                "type": "synthesized",
                "routing": routing,
                "guardian_outputs": {
                    k: {"content": v["content"]}
                    for k, v in guardian_outputs.items()
                },
                "synthesized": synthesized,
            }
    
    async def process_message_stream(
        self,
        user_message: str,
        context: AgentContext,
    ) -> AsyncGenerator[str, None]:
        """流式处理用户消息"""
        
        routing = await self.analyze_and_route(user_message, context)
        primary_elements = [
            e["element"] for e in routing["elements_involved"]
            if e["priority"] == "primary"
        ]
        
        yield json.dumps({"type": "routing", "data": routing}, ensure_ascii=False) + "\n"
        
        if len(primary_elements) == 1:
            guardian = self.guardians.get(primary_elements[0])
            if guardian:
                yield json.dumps({"type": "guardian_start", "guardian": guardian.name}) + "\n"
                async for chunk in guardian.execute_stream(user_message, context):
                    yield json.dumps({"type": "content", "data": chunk}, ensure_ascii=False) + "\n"
                yield json.dumps({"type": "guardian_end"}) + "\n"
        else:
            for element in primary_elements:
                guardian = self.guardians.get(element)
                if guardian:
                    yield json.dumps({"type": "guardian_start", "guardian": guardian.name}) + "\n"
                    async for chunk in guardian.execute_stream(user_message, context):
                        yield json.dumps({"type": "content", "data": chunk}, ensure_ascii=False) + "\n"
                    yield json.dumps({"type": "guardian_end"}) + "\n"