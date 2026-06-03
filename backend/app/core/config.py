# backend/app/core/config.py

from pydantic import Field
from pydantic_settings import BaseSettings
from pathlib import Path
from typing import Literal


BASE_DIR = Path(__file__).resolve().parents[2]
DEFAULT_SQLITE_PATH = (BASE_DIR / "storycraft.db").as_posix()
ENV_FILE_PATH = BASE_DIR / ".env"

class Settings(BaseSettings):
    DEBUG: bool = True

    # LLM 后端配置（支持 DeepSeek API 或本地 Ollama）
    LLM_BACKEND: str = "ollama"  # "deepseek" | "ollama"

    # DeepSeek 配置
    DEEPSEEK_API_KEY: str = ""
    DEEPSEEK_MODEL: str = "deepseek-chat"

    # Ollama 配置
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "qwen3:4b"  # 本地运行的模型名
    OLLAMA_TIMEOUT: int = 120  # 秒
    
    # 数据库配置
    CHROMA_URL: str = "localhost:8000"
    NEO4J_URI: str = "bolt://localhost:7687"
    NEO4J_USER: str = "neo4j"
    NEO4J_PASSWORD: str = "password"

    # 关系型数据库配置
    DATABASE_URL: str = f"sqlite+aiosqlite:///{DEFAULT_SQLITE_PATH}"
    DB_POOL_SIZE: int = 5
    DB_MAX_OVERFLOW: int = 10
    
    # Redis配置
    REDIS_URL: str = "redis://localhost:6379"

    # CORS配置
    CORS_ORIGINS: list[str] = Field(
        default_factory=lambda: [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:5175",
            "http://127.0.0.1:5175",
            "http://localhost:3000",
            "null",
        ]
    )

    # 认证配置
    JWT_SECRET_KEY: str = "dev-jwt-secret"
    JWT_REFRESH_SECRET_KEY: str = "dev-refresh-secret"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    MAX_TOKENS_PER_MINUTE: int = 120

    # 离线授权配置
    LICENSE_SECRET_KEY: str = "SC-OFFLINE-LICENSE-2024"
    LICENSE_TRIAL_DAYS: int = 30

    # 业务限制
    FREE_TIER_MAX_PROJECTS: int = 3

    # 单机桌面模式（独立软件免登录，自动以本地用户身份运行）
    DESKTOP_MODE: bool = True
    DESKTOP_USER_EMAIL: str = "local@storycraft.ai"
    DESKTOP_USER_NAME: str = "本地用户"

    # 导出邮件发送配置
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""
    SMTP_USE_TLS: bool = True
    
    # 应用配置
    MAX_TOKENS_DEFAULT: int = 4096
    STREAM_CHUNK_SIZE: int = 100
    
    class Config:
        env_file = str(ENV_FILE_PATH)

settings = Settings()


def _persist_env_values(values: dict[str, str]) -> None:
    env_path = ENV_FILE_PATH
    lines: list[str] = []
    if env_path.exists():
        lines = env_path.read_text(encoding="utf-8").splitlines()

    def _set_or_append(key: str, value: str) -> None:
        prefix = f"{key}="
        for idx, line in enumerate(lines):
            if line.startswith(prefix):
                lines[idx] = f"{key}={value}"
                return
        lines.append(f"{key}={value}")

    for key, value in values.items():
        _set_or_append(key, value)

    env_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def persist_llm_config(
    backend: Literal["ollama", "deepseek"],
    model: str,
    api_key: str | None = None,
) -> None:
    """将当前 LLM 选择写回 .env，保证重启后仍生效。

    api_key 仅在 backend=='deepseek' 且调用方显式传入非空值时写入，
    避免误覆盖用户已保存的 Key。
    """
    updates = {"LLM_BACKEND": backend}
    if backend == "ollama":
        updates["OLLAMA_MODEL"] = model
    else:
        updates["DEEPSEEK_MODEL"] = model
        if api_key:
            updates["DEEPSEEK_API_KEY"] = api_key

    _persist_env_values(updates)


def persist_smtp_config(
    host: str,
    port: int,
    user: str,
    password: str,
    from_email: str,
    use_tls: bool,
) -> None:
    """将 SMTP 设置写回 .env。"""
    _persist_env_values(
        {
            "SMTP_HOST": host,
            "SMTP_PORT": str(port),
            "SMTP_USER": user,
            "SMTP_PASSWORD": password,
            "SMTP_FROM": from_email,
            "SMTP_USE_TLS": "true" if use_tls else "false",
        }
    )