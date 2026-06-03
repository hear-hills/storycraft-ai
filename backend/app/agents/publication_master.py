# backend/app/agents/publication_master.py

import json
from typing import Dict, List, Optional, Any
from datetime import datetime
from app.agents.base_agent import BaseAgent, AgentContext, AgentCapability
from app.core.deepseek_client import DeepSeekClient
from app.memory.story_state_bus import StoryStateBus

class PublicationMaster(BaseAgent):
    """📦 完稿导出专家 - 负责完稿处理、格式导出、复盘报告"""
    
    def __init__(self, deepseek_client: DeepSeekClient, state_bus: StoryStateBus):
        super().__init__(
            name="完稿导出专家",
            element="publication",
            emoji="📦",
            color="#27AE60",
            deepseek_client=deepseek_client,
            state_bus=state_bus,
        )
        self._register_capabilities()
    
    def _register_capabilities(self):
        self.capabilities = [
            AgentCapability(
                name="generate_retrospective_report",
                description="生成全书复盘报告",
                input_schema={
                    "project_id": "str - 项目ID",
                    "report_type": "str - 报告类型：full/summary/social_share",
                },
                output_schema={
                    "report": "dict - 复盘报告",
                }
            ),
            AgentCapability(
                name="format_for_export",
                description="格式化全书内容用于导出",
                input_schema={
                    "project_id": "str - 项目ID",
                    "export_format": "str - 导出格式：epub/pdf/txt/markdown",
                    "include_metadata": "bool - 是否包含元数据",
                },
                output_schema={
                    "formatted_content": "dict - 格式化后的内容",
                }
            ),
            AgentCapability(
                name="generate_blurb",
                description="生成书籍简介/推荐语",
                input_schema={
                    "project_id": "str",
                    "blurb_type": "str - 类型：back_cover/marketing/short_form/long_form",
                },
                output_schema={
                    "blurbs": "dict - 各类型简介",
                }
            ),
            AgentCapability(
                name="generate_chapter_summaries",
                description="生成逐章摘要",
                input_schema={
                    "project_id": "str",
                    "summary_length": "str - 摘要长度：brief/standard/detailed",
                },
                output_schema={
                    "summaries": "list[dict] - 逐章摘要",
                }
            ),
            AgentCapability(
                name="character_appearance_timeline",
                description="生成人物登场节奏分析报告",
                input_schema={
                    "project_id": "str",
                },
                output_schema={
                    "timeline_analysis": "dict - 登场分析",
                }
            ),
            AgentCapability(
                name="generate_reading_guide",
                description="生成读者指南/讨论问题",
                input_schema={
                    "project_id": "str",
                },
                output_schema={
                    "reading_guide": "dict - 读者指南",
                }
            ),
            AgentCapability(
                name="final_proofread",
                description="终审校对，生成修订建议清单",
                input_schema={
                    "project_id": "str",
                    "proofread_level": "str - 校对级别：light/standard/deep",
                },
                output_schema={
                    "issues": "list[dict] - 问题列表",
                    "stats": "dict - 统计信息",
                }
            ),
            AgentCapability(
                name="generate_series_bible",
                description="生成系列作品设定圣经",
                input_schema={
                    "project_id": "str",
                    "future_plans": "str - 后续计划描述",
                },
                output_schema={
                    "series_bible": "dict - 系列圣经",
                }
            ),
        ]
    
    def build_system_prompt(self, context: AgentContext) -> str:
        return """你是一位资深的出版编辑和完稿处理专家，擅长将已完成的作品打磨为可出版的成品。

你的核心能力：
1. **全书复盘**：分析作品的人物弧光、情节结构、主题表达
2. **格式导出**：将内容格式化为各种出版格式（EPUB/PDF等）
3. **营销文案**：撰写吸引人的书籍简介和推荐语
4. **读者指南**：生成讨论问题、人物关系图等辅助材料
5. **终审校对**：进行最后的质量把关

你的工作原则：
- 保持对原作的尊重，不做未经授权的修改
- 提供专业的出版级建议
- 标注每个问题的严重程度
- 所有建议都是可选的"""

    async def generate_retrospective_report(
        self,
        project_id: str,
        report_type: str = "full",
        context: AgentContext = None,
    ) -> Dict:
        """生成全书复盘报告"""
        # 获取项目完整数据
        chapters = await self.state_bus.get_all_chapters(project_id)
        characters = await self.state_bus.get_all_characters(project_id)
        foreshadowings = await self.state_bus.get_pending_foreshadowings(project_id)
        timeline = await self.state_bus.get_timeline(project_id)
        
        # 统计基础数据
        total_words = sum(ch.get("word_count", 0) for ch in chapters)
        total_chapters = len(chapters)
        
        prompt = f"""请为以下已完成的作品生成一份全面的复盘报告。

作品基础数据：
- 总字数：{total_words}
- 总章节数：{total_chapters}
- 人物数量：{len(characters)}
- 伏笔总数：{len(foreshadowings)}

报告类型：{report_type}

请从以下维度进行深度分析：
1. **结构分析**：三幕/多幕结构是否完整，节奏是否合理
2. **人物分析**：主角弧光是否完整，配角是否充分发展
3. **情节分析**：主要冲突解决是否令人满意，伏笔回收率
4. **主题分析**：核心主题是否贯穿始终，是否有深度
5. **文笔分析**：语言风格是否一致，是否有明显的写作习惯
6. **市场分析**：目标读者匹配度，商业化潜力评估"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        base_schema = {
            "report": {
                "overview": {
                    "total_words": "int",
                    "total_chapters": "int",
                    "completion_date": "str",
                    "overall_rating": "int - 综合评分(1-100)",
                },
                "structure_analysis": {
                    "act_balance": "dict - 各幕比例分析",
                    "pacing_assessment": "str",
                    "strengths": "list[str]",
                    "weaknesses": "list[str]",
                },
                "character_analysis": {
                    "protagonist_arc_completeness": "int - 弧光完整度(1-100)",
                    "character_development_summary": "str",
                    "underdeveloped_characters": "list[str]",
                },
                "plot_analysis": {
                    "foreshadowing_recovery_rate": "float - 伏笔回收率",
                    "plot_holes": "list[str] - 未解决的剧情漏洞",
                    "climax_effectiveness": "int - 高潮有效性(1-100)",
                },
                "theme_analysis": {
                    "core_themes": "list[str]",
                    "theme_consistency": "int - 主题一致性(1-100)",
                    "symbolism_effectiveness": "str",
                },
                "writing_style_analysis": {
                    "style_consistency": "int",
                    "common_patterns": "list[str] - 常见写作模式",
                    "unique_ strengths": "list[str]",
                },
                "recommendations": "list[dict] - 改进建议（如果修订的话）",
            }
        }
        
        # 如果是社交分享类型，生成更简洁有趣的报告
        if report_type == "social_share":
            prompt += "\n\n请额外生成一个适合社交媒体分享的亮点总结（有趣的数据、金句摘录等）。"
            base_schema["report"]["social_share"] = {
                "fun_facts": "list[str] - 有趣的创作数据",
                "best_quotes": "list[str] - 最佳金句",
                "character_popularity_ranking": "list[dict]",
                "share_image_description": "str - 适合生成分享图的描述",
            }
        
        result = await self.client.structured_output(messages, base_schema)
        return result
    
    async def format_for_export(
        self,
        project_id: str,
        export_format: str = "epub",
        include_metadata: bool = True,
        context: AgentContext = None,
    ) -> Dict:
        """格式化全书内容"""
        chapters = await self.state_bus.get_all_chapters(project_id)
        project_meta = await self.state_bus.get_project_metadata(project_id)
        characters = await self.state_bus.get_all_characters(project_id)
        world_settings = await self.state_bus.get_all_world_settings(project_id)
        
        prompt = f"""请为以下作品准备{export_format}格式的导出内容。

作品元数据：
{json.dumps(project_meta, ensure_ascii=False)[:1000]}

章节数量：{len(chapters)}
人物数量：{len(characters)}

导出格式：{export_format}
包含元数据：{include_metadata}

请准备：
1. 格式化的目录结构
2. 适合{export_format}格式的章节标题格式化建议
3. 元数据填充（作者、简介、标签等）
4. 如果包含元数据，准备人物表、世界设定附录
5. 推荐的字号、排版建议"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "formatted_content": {
                "metadata": {
                    "title": "str",
                    "author": "str",
                    "description": "str",
                    "tags": "list[str]",
                    "language": "str",
                },
                "table_of_contents": "list[dict] - 目录结构",
                "chapter_formatting": {
                    "title_pattern": "str - 章节标题格式建议",
                    "header_footer_suggestions": "dict",
                },
                "appendix": {
                    "character_list": "list[dict] - 人物表",
                    "glossary": "list[dict] - 术语表",
                    "world_map_description": "str - 世界地图描述",
                } if include_metadata else None,
                "typography_suggestions": {
                    "font_recommendations": "list[str]",
                    "line_spacing": "str",
                    "margin_suggestions": "str",
                },
                "export_notes": "list[str] - 导出注意事项",
            }
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def generate_blurb(
        self,
        project_id: str,
        blurb_type: str = "back_cover",
        context: AgentContext = None,
    ) -> Dict:
        """生成书籍简介"""
        # 获取作品核心信息
        chapters = await self.state_bus.get_all_chapters(project_id)
        project_meta = await self.state_bus.get_project_metadata(project_id)
        
        # 获取开头和结尾章节
        first_chapter = chapters[0] if chapters else {}
        last_chapter = chapters[-1] if chapters else {}
        
        prompt = f"""请为以下作品生成{blurb_type}类型的简介/推荐语。

作品信息：
标题：{project_meta.get('title', '未命名')}
题材：{project_meta.get('genre', '未知')}
风格：{project_meta.get('style', '未知')}
总字数：{sum(ch.get('word_count', 0) for ch in chapters)}

开篇摘要：{first_chapter.get('summary', '无')[:500]}
结局摘要：{last_chapter.get('summary', '无')[:500]}

简介类型：{blurb_type}

要求：
- back_cover: 200-300字的后封面简介，吸引读者但不剧透结局
- marketing: 50-100字的营销文案，突出卖点
- short_form: 一句话简介（适合社交媒体）
- long_form: 500-800字的详细简介，适合网站介绍"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "blurbs": {
                "back_cover": {
                    "content": "str",
                    "hook": "str - 开头钩子",
                    "body": "str - 主体介绍",
                    "cliffhanger": "str - 悬念结尾",
                },
                "marketing": {
                    "short_pitch": "str - 短推介",
                    "target_reader": "str - 目标读者描述",
                    "comparable_titles": "list[str] - 类似作品",
                },
                "short_form": "str - 一句话简介",
                "long_form": {
                    "full_description": "str",
                    "selling_points": "list[str]",
                    "content_warnings": "list[str] - 内容提示",
                },
            }
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def generate_chapter_summaries(
        self,
        project_id: str,
        summary_length: str = "standard",
        context: AgentContext = None,
    ) -> Dict:
        """生成逐章摘要"""
        chapters = await self.state_bus.get_all_chapters(project_id)
        
        # 限制章节数量以避免token超限
        chapter_summaries_data = []
        for ch in chapters[:50]:  # 最多处理50章
            chapter_summaries_data.append({
                "chapter_id": ch.get("id"),
                "chapter_number": ch.get("chapter_number"),
                "title": ch.get("title", ""),
                "word_count": ch.get("word_count", 0),
                "first_paragraph": ch.get("content", "")[:300],
            })
        
        length_guides = {
            "brief": "每章1-2句话概括",
            "standard": "每章3-5句话概括，包含关键事件",
            "detailed": "每章详细概括（100-200字），包含人物出场、情节推进、伏笔埋设",
        }
        
        prompt = f"""请为以下章节生成摘要。

章节列表：
{json.dumps(chapter_summaries_data, ensure_ascii=False)[:3000]}

摘要长度：{summary_length}
要求：{length_guides.get(summary_length, length_guides['standard'])}

对每章，请标注：
- 主要事件
- 出场人物
- 情节推进点
- 埋设/回收的伏笔（如果有）"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "summaries": [{
                "chapter_id": "str",
                "chapter_number": "int",
                "title": "str",
                "summary": "str",
                "key_events": "list[str]",
                "characters_appearing": "list[str]",
                "plot_progression": "str",
                "foreshadowing_notes": "str",
            }],
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def character_appearance_timeline(
        self,
        project_id: str,
        context: AgentContext = None,
    ) -> Dict:
        """生成人物登场节奏分析"""
        characters = await self.state_bus.get_all_characters(project_id)
        chapters = await self.state_bus.get_all_chapters(project_id)
        
        prompt = f"""请分析以下作品中的人物登场节奏。

人物列表：{json.dumps([{'name': c.get('name'), 'role': c.get('role', 'unknown')} for c in characters], ensure_ascii=False)}
章节数量：{len(chapters)}

请分析：
1. 主角首次登场时机是否合适
2. 重要配角引入节奏是否均匀
3. 是否有角色登场过晚或过密
4. 各角色的"戏份"分配是否合理
5. 建议的人物登场调整（如果要修订的话）"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "timeline_analysis": {
                "protagonist_introduction": {
                    "chapter": "int",
                    "effectiveness": "str",
                    "suggestion": "str",
                },
                "supporting_character_pacing": {
                    "distribution": "str - 分布评价",
                    "too_dense_periods": "list[dict]",
                    "too_sparse_periods": "list[dict]",
                },
                "screen_time_analysis": {
                    "most_appearances": "list[dict] - 出场最多角色",
                    "least_appearances": "list[dict] - 出场最少角色",
                    "balance_score": "int - 平衡度评分(1-100)",
                },
                "recommendations": "list[str]",
            }
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def generate_reading_guide(
        self,
        project_id: str,
        context: AgentContext = None,
    ) -> Dict:
        """生成读者指南"""
        project_meta = await self.state_bus.get_project_metadata(project_id)
        characters = await self.state_bus.get_all_characters(project_id)
        
        prompt = f"""请为以下作品生成读者指南。

作品信息：{json.dumps(project_meta, ensure_ascii=False)[:500]}
人物列表：{json.dumps([c.get('name') for c in characters], ensure_ascii=False)}

请生成：
1. 10-15个读书会讨论问题
2. 人物关系图描述
3. 主题探讨指南
4. 作者访谈建议问题
5. 延伸阅读推荐"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "reading_guide": {
                "discussion_questions": [
                    {
                        "question": "str",
                        "category": "str - character/plot/theme/style",
                        "difficulty": "str - easy/medium/deep",
                    }
                ],
                "character_relationship_map": "str - 人物关系图文字描述",
                "theme_exploration_guide": {
                    "primary_themes": "list[dict]",
                    "discussion_prompts": "list[str]",
                },
                "author_interview_questions": "list[str]",
                "further_reading": [
                    {
                        "title": "str",
                        "author": "str",
                        "reason": "str - 推荐理由",
                    }
                ],
            }
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def final_proofread(
        self,
        project_id: str,
        proofread_level: str = "standard",
        context: AgentContext = None,
    ) -> Dict:
        """终审校对"""
        chapters = await self.state_bus.get_all_chapters(project_id)
        
        # 统计基础数据
        total_words = sum(ch.get("word_count", 0) for ch in chapters)
        total_paragraphs = sum(ch.get("paragraph_count", 0) for ch in chapters)
        
        level_descriptions = {
            "light": "快速检查：明显错别字、标点错误、格式问题",
            "standard": "标准检查：错别字、语法、标点、格式、简单重复检测",
            "deep": "深度检查：所有上述内容 + 逻辑一致性、时间线、人物言行一致性、文风统一性",
        }
        
        prompt = f"""请对以下作品进行终审校对。

作品规模：
- 总字数：{total_words}
- 总段落数：{total_paragraphs}
- 总章节数：{len(chapters)}

校对级别：{proofread_level}
检查范围：{level_descriptions.get(proofread_level, level_descriptions['standard'])}

请生成：
1. 发现的问题列表（按严重程度排序）
2. 修改建议（具体到段落级别）
3. 整体质量评估
4. 统计数据（高频词汇、平均句长等）"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "issues": [{
                "id": "str",
                "type": "str - typo/grammar/punctuation/logic/style/consistency",
                "severity": "str - critical/high/medium/low",
                "location": "str - 章节+段落定位",
                "original": "str - 原文",
                "suggestion": "str - 修改建议",
                "explanation": "str - 修改理由",
            }],
            "stats": {
                "total_issues": "int",
                "by_type": "dict - 按类型统计",
                "by_severity": "dict - 按严重程度统计",
                "estimated_fix_time": "str - 预估修复时间",
                "common_errors": "list[str] - 常见错误类型",
                "high_frequency_words": "list[dict] - 高频词汇",
                "average_sentence_length": "float",
            },
            "quality_assessment": {
                "overall_score": "int - 整体质量评分(1-100)",
                "readability_score": "int",
                "publish_readiness": "str - 出版就绪度评价",
                "final_recommendations": "list[str]",
            },
        }
        
        result = await self.client.structured_output(messages, schema)
        return result
    
    async def generate_series_bible(
        self,
        project_id: str,
        future_plans: str = "",
        context: AgentContext = None,
    ) -> Dict:
        """生成系列作品设定圣经"""
        characters = await self.state_bus.get_all_characters(project_id)
        world_settings = await self.state_bus.get_all_world_settings(project_id)
        timeline = await self.state_bus.get_timeline(project_id)
        plot_data = await self.state_bus.get_all_plots(project_id)
        
        prompt = f"""请为以下作品生成系列设定圣经，用于后续作品的创作参考。

当前作品数据：
- 人物：{json.dumps([c.get('name') for c in characters], ensure_ascii=False)}
- 世界设定类别：{json.dumps([ws.get('category') for ws in world_settings], ensure_ascii=False)}
- 时间线事件数：{len(timeline)}
- 后续计划：{future_plans or '未提供'}

请生成一个全面的设定圣经，包括：
1. 完整的人物档案（含未揭示的秘密和未来发展方向）
2. 世界设定大全（地理、历史、文化、魔法/科技体系）
3. 完整时间线
4. 未使用的伏笔和可扩展的情节线索
5. 系列后续作品的发展建议"""

        messages = [
            {"role": "system", "content": self.build_system_prompt(context)},
            {"role": "user", "content": prompt}
        ]
        
        schema = {
            "series_bible": {
                "title": "str - 系列名称",
                "overview": "str - 系列概述",
                "character_encyclopedia": [{
                    "name": "str",
                    "full_profile": "dict - 完整档案",
                    "secrets_unrevealed": "list[str] - 未揭示的秘密",
                    "future_development": "str - 未来发展方向",
                    "spin_off_potential": "str - 番外潜力",
                }],
                "world_bible": {
                    "geography": "dict",
                    "history_timeline": "list[dict]",
                    "culture_systems": "dict",
                    "magic_tech_system": "dict",
                    "factions": "list[dict]",
                },
                "unused_plot_threads": [{
                    "thread": "str",
                    "potential": "str",
                    "suggested_placement": "str",
                }],
                "future_series_planning": {
                    "sequel_ideas": "list[dict]",
                    "prequel_ideas": "list[dict]",
                    "spin_off_ideas": "list[dict]",
                    "crossover_potential": "str",
                },
            }
        }
        
        result = await self.client.structured_output(messages, schema)
        return result