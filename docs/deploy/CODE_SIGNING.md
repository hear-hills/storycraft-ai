# Windows 代码签名指南

为对外销售的 StoryCraft AI 安装包与后端可执行文件进行数字签名，可消除
SmartScreen / 杀毒软件的"未知发布者"警告，并向用户证明软件未被篡改。

本仓库已预留签名钩子，**默认不签名**（无证书也能正常构建）。设置相应
环境变量后，构建流程会自动签名。

## 1. 获取代码签名证书

向受信任 CA 购买 **Code Signing Certificate**（如 DigiCert、Sectigo、
GlobalSign）。两类可选：

- **OV（组织验证）**：较便宜，需积累信誉后 SmartScreen 才不报警。
- **EV（扩展验证）**：较贵，安装即获 SmartScreen 信誉，证书存于 USB
  令牌或云 HSM。

CA 会签发 `.pfx`/`.p12` 文件（含私钥）或硬件令牌。妥善保管，**切勿提交
到代码仓库**。

## 2. 安装 signtool

`signtool.exe` 随 **Windows SDK** 提供：

```powershell
winget install Microsoft.WindowsSDK
```

确认其在 PATH 中：`Get-Command signtool.exe`。

## 3. 配置环境变量

### 后端可执行文件（PyInstaller 产物）

[scripts/build-backend-exe.ps1](../../scripts/build-backend-exe.ps1) 会在
检测到以下变量时自动用 signtool 签名：

| 变量 | 含义 | 必填 |
| --- | --- | --- |
| `STORYCRAFT_CODESIGN_CERT` | `.pfx` 证书文件路径 | 是（启用签名） |
| `STORYCRAFT_CODESIGN_PASSWORD` | 证书私钥口令 | 否（无口令时省略） |
| `STORYCRAFT_CODESIGN_TIMESTAMP` | RFC3161 时间戳服务器 | 否（默认 DigiCert） |

```powershell
$env:STORYCRAFT_CODESIGN_CERT = 'C:\secure\storycraft-codesign.pfx'
$env:STORYCRAFT_CODESIGN_PASSWORD = '***'   # 建议改用安全输入，勿明文留存
powershell -ExecutionPolicy Bypass -File scripts/build-backend-exe.ps1
```

未设置 `STORYCRAFT_CODESIGN_CERT` 时脚本打印 "skipping backend code
signing" 并继续，不影响无证书构建。

### Electron 安装包

electron-builder 原生支持代码签名，自动读取以下环境变量
（见 [desktop/package.json](../../desktop/package.json) `build.win`）：

| 变量 | 含义 |
| --- | --- |
| `CSC_LINK` | `.pfx` 文件路径或 base64 内容 |
| `CSC_KEY_PASSWORD` | 证书私钥口令 |

```powershell
$env:CSC_LINK = 'C:\secure\storycraft-codesign.pfx'
$env:CSC_KEY_PASSWORD = '***'
npm --prefix desktop run build:all
```

`build.win.signtoolOptions` 已配置 SHA256 与 RFC3161 时间戳服务器。
未设置 `CSC_LINK` 时 electron-builder 跳过签名，安装包仍可生成（但会被
SmartScreen 标记为未知发布者）。

## 4. EV 证书 / 硬件令牌

EV 证书私钥不可导出，需通过令牌驱动签名：

- 后端：将 `STORYCRAFT_CODESIGN_CERT` 留空，改在脚本外用令牌提供商的
  签名工具单独签 `backend/dist/storycraft-backend.exe`。
- Electron：参考 electron-builder 文档的 `win.certificateSubjectName` /
  云签名（Azure Trusted Signing）方案。

## 5. 验证签名

```powershell
signtool verify /pa /v backend\dist\storycraft-backend.exe
signtool verify /pa /v desktop\release\StoryCraftAI-Setup-*.exe
```

输出 "Successfully verified" 即签名有效。

## 6. 安全注意事项

- 证书与口令仅存于受控的构建机/CI 密钥库（如 GitHub Actions Secrets、
  Azure Key Vault），**禁止**写入仓库或明文脚本。
- 始终启用时间戳，确保证书过期后已签名的旧版本仍受信任。
- 定期轮换证书并撤销泄露的私钥。
