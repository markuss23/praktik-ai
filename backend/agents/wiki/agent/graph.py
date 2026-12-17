"""LangGraph pro indexování uživatelské dokumentace (wiki.md) do vector store."""

import logging
from langgraph.graph import StateGraph, END

from agents.wiki.agent.state import WikiAgentState
from agents.wiki.agent.nodes import (
    load_pages_node,
    generate_embeddings_node,
)

logger = logging.getLogger(__name__)


def create_graph():
    """Vytváří graf uzlů pro indexování wiki: načtení wiki.md -> embeddingy."""
    logger.info("Vytvářím graf uzlů pro wiki agenta...")
    workflow = StateGraph(WikiAgentState)

    # nodes
    workflow.add_node("load_pages", load_pages_node)
    workflow.add_node("generate_embeddings", generate_embeddings_node)

    # edges
    workflow.set_entry_point("load_pages")
    workflow.add_edge("load_pages", "generate_embeddings")
    workflow.add_edge("generate_embeddings", END)

    return workflow.compile()
