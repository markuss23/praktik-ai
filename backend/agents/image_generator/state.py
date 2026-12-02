from typing import Literal, NotRequired, TypedDict

from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

# ---------- Společný kontext (číselníky kurzu) ----------


class ImageContext(BaseModel):
    """Společná část kontextu pro všechny image generátory.

    Obsahuje zařazení kurzu v číselnících (předmět, blok, cílová skupina),
    podle kterých se volí obor, tón a úroveň abstrakce. Konkrétní agenti
    (kurz, modul) ji rozšiřují o svá vlastní textová pole.
    """

    subject_name: str | None = None
    # Kód bloku (blok.a / blok.b / blok.c) - podle něj se určuje tón coveru kurzu
    block_code: str | None = None
    block_name: str | None = None
    block_description: str | None = None
    target_name: str | None = None
    target_description: str | None = None


# ---------- Specifikace obrázku (structured output z LLM) ----------

# Tóny designového systému coverů (module-covers.md, kap. 3) - klíče COVER_TONES na frontendu.
Tone = Literal[
    "purple",
    "green",
    "blue",
    "rose",
    "orange",
    "coral",
    "clay",
    "amber",
    "olive",
    "teal",
    "cyan",
    "azure",
    "orchid",
    "berry",
    "slate",
]


class SchemaSpec(BaseModel):
    """Obsah schématu v blobu - o tom rozhoduje LLM. Plocha a styl jsou pevné v šabloně."""

    mechanism: str = Field(
        description=(
            "Short English clause (max 12 words) completing 'a diagram showing how ...': "
            "the mechanism that is learned, never the course name or its icon. "
            "Example: 'data are grouped and compared'."
        )
    )
    diagram: str = Field(
        description=(
            "The white line diagram drawn inside the central blob (max 15 words) - "
            "what you would draw on a whiteboard in three strokes. One idea, 3-6 elements, "
            "recognizable at 200 px width. A mechanism, never an icon, logo or object."
        )
    )
    highlighted_element: str = Field(
        description=(
            "The single element of the diagram drawn in pure solid white (max 6 words): "
            "one point, path, node or result. Everything else stays pale."
        )
    )


class ImageSpec(SchemaSpec):
    """Kompletní proměnné části obrázku: schéma + tón.

    U modulu vybírá tón LLM podle oboru; u kurzu se tón doplní v kódu podle bloku
    (LLM pak vrací jen SchemaSpec).
    """

    tone: Tone = Field(
        description=(
            "Color tone by domain: purple = mathematics, statistics, exact sciences; "
            "green = AI, data, working with models; blue = software development, tools, versioning; "
            "for other domains pick one of rose, orange, coral, clay, amber, olive, teal, cyan, "
            "azure, orchid, berry, slate - related domains share the same tone."
        )
    )


# ---------- Výstup generování ----------


class GeneratedImageResult(BaseModel):
    """Výsledek generování obrázku image modelem nastaveným v system_setting."""

    model_name: str
    image_url: str  # data URI "data:<mime>;base64,<data>"
    latency_ms: int


# ---------- State grafu ----------


class ImageGeneratorState(TypedDict):
    """Společný state grafu.

    Konkrétní agenti přidávají jen svůj vstupní identifikátor (course_id / module_id);
    ``context`` plní jejich vlastní load node.
    """

    db: Session
    # Klíč trackeru průběhu (api.src.agents.progress.image_key); None mimo background task
    progress_key: NotRequired[str | None]
    # Vstupní data z DB (CourseContext / ModuleContext)
    context: NotRequired[ImageContext]
    # Proměnné části obrázku vybrané LLM
    image_spec: NotRequired[ImageSpec]
    # Finální prompt (šablona + image_spec)
    image_prompt: NotRequired[str]
    # Vygenerovaný obrázek (model se bere z system_setting, viz generate_image_node)
    result: NotRequired[GeneratedImageResult]
