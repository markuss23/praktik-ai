"""Části promptu pro cover kurzu (číselníky, tón, user prompt); kánon a šablona jsou v prompt_template."""

from agents.image_generator.course.state import CourseContext
from agents.image_generator.prompt_template import (
    render_classification,
    render_system_prompt,
)
from agents.image_generator.state import ImageContext, Tone

SETTING_KEY = "image_generator_prompt"

# Tón coveru kurzu podle bloku - stejná mapa jako BLOCK_TONES v CourseIconCard.tsx
# (module-covers.md, kap. 8), aby generovaný cover seděl k dlaždicím na kartách.
BLOCK_TONES: dict[str, Tone] = {
    "blok.a": "green",  # Kontext
    "blok.b": "purple",  # Transformace
    "blok.c": "blue",  # Aplikace
}
FALLBACK_TONE: Tone = "rose"

DEFAULT_PROMPT = render_system_prompt(
    intro="Navrhuješ cover (obrázek karty) pro vzdělávací kurz podle pevného designového systému.",
    unit="kurzu",
    motif_examples=(
        "Cover pro Git není logo Gitu, ale graf větví. "
        "Cover pro AI není robot, ale síť s prosvícenou cestou."
    ),
    extra_rules=[
        (
            "Cover je čtvercový a na kartě kurzu se zobrazuje jako malá ikona (80 px) - "
            "schéma vol co nejjednodušší, s 3-4 výraznými prvky."
        ),
        (
            "KRAUU KOMPETENCE říkají, jakou činnost učitele kurz rozvíjí - využij je pro volbu "
            "mechanismu a schématu, nikdy je nekresli doslova (žádný text, žádné kódy)."
        ),
    ],
    tone_rules=(
        "Barvu neurčuješ - tón coveru kurzu je daný blokem kurzu. Soustřeď se jen na schéma; "
        "obor (PŘEDMĚT / OBOR) ti pomůže najít mechanismus, texty kurzu jsou až druhotné."
    ),
)


def render_user_prompt(context: CourseContext) -> str:
    """Sestaví user zprávu pro LLM z textů kurzu, jeho zařazení v číselnících a KRAUU kompetencí.

    Args:
        context: Kontext kurzu načtený z DB.
    """
    krauu_lines = "\n".join(f"- {line}" for line in context.krauu_competences) or "-"
    return (
        f"KURZ: {context.title}\n"
        f"POPIS: {context.description or '-'}\n"
        f"SHRNUTÍ: {context.summary or '-'}\n\n"
        f"{render_classification(context)}\n\n"
        f"KRAUU KOMPETENCE (co kurz u učitele rozvíjí):\n{krauu_lines}"
    )


def resolve_course_tone(context: ImageContext) -> Tone:
    """Vrátí tón coveru kurzu podle kódu bloku; kurz bez bloku (nebo s neznámým) dostane FALLBACK_TONE.

    Args:
        context: Kontext kurzu s polem block_code.
    """
    return BLOCK_TONES.get(context.block_code or "", FALLBACK_TONE)
