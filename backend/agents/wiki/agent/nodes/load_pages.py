"""Node pro načtení uživatelské dokumentace (wiki.md a uživatelská příručka) z disku."""

import logging
import re
from pathlib import Path

from agents.base.loaders.markdown import MarkdownLoader
from agents.wiki.agent.state import WikiAgentState, WikiPageData

logger = logging.getLogger(__name__)

# Kořen backendu (v kontejneru /code) — load_pages.py je v agents/wiki/agent/nodes/
BACKEND_ROOT = Path(__file__).resolve().parents[4]

# Wiki chat je veřejný, proto se indexuje jen uživatelská dokumentace: wiki.md
# modulů a uživatelská příručka.
# Technická README.md, prompty agentů (prompt.md) ani GitHub wiki (datové modely,
# návrhy) se neindexují.
WIKI_DOCS_DIR = BACKEND_ROOT / "api" / "src"
WIKI_DOCS_PATTERN = "wiki.md"

# Uživatelská příručka pro koncové uživatele (převedená z PDF, kapitoly podle rolí)
USER_GUIDE_PATH = BACKEND_ROOT / "agents" / "wiki" / "docs" / "uzivatelska-prirucka.md"
USER_GUIDE_TITLE = "Uživatelská příručka"

_HEADING_RE = re.compile(r"^#\s+(.+)$", re.MULTILINE)
# Markdown odkaz na jiný .md soubor -> jen jeho text, ať se LLM nedostane k cestám
_MD_LINK_RE = re.compile(r"\[([^\]]+)\]\([^)]*\.md\)")
# Sekce "## Technické detaily" (odkaz na README pro vývojáře) až po další "## " nebo konec
_TECH_SECTION_RE = re.compile(
    r"^##\s+Technické detaily\s*$.*?(?=^##\s|\Z)", re.MULTILINE | re.DOTALL
)


def page_title(content: str, fallback: str) -> str:
    """
    Vrátí nadpis stránky z prvního řádku "# ..." markdownu.

    Args:
        content: Obsah markdown souboru.
        fallback: Název, který se použije, když soubor nadpis nemá (např. název složky modulu).
    """
    match = _HEADING_RE.search(content)
    return match.group(1).strip() if match else fallback


def clean_content(content: str) -> str:
    """
    Připraví wiki.md pro veřejný chat: vynechá sekci "Technické detaily"
    a odkazy na jiné .md soubory nahradí jen jejich textem.
    """
    content = _TECH_SECTION_RE.sub("", content)
    return _MD_LINK_RE.sub(r"\1", content).rstrip() + "\n"


def load_wiki_docs(docs_dir: Path, loader: MarkdownLoader) -> list[WikiPageData]:
    """
    Načte wiki.md všech modulů backendu jako stránky pro wiki chat.

    Args:
        docs_dir: Adresář, ve kterém se rekurzivně hledají soubory wiki.md.
        loader: Loader markdown souborů.
    """
    if not docs_dir.is_dir():
        logger.warning(f"Adresar s wiki dokumentaci {docs_dir} neexistuje")
        return []

    md_files = sorted(docs_dir.rglob(WIKI_DOCS_PATTERN))
    logger.info(f"Nacitam {len(md_files)} wiki.md souboru z {docs_dir}...")

    pages: list[WikiPageData] = []
    for md_file in md_files:
        content = clean_content(loader.load(str(md_file)))
        pages.append(
            WikiPageData(
                title=page_title(content, fallback=md_file.parent.name),
                file_path=str(md_file),
                content=content,
            )
        )
    return pages


def load_user_guide(path: Path, loader: MarkdownLoader) -> list[WikiPageData]:
    """
    Načte uživatelskou příručku jako jednu stránku pro wiki chat.
    """
    if not path.is_file():
        logger.warning(f"Uzivatelska prirucka {path} neexistuje")
        return []

    return [
        WikiPageData(
            title=USER_GUIDE_TITLE,
            file_path=str(path),
            content=loader.load(str(path)),
        )
    ]


def load_pages_node(state: WikiAgentState) -> WikiAgentState:
    """
    Načte wiki.md modulů backendu a uživatelskou příručku do state.
    """
    loader = MarkdownLoader()
    pages = load_wiki_docs(WIKI_DOCS_DIR, loader) + load_user_guide(
        USER_GUIDE_PATH, loader
    )

    return {
        **state,
        "pages": pages,
    }
