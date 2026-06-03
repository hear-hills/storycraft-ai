# backend/app/agents/style_writers/writers/__init__.py

"""
风格作家具体实现
每个作家继承 BaseStyleWriter 并实现自己的 build_system_prompt 方法
"""

from .mobai_writer import MobaiWriter
from .lengfeng_writer import LengfengWriter
from .suwan_writer import SuwanWriter
from .muhouren_writer import MuhourenWriter
from .jifeng_writer import JifengWriter
from .lan_writer import LanWriter
from .cangshan_writer import CangshanWriter
from .yexingzhe_writer import YexingzheWriter
from .baimiao_writer import BaimiaoWriter
from .laobai_writer import LaobaiWriter

__all__ = [
    "MobaiWriter",
    "LengfengWriter",
    "SuwanWriter",
    "MuhourenWriter",
    "JifengWriter",
    "LanWriter",
    "CangshanWriter",
    "YexingzheWriter",
    "BaimiaoWriter",
    "LaobaiWriter",
]

WRITER_CLASSES = {
    "mobai": MobaiWriter,
    "lengfeng": LengfengWriter,
    "suwan": SuwanWriter,
    "muhouren": MuhourenWriter,
    "jifeng": JifengWriter,
    "lan": LanWriter,
    "cangshan": CangshanWriter,
    "yexingzhe": YexingzheWriter,
    "baimiao": BaimiaoWriter,
    "laobai": LaobaiWriter,
}
