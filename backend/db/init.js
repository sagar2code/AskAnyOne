import fs from "fs";
import pool from "./database.js";

const schema = fs.readFileSync(new URL("./schema.sql", import.meta.url), "utf8");

export async function initDb(retries = 10) {
  for (let i = 1; i <= retries; i++) {
    try {
      await pool.query(schema);
      console.log("[db] schema ready");
      return;
    } catch (err) {
      console.error(`[db] init attempt ${i}/${retries} failed: ${err.message}`);
      if (i === retries) throw err;
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}