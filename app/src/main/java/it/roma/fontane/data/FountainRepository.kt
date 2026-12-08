package it.roma.fontane.data

import android.content.Context
import it.roma.fontane.model.Aqueduct
import it.roma.fontane.model.Fountain
import kotlinx.serialization.json.Json

class FountainRepository(private val context: Context) {

    private val json = Json { ignoreUnknownKeys = true }
    private val prefs = context.getSharedPreferences("fontane_prefs", Context.MODE_PRIVATE)

    fun loadFountains(): List<Fountain> {
        val raw = context.assets.open("fountains.json").bufferedReader().use { it.readText() }
        return json.decodeFromString(raw)
    }

    fun loadAqueducts(): List<Aqueduct> {
        val raw = context.assets.open("aqueducts.json").bufferedReader().use { it.readText() }
        return json.decodeFromString(raw)
    }

    fun getFavoriteIds(): Set<String> {
        return prefs.getStringSet(KEY_FAVORITES, emptySet())?.toSet() ?: emptySet()
    }

    fun saveFavoriteIds(ids: Set<String>) {
        prefs.edit().putStringSet(KEY_FAVORITES, ids).apply()
    }

    private companion object {
        const val KEY_FAVORITES = "favorite_fountain_ids"
    }
}
