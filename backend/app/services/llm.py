import re
import time
from abc import ABC, abstractmethod
from typing import Dict, List, Optional, Tuple
import httpx
from app.core.config import Settings
from app.models.schemas import SourceChunk
from app.core.logger import logger


TOBI_GREETING = "Hi! I'm Tobi, personal RAG assistant of Pavithran S — you can ask me anything about Pavithran."
APOLOGY_FALLBACK = (
    "I'm sorry, I can't help right now based on your question — I'll try as soon as possible! "
    "Meanwhile, feel free to ask about Pavithran's work, projects, skills, interests, or reach him at pavithran@pavithran26.net or +917845911687."
)


def _format_context_chunks(context_chunks: List[SourceChunk]) -> str:
    return "\n\n---\n\n".join(
        [f"[Source {i+1} | {c.metadata.get('title', 'Doc')}]:\n{c.content}" for i, c in enumerate(context_chunks)]
    )


def _is_greeting_query(query: str) -> bool:
    q_lower = query.strip().lower()
    return any(
        phrase in q_lower
        for phrase in ("who are you", "your name", "hello", "hi", "hey", "tobi", "introduce")
    ) and len(q_lower.split()) <= 8 and "why" not in q_lower


def _extract_clean_facts(context_chunks: List[SourceChunk]) -> List[Tuple[str, str]]:
    """Extracts clean (section, fact_line) pairs while dropping clipped mid-word chunk prefixes."""
    facts: List[Tuple[str, str]] = []
    seen = set()
    for chunk in context_chunks:
        text = chunk.content.replace("\r\n", "\n").strip()
        # Split inline '## Heading' markers onto separate lines so clean lines parse uniformly.
        text = re.sub(r"\s+(#{2,3}\s+)", r"\n\1", text)
        current_section = "Profile"
        for idx, raw_line in enumerate(text.splitlines()):
            line = raw_line.strip()
            if not line:
                continue
            if line.startswith("#"):
                current_section = line.lstrip("#").strip()
                continue
            # Drop clipped mid-sentence/mid-word opening fragments from chunk overlap.
            if idx == 0 and not line.startswith("-") and line[0].islower():
                continue
            clean = line.lstrip("-").strip()
            if len(clean) < 8 or "retrieval question examples" in current_section.lower():
                continue
            if clean not in seen:
                seen.add(clean)
                facts.append((current_section, clean))
    return facts


def _synthesize_grounded_fallback(query: str, context_chunks: List[SourceChunk]) -> str:
    """Conversational synthesis from retrieved chunks when upstream LLM fails, or polite apology if out of scope."""
    if _is_greeting_query(query):
        return TOBI_GREETING

    if not context_chunks:
        return APOLOGY_FALLBACK

    q_lower = query.lower()
    facts = _extract_clean_facts(context_chunks)
    if not facts:
        return APOLOGY_FALLBACK

    # Map natural questions to focused conversational slices rather than dumping raw chunks.
    topic_Matchers = [
        (("anime", "animes"), lambda s, l: l.lower().startswith("anime watched:")),
        (("movie", "movies", "series", "show", "shows"), lambda s, l: l.lower().startswith("movies & series watched:")),
        (("game", "games", "gaming", "play"), lambda s, l: l.lower().startswith("games played:")),
        (("food", "eat", "curd", "buttermilk", "diet"), lambda s, l: l.lower().startswith("food preferences:")),
        (("nature", "follow", "follows", "inspiration", "apj", "kalam sir", "vallalar", "ramalinga"), lambda s, l: "apj" in l.lower() or "vallalar" in l.lower() or l.lower().startswith("nature & inspirations:")),
        (("fan", "fandom", "celebrity"), lambda s, l: "fandom stance:" in l.lower() or "apj" in l.lower() or "tobi" in s.lower()),
        (("like", "likes", "hobby", "hobbies", "enjoy", "free time", "interest", "interests", "pudikum"), lambda s, l: any(k in l.lower() for k in ("hobbies:", "games played:", "anime watched:", "movies & series watched:", "nature & inspirations:", "food preferences:", "leetcode:"))),
        (("contact", "email", "mail", "mobile", "phone", "whatsapp", "number", "reach", "hire"), lambda s, l: any(k in l.lower() for k in ("email:", "mobile", "github:", "linkedin:", "portfolio:"))),
        (("tobi", "naruto"), lambda s, l: "naruto" in l.lower() or "about tobi" in s.lower()),
        (("sattam", "law", "legal"), lambda s, l: "sattam" in s.lower() or "tamil nadu" in l.lower()),
        (("clansure",), lambda s, l: "clansure" in s.lower()),
        (("gt companion", "companion"), lambda s, l: "gt companion" in s.lower()),
        (("prismiq", "mission possible"), lambda s, l: "prismiq" in s.lower() or "mission possible" in s.lower()),
        (("kalam 2025", "hackathon", "achievement", "award"), lambda s, l: "achievements" in s.lower() or "kalam 2025" in l.lower()),
        (("cert", "certificate", "certificates", "certification", "certifications", "anthropic", "training"), lambda s, l: "certifications" in s.lower() or "anthropic" in l.lower() or "internship studio" in l.lower()),
        (("work", "owlsure", "adhoc", "company", "experience", "role", "job", "fde"), lambda s, l: any(k in s.lower() for k in ("experience", "owlsure", "adhoc", "core identity")) or any(k in l.lower() for k in ("current role:", "current organization:", "personal engineering identity:", "period:", "worked on"))),
        (("education", "college", "school", "degree", "ngp", "psg"), lambda s, l: "education" in s.lower() or any(k in l.lower() for k in ("college", "school"))),
        (("skill", "skills", "stack", "tech", "language", "languages"), lambda s, l: "skills" in s.lower() or l.lower().startswith("languages spoken:")),
    ]

    matched_lines: List[str] = []
    matched_any_intent = False
    for triggers, predicate in topic_Matchers:
        if any(t in q_lower for t in triggers):
            matched_any_intent = True
            for sec, line in facts:
                if predicate(sec, line) and line not in matched_lines:
                    matched_lines.append(line)

    if matched_lines:
        if len(matched_lines) == 1:
            return matched_lines[0]
        bullets = "\n".join(f"- {item}" for item in matched_lines[:6])
        return f"Here are the details from Pavithran's profile:\n\n{bullets}"

    # If the question was not matched cleanly to any known topic, apologize cleanly instead of dumping unrelated chunks.
    if not matched_any_intent:
        return APOLOGY_FALLBACK
    return APOLOGY_FALLBACK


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

    def _call_rest(self, client: httpx.Client, model_id: str, prompt: str, *, disable_thinking: bool) -> Tuple[Optional[str], Optional[str]]:
        gen_cfg: dict = {"temperature": 0.2, "maxOutputTokens": 650}
        if disable_thinking and ("2.5" in model_id or model_id.startswith("gemini-3")):
            # Disabling reasoning tokens keeps flash models low-latency for interactive chat.
            gen_cfg["thinkingConfig"] = {"thinkingBudget": 0}

        url = f"{self._BASE_URL}/{model_id}:generateContent"
        resp = client.post(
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
            return self._call_rest(client, model_id, prompt, disable_thinking=False)
        if resp.status_code >= 400:
            logger.warning(f"Gemini REST model '{model_id}' returned HTTP {resp.status_code}")
            return None, f"http_{resp.status_code}"

        payload = resp.json()
        candidates = payload.get("candidates") or []
        if not candidates:
            return None, "empty_candidates"
        parts = (candidates[0].get("content") or {}).get("parts") or []
        text = "".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
        return (text, None) if text else (None, "empty_text")

    def generate_answer(self, query: str, context_chunks: List[SourceChunk]) -> str:
        if not context_chunks:
            if _is_greeting_query(query):
                self._last_used_model = f"{self._model}:greeting"
                return TOBI_GREETING
            self._last_used_model = f"{self._model}:no-context"
            return APOLOGY_FALLBACK

        prompt = self._build_prompt(query, context_chunks)
        deadline = time.monotonic() + 25.0
        last_reason = "unknown"

        with httpx.Client(timeout=httpx.Timeout(self._timeout_seconds, connect=4.0)) as client:
            for model_id in self._candidate_models():
                if time.monotonic() >= deadline:
                    last_reason = "deadline"
                    break
                try:
                    answer, reason = self._call_rest(client, model_id, prompt, disable_thinking=True)
                    if answer:
                        self._model = model_id
                        self._last_used_model = model_id
                        return answer
                    if reason:
                        last_reason = reason
                except Exception as e:
                    last_reason = type(e).__name__
                    logger.warning(f"Gemini REST request error on '{model_id}': {e}")

        logger.warning(f"Gemini upstream unavailable ({last_reason}); returning conversational fallback.")
        self._last_used_model = f"{self._model}:fallback({last_reason})"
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
