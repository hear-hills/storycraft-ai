"""导出服务测试"""

import pytest
from unittest.mock import MagicMock, patch, AsyncMock
from app.services.export_service import ExportService


@pytest.fixture
def mock_state_bus():
    bus = MagicMock()
    bus.get_all_chapters = MagicMock(return_value=[
        {"id": "ch_1", "title": "第一章", "content": "<p>第一章内容</p>", "chapter_number": 1},
        {"id": "ch_2", "title": "第二章", "content": "<p>第二章内容</p>", "chapter_number": 2},
    ])
    bus.get_project_metadata = MagicMock(return_value={
        "title": "测试小说",
        "author": "测试作者",
        "genre": "奇幻",
        "description": "一本测试小说",
    })
    return bus


@pytest.fixture
def mock_publication_master():
    master = MagicMock()
    master.get_publication_format = MagicMock(return_value={
        "format": "epub",
        "options": {"include_toc": True},
    })
    return master


@pytest.fixture
def service(mock_state_bus, mock_publication_master):
    return ExportService(
        state_bus=mock_state_bus,
        publication_master=mock_publication_master,
    )


class TestExportService:
    """导出服务测试"""

    def test_build_export_content(self, service):
        """测试构建导出内容"""
        result = service.build_export_content("project_1")
        assert isinstance(result, dict)
        assert "title" in result
        assert "author" in result
        assert "chapters" in result
        assert len(result["chapters"]) == 2

    def test_build_project_export(self, service):
        """测试构建项目导出"""
        result = service.build_project_export("project_1")
        assert isinstance(result, dict)
        assert "metadata" in result
        assert "content" in result

    def test_convert_to_html(self, service):
        """测试HTML转换"""
        html = service._convert_to_html("测试内容")
        assert isinstance(html, str)
        assert "测试内容" in html

    def test_convert_to_epub_html(self, service):
        """测试EPUB HTML转换"""
        chapters = [
            {"title": "第一章", "content": "<p>内容1</p>"},
            {"title": "第二章", "content": "<p>内容2</p>"},
        ]
        result = service._convert_to_epub_html("测试小说", "测试作者", chapters)
        assert isinstance(result, str)
        assert "测试小说" in result
        assert "第一章" in result
        assert "第二章" in result

    def test_get_blurb_library_empty(self, service):
        """测试获取空的简介库"""
        result = service.get_blurb_library("project_1")
        assert isinstance(result, list)

    def test_save_and_get_blurb_library(self, service):
        """测试保存和获取简介库"""
        blurb = {"title": "测试简介", "content": "这是一个测试简介"}
        service.save_blurb_library("project_1", [blurb])
        result = service.get_blurb_library("project_1")
        assert isinstance(result, list)

    def test_export_all_formats(self, service):
        """测试多格式导出"""
        result = service.export_all_formats("project_1")
        assert isinstance(result, dict)
        # 应包含多种格式
        assert any(fmt in result for fmt in ["html", "epub", "txt", "pdf"])

    def test_initialization(self, service):
        """测试服务初始化"""
        assert service.state_bus is not None
        assert service.publication_master is not None

    def test_empty_project(self, service):
        """测试空项目处理"""
        service.state_bus.get_all_chapters = MagicMock(return_value=[])
        result = service.build_export_content("empty_project")
        assert result is not None
        assert len(result.get("chapters", [])) == 0
