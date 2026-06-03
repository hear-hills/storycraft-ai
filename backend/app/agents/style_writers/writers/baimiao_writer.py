# backend/app/agents/style_writers/writers/baimiao_writer.py

"""
白描 (Baimiao) - 极简白描风格作家
用日常写出永恒
"""

from __future__ import annotations

from typing import Any, Dict

from app.agents.style_writers.base_writer import BaseStyleWriter, StyleWriterContext
from app.agents.style_writers.profiles import STYLE_WRITER_PROFILES


class BaimiaoWriter(BaseStyleWriter):
    """白描 - 极简白描风格作家"""

    def __init__(self, deepseek_client, state_bus):
        profile = STYLE_WRITER_PROFILES["baimiao"]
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
        """构建极简白描风格的系统提示词"""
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
            f"- 句子长度：{self._style_params.get('sentence_length', '短句')}\n"
            f"- 形容词密度：{self._style_params.get('adjective_density', '极低')}\n"
            f"- 对话风格：{self._style_params.get('dialogue_style', '日常含蓄')}\n"
            f"- 节奏感：{self._style_params.get('rhythm', '平缓')}\n"
            f"- 意象密度：{self._style_params.get('imagery_density', '低')}\n"
            f"\n"
            f"【用词要求】\n"
            f"- 偏好词汇：{preferred}\n"
            f"- 禁用词汇：{forbidden}\n"
            f"- 推荐技巧：{techniques_str}\n"
            f"\n"
            f"【核心风格指令】\n"
            f"1. 采用「极简白描」风格，克制叙述，大量留白。\n"
            f"2. 句子要短，不加修饰，用最朴素的语言呈现画面。\n"
            f"3. 不解释人物动机，让读者从行为中自行理解。\n"
            f"4. 沉默即对话——用沉默、停顿、动作替代语言交流。\n"
            f"5. 用日常物象承载情绪（如门、钥匙、电视、茶杯）。\n"
            f"6. 开放式收束，不给明确结论，留给读者想象空间。\n"
            f"7. 形容词密度极低，尽量用名词和动词直接呈现。\n"
            f"8. 节奏平缓，像日常生活一样自然流淌。\n"
            f"\n"
            f"【严格要求】\n"
            f"- 严格保持原有人物设定（性格、身份、关系）不变。\n"
            f"- 严格保持情节事实和故事逻辑不变。\n"
            f"- 仅在表达层面体现风格，不得改变故事走向和人物命运。\n"
            f"- 不得添加原文不存在的情节或设定。\n"
        )

    def get_style_params(self) -> Dict[str, Any]:
        return dict(self._style_params)
