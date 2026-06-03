# backend/app/agents/style_writers/writers/mobai_writer.py

"""
墨白 (Mobai) - 古典文言/白话融合风格作家
以古人之笔，写今日之事
"""

from __future__ import annotations

from typing import Any, Dict

from app.agents.style_writers.base_writer import BaseStyleWriter, StyleWriterContext
from app.agents.style_writers.profiles import STYLE_WRITER_PROFILES


class MobaiWriter(BaseStyleWriter):
    """墨白 - 古典文言/白话融合风格作家"""

    def __init__(self, deepseek_client, state_bus):
        profile = STYLE_WRITER_PROFILES["mobai"]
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
        """构建墨白风格的系统提示词"""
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
            f"- 句子长度：{self._style_params.get('sentence_length', '短句为主（4-12字），偶用长句铺陈')}\n"
            f"- 形容词密度：{self._style_params.get('adjective_density', '低')}\n"
            f"- 对话风格：{self._style_params.get('dialogue_style', '偏好“道/曰/云”，简洁有力')}\n"
            f"- 节奏感：{self._style_params.get('rhythm', '舒缓流动，讲究余韵')}\n"
            f"- 意象密度：{self._style_params.get('imagery_density', '中高')}\n"
            f"\n"
            f"【用词要求】\n"
            f"- 偏好词汇：{preferred}\n"
            f"- 禁用词汇：{forbidden}\n"
            f"- 推荐技巧：{techniques_str}\n"
            f"\n"
            f"【核心风格指令】\n"
            f"1. 采用「文言白话融合」的写作风格，以白话为骨架，以文言为血肉，行文古朴典雅。\n"
            f"2. 善用四字短句与对仗句式，增强节奏感和韵律美。\n"
            f"3. 适当化用典故和诗词，但需自然融入，不可生搬硬套。\n"
            f"4. 以景写情，通过环境描写传递人物情绪，避免直白心理描写。\n"
            f"5. 采用话本式转场和开头（如“却说”“但见”），增强叙事韵味。\n"
            f"6. 段尾留白，讲究余韵，给读者想象空间。\n"
            f"7. 对话使用“道”“曰”“云”等简洁有力的引导词。\n"
            f"8. 数字入文增强气势，如“三千里”“九重天”“万古”等。\n"
            f"\n"
            f"【严格要求】\n"
            f"- 严格保持原有人物设定（性格、身份、关系）不变。\n"
            f"- 严格保持情节事实和故事逻辑不变。\n"
            f"- 仅在表达层面体现风格，不得改变故事走向和人物命运。\n"
            f"- 不得添加原文不存在的情节或设定。\n"
        )

    def get_style_params(self) -> Dict[str, Any]:
        return dict(self._style_params)
