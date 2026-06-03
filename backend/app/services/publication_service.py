# backend/app/services/publication_service.py

from typing import Dict, List, Optional
from app.agents.publication_master import PublicationMaster
from app.agents.base_agent import AgentContext
from app.memory.story_state_bus import StoryStateBus

class PublicationService:
    """出版服务"""
    
    def __init__(
        self,
        publication_master: PublicationMaster,
        state_bus: StoryStateBus,
    ):
        self.publication_master = publication_master
        self.state_bus = state_bus
    
    async def generate_retrospective_report(
        self,
        project_id: str,
        report_type: str = "full",
    ) -> Dict:
        """生成复盘报告"""
        context = AgentContext(project_id=project_id)
        return await self.publication_master.generate_retrospective_report(
            project_id=project_id,
            report_type=report_type,
            context=context,
        )
    
    async def format_for_export(
        self,
        project_id: str,
        export_format: str = "epub",
        include_metadata: bool = True,
    ) -> Dict:
        """格式化导出内容"""
        context = AgentContext(project_id=project_id)
        return await self.publication_master.format_for_export(
            project_id=project_id,
            export_format=export_format,
            include_metadata=include_metadata,
            context=context,
        )
    
    async def generate_blurb(
        self,
        project_id: str,
        blurb_type: str = "back_cover",
    ) -> Dict:
        """生成书籍简介"""
        context = AgentContext(project_id=project_id)
        return await self.publication_master.generate_blurb(
            project_id=project_id,
            blurb_type=blurb_type,
            context=context,
        )
    
    async def generate_chapter_summaries(
        self,
        project_id: str,
        summary_length: str = "standard",
    ) -> Dict:
        """生成逐章摘要"""
        context = AgentContext(project_id=project_id)
        return await self.publication_master.generate_chapter_summaries(
            project_id=project_id,
            summary_length=summary_length,
            context=context,
        )
    
    async def character_appearance_timeline(
        self,
        project_id: str,
    ) -> Dict:
        """人物登场分析"""
        context = AgentContext(project_id=project_id)
        return await self.publication_master.character_appearance_timeline(
            project_id=project_id,
            context=context,
        )
    
    async def generate_reading_guide(
        self,
        project_id: str,
    ) -> Dict:
        """生成读者指南"""
        context = AgentContext(project_id=project_id)
        return await self.publication_master.generate_reading_guide(
            project_id=project_id,
            context=context,
        )
    
    async def final_proofread(
        self,
        project_id: str,
        proofread_level: str = "standard",
    ) -> Dict:
        """终审校对"""
        context = AgentContext(project_id=project_id)
        return await self.publication_master.final_proofread(
            project_id=project_id,
            proofread_level=proofread_level,
            context=context,
        )
    
    async def generate_series_bible(
        self,
        project_id: str,
        future_plans: str = "",
    ) -> Dict:
        """生成系列圣经"""
        context = AgentContext(project_id=project_id)
        return await self.publication_master.generate_series_bible(
            project_id=project_id,
            future_plans=future_plans,
            context=context,
        )