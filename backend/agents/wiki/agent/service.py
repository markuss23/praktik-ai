from dataclasses import dataclass

from agents.wiki.agent.graph import create_graph


@dataclass
class WikiSyncResult:
    pages_processed: int


async def sync_wiki() -> "WikiSyncResult":
    """Znovu zaindexuje uživatelskou dokumentaci (wiki.md modulů backendu) pro wiki chat."""
    return await WikiAgentService().sync()


class WikiAgentService:
    """Service pro indexování wiki.md pomocí LangGraph."""

    async def sync(self) -> WikiSyncResult:
        """Sestaví a spustí graf, vrátí statistiky indexace."""
        app = create_graph()

        result = await app.ainvoke({"pages": []})

        return WikiSyncResult(pages_processed=len(result.get("pages", [])))
