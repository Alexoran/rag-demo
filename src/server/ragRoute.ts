import { Router } from "express";
import OpenAI from "openai";
import { getEmbedding } from "./embeddings.js";
import { loadStore, search } from "./vectorStore.js";
import { RAGRequest, RAGResponse } from "./types.js";

const router = Router();
const openai = new OpenAI();

router.post("/query", async (req, res) => {
  try {
    const { query, topK = 3 }: RAGRequest = req.body;

    const queryEmbedding = await getEmbedding(query);
    const documents = loadStore();
    const results = search(queryEmbedding, documents, topK);

    const context = results.map((r) => r.document.content).join("\n\n---\n\n");

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `Answer based on the following context. If the answer isn't in the context, say so.\n\nContext:\n${context}`,
        },
        { role: "user", content: query },
      ],
    });

    const response: RAGResponse = {
      answer: completion.choices[0].message.content ?? "",
      sources: results.map((r) => r.document),
    };

    res.json(response);
  } catch (error) {
    console.error("RAG error:", error);
    res.status(500).json({ error: "Failed to process query" });
  }
});

export default router;
