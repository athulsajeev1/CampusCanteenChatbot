import os
import logging
from typing import List, Dict, Any
from pypdf import PdfReader
import chromadb
import google.generativeai as genai
from app.core.config import settings

logger = logging.getLogger(__name__)

class RAGEngine:
    def __init__(self):
        self.persist_dir = settings.CHROMA_PERSIST_DIR
        self.docs_dir = settings.DOCUMENTS_DIR
        self.collection_name = "canteen_faq"
        self._client = None
        self._collection = None
        
        # Ensure documents directory exists
        os.makedirs(self.docs_dir, exist_ok=True)

    @property
    def client(self):
        if self._client is None:
            self._client = chromadb.PersistentClient(path=self.persist_dir)
        return self._client

    @property
    def collection(self):
        if self._collection is None:
            self._collection = self.client.get_or_create_collection(
                name=self.collection_name
            )
        return self._collection

    def is_gemini_active(self) -> bool:
        """Verify if a valid Gemini API key is configured."""
        return bool(
            settings.GEMINI_API_KEY 
            and settings.GEMINI_API_KEY != "YOUR_GEMINI_API_KEY"
            and settings.GEMINI_API_KEY != ""
        )

    def get_embedding(self, text: str) -> List[float]:
        """Generate embedding using Google's text-embedding-004 model."""
        if not self.is_gemini_active():
            # Return dummy embedding if API key is not active
            return [0.0] * 768

        try:
            genai.configure(api_key=settings.GEMINI_API_KEY)
            response = genai.embed_content(
                model="models/text-embedding-004",
                content=text,
                task_type="retrieval_document"
            )
            return response["embedding"]
        except Exception as e:
            logger.error(f"Failed to fetch embedding from Gemini: {str(e)}")
            return [0.0] * 768

    def extract_text_from_pdf(self, file_path: str) -> str:
        """Read and extract all text from a PDF document."""
        try:
            reader = PdfReader(file_path)
            text = ""
            for page in reader.pages:
                page_text = page.extract_text()
                if page_text:
                    text += page_text + "\n"
            return text
        except Exception as e:
            logger.error(f"Error reading PDF {file_path}: {str(e)}")
            return ""

    def chunk_text(self, text: str, chunk_size: int = 500, overlap: int = 100) -> List[str]:
        """Split text into smaller, overlapping chunks."""
        chunks = []
        words = text.split()
        current_chunk = []
        current_len = 0
        
        for word in words:
            current_chunk.append(word)
            current_len += len(word) + 1
            if current_len >= chunk_size:
                chunks.append(" ".join(current_chunk))
                # slide window back for overlap
                overlap_words = current_chunk[-max(1, int(overlap / 6)):]
                current_chunk = overlap_words
                current_len = sum(len(w) + 1 for w in overlap_words)
                
        if current_chunk:
            chunks.append(" ".join(current_chunk))
            
        return chunks

    def ingest_documents(self) -> None:
        """Scan documents directory, extract, chunk, and index PDFs in ChromaDB."""
        if not os.path.exists(self.docs_dir):
            logger.warning(f"Documents directory {self.docs_dir} does not exist.")
            return

        pdf_files = [f for f in os.listdir(self.docs_dir) if f.endswith(".pdf")]
        if not pdf_files:
            logger.info("No PDF files found to ingest.")
            return

        logger.info(f"Ingesting {len(pdf_files)} PDF files...")
        
        for filename in pdf_files:
            file_path = os.path.join(self.docs_dir, filename)
            doc_text = self.extract_text_from_pdf(file_path)
            
            if not doc_text.strip():
                logger.warning(f"Empty text in PDF: {filename}")
                continue
                
            chunks = self.chunk_text(doc_text)
            logger.info(f"Split {filename} into {len(chunks)} chunks.")
            
            for i, chunk in enumerate(chunks):
                chunk_id = f"{filename}_chunk_{i}"
                embedding = self.get_embedding(chunk)
                
                self.collection.upsert(
                    ids=[chunk_id],
                    embeddings=[embedding],
                    documents=[chunk],
                    metadatas=[{"source": filename, "chunk_index": i}]
                )
                
        logger.info("PDF ingestion and indexing complete.")

    def search_faq(self, query: str, limit: int = 3) -> str:
        """
        Search vector database for top matching context.
        If Gemini key is not configured, performs a smart keyword fallback search.
        """
        # Fallback keyword match if no active Gemini API key
        if not self.is_gemini_active():
            logger.warning("Gemini API key is inactive. Performing keyword-fallback search.")
            return self._keyword_fallback_search(query)

        try:
            query_embedding = self.get_embedding(query)
            results = self.collection.query(
                query_embeddings=[query_embedding],
                n_results=limit
            )
            
            documents = results.get("documents", [[]])[0]
            if not documents:
                return "No matching guidelines found."
                
            return "\n\n".join(documents)
        except Exception as e:
            logger.error(f"Vector search failed: {str(e)}")
            return self._keyword_fallback_search(query)

    def _keyword_fallback_search(self, query: str) -> str:
        """
        Fallback keyword search to retrieve local rule highlights
        when no Gemini key is active.
        """
        q = query.lower()
        
        rules_highlights = {
            "hours": "Canteen Opening Hours: Monday to Saturday: 09:00 AM to 09:00 PM. Sunday: Closed.",
            "refund": "Refund Policy: Cancellation is permitted up to 15 minutes before the scheduled slot. Refund credits are added to the student wallet balance within 24 hours.",
            "time": "Pre-booking: Pre-booking slots open 24 hours in advance and close 15 minutes prior to the slot start time.",
            "rules": "Canteen Code of Conduct: Students must display their pre-booking confirmation message or QR code at the counter. Food not collected within 20 minutes of slot expiry is returned to inventory without refund.",
            "policy": "Food Policy: Fresh ingredients are sourced daily. Diet categories (Veg, Vegan, Gluten-Free) are marked on the menu cards."
        }
        
        matches = []
        for key, value in rules_highlights.items():
            if key in q:
                matches.append(value)
                
        if matches:
            return "\n\n".join(matches)
            
        return "Canteen Regulations: Operating hours are 08:30 AM to 05:00 PM, Mon-Fri. Cancellations must be made at least 15 minutes before the pickup slot."

rag_engine = RAGEngine()
