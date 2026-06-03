# backend/app/agents/style_writers/base_writer.py

"""
风格作家基类
定义所有风格作家的通用接口和行为
"""

from __future__ import annotations

import json
from abc import ABC, abstractmethod
from typing import Dict, List, Optional, Any, AsyncGenerator

from app.core.deepseek_client import DeepSeekClient
from app.memory.story_state_bus import StoryStateBus


class StyleWriterContext:
    """风格作家执行上下文"""

    def __init__(
        self,
        project_id: str,
        content: str,
        instruction: str = "",
        selected_text: Optional[str] = None,
        conversation_history: Optional[List[Dict]] = None,
        style_params: Optional[Dict[str, Any]] = None,
    ):
        self.project_id = project_id
        self.content = content
        self.instruction = instruction
        self.selected_text = selected_text
        self.conversation_history = conversation_history or []
        self.style_params = style_params or {}

    def to_dict(self) -> Dict:
        return {
            "project_id": self.project_id,
            "content_preview": self.content[:200] if self.content else "",
            "instruction": self.instruction,
            "selected_text": self.selected_text,
            "has_history": len(self.conversation_history) > 0,
            "style_params": self.style_params,
        }


class BaseStyleWriter(ABC):
    """
    风格作家基类

    所有风格作家必须继承此类并实现以下方法：
    - build_system_prompt(): 构建系统提示词
    - get_style_params(): 获取风格参数
    """

    def __init__(
        self,
        writer_id: str,
        name: str,
        emoji: str,
        style: str,
        positioning: str,
        description: str,
        expertise: List[str],
        signature_traits: List[str],
        style_params: Dict[str, Any],
        preferred_words: List[str],
        forbidden_words: List[str],
        techniques: List[str],
        deepseek_client: DeepSeekClient,
        state_bus: StoryStateBus,
    ):
        self.writer_id = writer_id
        self.name = name
        self.emoji = emoji
        self.style = style
        self.positioning = positioning
        self.description = description
        self.expertise = expertise
        self.signature_traits = signature_traits
        self._style_params = style_params
        self.preferred_words = preferred_words
        self.forbidden_words = forbidden_words
        self.techniques = techniques
        self.client = deepseek_client
        self.state_bus = state_bus

    # ==================== 抽象方法 ====================

    @abstractmethod
    def build_system_prompt(self, context: StyleWriterContext) -> str:
        """
        构建系统提示词

        子类可以重写此方法以添加额外的风格指令。
        默认实现使用 profiles.py 中的 build_style_prompt 函数。
        """
        pass

    @abstractmethod
    def get_style_params(self) -> Dict[str, Any]:
        """获取风格参数"""
        pass

    # ==================== 核心方法 ====================

    async def rewrite(
        self,
        content: str,
        instruction: str = "",
        selected_text: Optional[str] = None,
        conversation_history: Optional[List[Dict]] = None,
        temperature: float = 0.7,
    ) -> Dict[str, Any]:
        """
        使用本作家的风格改写内容

        Args:
            content: 要改写的内容
            instruction: 改写指令
            selected_text: 选中的文本（部分改写时使用）
            conversation_history: 对话历史
            temperature: 温度参数

        Returns:
            改写结果
        """
        context = StyleWriterContext(
            project_id="",
            content=content,
            instruction=instruction,
            selected_text=selected_text,
            conversation_history=conversation_history,
        )

        system_prompt = self.build_system_prompt(context)

        # 构建用户消息
        user_message_parts = []
        if selected_text:
            user_message_parts.append(
                f"请对以下选中文本进行改写，保持{self.name}的风格：\n\n"
                f"【选中文本】\n{selected_text}\n"
            )
            if content.replace(selected_text, "").strip():
                user_message_parts.append(
                    f"\n【上下文】\n{content}"
                )
        else:
            user_message_parts.append(
                f"请以{self.name}的风格改写以下内容：\n\n{content}"
            )

        if instruction:
            user_message_parts.append(f"\n\n额外要求：{instruction}")

        history_messages = conversation_history[-5:] if conversation_history else []
        messages = [
            {"role": "system", "content": system_prompt},
            *history_messages,
            {"role": "user", "content": "\n".join(user_message_parts)},
        ]

        response = await self.client.chat(
            messages=messages,
            temperature=temperature,
            max_tokens=4096,
        )

        return {
            "writer_id": self.writer_id,
            "writer_name": self.name,
            "writer_emoji": self.emoji,
            "content": response.choices[0].message.content,
            "metadata": {
                "tokens": response.usage.total_tokens if response.usage else 0,
                "temperature": temperature,
            },
        }

    async def rewrite_stream(
        self,
        content: str,
        instruction: str = "",
        selected_text: Optional[str] = None,
        conversation_history: Optional[List[Dict]] = None,
    ) -> AsyncGenerator[str, None]:
        """
        流式改写

        Args:
            content: 要改写的内容
            instruction: 改写指令
            selected_text: 选中的文本
            conversation_history: 对话历史

        Yields:
            改写结果的文本块
        """
        context = StyleWriterContext(
            project_id="",
            content=content,
            instruction=instruction,
            selected_text=selected_text,
            conversation_history=conversation_history,
        )

        system_prompt = self.build_system_prompt(context)

        user_message_parts = []
        if selected_text:
            user_message_parts.append(
                f"请对以下选中文本进行改写，保持{self.name}的风格：\n\n"
                f"【选中文本】\n{selected_text}\n"
            )
            if content.replace(selected_text, "").strip():
                user_message_parts.append(
                    f"\n【上下文】\n{content}"
                )
        else:
            user_message_parts.append(
                f"请以{self.name}的风格改写以下内容：\n\n{content}"
            )

        if instruction:
            user_message_parts.append(f"\n\n额外要求：{instruction}")

        history_messages = conversation_history[-5:] if conversation_history else []
        messages = [
            {"role": "system", "content": system_prompt},
            *history_messages,
            {"role": "user", "content": "\n".join(user_message_parts)},
        ]

        async for chunk in self.client.chat_stream(messages=messages):
            yield chunk

    async def analyze_style_match(
        self, content: str
    ) -> Dict[str, Any]:
        """
        分析内容与本作家风格的匹配度

        Args:
            content: 要分析的内容

        Returns:
            风格匹配分析结果
        """
        prompt = f"""请分析以下内容与「{self.name}」写作风格的匹配程度。

{self.name}的风格特征：
- 风格定位：{self.positioning}
- 风格说明：{self.description}
- 标志特征：{', '.join(self.signature_traits)}
- 风格参数：{json.dumps(self._style_params, ensure_ascii=False)}

待分析内容：
{content[:2000]}

请从以下维度评分（1-10分）：
1. 句子长度匹配度
2. 形容词密度匹配度
3. 对话风格匹配度
4. 节奏感匹配度
5. 意象密度匹配度
6. 用词偏好匹配度

并给出总体匹配度和改进建议。"""

        messages = [
            {
                "role": "system",
                "content": "你是一位专业的文学风格分析专家。",
            },
            {"role": "user", "content": prompt},
        ]

        schema = {
            "scores": {
                "sentence_length": "int - 句子长度匹配度(1-10)",
                "adjective_density": "int - 形容词密度匹配度(1-10)",
                "dialogue_style": "int - 对话风格匹配度(1-10)",
                "rhythm": "int - 节奏感匹配度(1-10)",
                "imagery_density": "int - 意象密度匹配度(1-10)",
                "word_preference": "int - 用词偏好匹配度(1-10)",
            },
            "overall_match_score": "int - 总体匹配度(1-10)",
            "match_level": "str - high/medium/low",
            "strengths": "list[str] - 匹配得好的方面",
            "weaknesses": "list[str] - 需要改进的方面",
            "suggestions": "list[str] - 改进建议",
        }

        try:
            result = await self.client.structured_output(messages, schema)
            return {
                "writer_id": self.writer_id,
                "writer_name": self.name,
                **result,
            }
        except Exception as e:
            return {
                "writer_id": self.writer_id,
                "writer_name": self.name,
                "error": str(e),
            }

    # ==================== 辅助方法 ====================

    def to_dict(self) -> Dict[str, Any]:
        """序列化为字典"""
        return {
            "id": self.writer_id,
            "name": self.name,
            "emoji": self.emoji,
            "style": self.style,
            "positioning": self.positioning,
            "description": self.description,
            "expertise": self.expertise,
            "signature_traits": self.signature_traits,
            "style_params": self._style_params,
            "preferred_words": self.preferred_words,
            "forbidden_words": self.forbidden_words,
            "techniques": self.techniques,
        }

    def get_profile(self) -> Dict[str, Any]:
        """获取完整profile"""
        return {
            "id": self.writer_id,
            "name": self.name,
            "emoji": self.emoji,
            "style": self.style,
            "positioning": self.positioning,
            "description": self.description,
            "expertise": self.expertise,
            "signature_traits": self.signature_traits,
            "style_params": self._style_params,
            "preferred_words": self.preferred_words,
            "forbidden_words": self.forbidden_words,
            "techniques": self.techniques,
        }
