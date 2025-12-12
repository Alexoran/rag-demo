import { useState, useRef, useEffect } from "react";
import "./App.css";

interface SourceRef {
  id: string;
  source: string;
  chunkIndex: number;
}

interface Message {
  role: "user" | "assistant";
  text: string;
  sources?: SourceRef[];
}

interface RAGResponse {
  answer: string;
  sources: SourceRef[];
}

// Use relative URL in production (Docker), absolute URL in development
const API_URL = import.meta.env.DEV
  ? "http://localhost:3001/api/rag"
  : "/api/rag";

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const query = input.trim();
    if (!query || loading) return;

    // Add user message
    const userMessage: Message = { role: "user", text: query };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });

      if (!res.ok) {
        throw new Error("Failed to get response");
      }

      const data: RAGResponse = await res.json();

      // Add assistant message
      const assistantMessage: Message = {
        role: "assistant",
        text: data.answer,
        sources: data.sources,
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      const errorMessage: Message = {
        role: "assistant",
        text: "Sorry, something went wrong. Please try again.",
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  }

  return (
    <div className="chat-container">
      <header className="chat-header">
        <h1>RAG Chat</h1>
      </header>

      <main className="chat-messages">
        {messages.length === 0 && (
          <div className="empty-state">
            <p>Ask a question about your documents</p>
          </div>
        )}

        {messages.map((msg, idx) => (
          <div key={idx} className={`message message-${msg.role}`}>
            <div className="message-bubble">
              <p className="message-text">{msg.text}</p>

              {msg.sources && msg.sources.length > 0 && (
                <div className="message-sources">
                  <span className="sources-label">Sources:</span>
                  <ul>
                    {msg.sources.map((src, i) => (
                      <li key={src.id}>
                        [{i + 1}] {src.source} (chunk {src.chunkIndex})
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="message message-assistant">
            <div className="message-bubble">
              <p className="message-text loading-dots">Thinking</p>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </main>

      <form className="chat-input-area" onSubmit={handleSubmit}>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type your question..."
          rows={1}
          disabled={loading}
        />
        <button type="submit" disabled={loading || !input.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}
