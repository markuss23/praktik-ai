import logging
from collections.abc import Callable

from langchain_core.messages import HumanMessage, SystemMessage

from agents.base.llm import create_chat_llm, get_llm_config
from agents.image_generator.prompt_template import render_image_prompt
from agents.image_generator.state import (
    ImageContext,
    ImageGeneratorState,
    ImageSpec,
    SchemaSpec,
    Tone,
)
from api.src.agents.progress import set_progress

logger = logging.getLogger(__name__)

DEFAULT_MODEL = "claude-sonnet-5"

# Node vracející aktualizovaný state (stejná signatura jako ostatní nody grafu).
BuildPromptNode = Callable[[ImageGeneratorState], ImageGeneratorState]


def make_build_prompt_node(
    *,
    setting_key: str,
    default_prompt: str,
    render_user_prompt: Callable[[ImageContext], str],
    label: str,
    resolve_tone: Callable[[ImageContext], Tone] | None = None,
) -> BuildPromptNode:
    """Vytvoří node pro sestavení image promptu: LLM vybere obsah schématu, kód ho dosadí do šablony.

    Společná logika (načtení LLM konfigurace, structured output, render šablony) je tady;
    konkrétní agent dodá jen klíč nastavení, výchozí systémový prompt a formát user promptu.
    Tón buď vybírá LLM (ImageSpec), nebo ho určí kód přes ``resolve_tone`` - pak LLM
    vrací jen SchemaSpec a tón se doplní z kontextu.

    Args:
        setting_key: Klíč v tabulce system_setting (model + systémový prompt).
        default_prompt: Výchozí systémový prompt, pokud nastavení v DB chybí.
        render_user_prompt: Funkce, která z načteného kontextu (CourseContext / ModuleContext)
            vytvoří text user zprávy pro LLM.
        label: Krátký popis kontextu do logů, např. "kurzu" nebo "modulu".
        resolve_tone: Funkce, která z kontextu určí tón (např. cover kurzu podle bloku);
            None = tón vybírá LLM podle oboru.
    """
    spec_model: type[SchemaSpec] = ImageSpec if resolve_tone is None else SchemaSpec

    def build_prompt_node(state: ImageGeneratorState) -> ImageGeneratorState:
        logger.info(f"Sestavuji specifikaci obrázku z kontextu {label}...")
        set_progress(
            state.get("progress_key"),
            step=2,
            label="Sestavení promptu (AI)",
        )

        context: ImageContext | None = state.get("context")
        db = state["db"]

        if context is None:
            raise ValueError("context is not available in state")

        cfg = get_llm_config(
            db,
            setting_key,
            default_model=DEFAULT_MODEL,
            default_prompt=default_prompt,
        )
        llm = create_chat_llm(cfg.model, agent=cfg.key).with_structured_output(
            spec_model
        )

        messages = [
            SystemMessage(content=cfg.prompt),
            HumanMessage(content=render_user_prompt(context)),
        ]

        spec: SchemaSpec = llm.invoke(messages)
        image_spec = (
            spec
            if isinstance(spec, ImageSpec)
            else ImageSpec(**spec.model_dump(), tone=resolve_tone(context))
        )

        state["image_spec"] = image_spec
        state["image_prompt"] = render_image_prompt(image_spec)

        logger.debug(f"Image spec: {image_spec.model_dump()}")
        logger.debug(f"Image prompt:\n{state['image_prompt']}")

        return state

    return build_prompt_node
