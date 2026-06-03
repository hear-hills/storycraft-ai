# backend/app/agents/emotion_regulator.py

import json
from typing import Dict, List, Optional
from app.agents.base_agent import BaseAgent, AgentContext, AgentCapability
from app.core.deepseek_client import DeepSeekClient
from app.memory.story_state_bus import StoryStateBus

class EmotionRegulator(BaseAgent):
    """🔴 情感调控师 - 负责情感要素"""
    
    def __init__(self, deepseek_client: DeepSeekClient, state_bus: StoryStateBus):
        super().__init__(
            name="情感调控师",
            element="emotion",
            emoji="🔴",
            color="#E74C3C",
            deepseek_client=deepseek_client,
            state_bus=state_bus,
        )
        self._register_capabilities()
    
    def _register_capabilities(self):
        self.capabilities = [
            AgentCapability(
                name="analyze_emotion_curve",
                description="分析章节情感曲线",
                input_schema={
                    "chapter_content": "str",
                },
                output_schema={
                    "emotion_curve": "list[dict]",
                    "emotional_peaks": "list[dict]",
                    "emotional_valleys": "list[dict]",
                }
            ),
            AgentCapability(
                name="design_emotional_beats",
                description="设计情感节拍",
                input_schema={
                    "scene_type": "str - 场景类型",
                    "desired_emotion": "str - 目标情感",
                    "characters_involved": "list[str]",
                },
                output_schema={
                    "beat_sequence": "list[dict]",
                    "crescendo_plan": "dict",
                }
            ),
            AgentCapability(
                name="estimate_reader_response",
                description="预估读者情感反应",
                input_schema={
                    "scene_text": "str",
                    "target_audience": "str",
                },
                output_schema={
                    "predicted_response": "dict",
                    "emotional_impact_score": "float",
                }
            ),
            AgentCapability(
                name="balance_emotional_tone",
                description="平衡情感基调",
                input_schema={
                    "chapter_content": "str",
                    "target_tone": "str - dark/hopeful/tense/peaceful/bittersweet",
                },
                output_schema={
                    "balanced_text": "str",
                    "adjustments": "list[dict]",
                }
            ),
        ]
    
    def build_system_prompt(self, context: AgentContext) -> str:
        return """你是一位情感调控专家，精通叙事中的情感设计和读者心理。

你的核心原则：
1. 情感曲线应该像音乐一样有起伏，不能一直平缓也不能一直高亢
2. 在连续高强度后需要"呼吸时刻"，在长时间平缓后需要"爆点"
3. 情感要通过"展示而非说教"来传达
4. 读者情感共鸣是检验情感描写成功与否的标准
5. 不同类型的情感（悲伤、愤怒、喜悦、恐惧）需要不同的处理手法"""

    async def analyze_emotion_curve(
        self,
        chapter_content: str,
        context: AgentContext = None,
    ) -> Dict:
        """分析情感曲线"""
        prompt = f"""请分析以下章节的情感曲线变化。

章节内容：
{chapter_content[:4000]}

请将章节按段落分割，标注每个段落的主导情感和强度(1-10)，并绘制情感曲线。
同时标注情感峰值和低谷，分析情感节奏是否合理。"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "emotion_curve": [{
                "paragraph_index": "int",
                "dominant_emotion": "str - joy/sadness/anger/fear/surprise/disgust/anticipation/trust",
                "intensity": "int - 1到10",
                "text_snippet": "str - 代表性文本片段",
            }],
            "emotional_peaks": [{
                "location": "str",
                "emotion": "str",
                "intensity": "int",
                "effectiveness": "str - 评价",
            }],
            "emotional_valleys": [{
                "location": "str",
                "emotion": "str",
                "intensity": "int",
                "needs_boost": "bool",
            }],
            "overall_assessment": {
                "emotional_range": "str - 情感范围评价",
                "pacing": "str - 情感节奏评价",
                "balance_score": "int - 平衡度评分(1-100)",
                "suggestions": "list[str]",
            }
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def design_emotional_beats(
        self,
        scene_type: str,
        desired_emotion: str,
        characters_involved: List[str],
        context: AgentContext = None,
    ) -> Dict:
        """设计情感节拍"""
        prompt = f"""请为以下场景设计情感节拍序列。

场景类型：{scene_type}
目标情感：{desired_emotion}
涉及角色：{', '.join(characters_involved)}

请设计一个完整的情感节拍序列，包括：
1. 开场情感基调
2. 情感上升的过程
3. 情感高潮
4. 情感回落/余韵
每个节拍都应该有具体的写作建议。"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "beat_sequence": [{
                "beat_number": "int",
                "beat_name": "str - 节拍名称",
                "emotion": "str",
                "intensity": "int - 1-10",
                "duration_estimate": "str - 预计篇幅",
                "writing_technique": "str - 写作技巧",
                "example_sentence": "str - 示例句子",
            }],
            "crescendo_plan": {
                "starting_emotion": "str",
                "climax_emotion": "str",
                "transition_points": "list[dict]",
                "catharsis_moment": "str - 情感宣泄时刻设计",
            },
            "total_estimated_words": "int",
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def estimate_reader_response(
        self,
        scene_text: str,
        target_audience: str,
        context: AgentContext = None,
    ) -> Dict:
        """预估读者情感反应"""
        prompt = f"""请预估目标读者对以下场景的情感反应。

目标读者：{target_audience}
场景内容：
{scene_text[:3000]}

请从以下维度预估读者反应：
1. 主要情感反应
2. 情感强度
3. 可能的争议点
4. 与同类作品的比较"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "predicted_response": {
                "primary_emotion": "str",
                "secondary_emotions": "list[str]",
                "intensity_prediction": "int - 1-10",
                "engagement_prediction": "int - 1-10",
            },
            "emotional_impact_score": "float - 情感冲击力评分(1-10)",
            "reader_satisfaction_prediction": {
                "rating": "int - 1-10",
                "positive_aspects": "list[str]",
                "potential_issues": "list[str]",
            },
            "comparison_note": "str - 与同类场景的对比",
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def balance_emotional_tone(
        self,
        chapter_content: str,
        target_tone: str,
        context: AgentContext = None,
    ) -> Dict:
        """平衡情感基调"""
        tone_descriptions = {
            "dark": "阴暗、压抑、绝望中带一丝希望",
            "hopeful": "充满希望、温暖、积极向上",
            "tense": "紧张、悬疑、一触即发",
            "peaceful": "平静、安宁、岁月静好",
            "bittersweet": "苦乐参半、遗憾中带着温暖",
        }
        
        prompt = f"""请将以下章节的情感基调调整为"{target_tone}"。

目标基调描述：{tone_descriptions.get(target_tone, target_tone)}
原始内容：
{chapter_content[:3000]}

请在保持情节不变的前提下，通过调整用词、描写角度和节奏来改变情感基调。"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "balanced_text": "str - 调整后的完整文本",
            "adjustments": [{
                "type": "str - word_choice/perspective/pacing/description",
                "location": "str",
                "change": "str",
                "emotional_effect": "str",
            }],
            "tone_shift_summary": "str - 基调变化总结",
        }
        
        return await self.client.structured_output(messages, schema)