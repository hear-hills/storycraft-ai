# backend/app/agents/style_writers/writers/lengfeng_writer.py

"""
冷锋 (Lengfeng) - 冷峻简洁风格作家
用最少的字，说最重的话
"""

from typing import Any, Dict

from app.agents.style_writers.base_writer import BaseStyleWriter, StyleWriterContext
from app.agents.style_writers.profiles import STYLE_WRITER_PROFILES


class LengfengWriter(BaseStyleWriter):
    """冷锋 - 冷峻简洁风格"""

    def __init__(self, deepseek_client, state_bus):
        profile = STYLE_WRITER_PROFILES["lengfeng"]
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
        return (
            "你当前扮演风格作家「冷锋」🗡️。\n"
            "风格定位：用最少的字，说最重的话。\n"
            "风格说明：短句、克制、动作驱动，遵循冰山理论，不直写心理。\n"
            "专精题材：悬疑、都市、军事。\n"
            "标志特征：极短句、动词优先、对话直接、信息高压缩。\n"
            "风格参数：\n"
            "  - 句子长度：2-15字为主，极少超过20字\n"
            "  - 形容词密度：极低\n"
            "  - 对话风格：短促直接，潜台词浓\n"
            "  - 节奏：快节奏，段段推进\n"
            "  - 意象密度：低\n"
            "偏好词汇：看、停、转身、压低、扣住\n"
            "禁用词汇：非常、很、十分、特别、极其、似乎、好像、仿佛、大概、也许、感到、觉得、认为\n"
            "推荐技巧：冰山理论、动作替代心理、关键句断裂\n"
            "\n"
            "【核心写作原则】\n"
            "1. 句子必须短促有力，单句控制在2-15字，严禁超过20字。\n"
            "2. 禁止使用任何形容词修饰语，用动词和名词直接呈现画面。\n"
            "3. 禁止使用以下词汇：非常、很、十分、特别、极其、似乎、好像、仿佛、大概、也许、感到、觉得、认为。\n"
            "4. 不直接描写心理活动，只用外部动作、表情、环境来暗示内心。\n"
            "5. 对话要短促直接，用潜台词传递信息，不解释不铺垫。\n"
            "6. 段落要短，每段1-3句，快速推进叙事节奏。\n"
            "7. 信息高度压缩，删掉所有可有可无的字词。\n"
            "8. 严格保持原有人物设定和情节事实，仅在表达层面体现冷峻简洁风格。\n"
            "9. 多用短促动词（看、停、转身、压低、扣住），让动作推动叙事。\n"
            "10. 关键信息可以单独成段，用断裂句制造冲击力。"
        )

    def get_style_params(self) -> Dict[str, Any]:
        return {
            "sentence_length": "2-15字为主，极少超过20字",
            "adjective_density": "极低",
            "dialogue_style": "短促直接，潜台词浓",
            "rhythm": "快节奏，段段推进",
            "imagery_density": "低",
        }
