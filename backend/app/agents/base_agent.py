# backend/app/agents/base_agent.py

from abc import ABC, abstractmethod
from typing import Dict, List, Optional, Any, AsyncGenerator
import json
from pydantic import BaseModel
from app.core.deepseek_client import DeepSeekClient
from app.memory.story_state_bus import StoryStateBus

class AgentCapability(BaseModel):
    """Agent能力描述"""
    name: str
    description: str
    input_schema: Dict
    output_schema: Dict

class AgentContext(BaseModel):
    """Agent执行上下文"""
    project_id: str
    current_chapter_id: Optional[str] = None
    current_paragraph: Optional[str] = None
    selected_text: Optional[str] = None
    focus_characters: List[str] = []
    focus_element: Optional[str] = None
    conversation_history: List[Dict] = []

class BaseAgent(ABC):
    """要素守护者Agent基类"""
    
    def __init__(
        self,
        name: str,
        element: str,
        emoji: str,
        color: str,
        deepseek_client: DeepSeekClient,
        state_bus: StoryStateBus
    ):
        self.name = name
        self.element = element          # 负责的要素
        self.emoji = emoji              # UI显示图标
        self.color = color              # UI显示颜色
        self.client = deepseek_client
        self.state_bus = state_bus
        self.capabilities: List[AgentCapability] = []
        self.system_prompt: str = ""
        
    @abstractmethod
    def build_system_prompt(self, context: AgentContext) -> str:
        """构建系统提示词"""
        pass
    
    async def execute(
        self,
        user_message: str,
        context: AgentContext,
        stream: bool = False
    ) -> Dict[str, Any]:
        """执行Agent任务"""
        # 从状态总线获取相关上下文
        relevant_context = await self.state_bus.get_relevant_context(
            project_id=context.project_id,
            element=self.element,
            focus_characters=context.focus_characters,
            current_chapter=context.current_chapter_id,
        )
        
        # 构建完整消息
        system_prompt = self.build_system_prompt(context)
        system_prompt += f"\n\n当前相关上下文：\n{json.dumps(relevant_context, ensure_ascii=False, indent=2)}"
        
        messages = [
            {"role": "system", "content": system_prompt},
            *context.conversation_history[-10:],  # 最近10轮对话
            {"role": "user", "content": user_message}
        ]
        
        # 调用DeepSeek
        response = await self.client.chat(
            messages=messages,
            temperature=0.7,
        )
        
        return {
            "agent": self.name,
            "element": self.element,
            "emoji": self.emoji,
            "color": self.color,
            "content": response.choices[0].message.content,
            "metadata": {
                "tokens": response.usage.total_tokens if response.usage else 0,
            }
        }
    
    async def execute_stream(
        self,
        user_message: str,
        context: AgentContext,
    ) -> AsyncGenerator[str, None]:
        """流式执行Agent任务"""
        relevant_context = await self.state_bus.get_relevant_context(
            project_id=context.project_id,
            element=self.element,
            focus_characters=context.focus_characters,
            current_chapter=context.current_chapter_id,
        )
        
        system_prompt = self.build_system_prompt(context)
        system_prompt += f"\n\n当前相关上下文：\n{json.dumps(relevant_context, ensure_ascii=False, indent=2)}"
        
        messages = [
            {"role": "system", "content": system_prompt},
            *context.conversation_history[-10:],
            {"role": "user", "content": user_message}
        ]
        
        async for chunk in self.client.chat_stream(messages=messages):
            yield chunk
    
    def get_capabilities(self) -> List[AgentCapability]:
        """获取Agent能力列表"""
        return self.capabilities
    
    def to_dict(self) -> Dict:
        """序列化为字典（用于API返回）"""
        return {
            "name": self.name,
            "element": self.element,
            "emoji": self.emoji,
            "color": self.color,
            "capabilities": [c.dict() for c in self.capabilities]
        }