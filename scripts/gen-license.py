#!/usr/bin/env python3
"""
gen-license.py — StoryCraft-AI 激活码生成工具

用法：
    python scripts/gen-license.py <machine_code>

machine_code 可以是带横线的展示格式（XXXX-XXXX-XXXX-XXXX）
或原始 16 位十六进制字符串。

激活码格式：XXXXXX-XXXXXX-XXXXXX-XXXXXX

可通过环境变量 LICENSE_SECRET_KEY 覆盖默认密钥：
    LICENSE_SECRET_KEY=your-key python scripts/gen-license.py <machine_code>
"""

import hashlib
import hmac
import os
import sys


DEFAULT_SECRET = "SC-OFFLINE-LICENSE-2024"


def generate_license_key(machine_id: str, secret: str) -> str:
    digest = hmac.new(
        secret.encode(),
        machine_id.lower().encode(),
        hashlib.sha256,
    ).hexdigest()[:24].upper()
    return f"{digest[0:6]}-{digest[6:12]}-{digest[12:18]}-{digest[18:24]}"


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)

    raw = sys.argv[1].strip().replace("-", "")
    if len(raw) != 16 or not all(c in "0123456789abcdefABCDEF" for c in raw):
        print(f"错误：机器码格式不正确（应为 16 位十六进制），收到：{sys.argv[1]!r}")
        sys.exit(1)

    machine_id = raw.lower()
    secret = os.environ.get("LICENSE_SECRET_KEY", DEFAULT_SECRET)
    key = generate_license_key(machine_id, secret)

    # 格式化展示机器码
    m = machine_id.upper()
    display_machine = f"{m[0:4]}-{m[4:8]}-{m[8:12]}-{m[12:16]}"

    print(f"机器码  : {display_machine}")
    print(f"激活码  : {key}")
    print()
    print("请将激活码提供给用户，在软件激活页面中输入。")


if __name__ == "__main__":
    main()
