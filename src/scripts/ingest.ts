import "dotenv/config";
import { readdir, readFile } from "fs/promises";
import { join, basename, extname } from "path";
// @ts-ignore - pdf-parse doesn't have proper types
import pdfParse from "pdf-parse";
import { embedTexts } from "../server/embeddings.js";
import { saveDocuments } from "../server/vectorStore.js";
import { DocumentChunk } from "../server/types.js";

const RAW_DIR = "src/data/raw";
const MIN_CHUNK_SIZE = 500;
const MAX_CHUNK_SIZE = 1000;

/**
 * Chunks text by splitting on double newlines and merging paragraphs
 * into chunks of approximately 500-1000 characters.
 */
function chunkText(text: string, source: string): DocumentChunk[] {
  const paragraphs = text.split(/\n\n+/).filter((p) => p.trim().length > 0);
  const chunks: DocumentChunk[] = [];

  let currentChunk = "";
  let chunkIndex = 0;

  for (const paragraph of paragraphs) {
    const trimmedParagraph = paragraph.trim();

    // If adding this paragraph would exceed MAX_CHUNK_SIZE, save current chunk first
    if (currentChunk.length > 0 && currentChunk.length + trimmedParagraph.length + 2 > MAX_CHUNK_SIZE) {
      chunks.push({
        id: `${source}-chunk-${chunkIndex}`,
        text: currentChunk.trim(),
        metadata: { source, chunkIndex },
      });
      chunkIndex++;
      currentChunk = "";
    }

    // Add paragraph to current chunk
    if (currentChunk.length > 0) {
      currentChunk += "\n\n" + trimmedParagraph;
    } else {
      currentChunk = trimmedParagraph;
    }

    // If current chunk is within target range, save it
    if (currentChunk.length >= MIN_CHUNK_SIZE) {
      chunks.push({
        id: `${source}-chunk-${chunkIndex}`,
        text: currentChunk.trim(),
        metadata: { source, chunkIndex },
      });
      chunkIndex++;
      currentChunk = "";
    }
  }

  // Don't forget the last chunk if there's remaining content
  if (currentChunk.trim().length > 0) {
    chunks.push({
      id: `${source}-chunk-${chunkIndex}`,
      text: currentChunk.trim(),
      metadata: { source, chunkIndex },
    });
  }

  return chunks;
}

async function extractTextFromPdf(filePath: string): Promise<string> {
  const dataBuffer = await readFile(filePath);
  const data = await pdfParse(dataBuffer);
  return data.text;
}

async function ingest() {
  const entries = await readdir(RAW_DIR);
  const files = entries.filter((f) => {
    const ext = extname(f).toLowerCase();
    return ext === ".txt" || ext === ".md" || ext === ".pdf";
  });

  if (files.length === 0) {
    console.log("No .txt, .md, or .pdf files found in", RAW_DIR);
    return;
  }

  console.log(`Found ${files.length} file(s) to ingest...`);

  const allChunks: DocumentChunk[] = [];

  for (const file of files) {
    const filePath = join(RAW_DIR, file);
    const ext = extname(file).toLowerCase();
    const source = basename(file, extname(file));

    let content: string;
    if (ext === ".pdf") {
      content = await extractTextFromPdf(filePath);
    } else {
      content = await readFile(filePath, "utf-8");
    }

    const chunks = chunkText(content, source);
    allChunks.push(...chunks);

    console.log(`  - ${file}: ${chunks.length} chunk(s)`);
  }

  console.log(`\nTotal chunks: ${allChunks.length}`);

  if (allChunks.length === 0) {
    console.log("No chunks to embed.");
    return;
  }

  console.log("Generating embeddings...");
  const chunkTexts = allChunks.map((c) => c.text);
  const embeddings = await embedTexts(chunkTexts);

  console.log("Saving to vector store...");
  saveDocuments(allChunks, embeddings);

  console.log(`Ingested ${allChunks.length} chunks into vector store.`);
}

ingest().catch(console.error);
