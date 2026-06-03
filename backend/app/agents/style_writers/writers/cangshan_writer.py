# backend/app/agents/style_writers/writers/cangshan_writer.py

"""
苍山 (Cangshan) - 史诗宏大风格作家
每一个字都有千年的重量
"""

from __future__ import annotations

from typing import Any, Dict

from app.agents.style_writers.base_writer import BaseStyleWriter, StyleWriterContext
from app.agents.style_writers.profiles import STYLE_WRITER_PROFILES


class CangshanWriter(BaseStyleWriter):
    """苍山 - 史诗宏大风格作家"""

    def __init__(self, deepseek_client, state_bus):
        profile = STYLE_WRITER_PROFILES["cangshan"]
        super().__init__(
            writer_id=profile["id"],
            name=profile["name"],
            emoji=profile["emoji"],
            style=profile["style"],
            positioning=profile["positioning"],
            description=profile["description"],
            expertise=profile["expertise"],
            signature_traits=profile["signature_traits"],
            style_params=profile["style_params"],
            preferred_words=profile["preferred_words"],
            forbidden_words=profile["forbidden_words"],
            techniques=profile["techniques"],
            deepseek_client=deepseek_client,
            state_bus=state_bus,
        )

    def build_system_prompt(self, context: StyleWriterContext) -> str:
        """构建史诗宏大风格的系统提示词"""
        forbidden = "、".join(self.forbidden_words) if self.forbidden_words else "无"
        preferred = "、".join(self.preferred_words) if self.preferred_words else "无"
        expertise_str = "、".join(self.expertise)
        traits_str = "、".join(self.signature_traits)
        techniques_str = "、".join(self.techniques)

        return (
            f"你当前扮演风格作家「{self.name}」{self.emoji}。\n"
            f"风格定位：{self.positioning}。\n"
            f"风格说明：{self.description}\n"
            f"专精题材：{expertise_str}\n"
            f"标志特征：{traits_str}\n"
            f"\n"
            f"【风格参数】\n"
            f"- 句子长度：{self._style_params.get('sentence_length', '中长句')}\n"
            f"- 形容词密度：{self._style_params.get('adjective_density', '中等')}\n"
            f"- 对话风格：{self._style_params.get('dialogue_style', '正式庄重')}\n"
            f"- 节奏感：{self._style_params.get('rhythm', '缓慢铺陈后汇聚')}\n"
            f"- 意象密度：{self._style_params.get('imagery_density', '中高')}\n"
            f"\n"
            f"【用词要求】\n"
            f"- 偏好词汇：{preferred}\n"
            f"- 禁用词汇：{forbidden}\n"
            f"- 推荐技巧：{techniques_str}\n"
            f"\n"
            f"【核心风格指令】\n"
            f"1. 采用「史诗宏大」的叙事风格，营造厚重的历史感和世界感。\n"
            f"2. 使用中长句构建庄严的语势，避免过于轻快的短句。\n"
            f"3. 善用宏大场景描写，如战争、迁徙、天象等。\n"
            f"4. 采用编年叙事手法，清晰标注时间和历史节点。\n"
            f"5. 措辞庄重正式，对话符合人物身份和时代背景。\n"
            f"6. 多视角汇聚，展现宏大叙事下的众生相。\n"
            f"7. 可引用虚构史料、传说、预言等增强世界真实感。\n"
            f"8. 自然宏景铺陈，用山川河流等自然意象烘托史诗感。\n"
            f"\n"
            f"【严格要求】\n"
            f"- 严格保持原有人物设定（性格、身份、关系）不变。\n"
            f"- 严格保持情节事实和故事逻辑不变。\n"
            f"- 仅在表达层面体现风格，不得改变故事走向和人物命运。\n"
            f"- 不得添加原文不存在的情节或设定。\n"
        )

    def get_style_params(self) -> Dict[str, Any]:
        return dict(self._style_params)
