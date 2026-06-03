# backend/app/agents/style_writers/style_manager.py

"""
风格作家管理器
负责管理所有风格作家的注册、查找、初始化和调用
"""

from __future__ import annotations

import json
from typing import Dict, List, Optional, Any, AsyncGenerator

from app.core.deepseek_client import DeepSeekClient
from app.memory.story_state_bus import StoryStateBus
from app.agents.style_writers.base_writer import BaseStyleWriter, StyleWriterContext
from app.agents.style_writers.profiles import (
    STYLE_WRITER_PROFILES,
    DEFAULT_STYLE_WRITER_IDS,
    list_style_writers,
    build_style_prompt,
)
from app.agents.style_writers.writers import WRITER_CLASSES


class StyleWriterManager:
    """
    风格作家管理器

    功能：
    - 注册和初始化所有风格作家
    - 按ID查找作家
    - 按题材推荐作家
    - 管理作家的生命周期
    - 提供统一的调用接口
    """

    def __init__(
        self,
        deepseek_client: DeepSeekClient,
        state_bus: StoryStateBus,
    ):
        self.client = deepseek_client
        self.state_bus = state_bus
        self._writers: Dict[str, BaseStyleWriter] = {}
        self._initialized = False

    async def initialize(self):
        """初始化所有风格作家"""
        if self._initialized:
            return

        for writer_id, writer_class in WRITER_CLASSES.items():
            writer = writer_class(
                deepseek_client=self.client,
                state_bus=self.state_bus,
            )
            self._writers[writer_id] = writer

        self._initialized = True

    def get_writer(self, writer_id: str) -> Optional[BaseStyleWriter]:
        """按ID获取风格作家实例"""
        return self._writers.get(writer_id)

    def get_all_writers(self) -> List[BaseStyleWriter]:
        """获取所有风格作家列表"""
        return list(self._writers.values())

    def get_writer_ids(self) -> List[str]:
        """获取所有作家ID列表"""
        return list(self._writers.keys())

    def get_writer_names(self) -> List[Dict[str, str]]:
        """获取所有作家名称映射"""
        return [
            {"id": wid, "name": w.name, "emoji": w.emoji}
            for wid, w in self._writers.items()
        ]

    def recommend_writers(
        self,
        genre: str,
        mood: Optional[str] = None,
        max_results: int = 3,
    ) -> List[Dict[str, Any]]:
        """
        根据题材和情绪推荐风格作家

        Args:
            genre: 题材（如"悬疑""言情""仙侠"）
            mood: 情绪/氛围（如"轻松""沉重""温暖"）
            max_results: 最大推荐数量

        Returns:
            推荐的作家信息列表
        """
        if not self._initialized:
            return []

        scored_writers = []
        genre_lower = genre.lower() if genre else ""

        for writer_id, writer in self._writers.items():
            score = 0

            # 题材匹配度评分
            expertise_lower = [e.lower() for e in writer.expertise]
            if genre_lower in expertise_lower:
                score += 10
            # 部分匹配
            for exp in expertise_lower:
                if genre_lower in exp or exp in genre_lower:
                    score += 5

            # 情绪匹配（基于风格描述的关键词）
            if mood:
                mood_lower = mood.lower()
                style_desc = (writer.description + writer.style).lower()
                mood_keywords = {
                    "轻松": ["幽默", "轻松", "俏皮", "喜剧"],
                    "沉重": ["沉重", "压抑", "黑暗", "哥特", "史诗"],
                    "温暖": ["抒情", "细腻", "柔美", "诗意"],
                    "紧张": ["悬疑", "快节奏", "压迫", "悬念"],
                    "平静": ["白描", "平缓", "留白", "日常"],
                    "浪漫": ["言情", "诗意", "抒情", "柔美"],
                }
                for keyword in mood_keywords.get(mood_lower, []):
                    if keyword in style_desc:
                        score += 3

            if score > 0:
                scored_writers.append({
                    "writer_id": writer_id,
                    "name": writer.name,
                    "emoji": writer.emoji,
                    "style": writer.style,
                    "description": writer.description,
                    "expertise": writer.expertise,
                    "score": score,
                })

        # 按评分排序
        scored_writers.sort(key=lambda x: x["score"], reverse=True)
        return scored_writers[:max_results]

    async def rewrite_with_writer(
        self,
        writer_id: str,
        content: str,
        instruction: str = "",
        selected_text: Optional[str] = None,
        conversation_history: Optional[List[Dict]] = None,
        temperature: float = 0.7,
    ) -> Dict[str, Any]:
        """
        使用指定风格作家改写内容

        Args:
            writer_id: 作家ID
            content: 要改写的内容
            instruction: 改写指令
            selected_text: 选中的文本
            conversation_history: 对话历史
            temperature: 温度参数

        Returns:
            改写结果
        """
        writer = self.get_writer(writer_id)
        if not writer:
            return {
                "error": f"风格作家 '{writer_id}' 不存在",
                "available_writers": self.get_writer_ids(),
            }

        return await writer.rewrite(
            content=content,
            instruction=instruction,
            selected_text=selected_text,
            conversation_history=conversation_history,
            temperature=temperature,
        )

    async def rewrite_with_writer_stream(
        self,
        writer_id: str,
        content: str,
        instruction: str = "",
        selected_text: Optional[str] = None,
        conversation_history: Optional[List[Dict]] = None,
    ) -> AsyncGenerator[str, None]:
        """
        使用指定风格作家流式改写内容

        Args:
            writer_id: 作家ID
            content: 要改写的内容
            instruction: 改写指令
            selected_text: 选中的文本
            conversation_history: 对话历史

        Yields:
            改写结果的文本块
        """
        writer = self.get_writer(writer_id)
        if not writer:
            yield f"错误：风格作家 '{writer_id}' 不存在"
            return

        async for chunk in writer.rewrite_stream(
            content=content,
            instruction=instruction,
            selected_text=selected_text,
            conversation_history=conversation_history,
        ):
            yield chunk

    async def analyze_style_match(
        self,
        writer_id: str,
        content: str,
    ) -> Dict[str, Any]:
        """
        分析内容与指定作家风格的匹配度

        Args:
            writer_id: 作家ID
            content: 要分析的内容

        Returns:
            风格匹配分析结果
        """
        writer = self.get_writer(writer_id)
        if not writer:
            return {
                "error": f"风格作家 '{writer_id}' 不存在",
                "available_writers": self.get_writer_ids(),
            }

        return await writer.analyze_style_match(content)

    async def find_best_matching_writer(
        self,
        content: str,
        top_n: int = 3,
    ) -> List[Dict[str, Any]]:
        """
        查找与内容风格最匹配的作家

        Args:
            content: 要分析的内容
            top_n: 返回前N个最匹配的作家

        Returns:
            按匹配度排序的作家列表
        """
        if not self._initialized:
            await self.initialize()

        results = []
        for writer_id, writer in self._writers.items():
            try:
                analysis = await writer.analyze_style_match(content)
                if "error" not in analysis:
                    results.append({
                        "writer_id": writer_id,
                        "name": writer.name,
                        "emoji": writer.emoji,
                        "style": writer.style,
                        "overall_match_score": analysis.get("overall_match_score", 0),
                        "match_level": analysis.get("match_level", "low"),
                        "scores": analysis.get("scores", {}),
                        "strengths": analysis.get("strengths", []),
                        "weaknesses": analysis.get("weaknesses", []),
                        "suggestions": analysis.get("suggestions", []),
                    })
            except Exception:
                continue

        results.sort(key=lambda x: x.get("overall_match_score", 0), reverse=True)
        return results[:top_n]

    def get_writer_profiles(self) -> List[Dict[str, Any]]:
        """获取所有作家的profile信息（用于前端展示）"""
        return list_style_writers()

    def get_writer_detail(self, writer_id: str) -> Optional[Dict[str, Any]]:
        """获取单个作家的详细信息"""
        writer = self.get_writer(writer_id)
        if writer:
            return writer.to_dict()
        return None

    def build_style_prompt(self, writer_id: str) -> str:
        """构建风格提示词（兼容旧接口）"""
        return build_style_prompt(writer_id)

    def to_dict(self) -> Dict[str, Any]:
        """序列化管理器状态"""
        return {
            "initialized": self._initialized,
            "writer_count": len(self._writers),
            "writers": [
                {
                    "id": wid,
                    "name": w.name,
                    "emoji": w.emoji,
                    "style": w.style,
                }
                for wid, w in self._writers.items()
            ],
        }
