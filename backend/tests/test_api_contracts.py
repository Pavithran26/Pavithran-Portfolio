import asyncio

from app.api.v1.endpoints.health import health_check
from app.api.v1.endpoints.rag import query_rag_pipeline
from app.core.config import Settings
from app.models.schemas import QueryRequest, QueryResponse, SourceChunk


def test_health_endpoint_returns_healthy_status():
    settings = Settings(APP_NAME="Tobi test", APP_ENV="test")
    response = asyncio.run(health_check(settings))

    assert response.status == "ok"
    assert response.app_name == "Tobi test"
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
            QueryRequest(query="Who is Tobi?", top_k=2),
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


def test_gemini_llm_provider_rest_and_tobi_fallback():
    from app.services.llm import GeminiLLMProvider, TOBI_GREETING

    provider = GeminiLLMProvider(api_key="dummy-key", model="gemini-1.5-flash", timeout_seconds=5.0)
    assert "Tobi" in provider._build_prompt("Who are you?", [SourceChunk(content="Pavithran S is an FDE.", metadata={})])

    def fake_rest_ok(client, model_id, prompt, *, disable_thinking=True):
        return (TOBI_GREETING, None)

    provider._call_rest = fake_rest_ok
    ans = provider.generate_answer("Who are you?", [SourceChunk(content="Bio", metadata={"title": "Bio"})])
    assert "Tobi" in ans

    def fake_rest_timeout(client, model_id, prompt, *, disable_thinking=True):
        return (None, "http_429")

    provider._call_rest = fake_rest_timeout
    greeting_fallback = provider.generate_answer("Who are you?", [SourceChunk(content="Pavithran S works at OWLSure.", metadata={})])
    assert greeting_fallback == TOBI_GREETING

    anime_fallback = provider.generate_answer(
        "What anime has he watched?",
        [SourceChunk(content="- Anime watched: Demon Slayer, Naruto, Attack on Titan.", metadata={})],
    )
    assert "Naruto" in anime_fallback

    apology_fallback = provider.generate_answer(
        "What is his favorite color?",
        [SourceChunk(content="- Current role: Software Engineer", metadata={})],
    )
    assert "sorry" in apology_fallback.lower()
    assert "soon as possible" in apology_fallback.lower()
    assert "fallback(http_429)" in provider.model_name


def test_in_memory_vector_store_handles_dimension_mismatch_with_lexical_ranking():
    from app.models.schemas import DocumentChunk
    from app.services.vector_store import InMemoryVectorStore

    store = InMemoryVectorStore()
    store.add_chunks(
        [
            DocumentChunk(chunk_id="c1", content="Retrieval Question Examples\n- Who is Pavithran?", metadata={}),
            DocumentChunk(chunk_id="c2", content="Core Identity: Pavithran S. works at OWLSure, ValueMomentum.", metadata={}),
        ],
        [
            [0.5] * 4,
            [0.5] * 4,
        ],
    )
    # 8-dim query vector vs 4-dim stored vectors
    hits = store.query(query_embedding=[0.25] * 8, top_k=2, query_text="Who is Pavithran at OWLSure?")
    assert hits[0].content.startswith("Core Identity")
