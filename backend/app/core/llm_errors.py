from __future__ import annotations

from dataclasses import dataclass
from openai import (
    APIConnectionError,
    APITimeoutError,
    AuthenticationError,
    BadRequestError,
    NotFoundError,
    RateLimitError,
)


@dataclass
class LLMServiceError(Exception):
    status_code: int
    code: str
    message: str
    hint: str

    def to_http_detail(self) -> dict:
        return {
            "code": self.code,
            "message": self.message,
            "hint": self.hint,
        }


def map_openai_error(error: Exception, model: str) -> LLMServiceError:
    if isinstance(error, NotFoundError):
        return LLMServiceError(
            status_code=503,
            code="llm_model_not_found",
            message=f"模型不可用：{model}",
            hint="请检查 OLLAMA_MODEL / DEEPSEEK_MODEL 配置，或先拉取并启动对应模型。",
        )

    if isinstance(error, AuthenticationError):
        return LLMServiceError(
            status_code=401,
            code="llm_auth_failed",
            message="LLM 认证失败",
            hint="请检查 API Key 或后端鉴权配置。",
        )

    if isinstance(error, RateLimitError):
        return LLMServiceError(
            status_code=429,
            code="llm_rate_limited",
            message="LLM 请求过于频繁",
            hint="请稍后重试，或降低并发。",
        )

    if isinstance(error, APITimeoutError):
        return LLMServiceError(
            status_code=504,
            code="llm_timeout",
            message="LLM 请求超时",
            hint="请稍后重试，或检查模型服务负载。",
        )

    if isinstance(error, APIConnectionError):
        return LLMServiceError(
            status_code=503,
            code="llm_connection_failed",
            message="无法连接 LLM 服务",
            hint="请确认 Ollama/DeepSeek 服务地址可达。",
        )

    if isinstance(error, BadRequestError):
        return LLMServiceError(
            status_code=400,
            code="llm_bad_request",
            message="LLM 请求参数异常",
            hint="请检查请求内容或联系开发者。",
        )

    return LLMServiceError(
        status_code=500,
        code="llm_unknown_error",
        message="LLM 服务异常",
        hint="请稍后重试，如持续失败请检查服务日志。",
    )
