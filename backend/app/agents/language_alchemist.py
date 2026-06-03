# backend/app/agents/language_alchemist.py

import json
from typing import Dict, List, Optional
from app.agents.base_agent import BaseAgent, AgentContext, AgentCapability
from app.core.deepseek_client import DeepSeekClient
from app.memory.story_state_bus import StoryStateBus

class LanguageAlchemist(BaseAgent):
    """✍️ 语言炼金师 - 负责文笔要素"""
    
    def __init__(self, deepseek_client: DeepSeekClient, state_bus: StoryStateBus):
        super().__init__(
            name="语言炼金师",
            element="language",
            emoji="✍️",
            color="#95A5A6",
            deepseek_client=deepseek_client,
            state_bus=state_bus,
        )
        self._register_capabilities()
    
    def _register_capabilities(self):
        self.capabilities = [
            AgentCapability(
                name="polish_text",
                description="多风格润色文本",
                input_schema={
                    "text": "str",
                    "style": "str - precise/poetic/sharp/warm/ancient/humorous/concise",
                    "intensity": "str - light/moderate/heavy",
                },
                output_schema={
                    "polished_text": "str",
                    "changes_summary": "list[dict]",
                    "style_score": "int",
                }
            ),
            AgentCapability(
                name="detect_repetition",
                description="检测重复用词和句式",
                input_schema={
                    "text": "str",
                    "check_level": "str - basic/advanced",
                },
                output_schema={
                    "repeated_words": "list[dict]",
                    "repeated_patterns": "list[dict]",
                    "variety_score": "int",
                }
            ),
            AgentCapability(
                name="evaluate_prose_quality",
                description="评估文笔质量",
                input_schema={
                    "text": "str",
                },
                output_schema={
                    "fluency_score": "int",
                    "rhythm_score": "int",
                    "imagery_score": "int",
                    "overall_assessment": "str",
                }
            ),
            AgentCapability(
                name="suggest_alternatives",
                description="建议替代表达",
                input_schema={
                    "phrase": "str",
                    "context": "str",
                    "alternative_count": "int",
                },
                output_schema={
                    "alternatives": "list[dict]",
                    "recommended": "str",
                }
            ),
            AgentCapability(
                name="check_style_consistency",
                description="检查文风一致性",
                input_schema={
                    "text": "str",
                    "baseline_style": "str - 基准风格描述",
                },
                output_schema={
                    "consistency_score": "int",
                    "inconsistencies": "list[dict]",
                    "harmonization_suggestions": "list[str]",
                }
            ),
        ]
    
    def build_system_prompt(self, context: AgentContext) -> str:
        return """你是一位语言炼金师，精通文字的打磨和提炼。

你的核心原则：
1. 好的文字应该精准、生动、有韵律感
2. 避免重复用词和句式，追求语言的丰富性
3. 保留作者的个人风格，只做优化不做改写
4. 注重语言的音乐性（节奏、韵律）和画面感（意象、比喻）
5. 每个修改都应该有明确的理由

润色风格说明：
- precise: 精准简洁，去除冗余
- poetic: 富有诗意，增强意象
- sharp: 凌厉有力，干脆利落
- warm: 温润细腻，情感丰富
- ancient: 古风典雅，用词考究
- humorous: 幽默风趣，轻松活泼
- concise: 极简风格，惜字如金"""

    async def polish_text(
        self,
        text: str,
        style: str = "precise",
        intensity: str = "moderate",
        context: AgentContext = None,
    ) -> Dict:
        """多风格润色文本"""
        intensity_guides = {
            "light": "轻微润色，只修正明显的语病和重复",
            "moderate": "适度润色，优化用词和句式，保持原风格",
            "heavy": "深度润色，全面优化语言表达，可能改变句式结构",
        }
        
        prompt = f"""请以"{style}"风格对以下文本进行{intensity}程度的润色。

润色强度：{intensity_guides.get(intensity, intensity_guides['moderate'])}
原文：
{text}

请提供润色后的文本，并说明每处重要修改的原因。"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "polished_text": "str - 润色后的完整文本",
            "changes_summary": [{
                "type": "str - word_choice/sentence_structure/rhythm/imagery/grammar",
                "original": "str",
                "modified": "str",
                "reason": "str",
                "impact": "str - 修改效果",
            }],
            "style_score": "int - 风格达成度(1-100)",
            "improvement_notes": "str - 整体改进说明",
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def detect_repetition(
        self,
        text: str,
        check_level: str = "advanced",
        context: AgentContext = None,
    ) -> Dict:
        """检测重复用词和句式"""
        prompt = f"""请检测以下文本中的重复问题。

检查级别：{check_level}
文本内容：
{text[:3000]}

请检测：
1. 高频重复的词汇（包括动词、形容词、名词）
2. 重复的句式结构
3. 重复的段落开头方式
4. 重复的比喻或修辞手法
"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "repeated_words": [{
                "word": "str",
                "count": "int",
                "frequency": "float - 出现频率",
                "suggested_alternatives": "list[str]",
                "severity": "str - low/medium/high",
            }],
            "repeated_patterns": [{
                "pattern_type": "str - sentence_structure/paragraph_opening/rhetoric",
                "description": "str",
                "occurrences": "int",
                "suggestion": "str",
            }],
            "variety_score": "int - 语言丰富度(1-100)",
            "overall_assessment": "str",
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def evaluate_prose_quality(
        self,
        text: str,
        context: AgentContext = None,
    ) -> Dict:
        """评估文笔质量"""
        prompt = f"""请从多个维度评估以下文本的文笔质量。

文本内容：
{text[:2000]}

评估维度：
1. 流畅度：语言是否自然流畅
2. 韵律感：是否有音乐性
3. 画面感：是否能唤起读者想象
4. 精准度：用词是否准确
5. 风格统一性：文风是否一致"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "fluency_score": "int - 流畅度(1-100)",
            "rhythm_score": "int - 韵律感(1-100)",
            "imagery_score": "int - 画面感(1-100)",
            "precision_score": "int - 精准度(1-100)",
            "style_consistency_score": "int - 风格统一性(1-100)",
            "overall_score": "int - 综合评分(1-100)",
            "overall_assessment": "str - 综合评价",
            "strengths": "list[str] - 优点",
            "weaknesses": "list[str] - 可改进之处",
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def suggest_alternatives(
        self,
        phrase: str,
        context: str = "",
        alternative_count: int = 5,
        agent_context: AgentContext = None,
    ) -> Dict:
        """建议替代表达"""
        prompt = f"""请为以下短语提供{alternative_count}个替代表达方式。

原文短语：{phrase}
使用场景：{context or '未提供'}

要求：
1. 保持原意不变
2. 提供不同风格和语气的选项
3. 标注每个选项的适用场景"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(agent_context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "alternatives": [{
                "expression": "str - 替代表达",
                "style": "str - 风格类型",
                "tone": "str - 语气",
                "best_for": "str - 最适合的场景",
            }],
            "recommended": "str - 推荐选项及理由",
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def check_style_consistency(
        self,
        text: str,
        baseline_style: str,
        context: AgentContext = None,
    ) -> Dict:
        """检查文风一致性"""
        prompt = f"""请检查以下文本是否与基准文风一致。

基准文风：{baseline_style}
文本内容：
{text[:2000]}

请标注：
1. 与基准风格一致的段落
2. 偏离基准风格的段落
3. 风格融合建议"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "consistency_score": "int - 风格一致性评分(1-100)",
            "inconsistencies": [{
                "location": "str",
                "current_style": "str",
                "expected_style": "str",
                "suggested_fix": "str",
            }],
            "harmonization_suggestions": "list[str]",
            "style_profile": {
                "dominant_style": "str",
                "style_mixture": "list[str]",
                "recommendation": "str",
            },
        }
        
        return await self.client.structured_output(messages, schema)