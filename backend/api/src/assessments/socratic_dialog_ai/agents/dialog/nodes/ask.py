import re
from pathlib import Path

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

from api.src.assessments.socratic_dialog_ai.agents.dialog.state import DialogState
from agents.base.llm import create_chat_llm, get_llm_config


PROMPT_KEY = "socratic_dialog_ai"
PROMPT = (Path(__file__).parent.parent / "prompt.md").read_text(encoding="utf-8")

# Úroveň odpovědi -> násobek max_step. AI vybírá úroveň, číslo počítá kód
# (volné číslo by AI táhla ke středu škály).
LEVEL_FACTOR = {0: -1, 1: 0, 2: 0.5, 3: 1}


def ask(state: DialogState):
    if state.get("error"):
        return {}

    cfg = get_llm_config(state["db"], PROMPT_KEY)
    llm = create_chat_llm(cfg.model, agent=cfg.key, temperature=None)

    if state["must_end"]:
        ending = "Toto byla poslední odpověď studenta — napiš KONEC."
    elif state["can_end"]:
        ending = "Rozhovor smíš ukončit (KONEC), pokud je téma promyšlené."
    else:
        ending = "Rozhovor ještě NESMÍŠ ukončit — polož další otázku."

    # Kontext jako první zpráva studenta, pak historie: AI otázka / odpověď studenta...
    messages = [
        SystemMessage(content=PROMPT + state.get("ai_style", "")),
        HumanMessage(
            content=(
                f"TÉMA: {state['topic']}\n\nVÝUKOVÝ TEXT:\n{state['learn_content']}"
            )
        ),
    ]
    for turn in state["turns"]:
        cls = AIMessage if turn["role"] == "assistant" else HumanMessage
        messages.append(cls(content=turn["content"]))
    messages[-1] = HumanMessage(content=f"{messages[-1].content}\n\n[{ending}]")

    response = llm.invoke(messages)
    level, question = _parse(response.text)
    return {
        "delta": int(LEVEL_FACTOR[level] * state["max_step"]),
        "question": question,
    }


def _clean(line: str) -> str:
    """Bez markdownu (`**`, `#`) a okrajových mezer — AI výstup občas ozdobí."""
    return line.replace("*", "").lstrip("#").strip()


def _parse(raw: str) -> tuple[int, str | None]:
    """'ÚROVEŇ: <0-3>' + 'OTÁZKA: ...' (může být víceřádková) nebo 'KONEC'.
    Nečitelná úroveň -> 1 (delta 0); chybí OTÁZKA i KONEC -> otázka je zbytek
    textu bez řádku ÚROVEŇ (hodnocení student nesmí vidět)."""
    level, question, ended, rest = 1, [], False, []
    for line in map(_clean, raw.strip().splitlines()):
        upper = line.upper()
        if upper.startswith("ÚROVEŇ:"):
            # "2", "2.", "2 (popis)" -> 2; "7" nebo "10" -> nečitelné
            m = re.match(r"\s*([0-3])(?!\d)", line.split(":", 1)[1])
            if m:
                level = int(m.group(1))
        elif upper.startswith("OTÁZKA:"):
            question = [line.split(":", 1)[1].strip()]
        elif upper.rstrip(".!") == "KONEC":
            ended = True
        elif question:
            question.append(line)
        else:
            rest.append(line)
    if question:
        return level, " ".join(q for q in question if q)
    if ended:
        return level, None
    return level, " ".join(r for r in rest if r)


if __name__ == "__main__":
    assert _parse("ÚROVEŇ: 3\nOTÁZKA: Proč\nzrovna to?") == (3, "Proč zrovna to?")
    assert _parse("ÚROVEŇ: 0\nKONEC") == (0, None)
    assert _parse("ÚROVEŇ: 7\nOTÁZKA: A?") == (1, "A?")
    assert _parse("Jen otázka?") == (1, "Jen otázka?")
    assert _parse("ÚROVEŇ: 2\nProč?") == (2, "Proč?")
    assert _parse("ÚROVEŇ: 3\nKONEC.") == (3, None)
    assert _parse("**ÚROVEŇ:** 3\n**KONEC**") == (3, None)
    assert _parse("**ÚROVEŇ:** 2.\n**OTÁZKA:** A?") == (2, "A?")
    assert _parse("ÚROVEŇ: 10\nOTÁZKA: A?") == (1, "A?")
    assert [int(LEVEL_FACTOR[x] * 50) for x in range(4)] == [-50, 0, 25, 50]
    print("ok")
