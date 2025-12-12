import { useState } from "react";
import "./App.css";

interface Source {
  id: string;
  content: string;
}

interface RAGResponse {
  answer: string;
  sources: Source[];
}

const API_URL = "http://localhost:3001/api/rag";

export default function App() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<RAGResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch(`${API_URL}/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });

      if (!res.ok) throw new Error("Failed to get response");

      const data: RAGResponse = await res.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app-container">
      <h1 className="app-title">RAG App</h1>

      <form onSubmit={handleSubmit} className="search-form">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask a question..."
          className="search-input"
        />
        <button type="submit" disabled={loading} className="submit-btn">
          {loading ? "Searching..." : "Ask"}
        </button>
      </form>

      {error && <p className="error-message">{error}</p>}

      {result && (
        <div className="result-section">
          <h2 className="result-title">Answer</h2>
          <p className="result-answer">{result.answer}</p>

          {result.sources.length > 0 && (
            <>
              <h3 className="sources-title">Sources</h3>
              <ul className="sources-list">
                {result.sources.map((src) => (
                  <li key={src.id} className="source-item">
                    <span className="source-id">{src.id}</span>: {src.content.slice(0, 100)}...
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
