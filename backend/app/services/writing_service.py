# backend/app/services/writing_service.py

import json
from typing import Dict, List, Optional, AsyncGenerator
from app.agents.chief_editor import ChiefEditor
from app.agents.base_agent import AgentContext
from app.memory.story_state_bus import StoryStateBus

class WritingService:
    """写作服务 - 处理编辑器相关AI功能"""
    
    def __init__(self, chief_editor: ChiefEditor, state_bus: StoryStateBus):
        self.chief_editor = chief_editor
        self.state_bus = state_bus
    
    async def get_suggestion(
        self,
        user_message: str,
        context: AgentContext,
    ) -> Dict:
        """获取AI建议（非流式）"""
        return await self.chief_editor.process_message(user_message, context)
    
    async def get_suggestion_stream(
        self,
        user_message: str,
        context: AgentContext,
    ) -> AsyncGenerator[str, None]:
        """获取AI建议（流式）"""
        async for chunk in self.chief_editor.process_message_stream(user_message, context):
            yield chunk
    
    async def generate_character_suggestions(
        self,
        tags: List[str],
        story_context: str,
        project_id: str,
    ) -> Dict:
        """生成人物方案建议"""
        context = AgentContext(project_id=project_id)
        guardian = self.chief_editor.guardians["character"]
        result = await guardian.generate_multiple_versions(
            requirements=f"标签：{tags}",
            story_context=story_context,
            context=context,
        )
        return result
    
    async def analyze_chapter_elements(
        self,
        chapter_id: str,
        chapter_content: str,
        project_id: str,
    ) -> Dict:
        """分析章节要素（用于要素透视和雷达图）"""
        context = AgentContext(
            project_id=project_id,
            current_chapter_id=chapter_id,
        )
        
        # 并行调用多个守护者分析
        results = {}
        
        # 冲突密度分析
        plot_guardian = self.chief_editor.guardians["plot"]
        results["conflict"] = await plot_guardian.analyze_conflict_density(
            chapter_id=chapter_id,
            chapter_content=chapter_content,
            context=context,
        )
        
        # 节奏分析
        rhythm_guardian = self.chief_editor.guardians["rhythm"]
        results["rhythm"] = await rhythm_guardian.analyze_rhythm(
            chapter_content=chapter_content,
            context=context,
        )
        
        # 情感分析
        emotion_guardian = self.chief_editor.guardians["emotion"]
        results["emotion"] = await emotion_guardian.analyze_emotion_curve(
            chapter_content=chapter_content,
            context=context,
        )
        
        # 综合健康度评分
        element_health = {
            "character": 85,  # 简化，实际从分析结果计算
            "plot": results.get("conflict", {}).get("overall_score", 75),
            "world": 90,
            "theme": 70,
            "emotion": results.get("emotion", {}).get("emotional_richness", 75),
            "rhythm": results.get("rhythm", {}).get("rhythm_score", 80),
            "dialogue": 80,
            "language": 88,
        }
        
        return {
            "chapter_id": chapter_id,
            "element_health": element_health,
            "analyses": results,
        }
    
    async def run_project_consistency_check(
        self,
        project_id: str,
    ) -> Dict:
        """运行项目一致性校验"""
        context = AgentContext(project_id=project_id)
        return await self.chief_editor.run_consistency_check(
            project_id=project_id,
            check_type="full",
            context=context,
        )
    
    async def get_proactive_suggestions(
        self,
        project_id: str,
    ) -> Dict:
        """获取主动推送建议"""
        context = AgentContext(project_id=project_id)
        return await self.chief_editor.proactive_analysis(
            project_id=project_id,
            context=context,
        )