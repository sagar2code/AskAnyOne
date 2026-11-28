import OpenAI from "openai";
import pool from "../db/database.js";
import admin from "../config/firebase.js";
import { ensureIndexed, retrieveContext, buildPrompt } from "../config/rag.js";
import { invalidateAnswers } from "../config/cache.js";

const client = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENROUTER_API_KEY,
});

const AI_USER_ID = 0;
let isRunning = false; // stops overlapping runs from double-answering

export async function autoAnswerUnansweredQuestions() {
  if (isRunning) {
    console.log("[auto-answer] previous run still going, skipping");
    return;
  }
  isRunning = true;

  try {
    const waitTime = process.env.AUTO_ANSWER_AFTER || "24 hours";

    const result = await pool.query(
      `SELECT q.id, q.title, q.body, q.image_url, q.user_id
       FROM questions q
       LEFT JOIN answers a ON a.question_id = q.id
       WHERE a.id IS NULL
         AND q.created_at < NOW() - $1::interval`,
      [waitTime]
    );

    console.log(`[auto-answer] ${result.rows.length} question(s) older than ${waitTime} with no answers`);

    for (const question of result.rows) {
      try {
        // 1) make sure this question has an embedding
        await ensureIndexed(question);

        // 2) retrieve similar Q&As
        const docs = await retrieveContext(question.id);
        console.log(
          `[auto-answer] Q${question.id}: ${docs.length} context doc(s)`,
          docs.map((d) => `#${d.id}=${d.score.toFixed(2)}`).join(" ")
        );

        // 3) build prompt (+ image if present)
        const { system, userText } = buildPrompt(question, docs);
        const userContent = question.image_url
          ? [
              { type: "text", text: userText },
              { type: "image_url", image_url: { url: question.image_url } },
            ]
          : userText;

        // 4) ask OpenRouter
        const response = await client.chat.completions.create({
            model: "openrouter/auto",
            max_tokens: 800,
            messages: [
                { role: "system", content: system },
                { role: "user", content: userContent },
            ],
        });

        const aiAnswer = response.choices?.[0]?.message?.content;
        if (!aiAnswer) throw new Error("Empty response from OpenRouter");

        // 5) save the answer
        await pool.query(
          `INSERT INTO answers (body, question_id, user_id) VALUES ($1, $2, $3)`,
          [aiAnswer, question.id, AI_USER_ID]
        );
        await invalidateAnswers(question.id);
        console.log(`[auto-answer] Q${question.id}: answer saved`);

        // 6) notify the owner (failure here must not undo the saved answer)

        
        try {
          const tokenResult = await pool.query(
            "SELECT fcm_token FROM user_tokens WHERE user_id = $1",
            [question.user_id]
          );
          if (tokenResult.rows.length > 0) {
            await admin.messaging().send({
              token: tokenResult.rows[0].fcm_token,
              notification: {
                title: "AI Response",
                body: `Your question "${question.title}" was answered by AI`,
              },
            });
          }
        } catch (notifErr) {
          console.error("[auto-answer] Notification failed:", notifErr.message);
        }
      } catch (err) {
        // one bad question must not kill the whole batch
        console.error(`[auto-answer] Q${question.id} failed:`, err.message);
      }
    }
  } catch (err) {
    console.error("[auto-answer] Run failed:", err);
  } finally {
    isRunning = false;
  }
}