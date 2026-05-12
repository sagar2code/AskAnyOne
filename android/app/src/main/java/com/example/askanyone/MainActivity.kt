package com.example.askanyone

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.LaunchedEffect
import androidx.core.content.ContextCompat
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.rememberNavController
import com.example.askanyone.ui.theme.AskAnyOneTheme

class MainActivity : ComponentActivity() {

    // Permission launcher
    //requestPermissionLauncher is simply an object that can start the permission request process and receive the result.
    private val requestPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { isGranted ->
        if (isGranted) {
            println("Notification permission granted!")
        } else {
            println("Notification permission denied!")
        }
    }

    private fun askNotificationPermission() {
        // Only needed on Android 13+
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(
                    this,
                    Manifest.permission.POST_NOTIFICATIONS
                ) == PackageManager.PERMISSION_GRANTED
            ) {
                // Already granted, do nothing
            } else {
                // Ask the user
                requestPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Ask for notification permission ← ADD THIS
        askNotificationPermission()

        setContent {
            val naviController = rememberNavController()
            val appViewModel: AppViewModel = viewModel()

            LaunchedEffect(Unit) {
                appViewModel.loadToken()
            }

            MaterialTheme {
                AppNavigation(naviController, appViewModel)
            }
        }
    }
}
