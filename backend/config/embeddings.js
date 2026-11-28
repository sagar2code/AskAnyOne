import "dotenv/config";
import OpenAI from "openai";

export const EMBED_MODEL = "openai/text-embedding-3-small";
export const EMBED_DIMS = 1536;

const client = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
});

export async function embed(text) {
  const res = await client.embeddings.create({
    model: EMBED_MODEL,
    input: text.slice(0, 6000), // safely under the 8192-token limit
  });

  const vec = res.data?.[0]?.embedding;
  if (!Array.isArray(vec) || vec.length !== EMBED_DIMS) {
    throw new Error(`Bad embedding: expected ${EMBED_DIMS} dims, got ${vec?.length}`);
  }
  return vec;
}

// pgvector expects the string '[0.1,0.2,...]'
export const toVector = (arr) => `[${arr.join(",")}]`;