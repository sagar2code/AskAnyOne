import crypto from "crypto";
import pool from "../db/database.js";
import { indexQuestion } from "../config/rag.js";
import { embed, toVector } from "../config/embeddings.js";
import { cached, cacheGet, cacheSet } from "../config/redis.js";
import {
  KEYS, TTL,
  invalidateQuestionLists, invalidateQuestion, invalidateSearch,
} from "../config/cache.js";

const SEARCH_LIMIT = 20;
const MIN_SCORE = 0.2; // cosine similarity cutoff, tune after you try it

const isId = (v) => /^\d+$/.test(String(v));
const normalize = (s) => s.trim().toLowerCase().replace(/\s+/g, " ");
const sha = (s) => crypto.createHash("sha1").update(s).digest("hex");

export async function getAllQuestions(req, res) {
  try {
    const data = await cached(KEYS.allQuestions, TTL.list, async () => {
      const result = await pool.query(
        `SELECT q.id, q.title, q.body, q.image_url, q.user_id, u.username
         FROM questions q
         JOIN users u ON q.user_id = u.id
         ORDER BY q.id DESC`
      );
      return result.rows;
    });
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch questions" });
  }
}

export async function createQuestion(req, res) {
  try {
    const { title, body } = req.body;

    if (!title || !body) {
      return res.status(400).json({ error: "Title and body required" });
    }

    let imageUrl = null;
    if (req.file) imageUrl = req.file.path;

    const result = await pool.query(
      `INSERT INTO questions (title, body, image_url, user_id)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [title, body, imageUrl, req.user.userId]
    );

    const newQuestion = result.rows[0];

    // fire-and-forget. Search cache is cleared only AFTER the embedding exists,
    // otherwise a search in between would cache results without the new question.
    indexQuestion(newQuestion)
      .then(() => invalidateSearch())
      .catch((err) =>
        console.error("[rag] Indexing failed for question", newQuestion.id, "-", err.message)
      );

    await invalidateQuestionLists(req.user.userId);

    res.status(201).json(newQuestion);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create question" });
  }
}

export async function getQuestionById(req, res) {
  try {
    const { id } = req.params;
    if (!isId(id)) return res.status(400).json({ error: "Invalid question id" });

    const question = await cached(KEYS.question(id), TTL.question, async () => {
      const result = await pool.query(
        `SELECT q.id, q.title, q.body, q.image_url, q.user_id, u.username
         FROM questions q
         JOIN users u ON q.user_id = u.id
         WHERE q.id = $1`,
        [id]
      );
      return result.rows[0] ?? null;
    });

    if (!question) return res.status(404).json({ error: "Question not found" });
    res.json(question);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch question" });
  }
}

export async function deleteQuestion(req, res) {
  const { id } = req.params;
  const userId = req.user.userId;

  if (!isId(id)) return res.status(400).json({ error: "Invalid question id" });

  const db = await pool.connect();
  try {
    const questionResult = await db.query(
      "SELECT user_id FROM questions WHERE id = $1",
      [id]
    );

    if (questionResult.rows.length === 0) {
      return res.status(404).json({ error: "Question not found" });
    }

    if (questionResult.rows[0].user_id !== userId) {
      return res.status(401).json({ error: "You can delete only your own question" });
    }

    await db.query("BEGIN");
    await db.query("DELETE FROM question_embeddings WHERE question_id = $1", [id]);
    await db.query("DELETE FROM answers WHERE question_id = $1", [id]);
    await db.query("DELETE FROM questions WHERE id = $1", [id]);
    await db.query("COMMIT");

    await invalidateQuestion(id);
    await invalidateQuestionLists(userId);
    await invalidateSearch();

    res.json({ message: "Question deleted successfully" });
  } catch (err) {
    await db.query("ROLLBACK").catch(() => {});
    console.error(err);
    res.status(500).json({ error: "Failed to delete question" });
  } finally {
    db.release();
  }
}

export async function getMyQuestions(req, res) {
  try {
    const userId = req.user.userId;

    const data = await cached(KEYS.myQuestions(userId), TTL.list, async () => {
      const result = await pool.query(
        `SELECT q.id, q.title, q.body, q.image_url, q.user_id, u.username
         FROM questions q
         JOIN users u ON q.user_id = u.id
         WHERE q.user_id = $1
         ORDER BY q.id DESC`,
        [userId]
      );
      return result.rows;
    });

    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch my questions" });
  }
}

// GET /questions/search?q=...
export async function searchQuestions(req, res) {
  try {
    const raw = typeof req.query.q === "string" ? req.query.q : "";
    const q = normalize(raw);

    if (q.length < 2) return res.status(400).json({ error: "Type at least 2 characters" });
    if (q.length > 300) return res.status(400).json({ error: "Search text too long" });

    const h = sha(q);

    const results = await cached(KEYS.search(h), TTL.search, async () => {
      // the query embedding is cached separately: it costs an API call
      let vec = await cacheGet(KEYS.embedding(h));
      if (!vec) {
        vec = await embed(q);
        await cacheSet(KEYS.embedding(h), vec, TTL.embedding);
      }

      const { rows } = await pool.query(
        `SELECT q.id, q.title, q.body, q.image_url, q.user_id, u.username,
                1 - (e.embedding <=> $1::vector) AS score
         FROM question_embeddings e
         JOIN questions q ON q.id = e.question_id
         JOIN users u ON u.id = q.user_id
         ORDER BY e.embedding <=> $1::vector
         LIMIT $2`,
        [toVector(vec), SEARCH_LIMIT]
      );

      return rows
        .map((r) => ({ ...r, score: Number(r.score) }))
        .filter((r) => r.score >= MIN_SCORE);
    });

    res.json(results);
  } catch (err) {
    console.error("[search]", err);
    res.status(500).json({ error: "Search failed" });
  }
}