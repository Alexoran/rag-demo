# RAG App

A minimal Retrieval-Augmented Generation (RAG) application built with TypeScript. This project demonstrates a complete RAG pipeline: ingesting documents, chunking text, generating embeddings, storing vectors, and answering questions with citations using an LLM.

**100% Offline & Free** - This app runs entirely on your local machine using [Ollama](https://ollama.com). No API keys required, no cloud services, no costs. Your data never leaves your computer.

The app uses a simple JSON file as a vector store (no external database required), making it easy to understand and run locally. It's a great starting point for learning how RAG systems work or for building more sophisticated document Q&A applications.

## Tech Stack

| Layer | Technology |
|-------|------------|
| Backend | Node.js, Express, TypeScript |
| Frontend | React, Vite, TypeScript |
| Embeddings | Ollama `nomic-embed-text` (local) |
| LLM | Ollama `llama3.2:1b` (local, optimized for CPU) |
| PDF Parsing | `pdf-parse` |
| Vector Store | JSON file (cosine similarity search) |
| Containerization | Docker, Docker Compose |

## Quick Start with Docker

The easiest way to run this project is with Docker. Everything is containerized including Ollama.

### Prerequisites

- **Docker** and **Docker Compose** ([install Docker Desktop](https://www.docker.com/products/docker-desktop))

### Run with Docker

```bash
# Clone the repository
git clone <repository-url>
cd rag-app

# Add your documents to src/data/raw/ (supports .txt, .md, .pdf)
cp your-documents/*.pdf src/data/raw/
cp your-documents/*.txt src/data/raw/

# Build and start all services
docker compose up --build
```

This will:
1. Start Ollama container
2. Automatically pull `nomic-embed-text` and `llama3.2:1b` models (~1.6GB download, first time only)
3. Start the backend server
4. Build and start the frontend

**Access the app:** http://localhost:8080

### Docker Services

| Service | Port | Description |
|---------|------|-------------|
| `frontend` | 8080 | React chat UI (nginx) |
| `backend` | 3001 | Express API server |
| `ollama` | 11434 | Ollama LLM server |

### Ingest Documents (Docker)

```bash
# Add documents to src/data/raw/ then run:
docker compose exec backend npx tsx src/scripts/ingest.ts
```

### Stop Docker

```bash
docker compose down
```

### Remove all data (including models)

```bash
docker compose down -v
```

---

## Local Development (without Docker)

### Prerequisites

- **Node.js** v18 or higher
- **Ollama** ([download here](https://ollama.com/download))

### 1. Install Ollama

Download and install Ollama from https://ollama.com/download

After installation, verify it's running:
```bash
ollama --version
```

### 2. Pull the required models

```bash
# Embedding model (768 dimensions, fast)
ollama pull nomic-embed-text

# Chat model (1B parameters, fast on CPU)
ollama pull llama3.2:1b
```

This will download ~1.3GB for llama3.2:1b and ~274MB for nomic-embed-text.

### 3. Clone and install dependencies

```bash
git clone <repository-url>
cd rag-app
npm install
```

### 4. (Optional) Configure environment

The default backend port is 3001. To change it, create a `.env` file:

```bash
PORT=3001
OLLAMA_BASE_URL=http://localhost:11434
```

## Ingesting Documents

Before you can ask questions, you need to ingest some documents.

### Supported File Types

| Format | Extension | Description |
|--------|-----------|-------------|
| Plain Text | `.txt` | Simple text files |
| Markdown | `.md` | Markdown formatted files |
| PDF | `.pdf` | PDF documents (text extraction) |

### 1. Add your documents

Place your files in the `src/data/raw/` directory:

```
src/data/raw/
├── document1.txt
├── notes.md
├── report.pdf
└── guide.pdf
```

### 2. Run the ingestion script

```bash
npm run ingest
```

This will:
- Read all `.txt`, `.md`, and `.pdf` files from `src/data/raw/`
- Extract text from PDFs automatically
- Split text into chunks (~500-1000 characters)
- Generate embeddings for each chunk (via Ollama)
- Save everything to `src/data/vector_store.json`

Example output:
```
Found 3 file(s) to ingest...
  - document1.txt: 5 chunk(s)
  - notes.md: 3 chunk(s)
  - report.pdf: 12 chunk(s)

Total chunks: 20
Generating embeddings...
Saving to vector store...
Ingested 20 chunks into vector store.
```

## Running the App (Local)

**Important:** Make sure Ollama is running before starting the app.

### Option 1: Run both servers together

```bash
npm run dev
```

This starts both the backend and frontend concurrently.

### Option 2: Run servers separately

**Backend** (in one terminal):
```bash
npm run dev:server
```
Runs on `http://localhost:3001`

**Frontend** (in another terminal):
```bash
npm run dev:frontend
```
Runs on `http://localhost:5173`

### Using the App

1. Open `http://localhost:5173` in your browser (or `http://localhost:8080` for Docker)
2. Type a question about your ingested documents
3. The assistant will answer using relevant context and cite sources

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         INGESTION                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│   src/data/raw/*.txt,md,pdf                                     │
│           │                                                     │
│           ▼                                                     │
│   ┌───────────────┐    ┌─────────────┐    ┌──────────────────┐  │
│   │ Read & Chunk  │───▶│ Embed texts │───▶│ vector_store.json│  │
│   │ (PDF extract) │    │   (Ollama)  │    └──────────────────┘  │
│   └───────────────┘    └─────────────┘                          │
│   npm run ingest                                                │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                         RETRIEVAL                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│   User Question                                                 │
│        │                                                        │
│        ▼                                                        │
│   ┌─────────────┐    ┌──────────────────┐    ┌───────────────┐  │
│   │ Embed query │───▶│ Similarity search│───▶│ Top K chunks  │  │
│   │   (Ollama)  │    └──────────────────┘    └───────────────┘  │
│   └─────────────┘                                   │           │
│                                                     ▼           │
│                      ┌──────────────────────────────────────┐   │
│                      │ LLM generates answer with citations  │   │
│                      │              (Ollama)                │   │
│                      └──────────────────────────────────────┘   │
│                                                     │           │
│                                                     ▼           │
│                                              Answer + Sources   │
└─────────────────────────────────────────────────────────────────┘
```

### Key Files

| File | Description |
|------|-------------|
| `src/scripts/ingest.ts` | Document ingestion pipeline |
| `src/server/embeddings.ts` | Ollama embeddings API wrapper |
| `src/server/vectorStore.ts` | JSON-based vector storage with similarity search |
| `src/server/ragRoute.ts` | RAG endpoint (`POST /api/rag`) with Ollama LLM |
| `src/server/index.ts` | Express server entry point |
| `src/frontend/App.tsx` | React chat interface |
| `src/data/vector_store.json` | Stored document chunks with embeddings |
| `docker-compose.yml` | Docker orchestration config |
| `Dockerfile.backend` | Backend container definition |
| `Dockerfile.frontend` | Frontend container definition |

## API Reference

### POST /api/rag

Query the RAG system.

**Request:**
```json
{
  "query": "What is the main topic of the document?"
}
```

**Response:**
```json
{
  "answer": "Based on the documents [1], the main topic is...",
  "sources": [
    { "id": "doc-chunk-0", "source": "doc", "chunkIndex": 0 },
    { "id": "doc-chunk-1", "source": "doc", "chunkIndex": 1 }
  ]
}
```

### GET /health

Health check endpoint.

**Response:**
```json
{ "status": "ok" }
```

## Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start backend and frontend together |
| `npm run dev:server` | Start backend only (port 3001) |
| `npm run dev:frontend` | Start frontend only (port 5173) |
| `npm run ingest` | Ingest documents from `src/data/raw/` |
| `npm run build:frontend` | Build frontend for production |

## Troubleshooting

### "Cannot connect to Ollama"

**Local:**
```bash
# Check if Ollama is running
curl http://localhost:11434/api/tags

# If not running, start it (macOS/Linux)
ollama serve
```

**Docker:**
```bash
# Check Ollama container logs
docker compose logs ollama

# Restart services
docker compose restart
```

### "Model not found"

**Local:**
```bash
ollama pull nomic-embed-text
ollama pull llama3.2:1b
```

**Docker:** The models are pulled automatically on first start. Check logs:
```bash
docker compose logs ollama-init
```

### Slow responses

The first query after starting may be slow as Ollama loads the model into memory. Subsequent queries will be faster. The `llama3.2:1b` model is optimized for CPU performance. For even better performance, use a machine with a GPU.

### PDF extraction issues

If PDF text extraction produces poor results:
- Ensure the PDF contains selectable text (not scanned images)
- For scanned PDFs, use OCR software first to convert to text
- Some complex layouts may not extract cleanly

### Docker build fails

Make sure you have enough disk space (~10GB for images and models).

```bash
# Clean up Docker
docker system prune -a
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3001` | Backend server port |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama API endpoint |

In Docker, `OLLAMA_BASE_URL` is automatically set to `http://ollama:11434`.

## License

MIT
