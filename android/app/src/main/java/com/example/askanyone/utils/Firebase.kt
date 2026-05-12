package com.example.askanyone.utils


import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage //Represents the incoming push message sent by the server.
import androidx.core.app.NotificationCompat

class MyFirebaseMessagingService : FirebaseMessagingService() { //inherits from this class

    override fun onMessageReceived(remoteMessage: RemoteMessage) { // this gets executed when we get the push notification
        super.onMessageReceived(remoteMessage)

        val title = remoteMessage.notification?.title ?: "New Answer!"
        val body = remoteMessage.notification?.body ?: "Someone answered your question"

        showNotification(title, body)
    }

    override fun onNewToken(token: String) {
        super.onNewToken(token)
        // token refresh handled in ViewModel so no need to edit this
    }

    private fun showNotification(title: String, body: String) {
        val channelId = "answers_channel"
        val notificationManager =
            getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

        // Create channel
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                channelId,
                "Answer Notifications",
                NotificationManager.IMPORTANCE_HIGH
            )
            notificationManager.createNotificationChannel(channel)
        }

        // Build notification
        val notification = NotificationCompat.Builder(this, channelId)
            .setContentTitle(title)
            .setContentText(body)
            .setSmallIcon(android.R.drawable.ic_dialog_info)
            .setAutoCancel(true)
            .build()

        notificationManager.notify(System.currentTimeMillis().toInt(), notification)
    }
}