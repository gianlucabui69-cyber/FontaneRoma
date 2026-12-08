package it.roma.fontane.ui.utils

import android.content.Context
import android.content.Intent
import android.net.Uri
import it.roma.fontane.model.Fountain

fun openFountainInMaps(context: Context, fountain: Fountain) {
    val label = Uri.encode(fountain.name)
    val geoUri = Uri.parse("geo:${fountain.latitude},${fountain.longitude}?q=${fountain.latitude},${fountain.longitude}($label)")
    val mapIntent = Intent(Intent.ACTION_VIEW, geoUri).apply {
        setPackage("com.google.android.apps.maps")
    }
    if (mapIntent.resolveActivity(context.packageManager) != null) {
        context.startActivity(mapIntent)
    } else {
        val fallbackUri = Uri.parse(
            "https://www.google.com/maps/search/?api=1&query=${fountain.latitude},${fountain.longitude}"
        )
        context.startActivity(Intent(Intent.ACTION_VIEW, fallbackUri))
    }
}
