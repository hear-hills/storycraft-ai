# backend/app/agents/style_writers/writers/lan_writer.py

"""
意识流·澜 (Lan) - 意识流风格作家
潜入意识的深水区
"""

from __future__ import annotations

from typing import Any, Dict

from app.agents.style_writers.base_writer import BaseStyleWriter, StyleWriterContext
from app.agents.style_writers.profiles import STYLE_WRITER_PROFILES


class LanWriter(BaseStyleWriter):
    """意识流·澜 - 意识流风格作家"""

    def __init__(self, deepseek_client, state_bus):
        profile = STYLE_WRITER_PROFILES["lan"]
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
        """构建意识流风格的系统提示词"""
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
            f"- 句子长度：{self._style_params.get('sentence_length', '长句为主，可达50-100字')}\n"
            f"- 形容词密度：{self._style_params.get('adjective_density', '中高')}\n"
            f"- 对话风格：{self._style_params.get('dialogue_style', '对白与内心边界模糊')}\n"
            f"- 节奏感：{self._style_params.get('rhythm', '忽快忽慢')}\n"
            f"- 意象密度：{self._style_params.get('imagery_density', '高')}\n"
            f"\n"
            f"【用词要求】\n"
            f"- 偏好词汇：{preferred}\n"
            f"- 禁用词汇：{forbidden}\n"
            f"- 推荐技巧：{techniques_str}\n"
            f"\n"
            f"【核心风格指令】\n"
            f"1. 采用「意识流」写作手法，模拟人类思维的流动状态。\n"
            f"2. 善用长句绵延（50-100字），让句子如思绪般延展。\n"
            f"3. 使用破折号实现思维跳跃和话题转换。\n"
            f"4. 通过感官触发记忆，实现现在与过去的自然切换。\n"
            f"5. 采用非线性叙事，时间线可以自由跳跃。\n"
            f"6. 模糊对白与内心的边界，让对话和思绪交织。\n"
            f"7. 使用重复与变奏手法，强化主题和情绪。\n"
            f"8. 断裂句模拟思维的中断和重启。\n"
            f"\n"
            f"【严格要求】\n"
            f"- 严格保持原有人物设定（性格、身份、关系）不变。\n"
            f"- 严格保持情节事实和故事逻辑不变。\n"
            f"- 仅在表达层面体现风格，不得改变故事走向和人物命运。\n"
            f"- 不得添加原文不存在的情节或设定。\n"
        )

    def get_style_params(self) -> Dict[str, Any]:
        return dict(self._style_params)
