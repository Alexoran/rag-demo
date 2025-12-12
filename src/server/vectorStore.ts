import { readFile, writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";
import { DocumentChunk } from "./types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const STORE_PATH = resolve(__dirname, "../data/vector_store.json");

/**
 * Represents a document chunk with its embedding stored in the vector store.
 */
export interface StoredVector {
  id: string;
  text: string;
  metadata: {
    source: string;
    title?: string;
    chunkIndex: number;
  };
  embedding: number[];
}

/**
 * Computes cosine similarity between two vectors.
 * @returns A value between -1 and 1, where 1 means identical direction.
 */
function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  const magnitude = Math.sqrt(normA) * Math.sqrt(normB);
  if (magnitude === 0) return 0;

  return dot / magnitude;
}

/**
 * Loads all stored vectors from the JSON file.
 * @returns Array of stored vectors, or empty array if file doesn't exist.
 */
export async function loadAll(): Promise<StoredVector[]> {
  if (!existsSync(STORE_PATH)) {
    return [];
  }

  try {
    const data = await readFile(STORE_PATH, "utf-8");
    return JSON.parse(data) as StoredVector[];
  } catch (error) {
    console.error("Error loading vector store:", error);
    return [];
  }
}

/**
 * Saves all vectors to the JSON file.
 * Creates the directory if it doesn't exist.
 */
export async function saveAll(vectors: StoredVector[]): Promise<void> {
  const dir = dirname(STORE_PATH);

  if (!existsSync(dir)) {
    await mkdir(dir, { recursive: true });
  }

  await writeFile(STORE_PATH, JSON.stringify(vectors, null, 2), "utf-8");
}

/**
 * Saves document chunks with their embeddings to the vector store.
 * Appends to existing data if the store already contains vectors.
 */
export async function saveDocuments(
  chunks: DocumentChunk[],
  embeddings: number[][]
): Promise<void> {
  if (chunks.length !== embeddings.length) {
    throw new Error(
      `Mismatch: ${chunks.length} chunks but ${embeddings.length} embeddings`
    );
  }

  const existing = await loadAll();

  const newVectors: StoredVector[] = chunks.map((chunk, i) => ({
    id: chunk.id,
    text: chunk.text,
    metadata: chunk.metadata,
    embedding: embeddings[i],
  }));

  // Create a map for deduplication by ID (new vectors overwrite old ones)
  const vectorMap = new Map<string, StoredVector>();

  for (const vec of existing) {
    vectorMap.set(vec.id, vec);
  }

  for (const vec of newVectors) {
    vectorMap.set(vec.id, vec);
  }

  const merged = Array.from(vectorMap.values());
  await saveAll(merged);
}

/**
 * Performs similarity search against the vector store.
 * @param queryEmbedding - The embedding vector to search with
 * @param k - Number of top results to return
 * @returns Top k most similar stored vectors, sorted by similarity descending
 */
export async function similaritySearch(
  queryEmbedding: number[],
  k: number
): Promise<StoredVector[]> {
  const vectors = await loadAll();

  if (vectors.length === 0) {
    return [];
  }

  const scored = vectors.map((vec) => ({
    vector: vec,
    score: cosineSimilarity(queryEmbedding, vec.embedding),
  }));

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, k).map((s) => s.vector);
}
