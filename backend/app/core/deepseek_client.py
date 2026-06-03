# backend/app/core/deepseek_client.py

import json
from typing import AsyncGenerator, Dict, List, Optional, Any
from openai import AsyncOpenAI
from app.core.config import settings
from app.core.llm_errors import LLMServiceError, map_openai_error

class LLMClient:
    """LLM 客户端封装，支持 DeepSeek API 和本地 Ollama"""
    
    def __init__(self):
        if settings.LLM_BACKEND == "ollama":
            self.client = AsyncOpenAI(
                api_key="ollama",  # Ollama 不验证 key，但字段不能为空
                base_url=f"{settings.OLLAMA_BASE_URL}/v1",
                timeout=settings.OLLAMA_TIMEOUT,
            )
            self.model = settings.OLLAMA_MODEL
        else:
            self.client = AsyncOpenAI(
                api_key=settings.DEEPSEEK_API_KEY,
                base_url="https://api.deepseek.com/v1",
            )
            self.model = settings.DEEPSEEK_MODEL
    
    async def chat(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        max_tokens: int = 4096,
        stream: bool = False,
        response_format: Optional[Dict] = None
    ) -> Dict[str, Any]:
        """基础对话接口"""
        kwargs = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
            "stream": stream,
        }
        if response_format:
            kwargs["response_format"] = response_format
        
        try:
            response = await self.client.chat.completions.create(**kwargs)
            return response
        except Exception as error:
            raise map_openai_error(error, self.model) from error
    
    async def chat_stream(
        self,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        max_tokens: int = 4096,
    ) -> AsyncGenerator[str, None]:
        """流式对话接口"""
        try:
            stream = await self.client.chat.completions.create(
                model=self.model,
                messages=messages,
                temperature=temperature,
                max_tokens=max_tokens,
                stream=True,
            )
            async for chunk in stream:
                if chunk.choices[0].delta.content:
                    yield chunk.choices[0].delta.content
        except Exception as error:
            raise map_openai_error(error, self.model) from error
    
    async def structured_output(
        self,
        messages: List[Dict[str, str]],
        output_schema: Dict,
        temperature: float = 0.3,
    ) -> Dict:
        """结构化输出（使用JSON模式）"""
        system_msg = messages[0]["content"] if messages else ""
        schema_str = json.dumps(output_schema, ensure_ascii=False, indent=2)
        
        enhanced_system = f"""{system_msg}

你必须严格遵循以下JSON格式返回结果，不要包含其他任何内容：

{schema_str}

请确保返回的是合法的JSON。"""
        
        messages[0]["content"] = enhanced_system
        
        response = await self.chat(
            messages=messages,
            temperature=temperature,
            # Ollama 部分模型不支持 json_object，改为 prompt 层面约束
            response_format={"type": "json_object"} if settings.LLM_BACKEND != "ollama" else None,
        )
        
        content = response.choices[0].message.content
        return json.loads(content)

    async def check_model_available(self) -> Dict[str, Any]:
        """启动时进行一次轻量模型可用性探测"""
        try:
            response = await self.chat(
                messages=[{"role": "user", "content": "ping"}],
                temperature=0,
                max_tokens=8,
            )
            _ = response.choices[0].message.content if response and response.choices else ""
            return {
                "healthy": True,
                "model": self.model,
                "backend": settings.LLM_BACKEND,
                "message": "ok",
                "code": "ok",
            }
        except LLMServiceError as error:
            return {
                "healthy": False,
                "model": self.model,
                "backend": settings.LLM_BACKEND,
                "message": error.message,
                "code": error.code,
                "hint": error.hint,
            }

# 向后兼容别名
DeepSeekClient = LLMClient