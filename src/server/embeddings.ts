const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
const EMBEDDING_MODEL = "nomic-embed-text";

interface OllamaEmbeddingResponse {
  embedding: number[];
}

/**
 * Generates an embedding for a single text using Ollama.
 */
async function embedSingle(text: string): Promise<number[]> {
  const response = await fetch(`${OLLAMA_BASE_URL}/api/embeddings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: EMBEDDING_MODEL,
      prompt: text,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Ollama embeddings API error: ${response.status} ${errorText}`);
  }

  const data = (await response.json()) as OllamaEmbeddingResponse;
  return data.embedding;
}

/**
 * Generates embeddings for multiple texts.
 * Ollama does not support batching, so we send one request per text.
 * @param texts - Array of text strings to embed
 * @returns Array of embedding vectors in the same order as input texts
 */
export async function embedTexts(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) {
    return [];
  }

  try {
    const embeddings = await Promise.all(texts.map((text) => embedSingle(text)));
    return embeddings;
  } catch (error) {
    if (error instanceof TypeError && (error as Error).message.includes("fetch")) {
      throw new Error(
        "Cannot connect to Ollama. Make sure Ollama is running at " +
        `${OLLAMA_BASE_URL} and the model '${EMBEDDING_MODEL}' is pulled.\n` +
        "Run: ollama pull nomic-embed-text"
      );
    }
    console.error("Ollama embeddings API error:", error);
    throw error;
  }
}

/**
 * Generates an embedding for a single query string.
 * @param query - The query text to embed
 * @returns A single embedding vector
 */
export async function embedQuery(query: string): Promise<number[]> {
  const [embedding] = await embedTexts([query]);
  return embedding;
}
