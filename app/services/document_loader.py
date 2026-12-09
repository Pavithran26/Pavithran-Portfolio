import re
import uuid
from datetime import datetime, timezone
from typing import List, Dict, Any
from app.models.schemas import DocumentChunk
from app.core.logger import logger


class DocumentProcessor:
    """Handles text chunking, normalization, and document metadata extraction."""

    def __init__(self, chunk_size: int = 500, chunk_overlap: int = 50):
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap

    def split_text(self, text: str) -> List[str]:
        """
        Recursively splits text into chunks respecting semantic boundaries:
        paragraphs -> lines -> sentences -> words.
        """
        # Normalize carriage returns and excessive whitespace
        text = text.replace("\r\n", "\n").replace("\r", "\n").strip()
        if not text:
            return []

        if len(text) <= self.chunk_size:
            return [text]

        separators = ["\n\n", "\n", ". ", " ", ""]
        return self._recursive_split(text, separators)

    def _find_separator(self, text: str, separators: List[str]):
        """Returns (separator, remaining_separators) for the first match in text."""
        for i, s in enumerate(separators):
            if s == "" or s in text:
                return s, separators[i + 1:]
        return separators[-1], []

    def _collect_splits(self, text: str, separator: str) -> List[str]:
        """Splits text and filters empty strings."""
        parts = text.split(separator) if separator else list(text)
        return [s for s in parts if s]

    def _merge_pieces(self, pieces: List[str], separator: str, new_separators: List[str]) -> List[str]:
        """Merges split pieces into chunks respecting chunk_size and overlap."""
        final_chunks: List[str] = []
        current_chunk = ""

        for piece in pieces:
            candidate = (current_chunk + separator + piece).strip() if current_chunk else piece.strip()
            if len(candidate) <= self.chunk_size:
                current_chunk = candidate
                continue

            if current_chunk:
                final_chunks.append(current_chunk)
                overlap = current_chunk[-self.chunk_overlap:].strip() if self.chunk_overlap > 0 and len(current_chunk) > self.chunk_overlap else ""
                current_chunk = (overlap + " " + piece).strip() if overlap else piece
            elif new_separators:
                final_chunks.extend(self._recursive_split(piece, new_separators))
            else:
                final_chunks.append(piece)

        if current_chunk:
            final_chunks.append(current_chunk)
        return final_chunks

    def _recursive_split(self, text: str, separators: List[str]) -> List[str]:
        separator, new_separators = self._find_separator(text, separators)
        pieces = self._collect_splits(text, separator)
        chunks = self._merge_pieces(pieces, separator, new_separators)
        return [c.strip() for c in chunks if c.strip()]

    def process_document(
        self,
        content: str,
        title: str = "Untitled",
        metadata: Dict[str, Any] = None,
        doc_id: str = None
    ) -> List[DocumentChunk]:
        """Splits document content and wraps into structured DocumentChunk models."""
        doc_id = doc_id or str(uuid.uuid4())
        metadata = metadata or {}
        raw_chunks = self.split_text(content)
        total_chunks = len(raw_chunks)
        now_iso = datetime.now(timezone.utc).isoformat()

        chunks: List[DocumentChunk] = []
        for idx, chunk_text in enumerate(raw_chunks):
            chunk_metadata = {
                **metadata,
                "doc_id": doc_id,
                "title": title,
                "chunk_index": idx,
                "total_chunks": total_chunks,
                "created_at": now_iso,
            }
            chunk_id = f"{doc_id}_{idx}"
            chunks.append(
                DocumentChunk(
                    chunk_id=chunk_id,
                    content=chunk_text,
                    metadata=chunk_metadata,
                )
            )

        logger.info(f"Processed document '{title}' ({doc_id}) into {len(chunks)} chunks.")
        return chunks
