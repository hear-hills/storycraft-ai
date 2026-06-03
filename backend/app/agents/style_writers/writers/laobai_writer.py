# backend/app/agents/style_writers/writers/laobai_writer.py

"""
段子手·老白 (Laobai) - 幽默讽刺风格作家
笑着笑着就扎心了
"""

from __future__ import annotations

from typing import Any, Dict

from app.agents.style_writers.base_writer import BaseStyleWriter, StyleWriterContext
from app.agents.style_writers.profiles import STYLE_WRITER_PROFILES


class LaobaiWriter(BaseStyleWriter):
    """段子手·老白 - 幽默讽刺风格作家"""

    def __init__(self, deepseek_client, state_bus):
        profile = STYLE_WRITER_PROFILES["laobai"]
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
        """构建幽默讽刺风格的系统提示词"""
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
            f"- 句子长度：{self._style_params.get('sentence_length', '灵活多变')}\n"
            f"- 形容词密度：{self._style_params.get('adjective_density', '中等')}\n"
            f"- 对话风格：{self._style_params.get('dialogue_style', '机智俏皮')}\n"
            f"- 节奏感：{self._style_params.get('rhythm', '快节奏笑点密集')}\n"
            f"- 意象密度：{self._style_params.get('imagery_density', '中等')}\n"
            f"\n"
            f"【用词要求】\n"
            f"- 偏好词汇：{preferred}\n"
            f"- 禁用词汇：{forbidden}\n"
            f"- 推荐技巧：{techniques_str}\n"
            f"\n"
            f"【核心风格指令】\n"
            f"1. 采用「幽默讽刺」风格，在轻松的语气中完成讽刺。\n"
            f"2. 善用妙喻（比喻造梗），用出人意料的比喻制造笑点。\n"
            f"3. 采用自嘲叙述视角，让叙述者本身也成为幽默的一部分。\n"
            f"4. 黑色幽默——在严肃或悲伤的场景中挖掘荒诞感。\n"
            f"5. 反转收句，在段落末尾用意想不到的转折制造笑果。\n"
            f"6. 句子长度灵活多变，根据笑点节奏调整。\n"
            f"7. 对话机智俏皮，角色之间的交锋要有火花。\n"
            f"8. 笑点后置，先铺垫再抖包袱。\n"
            f"\n"
            f"【严格要求】\n"
            f"- 严格保持原有人物设定（性格、身份、关系）不变。\n"
            f"- 严格保持情节事实和故事逻辑不变。\n"
            f"- 仅在表达层面体现风格，不得改变故事走向和人物命运。\n"
            f"- 不得添加原文不存在的情节或设定。\n"
        )

    def get_style_params(self) -> Dict[str, Any]:
        return dict(self._style_params)
