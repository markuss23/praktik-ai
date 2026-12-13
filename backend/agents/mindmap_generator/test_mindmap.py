import asyncio
from types import SimpleNamespace

import pytest

from agents.mindmap_generator.schemas import MindMap, to_mermaid
from agents.mindmap_generator.service import generate_module_mindmap

MODULE = SimpleNamespace(title="Modul", course=SimpleNamespace(title="Kurz"))


def test_to_mermaid_cleans_unsafe_chars():
    mindmap = MindMap(
        root="Prompt (AI)", branches=[{"label": "[x] {y}", "children": ['"z"', "<>"]}]
    )
    assert to_mermaid(mindmap).splitlines() == [
        "mindmap",
        "  root((Prompt AI))",
        "    x y",
        "      z",
        "      -",
    ]


def test_empty_mindmap_raises(fake_llm):
    fake_llm("agents.mindmap_generator.service").append(
        MindMap(root="Modul", branches=[])
    )
    with pytest.raises(ValueError):
        asyncio.run(generate_module_mindmap(None, MODULE, "obsah"))


def test_returns_mindmap(fake_llm):
    mindmap = MindMap(root="Modul", branches=[{"label": "A", "children": ["b"]}])
    fake_llm("agents.mindmap_generator.service").append(mindmap)
    assert asyncio.run(generate_module_mindmap(None, MODULE, "obsah")) == mindmap
