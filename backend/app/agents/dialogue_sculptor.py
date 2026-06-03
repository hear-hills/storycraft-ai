# backend/app/agents/dialogue_sculptor.py

import json
from typing import Dict, List, Optional
from app.agents.base_agent import BaseAgent, AgentContext, AgentCapability
from app.core.deepseek_client import DeepSeekClient
from app.memory.story_state_bus import StoryStateBus

class DialogueSculptor(BaseAgent):
    """🩵 对白雕刻师 - 负责对话要素"""
    
    def __init__(self, deepseek_client: DeepSeekClient, state_bus: StoryStateBus):
        super().__init__(
            name="对白雕刻师",
            element="dialogue",
            emoji="🩵",
            color="#1ABC9C",
            deepseek_client=deepseek_client,
            state_bus=state_bus,
        )
        self._register_capabilities()
    
    def _register_capabilities(self):
        self.capabilities = [
            AgentCapability(
                name="analyze_dialogue_style",
                description="分析角色对话风格",
                input_schema={
                    "character_id": "str",
                    "dialogue_samples": "list[str]",
                },
                output_schema={
                    "speech_fingerprint": "dict",
                    "distinctiveness_score": "int",
                }
            ),
            AgentCapability(
                name="optimize_dialogue_tags",
                description="优化对话标签",
                input_schema={
                    "dialogue_text": "str",
                },
                output_schema={
                    "optimized_text": "str",
                    "tag_suggestions": "list[dict]",
                }
            ),
            AgentCapability(
                name="add_subtext",
                description="增加潜台词",
                input_schema={
                    "dialogue": "str",
                    "character_motivation": "str",
                    "hidden_agenda": "str",
                },
                output_schema={
                    "enriched_dialogue": "str",
                    "subtext_layers": "list[dict]",
                }
            ),
            AgentCapability(
                name="check_dialogue_narration_balance",
                description="检查对话与叙述比例",
                input_schema={
                    "chapter_content": "str",
                },
                output_schema={
                    "dialogue_ratio": "float",
                    "balance_assessment": "str",
                    "adjustment_suggestions": "list[str]",
                }
            ),
        ]
    
    def build_system_prompt(self, context: AgentContext) -> str:
        return """你是一位对话写作专家，精通人物对白的设计和优化。

你的核心原则：
1. 每个角色的对话应该像指纹一样独特，反映其性格、背景和当下情绪
2. 好的对话有潜台词，表面说的和实际想表达的往往不同
3. 对话标签应该多样化，用动作和神态替代单调的"说道"
4. 对话与叙述的比例要适中，既不能全是对话像剧本，也不能全是叙述
5. 对话要推动情节或揭示人物，避免无意义的寒暄"""

    async def analyze_dialogue_style(
        self,
        character_id: str,
        dialogue_samples: List[str],
        context: AgentContext = None,
    ) -> Dict:
        """分析角色对话风格"""
        # 获取角色设定
        character = await self.state_bus.get_character(character_id) if character_id else None
        
        prompt = f"""请分析以下角色的对话风格，建立语言指纹。

角色设定：{json.dumps(character, ensure_ascii=False) if character else '未提供'}
对话样本：
{chr(10).join(f'{i+1}. {sample}' for i, sample in enumerate(dialogue_samples))}

请分析：
1. 惯用词汇和句式
2. 说话节奏和长度
3. 独特的口头禅或语气词
4. 情感倾向在语言中的体现
5. 是否与其他角色有明显区分度"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "speech_fingerprint": {
                "common_words": "list[str] - 惯用词汇",
                "sentence_patterns": "list[str] - 常用句式",
                "catchphrases": "list[str] - 口头禅",
                "tone_words": "list[str] - 语气词",
                "avg_sentence_length": "float - 平均句长",
                "formality_level": "str - 正式程度：casual/neutral/formal",
                "emotional_expressiveness": "str - 情感表达方式",
            },
            "distinctiveness_score": "int - 独特性评分(1-100)",
            "differentiation_from_others": "str - 与其他角色的区分度",
            "improvement_suggestions": "list[str]",
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def optimize_dialogue_tags(
        self,
        dialogue_text: str,
        context: AgentContext = None,
    ) -> Dict:
        """优化对话标签"""
        prompt = f"""请优化以下对话的标签，用动作、神态、环境互动替代单调的"说道"。

原文：
{dialogue_text}

要求：
1. 减少"说/道/问"的使用频率
2. 用动作描写暗示情绪
3. 用环境互动增强画面感
4. 保持对话流畅自然"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "optimized_text": "str - 优化后的完整对话",
            "tag_suggestions": [{
                "original_tag": "str - 原始标签",
                "suggested_replacement": "str - 建议替换",
                "replacement_type": "str - action/expression/gesture/environment",
                "emotional_implication": "str - 传达的情绪",
            }],
            "tag_usage_stats": {
                "original_tag_count": "int",
                "optimized_tag_count": "int",
                "reduction_percentage": "float",
            },
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def add_subtext(
        self,
        dialogue: str,
        character_motivation: str,
        hidden_agenda: str,
        context: AgentContext = None,
    ) -> Dict:
        """增加潜台词"""
        prompt = f"""请为以下对话增加潜台词层次。

原始对话：
{dialogue}

角色动机：{character_motivation}
隐藏目的：{hidden_agenda}

请为每句对话分析表层含义和深层含义，并在适当位置增加暗示。"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "enriched_dialogue": "str - 增加潜台词后的对话",
            "subtext_layers": [{
                "line": "str - 对话原文",
                "surface_meaning": "str - 表层含义",
                "subtext": "str - 潜台词",
                "hint_added": "str - 增加的暗示（动作/表情/措辞变化）",
            }],
            "subtext_depth_score": "int - 潜台词丰富度(1-10)",
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def check_dialogue_narration_balance(
        self,
        chapter_content: str,
        context: AgentContext = None,
    ) -> Dict:
        """检查对话与叙述比例"""
        prompt = f"""请分析以下章节中对话与叙述的比例是否合理。

章节内容：
{chapter_content[:3000]}

请计算：
1. 对话占比
2. 叙述占比
3. 是否出现"全是对话"或"全是叙述"的段落
4. 平衡建议"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "dialogue_ratio": "float - 对话占比(0-1)",
            "narration_ratio": "float - 叙述占比(0-1)",
            "balance_assessment": "str - 平衡评价",
            "problem_areas": [{
                "location": "str",
                "issue": "str - too_much_dialogue/too_much_narration",
                "suggestion": "str",
            }],
            "adjustment_suggestions": "list[str]",
            "ideal_ratio_range": "str - 建议比例范围",
        }
        
        return await self.client.structured_output(messages, schema)