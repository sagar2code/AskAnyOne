import dotenv from "dotenv";
dotenv.config();  // .config() is a method provided by the dotenv library  to read the .env and load everything to process.env
//process.env is a Node.js object that stores environment variables as key-value pairs, allowing your application to access configuration values like API keys, database URLs, and secrets.
import express from "express"
import cors from "cors"
import authroutes from "./routes/auth.routes.js"
import questionRoutes from "./routes/question.routes.js"
import userRoutes from "./routes/users.routes.js"
import "./config/redis.js";


import cron from "node-cron";
import { autoAnswerUnansweredQuestions } from "./controllers/ai.controllers.js";

const app =express() // app is the main Express application object that represents your web server
app.use(cors())
app.use(express.json())
//> **Routers in Express are modules that group related API routes together and direct incoming HTTP requests to the appropriate handler functions.**


app.use("/users", userRoutes) 
app.use("/auth",authroutes )
app.use("/questions", questionRoutes)


const PORT = process.env.PORT || 5000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});


// runs every hour
cron.schedule("0 * * * *", () => {
    autoAnswerUnansweredQuestions();
});

import pool from "./db/database.js";

pool.query("SELECT NOW()", (err, res) => {
  if (err) {
    console.error("DB connection failed", err);
  } else {
    console.log("DB connected at:", res.rows[0].now);
  }
});