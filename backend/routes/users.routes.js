import express from "express";
import { updateFcmToken, deleteFcmToken } from "../controllers/users.controllers.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/fcm-token", authMiddleware, updateFcmToken);
router.delete("/fcm-token", authMiddleware, deleteFcmToken);

export default router;