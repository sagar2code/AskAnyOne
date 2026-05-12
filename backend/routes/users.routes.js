import express from "express";
import { updateFcmToken } from "../controllers/users.controllers.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/fcm-token", authMiddleware, updateFcmToken);

export default router;