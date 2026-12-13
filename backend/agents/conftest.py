"""Sdílený mock LLM pro unit testy agentů (bez sítě a bez DB)."""

from types import SimpleNamespace

import pytest


@pytest.fixture
def fake_llm(monkeypatch):
    """Patchne `get_llm_config` a `create_chat_llm` v modulu agenta.

    Použití: `outputs = fake_llm("agents.x.service")`, pak do `outputs` vlož výstupy
    `ainvoke` v pořadí volání. Výjimka v seznamu se vyhodí místo výstupu.
    `outputs.messages` drží zprávy každého volání.
    """

    class Outputs(list):
        messages: list

    def _patch(module: str) -> Outputs:
        outputs = Outputs()
        outputs.messages = []

        class FakeLLM:
            def with_structured_output(self, *args, **kwargs):
                return self

            async def ainvoke(self, messages):
                outputs.messages.append(messages)
                result = outputs.pop(0)
                if isinstance(result, Exception):
                    raise result
                return result

        cfg = SimpleNamespace(model="test", key="test", prompt="DB prompt")
        monkeypatch.setattr(f"{module}.get_llm_config", lambda db, key: cfg)
        monkeypatch.setattr(f"{module}.create_chat_llm", lambda *a, **k: FakeLLM())
        return outputs

    return _patch
