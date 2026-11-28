# conftest.py – shared pytest fixtures for ai-service tests
import sys, types

# Ensure stubs are always applied before any app module is imported
def _ensure_stub(name, **attrs):
    if name not in sys.modules:
        mod = types.ModuleType(name)
        for k, v in attrs.items():
            setattr(mod, k, v)
        sys.modules[name] = mod

_ensure_stub("insightface")
_ensure_stub("insightface.app", FaceAnalysis=None)

