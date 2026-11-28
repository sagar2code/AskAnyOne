package com.example.askanyone


import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavHostController

@Composable
fun SearchScreen(
    navController: NavHostController,
    appViewModel: AppViewModel
) {
    ShowToast(appViewModel.searchError) { appViewModel.searchError = null }

    val forestGreen = Color(0xFF064E3B)
    val amber = Color(0xFFF59E0B)

    // survives going to a question and coming back
    var query by rememberSaveable { mutableStateOf("") }
    val focusManager = LocalFocusManager.current

    fun runSearch() {
        focusManager.clearFocus()
        appViewModel.searchQuestions(query)
    }

    fun leaveSearch() {
        appViewModel.clearSearch()
        navController.popBackStack()
    }

    // system back gesture / back button behaves the same as our Back button
    BackHandler { leaveSearch() }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(forestGreen)
            .padding(16.dp)
    ) {

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.Start
        ) {
            OutlinedButton(
                onClick = { leaveSearch() },
                border = BorderStroke(2.dp, amber),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text("Back", color = amber)
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        // Search bar + button
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            OutlinedTextField(
                value = query,
                onValueChange = { query = it },
                placeholder = { Text("Search by meaning…") },
                modifier = Modifier.weight(1f),
                singleLine = true,
                shape = RoundedCornerShape(12.dp),
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                keyboardActions = KeyboardActions(onSearch = { runSearch() }),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = amber,
                    unfocusedBorderColor = Color.LightGray,
                    cursorColor = forestGreen,
                    focusedTextColor = Color.Black,
                    unfocusedTextColor = Color.Black,
                    focusedPlaceholderColor = Color.Gray,
                    unfocusedPlaceholderColor = Color.Gray,
                    focusedContainerColor = Color.White,
                    unfocusedContainerColor = Color.White
                )
            )

            Spacer(modifier = Modifier.width(8.dp))

            Button(
                onClick = { runSearch() },
                enabled = !appViewModel.isSearching,
                colors = ButtonDefaults.buttonColors(containerColor = amber),
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.height(56.dp)
            ) {
                Text("Search", color = Color.Black)
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        when {
            appViewModel.isSearching -> {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 32.dp),
                    contentAlignment = Alignment.Center
                ) {
                    CircularProgressIndicator(color = amber)
                }
            }

            !appViewModel.hasSearched -> {
                Text(
                    "Type a question and tap Search to find similar ones.",
                    color = Color.White,
                    modifier = Modifier.padding(8.dp)
                )
            }

            appViewModel.searchResults.isEmpty() -> {
                Text(
                    "No similar questions found.",
                    color = Color.White,
                    modifier = Modifier.padding(8.dp)
                )
            }

            else -> {
                LazyColumn(modifier = Modifier.fillMaxSize()) {
                    items(appViewModel.searchResults, key = { it.id }) { q ->
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 6.dp),
                            shape = RoundedCornerShape(16.dp),
                            colors = CardDefaults.cardColors(containerColor = Color.White),
                            elevation = CardDefaults.cardElevation(defaultElevation = 6.dp),
                            onClick = { navController.navigate("question_detail/${q.id}") }
                        ) {
                            Column(modifier = Modifier.padding(12.dp)) {

                                Text(
                                    text = "User: ${q.username}",
                                    color = forestGreen,
                                    fontSize = 13.sp
                                )

                                Spacer(modifier = Modifier.height(4.dp))

                                Text(
                                    text = q.title,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = Color.Black
                                )

                                Spacer(modifier = Modifier.height(4.dp))

                                Text(
                                    text = q.body,
                                    maxLines = 2,
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = Color.DarkGray
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}