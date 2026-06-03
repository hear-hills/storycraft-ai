"""WebSocket 实时通信管理"""

import json
from typing import Dict, Set
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query
import jwt
from datetime import datetime

from app.core.config import settings

router = APIRouter()

# 连接管理器
class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, Set[WebSocket]] = {}
    
    async def connect(self, websocket: WebSocket, user_id: str):
        await websocket.accept()
        if user_id not in self.active_connections:
            self.active_connections[user_id] = set()
        self.active_connections[user_id].add(websocket)
    
    def disconnect(self, websocket: WebSocket, user_id: str):
        if user_id in self.active_connections:
            self.active_connections[user_id].discard(websocket)
            if not self.active_connections[user_id]:
                del self.active_connections[user_id]
    
    async def send_personal(self, websocket: WebSocket, message: dict):
        try:
            await websocket.send_json(message)
        except Exception as e:
            print(f"Failed to send message: {e}")
    
    async def broadcast_to_user(self, user_id: str, message: dict):
        if user_id in self.active_connections:
            for connection in self.active_connections[user_id]:
                try:
                    await connection.send_json(message)
                except Exception as e:
                    print(f"Failed to broadcast message: {e}")

manager = ConnectionManager()

def verify_token(token: str) -> str:
    """验证 JWT token 并返回用户 ID"""
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            return None
        return user_id
    except jwt.InvalidTokenError:
        return None

@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, token: str = Query(None)):
    """WebSocket 连接端点 - 处理客户端连接"""
    try:
        # 验证 token - 如果没有 token 或无效，使用匿名连接
        user_id = None
        if token:
            user_id = verify_token(token)
        
        # 如果没有有效的 user_id，使用临时 ID
        if not user_id:
            user_id = "anonymous"
        
        # 建立连接
        await manager.connect(websocket, user_id)
        
        # 发送连接成功消息
        await manager.send_personal(
            websocket,
            {
                "type": "connection",
                "status": "connected",
                "user_id": user_id,
                "timestamp": datetime.utcnow().isoformat()
            }
        )
        
        # 保持连接并接收消息
        while True:
            data = await websocket.receive_text()
            try:
                message = json.loads(data)
                # 处理心跳/ping 消息
                if message.get("type") == "ping":
                    await manager.send_personal(
                        websocket,
                        {"type": "pong", "timestamp": datetime.utcnow().isoformat()}
                    )
                else:
                    # 其他消息类型可在此扩展
                    await manager.send_personal(
                        websocket,
                        {"type": "ack", "message_id": message.get("id")}
                    )
            except json.JSONDecodeError:
                await manager.send_personal(websocket, {"type": "error", "message": "Invalid JSON"})
    
    except WebSocketDisconnect:
        # 获取连接时的 user_id（从闭包环境中）
        user_id = getattr(websocket, "_user_id", "anonymous")
        manager.disconnect(websocket, user_id)
    except Exception as e:
        print(f"WebSocket error: {e}")
        try:
            await websocket.close(code=1011, reason="Internal server error")
        except:
            pass

