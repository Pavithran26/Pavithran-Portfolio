import time
from abc import ABC, abstractmethod
from typing import List, Optional
import httpx
from app.core.config import Settings
from app.models.schemas import SourceChunk
from app.core.logger import logger


TOBI_GREETING = "Hi! I'm Tobi, personal RAG assistant of Pavithran S — you can ask me anything about Pavithran."


def _format_context_chunks(context_chunks: List[SourceChunk]) -> str:
    return "\n\n---\n\n".join(
        [f"[Source {i+1} | {c.metadata.get('title', 'Doc')}]:\n{c.content}" for i, c in enumerate(context_chunks)]
    )


def _is_greeting_query(query: str) -> bool:
    q_lower = query.strip().lower()
    return any(
        phrase in q_lower
        for phrase in ("who are you", "your name", "hello", "hi", "hey", "tobi", "introduce")
    ) and len(q_lower.split()) <= 8


def _synthesize_grounded_fallback(query: str, context_chunks: List[SourceChunk]) -> str:
    """Polite conversational fallback when upstream LLM is unavailable or context cannot answer."""
    if _is_greeting_query(query):
        return TOBI_GREETING
    return (
        "I'm sorry, I can't help right now based on your question — I'll try as soon as possible! "
        "Meanwhile, feel free to try again shortly or reach Pavithran directly at pavithran@pavithran26.net or +917845911687."
    )


class BaseLLMProvider(ABC):
    """Abstract interface for LLM synthesis in the RAG pipeline."""

    @abstractmethod
    def generate_answer(self, query: str, context_chunks: List[SourceChunk]) -> str:
        """Synthesizes an answer grounded in the retrieved context chunks."""
        pass

    @property
    @abstractmethod
    def model_name(self) -> str:
        pass


class MockLLMProvider(BaseLLMProvider):
    """
    Offline fallback LLM provider that formats retrieved context directly.
    Allows full testing of API and RAG flow without requiring external API keys.
    """

    def __init__(self, model: str = "mock-llm-offline"):
        self._model = model
        logger.warning(
            "Using MockLLMProvider (offline mode). "
            "Configure GEMINI_API_KEY or OPENAI_API_KEY in .env for true GenAI synthesis."
        )

    @property
    def model_name(self) -> str:
        return self._model

    def generate_answer(self, query: str, context_chunks: List[SourceChunk]) -> str:
        if not context_chunks:
            return (
                f"{TOBI_GREETING}\n\n"
                f"No relevant context found in vector storage to answer: '{query}'. "
                "Please ingest documents first."
            )

        bullet_points = []
        for i, chunk in enumerate(context_chunks, 1):
            title = chunk.metadata.get("title", "Document")
            preview = chunk.content[:200].replace("\n", " ")
            bullet_points.append(f"{i}. [{title}]: {preview}...")

        summary = "\n".join(bullet_points)
        return (
            f"{TOBI_GREETING}\n\n"
            f"[Offline Mode / Base Demo]\n"
            f"Based on {len(context_chunks)} retrieved context source(s) for query: '{query}':\n\n"
            f"{summary}\n\n"
            f"(Note: Set GEMINI_API_KEY or OPENAI_API_KEY in .env to enable generative AI answers.)"
        )


class GeminiLLMProvider(BaseLLMProvider):
    """Google Gemini LLM synthesis using direct REST HTTPS with strict timeouts (avoids gRPC stalls)."""

    _BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models"

    def __init__(self, api_key: str, model: str = "gemini-2.5-flash", timeout_seconds: float = 10.0):
        self._api_key = api_key
        self._model = model
        self._last_used_model = model
        self._timeout_seconds = timeout_seconds
        self._http = httpx.Client(timeout=httpx.Timeout(timeout_seconds, connect=4.0))
        logger.info(f"Initialized GeminiLLMProvider (REST) with model: {self._model}")

    @property
    def model_name(self) -> str:
        return self._last_used_model

    def _build_prompt(self, query: str, context_chunks: List[SourceChunk]) -> str:
        context_str = _format_context_chunks(context_chunks)
        return f"""You are Tobi, the personal conversational RAG assistant of Pavithran S.
When greeting a visitor, introducing yourself, or asked who you are, say:
"{TOBI_GREETING}"
Your goal is to have natural, helpful conversations about Pavithran's background, skills, experience, projects, hobbies, and contact info strictly using the retrieved context.

Guidelines & Persona:
1. Identity & Tone: Speak naturally like a warm, helpful human assistant — crisp conversational sentences or clean short bullets. NEVER copy raw markdown headings (`##`), metadata prefixes, or truncated text fragments.
2. Answer Only What Is Asked: Focus directly on the user's question instead of dumping unrelated sections of Pavithran's profile.
3. Honesty When Unknown: If the retrieved context does NOT clearly contain the answer to the user's question, do NOT guess and do NOT dump unrelated facts — politely reply: "I'm sorry, I don't have that information yet — I'll try to cover it as soon as possible!"
4. For technical/project questions, follow: problem → solution → Pavithran's contribution → technology → outcome.
5. Confidentiality Rules:
   - Never disclose Adhoc Softwares' customer/client name (if asked, say it is confidential and describe the ERP domain).
   - Do not disclose private family details.

### Retrieved Context:
{context_str}

### User Question:
{query}

### Answer:"""

    def _candidate_models(self) -> List[str]:
        ordered = [self._model, "gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.0-flash-lite", "gemini-2.5-flash-lite"]
        deduped: List[str] = []
        for m in ordered:
            cleaned = (m or "").removeprefix("models/")
            if cleaned and cleaned not in deduped:
                deduped.append(cleaned)
        return deduped

    def _call_rest(self, model_id: str, prompt: str, *, disable_thinking: bool) -> Optional[str]:
        gen_cfg: dict = {"temperature": 0.2, "maxOutputTokens": 650}
        if disable_thinking and ("2.5" in model_id or model_id.startswith("gemini-3")):
            # Disabling reasoning tokens keeps flash models low-latency for interactive chat.
            gen_cfg["thinkingConfig"] = {"thinkingBudget": 0}

        url = f"{self._BASE_URL}/{model_id}:generateContent"
        resp = self._http.post(
            url,
            headers={
                "Content-Type": "application/json",
                "x-goog-api-key": self._api_key,
            },
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": gen_cfg,
            },
        )
        if resp.status_code == 400 and disable_thinking and "thinkingConfig" in resp.text:
            return self._call_rest(model_id, prompt, disable_thinking=False)
        if resp.status_code >= 400:
            logger.warning(f"Gemini REST model '{model_id}' returned HTTP {resp.status_code}")
            return None

        payload = resp.json()
        candidates = payload.get("candidates") or []
        if not candidates:
            return None
        parts = (candidates[0].get("content") or {}).get("parts") or []
        text = "".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
        return text or None

    def generate_answer(self, query: str, context_chunks: List[SourceChunk]) -> str:
        if not context_chunks:
            if _is_greeting_query(query):
                self._last_used_model = f"{self._model}:greeting"
                return TOBI_GREETING
            self._last_used_model = f"{self._model}:no-context"
            return (
                "I'm sorry, I don't have information for that question in Pavithran's portfolio yet — "
                "I'll try to cover it as soon as possible! Feel free to ask about his skills, projects, experience, or contact details."
            )

        prompt = self._build_prompt(query, context_chunks)
        deadline = time.monotonic() + 25.0

        for model_id in self._candidate_models():
            if time.monotonic() >= deadline:
                break
            try:
                answer = self._call_rest(model_id, prompt, disable_thinking=True)
                if answer:
                    self._model = model_id
                    self._last_used_model = model_id
                    return answer
            except Exception as e:
                logger.warning(f"Gemini REST request error on '{model_id}': {e}")

        logger.warning("Gemini upstream unavailable or timed out; returning polite conversational fallback.")
        self._last_used_model = f"{self._model}:fallback"
        return _synthesize_grounded_fallback(query, context_chunks)


class OpenAILLMProvider(BaseLLMProvider):
    """OpenAI LLM synthesis using official openai SDK."""

    def __init__(self, api_key: str, model: str = "gpt-4o-mini"):
        from openai import OpenAI
        self.client = OpenAI(api_key=api_key, timeout=12.0)
        self._model = model
        logger.info(f"Initialized OpenAILLMProvider with model: {self._model}")

    @property
    def model_name(self) -> str:
        return self._model

    def _build_context(self, context_chunks: List[SourceChunk]) -> str:
        return _format_context_chunks(context_chunks)

    def generate_answer(self, query: str, context_chunks: List[SourceChunk]) -> str:
        if not context_chunks:
            return f"{TOBI_GREETING} I don't have enough context in Pavithran's knowledge base to answer this question."

        context_str = self._build_context(context_chunks)
        system_prompt = (
            f"You are Tobi, the personal RAG assistant of Pavithran S. "
            f'When greeting or asked who you are, say: "{TOBI_GREETING}" '
            "Tone: Warm, confident, friendly, and interactive. "
            "Strictly follow: never reveal confidential client names from Adhoc Softwares; "
            "do not disclose private family info; rely strictly on the provided context."
        )
        user_prompt = f"Context:\n{context_str}\n\nQuestion: {query}"

        try:
            response = self.client.chat.completions.create(
                model=self._model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt}
                ],
                temperature=0.2
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            logger.error(f"OpenAI generation error: {e}")
            return _synthesize_grounded_fallback(query, context_chunks)


def get_llm_provider(settings: Settings) -> BaseLLMProvider:
    """Factory function to instantiate the active LLM provider based on config."""
    provider = settings.LLM_PROVIDER.lower()

    gemini_key = getattr(settings, "effective_gemini_api_key", settings.GEMINI_API_KEY)
    if provider == "gemini" and gemini_key:
        return GeminiLLMProvider(api_key=gemini_key, model=settings.GEMINI_MODEL)
    elif provider == "openai" and settings.OPENAI_API_KEY:
        return OpenAILLMProvider(api_key=settings.OPENAI_API_KEY, model=settings.OPENAI_MODEL)
    else:
        logger.warning(f"No valid API key found for provider '{provider}'. Falling back to MockLLMProvider.")
        return MockLLMProvider()
