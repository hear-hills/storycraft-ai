from app.core.deepseek_client import DeepSeekClient
from app.memory.story_state_bus import StoryStateBus
from app.agents.chief_editor import ChiefEditor
from app.agents.inspiration_incubator import InspirationIncubator
from app.agents.publication_master import PublicationMaster
from app.agents.theme_deepener import ThemeDeepener
from app.agents.emotion_regulator import EmotionRegulator
from app.agents.rhythm_conductor import RhythmConductor
from app.agents.dialogue_sculptor import DialogueSculptor
from app.agents.language_alchemist import LanguageAlchemist
from app.services.writing_service import WritingService
from app.services.inspiration_service import InspirationService
from app.services.publication_service import PublicationService
from app.services.consistency_service import ConsistencyService
from app.services.export_service import ExportService
from app.agents.style_writers.style_manager import StyleWriterManager

# Global singletons
_chief_editor: ChiefEditor | None = None
_writing_service: WritingService | None = None
_deepseek_client: DeepSeekClient | None = None
_state_bus: StoryStateBus | None = None

_inspiration_incubator: InspirationIncubator | None = None
_publication_master: PublicationMaster | None = None
_inspiration_service: InspirationService | None = None
_publication_service: PublicationService | None = None
_consistency_service: ConsistencyService | None = None
_export_service: ExportService | None = None
_style_writer_manager: StyleWriterManager | None = None
_llm_health: dict | None = None


async def init_agents() -> None:
    """Initialize all agents and services during app startup."""
    global _deepseek_client, _state_bus, _chief_editor, _writing_service
    global _inspiration_incubator, _publication_master
    global _inspiration_service, _publication_service
    global _consistency_service, _export_service, _style_writer_manager
    global _llm_health

    from app.core.config import settings

    _deepseek_client = DeepSeekClient()
    _llm_health = await _deepseek_client.check_model_available()

    _state_bus = StoryStateBus(
        chroma_url=settings.CHROMA_URL,
        neo4j_uri=settings.NEO4J_URI,
        neo4j_user=settings.NEO4J_USER,
        neo4j_password=settings.NEO4J_PASSWORD,
    )

    _inspiration_incubator = InspirationIncubator(
        deepseek_client=_deepseek_client,
        state_bus=_state_bus,
    )

    _publication_master = PublicationMaster(
        deepseek_client=_deepseek_client,
        state_bus=_state_bus,
    )

    _chief_editor = ChiefEditor(
        deepseek_client=_deepseek_client,
        state_bus=_state_bus,
    )

    _chief_editor.guardians["inspiration"] = _inspiration_incubator
    _chief_editor.guardians["publication"] = _publication_master
    _chief_editor.guardians["theme"] = ThemeDeepener(
        deepseek_client=_deepseek_client,
        state_bus=_state_bus,
    )
    _chief_editor.guardians["emotion"] = EmotionRegulator(
        deepseek_client=_deepseek_client,
        state_bus=_state_bus,
    )
    _chief_editor.guardians["rhythm"] = RhythmConductor(
        deepseek_client=_deepseek_client,
        state_bus=_state_bus,
    )
    _chief_editor.guardians["dialogue"] = DialogueSculptor(
        deepseek_client=_deepseek_client,
        state_bus=_state_bus,
    )
    _chief_editor.guardians["language"] = LanguageAlchemist(
        deepseek_client=_deepseek_client,
        state_bus=_state_bus,
    )

    _writing_service = WritingService(
        chief_editor=_chief_editor,
        state_bus=_state_bus,
    )

    _inspiration_service = InspirationService(
        incubator=_inspiration_incubator,
        state_bus=_state_bus,
    )

    _publication_service = PublicationService(
        publication_master=_publication_master,
        state_bus=_state_bus,
    )

    _consistency_service = ConsistencyService(
        deepseek_client=_deepseek_client,
        state_bus=_state_bus,
        publication_master=_publication_master,
    )

    _export_service = ExportService(
        state_bus=_state_bus,
        publication_master=_publication_master,
    )

    _style_writer_manager = StyleWriterManager(
        deepseek_client=_deepseek_client,
        state_bus=_state_bus,
    )
    await _style_writer_manager.initialize()


def get_chief_editor() -> ChiefEditor:

    return _chief_editor


def get_writing_service() -> WritingService:
    return _writing_service


def get_state_bus() -> StoryStateBus:
    return _state_bus


def get_deepseek_client() -> DeepSeekClient:
    return _deepseek_client


def get_inspiration_service() -> InspirationService:
    return _inspiration_service


def get_publication_service() -> PublicationService:
    return _publication_service


def get_consistency_service() -> ConsistencyService:
    return _consistency_service


def get_export_service() -> ExportService:
    return _export_service


def get_style_writer_manager() -> StyleWriterManager:
    return _style_writer_manager


def get_llm_health() -> dict:

    return _llm_health or {
        "healthy": False,
        "backend": "unknown",
        "model": "unknown",
        "message": "not_initialized",
        "code": "not_initialized",
    }


def get_current_llm_config() -> dict:
    from app.core.config import settings

    return {
        "backend": settings.LLM_BACKEND,
        "ollama_model": settings.OLLAMA_MODEL,
        "deepseek_model": settings.DEEPSEEK_MODEL,
        "active_model": settings.OLLAMA_MODEL if settings.LLM_BACKEND == "ollama" else settings.DEEPSEEK_MODEL,
    }


async def switch_llm_config(backend: str, model: str) -> dict:
    """运行时切换 LLM 配置；若新配置不可用则自动回滚。"""
    from app.core.config import settings

    previous = {
        "backend": settings.LLM_BACKEND,
        "ollama_model": settings.OLLAMA_MODEL,
        "deepseek_model": settings.DEEPSEEK_MODEL,
    }

    settings.LLM_BACKEND = backend
    if backend == "ollama":
        settings.OLLAMA_MODEL = model
    else:
        settings.DEEPSEEK_MODEL = model

    await init_agents()
    health = get_llm_health()
    if not health.get("healthy"):
        settings.LLM_BACKEND = previous["backend"]
        settings.OLLAMA_MODEL = previous["ollama_model"]
        settings.DEEPSEEK_MODEL = previous["deepseek_model"]
        await init_agents()
    return health
