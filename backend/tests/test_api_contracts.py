import asyncio

from app.api.v1.endpoints.health import health_check
from app.api.v1.endpoints.rag import query_rag_pipeline
from app.core.config import Settings
from app.models.schemas import QueryRequest, QueryResponse, SourceChunk


def test_health_endpoint_returns_healthy_status():
    settings = Settings(APP_NAME="DAWN test", APP_ENV="test")
    response = asyncio.run(health_check(settings))

    assert response.status == "ok"
    assert response.app_name == "DAWN test"
    assert response.environment == "test"


def test_rag_query_endpoint_returns_typed_answer():
    class FakeRAGService:
        def answer_query(self, query, top_k):
            return QueryResponse(
                query=query,
                answer="Test answer",
                sources=[SourceChunk(content="Grounding context", metadata={})],
                model_used="test-model",
                total_sources_found=1,
            )

    response = asyncio.run(
        query_rag_pipeline(
            QueryRequest(query="What is DAWN?", top_k=2),
            rag_service=FakeRAGService(),
        )
    )

    assert response.answer == "Test answer"
    assert response.model_used == "test-model"
    assert response.total_sources_found == 1


def test_query_request_rejects_too_short_queries():
    from pydantic import ValidationError

    try:
        QueryRequest(query="x")
    except ValidationError:
        return

    raise AssertionError("A one-character query should be rejected")
