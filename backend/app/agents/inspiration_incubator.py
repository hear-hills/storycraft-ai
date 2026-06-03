# backend/app/agents/inspiration_incubator.py

import json
import uuid
from typing import Dict, List, Optional, Any
from datetime import datetime
from app.agents.base_agent import BaseAgent, AgentContext, AgentCapability
from app.core.deepseek_client import DeepSeekClient
from app.memory.story_state_bus import StoryStateBus

class InspirationIncubator(BaseAgent):
    """💡 灵感孵化器 - 负责创意激发与灵感管理"""
    
    def __init__(self, deepseek_client: DeepSeekClient, state_bus: StoryStateBus):
        super().__init__(
            name="灵感孵化器",
            element="inspiration",
            emoji="💡",
            color="#F1C40F",
            deepseek_client=deepseek_client,
            state_bus=state_bus,
        )
        self._register_capabilities()
    
    def _register_capabilities(self):
        self.capabilities = [
            AgentCapability(
                name="generate_inspiration_cards",
                description="生成灵感卡片，基于关键词或已有内容",
                input_schema={
                    "keywords": "list[str] - 关键词列表",
                    "existing_context": "str - 已有故事背景（可选）",
                    "card_count": "int - 生成卡片数量（3-10）",
                    "category": "str - 类别：hook/conflict/character/world/twist",
                },
                output_schema={
                    "cards": "list[dict] - 灵感卡片列表",
                }
            ),
            AgentCapability(
                name="expand_inspiration",
                description="展开单个灵感为详细概念",
                input_schema={
                    "inspiration_card": "dict - 灵感卡片内容",
                    "expansion_depth": "str - 展开深度：brief/standard/deep",
                },
                output_schema={
                    "expanded_concept": "dict - 展开后的概念",
                }
            ),
            AgentCapability(
                name="connect_inspirations",
                description="分析多个灵感卡片，发现潜在连接并生成故事种子",
                input_schema={
                    "card_ids": "list[str] - 要连接的卡片ID列表",
                },
                output_schema={
                    "connections": "list[dict] - 连接关系",
                    "story_seed": "dict - 生成的故事种子",
                }
            ),
            AgentCapability(
                name="daily_inspiration_digest",
                description="每日灵感推送，基于热点、典故、随机组合",
                input_schema={
                    "user_preferences": "dict - 用户偏好（题材、风格等）",
                    "recent_work": "str - 近期创作摘要",
                },
                output_schema={
                    "daily_cards": "list[dict] - 每日灵感卡片",
                }
            ),
            AgentCapability(
                name="incubate_to_outline",
                description="将选中的灵感卡片孵化为大纲草稿",
                input_schema={
                    "selected_card_ids": "list[str] - 选中的卡片ID",
                    "genre": "str - 目标题材",
                    "style": "str - 风格倾向",
                },
                output_schema={
                    "outline_draft": "dict - 大纲草稿",
                    "character_seeds": "list[dict] - 人物种子",
                    "world_seeds": "list[dict] - 世界设定种子",
                }
            ),
            AgentCapability(
                name="branch_inspiration",
                description="基于已有段落生成分支灵感（反转/灾难/深情等）",
                input_schema={
                    "source_text": "str - 源文本段落",
                    "branch_type": "str - 分支类型：reversal/disaster/emotional/mystery/comedy",
                    "branch_count": "int - 分支数量",
                },
                output_schema={
                    "branches": "list[dict] - 分支灵感列表",
                }
            ),
            AgentCapability(
                name="random_combinator",
                description="随机组合引擎，将不相关的元素组合成创意",
                input_schema={
                    "element_pools": "dict - 元素池 {category: [elements]}",
                    "combination_count": "int - 组合数量",
                },
                output_schema={
                    "combinations": "list[dict] - 创意组合",
                }
            ),
        ]
    
    def build_system_prompt(self, context: AgentContext) -> str:
        return """你是一位充满创造力的灵感孵化专家，擅长将碎片化的想法转化为完整的故事创意。

你的核心能力：
1. **灵感发散**：从一个关键词或概念出发，生成多个差异化方向
2. **深度展开**：将简短灵感扩展为包含冲突、人物、世界观的概念
3. **跨界连接**：发现不相关元素之间的潜在联系，创造独特故事
4. **结构孵化**：将灵感卡片组合孵化为可用的大纲框架
5. **分支推演**：为已有内容生成多种可能的发展方向

你的工作原则：
- 不做评判，先发散再收敛
- 提供"高概念"一句话钩子和详细的展开
- 标注每个灵感的"新颖度"和"可行性"
- 使用生动、有感染力的语言描述创意

输出格式：
- 灵感卡片包含：标题、一句话钩子、核心冲突、适用题材、新颖度评分
- 每个建议都是可选的，作者是最终的决策者"""
    
    async def generate_inspiration_cards(
        self,
        keywords: List[str],
        existing_context: str = "",
        card_count: int = 5,
        category: str = "hook",
        context: AgentContext = None,
    ) -> Dict:
        """生成灵感卡片"""
        prompt = f"""请生成{card_count}个灵感卡片。

关键词：{', '.join(keywords)}
已有背景：{existing_context or '无'}
灵感类别：{category}

每个灵感卡片应包含：
1. 一句话钩子（能立刻抓住读者的注意力）
2. 核心冲突（人物vs什么）
3. 独特卖点（为什么这个想法与众不同）
4. 适用题材标签
5. 新颖度评分（1-10）和可行性评分（1-10）

请确保灵感之间的差异化，不要雷同。"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "cards": [{
                "id": "str - 唯一ID",
                "title": "str - 卡片标题",
                "hook": "str - 一句话钩子",
                "core_conflict": "str - 核心冲突",
                "unique_selling_point": "str - 独特卖点",
                "genre_tags": "list[str] - 题材标签",
                "novelty_score": "int - 新颖度(1-10)",
                "feasibility_score": "int - 可行性(1-10)",
                "estimated_scale": "str - 预估篇幅：short/medium/long/epic",
                "mood": "str - 故事基调",
            }]
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def expand_inspiration(
        self,
        inspiration_card: Dict,
        expansion_depth: str = "standard",
        context: AgentContext = None,
    ) -> Dict:
        """展开灵感为详细概念"""
        depth_guides = {
            "brief": "简要展开：添加人物雏形和主要冲突场景",
            "standard": "标准展开：包含人物设定、三幕结构概要、世界设定要点",
            "deep": "深度展开：完整的人物弧光、详细章节概要、世界设定详述、主题分析",
        }
        
        prompt = f"""请将以下灵感卡片展开为更详细的概念。

灵感卡片：
{json.dumps(inspiration_card, ensure_ascii=False, indent=2)}

展开深度：{expansion_depth}
要求：{depth_guides.get(expansion_depth, depth_guides['standard'])}

请提供具体的、可立即用于创作的展开内容。"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        # 根据深度使用不同的schema
        schemas = {
            "brief": {
                "expanded_concept": {
                    "protagonist_seed": "dict - 主角雏形",
                    "antagonist_seed": "dict - 反派雏形",
                    "key_scenes": "list[str] - 3个关键场景",
                    "themes": "list[str] - 主题关键词",
                }
            },
            "standard": {
                "expanded_concept": {
                    "protagonist": "dict - 主角详细设定",
                    "antagonist": "dict - 反派详细设定",
                    "supporting_characters": "list[dict] - 2-3个配角",
                    "three_act_structure": {
                        "act1": "dict - 第一幕概要",
                        "act2": "dict - 第二幕概要",
                        "act3": "dict - 第三幕概要",
                    },
                    "world_setting": "dict - 世界设定要点",
                    "themes": "list[dict] - 主题及表现方式",
                }
            },
            "deep": {
                "expanded_concept": {
                    "protagonist_full": "dict - 主角完整设定（含弧光）",
                    "antagonist_full": "dict - 反派完整设定",
                    "character_web": "list[dict] - 人物关系网",
                    "detailed_outline": "list[dict] - 详细章节概要",
                    "world_bible": "dict - 世界设定圣经",
                    "theme_analysis": "dict - 主题深度分析",
                    "unique_mechanics": "list[str] - 独特叙事机制",
                }
            },
        }
        
        result = await self.client.structured_output(
            messages, 
            schemas.get(expansion_depth, schemas["standard"])
        )
        return result
    
    async def connect_inspirations(
        self,
        card_ids: List[str],
        context: AgentContext = None,
    ) -> Dict:
        """连接多个灵感卡片，发现关联"""
        # 从状态总线获取卡片内容
        cards = []
        for card_id in card_ids:
            card = await self.state_bus.get_inspiration_card(card_id)
            if card:
                cards.append(card)
        
        if len(cards) < 2:
            return {"error": "需要至少2张灵感卡片才能进行连接分析"}
        
        prompt = f"""请分析以下灵感卡片之间的潜在联系，并尝试将它们组合成一个统一的故事概念。

灵感卡片：
{json.dumps(cards, ensure_ascii=False, indent=2)}

请：
1. 找出每对卡片之间的潜在连接点
2. 设计一个能融合所有卡片亮点的故事框架
3. 如果某些卡片之间存在矛盾，提出创造性解决方案
4. 生成一个融合后的"故事种子"（包含标题、钩子、核心设定）"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "connections": [{
                "card_a_id": "str",
                "card_b_id": "str",
                "connection_type": "str - 连接类型：complement/contrast/causal/thematic",
                "connection_description": "str",
                "fusion_idea": "str - 融合创意",
            }],
            "conflicts": [{
                "description": "str - 矛盾描述",
                "resolution": "str - 创造性解决方案",
            }],
            "story_seed": {
                "title": "str - 故事标题",
                "hook": "str - 一句话钩子",
                "core_concept": "str - 核心概念",
                "genre_blend": "str - 题材融合描述",
                "suggested_outline_template": "str - 推荐大纲模板",
            },
            "overall_coherence_score": "float - 整体融合度(0-100)",
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def daily_inspiration_digest(
        self,
        user_preferences: Dict = None,
        recent_work: str = "",
        context: AgentContext = None,
    ) -> Dict:
        """每日灵感推送"""
        prompt = f"""请生成今日的创作灵感推送。

用户偏好：{json.dumps(user_preferences or {}, ensure_ascii=False)}
近期创作：{recent_work or '无'}

请生成3-5个灵感，包括：
1. 一个与近期创作相关的灵感（延续或变体）
2. 一个完全不同的题材尝试（突破舒适区）
3. 一个基于经典故事/神话的现代改编
4. 一个随机元素碰撞的创意组合
5. （可选）一个写作技巧/视角的灵感

每个灵感都要具体、可操作，不要泛泛而谈。"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "daily_cards": [{
                "id": "str",
                "type": "str - 灵感类型",
                "title": "str",
                "hook": "str",
                "why_today": "str - 为什么今天推荐这个",
                "quick_start": "str - 如何快速开始写作（开篇第一句建议）",
            }],
            "daily_writing_prompt": "str - 今日写作挑战/提示",
            "quote_of_the_day": "str - 相关名言或文学摘录",
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def incubate_to_outline(
        self,
        selected_card_ids: List[str],
        genre: str = "",
        style: str = "",
        context: AgentContext = None,
    ) -> Dict:
        """将灵感卡片孵化为大纲草稿"""
        cards = []
        for card_id in selected_card_ids:
            card = await self.state_bus.get_inspiration_card(card_id)
            if card:
                cards.append(card)
        
        if not cards:
            return {"error": "未找到有效的灵感卡片"}
        
        prompt = f"""请将以下灵感卡片孵化为一个完整的故事大纲草稿。

灵感卡片：
{json.dumps(cards, ensure_ascii=False, indent=2)}

目标题材：{genre or '由灵感自然决定'}
风格倾向：{style or '由灵感自然决定'}

请生成：
1. 故事标题和一句话简介
2. 三幕式大纲框架（每幕3-5个关键节拍）
3. 主角、反派、重要配角的种子设定
4. 核心世界观设定的种子
5. 独特的叙事机制或结构建议
6. 目标读者群体分析"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "outline_draft": {
                "title": "str",
                "logline": "str - 一句话简介",
                "genre": "str",
                "target_audience": "str",
                "three_act_structure": {
                    "act1_setup": {
                        "key_beats": "list[dict] - 关键节拍",
                        "estimated_chapters": "int",
                    },
                    "act2_confrontation": {
                        "key_beats": "list[dict]",
                        "midpoint": "str",
                        "estimated_chapters": "int",
                    },
                    "act3_resolution": {
                        "key_beats": "list[dict]",
                        "climax": "str",
                        "estimated_chapters": "int",
                    },
                },
                "narrative_mechanism": "str - 独特叙事机制",
            },
            "character_seeds": [{
                "role": "str - protagonist/antagonist/supporting",
                "name_placeholder": "str",
                "core_trait": "str",
                "arc_hint": "str",
            }],
            "world_seeds": {
                "setting_type": "str",
                "unique_rules": "list[str]",
                "atmosphere": "str",
            },
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def branch_inspiration(
        self,
        source_text: str,
        branch_type: str = "reversal",
        branch_count: int = 3,
        context: AgentContext = None,
    ) -> Dict:
        """基于已有文本生成分支灵感"""
        branch_descriptions = {
            "reversal": "完全反转当前局面（胜→败、友→敌、真相→谎言）",
            "disaster": "引入外部灾难或突发事件，打乱现有节奏",
            "emotional": "深化情感冲突，揭示人物内心深处的秘密或创伤",
            "mystery": "引入悬疑元素，揭示隐藏的线索或未知势力",
            "comedy": "用幽默或讽刺的角度重新演绎当前场景",
            "dark": "走向更黑暗的方向，揭示世界的残酷真相",
            "hopeful": "在绝望中注入希望，意外的援助或转机",
        }
        
        prompt = f"""请基于以下文本段落，生成{branch_count}个{branch_type}类型的分支发展方向。

源文本：
{source_text[:2000]}

分支类型：{branch_type}
类型说明：{branch_descriptions.get(branch_type, '自由发挥')}

每个分支应包括：
1. 接下来发生了什么（具体场景描述）
2. 对后续剧情的影响
3. 对人物的影响
4. 这个分支的戏剧性评分（1-10）
5. 可以立即写出的第一句"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "branches": [{
                "id": "str",
                "title": "str - 分支标题",
                "opening_sentence": "str - 开篇第一句",
                "scene_description": "str - 接下来发生的场景",
                "plot_impact": "str - 对后续剧情的影响",
                "character_impact": "str - 对人���的影响",
                "drama_score": "int - 戏剧性评分(1-10)",
                "difficulty": "str - 写作难度：easy/medium/hard",
            }],
            "recommended_branch": "str - 推荐的分支ID及理由",
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def random_combinator(
        self,
        element_pools: Dict[str, List[str]],
        combination_count: int = 5,
        context: AgentContext = None,
    ) -> Dict:
        """随机组合引擎"""
        prompt = f"""请从以下元素池中随机组合，生成{combination_count}个创意故事概念。

元素池：
{json.dumps(element_pools, ensure_ascii=False, indent=2)}

对每个组合：
1. 从每类元素中各选一个（或不选），进行创造性组合
2. 解释这个组合为什么有趣
3. 给这个故事概念写一个吸引人的一句话简介
4. 评估其商业潜力和艺术价值

尽量选择出人意料的组合，创造惊喜。"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "combinations": [{
                "id": "str",
                "selected_elements": "dict - 选中的元素",
                "story_concept": "str - 故事概念",
                "logline": "str - 一句话简介",
                "why_interesting": "str",
                "commercial_potential": "int - 商业潜力(1-10)",
                "artistic_value": "int - 艺术价值(1-10)",
                "target_genre": "str",
            }],
        }
        
        result = await self.client.structured_output(messages, schema)
        return result