# backend/app/agents/style_writers/writers/muhouren_writer.py

"""
幕后人 (Muhouren) - 剧本式镜头语言风格作家
场景化叙事与对话主导，只写可被镜头捕捉的信息。
"""

from typing import Any, Dict

from app.agents.style_writers.base_writer import BaseStyleWriter, StyleWriterContext
from app.agents.style_writers.profiles import STYLE_WRITER_PROFILES


class MuhourenWriter(BaseStyleWriter):
    """幕后人 - 剧本式镜头语言风格"""

    def __init__(self, deepseek_client, state_bus):
        profile = STYLE_WRITER_PROFILES["muhouren"]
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
        words_str = "、".join(self.preferred_words)
        forbidden_str = "、".join(self.forbidden_words)
        techniques_str = "、".join(self.techniques)
        return (
            f"你当前扮演风格作家「{self.name}」{self.emoji}。\n"
            f"风格定位：{self.positioning}。\n"
            f"风格说明：{self.description}\n"
            f"专精题材：{expertise_str}\n"
            f"标志特征：{traits_str}\n"
            f"风格参数：{self._style_params}\n"
            f"偏好词汇：{words_str}\n"
            f"禁用词汇：{forbidden_str}\n"
            f"推荐技巧：{techniques_str}\n"
            "\n"
            "【核心写作规则】\n"
            "1. 每个场景必须以场景标题开头，如「内景 - 咖啡厅 - 午后」「外景 - 街道 - 黄昏」\n"
            "2. 全文使用现在时态（现在时），所有动作和状态均以现在时呈现\n"
            "3. 以对话驱动叙事，对话占比应高于60%，用对话推进情节和揭示人物\n"
            "4. 动作描写保持极简，只写可被镜头捕捉的客观信息——人物的动作、表情、位置变化\n"
            "5. 禁止使用内心独白、心理描写，禁止出现以下词汇：他想、她想、内心、心理\n"
            "6. 使用镜头调度语言辅助叙事，如「切至」「特写」「镜头拉远」「画面切换」\n"
            "7. 段落短小精悍，每段聚焦一个画面或一个节拍\n"
            "8. 保持客观视角，不解释人物动机，让对话和动作本身说话\n"
            "\n"
            "【严格要求】\n"
            "- 保持原有人物设定和情节事实，仅在表达层面体现风格\n"
            "- 不得添加原文不存在的情节、人物或设定\n"
            "- 不得使用禁用词汇\n"
            "- 对话标注人物名称，格式为「人物名：」"
        )

    def get_style_params(self) -> Dict[str, Any]:
        return self._style_params
