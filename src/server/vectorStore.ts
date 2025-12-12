import { readFileSync, writeFileSync, existsSync } from "fs";
import { VectorDocument, SearchResult } from "./types.js";

const STORE_PATH = "src/data/vector_store.json";

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

export function loadStore(): VectorDocument[] {
  if (!existsSync(STORE_PATH)) return [];
  const data = readFileSync(STORE_PATH, "utf-8");
  return JSON.parse(data);
}

export function saveStore(documents: VectorDocument[]): void {
  writeFileSync(STORE_PATH, JSON.stringify(documents, null, 2));
}

export function search(
  queryEmbedding: number[],
  documents: VectorDocument[],
  topK = 3
): SearchResult[] {
  const scored = documents.map((doc) => ({
    document: { id: doc.id, content: doc.content, metadata: doc.metadata },
    score: cosineSimilarity(queryEmbedding, doc.embedding),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}
