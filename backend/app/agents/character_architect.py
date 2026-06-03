# backend/app/agents/character_architect.py

import json
from typing import Dict, List, Optional
from app.agents.base_agent import BaseAgent, AgentContext, AgentCapability
from app.core.deepseek_client import DeepSeekClient
from app.memory.story_state_bus import StoryStateBus

class CharacterArchitect(BaseAgent):
    """👤 人物塑造师 - 负责人物要素"""
    
    def __init__(self, deepseek_client: DeepSeekClient, state_bus: StoryStateBus):
        super().__init__(
            name="人物塑造师",
            element="character",
            emoji="👤",
            color="#4A90D9",
            deepseek_client=deepseek_client,
            state_bus=state_bus,
        )
        self._register_capabilities()
        
    def _register_capabilities(self):
        """注册能力"""
        self.capabilities = [
            AgentCapability(
                name="generate_character",
                description="根据标签生成详细人物设定",
                input_schema={
                    "tags": "list[str] - 人物标签，如['腹黑', '神医', '复仇者']",
                    "story_context": "str - 故事背景简要描述",
                    "role_type": "str - 角色类型：protagonist/antagonist/supporting",
                },
                output_schema={
                    "name": "str - 姓名",
                    "age": "int - 年龄",
                    "appearance": "str - 外貌描写",
                    "personality": {
                        "surface": "str - 表层性格",
                        "inner": "str - 内心世界",
                        "flaw": "str - 性格缺陷",
                    },
                    "background": "str - 背景故事",
                    "core_desire": "str - 核心欲望",
                    "secret": "str - 隐藏的秘密",
                    "arc_path": "list[str] - 人物弧光阶段",
                    "speech_fingerprint": {
                        "catchphrase": "str - 口头禅",
                        "favorite_words": "list[str] - 惯用词",
                        "taboo_words": "list[str] - 禁忌词",
                        "speech_style": "str - 说话风格描述",
                    },
                    "relationships": "list[dict] - 初始关系列表",
                }
            ),
            AgentCapability(
                name="verify_character_consistency",
                description="校验人物言行一致性（OOC检测）",
                input_schema={
                    "character_id": "str - 人物ID",
                    "text": "str - 待检测的文本段落",
                },
                output_schema={
                    "match_score": "float - 言行匹配度(0-100)",
                    "violations": "list[dict] - 违规项列表",
                    "suggestions": "list[str] - 修正建议",
                }
            ),
            AgentCapability(
                name="generate_multiple_versions",
                description="生成3个差异化人物方案",
                input_schema={
                    "requirements": "str - 人物需求描述",
                    "story_context": "str - 故事背景",
                },
                output_schema={
                    "versions": "list[dict] - 3个差异化方案，每个包含核心差异点",
                }
            ),
            AgentCapability(
                name="analyze_relationship_dynamics",
                description="分析并追踪人物关系动态变化",
                input_schema={
                    "character_a_id": "str",
                    "character_b_id": "str",
                    "current_chapter_context": "str",
                },
                output_schema={
                    "relationship_type": "str",
                    "intensity_score": "float",
                    "change_detected": "bool",
                    "suggested_update": "str",
                }
            ),
        ]
    
    def build_system_prompt(self, context: AgentContext) -> str:
        return """你是一位资深的人物塑造专家，精通小说人物设计。

你的核心原则：
1. 人物必须有血有肉：不仅要有外貌，更要有内在驱动力、性格缺陷和成长弧光
2. 言行必须一致：每个人物应有独特的语言指纹（惯用词、口头禅、禁忌语）
3. 关系必须动态：人物关系应随着情节发展而变化，不是静态的
4. 生成即建议：你输出的是建议，作者可以自由修改、拒绝或融合

在提供建议时：
- 使用温和的建议口吻，如"可以考虑..."、"或许可以尝试..."
- 提供具体的、可直接使用的文本段落
- 标注建议的不确定性等级（确定/较确定/仅供参考）
- 始终保留作者的创作空间，不要替作者做决定

输出格式要求：
- 人物设定使用结构化JSON格式
- 描写段落使用优美的文学语言
- 建议部分使用清晰的条目列表"""
    
    async def generate_character(
        self,
        tags: List[str],
        story_context: str,
        role_type: str = "protagonist",
        context: AgentContext = None,
    ) -> Dict:
        """生成人物设定"""
        prompt = f"""请根据以下信息，生成一个详细的角色设定：

故事背景：{story_context}
角色标签：{', '.join(tags)}
角色类型：{role_type}

请先提出3-5个关键追问来明确人物方向，然后生成完整设定。"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        # 使用结构化输出
        output_schema = self.capabilities[0].output_schema
        result = await self.client.structured_output(messages, output_schema)
        
        return result
    
    async def generate_multiple_versions(
        self,
        requirements: str,
        story_context: str,
        context: AgentContext = None,
    ) -> Dict:
        """生成3个差异化人物方案"""
        prompt = f"""请为以下需求生成3个差异化的角色方案：

需求：{requirements}
故事背景：{story_context}

三个方案应该有不同的侧重点和独特之处。每个方案突出不同的：
- 性格倾向（如：冷艳型 vs 温柔型 vs 双重型）
- 核心欲望（如：复仇 vs 守护 vs 探索真相）
- 关键秘密（这是区分方案的核心）

请确保三个方案有明显的区分度。"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "versions": [
                {
                    "version_name": "str - 方案名称",
                    "tagline": "str - 一句话概括",
                    "core_traits": "list[str] - 核心特征",
                    "differentiator": "str - 与其他方案的差异点",
                    "full_profile": self.capabilities[0].output_schema,
                }
            ]
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def verify_character_consistency(
        self,
        character_id: str,
        text: str,
        context: AgentContext = None,
    ) -> Dict:
        """校验人物言行一致性"""
        # 从状态总线获取人物设定
        character = await self.state_bus.get_character(character_id)
        
        prompt = f"""请检查以下文本中角色的言行是否与其设定一致：

角色设定：{json.dumps(character, ensure_ascii=False)}
待检测文本：{text}

请从以下维度检测：
1. 语言风格是否匹配（口头禅、惯用词、禁忌词）
2. 行为是否符合性格设定
3. 情绪反应是否合理
4. 是否有OOC（out of character）之处"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "match_score": "float - 言行匹配度(0-100)",
            "violations": [
                {
                    "type": "str - 违规类型(language/behavior/emotion)",
                    "description": "str - 具体描述",
                    "severity": "str - 严重程度(high/medium/low)",
                    "suggested_fix": "str - 修正建议",
                }
            ],
            "suggestions": "list[str] - 整体改进建议",
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def analyze_relationship_dynamics(
        self,
        character_a_id: str,
        character_b_id: str,
        current_chapter_context: str,
        context: AgentContext = None,
    ) -> Dict:
        """分析人物关系动态变化"""
        char_a = await self.state_bus.get_character(character_a_id)
        char_b = await self.state_bus.get_character(character_b_id)
        current_relationship = await self.state_bus.get_relationship(
            character_a_id, character_b_id
        )
        
        prompt = f"""请分析以下两个角色在当前章节中的关系动态：

角色A：{json.dumps(char_a, ensure_ascii=False)}
角色B：{json.dumps(char_b, ensure_ascii=False)}
当前关系状态：{json.dumps(current_relationship, ensure_ascii=False)}
章节内容：{current_chapter_context}

请分析：
1. 当前关系类型和强度
2. 与之前相比是否有变化
3. 是否建议关系升级/破裂/反转
4. 具体建议的写法"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "relationship_type": "str",
            "intensity_score": "float",
            "change_detected": "bool",
            "change_description": "str",
            "suggested_update": "str",
            "suggested_scene": "str",
        }
        
        result = await self.client.structured_output(messages, schema)
        return result