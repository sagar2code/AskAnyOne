import pool from "../db/database.js";
import { embed, toVector } from "./embeddings.js";

// Embed a question and upsert it into question_embeddings
export async function indexQuestion(q) {
  const vec = await embed(`${q.title}\n\n${q.body}`);
  await pool.query(
    `INSERT INTO question_embeddings (question_id, embedding)
     VALUES ($1, $2::vector)
     ON CONFLICT (question_id) DO UPDATE SET embedding = EXCLUDED.embedding`,
    [q.id, toVector(vec)]
  );
  console.log(`[rag] Indexed question ${q.id} (${vec.length} dims)`);
}

// Safety net: index only if the question has no embedding yet
export async function ensureIndexed(q) {
  const r = await pool.query(
    "SELECT 1 FROM question_embeddings WHERE question_id = $1",
    [q.id]
  );
  if (r.rows.length === 0) await indexQuestion(q);
}

// Similar past questions that have HUMAN answers, plus those answers.
// Reuses the stored embedding of the target question, so no extra API call.
export async function retrieveContext(questionId, k = 4, minScore = 0.35) {
  const similar = await pool.query(
    `SELECT q.id, q.title, q.body,
            1 - (e.embedding <=> me.embedding) AS score
     FROM question_embeddings me
     JOIN question_embeddings e ON e.question_id <> me.question_id
     JOIN questions q ON q.id = e.question_id
     WHERE me.question_id = $1
       AND EXISTS (SELECT 1 FROM answers a
                   WHERE a.question_id = q.id AND a.user_id <> 0)
     ORDER BY e.embedding <=> me.embedding
     LIMIT $2`,
    [questionId, k]
  );

  const docs = [];
  for (const row of similar.rows) {
    const score = Number(row.score);
    if (score < minScore) continue;

    const ans = await pool.query(
      `SELECT body FROM answers
       WHERE question_id = $1 AND user_id <> 0
       ORDER BY id DESC LIMIT 3`,
      [row.id]
    );
    docs.push({ id: row.id, title: row.title, body: row.body, score, answers: ans.rows.map((a) => a.body) });
  }
  return docs;
}

export function buildPrompt(question, docs) {
  const context = docs.length
    ? docs
        .map(
          (d, i) =>
            `[#${i + 1}] Q: ${d.title}\n${d.body}\n` +
            d.answers.map((a) => `A: ${a}`).join("\n")
        )
        .join("\n\n")
    : "No similar past questions found.";

  const system =
    "You are a helpful assistant on AskAnyOne, a Q&A platform for NIT Trichy students. " +
    "Past Q&As from the platform are provided as context. Use them when relevant, " +
    "but don't copy them blindly, and ignore them if they're unrelated. " +
    "If you're not sure about something, say so. Keep the answer clear and concise.";

  const userText =
    `Context:\n${context}\n\n---\nNew question:\n${question.title}\n\n${question.body}`;

  return { system, userText };
}