import { Express, Request, Response } from "express";
import { embedQuery } from "./embeddings.js";
import { similaritySearch, StoredVector } from "./vectorStore.js";

const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
const LLM_MODEL = "llama3.2:1b";
const TOP_K = 4;

interface RAGRequestBody {
  query: string;
}

interface RAGResponseBody {
  answer: string;
  sources: Array<{
    id: string;
    source: string;
    chunkIndex: number;
  }>;
}

interface OllamaChatResponse {
  message: {
    role: string;
    content: string;
  };
}

/**
 * Builds a numbered context section from retrieved chunks.
 */
function buildContext(chunks: StoredVector[]): string {
  return chunks
    .map((chunk, i) => {
      const num = i + 1;
      return `[${num}] Source: ${chunk.metadata.source}, chunk ${chunk.metadata.chunkIndex}\n${chunk.text}`;
    })
    .join("\n\n");
}

/**
 * Builds the system prompt with context and instructions.
 */
function buildSystemPrompt(context: string): string {
  return `You are a helpful assistant that answers questions based on the provided context.

Context:
${context}

Instructions:
- Answer the user's question using only the above context where possible.
- If the answer is not in the context, say that you don't know or that it's not covered in the provided documents.
- When you use information from a specific chunk, add reference markers like [1], [2] in your answer to cite the source.
- Be concise and accurate.`;
}

/**
 * Calls Ollama chat API with the given messages.
 */
async function callOllamaChat(
  systemPrompt: string,
  userMessage: string
): Promise<string> {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: LLM_MODEL,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      stream: false,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Ollama chat API error: ${response.status} ${errorText}`);
  }

  const data = (await response.json()) as OllamaChatResponse;
  return data.message?.content ?? "";
}

/**
 * Registers the RAG route on the Express app.
 */
export function registerRagRoute(app: Express): void {
  app.post("/api/rag", async (req: Request, res: Response) => {
    try {
      const { query } = req.body as RAGRequestBody;

      if (!query || typeof query !== "string") {
        res.status(400).json({ error: "Missing or invalid 'query' field" });
        return;
      }

      // Get query embedding
      const queryEmbedding = await embedQuery(query);

      // Retrieve similar chunks
      const chunks = await similaritySearch(queryEmbedding, TOP_K);

      if (chunks.length === 0) {
        res.json({
          answer: "I don't have any documents to search through. Please ingest some documents first.",
          sources: [],
        } as RAGResponseBody);
        return;
      }

      // Build prompt
      const context = buildContext(chunks);
      const systemPrompt = buildSystemPrompt(context);

      // Call LLM
      const answer = await callOllamaChat(systemPrompt, query);

      // Build response
      const response: RAGResponseBody = {
        answer,
        sources: chunks.map((chunk) => ({
          id: chunk.id,
          source: chunk.metadata.source,
          chunkIndex: chunk.metadata.chunkIndex,
        })),
      };

      res.json(response);
    } catch (error) {
      if (error instanceof TypeError && (error as Error).message.includes("fetch")) {
        console.error("Cannot connect to Ollama:", error);
        res.status(500).json({
          error: `Cannot connect to Ollama. Make sure Ollama is running at ${OLLAMA_BASE_URL}`
        });
        return;
      }
      console.error("RAG endpoint error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });
}
