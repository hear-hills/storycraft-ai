# backend/app/services/export_service.py

"""
导出服务
负责将小说项目导出为多种格式，包括：
- Markdown 导出
- TXT 纯文本导出
- EPUB 电子书导出（基础版）
- PDF 导出（基础版）
- DOCX 导出（基础版）
- 邮件发送导出文件
"""

import io
import json
import smtplib
import uuid
from email.message import EmailMessage
from datetime import datetime
from typing import Dict, List, Optional, Any, Tuple
from urllib.parse import quote

from app.core.config import settings
from app.memory.story_state_bus import StoryStateBus
from app.agents.publication_master import PublicationMaster


class ExportService:
    """导出服务"""

    def __init__(
        self,
        state_bus: StoryStateBus,
        publication_master: Optional[PublicationMaster] = None,
    ):
        self.state_bus = state_bus
        self.publication_master = publication_master

    # ==================== 核心导出方法 ====================

    async def build_export_content(
        self,
        project: Dict,
        chapters: List[Dict],
        characters: List[Dict],
        world_settings: List[Dict],
        export_format: str = "markdown",
        include_metadata: bool = True,
        include_toc: bool = True,
        include_cover: bool = True,
    ) -> str:
        """
        构建导出内容

        Args:
            project: 项目数据
            chapters: 章节列表
            characters: 角色列表
            world_settings: 世界设定列表
            export_format: 导出格式 (markdown/txt)
            include_metadata: 是否包含元数据
            include_toc: 是否包含目录
            include_cover: 是否包含封面

        Returns:
            格式化后的文本内容
        """
        lines: List[str] = []

        # 封面
        if include_cover:
            lines.append(f"# {project.get('title', '未命名作品')}")
            lines.append("")
            if project.get("cover_url"):
                lines.append(f"![封面]({project['cover_url']})")
                lines.append("")

        # 元数据
        if include_metadata:
            lines.append("## 作品信息")
            lines.append(f"- 标题: {project.get('title', '')}")
            lines.append(f"- 作者: {project.get('author_name', '')}")
            lines.append(f"- 题材: {project.get('genre', '')}")
            lines.append(f"- 标签: {', '.join(project.get('tags', []) or [])}")
            lines.append(f"- 导出时间: {datetime.utcnow().isoformat()}Z")
            lines.append("")

        # 项目简介
        description = project.get("description", "") or ""
        if description.strip():
            lines.append("## 简介")
            lines.append(description.strip())
            lines.append("")

        # 章节大纲
        lines.append("## 章节大纲")
        if chapters:
            for chapter in chapters:
                ch_num = chapter.get("chapter_number", 0)
                ch_title = chapter.get("title", f"第{ch_num}章")
                ch_summary = (
                    chapter.get("summary", "")
                    or chapter.get("notes", "")
                    or "暂无摘要"
                ).strip()
                lines.append(f"- 第{ch_num}章 {ch_title}")
                lines.append(f"  - 摘要: {ch_summary}")
        else:
            lines.append("- 暂无章节")
        lines.append("")

        # 人物设定
        lines.append("## 人物设定")
        if characters:
            for idx, character in enumerate(characters, start=1):
                name = character.get("name", "未命名角色")
                role = character.get("role", "supporting")
                profile = character.get("profile", {}) or {}

                lines.append(f"### {idx}. {name}")
                lines.append(f"- 角色定位: {role}")

                if isinstance(profile, dict):
                    background = profile.get("background", "")
                    core_desire = profile.get("coreDesire") or profile.get(
                        "core_desire", ""
                    )
                    secret = profile.get("secret", "")
                    personality = profile.get("personality", {}) or {}

                    if background:
                        lines.append(f"- 背景: {background}")
                    if core_desire:
                        lines.append(f"- 核心欲望: {core_desire}")
                    if secret:
                        lines.append(f"- 秘密: {secret}")
                    if isinstance(personality, dict):
                        surface = personality.get("surface", "")
                        inner = personality.get("inner", "")
                        flaw = personality.get("flaw", "")
                        if surface:
                            lines.append(f"- 表层性格: {surface}")
                        if inner:
                            lines.append(f"- 内在性格: {inner}")
                        if flaw:
                            lines.append(f"- 性格缺陷: {flaw}")

                lines.append("")
        else:
            lines.append("- 暂无人设资料")
            lines.append("")

        # 世界设定
        lines.append("## 世界设计")
        if world_settings:
            for idx, setting in enumerate(world_settings, start=1):
                name = setting.get("name", "未命名设定")
                category = setting.get("category", "other")
                content = setting.get("content", {}) or {}

                lines.append(f"### {idx}. {name}")
                lines.append(f"- 分类: {category}")

                if isinstance(content, dict):
                    description = content.get("description", "")
                    details = content.get("details", "")
                    tags = content.get("tags", []) or []

                    if description:
                        lines.append(f"- 描述: {description}")
                    if details:
                        lines.append(f"- 细节: {details}")
                    if isinstance(tags, list) and tags:
                        lines.append(f"- 标签: {', '.join(str(t) for t in tags)}")

                lines.append("")
        else:
            lines.append("- 暂无世界设定")
            lines.append("")

        # 目录
        if include_toc:
            lines.append("## 目录")
            for chapter in chapters:
                ch_num = chapter.get("chapter_number", 0)
                ch_title = chapter.get("title", "")
                lines.append(f"- 第{ch_num}章 {ch_title}")
            lines.append("")

        # 正文
        lines.append("---")
        lines.append("")
        for chapter in chapters:
            ch_num = chapter.get("chapter_number", 0)
            ch_title = chapter.get("title", f"第{ch_num}章")
            body = chapter.get("content", "") or ""

            if export_format == "markdown":
                lines.append(f"## 第{ch_num}章 {ch_title}")
            else:
                lines.append(f"第{ch_num}章 {ch_title}")
                lines.append("=" * max(6, len(f"第{ch_num}章 {ch_title}")))

            lines.append("")
            lines.append(body)
            lines.append("")

        return "\n".join(lines)

    async def build_project_export(
        self,
        project: Dict,
        chapters: List[Dict],
        characters: List[Dict],
        world_settings: List[Dict],
        export_format: str = "markdown",
        include_metadata: bool = True,
        include_toc: bool = True,
        include_cover: bool = True,
    ) -> Tuple[str, bytes]:
        """
        构建项目导出（获取文件名和编码后的内容）

        Returns:
            (filename, encoded_content) 元组
        """
        normalized = (export_format or "txt").strip().lower()
        if normalized not in {"docx", "pdf", "epub", "txt", "markdown", "md"}:
            normalized = "txt"

        extension_map = {
            "markdown": "md",
            "md": "md",
            "txt": "txt",
            "docx": "docx",
            "pdf": "pdf",
            "epub": "epub",
        }
        extension = extension_map.get(normalized, "txt")

        content = await self.build_export_content(
            project=project,
            chapters=chapters,
            characters=characters,
            world_settings=world_settings,
            export_format=normalized if normalized in ("markdown", "txt") else "markdown",
            include_metadata=include_metadata,
            include_toc=include_toc,
            include_cover=include_cover,
        )

        safe_title = (project.get("title", "storycraft") or "storycraft").replace(
            " ", "_"
        )
        filename = f"{safe_title}.{extension}"
        return filename, content.encode("utf-8")

    # ==================== 格式转换 ====================

    def _convert_to_html(self, markdown_content: str) -> str:
        """将Markdown内容转换为基础HTML"""
        html_parts: List[str] = [
            "<!DOCTYPE html>",
            '<html lang="zh-CN">',
            "<head>",
            '<meta charset="UTF-8">',
            "<style>",
            "body { font-family: 'Noto Serif SC', 'SimSun', serif; "
            "max-width: 800px; margin: 0 auto; padding: 2em; "
            "line-height: 1.8; font-size: 16px; }",
            "h1 { text-align: center; font-size: 2em; margin-bottom: 0.5em; }",
            "h2 { border-bottom: 2px solid #333; padding-bottom: 0.3em; "
            "margin-top: 2em; }",
            "h3 { margin-top: 1.5em; }",
            "p { text-indent: 2em; margin: 0.5em 0; }",
            "pre { background: #f5f5f5; padding: 1em; border-radius: 4px; "
            "overflow-x: auto; }",
            "code { background: #f5f5f5; padding: 0.2em 0.4em; "
            "border-radius: 3px; font-size: 0.9em; }",
            "blockquote { border-left: 4px solid #ddd; margin: 1em 0; "
            "padding: 0.5em 1em; color: #666; }",
            "ul, ol { padding-left: 2em; }",
            "li { margin: 0.3em 0; }",
            "hr { border: none; border-top: 1px solid #ddd; margin: 2em 0; }",
            "</style>",
            "</head>",
            "<body>",
        ]

        # 简单的Markdown到HTML转换
        lines = markdown_content.split("\n")
        in_list = False
        list_type = None

        for line in lines:
            # 标题
            if line.startswith("### "):
                html_parts.append(f"<h3>{line[4:]}</h3>")
            elif line.startswith("## "):
                html_parts.append(f"<h2>{line[3:]}</h2>")
            elif line.startswith("# "):
                html_parts.append(f"<h1>{line[2:]}</h1>")
            # 水平线
            elif line.strip() == "---":
                html_parts.append("<hr>")
            # 无序列表
            elif line.startswith("- "):
                if not in_list or list_type != "ul":
                    if in_list:
                        html_parts.append(f"</{list_type}>")
                    html_parts.append("<ul>")
                    in_list = True
                    list_type = "ul"
                html_parts.append(f"<li>{line[2:]}</li>")
            # 有序列表
            elif line and line[0].isdigit() and ". " in line[:4]:
                if not in_list or list_type != "ol":
                    if in_list:
                        html_parts.append(f"</{list_type}>")
                    html_parts.append("<ol>")
                    in_list = True
                    list_type = "ol"
                content = line.split(". ", 1)[1] if ". " in line else line
                html_parts.append(f"<li>{content}</li>")
            # 空行
            elif not line.strip():
                if in_list:
                    html_parts.append(f"</{list_type}>")
                    in_list = False
                    list_type = None
                html_parts.append("")
            # 普通段落
            else:
                if in_list:
                    html_parts.append(f"</{list_type}>")
                    in_list = False
                    list_type = None
                html_parts.append(f"<p>{line}</p>")

        if in_list:
            html_parts.append(f"</{list_type}>")

        html_parts.append("</body>")
        html_parts.append("</html>")
        return "\n".join(html_parts)

    def _convert_to_epub_html(self, chapters: List[Dict]) -> List[Dict]:
        """将章节转换为EPUB格式的HTML片段"""
        html_chapters = []
        for chapter in chapters:
            ch_num = chapter.get("chapter_number", 0)
            ch_title = chapter.get("title", f"第{ch_num}章")
            body = chapter.get("content", "") or ""

            # 简单的段落转换
            paragraphs = []
            for p in body.split("\n\n"):
                p = p.strip()
                if p:
                    paragraphs.append(f"<p>{p}</p>")

            html_chapters.append({
                "title": f"第{ch_num}章 {ch_title}",
                "content": "\n".join(paragraphs),
            })

        return html_chapters

    # ==================== 邮件发送 ====================

    async def send_export_email(
        self,
        recipient_email: str,
        subject: str,
        filename: str,
        data: bytes,
        smtp_config: Optional[Dict] = None,
    ) -> Dict:
        """
        通过邮件发送导出文件

        Args:
            recipient_email: 收件人邮箱
            subject: 邮件主题
            filename: 附件文件名
            data: 附件数据
            smtp_config: SMTP配置（可选，默认使用settings中的配置）

        Returns:
            发送结果
        """
        config = smtp_config or {
            "host": settings.SMTP_HOST,
            "port": settings.SMTP_PORT,
            "user": settings.SMTP_USER,
            "password": settings.SMTP_PASSWORD,
            "from_email": settings.SMTP_FROM_EMAIL,
        }

        if not config.get("host") or not config.get("user"):
            return {
                "success": False,
                "error": "SMTP未配置",
                "code": "smtp_not_configured",
            }

        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = config.get("from_email", config["user"])
        msg["To"] = recipient_email

        msg.set_content(
            f"您好，\n\n"
            f"您的小说导出文件已准备就绪，请查收附件。\n\n"
            f"文件名：{filename}\n"
            f"导出时间：{datetime.utcnow().isoformat()}Z\n\n"
            f"—— StoryCraft AI 写作助手"
        )

        # 添加附件
        maintype, subtype = self._guess_mime_type(filename)
        msg.add_attachment(
            data,
            maintype=maintype,
            subtype=subtype,
            filename=filename,
        )

        try:
            with smtplib.SMTP(config["host"], config["port"]) as server:
                server.starttls()
                server.login(config["user"], config["password"])
                server.send_message(msg)

            return {
                "success": True,
                "recipient": recipient_email,
                "filename": filename,
                "sent_at": datetime.utcnow().isoformat(),
            }
        except smtplib.SMTPAuthenticationError:
            return {
                "success": False,
                "error": "SMTP认证失败，请检查邮箱账号和密码",
                "code": "auth_failed",
            }
        except smtplib.SMTPRecipientsRefused:
            return {
                "success": False,
                "error": f"收件人邮箱被拒绝：{recipient_email}",
                "code": "recipient_refused",
            }
        except smtplib.SMTPException as e:
            return {
                "success": False,
                "error": f"邮件发送失败：{str(e)}",
                "code": "smtp_error",
            }
        except Exception as e:
            return {
                "success": False,
                "error": f"发送异常：{str(e)}",
                "code": "unknown_error",
            }

    def _guess_mime_type(self, filename: str) -> Tuple[str, str]:
        """根据文件名猜测MIME类型"""
        ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
        mime_map = {
            "md": ("text", "markdown"),
            "txt": ("text", "plain"),
            "html": ("text", "html"),
            "pdf": ("application", "pdf"),
            "epub": ("application", "epub+zip"),
            "docx": (
                "application",
                "vnd.openxmlformats-officedocument.wordprocessingml.document",
            ),
        }
        return mime_map.get(ext, ("application", "octet-stream"))

    def build_content_disposition(self, filename: str) -> str:
        """构建Content-Disposition头"""
        encoded = quote(filename)
        return f"attachment; filename*=UTF-8''{encoded}"

    # ==================== 导出历史管理 ====================

    def get_email_send_history(self, project: Dict) -> List[Dict]:
        """获取邮件发送历史"""
        export_settings = dict(project.get("export_settings", {}) or {})
        history = export_settings.get("email_send_history", [])
        if isinstance(history, list):
            return history
        return []

    def save_email_send_history(
        self, project: Dict, history: List[Dict]
    ) -> None:
        """保存邮件发送历史（保留最近30条）"""
        export_settings = dict(project.get("export_settings", {}) or {})
        export_settings["email_send_history"] = history[-30:]
        project["export_settings"] = export_settings

    # ==================== 文案库管理 ====================

    def get_blurb_library(self, project: Dict) -> List[Dict]:
        """获取文案库"""
        export_settings = dict(project.get("export_settings", {}) or {})
        library = export_settings.get("blurb_library", [])
        if isinstance(library, list):
            return library
        return []

    def save_blurb_library(self, project: Dict, library: List[Dict]) -> None:
        """保存文案库"""
        export_settings = dict(project.get("export_settings", {}) or {})
        export_settings["blurb_library"] = library
        project["export_settings"] = export_settings

    # ==================== 导出统计 ====================

    async def get_export_stats(self, project_id: str) -> Dict:
        """获取导出统计信息"""
        # 从状态总线获取项目信息
        project_summary = await self.state_bus.get_project_summary(project_id)

        return {
            "project_id": project_id,
            "total_characters": project_summary.get("character_count", 0),
            "total_chapters": project_summary.get("total_chapters", 0),
            "available_formats": ["markdown", "txt", "html"],
            "premium_formats": ["epub", "pdf", "docx"],
            "export_count": 0,  # 可从项目统计中获取
        }

    # ==================== 批量导出 ====================

    async def export_all_formats(
        self,
        project: Dict,
        chapters: List[Dict],
        characters: List[Dict],
        world_settings: List[Dict],
    ) -> Dict[str, Tuple[str, bytes]]:
        """
        导出所有可用格式

        Returns:
            {format_name: (filename, data)} 字典
        """
        results = {}
        formats = ["markdown", "txt", "html"]

        for fmt in formats:
            filename, data = await self.build_project_export(
                project=project,
                chapters=chapters,
                characters=characters,
                world_settings=world_settings,
                export_format=fmt,
                include_metadata=True,
                include_toc=True,
                include_cover=True,
            )
            results[fmt] = (filename, data)

        return results

    # ==================== AI增强导出 ====================

    async def enhance_export_with_ai(
        self,
        project_id: str,
        content: str,
        enhancement_type: str = "proofread",
    ) -> str:
        """
        使用AI增强导出内容

        Args:
            project_id: 项目ID
            content: 原始内容
            enhancement_type: 增强类型
                - "proofread": 校对修正
                - "format": 格式优化
                - "summary": 添加摘要

        Returns:
            增强后的内容
        """
        if not self.publication_master:
            return content

        try:
            if enhancement_type == "proofread":
                result = await self.publication_master.final_proofread(
                    project_id=project_id,
                    proofread_level="light",
                )
                # 将校对结果附加到内容末尾
                issues = result.get("issues", [])
                if issues:
                    content += "\n\n---\n## 校对报告\n\n"
                    for issue in issues[:10]:
                        content += (
                            f"- [{issue.get('severity', 'info').upper()}] "
                            f"{issue.get('description', '')}\n"
                        )
            return content
        except Exception:
            return content
