"""Export kurzu do Excelu ve tvaru struktury aplikace.

List Kurz (údaje + závěrečný test), přehled Moduly a pro každý modul vlastní
list v pořadí, v jakém ho prochází student: údaje → příručka → vstupní test →
procvičování → test modulu, u testů i jejich otázky. Dál Kartičky a Zdroje.
"""

import json
from collections import defaultdict
import re
from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font
from openpyxl.utils import get_column_letter
from sqlalchemy.orm import Session

from agents.embedding_generator.nodes.generate_embeddings import html_to_text
from api import models
from api.authorization import validate_ownership
from api.enums import AssessmentContext
from api.src.common.utils import get_or_404

CELL_LIMIT = 32_767  # max. délka textu v buňce Excelu
MAX_COL_WIDTH = 80

STEPS = {
    AssessmentContext.pretest: (1, "Vstupní test"),
    AssessmentContext.practice: (2, "Procvičování"),
    AssessmentContext.assessment: (3, "Test modulu"),
    AssessmentContext.course_final: (4, "Závěrečný test kurzu"),
}
# Kroky testování v modulu → název sloupce v přehledu Moduly
MODULE_STEPS = {
    ctx: name
    for ctx, (_, name) in STEPS.items()
    if ctx != AssessmentContext.course_final
}
# Klíče settings, které mají vlastní řádek nebo se rozloží na otázky
SHOWN_KEYS = {
    "questions", "pairs", "closed", "open", "topic", "first_question",
    "pass_threshold", "max_attempts",
}  # fmt: skip
FIXED_SHEETS = ("Kurz", "Moduly", "Kartičky", "Zdroje")
SHEET_NAME_MAX = 31  # limit Excelu


def _sheet_name(title: str, used: set[str]) -> str:
    """Název listu z názvu modulu: bez znaků zakázaných Excelem, max. 31 znaků,
    unikátní (Excel nerozlišuje velikost písmen)."""
    base = re.sub(r"[\[\]:*?/\\]", "", title).strip()[:SHEET_NAME_MAX] or "Modul"
    name, n = base, 2
    while name.lower() in used:
        suffix = f" ({n})"
        name, n = base[: SHEET_NAME_MAX - len(suffix)] + suffix, n + 1
    used.add(name.lower())
    return name


def _clip(value):
    if isinstance(value, str) and len(value) > CELL_LIMIT:
        return value[: CELL_LIMIT - 1] + "…"
    return value


def _name(item) -> str | None:
    return f"{item.code} – {item.name}" if item else None


def _names(items) -> str:
    return ", ".join(f"{i.code} – {i.name}" for i in items)


def _yes(value) -> str:
    return "ano" if value else "ne"


def _sheet(wb: Workbook, title: str, header: list[str], rows: list[list]) -> None:
    ws = wb.create_sheet(title)
    ws.append(header)
    for row in rows:
        ws.append([_clip(v) for v in row])
    for cell in ws[1]:
        cell.font = Font(bold=True)
    ws.freeze_panes = "A2"
    for col in ws.columns:
        width = max(len(str(c.value or "").split("\n")[0]) for c in col)
        letter = get_column_letter(col[0].column)
        ws.column_dimensions[letter].width = min(max(width + 2, 10), MAX_COL_WIDTH)
        for c in col[1:]:
            c.alignment = Alignment(wrap_text=True, vertical="top")


def _questions(settings: dict) -> list[dict]:
    """Rozloží settings testu na otázky (jen typy s pevným obsahem; AI typy nic)."""
    rows = []
    # closed_questions: `questions`, pretest: `closed`
    for q in settings.get("questions", []) + settings.get("closed", []):
        options = q.get("options", [])
        index = q.get("correct_index")
        rows.append(
            {
                "question": q.get("question"),
                "options": "\n".join(options),
                "answer": options[index]
                if isinstance(index, int) and index < len(options)
                else None,
            }
        )
    # pretest: otevřená otázka
    if isinstance(open_q := settings.get("open"), dict):
        rows.append(
            {
                "question": open_q.get("question"),
                "answer": open_q.get("example_answer"),
                "keywords": ", ".join(open_q.get("keywords", [])),
            }
        )
    # matching
    for p in settings.get("pairs", []):
        rows.append({"question": p.get("term"), "answer": p.get("definition")})
    # socratic_dialog
    if settings.get("topic") or settings.get("first_question"):
        rows.append(
            {"question": settings.get("first_question"), "topic": settings.get("topic")}
        )
    return rows


def _step_tests(
    assessments: list[models.CourseAssessment], step: AssessmentContext
) -> str | None:
    """Typy testů nastavené v kroku modulu, jeden na řádek."""
    return (
        "\n".join(
            f"{a.assessment_type_code} – {a.assessment_type.name}"
            + ("" if a.is_enabled else " (vypnutý)")
            for a in assessments
            if a.context == step
        )
        or None
    )


def _test_rows(a: models.CourseAssessment) -> list[list]:
    """Blok testu pro list (pole, hodnota): krok + nastavení, pod ním otázky."""
    settings = a.settings or {}
    extra = {k: v for k, v in settings.items() if k not in SHOWN_KEYS}
    rows = [
        [None, None],
        [STEPS[a.context][1], f"{a.assessment_type_code} – {a.assessment_type.name}"],
        ["ID testu", a.course_assessment_id],
        ["Zapnutý", _yes(a.is_enabled)],
        ["Povinný", _yes(a.is_required)],
        ["Práh úspěchu", settings.get("pass_threshold")],
        ["Max. pokusů", settings.get("max_attempts")],
        ["Další parametry", json.dumps(extra, ensure_ascii=False) if extra else None],
    ]
    for n, q in enumerate(_questions(settings), start=1):
        rows.append([f"Otázka {n}", q.get("question")])
        for label, key in (
            ("Možnosti", "options"),
            ("Správná odpověď", "answer"),
            ("Klíčová slova", "keywords"),
            ("Téma dialogu", "topic"),
        ):
            if q.get(key):
                rows.append([label, q[key]])
    # Prázdná nastavení (např. AI typy bez prahu) nevypisujeme
    return [r for r in rows if r[0] is None or r[1] is not None]


def export_course(db: Session, course_id: int, user: models.User) -> tuple[bytes, str]:
    """Vrátí (obsah .xlsx, název souboru) s celou strukturou kurzu."""
    course = get_or_404(
        db, models.Course, course_id, check_active=False, detail="Kurz nenalezen"
    )
    # Vlastník, garant (schvaluje kurzy) a superadmin
    validate_ownership(course, user, "kurz")

    modules = sorted(course.modules, key=lambda m: m.module_id)
    # Testy podle modulu (None = závěrečný test kurzu), v pořadí kroků studenta.
    # Course.assessments nefiltruje is_active.
    tests: dict[int | None, list[models.CourseAssessment]] = defaultdict(list)
    for a in sorted(
        (a for a in course.assessments if a.is_active),
        key=lambda a: (STEPS[a.context][0], a.course_assessment_id),
    ):
        tests[a.module_id].append(a)

    wb = Workbook()

    _sheet(
        wb,
        "Kurz",
        ["Pole", "Hodnota"],
        [
            ["ID", course.course_id],
            ["Název", course.title],
            ["Popis", course.description],
            ["Stav", course.status.value],
            ["Publikován", _yes(course.is_published)],
            ["Autor", course.owner.display_name or course.owner.email],
            ["Obtížnost", course.difficulty.value],
            ["Délka (min)", course.duration_minutes],
            ["Počet modulů", len(modules)],
            ["Blok", _name(course.course_block)],
            ["Cílová skupina", _name(course.course_target)],
            ["Úroveň", _name(course.course_level)],
            ["EQF úroveň", _name(course.course_eqf_level)],
            ["Typ kurzu", _name(course.course_type)],
            ["Povinnost", _name(course.course_requirement)],
            ["Obor", _name(course.course_subject)],
            ["Průřezové obory", _names(course.cross_subject_list)],
            ["KRAUU kompetence", _names(course.krauu_competence_list)],
            ["Bloomova taxonomie", _names(course.bloom_level_list)],
        ]
        + [row for a in tests[None] for row in _test_rows(a)],
    )

    _sheet(
        wb,
        "Moduly",
        [
            "ID modulu",
            "Název",
            "Perex",
            "Neurovědní principy",
            "KRAUU",
            "Bloom",
            "Podcast",
            "Myšlenková mapa",
            "Kartičky",
            *MODULE_STEPS.values(),
        ],
        [
            [
                m.module_id,
                m.title,
                m.perex,
                _names(m.neuro_principle_list),
                _names(m.krauu_competence_list),
                _names(m.bloom_level_list),
                _yes(m.podcast_path),
                _yes(m.mindmap),
                _yes(m.flashcards),
                *(_step_tests(tests[m.module_id], step) for step in MODULE_STEPS),
            ]
            for m in modules
        ],
    )

    # Každý modul vlastní list: údaje → příručka po odstavcích → testy s otázkami
    used = {n.lower() for n in FIXED_SHEETS}
    for m in modules:
        rows = [
            ["ID modulu", m.module_id],
            ["Název", m.title],
            ["Perex", m.perex],
            ["Neurovědní principy", _names(m.neuro_principle_list)],
            ["KRAUU", _names(m.krauu_competence_list)],
            ["Bloom", _names(m.bloom_level_list)],
        ]
        for b in m.learn_blocks:
            rows += [[None, None], ["Příručka", b.title]]
            # Obsah je HTML z editoru → prostý text, odstavec = řádek
            lines = html_to_text(b.content).splitlines()
            rows += [[None, line] for line in lines if line.strip()]
        rows += [row for a in tests[m.module_id] for row in _test_rows(a)]
        _sheet(wb, _sheet_name(m.title, used), ["Pole", "Hodnota"], rows)

    _sheet(
        wb,
        "Kartičky",
        ["Modul", "Otázka", "Odpověď"],
        [
            [m.title, c.get("question"), c.get("answer")]
            for m in modules
            for c in (m.flashcards or {}).get("cards", [])
        ],
    )

    _sheet(
        wb,
        "Zdroje",
        ["Typ", "Název / URL"],
        [["soubor", f.filename] for f in course.files]
        + [["odkaz", link.url] for link in course.links],
    )

    del wb["Sheet"]  # výchozí prázdný list
    buffer = BytesIO()
    wb.save(buffer)
    return buffer.getvalue(), f"Kurz - {course.title}.xlsx"
