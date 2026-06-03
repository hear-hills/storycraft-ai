# -*- mode: python ; coding: utf-8 -*-
"""PyInstaller 打包规格 —— StoryCraft AI 后端单文件 exe。

要点：FastAPI/uvicorn/chromadb 等大量依赖在运行时动态 import，
PyInstaller 的静态依赖分析无法自动发现，必须显式 collect_all /
collect_submodules，否则打包出来的 exe 启动即 ModuleNotFoundError。
"""

from PyInstaller.utils.hooks import collect_all, collect_submodules

# ---- 需要把整个包（含子模块、数据文件、动态库）一并收集的依赖 ----
# 这些库存在运行时动态导入或自带数据文件/原生库。
_collect_all_pkgs = [
    "uvicorn",        # 动态加载 loop / http / ws / lifespan 实现
    "chromadb",       # 大量动态 import + 数据文件 + 原生依赖
    "fastapi",
    "starlette",
    "pydantic",
    "pydantic_settings",
    "passlib",        # 动态加载 bcrypt 后端
    "jose",           # python-jose 动态加载加解密后端
    "openai",
    "neo4j",
    "redis",
    "email_validator",
]

datas = []
binaries = []
hiddenimports = []

for _pkg in _collect_all_pkgs:
    _d, _b, _h = collect_all(_pkg)
    datas += _d
    binaries += _b
    hiddenimports += _h

# ---- 仅需补全子模块（无额外数据文件）的依赖 ----
hiddenimports += collect_submodules("aiosqlite")
hiddenimports += collect_submodules("sqlalchemy.dialects.sqlite")
hiddenimports += collect_submodules("anyio")

# ---- 其它易被漏掉的隐式导入 ----
hiddenimports += [
    "uvicorn.logging",
    "uvicorn.loops.auto",
    "uvicorn.protocols.http.auto",
    "uvicorn.protocols.websockets.auto",
    "uvicorn.lifespan.on",
    "aiosqlite",
    "bcrypt",
    "passlib.handlers.bcrypt",
    "multipart",
    "jwt",
    "httpx",
    "httpcore",
]

# ---- 本项目自身的应用包（静态可达，但显式列出更稳妥）----
hiddenimports += collect_submodules("app")

a = Analysis(
    ['C:\\StoryCraft-ai\\backend/desktop_server.py'],
    pathex=['C:\\StoryCraft-ai\\backend'],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name='storycraft-backend',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=True,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
