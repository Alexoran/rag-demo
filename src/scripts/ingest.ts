import "dotenv/config";
import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import { getEmbeddings } from "../server/embeddings.js";
import { saveStore } from "../server/vectorStore.js";
import { VectorDocument } from "../server/types.js";

const RAW_DIR = "src/data/raw";

async function ingest() {
  const files = readdirSync(RAW_DIR).filter((f) => f.endsWith(".txt"));

  if (files.length === 0) {
    console.log("No .txt files found in", RAW_DIR);
    return;
  }

  console.log(`Found ${files.length} files to ingest...`);

  const contents = files.map((f) =>
    readFileSync(join(RAW_DIR, f), "utf-8").trim()
  );

  console.log("Generating embeddings...");
  const embeddings = await getEmbeddings(contents);

  const documents: VectorDocument[] = files.map((f, i) => ({
    id: f.replace(".txt", ""),
    content: contents[i],
    embedding: embeddings[i],
  }));

  saveStore(documents);
  console.log(`Ingested ${documents.length} documents into vector store.`);
}

ingest().catch(console.error);
