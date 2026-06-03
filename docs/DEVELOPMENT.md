# StoryCraft-AI 开发者快速开始指南

> 5 分钟上手，从本地开发到部署

---

## 📋 目录

1. [环境要求](#环境要求)
2. [快速启动](#快速启动)
3. [项目结构](#项目结构)
4. [常见开发任务](#常见开发任务)
5. [API 本地测试](#api-本地测试)
6. [调试技巧](#调试技巧)
7. [测试](#测试)
8. [部署](#部署)
9. [常见问题](#常见问题)

---

## 环境要求

### 系统要求

- **OS**：Windows / macOS / Linux
- **Node.js**：≥ 18.0
- **Python**：≥ 3.11
- **Git**：最新版本

### 可选工具

- **Docker**：用于容器化部署
- **PostgreSQL**：（未来版本）
- **VS Code**：推荐编辑器

### 验证环境

```bash
# 检查 Node.js
node --version    # 应输出 v18.0.0 或更高

# 检查 Python
python --version  # 应输出 Python 3.11.x 或更高

# 检查 Git
git --version     # 应输出 git version 2.x.x
```

---

## 快速启动

### 1️⃣ 克隆仓库

```bash
git clone https://github.com/storyCraft/storycraft-ai.git
cd storycraft-ai
```

### 2️⃣ 安装后端依赖

```bash
cd backend

# 创建虚拟环境（推荐）
python -m venv venv

# 激活虚拟环境
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

# 安装依赖
pip install -r app/requirements.txt
```

### 3️⃣ 启动后端服务

```bash
# 仍在 backend 目录
python -m uvicorn app.main:app --reload

# 输出应该显示：
# Uvicorn running on http://127.0.0.1:8000
# Press CTRL+C to quit
```

✅ 后端运行在 `http://localhost:8000`

### 4️⃣ 安装前端依赖

在新终端中：

```bash
cd frontend

# 安装依赖
npm install
```

### 5️⃣ 启动前端开发服务器

```bash
# 仍在 frontend 目录
npm run dev

# 输出应该显示：
# ➜ Local: http://localhost:5173/
```

✅ 前端运行在 `http://localhost:5173`

### 6️⃣ 打开浏览器

访问 `http://localhost:5173`，你应该看到 StoryCraft-AI 的登录页面。

---

## 项目结构

### 快速导航

```
storycraft-ai/
├── backend/                    # Python 后端
│   ├── app/
│   │   ├── main.py            # FastAPI 入口
│   │   ├── agents/            # 8个守护者
│   │   │   ├── chief_editor.py
│   │   │   ├── character_architect.py
│   │   │   ├── style_writers/  # 🆕 风格作家
│   │   │   └── ...
│   │   ├── api/               # API 路由
│   │   │   ├── routes/
│   │   │   ├── auth.py
│   │   │   └── ...
│   │   ├── services/          # 业务逻辑
│   │   ├── models/            # 数据模型
│   │   ├── middleware/        # 中间件
│   │   └── core/              # 核心功能
│   ├── app/requirements.txt    # Python 依赖
│   └── .env.example            # 环境变量示例
│
├── frontend/                   # React 前端
│   ├── src/
│   │   ├── components/        # React 组件
│   │   │   ├── WritingWorkspace/
│   │   │   ├── CharacterWorkshop/
│   │   │   ├── StyleWriterPanel/  # 🆕 风格面板
│   │   │   └── ...
│   │   ├── hooks/             # React Hooks
│   │   ├── stores/            # Zustand 状态
│   │   ├── services/          # API 服务
│   │   ├── types/             # TypeScript 类型
│   │   └── main.tsx
│   ├── package.json
│   ├── vite.config.ts
│   └── tsconfig.json
│
├── docs/                       # 文档
│   ├── README.md
│   ├── PROJECT_OVERVIEW.md    # 项目概览
│   ├── STYLE_WRITERS.md       # 风格作家系统
│   ├── API_GUIDE.md           # API 文档
│   ├── ARCHITECTURE_DIAGRAMS.md
│   └── DEVELOPMENT.md         # 开发指南（本文）
│
├── codegraph/                  # 知识图谱引擎
│   ├── src/
│   ├── __tests__/
│   └── package.json
│
└── docker-compose.yml          # Docker 配置
```

---

## 常见开发任务

### 任务 1：添加新 API 端点

#### 步骤 1：创建路由文件

创建 `backend/app/api/routes/my_feature.py`：

```python
from fastapi import APIRouter, Depends
from ..auth import get_current_user

router = APIRouter(prefix="/api/my-feature", tags=["My Feature"])

@router.get("/")
async def list_items(current_user = Depends(get_current_user)):
    """获取项目的所有项"""
    return {"items": []}

@router.post("/")
async def create_item(data: dict, current_user = Depends(get_current_user)):
    """创建新项"""
    return {"id": "item_001", "data": data}
```

#### 步骤 2：在主 API 中注册

编辑 `backend/app/api/__init__.py`：

```python
from .routes import my_feature

def setup_routes(app):
    app.include_router(my_feature.router)
```

#### 步骤 3：测试

```bash
curl http://localhost:8000/api/my-feature/
```

### 任务 2：添加新前端组件

#### 步骤 1：创建组件

创建 `frontend/src/components/MyFeature/index.tsx`：

```typescript
import React from 'react';

interface MyFeatureProps {
  projectId: string;
}

export const MyFeature: React.FC<MyFeatureProps> = ({ projectId }) => {
  return (
    <div className="my-feature">
      <h2>My Feature</h2>
      <p>Project: {projectId}</p>
    </div>
  );
};
```

#### 步骤 2：在页面中使用

```typescript
import { MyFeature } from '@/components/MyFeature';

export const MyPage = () => {
  return (
    <div>
      <MyFeature projectId="proj_123" />
    </div>
  );
};
```

### 任务 3：实现新的 Agent

#### 步骤 1：创建 Agent 类

创建 `backend/app/agents/my_agent.py`：

```python
from .base import BaseAgent
from ..services.llm import call_llm

class MyAgent(BaseAgent):
    """我的自定义 Agent"""
    
    async def process(self, content: str) -> dict:
        """处理内容并返回建议"""
        # 调用 LLM
        response = await call_llm(
            prompt=f"Analyze: {content}",
            temperature=0.7
        )
        
        return {
            "type": "my_agent",
            "suggestion": response,
            "confidence": 0.9
        }
```

#### 步骤 2：在 ChiefEditor 中注册

编辑 `backend/app/agents/chief_editor.py`：

```python
from .my_agent import MyAgent

class ChiefEditor(BaseAgent):
    def __init__(self):
        self.my_agent = MyAgent()
    
    async def process(self, content: str) -> dict:
        # ... 其他逻辑
        my_suggestions = await self.my_agent.process(content)
        # 整合建议
```

### 任务 4：添加风格作家

#### 步骤 1：在数据库中定义

编辑 `backend/app/models/style_writer.py`，或在配置中添加：

```python
STYLE_WRITERS = {
    "my_style": {
        "name": "我的风格",
        "tagline": "简短定位",
        "description": "详细描述",
        "parameters": {
            "sentence_length_avg": 10,
            "adjective_density": 0.1,
            # ... 其他参数
        },
        "disabled_words": ["禁用词1", "禁用词2"],
        "examples": [
            {"original": "...", "rewritten": "..."}
        ]
    }
}
```

#### 步骤 2：在前端展示

在 `frontend/src/components/StyleWriterPanel/index.tsx` 中：

```typescript
const styleWriters = await api.getStyleWriters();
// 渲染列表...
```

---

## API 本地测试

### 方法 1：使用 cURL

```bash
# 登录
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "dev@test.com", "password": "password"}'

# 获取 token，然后使用它
curl -X GET http://localhost:8000/api/projects \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### 方法 2：使用 Postman/Insomnia

1. 导入 `docs/api-collection.postman_collection.json`
2. 配置环境变量：
   - `base_url`: `http://localhost:8000`
   - `token`: 登录获取的 JWT token
3. 运行请求

### 方法 3：使用 FastAPI 自动文档

访问 `http://localhost:8000/docs`，你会看到：

- 所有 API 端点的交互式文档
- 可以直接在网页上测试 API
- 自动生成的请求/响应示例

---

## 调试技巧

### 后端调试

#### 方法 1：使用 Python 调试器

在 `backend/app/main.py` 中：

```python
import pdb

@app.post("/api/test")
async def test():
    pdb.set_trace()  # 在这里暂停
    return {"result": "test"}
```

然后：

```bash
python -m uvicorn app.main:app --reload
# 访问端点时，Python 会在 pdb.set_trace() 处暂停
```

#### 方法 2：VS Code 调试

创建 `.vscode/launch.json`：

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Python FastAPI",
      "type": "python",
      "request": "launch",
      "module": "uvicorn",
      "args": ["app.main:app", "--reload"],
      "jinja": true,
      "cwd": "${workspaceFolder}/backend"
    }
  ]
}
```

然后按 `F5` 启动调试。

### 前端调试

#### 方法 1：Chrome DevTools

1. 打开 `http://localhost:5173`
2. 按 `F12` 打开开发者工具
3. 在 Console 中查看日志
4. 在 Sources 中设置断点

#### 方法 2：VS Code 调试

安装 "Debugger for Chrome" 扩展，创建 `.vscode/launch.json`：

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Launch Chrome",
      "type": "chrome",
      "request": "launch",
      "url": "http://localhost:5173",
      "webRoot": "${workspaceFolder}/frontend/src"
    }
  ]
}
```

---

## 测试

### 后端单元测试

```bash
cd backend

# 运行所有测试
pytest

# 运行特定文件
pytest tests/test_agents.py

# 显示覆盖率
pytest --cov=app tests/
```

### 前端单元测试

```bash
cd frontend

# 运行所有测试
npm run test

# 监视模式
npm run test:watch

# 覆盖率报告
npm run test:coverage
```

### 集成测试

```bash
cd backend

# 启动测试服务器
pytest --integration

# 或手动：
python -m pytest tests/integration/
```

### 端到端测试

```bash
# 需要后端和前端同时运行
npm run e2e
```

---

## 部署

### 本地 Docker 部署

```bash
# 构建镜像
docker-compose build

# 启动服务
docker-compose up

# 访问
# 前端: http://localhost
# 后端 API: http://localhost/api
# 自动文档: http://localhost/api/docs
```

### 生产部署

#### 后端部署

```bash
cd backend

# 构建
pip install -r requirements-prod.txt

# 设置环境变量
export DATABASE_URL=postgresql://...
export SECRET_KEY=your-secret-key
export DEEPSEEK_API_KEY=your-key

# 启动 Gunicorn
gunicorn app.main:app --workers 4 --worker-class uvicorn.workers.UvicornWorker
```

#### 前端构建

```bash
cd frontend

# 构建优化的版本
npm run build

# 输出到 dist/ 目录
# 部署到 Nginx / Vercel / AWS S3
```

#### Nginx 配置

```nginx
upstream backend {
    server backend:8000;
}

server {
    listen 80;
    server_name api.storycraft.ai;
    
    # 前端
    location / {
        root /usr/share/nginx/html;
        try_files $uri $uri/ /index.html;
    }
    
    # 后端 API
    location /api {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

---

## 常见问题

### Q1: 后端启动失败，错误：`ModuleNotFoundError: No module named 'app'`

**A**: 确保你在 `backend/` 目录中运行命令：

```bash
cd backend
python -m uvicorn app.main:app --reload
```

### Q2: 前端无法连接到后端 API

**A**: 检查 `frontend/src/services/api.ts` 中的 API 基础 URL：

```typescript
const API_BASE = process.env.VITE_API_URL || 'http://localhost:8000';
```

确保它指向正确的后端地址。

### Q3: WebSocket 连接失败

**A**: 检查 FastAPI 是否正确配置了 WebSocket：

```python
# 在 backend/app/main.py 中
from fastapi import WebSocket

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    # ...
```

### Q4: 数据库错误

**A**: 重置数据库：

```bash
cd backend

# 删除旧的 SQLite 数据库
rm storycraft.db

# 重新创建表
python -c "from app.core.database import init_db; init_db()"
```

### Q5: npm 依赖冲突

**A**: 清除 node_modules 和缓存：

```bash
cd frontend

rm -rf node_modules package-lock.json
npm cache clean --force
npm install
```

### Q6: Python 版本不兼容

**A**: 创建正确版本的虚拟环境：

```bash
# 使用 Python 3.11
python3.11 -m venv venv
source venv/bin/activate
pip install -r app/requirements.txt
```

---

## 进阶主题

### 配置 AI 模型（DeepSeek）

编辑 `backend/.env`：

```env
DEEPSEEK_API_KEY=your-key-here
DEEPSEEK_MODEL=deepseek-chat
DEEPSEEK_TEMPERATURE=0.7
DEEPSEEK_MAX_TOKENS=2000
```

### 配置数据库

```env
# SQLite（默认）
DATABASE_URL=sqlite:///storycraft.db

# PostgreSQL（生产推荐）
DATABASE_URL=postgresql://user:password@localhost:5432/storycraft
```

### 配置 Redis

```env
REDIS_URL=redis://localhost:6379/0
```

### 配置 Neo4j

```env
NEO4J_URI=bolt://localhost:7687
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=password
```

---

## 构建工作流

### 开发流程

```
1. 创建分支
   git checkout -b feature/my-feature

2. 进行更改
   - 编写代码
   - 编写测试
   - 确保测试通过

3. 提交
   git add .
   git commit -m "feat: add my feature"

4. 推送
   git push origin feature/my-feature

5. 创建 Pull Request
   - 等待 Code Review
   - 合并到 main
```

### 代码规范

- **后端**：PEP 8 (使用 `black` 格式化)
- **前端**：ESLint + Prettier

```bash
# 后端格式化
cd backend
black app/

# 前端格式化
cd frontend
npm run format
```

---

## 性能优化建议

- 启用 Redis 缓存重要查询
- 使用 Neo4j 索引加快图查询
- 前端使用 React.memo 避免不必要的重新渲染
- 启用 Vite 的代码分割

---

## 获取帮助

- 📖 文档：[https://storycraft.ai/docs](https://storycraft.ai/docs)
- 💬 讨论：[GitHub Discussions](https://github.com/storyCraft/issues)
- 🐛 问题：[GitHub Issues](https://github.com/storyCraft/issues)
- 📧 邮件：dev@storycraft.ai

---

**祝你开发愉快！🚀**

