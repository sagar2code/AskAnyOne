package com.example.askanyone.utils


import android.content.Context
import android.net.Uri
import java.io.File
import java.io.FileOutputStream

fun uriToFile(context: Context, uri: Uri): File {
    val input = context.contentResolver.openInputStream(uri)!!
    val file = File(context.cacheDir, "upload_${System.currentTimeMillis()}.jpg")
    val output = FileOutputStream(file)
    input.copyTo(output)
    input.close()
    output.close()
    return file
}

/*
* The uriToFile() function converts an Android Uri (such as one returned by the gallery or file picker)
*  into a temporary File stored in the app's cache directory. It uses the ContentResolver to open an InputStream
* for the Uri, copies its contents into a newly created file using a FileOutputStream, closes both streams, and
* returns the resulting File. This is commonly done because many libraries, such as Retrofit for multipart uploads
* , work with File objects rather than Uris.
* */