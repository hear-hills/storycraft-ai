# StoryCraft AI 打包分发缺陷审计与发布检查单

更新时间：2026-06-03
适用范围：Windows 桌面分发（Electron + PyInstaller）

## 一、审计结论

本次审计聚焦 6 个分发风险点，按发布阻塞级别分为 P0 与 P1：

1. P0-1：前端构建资源路径使用绝对路径，安装包 file 协议下存在资源加载失败风险。
2. P0-2：前端运行时依赖外网 Tailwind CDN，不满足离线可用要求。
3. P0-3：后端构建脚本未使用项目 PyInstaller spec，存在动态依赖漏包风险。
4. P1-1：自动更新在未建立签名发布门禁时存在失败与不可控风险。
5. P1-2：文档端口与启动脚本端口不一致，易诱发误判。
6. P1-3：桌面开发态后端解释器默认系统 Python，环境漂移风险高。

## 二、实施顺序与结果

### P0-1 前端资源路径改为相对路径（已实施）

变更文件：

1. frontend/vite.config.ts

实施内容：

1. 增加 `base: './'`，确保构建产物引用 `./assets/...`。

验收：

1. 重新执行前端构建后，`frontend/dist/index.html` 中 script/link 资源路径应为相对路径。

### P0-2 移除前端外网 CDN 依赖（已实施）

变更文件：

1. frontend/index.html

实施内容：

1. 删除 `https://cdn.tailwindcss.com` 运行时注入脚本。

验收：

1. 断网环境下打开前端页面，样式仍可正确加载。

### P0-3 后端构建脚本统一使用 spec（已实施）

变更文件：

1. scripts/build-backend-exe.ps1

实施内容：

1. PyInstaller 调用由直接 onefile 改为使用 `backend/storycraft-backend.spec`。

验收：

1. 执行构建脚本后，`backend/dist/storycraft-backend.exe` 正常生成。
2. 运行 exe 后健康检查可访问，关键登录接口可用。

### P1-1 自动更新改为显式开关（已实施）

变更文件：

1. desktop/main.js

实施内容：

1. 增加 `STORYCRAFT_ENABLE_AUTO_UPDATE=1` 显式开关。
2. 默认不启用自动更新，降低未签名或测试更新源误触发风险。

验收：

1. 未设置环境变量时应用不触发自动更新。
2. 设置环境变量后可执行更新检查流程。

### P1-2 文档与启动端口统一（已实施）

变更文件：

1. docs/SOFTWARE_INTRO.md

实施内容：

1. 将快速体验地址统一为 `http://localhost:5173`。

验收：

1. 按文档步骤启动后可直接访问页面。

### P1-3 开发态优先使用项目 .venv（已实施）

变更文件：

1. desktop/main.js

实施内容：

1. 开发态启动后端时优先探测仓库内 `.venv/Scripts/python.exe`。
2. 未发现 .venv 时再回落到系统 `python`。

验收：

1. 本机有 .venv 时，开发态桌面应用可稳定启动后端。
2. 无 .venv 时保留原回退行为。

## 三、发布前执行检查单（可直接打勾）

### 构建阶段

1. [ ] 在 frontend 目录执行 `npm.cmd run build`。
2. [ ] 检查 `frontend/dist/index.html`，确认无外网 CDN 脚本。
3. [ ] 检查 `frontend/dist/index.html`，确认资源路径为 `./assets/...`。
4. [ ] 在仓库根目录执行 `powershell -ExecutionPolicy Bypass -File scripts/build-backend-exe.ps1`。
5. [ ] 检查 `backend/dist/storycraft-backend.exe` 已生成。
6. [ ] 在 desktop 目录执行 `npm.cmd run pack:win`。
7. [ ] 检查 `desktop/release/StoryCraftAI-Setup-<version>.exe` 已生成。

### 运行阶段

1. [ ] 启动打包后的应用，确认主窗口可打开。
2. [ ] 访问健康接口，确认 `/api/health` 返回 200。
3. [ ] 执行一次登录流程，确认非网络错误。
4. [ ] 断网启动应用，确认页面样式与核心流程可用。

### 更新阶段

1. [ ] 未设置 `STORYCRAFT_ENABLE_AUTO_UPDATE` 时，确认不触发自动更新。
2. [ ] 设置 `STORYCRAFT_ENABLE_AUTO_UPDATE=1` 时，确认可执行更新检查。
3. [ ] 仅在签名与发布源验证通过后再开启自动更新开关。

### 文档一致性

1. [ ] 文档端口与启动脚本保持一致（5173）。
2. [ ] Demo 账号、部署步骤与当前版本一致。

## 四、回滚策略

如发布后发现异常，按以下顺序回滚：

1. 先关闭自动更新开关（移除 `STORYCRAFT_ENABLE_AUTO_UPDATE=1`）。
2. 回滚桌面安装包到上一稳定版本。
3. 回滚后端 exe 到上一稳定构建。
4. 保留问题现场日志并在下一补丁版本修复。

## 五、本次执行记录（2026-06-03）

已完成实施：

1. 已实施 P0-1、P0-2、P0-3、P1-1、P1-2、P1-3 全部改动。

构建与验证结果：

1. 前端构建成功（vite build）。
2. `frontend/dist/index.html` 已无 CDN 脚本，且资源为 `./assets/...` 相对路径。
3. 后端构建脚本已改为 spec 模式并成功产出 `backend/dist/storycraft-backend.exe`。
4. NSIS 安装包重打成功：`desktop/release/StoryCraftAI-Setup-0.1.0.exe`。
5. 打包态回归成功：
	- `/api/health` 返回 200。
	- `/api/auth/desktop-login` 返回 200，用户 `local@storycraft.ai`。

备注：

1. 仍使用默认 Electron 图标（非阻塞项）。
2. 自动更新默认关闭，需设置 `STORYCRAFT_ENABLE_AUTO_UPDATE=1` 才启用。

## 六、签名与自动更新联调补充（2026-06-03）

当前前置状态：

1. `STORYCRAFT_CODESIGN_CERT`、`STORYCRAFT_CODESIGN_PASSWORD`、`CSC_LINK`、`CSC_KEY_PASSWORD` 均未设置。
2. 更新源 `https://updates.storycraft.ai/desktop/latest.yml` 在本次环境请求超时，不可达。
3. 打包产物内 `resources/app-update.yml` 已存在，provider/url 配置正确。

已执行联调：

1. 设置 `STORYCRAFT_ENABLE_AUTO_UPDATE=1` 后启动打包态应用，应用可正常拉起，`/api/health` 返回 200。
2. 说明自动更新开关逻辑未破坏启动路径。

仍待完成（发布前必做）：

1. 配置正式签名证书并完成安装包签名验证。
2. 确保更新源可访问，并上传 `latest.yml` 与安装包。
3. 在已签名产物上执行一次真实更新闭环：旧版本安装 -> 检查更新 -> 下载 -> 重启安装 -> 版本号确认。

详见执行手册：`docs/deploy/SIGNING_UPDATE_RUNBOOK.md`。
