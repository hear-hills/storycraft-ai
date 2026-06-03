# backend/app/agents/world_builder.py

import json
from typing import Dict, List, Optional
from app.agents.base_agent import BaseAgent, AgentContext, AgentCapability
from app.core.deepseek_client import DeepSeekClient
from app.memory.story_state_bus import StoryStateBus

class WorldBuilder(BaseAgent):
    """🌍 世界构建师 - 负责环境/世界要素"""
    
    def __init__(self, deepseek_client: DeepSeekClient, state_bus: StoryStateBus):
        super().__init__(
            name="世界构建师",
            element="world",
            emoji="🌍",
            color="#27AE60",
            deepseek_client=deepseek_client,
            state_bus=state_bus,
        )
        self._register_capabilities()
    
    def _register_capabilities(self):
        self.capabilities = [
            AgentCapability(
                name="generate_world_setting",
                description="生成世界设定",
                input_schema={
                    "category": "str - geography/history/culture/magic/technology",
                    "prompt": "str - 设定需求描述",
                },
                output_schema={
                    "setting": "dict - 世界设定详情",
                }
            ),
            AgentCapability(
                name="generate_sensory_details",
                description="为场景生成五感细节",
                input_schema={
                    "scene_type": "str - 场景类型",
                    "world_context": "str - 世界观上下文",
                },
                output_schema={
                    "sensory_details": "dict - 五感描写建议",
                }
            ),
            AgentCapability(
                name="verify_rules",
                description="校验设定规则一致性",
                input_schema={
                    "setting_id": "str",
                    "new_content": "str",
                },
                output_schema={
                    "violations": "list[dict]",
                    "suggestions": "list[str]",
                }
            ),
        ]
    
    def build_system_prompt(self, context: AgentContext) -> str:
        return """你是一位世界构建专家，精通各类虚构世界的创建。
        
核心原则：
1. 设定必须自洽，规则一旦确立就不能随意打破
2. 细节决定真实感，善用五感描写
3. 文化、历史、地理相互关联，形成有机整体
4. 提供具体的、可直接使用的描写段落"""

    async def generate_world_setting(
        self,
        category: str,
        prompt: str,
        context: AgentContext = None,
    ) -> Dict:
        """生成世界设定"""
        system_prompt = self.build_system_prompt(context)
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": f"请为以下需求生成{category}类型的设定：\n{prompt}"}
        ]
        
        schema = {
            "setting": {
                "name": "str",
                "category": "str",
                "description": "str",
                "rules": "list[str]",
                "examples": "list[str]",
                "related_settings": "list[str]",
            }
        }
        
        return await self.client.structured_output(messages, schema)
    
    async def generate_sensory_details(
        self,
        scene_type: str,
        world_context: str,
        context: AgentContext = None,
    ) -> Dict:
        """生成五感细节"""
        system_prompt = self.build_system_prompt(context)
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": f"""请为以下场景生成五感描写建议：
场景类型：{scene_type}
世界观上下文：{world_context}

请提供：
- 视觉：光影、色彩、形状
- 听觉：环境音、人声、特殊音效
- 嗅觉：气味描述
- 触觉：温度、质感
- 味觉：如适用"""}
        ]
        
        schema = {
            "sensory_details": {
                "visual": "list[str]",
                "auditory": "list[str]",
                "olfactory": "list[str]",
                "tactile": "list[str]",
                "gustatory": "list[str]",
                "atmosphere": "str",
                "suggested_paragraph": "str",
            }
        }
        
        return await self.client.structured_output(messages, schema)