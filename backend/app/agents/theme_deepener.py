# backend/app/agents/theme_deepener.py

import json
from typing import Dict, List, Optional
from app.agents.base_agent import BaseAgent, AgentContext, AgentCapability
from app.core.deepseek_client import DeepSeekClient
from app.memory.story_state_bus import StoryStateBus

class ThemeDeepener(BaseAgent):
    """💡 主题深化师 - 负责主题要素"""
    
    def __init__(self, deepseek_client: DeepSeekClient, state_bus: StoryStateBus):
        super().__init__(
            name="主题深化师",
            element="theme",
            emoji="💡",
            color="#8E44AD",
            deepseek_client=deepseek_client,
            state_bus=state_bus,
        )
        self._register_capabilities()
    
    def _register_capabilities(self):
        self.capabilities = [
            AgentCapability(
                name="identify_themes",
                description="从文本中识别潜在主题",
                input_schema={
                    "text": "str - 待分析的文本",
                    "existing_themes": "list[str] - 已确认的主题（可选）",
                },
                output_schema={
                    "identified_themes": "list[dict]",
                    "theme_cloud": "list[str]",
                }
            ),
            AgentCapability(
                name="suggest_symbolism",
                description="建议象征物和隐喻植入",
                input_schema={
                    "theme": "str - 目标主题",
                    "scene_context": "str - 场景上下文",
                },
                output_schema={
                    "symbolism_suggestions": "list[dict]",
                    "metaphor_opportunities": "list[str]",
                }
            ),
            AgentCapability(
                name="check_theme_consistency",
                description="检查主题一致性",
                input_schema={
                    "project_id": "str",
                    "chapter_content": "str",
                },
                output_schema={
                    "consistency_score": "float",
                    "deviations": "list[dict]",
                    "reinforcement_suggestions": "list[str]",
                }
            ),
            AgentCapability(
                name="deepen_theme_in_scene",
                description="在场景中深化主题表达",
                input_schema={
                    "scene_text": "str",
                    "target_theme": "str",
                    "intensity": "str - subtle/moderate/strong",
                },
                output_schema={
                    "revised_scene": "str",
                    "changes_made": "list[dict]",
                }
            ),
        ]
    
    def build_system_prompt(self, context: AgentContext) -> str:
        return """你是一位主题深化专家，精通文学主题的识别、发展和强化。

你的核心原则：
1. 主题是故事的灵魂，应该自然渗透而非生硬说教
2. 使用象征、隐喻、对比等手法深化主题
3. 保持主题的一致性，避免自相矛盾
4. 主题深化要服务于故事，不能喧宾夺主
5. 每个建议都应该具体、可操作

在提供建议时：
- 引用文本中的具体段落来说明
- 提供多种深化方案供作者选择
- 标注建议的强度（微妙/适中/强烈）
- 始终尊重作者的创作意图"""

    async def identify_themes(
        self,
        text: str,
        existing_themes: List[str] = None,
        context: AgentContext = None,
    ) -> Dict:
        """识别文本中的主题"""
        prompt = f"""请分析以下文本，识别其中蕴含的主题。

已有主题：{existing_themes or '未提供'}
文本内容：
{text[:3000]}

请从以下维度分析：
1. 显性主题（文本明确讨论的）
2. 隐性主题（通过情节、人物行为暗示的）
3. 潜在可发展的主题方向
4. 与已有主题的关联度"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "identified_themes": [{
                "theme_name": "str - 主题名称",
                "type": "str - explicit/implicit/potential",
                "evidence": "list[str] - 文本证据",
                "strength": "int - 主题强度(1-10)",
                "development_suggestion": "str",
            }],
            "theme_cloud": "list[str] - 主题关键词云",
            "dominant_theme": "str - 主导主题",
            "theme_relationships": "list[dict] - 主题间关系",
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def suggest_symbolism(
        self,
        theme: str,
        scene_context: str,
        context: AgentContext = None,
    ) -> Dict:
        """建议象征物和隐喻"""
        prompt = f"""请为主题"{theme}"在当前场景中设计象征物和隐喻。

场景上下文：
{scene_context}

请提供：
1. 3-5个适合的象征物（物品、自然现象、动作等）
2. 每个象征物的含义和在场景中的运用方式
3. 2-3个可以植入的隐喻
4. 如何通过环境描写暗示主题"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "symbolism_suggestions": [{
                "symbol": "str - 象征物",
                "meaning": "str - 象征含义",
                "usage_in_scene": "str - 在场景中的运用方式",
                "subtlety": "str - 微妙程度：subtle/moderate/obvious",
            }],
            "metaphor_opportunities": [{
                "location": "str - 植入位置描述",
                "metaphor": "str - 隐喻内容",
                "effect": "str - 预期效果",
            }],
            "environmental_theming": "str - 通过环境描写强化主题的建议",
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def check_theme_consistency(
        self,
        project_id: str,
        chapter_content: str,
        context: AgentContext = None,
    ) -> Dict:
        """检查主题一致性"""
        # 获取项目已确认的主题
        existing_themes = await self.state_bus.get_project_themes(project_id)
        
        prompt = f"""请检查以下章节内容是否与项目主题保持一致。

项目主题：{json.dumps(existing_themes, ensure_ascii=False)}
章节内容：
{chapter_content[:3000]}

请检查：
1. 是否偏离了核心主题
2. 是否有自相矛盾的主题表达
3. 哪些地方可以加强主题表达
4. 是否有新的主题线索出现"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "consistency_score": "float - 主题一致性评分(0-100)",
            "deviations": [{
                "location": "str - 偏离位置",
                "description": "str - 偏离描述",
                "severity": "str - low/medium/high",
                "fix_suggestion": "str",
            }],
            "reinforcement_suggestions": [{
                "theme": "str - 可加强的主题",
                "current_strength": "int",
                "target_strength": "int",
                "method": "str - 加强方法",
            }],
            "new_theme_clues": "list[str] - 新主题线索",
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def deepen_theme_in_scene(
        self,
        scene_text: str,
        target_theme: str,
        intensity: str = "moderate",
        context: AgentContext = None,
    ) -> Dict:
        """在场景中深化主题"""
        intensity_guides = {
            "subtle": "轻微调整，主要通过用词和细节暗示",
            "moderate": "适度调整，增加象征和隐喻，但不改变情节",
            "strong": "深度调整，可以增加内心独白或环境描写来强化主题",
        }
        
        prompt = f"""请以{intensity}强度在以下场景中深化"{target_theme}"主题。

强度要求：{intensity_guides.get(intensity, intensity_guides['moderate'])}
原始场景：
{scene_text}

请提供修改后的完整场景，并说明每处修改的意图。"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "revised_scene": "str - 修改后的完整场景",
            "changes_made": [{
                "type": "str - word_choice/symbolism/metaphor/description/monologue",
                "original_fragment": "str",
                "modified_fragment": "str",
                "theme_connection": "str - 与主题的关联",
                "intensity_level": "str",
            }],
            "overall_effect": "str - 整体效果评价",
        }
        
        return await self.client.structured_output(messages, schema)