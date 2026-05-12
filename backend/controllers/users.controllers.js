import pool from "../db/database.js";


export async function updateFcmToken(req , res) {
     try {
        const userId = req.user.userId;
        const { fcmToken } = req.body;

        await pool.query(
            `INSERT INTO user_tokens (user_id, fcm_token)
             VALUES ($1, $2)
             ON CONFLICT (user_id) 
             DO UPDATE SET fcm_token = $2`,
            [userId, fcmToken]
        );

        res.json({ message: "FCM token updated" });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Failed to update FCM token" });
    }
    
}