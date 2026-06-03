# 🤝 贡献指南

感谢你考虑为 StoryCraft-AI 做出贡献！我们欢迎各种形式的贡献，无论是新功能、Bug 修复、文档改进还是问题反馈。

## 📋 目录

1. [行为准则](#行为准则)
2. [如何贡献](#如何贡献)
3. [开发流程](#开发流程)
4. [代码规范](#代码规范)
5. [提交信息规范](#提交信息规范)
6. [Pull Request 流程](#pull-request-流程)
7. [报告 Bug](#报告-bug)
8. [功能建议](#功能建议)

---

## 行为准则

本项目采用 [Contributor Covenant](CODE_OF_CONDUCT.md) 行为准则。参与本项目即表示你同意遵守其条款。

---

## 如何贡献

### 🐛 报告 Bug

1. 使用 [GitHub Issues](https://github.com/storyCraft/storycraft-ai/issues) 报告 Bug
2. 使用 Bug 报告模板
3. 清晰描述复现步骤
4. 提供环境信息（操作系统、Python 版本、Node 版本等）

### 💡 功能建议

1. 先查看是否已有相关 Issue
2. 使用功能建议模板
3. 清晰描述使用场景和预期行为

### 📝 文档改进

- 修正拼写或语法错误
- 补充缺失的文档
- 改进示例代码
- 翻译文档

### 🚀 提交代码

请遵循以下开发流程。

---

## 开发流程

### 1️⃣ 环境准备

```bash
# Fork 并克隆仓库
git clone https://github.com/你的用户名/storycraft-ai.git
cd storycraft-ai

# 后端环境
cd backend
python -m venv venv
# Windows: venv\Scripts\activate
# macOS/Linux: source venv/bin/activate
pip install -r app/requirements.txt

# 前端环境
cd ../frontend
npm install
```

### 2️⃣ 创建分支

```bash
git checkout -b feature/你的功能名称
# 或
git checkout -b fix/你要修复的问题
```

### 3️⃣ 进行更改

- 编写代码
- 编写测试
- 确保测试通过
- 更新相关文档

### 4️⃣ 提交更改

```bash
git add .
git commit -m "feat: 添加了某某功能"
```

### 5️⃣ 推送到远程

```bash
git push origin feature/你的功能名称
```

### 6️⃣ 创建 Pull Request

- 描述你的更改
- 关联相关 Issue
- 等待 Code Review

---

## 代码规范

### 后端（Python）

- 遵循 [PEP 8](https://www.python.org/dev/peps/pep-0008/) 规范
- 使用 `black` 格式化代码
- 使用类型注解
- 编写文档字符串

```bash
cd backend
black app/
```

### 前端（TypeScript/React）

- 遵循 ESLint + Prettier 配置
- 使用 TypeScript 类型
- 组件使用函数式组件 + Hooks

```bash
cd frontend
npm run format
```

---

## 提交信息规范

我们使用 [Conventional Commits](https://www.conventionalcommits.org/) 规范：

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

### 类型（type）

| 类型 | 说明 |
|------|------|
| `feat` | 新功能 |
| `fix` | Bug 修复 |
| `docs` | 文档变更 |
| `style` | 代码格式（不影响功能） |
| `refactor` | 重构 |
| `test` | 测试相关 |
| `chore` | 构建/工具链变更 |

### 示例

```
feat(style-writer): 添加新的风格作家"水墨"
fix(character): 修复人物关系镜像不同步的问题
docs(readme): 更新快速开始指南
```

---

## Pull Request 流程

1. 确保 PR 描述清晰
2. 关联相关 Issue（如 `Closes #123`）
3. 确保所有 CI 检查通过
4. 至少需要一位维护者的 Review
5. 合并后删除分支

### PR 检查清单

- [ ] 代码遵循项目规范
- [ ] 添加/更新了测试
- [ ] 更新了相关文档
- [ ] 所有测试通过
- [ ] 没有引入新的警告

---

## 项目结构

```
storycraft-ai/
├── backend/          # Python FastAPI 后端
│   ├── app/
│   │   ├── agents/   # 8大守护者 + 风格作家
│   │   ├── api/      # API 路由
│   │   ├── services/ # 业务逻辑
│   │   └── models/   # 数据模型
│   └── tests/        # 测试
├── frontend/         # React + TypeScript 前端
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/
│   │   └── stores/
│   └── tests/
├── docs/             # 文档
└── codegraph/        # 知识图谱引擎
```

---

## 获取帮助

- 📖 文档：查看 `docs/` 目录
- 💬 讨论：[GitHub Discussions](https://github.com/storyCraft/storycraft-ai/discussions)
- 📧 邮件：support@storycraft.ai

---

**再次感谢你的贡献！🎉**
