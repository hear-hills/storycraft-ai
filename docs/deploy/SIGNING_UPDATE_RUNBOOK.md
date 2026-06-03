# StoryCraft AI 签名与自动更新发布 Runbook

更新时间：2026-06-03
目标：把本地已生成的安装包安全发布为可自动更新版本。

## 1. 前置条件检查（已执行）

当前结果：

1. signtool：缺失（`signtool_missing`）。
2. 发布产物：已存在。
3. 更新元数据：`desktop/release/latest.yml` 已生成。
4. 更新主机连通性：`https://updates.storycraft.ai/desktop/` 当前环境超时不可达。

对应产物：

1. `desktop/release/StoryCraftAI-Setup-0.1.0.exe`
2. `desktop/release/StoryCraftAI-Setup-0.1.0.exe.blockmap`
3. `desktop/release/latest.yml`

## 2. 必做步骤（按顺序）

### 步骤 A：安装签名工具

在管理员 PowerShell 执行：

```powershell
winget install --id Microsoft.WindowsSDK -e
```

完成后验证：

```powershell
Get-Command signtool.exe
```

### 步骤 B：准备签名凭据

需要你在本机终端手动设置（不要通过聊天发送密钥）：

```powershell
$env:STORYCRAFT_CODESIGN_CERT='C:\path\to\codesign.pfx'
$env:STORYCRAFT_CODESIGN_PASSWORD='***'
```

如果 Electron 侧也要签名，额外设置：

```powershell
$env:CSC_LINK='C:\path\to\codesign.pfx'
$env:CSC_KEY_PASSWORD='***'
```

### 步骤 C：重建并签名后端 exe

```powershell
Set-Location C:\StoryCraft-ai
powershell -ExecutionPolicy Bypass -File .\scripts\build-backend-exe.ps1
```

验收：

```powershell
signtool verify /pa /v C:\StoryCraft-ai\backend\dist\storycraft-backend.exe
```

### 步骤 D：重建桌面安装包

```powershell
Set-Location C:\StoryCraft-ai\desktop
npm.cmd run pack:win
```

验收：

```powershell
signtool verify /pa /v C:\StoryCraft-ai\desktop\release\StoryCraftAI-Setup-0.1.0.exe
```

### 步骤 E：发布更新文件到更新源目录

上传以下 3 个文件到更新目录（URL 对应 `https://updates.storycraft.ai/desktop/`）：

1. `StoryCraftAI-Setup-0.1.0.exe`
2. `StoryCraftAI-Setup-0.1.0.exe.blockmap`
3. `latest.yml`

### 步骤 F：启用自动更新并联调

在运行应用前设置：

```powershell
$env:STORYCRAFT_ENABLE_AUTO_UPDATE='1'
```

联调检查：

1. 老版本启动后可检查到新版本。
2. 下载完成后出现“立即重启更新”提示。
3. 重启后版本号升级且数据不丢失。

## 3. 当前阻塞项

1. 本机未安装 signtool。
2. 本机会话未配置签名证书环境变量。
3. 当前更新主机 `updates.storycraft.ai` DNS 解析失败（NXDOMAIN），不是单纯超时。

### 更新源可达性排查结论（2026-06-03）

1. DNS：`Resolve-DnsName updates.storycraft.ai` 返回“DNS 名称不存在”。
2. TCP：`Test-NetConnection updates.storycraft.ai -Port 443` 失败。
3. HTTP：请求 `https://updates.storycraft.ai/desktop/latest.yml` 报“未知主机”。

建议动作：

1. 若这是占位域名，请在 `desktop/package.json` 中将 `build.publish.url` 改为已生效域名后重打包。
2. 若域名应当可用，请先完成 DNS 记录发布（A/AAAA/CNAME）并确认 443 可达。
3. 域名生效后重新执行本手册步骤 E/F。

## 4. 完成定义

全部满足才算完成：

1. 安装包与后端 exe 均通过 `signtool verify`。
2. `latest.yml` 与安装包可从更新源公网访问。
3. 自动更新闭环（检查->下载->重启安装）完整通过。
