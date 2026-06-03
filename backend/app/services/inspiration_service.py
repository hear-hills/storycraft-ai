# backend/app/services/inspiration_service.py

import json
import re
import uuid
from typing import Dict, List, Optional
from app.agents.inspiration_incubator import InspirationIncubator
from app.agents.base_agent import AgentContext
from app.memory.story_state_bus import StoryStateBus

class InspirationService:
    """灵感孵化服务"""
    
    def __init__(
        self,
        incubator: InspirationIncubator,
        state_bus: StoryStateBus,
    ):
        self.incubator = incubator
        self.state_bus = state_bus
    
    async def create_inspiration_cards(
        self,
        project_id: str,
        keywords: List[str],
        category: str = "hook",
        card_count: int = 5,
    ) -> Dict:
        """创建灵感卡片"""
        context = AgentContext(project_id=project_id)
        result = await self.incubator.generate_inspiration_cards(
            keywords=keywords,
            card_count=card_count,
            category=category,
            context=context,
        )
        
        # 保存卡片到状态总线
        for card in result.get("cards", []):
            await self.state_bus.save_inspiration_card(project_id, card)
        
        return result

    async def chat_inspiration(
        self,
        project_id: str,
        message: str,
        conversation_history: Optional[List[Dict]] = None,
    ) -> Dict:
        """在灵感广场进行共创对话"""
        context = AgentContext(project_id=project_id)
        history = (conversation_history or [])[-12:]

        recent_cards = await self.state_bus.get_inspiration_cards(project_id)
        recent_card_brief = [
            {
                "title": card.get("title", ""),
                "hook": card.get("hook", ""),
                "core_conflict": card.get("core_conflict", ""),
            }
            for card in recent_cards[-8:]
        ]

        messages: List[Dict[str, str]] = [
            {
                "role": "system",
                "content": self.incubator.build_system_prompt(context)
                + "\n\n你在灵感广场与作者共创，请按以下格式回应："
                + "\n1) 背景环境建议"
                + "\n2) 人物设定建议"
                + "\n3) 情节推进建议"
                + "\n4) 给作者的一个追问"
                + "\n语气鼓励、具体可执行，避免空泛。",
            },
            {
                "role": "system",
                "content": f"当前项目已存在灵感卡片摘要：{json.dumps(recent_card_brief, ensure_ascii=False)}",
            },
        ]

        for item in history:
            role = item.get("role")
            if role in {"user", "assistant"}:
                messages.append(
                    {
                        "role": role,
                        "content": str(item.get("content", ""))[:4000],
                    }
                )

        messages.append({"role": "user", "content": message})

        response = await self.incubator.client.chat(
            messages=messages,
            temperature=0.8,
            max_tokens=1200,
        )
        reply = response.choices[0].message.content if response and response.choices else ""
        return {"reply": reply or "我还需要一点上下文，告诉我你更想先打磨背景、人物还是情节。"}

    def route_intent(self, message: str, forced_intent: Optional[str] = None) -> Dict:
        """轻量意图识别：先走前端强制，再用关键词规则。"""
        normalized_forced = (forced_intent or "").strip().lower()
        if normalized_forced and normalized_forced != "auto":
            return {
                "intent": normalized_forced,
                "confidence": 1.0,
                "mode": "structured" if normalized_forced in {"character", "world", "plot"} else "chat",
                "reason": "forced_intent",
                "fallback": "general",
            }

        text = (message or "").lower()
        rules = [
            ("character", [r"人物", r"角色", r"主角", r"配角", r"反派", r"人物设定"]),
            ("world", [r"世界", r"世界观", r"设定", r"规则", r"势力", r"地理", r"历史"]),
            ("plot", [r"情节", r"剧情", r"主线", r"大纲", r"节点", r"推进", r"反转"]),
        ]

        for intent, patterns in rules:
            if any(re.search(pattern, text) for pattern in patterns):
                return {
                    "intent": intent,
                    "confidence": 0.88,
                    "mode": "structured",
                    "reason": f"keyword:{intent}",
                    "fallback": "general",
                }

        return {
            "intent": "general",
            "confidence": 0.52,
            "mode": "chat",
            "reason": "no_rule_match",
            "fallback": "general",
        }

    async def run_task_chat(
        self,
        project_id: str,
        message: str,
        intent: str,
        conversation_history: Optional[List[Dict]] = None,
        context_blob: str = "",
        options: Optional[Dict] = None,
    ) -> Dict:
        """按意图执行任务，返回可展示草案。"""
        normalized_intent = (intent or "general").lower()
        if normalized_intent == "general":
            result = await self.chat_inspiration(project_id, message, conversation_history)
            return {
                "intent": "general",
                "reply": result.get("reply", ""),
                "draft": {},
                "warnings": [],
            }

        history = (conversation_history or [])[-12:]
        count = int((options or {}).get("count") or 4)

        schema_map = {
            "character": {
                "characters": [
                    {
                        "name": "str",
                        "role": "str - protagonist/antagonist/supporting/minor",
                        "summary": "str",
                        "traits": "list[str]",
                        "goal": "str",
                        "conflict": "str",
                    }
                ],
                "reply": "str - 面向作者的总结说明",
            },
            "world": {
                "world_settings": [
                    {
                        "name": "str",
                        "category": "str - geography/faction/rule/history/culture/magic/technology/other",
                        "description": "str",
                        "details": "str",
                    }
                ],
                "reply": "str - 面向作者的总结说明",
            },
            "plot": {
                "plot_outline": [
                    {
                        "title": "str",
                        "summary": "str",
                    }
                ],
                "reply": "str - 面向作者的总结说明",
            },
        }

        if normalized_intent not in schema_map:
            return await self.run_task_chat(
                project_id=project_id,
                message=message,
                intent="general",
                conversation_history=conversation_history,
                context_blob=context_blob,
                options=options,
            )

        requirement = {
            "character": f"请基于现有项目上下文，生成{max(2, min(count, 8))}个关键人物设定，避免与现有人物重复；若当前缺少主角，必须至少生成1个 role=protagonist 的角色。",
            "world": f"请基于现有项目上下文，生成{max(2, min(count, 8))}条世界设定，避免与现有设定冲突。",
            "plot": f"请基于现有项目上下文，生成{max(3, min(count, 10))}个主线情节节点。",
        }[normalized_intent]

        messages = [
            {
                "role": "system",
                "content": self.incubator.build_system_prompt(AgentContext(project_id=project_id))
                + "\n你现在在执行任务模式，必须输出严格JSON结构。",
            },
            {
                "role": "system",
                "content": f"项目上下文摘要：{context_blob}",
            },
        ]

        for item in history:
            role = item.get("role")
            if role in {"user", "assistant"}:
                messages.append({"role": role, "content": str(item.get("content", ""))[:2000]})

        messages.append(
            {
                "role": "user",
                "content": f"任务类型：{normalized_intent}\n用户请求：{message}\n任务要求：{requirement}",
            }
        )

        result = await self.incubator.client.structured_output(
            messages=messages,
            output_schema=schema_map[normalized_intent],
            temperature=0.45,
        )

        warnings: List[str] = []
        if normalized_intent == "character" and not result.get("characters"):
            warnings.append("未提取到有效人物，请补充人物方向或背景信息。")
        if normalized_intent == "world" and not result.get("world_settings"):
            warnings.append("未提取到有效世界设定，请补充题材与世界规则。")
        if normalized_intent == "plot" and not result.get("plot_outline"):
            warnings.append("未提取到有效情节节点，请补充当前主线目标。")

        return {
            "intent": normalized_intent,
            "reply": result.get("reply", "已完成任务草案生成。"),
            "draft": result,
            "warnings": warnings,
            "trace_id": str(uuid.uuid4()),
        }

    async def conversation_to_cards(
        self,
        project_id: str,
        conversation_history: List[Dict],
        card_count: int = 5,
    ) -> Dict:
        """将对话摘要为灵感卡片并入库"""
        context = AgentContext(project_id=project_id)
        history = (conversation_history or [])[-20:]
        conversation_text = "\n".join(
            [f"{item.get('role', 'user')}: {item.get('content', '')}" for item in history]
        )

        prompt = f"""请根据以下作者与AI对话，提炼{card_count}张高质量灵感卡片。

对话内容：
{conversation_text}

要求：
1. 必须覆盖背景环境、人物设定、情节推进三个方向。
2. 每张卡片都要可直接用于创作。
3. 避免重复与空泛描述。"""

        schema = {
            "cards": [
                {
                    "id": "str - 唯一ID",
                    "title": "str - 卡片标题",
                    "hook": "str - 一句话钩子",
                    "core_conflict": "str - 核心冲突",
                    "genre_tags": "list[str] - 标签",
                    "novelty_score": "int - 新颖度(1-100)",
                    "feasibility_score": "int - 可行性(1-100)",
                    "mood": "str - 基调",
                    "category": "str - background/character/plot",
                }
            ]
        }

        result = await self.incubator.client.structured_output(
            messages=[
                {"role": "system", "content": self.incubator.build_system_prompt(context)},
                {"role": "user", "content": prompt},
            ],
            output_schema=schema,
            temperature=0.5,
        )

        cards = result.get("cards", []) if isinstance(result, dict) else []
        normalized_cards = []
        for card in cards:
            card_id = card.get("id") or str(uuid.uuid4())
            normalized = {
                "id": card_id,
                "title": card.get("title", "灵感卡片"),
                "hook": card.get("hook", ""),
                "core_conflict": card.get("core_conflict", ""),
                "genre_tags": card.get("genre_tags", []),
                "novelty_score": card.get("novelty_score", 75),
                "feasibility_score": card.get("feasibility_score", 75),
                "mood": card.get("mood", "中性"),
                "category": card.get("category", "hook"),
            }
            normalized_cards.append(normalized)
            await self.state_bus.save_inspiration_card(project_id, normalized)

        return {"cards": normalized_cards}

    async def extract_confirmed_content(
        self,
        project_id: str,
        confirmed_content: str,
        conversation_history: Optional[List[Dict]] = None,
    ) -> Dict:
        """从用户确认内容中提炼可同步的结构化素材"""
        context = AgentContext(project_id=project_id)
        history = (conversation_history or [])[-20:]
        history_text = "\n".join(
            [f"{item.get('role', 'user')}: {item.get('content', '')}" for item in history]
        )

        prompt = f"""请将以下灵感共创内容提炼为可落地结构化数据。

用户确认内容：
{confirmed_content}

上下文对话：
{history_text}

要求：
1. 提炼世界设定（0-3条）。
2. 提炼人物设定（0-4条）。
3. 提炼情节大纲节点（0-6条，按顺序）。
4. 内容必须具体且可直接用于创作。"""

        schema = {
            "world_settings": [
                {
                    "name": "str",
                    "category": "str - geography/faction/rule/history/culture/magic/technology/other",
                    "description": "str",
                    "details": "str",
                }
            ],
            "characters": [
                {
                    "name": "str",
                    "role": "str - protagonist/antagonist/supporting/minor",
                    "summary": "str",
                    "traits": "list[str]",
                    "goal": "str",
                    "conflict": "str",
                }
            ],
            "plot_outline": [
                {
                    "title": "str",
                    "summary": "str",
                }
            ],
        }

        result = await self.incubator.client.structured_output(
            messages=[
                {
                    "role": "system",
                    "content": self.incubator.build_system_prompt(context)
                    + "\n你需要输出严格JSON，便于系统自动同步到创作资料。",
                },
                {"role": "user", "content": prompt},
            ],
            output_schema=schema,
            temperature=0.4,
        )

        return {
            "world_settings": result.get("world_settings", []),
            "characters": result.get("characters", []),
            "plot_outline": result.get("plot_outline", []),
        }
    
    async def connect_and_incubate(
        self,
        project_id: str,
        card_ids: List[str],
    ) -> Dict:
        """连接灵感并孵化"""
        context = AgentContext(project_id=project_id)
        
        # 先分析连接
        connections = await self.incubator.connect_inspirations(
            card_ids=card_ids,
            context=context,
        )
        
        # 如果连接成功，孵化为大纲
        if connections.get("story_seed"):
            outline = await self.incubator.incubate_to_outline(
                selected_card_ids=card_ids,
                context=context,
            )
            connections["outline"] = outline
        
        return connections
    
    async def get_branch_inspirations(
        self,
        project_id: str,
        source_text: str,
        branch_type: str = "reversal",
        branch_count: int = 3,
    ) -> Dict:
        """获取分支灵感"""
        context = AgentContext(project_id=project_id)
        return await self.incubator.branch_inspiration(
            source_text=source_text,
            branch_type=branch_type,
            branch_count=branch_count,
            context=context,
        )
    
    async def get_daily_digest(
        self,
        project_id: str,
        user_preferences: Dict = None,
    ) -> Dict:
        """获取每日灵感推送"""
        context = AgentContext(project_id=project_id)
        
        # 获取近期创作
        recent_chapters = await self.state_bus.get_recent_chapters(project_id, limit=3)
        recent_work_summary = json.dumps(
            [{"title": ch.get("title"), "summary": ch.get("summary")} 
             for ch in recent_chapters],
            ensure_ascii=False
        )
        
        return await self.incubator.daily_inspiration_digest(
            user_preferences=user_preferences,
            recent_work=recent_work_summary,
            context=context,
        )