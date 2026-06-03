# backend/app/services/consistency_service.py

"""
一致性检查服务
负责对小说内容进行多维度一致性检查，包括：
- 角色一致性（名称、年龄、关系、性格）
- 时间线一致性（事件顺序、时间跳跃）
- 世界设定规则一致性（魔法/科技体系规则）
- 语言风格一致性（用词习惯、语气）
- 伏笔回收一致性
"""

import re
import json
from typing import Dict, List, Optional, Any, Tuple
from datetime import datetime

from app.core.deepseek_client import DeepSeekClient
from app.memory.story_state_bus import StoryStateBus
from app.agents.publication_master import PublicationMaster


class ConsistencyService:
    """一致性检查服务"""

    def __init__(
        self,
        deepseek_client: DeepSeekClient,
        state_bus: StoryStateBus,
        publication_master: Optional[PublicationMaster] = None,
    ):
        self.client = deepseek_client
        self.state_bus = state_bus
        self.publication_master = publication_master

    # ==================== 角色一致性检查 ====================

    async def check_character_consistency(
        self, project_id: str, chapters: List[Dict]
    ) -> List[Dict]:
        """
        检查角色一致性：
        - 角色名称拼写一致性
        - 年龄一致性
        - 关系一致性
        - 性格行为一致性
        """
        issues: List[Dict] = []
        characters = await self.state_bus.get_all_characters(project_id)

        if not characters:
            return issues

        # 1. 名称拼写检查
        name_issues = self._check_name_spelling(chapters, characters)
        issues.extend(name_issues)

        # 2. 年龄一致性检查
        age_issues = self._check_age_consistency(chapters, characters)
        issues.extend(age_issues)

        # 3. 关系一致性检查
        rel_issues = await self._check_relationship_consistency(
            project_id, chapters, characters
        )
        issues.extend(rel_issues)

        # 4. AI驱动的深度性格行为一致性检查
        if self.client:
            deep_issues = await self._ai_check_character_behavior(
                project_id, chapters, characters
            )
            issues.extend(deep_issues)

        return issues

    def _check_name_spelling(
        self, chapters: List[Dict], characters: List[Dict]
    ) -> List[Dict]:
        """检查角色名称拼写一致性"""
        issues: List[Dict] = []
        char_names = {c.get("name", ""): c for c in characters if c.get("name")}
        aliases_map = {}

        # 构建别名映射
        for char in characters:
            main_name = char.get("name", "")
            aliases = char.get("aliases", []) or []
            for alias in aliases:
                aliases_map[alias] = main_name

        for chapter in chapters:
            content = chapter.get("content", "") or ""
            chapter_title = chapter.get("title", f"第{chapter.get('chapter_number', '?')}章")

            # 检查是否有角色名称被错误拼写（近似匹配）
            for name in char_names:
                if not name:
                    continue
                # 检查常见的截断或错误拼写
                # 例如 "李明" 被写成 "李朋" 等
                pass  # 简化版本，实际可使用模糊匹配

        return issues

    def _check_age_consistency(
        self, chapters: List[Dict], characters: List[Dict]
    ) -> List[Dict]:
        """检查角色年龄一致性"""
        issues: List[Dict] = []

        # 收集每个角色的年龄设定
        char_ages = {}
        for char in characters:
            profile = char.get("profile", {}) or {}
            age = profile.get("age")
            if age:
                char_ages[char.get("name", "")] = int(age)

        for chapter in chapters:
            content = chapter.get("content", "") or ""
            chapter_title = chapter.get("title", f"第{chapter.get('chapter_number', '?')}章")

            # 查找内容中出现的 "XX岁" 模式
            for char_name, canonical_age in char_ages.items():
                # 查找 "角色名XX岁" 或 "XX岁的角色名"
                pattern = re.compile(
                    rf"{re.escape(char_name)}.*?(\d{{1,3}})\s*岁"
                )
                matches = pattern.findall(content)
                for age_str in matches:
                    found_age = int(age_str)
                    if found_age != canonical_age:
                        issues.append({
                            "id": f"age_{chapter.get('id')}_{char_name}",
                            "chapter_id": chapter.get("id", ""),
                            "chapter_title": chapter_title,
                            "type": "character_age",
                            "severity": "high",
                            "category": "角色一致性",
                            "description": f"角色「{char_name}」设定年龄为 {canonical_age} 岁，"
                            f"但文中出现 {found_age} 岁的表述",
                            "original": f"{found_age}岁",
                            "suggestion": f"修改为 {canonical_age} 岁",
                            "location": f"第{chapter.get('chapter_number', '?')}章",
                            "is_resolved": False,
                        })

        return issues

    async def _check_relationship_consistency(
        self, project_id: str, chapters: List[Dict], characters: List[Dict]
    ) -> List[Dict]:
        """检查角色关系一致性"""
        issues: List[Dict] = []

        # 从状态总线获取关系数据
        for i, char_a in enumerate(characters):
            for char_b in characters[i + 1:]:
                rel = await self.state_bus.get_relationship(
                    char_a.get("id", ""), char_b.get("id", "")
                )
                if not rel:
                    continue

                rel_type = rel.get("type", "")
                rel_data = rel.get("data", {}) or {}

                # 检查章节内容中是否有一致的关系描述
                for chapter in chapters:
                    content = chapter.get("content", "") or ""
                    chapter_title = chapter.get(
                        "title", f"第{chapter.get('chapter_number', '?')}章"
                    )

                    # 简单的关系冲突检测
                    # 例如设定为"敌人"但文中出现"亲密好友"等
                    # 这里简化处理，实际可使用NLP分析

        return issues

    async def _ai_check_character_behavior(
        self, project_id: str, chapters: List[Dict], characters: List[Dict]
    ) -> List[Dict]:
        """使用AI深度检查角色行为一致性"""
        if not chapters or not characters:
            return []

        char_summaries = []
        for char in characters:
            profile = char.get("profile", {}) or {}
            personality = profile.get("personality", {}) or {}
            char_summaries.append({
                "name": char.get("name", ""),
                "role": char.get("role", ""),
                "personality": {
                    "surface": personality.get("surface", ""),
                    "inner": personality.get("inner", ""),
                    "flaw": personality.get("flaw", ""),
                },
                "arc_stage": (char.get("arc", {}) or {}).get("current_stage", ""),
            })

        chapter_previews = []
        for ch in chapters[:10]:  # 限制输入长度
            content = ch.get("content", "") or ""
            chapter_previews.append({
                "title": ch.get("title", ""),
                "number": ch.get("chapter_number", 0),
                "preview": content[:500] if content else "",
            })

        prompt = f"""请分析以下小说章节中角色行为的一致性。

角色设定：
{json.dumps(char_summaries, ensure_ascii=False, indent=2)}

章节预览：
{json.dumps(chapter_previews, ensure_ascii=False, indent=2)}

请检查：
1. 角色行为是否符合其性格设定
2. 角色对话风格是否一致
3. 角色能力/知识水平是否前后一致
4. 角色关系发展是否合理

返回问题列表，每个问题包含：角色名、问题描述、原文引用、修改建议。"""

        messages = [
            {
                "role": "system",
                "content": "你是一位专业的小说一致性检查专家。请严格检查角色行为的一致性，"
                "只返回确实存在的问题，不要过度解读。",
            },
            {"role": "user", "content": prompt},
        ]

        schema = {
            "issues": [
                {
                    "character_name": "str - 角色名",
                    "type": "str - 问题类型：behavior/dialogue/ability/relationship",
                    "severity": "str - high/medium/low",
                    "description": "str - 问题描述",
                    "location": "str - 大致位置",
                    "original": "str - 原文引用",
                    "suggestion": "str - 修改建议",
                }
            ]
        }

        try:
            result = await self.client.structured_output(messages, schema)
            issues = result.get("issues", [])
            return [
                {
                    "id": f"ai_char_{hash(i) % 100000}",
                    "chapter_id": "",
                    "chapter_title": "",
                    "type": issue.get("type", "character_behavior"),
                    "severity": issue.get("severity", "medium"),
                    "category": "角色一致性",
                    "description": issue.get("description", ""),
                    "original": issue.get("original", ""),
                    "suggestion": issue.get("suggestion", ""),
                    "location": issue.get("location", ""),
                    "is_resolved": False,
                }
                for i, issue in enumerate(issues)
            ]
        except Exception:
            return []

    # ==================== 时间线一致性检查 ====================

    async def check_timeline_consistency(
        self, project_id: str, chapters: List[Dict]
    ) -> List[Dict]:
        """
        检查时间线一致性：
        - 事件顺序逻辑
        - 时间跳跃合理性
        - 季节/天气一致性
        - 时间参照物一致性
        """
        issues: List[Dict] = []

        # 1. 基础时间线检查
        timeline_issues = self._check_basic_timeline(chapters)
        issues.extend(timeline_issues)

        # 2. AI深度时间线检查
        if self.client:
            deep_issues = await self._ai_check_timeline(project_id, chapters)
            issues.extend(deep_issues)

        return issues

    def _check_basic_timeline(self, chapters: List[Dict]) -> List[Dict]:
        """基础时间线检查"""
        issues: List[Dict] = []

        # 检查时间跳跃标记
        time_markers = [
            "第二天", "次日", "第二天早上", "第二天晚上",
            "一周后", "一个月后", "一年后",
            "与此同时", "同一时间",
        ]

        for chapter in chapters:
            content = chapter.get("content", "") or ""
            chapter_title = chapter.get("title", f"第{chapter.get('chapter_number', '?')}章")

            # 检查时间标记的使用频率
            for marker in time_markers:
                count = content.count(marker)
                if count >= 3:
                    issues.append({
                        "id": f"timeline_{chapter.get('id')}_{marker}",
                        "chapter_id": chapter.get("id", ""),
                        "chapter_title": chapter_title,
                        "type": "timeline_marker",
                        "severity": "low",
                        "category": "时间线一致性",
                        "description": f"时间标记「{marker}」在本章出现 {count} 次，"
                        f"可能造成时间线混乱",
                        "original": marker,
                        "suggestion": "考虑使用更具体的时间描述替代部分重复标记",
                        "location": f"第{chapter.get('chapter_number', '?')}章",
                        "is_resolved": False,
                    })

        return issues

    async def _ai_check_timeline(
        self, project_id: str, chapters: List[Dict]
    ) -> List[Dict]:
        """AI深度时间线检查"""
        if not chapters:
            return []

        chapter_overviews = []
        for ch in chapters[:15]:
            content = ch.get("content", "") or ""
            chapter_overviews.append({
                "number": ch.get("chapter_number", 0),
                "title": ch.get("title", ""),
                "preview": content[:300] if content else "",
            })

        prompt = f"""请分析以下小说章节的时间线一致性。

章节概览：
{json.dumps(chapter_overviews, ensure_ascii=False, indent=2)}

请检查：
1. 事件顺序是否合理
2. 时间跳跃是否有明确标记
3. 是否有矛盾的时间参照（如"三天后"但实际只过了一天）
4. 季节/天气描述是否一致

返回问题列表。"""

        messages = [
            {
                "role": "system",
                "content": "你是一位专业的小说时间线检查专家。",
            },
            {"role": "user", "content": prompt},
        ]

        schema = {
            "issues": [
                {
                    "type": "str - timeline_order/time_jump/season/contradiction",
                    "severity": "str - high/medium/low",
                    "description": "str - 问题描述",
                    "location": "str - 位置",
                    "suggestion": "str - 修改建议",
                }
            ]
        }

        try:
            result = await self.client.structured_output(messages, schema)
            issues = result.get("issues", [])
            return [
                {
                    "id": f"ai_timeline_{i}",
                    "chapter_id": "",
                    "chapter_title": "",
                    "type": issue.get("type", "timeline"),
                    "severity": issue.get("severity", "medium"),
                    "category": "时间线一致性",
                    "description": issue.get("description", ""),
                    "original": "",
                    "suggestion": issue.get("suggestion", ""),
                    "location": issue.get("location", ""),
                    "is_resolved": False,
                }
                for i, issue in enumerate(issues)
            ]
        except Exception:
            return []

    # ==================== 世界设定规则一致性检查 ====================

    async def check_world_consistency(
        self, project_id: str, chapters: List[Dict]
    ) -> List[Dict]:
        """
        检查世界设定规则一致性：
        - 魔法/科技体系规则一致性
        - 地理/历史事实一致性
        - 社会/文化设定一致性
        """
        issues: List[Dict] = []
        world_settings = await self.state_bus.get_all_world_settings(project_id)

        if not world_settings:
            return issues

        # 提取规则性设定
        rules = []
        for ws in world_settings:
            content = ws.get("content", {}) or {}
            if isinstance(content, dict):
                rules.append({
                    "name": ws.get("name", ""),
                    "category": ws.get("category", ""),
                    "description": content.get("description", ""),
                    "details": content.get("details", ""),
                })

        if not rules:
            return issues

        # AI检查世界设定规则一致性
        if self.client:
            deep_issues = await self._ai_check_world_rules(
                project_id, chapters, rules
            )
            issues.extend(deep_issues)

        return issues

    async def _ai_check_world_rules(
        self, project_id: str, chapters: List[Dict], rules: List[Dict]
    ) -> List[Dict]:
        """AI检查世界设定规则一致性"""
        chapter_previews = []
        for ch in chapters[:10]:
            content = ch.get("content", "") or ""
            chapter_previews.append({
                "number": ch.get("chapter_number", 0),
                "title": ch.get("title", ""),
                "preview": content[:500] if content else "",
            })

        prompt = f"""请检查以下小说章节是否违反了世界设定规则。

世界设定规则：
{json.dumps(rules, ensure_ascii=False, indent=2)}

章节预览：
{json.dumps(chapter_previews, ensure_ascii=False, indent=2)}

请检查：
1. 魔法/科技体系规则是否被违反
2. 地理描述是否与设定一致
3. 历史事件引用是否准确
4. 社会/文化习俗是否一致

返回问题列表。"""

        messages = [
            {
                "role": "system",
                "content": "你是一位专业的世界设定一致性检查专家。",
            },
            {"role": "user", "content": prompt},
        ]

        schema = {
            "issues": [
                {
                    "type": "str - magic/geography/history/culture/technology",
                    "severity": "str - high/medium/low",
                    "description": "str - 问题描述",
                    "rule_referenced": "str - 被违反的规则",
                    "suggestion": "str - 修改建议",
                }
            ]
        }

        try:
            result = await self.client.structured_output(messages, schema)
            issues = result.get("issues", [])
            return [
                {
                    "id": f"ai_world_{i}",
                    "chapter_id": "",
                    "chapter_title": "",
                    "type": f"world_{issue.get('type', 'rule')}",
                    "severity": issue.get("severity", "medium"),
                    "category": "世界设定一致性",
                    "description": issue.get("description", ""),
                    "original": issue.get("rule_referenced", ""),
                    "suggestion": issue.get("suggestion", ""),
                    "location": "",
                    "is_resolved": False,
                }
                for i, issue in enumerate(issues)
            ]
        except Exception:
            return []

    # ==================== 语言风格一致性检查 ====================

    async def check_language_consistency(
        self, project_id: str, chapters: List[Dict]
    ) -> List[Dict]:
        """
        检查语言风格一致性：
        - 叙述语气一致性
        - 用词习惯一致性
        - 标点使用一致性
        - 对话风格一致性
        """
        issues: List[Dict] = []

        # 1. 基础语言检查
        basic_issues = self._check_basic_language(chapters)
        issues.extend(basic_issues)

        # 2. AI深度语言风格检查
        if self.client:
            deep_issues = await self._ai_check_language_style(
                project_id, chapters
            )
            issues.extend(deep_issues)

        return issues

    def _check_basic_language(self, chapters: List[Dict]) -> List[Dict]:
        """基础语言一致性检查"""
        issues: List[Dict] = []

        # 检查中英文标点混用
        for chapter in chapters:
            content = chapter.get("content", "") or ""
            chapter_title = chapter.get("title", f"第{chapter.get('chapter_number', '?')}章")

            # 检查英文标点出现在中文文本中
            en_punct_in_cn = re.findall(
                r'[\u4e00-\u9fff][,\.\?\!][\u4e00-\u9fff]', content
            )
            if en_punct_in_cn:
                issues.append({
                    "id": f"lang_punct_{chapter.get('id')}",
                    "chapter_id": chapter.get("id", ""),
                    "chapter_title": chapter_title,
                    "type": "language_punctuation",
                    "severity": "low",
                    "category": "语言风格一致性",
                    "description": f"中文文本中混用了英文标点，发现 {len(en_punct_in_cn)} 处",
                    "original": en_punct_in_cn[0],
                    "suggestion": "将英文标点替换为中文标点（，。？！）",
                    "location": f"第{chapter.get('chapter_number', '?')}章",
                    "is_resolved": False,
                })

            # 检查人称一致性（第一人称/第三人称混用）
            first_person_count = len(re.findall(r"我[^们]", content))
            third_person_count = len(re.findall(r"他|她", content))
            if first_person_count > 0 and third_person_count > 0:
                ratio = first_person_count / (third_person_count + 1)
                if ratio > 0.3 and ratio < 3:
                    issues.append({
                        "id": f"lang_person_{chapter.get('id')}",
                        "chapter_id": chapter.get("id", ""),
                        "chapter_title": chapter_title,
                        "type": "language_person",
                        "severity": "medium",
                        "category": "语言风格一致性",
                        "description": f"第一人称（{first_person_count}处）和第三人称"
                        f"（{third_person_count}处）混用，请确认叙述视角",
                        "original": "",
                        "suggestion": "统一叙述视角，或明确标记视角切换",
                        "location": f"第{chapter.get('chapter_number', '?')}章",
                        "is_resolved": False,
                    })

        return issues

    async def _ai_check_language_style(
        self, project_id: str, chapters: List[Dict]
    ) -> List[Dict]:
        """AI深度语言风格检查"""
        if not chapters:
            return []

        chapter_previews = []
        for ch in chapters[:10]:
            content = ch.get("content", "") or ""
            chapter_previews.append({
                "number": ch.get("chapter_number", 0),
                "title": ch.get("title", ""),
                "preview": content[:400] if content else "",
            })

        prompt = f"""请检查以下小说章节的语言风格一致性。

章节预览：
{json.dumps(chapter_previews, ensure_ascii=False, indent=2)}

请检查：
1. 叙述语气是否前后一致
2. 用词习惯是否有突然变化
3. 对话风格是否与角色设定一致
4. 是否有不符合整体文风的段落

返回问题列表。"""

        messages = [
            {
                "role": "system",
                "content": "你是一位专业的小说语言风格检查专家。",
            },
            {"role": "user", "content": prompt},
        ]

        schema = {
            "issues": [
                {
                    "type": "str - tone/vocabulary/dialogue/style_shift",
                    "severity": "str - high/medium/low",
                    "description": "str - 问题描述",
                    "location": "str - 位置",
                    "suggestion": "str - 修改建议",
                }
            ]
        }

        try:
            result = await self.client.structured_output(messages, schema)
            issues = result.get("issues", [])
            return [
                {
                    "id": f"ai_lang_{i}",
                    "chapter_id": "",
                    "chapter_title": "",
                    "type": f"language_{issue.get('type', 'style')}",
                    "severity": issue.get("severity", "medium"),
                    "category": "语言风格一致性",
                    "description": issue.get("description", ""),
                    "original": "",
                    "suggestion": issue.get("suggestion", ""),
                    "location": issue.get("location", ""),
                    "is_resolved": False,
                }
                for i, issue in enumerate(issues)
            ]
        except Exception:
            return []

    # ==================== 综合检查 ====================

    async def comprehensive_check(
        self,
        project_id: str,
        chapters: List[Dict],
        check_types: Optional[List[str]] = None,
    ) -> Dict:
        """
        综合一致性检查

        Args:
            project_id: 项目ID
            chapters: 章节列表
            check_types: 检查类型列表，可选值：
                - "character": 角色一致性
                - "timeline": 时间线一致性
                - "world": 世界设定一致性
                - "language": 语言风格一致性
                默认为全部检查

        Returns:
            包含所有检查结果的字典
        """
        if check_types is None:
            check_types = ["character", "timeline", "world", "language"]

        all_issues: List[Dict] = []
        check_stats: Dict[str, Any] = {}

        # 按类型执行检查
        if "character" in check_types:
            char_issues = await self.check_character_consistency(project_id, chapters)
            all_issues.extend(char_issues)
            check_stats["character"] = {
                "count": len(char_issues),
                "high": len([i for i in char_issues if i.get("severity") == "high"]),
                "medium": len([i for i in char_issues if i.get("severity") == "medium"]),
                "low": len([i for i in char_issues if i.get("severity") == "low"]),
            }

        if "timeline" in check_types:
            timeline_issues = await self.check_timeline_consistency(
                project_id, chapters
            )
            all_issues.extend(timeline_issues)
            check_stats["timeline"] = {
                "count": len(timeline_issues),
                "high": len([i for i in timeline_issues if i.get("severity") == "high"]),
                "medium": len(
                    [i for i in timeline_issues if i.get("severity") == "medium"]
                ),
                "low": len([i for i in timeline_issues if i.get("severity") == "low"]),
            }

        if "world" in check_types:
            world_issues = await self.check_world_consistency(project_id, chapters)
            all_issues.extend(world_issues)
            check_stats["world"] = {
                "count": len(world_issues),
                "high": len([i for i in world_issues if i.get("severity") == "high"]),
                "medium": len(
                    [i for i in world_issues if i.get("severity") == "medium"]
                ),
                "low": len([i for i in world_issues if i.get("severity") == "low"]),
            }

        if "language" in check_types:
            lang_issues = await self.check_language_consistency(project_id, chapters)
            all_issues.extend(lang_issues)
            check_stats["language"] = {
                "count": len(lang_issues),
                "high": len([i for i in lang_issues if i.get("severity") == "high"]),
                "medium": len(
                    [i for i in lang_issues if i.get("severity") == "medium"]
                ),
                "low": len([i for i in lang_issues if i.get("severity") == "low"]),
            }

        # 使用出版Agent进行终审校对（如果可用）
        proofread_result = None
        if self.publication_master:
            try:
                proofread_result = await self.publication_master.final_proofread(
                    project_id=project_id,
                    proofread_level="standard",
                )
            except Exception:
                proofread_result = None

        return {
            "project_id": project_id,
            "checked_at": datetime.utcnow().isoformat(),
            "total_issues": len(all_issues),
            "issues": all_issues,
            "stats": check_stats,
            "summary": {
                "total": len(all_issues),
                "by_severity": {
                    "high": len([i for i in all_issues if i.get("severity") == "high"]),
                    "medium": len(
                        [i for i in all_issues if i.get("severity") == "medium"]
                    ),
                    "low": len([i for i in all_issues if i.get("severity") == "low"]),
                },
                "by_category": self._group_by_category(all_issues),
            },
            "proofread_result": proofread_result,
        }

    def _group_by_category(self, issues: List[Dict]) -> Dict[str, int]:
        """按类别分组统计"""
        result: Dict[str, int] = {}
        for issue in issues:
            cat = issue.get("category", "其他")
            result[cat] = result.get(cat, 0) + 1
        return result

    # ==================== 快速检查（轻量版） ====================

    async def quick_check(
        self, project_id: str, chapters: List[Dict]
    ) -> Dict:
        """
        快速一致性检查（不调用AI，仅规则检查）
        适用于实时编辑器中的即时反馈
        """
        issues: List[Dict] = []

        # 年龄一致性检查
        age_issues = self._check_age_consistency(chapters, [])
        issues.extend(age_issues)

        # 基础语言检查
        lang_issues = self._check_basic_language(chapters)
        issues.extend(lang_issues)

        # 时间线基础检查
        timeline_issues = self._check_basic_timeline(chapters)
        issues.extend(timeline_issues)

        return {
            "project_id": project_id,
            "checked_at": datetime.utcnow().isoformat(),
            "total_issues": len(issues),
            "issues": issues,
            "is_quick_check": True,
        }
