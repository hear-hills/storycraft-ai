$ErrorActionPreference = 'Stop'

$root = Resolve-Path "$PSScriptRoot/.."
$backendDir = Join-Path $root 'backend'
$distDir = Join-Path $backendDir 'dist'
$specPath = Join-Path $backendDir 'storycraft-backend.spec'

$pythonExe = $env:STORYCRAFT_PYTHON_EXE
if ([string]::IsNullOrWhiteSpace($pythonExe)) {
    $venvCandidates = @(
        (Join-Path $root '.venv\Scripts\python.exe'),
        (Join-Path $backendDir '.venv\Scripts\python.exe')
    )
    foreach ($candidate in $venvCandidates) {
        if (Test-Path $candidate) {
            $pythonExe = $candidate
            break
        }
    }
}

if ([string]::IsNullOrWhiteSpace($pythonExe)) {
    if (Get-Command python -ErrorAction SilentlyContinue) {
        $pythonExe = 'python'
    } elseif (Get-Command py -ErrorAction SilentlyContinue) {
        $pythonExe = 'py'
    } else {
        throw 'Python executable not found. Set STORYCRAFT_PYTHON_EXE first.'
    }
}

function Invoke-Checked {
    param(
        [Parameter(Mandatory = $true)]
        [string[]]$Command
    )

    & $Command[0] $Command[1..($Command.Length - 1)]
    if ($LASTEXITCODE -ne 0) {
        throw "Command failed: $($Command -join ' ')"
    }
}

Push-Location $backendDir
try {
    if (-not (Get-Command pyinstaller -ErrorAction SilentlyContinue)) {
        Write-Host 'PyInstaller not found, installing...'
        Invoke-Checked -Command @($pythonExe, '-m', 'pip', 'install', 'pyinstaller')
    }

    Invoke-Checked -Command @(
        $pythonExe,
        '-m',
        'PyInstaller',
        '--noconfirm',
        '--clean',
        "$specPath"
    )

    if (-not (Test-Path "$distDir/storycraft-backend.exe")) {
        throw 'backend exe not found after PyInstaller build.'
    }

    if (-not (Test-Path $distDir)) {
        New-Item -ItemType Directory -Path $distDir | Out-Null
    }

    # 可选代码签名：仅当设置了 STORYCRAFT_CODESIGN_CERT（.pfx 路径）时执行。
    # 未设置时跳过，不影响本地/无证书构建。详见 docs/deploy/CODE_SIGNING.md。
    $certPath = $env:STORYCRAFT_CODESIGN_CERT
    if (-not [string]::IsNullOrWhiteSpace($certPath)) {
        if (-not (Test-Path $certPath)) {
            throw "Code-signing certificate not found: $certPath"
        }
        $signtool = Get-Command signtool.exe -ErrorAction SilentlyContinue
        if (-not $signtool) {
            throw 'signtool.exe not found in PATH (install Windows SDK).'
        }
        $timestampUrl = if ($env:STORYCRAFT_CODESIGN_TIMESTAMP) { $env:STORYCRAFT_CODESIGN_TIMESTAMP } else { 'http://timestamp.digicert.com' }
        $signArgs = @('sign', '/fd', 'SHA256', '/f', $certPath, '/tr', $timestampUrl, '/td', 'SHA256')
        if ($env:STORYCRAFT_CODESIGN_PASSWORD) {
            $signArgs += @('/p', $env:STORYCRAFT_CODESIGN_PASSWORD)
        }
        $signArgs += "$distDir/storycraft-backend.exe"
        Write-Host 'Signing backend executable...'
        Invoke-Checked -Command (@($signtool.Source) + $signArgs)
        Write-Host 'Backend executable signed.'
    } else {
        Write-Host 'STORYCRAFT_CODESIGN_CERT not set — skipping backend code signing.'
    }

    Write-Host "Backend executable generated at: $distDir/storycraft-backend.exe"
}
finally {
    Pop-Location
}
