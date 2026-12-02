"""Pevné části promptů podle designového systému coverů (module-covers.md).

Sdílí je generátor coveru kurzu i generátor obrázku modulu. LLM rozhoduje jen
o obsahu schématu v blobu (SchemaSpec / ImageSpec); plocha (podklad, kruhy, blob),
styl a negace jsou napevno tady, aby byl image prompt pro všechny obrázky stejný
a výsledky zapadly do série SVG coverů na frontendu.
"""

from collections.abc import Iterable

from agents.image_generator.state import ImageContext, ImageSpec, Tone

# Tóny z module-covers.md (kap. 3). Image modely CSS tokeny neznají, proto hex;
# slovní název je před hexem schválně - image modely drží názvy barev
# mnohem spolehlivěji než hex kódy.
TONE_COLORS: dict[Tone, tuple[str, str]] = {
    "purple": ("soft lavender purple", "#857AD2"),
    "green": ("fresh medium green", "#59AC77"),
    "blue": ("vivid royal blue", "#383BF5"),
    "rose": ("deep rose red", "#B1475C"),
    "orange": ("bright orange", "#F87B1B"),
    "coral": ("warm coral red", "#D86353"),
    "clay": ("earthy clay brown", "#9E6541"),
    "amber": ("golden amber", "#D0901E"),
    "olive": ("olive green", "#80973D"),
    "teal": ("teal", "#26998E"),
    "cyan": ("deep cyan", "#2A90AE"),
    "azure": ("azure blue", "#3781C7"),
    "orchid": ("orchid purple", "#A55FB9"),
    "berry": ("berry magenta", "#B14984"),
    "slate": ("slate blue-gray", "#647386"),
}

# Krytí vrstev plochy (module-covers.md, kap. 2) - nádech a kruh 12 %, obrys 25 %,
# podružné tahy schématu bílá 55 % přes blob.
TINT_ALPHA = 0.12
RING_ALPHA = 0.25
SOFT_WHITE_ALPHA = 0.55

IMAGE_PROMPT_TEMPLATE = (
    "Flat vector cover illustration, wide landscape banner, minimal and clean.\n"
    "Background: one solid very pale {tone_name} tint ({tint_hex}) filling the entire canvas, "
    "no gradient, no texture, no grid, no pattern. Never white, black or dark gray.\n"
    "Decoration: a large solid circle in {circle_hex} partly cropped off the bottom-left corner, "
    "and a large thin outline ring in {ring_hex} partly cropped off the top-right corner. "
    "Nothing else in the background.\n"
    "Center: one organic rounded blob (an irregular soft rounded square, like a smooth pebble), "
    "about 60% of the canvas height, filled with solid {tone_name} ({tone_hex}), "
    "with a soft subtle drop shadow beneath it.\n"
    "Inside the blob, centered with generous padding: a small white line diagram showing how "
    "{mechanism}: {diagram}. Bold uniform strokes, rounded caps and joins, 3 to 6 elements, "
    "readable at thumbnail size.\n"
    "Exactly one element is pure solid white as the focal point: {highlighted_element}. "
    "All other lines are pale translucent white ({soft_hex}). Small nodes are filled with "
    "the blob color and outlined in white.\n"
    "The drawing is a schematic diagram of a mechanism, not an icon, logo, mascot or object.\n"
    "No text, no letters, no numbers, no logos, no people, no 3D, no photorealism, "
    "no other decorations outside the blob and the two circles."
)

# Systémový prompt pro LLM, které vybírá obsah schématu. Proměnné části:
#   intro          - první věta: co se navrhuje (cover kurzu / obrázek modulu)
#   unit           - "kurzu" / "modulu" (co se v něm učí)
#   motif_examples - příklady "ne ikona, ale schéma" pro daný typ
#   extra_rules    - další odrážky KÁNONU specifické pro daný typ
#   tone_rules     - jak se volí tón (u kurzu je daný blokem, u modulu ho volí LLM)
#   tone_step      - krok postupu pro tón (u kurzu prázdný)
SYSTEM_PROMPT_TEMPLATE = (
    "{intro} Plocha obrázku je pevná a neměníš ji: světlý barevný podklad, dva dekorativní "
    "kruhy a uprostřed barevný blob. Ty rozhoduješ pouze o malém bílém schématu uvnitř blobu "
    "- podle něj se pozná téma.\n\n"
    "KÁNON:\n"
    "- Motiv je SCHÉMA, ne ikona. Kreslí se mechanismus toho, co se v {unit} učí, "
    "ne logo, předmět ani maskot tématu. {motif_examples}\n"
    "{extra_rules}"
    "- V blobu je jedna myšlenka, ne dvě: jedno schéma o 3-6 prvcích (uzly, šipky, sloupce, "
    "osy, čáry, bubliny). Žádný další objekt vedle schématu.\n"
    "- Zvýrazní se přesně JEDNA věc - bude plně bílá (jeden bod, jedna cesta, jeden výsledek). "
    "Všechno ostatní je bledé.\n"
    "- {tone_rules}\n"
    "- Cílová skupina určuje úroveň abstrakce: pro začátečníky a mladší publikum jednodušší "
    "schéma s méně prvky, pro pokročilé může být diagram odbornější.\n"
    "- Motiv musí být poznatelný i při šířce 200 px - žádné drobné detaily, žádný text.\n\n"
    "POSTUP:\n"
    "1. Napiš jednou anglickou větou, co se v {unit} učí - mechanismus, ne název.\n"
    "2. Najdi nejjednodušší schéma té věty: co bys nakreslil na tabuli třemi tahy?\n"
    "3. Rozhodni, která jedna věc bude plně bílá.\n"
    "{tone_step}\n"
    "PŘÍKLADY (téma | schéma | zvýrazněné):\n"
    "- Matematika: function curve in axes with a dotted reading line | the point on the curve\n"
    "- Statistika: bar chart of four columns | the tallest column\n"
    "- AI: neural network of 2-3-2 nodes | one lit path through the network\n"
    "- Prompt engineering: speech bubble with prompt lines | sparkle of the answer\n"
    "- Git / verzování: commit graph with a branch merging back | the merge commit\n"
    "- Tabulky / Excel: 3x3 grid of cells | the result cell\n"
    "- Práce se zdroji: nodes linked to a center | the verified source\n"
    "- Prezentace: three slides stacked in a row | the current slide\n"
    "- Kyberbezpečnost: shield with a keyhole | the keyhole\n"
    "- Projektové řízení: three kanban columns with cards | the finished card\n"
    "- Komunikace v týmu: two overlapping speech bubbles | the reply\n"
    "- Jazyk / lingvistika: sentence parse tree | the root node\n\n"
    "Textová pole piš anglicky, stručně a vizuálně konkrétně. Méně je více - žádné "
    "alternativy typu 'coin/tag', vyber jednu věc."
)

# Pravidlo pro tón, když ho volí LLM (obrázek modulu) - tabulka oborů z kap. 3.
TONE_BY_DOMAIN_RULE = (
    "Tón podle oboru: purple = matematika, statistika, exaktní obory; green = AI, data, "
    "práce s modely; blue = vývoj, nástroje, verzování. Ostatní obory dostanou jeden z "
    "volných tónů (rose, orange, coral, clay, amber, olive, teal, cyan, azure, orchid, "
    "berry, slate); příbuzné obory sdílí tón a obor, který už tón má, ho nemění."
)


def render_system_prompt(
    *,
    intro: str,
    unit: str,
    motif_examples: str,
    tone_rules: str,
    choose_tone: bool,
    extra_rules: Iterable[str] = (),
) -> str:
    """Složí výchozí systémový prompt pro výběr obsahu schématu ze sdílené šablony.

    Args:
        intro: Úvodní věta - co se navrhuje (např. "Navrhuješ cover ... kurzu podle ...").
        unit: Slovo v 6. pádě pro "co se v ... učí", např. "kurzu" nebo "modulu".
        motif_examples: Příklady "ne ikona, ale schéma" pro daný typ obrázku.
        tone_rules: Odrážka KÁNONU o tónu (bez "- " na začátku) - jak se tón volí,
            nebo že je daný a LLM ho neurčuje.
        choose_tone: True, pokud tón vybírá LLM (přidá se krok postupu "Vyber tón").
        extra_rules: Další odrážky KÁNONU specifické pro daný typ (bez "- " na začátku).
    """
    return SYSTEM_PROMPT_TEMPLATE.format(
        intro=intro,
        unit=unit,
        motif_examples=motif_examples,
        tone_rules=tone_rules,
        tone_step="4. Vyber tón podle oboru.\n" if choose_tone else "",
        extra_rules="".join(f"- {rule}\n" for rule in extra_rules),
    )


def render_classification(context: ImageContext) -> str:
    """Vrátí blok "ZAŘAZENÍ KURZU (číselníky)" pro user prompt z číselníkových polí kontextu.

    Args:
        context: Kontext s poli subject_name, block_*, target_* (CourseContext / ModuleContext).
    """
    return (
        "ZAŘAZENÍ KURZU (číselníky):\n"
        f"PŘEDMĚT / OBOR: {context.subject_name or '-'}\n"
        f"BLOK: {context.block_name or '-'} - {context.block_description or '-'}\n"
        f"CÍLOVÁ SKUPINA: {context.target_name or '-'} - {context.target_description or '-'}"
    )


def mix_with_white(hex_color: str, alpha: float) -> str:
    """Vrátí hex barvy, která vznikne položením barvy s krytím ``alpha`` na bílý podklad.

    Image modely průhlednost neznají, proto se vrstvy plochy (nádech 12 %, kruh, obrys 25 %)
    i bledé tahy schématu předávají jako výsledné neprůhledné barvy.

    Args:
        hex_color: Barva ve tvaru "#RRGGBB".
        alpha: Krytí barvy 0-1 (0 = čistě bílá, 1 = původní barva).
    """
    channels = (int(hex_color[i : i + 2], 16) for i in (1, 3, 5))
    mixed = (round(255 - (255 - c) * alpha) for c in channels)
    return "#" + "".join(f"{c:02X}" for c in mixed)


def render_image_prompt(spec: ImageSpec) -> str:
    """Dosadí ImageSpec do šablony a vrátí finální prompt pro image model.

    Barvy plochy se dopočítají z tónu podle krytí vrstev v module-covers.md:
    podklad = tón 12 % na bílé, kruh = další vrstva 12 % na podkladu,
    obrys = 25 % na podkladu, bledé tahy = bílá 55 % na tónu blobu.

    Args:
        spec: Obsah schématu vybraný LLM (mechanismus, schéma, zvýrazněný prvek) a tón.
    """
    tone_name, tone_hex = TONE_COLORS[spec.tone]
    # Vrstvy se skládají přes sebe: kruh i obrys leží na nádechu, ne na bílé.
    circle_alpha = 1 - (1 - TINT_ALPHA) * (1 - TINT_ALPHA)
    ring_alpha = 1 - (1 - TINT_ALPHA) * (1 - RING_ALPHA)
    # Bílá 55 % na tónu = tón s krytím 45 % na bílé.
    soft_alpha = 1 - SOFT_WHITE_ALPHA

    # Věta se dosazuje za "showing how", takže bez velkého písmene a koncové tečky.
    mechanism = spec.mechanism.strip().rstrip(".")
    mechanism = mechanism[:1].lower() + mechanism[1:]
    return IMAGE_PROMPT_TEMPLATE.format(
        tone_name=tone_name,
        tone_hex=tone_hex,
        tint_hex=mix_with_white(tone_hex, TINT_ALPHA),
        circle_hex=mix_with_white(tone_hex, circle_alpha),
        ring_hex=mix_with_white(tone_hex, ring_alpha),
        soft_hex=mix_with_white(tone_hex, soft_alpha),
        mechanism=mechanism,
        diagram=spec.diagram.strip().rstrip("."),
        highlighted_element=spec.highlighted_element.strip().rstrip("."),
    )
