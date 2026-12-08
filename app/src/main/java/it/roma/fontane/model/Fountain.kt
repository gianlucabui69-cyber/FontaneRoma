package it.roma.fontane.model

import kotlinx.serialization.Serializable

@Serializable
data class Fountain(
    val id: String,
    val name: String,
    val rione: String,
    val address: String,
    val latitude: Double,
    val longitude: Double,
    val year: String,
    val architect: String,
    val commissioner: String,
    val aqueductId: String,
    val aqueductName: String,
    val historicalNotes: String,
    val imageUrl: String,
    val category: String
)

@Serializable
data class Aqueduct(
    val id: String,
    val name: String,
    val latinName: String,
    val ancientEra: String,
    val papalRestoration: String,
    val source: String,
    val description: String
)
