import pool from "../db/database.js";
import admin from "../config/firebase.js";
import { cached } from "../config/redis.js";
import { KEYS, TTL, invalidateAnswers } from "../config/cache.js";

const isId = (v) => /^\d+$/.test(String(v));

export async function getAnswersByQuestion(req, res) {
  try {
    const { id } = req.params;
    if (!isId(id)) return res.status(400).json({ error: "Invalid question id" });

    const data = await cached(KEYS.answers(id), TTL.answers, async () => {
      const result = await pool.query(
        `SELECT a.id, a.body, a.user_id, a.question_id,
                COALESCE(u.username, 'AI Assistant') AS username
         FROM answers a
         LEFT JOIN users u ON a.user_id = u.id
         WHERE a.question_id = $1
         ORDER BY a.id DESC`,
        [id]
      );
      return result.rows;
    });

    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch answers" });
  }
}

export async function createAnswer(req, res) {
  try {
    const { id } = req.params; // question id
    const { body } = req.body;

    if (!isId(id)) return res.status(400).json({ error: "Invalid question id" });
    if (!body) return res.status(400).json({ error: "Answer body required" });

    const questionResult = await pool.query(
      "SELECT user_id, title FROM questions WHERE id = $1",
      [id]
    );
    if (questionResult.rows.length === 0) {
      return res.status(404).json({ error: "Question not found" });
    }
    const { user_id: questionOwnerId, title: questionTitle } = questionResult.rows[0];

    const result = await pool.query(
      `INSERT INTO answers (body, question_id, user_id)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [body, id, req.user.userId]
    );

    await invalidateAnswers(id);

    // notification (never fails the request)
    try {
      if (questionOwnerId !== req.user.userId) {
        const tokenResult = await pool.query(
          "SELECT fcm_token FROM user_tokens WHERE user_id = $1",
          [questionOwnerId]
        );

        if (tokenResult.rows.length > 0) {
          await admin.messaging().send({
            token: tokenResult.rows[0].fcm_token,
            notification: {
              title: "New Answer!",
              body: `Someone answered: "${questionTitle}"`,
            },
          });
          console.log("Notification sent!");
        }
      }
    } catch (notifError) {
      console.error("Notification failed:", notifError);
    }

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create answer" });
  }
}

export async function deleteAnswer(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user.userId;

    if (!isId(id)) return res.status(400).json({ error: "Invalid answer id" });

    const answerResult = await pool.query(
      "SELECT user_id, question_id FROM answers WHERE id = $1",
      [id]
    );

    if (answerResult.rows.length === 0) {
      return res.status(404).json({ error: "Answer not found" });
    }

    const { user_id: ownerId, question_id: questionId } = answerResult.rows[0];

    if (ownerId !== userId) {
      return res.status(401).json({ error: "You can delete only your own answer" });
    }

    await pool.query("DELETE FROM answers WHERE id = $1", [id]);
    await invalidateAnswers(questionId);

    res.json({ message: "Answer deleted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete answer" });
  }
}