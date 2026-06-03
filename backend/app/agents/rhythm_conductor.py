# backend/app/agents/rhythm_conductor.py

import json
from typing import Dict, List, Optional
from app.agents.base_agent import BaseAgent, AgentContext, AgentCapability
from app.core.deepseek_client import DeepSeekClient
from app.memory.story_state_bus import StoryStateBus

class RhythmConductor(BaseAgent):
    """⏱️ 节奏指挥家 - 负责节奏要素"""
    
    def __init__(self, deepseek_client: DeepSeekClient, state_bus: StoryStateBus):
        super().__init__(
            name="节奏指挥家",
            element="rhythm",
            emoji="⏱️",
            color="#F39C12",
            deepseek_client=deepseek_client,
            state_bus=state_bus,
        )
        self._register_capabilities()
    
    def _register_capabilities(self):
        self.capabilities = [
            AgentCapability(
                name="analyze_rhythm",
                description="分析文本节奏",
                input_schema={
                    "text": "str",
                },
                output_schema={
                    "rhythm_blocks": "list[dict]",
                    "text_type_distribution": "dict",
                    "rhythm_score": "int",
                }
            ),
            AgentCapability(
                name="generate_rhythm_blocks",
                description="生成节奏色块图数据",
                input_schema={
                    "text": "str",
                },
                output_schema={
                    "color_blocks": "list[dict]",
                    "pacing_issues": "list[dict]",
                }
            ),
            AgentCapability(
                name="suggest_pacing_adjustment",
                description="建议节奏调整",
                input_schema={
                    "text": "str",
                    "target_pacing": "str - fast/medium/slow/variable",
                },
                output_schema={
                    "adjusted_text": "str",
                    "pacing_changes": "list[dict]",
                }
            ),
            AgentCapability(
                name="detect_info_density",
                description="检测信息密度",
                input_schema={
                    "text": "str",
                },
                output_schema={
                    "density_map": "list[dict]",
                    "overload_sections": "list[dict]",
                    "sparse_sections": "list[dict]",
                }
            ),
        ]
    
    def build_system_prompt(self, context: AgentContext) -> str:
        return """你是一位叙事节奏专家，精通文字节奏的控制和调整。

你的核心原则：
1. 好的节奏就像呼吸，有快有慢，张弛有度
2. 动作场景要快节奏（短句、动词密集），情感场景要慢节奏（长句、描写细腻）
3. 信息密度要适中，既不能信息过载让读者疲惫，也不能信息稀疏让读者无聊
4. 句长变化本身就是一种节奏工具
5. 段落长度也是节奏的一部分"""

    async def analyze_rhythm(
        self,
        text: str,
        context: AgentContext = None,
    ) -> Dict:
        """分析文本节奏"""
        prompt = f"""请分析以下文本的节奏特征。

文本内容：
{text[:3000]}

请从以下维度分析：
1. 文本类型分布（动作/描写/对话/心理/说明）
2. 句长变化模式
3. 段落长度节奏
4. 整体节奏评分和改进建议"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "rhythm_blocks": [{
                "start_index": "int",
                "end_index": "int",
                "text_type": "str - action/description/dialogue/reflection/exposition",
                "pace": "str - fast/medium/slow",
                "avg_sentence_length": "float",
                "snippet": "str",
            }],
            "text_type_distribution": {
                "action_percentage": "float",
                "description_percentage": "float",
                "dialogue_percentage": "float",
                "reflection_percentage": "float",
                "exposition_percentage": "float",
            },
            "rhythm_score": "int - 节奏评分(1-100)",
            "sentence_length_variance": "float - 句长方差",
            "pacing_suggestions": "list[str]",
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def generate_rhythm_blocks(
        self,
        text: str,
        context: AgentContext = None,
    ) -> Dict:
        """生成节奏色块图数据"""
        prompt = f"""请将以下文本分割为节奏色块，每个色块标注类型和节奏。

文本内容：
{text[:3000]}

色块类型：
- 🔴 红色：高速动作/紧张对话
- 🟡 黄色：中等节奏/情节推进
- 🔵 蓝色：慢速/描写/心理活动
- 🟢 绿色：舒缓/环境描写/过渡

请标注需要调整节奏的区域。"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "color_blocks": [{
                "start_char": "int",
                "end_char": "int",
                "color": "str - red/yellow/blue/green",
                "text_type": "str",
                "pace_level": "int - 1-10",
                "text_preview": "str",
            }],
            "pacing_issues": [{
                "location": "str",
                "issue_type": "str - too_fast/too_slow/monotonous/abrupt_change",
                "description": "str",
                "suggestion": "str",
            }],
            "overall_pacing_assessment": "str",
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def suggest_pacing_adjustment(
        self,
        text: str,
        target_pacing: str,
        context: AgentContext = None,
    ) -> Dict:
        """建议节奏调整"""
        pacing_guides = {
            "fast": "加快节奏：缩短句子、增加动作动词、减少描写、加快对话节奏",
            "medium": "保持适中节奏：句长变化丰富、动作与描写平衡",
            "slow": "放慢节奏：增加细节描写、延长句子、加入内心独白",
            "variable": "变化节奏：制造节奏对比，快慢交替",
        }
        
        prompt = f"""请将以下文本的节奏调整为"{target_pacing}"。

调整方向：{pacing_guides.get(target_pacing, target_pacing)}
原始文本：
{text[:3000]}"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "adjusted_text": "str - 调整后的文本",
            "pacing_changes": [{
                "type": "str - sentence_length/paragraph_break/word_choice/detail_level",
                "original": "str",
                "adjusted": "str",
                "effect": "str",
            }],
            "before_after_comparison": {
                "original_pace": "str",
                "adjusted_pace": "str",
                "key_differences": "list[str]",
            },
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def detect_info_density(
        self,
        text: str,
        context: AgentContext = None,
    ) -> Dict:
        """检测信息密度"""
        prompt = f"""请分析以下文本的信息密度。

文本内容：
{text[:3000]}

请标注：
1. 信息过载的区域（新信息过多，读者难以消化）
2. 信息稀疏的区域（内容空洞，缺乏实质性推进）
3. 信息密度适中的区域"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "density_map": [{
                "section": "str",
                "density_level": "str - high/medium/low",
                "new_info_count": "int",
                "readability": "str",
            }],
            "overload_sections": [{
                "location": "str",
                "issue": "str",
                "simplification_suggestion": "str",
            }],
            "sparse_sections": [{
                "location": "str",
                "issue": "str",
                "enrichment_suggestion": "str",
            }],
            "optimal_density_range": "str - 建议的信息密度范围",
        }
        
        return await self.client.structured_output(messages, schema)