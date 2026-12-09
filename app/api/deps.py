from typing import Any
from app.core.config import get_settings
from app.core.logger import logger

_rag_service: Any = None


def get_rag_service() -> Any:
    """Dependency provider for shared RAG service (LangChain or Native)."""
    global _rag_service
    if _rag_service is not None:
        return _rag_service

    settings = get_settings()
    engine = getattr(settings, "RAG_ENGINE", "langchain").lower()

    if engine == "langchain":
        try:
            from app.services.langchain_rag import LangChainRAGService
            logger.info("Injecting LangChainRAGService dependency.")
            _rag_service = LangChainRAGService(settings=settings)
            return _rag_service
        except Exception as e:
            logger.warning(f"Failed to load LangChainRAGService: {e}. Falling back to native RAGService.")

    from app.services.rag_service import RAGService
    logger.info("Injecting native RAGService dependency.")
    _rag_service = RAGService(settings=settings)
    return _rag_service
