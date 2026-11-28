import { cacheDel, cacheDelPattern } from "./redis.js";

export const KEYS = {
  allQuestions: "questions:all",
  myQuestions: (userId) => `questions:my:${userId}`,
  question: (id) => `question:${id}`,
  answers: (qid) => `answers:${qid}`,
  searchPrefix: "search:",
  search: (hash) => `search:${hash}`,
  embedding: (hash) => `emb:${hash}`,
};

// seconds. TTLs are the safety net if an invalidation is ever missed
export const TTL = {
  list: 60,
  question: 300,
  answers: 120,
  search: 600,
  embedding: 86400,
};

export const invalidateQuestionLists = (userId) =>
  cacheDel(KEYS.allQuestions, KEYS.myQuestions(userId));

export const invalidateAnswers = (qid) => cacheDel(KEYS.answers(qid));

export const invalidateQuestion = (qid) =>
  cacheDel(KEYS.question(qid), KEYS.answers(qid));

export const invalidateSearch = () => cacheDelPattern(`${KEYS.searchPrefix}*`);