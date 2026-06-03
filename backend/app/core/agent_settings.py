from typing import Dict, List

CORE_AGENT_ORDER: List[str] = [
    "character",
    "plot",
    "world",
    "theme",
    "emotion",
    "rhythm",
    "dialogue",
    "language",
]

SUPPORT_AGENT_ORDER: List[str] = [
    "inspiration",
    "publication",
]

AGENT_ALIASES: Dict[str, List[str]] = {
    "character": ["角色工坊", "人物塑造师"],
    "plot": ["架构师", "情节架构师", "伏笔审查官"],
    "world": ["世界百科官", "世界构建师"],
    "theme": ["主题深化师"],
    "emotion": ["情感调控师", "忠诚读者"],
    "rhythm": ["节奏指挥家"],
    "dialogue": ["对白雕刻师"],
    "language": ["文笔打磨师", "语言炼金师"],
    "inspiration": ["灵感捕手", "灵感孵化器"],
    "publication": ["出版大师"],
}

AGENT_GROUP: Dict[str, str] = {
    **{agent_id: "core" for agent_id in CORE_AGENT_ORDER},
    **{agent_id: "support" for agent_id in SUPPORT_AGENT_ORDER},
}
