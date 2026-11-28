import admin from "firebase-admin";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const serviceAccount = require("./firebase-service-account.json");

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

export default admin;


/*
imports the Firebase Admin SDK
authenticates your backend with Firebase
exports the configured Firebase instance so other backend files can use it

Firebase must trust your backend before allowing it to send notifications.

So your backend proves its identity using this service account.

User installs app
        ↓
Firebase SDK initializes
        ↓
Firebase generates unique FCM token
        ↓
User logs in
        ↓
saveFcmToken() runs in ViewModel
        ↓
Android sends to backend:
POST /users/fcm-token
{ JWT token + FCM token }
        ↓
Backend extracts user_id from JWT
        ↓
Stores in PostgreSQL user_tokens table:
user_id = 5, fcm_token = "abc123"
        ↓
User B answers User A's question
        ↓
POST /questions/:id/answers
        ↓
Backend saves answer to PostgreSQL
        ↓
Backend finds question owner → user_id = 5
        ↓
Checks: answerer == owner? → No → continue
        ↓
SELECT fcm_token FROM user_tokens WHERE user_id = 5
→ "abc123"
        ↓
Backend calls Firebase Admin SDK:
admin.messaging().send({ token: "abc123" })
        ↓
Firebase Cloud Messaging servers
        ↓
Google Play Services on User A's phone
        ↓
Android OS wakes up MyFirebaseMessagingService
        ↓
onMessageReceived() fires
        ↓
showNotification() runs
        ↓
 Notification appears on User A's phone
"New Answer! Someone answered your question"
*/