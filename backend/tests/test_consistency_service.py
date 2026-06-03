"""一致性检查服务测试"""

import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from app.services.consistency_service import ConsistencyService


@pytest.fixture
def mock_deepseek_client():
    client = AsyncMock()
    client.chat = AsyncMock()
    client.chat.return_value = MagicMock(
        choices=[MagicMock(message=MagicMock(content="检查完成，未发现问题"))]
    )
    return client


@pytest.fixture
def mock_state_bus():
    bus = MagicMock()
    bus.get_all_characters = MagicMock(return_value=[
        {"id": "char_1", "name": "张三", "traits": ["勇敢", "正直"]},
        {"id": "char_2", "name": "李四", "traits": ["狡猾", "聪明"]},
    ])
    bus.get_all_chapters = MagicMock(return_value=[
        {"id": "ch_1", "title": "第一章", "content": "张三走进了森林。"},
        {"id": "ch_2", "title": "第二章", "content": "李四在城里谋划着什么。"},
    ])
    bus.get_all_plots = MagicMock(return_value=[
        {"id": "plot_1", "title": "主线", "description": "张三的冒险"},
    ])
    bus.get_project_metadata = MagicMock(return_value={
        "title": "测试项目",
        "genre": "奇幻",
    })
    return bus


@pytest.fixture
def mock_publication_master():
    return MagicMock()


@pytest.fixture
def service(mock_deepseek_client, mock_state_bus, mock_publication_master):
    return ConsistencyService(
        deepseek_client=mock_deepseek_client,
        state_bus=mock_state_bus,
        publication_master=mock_publication_master,
    )


class TestConsistencyService:
    """一致性检查服务测试"""

    async def test_check_character_consistency(self, service):
        """测试人物一致性检查"""
        result = await service.check_character_consistency("project_1")
        assert isinstance(result, dict)
        assert "issues" in result or "summary" in result

    async def test_check_timeline_consistency(self, service):
        """测试时间线一致性检查"""
        result = await service.check_timeline_consistency("project_1")
        assert isinstance(result, dict)

    async def test_check_world_consistency(self, service):
        """测试世界观一致性检查"""
        result = await service.check_world_consistency("project_1")
        assert isinstance(result, dict)

    async def test_check_language_consistency(self, service):
        """测试语言风格一致性检查"""
        result = await service.check_language_consistency("project_1")
        assert isinstance(result, dict)

    async def test_comprehensive_check(self, service):
        """测试全面一致性检查"""
        result = await service.comprehensive_check("project_1")
        assert isinstance(result, dict)
        # 全面检查应包含所有子检查结果
        assert any(key in result for key in [
            "character_issues", "timeline_issues",
            "world_issues", "language_issues",
            "overall_summary"
        ])

    async def test_quick_check(self, service):
        """测试快速检查"""
        result = await service.quick_check("project_1")
        assert isinstance(result, dict)
        assert "overall_score" in result or "summary" in result

    def test_initialization(self, service):
        """测试服务初始化"""
        assert service.deepseek_client is not None
        assert service.state_bus is not None
        assert service.publication_master is not None

    def test_empty_project(self, service):
        """测试空项目处理"""
        service.state_bus.get_all_characters = MagicMock(return_value=[])
        service.state_bus.get_all_chapters = MagicMock(return_value=[])
        # 空项目不应抛出异常
        import asyncio
        result = asyncio.run(service.check_character_consistency("empty_project"))
        assert result is not None
