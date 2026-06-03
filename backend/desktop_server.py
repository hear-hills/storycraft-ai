import os
from pathlib import Path

import uvicorn


def _ensure_data_dir() -> Path:
    base_dir = Path(os.getenv("STORYCRAFT_DATA_DIR", Path.home() / "StoryCraftAI"))
    base_dir.mkdir(parents=True, exist_ok=True)
    return base_dir


def _prepare_env() -> None:
    data_dir = _ensure_data_dir()
    db_path = data_dir / "storycraft.db"

    os.environ.setdefault("DATABASE_URL", f"sqlite+aiosqlite:///{db_path.as_posix()}")
    os.environ.setdefault("CORS_ORIGINS", '["*"]')

    # Optional external services; app features should degrade gracefully if unavailable.
    os.environ.setdefault("REDIS_URL", "redis://127.0.0.1:6379")
    os.environ.setdefault("CHROMA_URL", "127.0.0.1:8001")
    os.environ.setdefault("NEO4J_URI", "bolt://127.0.0.1:7687")
    os.environ.setdefault("NEO4J_USER", "neo4j")
    os.environ.setdefault("NEO4J_PASSWORD", "password")


def main() -> None:
    _prepare_env()
    host = os.getenv("STORYCRAFT_HOST", "127.0.0.1")
    port = int(os.getenv("STORYCRAFT_PORT", "8000"))
    uvicorn.run("app.main:app", host=host, port=port, log_level="info")


if __name__ == "__main__":
    main()
