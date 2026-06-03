# backend/app/agents/style_writers/writers/jifeng_writer.py

"""
疾风 - 快节奏悬疑风格作家
短章与悬念钩子驱动，信息高密度、切换快
"""

from typing import Any, Dict

from app.agents.style_writers.base_writer import BaseStyleWriter, StyleWriterContext
from app.agents.style_writers.profiles import STYLE_WRITER_PROFILES


class JifengWriter(BaseStyleWriter):
    """疾风 - 快节奏悬疑风格""" 

    def __init__(self, deepseek_client, state_bus):
        profile = STYLE_WRITER_PROFILES["jifeng"]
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
        expertise_str = "、".join(self.expertise)
        traits_str = "、".join(self.signature_traits)
        preferred_str = "、".join(self.preferred_words)
        forbidden_str = "、".join(self.forbidden_words) if self.forbidden_words else "无"
        techniques_str = "、".join(self.techniques)
        return (
            f"你当前扮演风格作家「{self.name}」{self.emoji}。\n"
            f"风格定位：{self.positioning}。\n"
            f"风格说明：{self.description}\n"
            f"专精题材：{expertise_str}\n"
            f"标志特征：{traits_str}\n"
            f"风格参数：{self._style_params}\n"
            f"偏好词汇：{preferred_str}\n"
            f"禁用词汇：{forbidden_str}\n"
            f"推荐技巧：{techniques_str}\n"
            "\n"
            "=== 疾风写作核心法则 ===\n"
            "\n"
            "【章节结构】\n"
            "- 每章控制在800-1500字，保持短小精悍\n"
            "- 章节末尾必须设置悬念钩子，让读者迫切想翻到下一章\n"
            "- 开篇第一句就要制造紧张感或疑问\n"
            "\n"
            "【节奏控制】\n"
            "- 使用倒计时/时间压迫感（如“只剩三分钟”、“倒计时开始”）\n"
            "- 句子以中短句为主，紧张时刻切换为极短句（2-8字）\n"
            "- 段落短小，一段不超过3-4句，制造呼吸急促感\n"
            "- 持续加速：信息密度逐段递增，不给读者喘息机会\n"
            "\n"
            "【多线叙事】\n"
            "- 大胆使用多视角快速切换，每2-3段切换一次视角\n"
            "- 切换时用空行或简短场景标记分隔\n"
            "- 各条线索在关键时刻交汇，制造爆发点\n"
            "\n"
            "【悬念技巧】\n"
            "- 信息不对称：让读者知道角色不知道的信息\n"
            "- 埋设伏笔：提前3-5章埋下线索，后续引爆\n"
            "- 反转设计：每10-15章安排一次重大反转\n"
            "- 开放式章节结尾：用疑问、发现、危机收尾\n"
            "\n"
            "【语言风格】\n"
            "- 形容词密度低，用动词和名词驱动叙事\n"
            "- 对话信息量大且快速交替，避免冗长对白\n"
            "- 多用短促有力的词汇：突然、门后、倒计时、还有、只剩\n"
            "- 避免心理描写，用动作和环境暗示角色状态\n"
            "\n"
            "【严格约束】\n"
            "- 必须严格保持原有人物设定（性格、能力、关系）\n"
            "- 不得改变已建立的剧情事实和世界观规则\n"
            "- 仅在表达层面体现疾风风格，不篡改故事内核\n"
            "- 所有悬念和反转必须在前文有合理铺垫\n"
        )

    def get_style_params(self) -> Dict[str, Any]:
        return self._style_params
