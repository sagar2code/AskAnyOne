import "dotenv/config";
import express from "express";
import cors from "cors";
import cron from "node-cron";

import authroutes from "./routes/auth.routes.js";
import questionRoutes from "./routes/question.routes.js";
import userRoutes from "./routes/users.routes.js";
import "./config/redis.js";
import pool from "./db/database.js";
import { initDb } from "./db/init.js";
import { autoAnswerUnansweredQuestions } from "./controllers/ai.controllers.js";

const app = express();
app.use(cors());
app.use(express.json());

// Railway healthcheck: must return 200 and must not redirect
app.get("/health", (req, res) => res.status(200).json({ status: "ok" }));

app.get("/health/db", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ db: "ok" });
  } catch {
    res.status(503).json({ db: "down" });
  }
});

app.use("/users", userRoutes);
app.use("/auth", authroutes);
app.use("/questions", questionRoutes);

const PORT = process.env.PORT || 5001;

async function start() {
  await initDb();

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });

  // default: every hour. Override with AUTO_ANSWER_CRON for testing
  cron.schedule(process.env.AUTO_ANSWER_CRON || "0 * * * *", () => {
    autoAnswerUnansweredQuestions();
  });
}

start().catch((err) => {
  console.error("Startup failed:", err);
  process.exit(1);
});