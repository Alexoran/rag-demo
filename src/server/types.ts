export interface Document {
  id: string;
  content: string;
  metadata?: Record<string, unknown>;
}

export interface DocumentChunk {
  id: string;
  text: string;
  metadata: {
    source: string;
    title?: string;
    chunkIndex: number;
  };
}

export interface VectorDocument extends Document {
  embedding: number[];
}

export interface SearchResult {
  document: Document;
  score: number;
}

export interface RAGRequest {
  query: string;
  topK?: number;
}

export interface RAGResponse {
  answer: string;
  sources: Document[];
}
