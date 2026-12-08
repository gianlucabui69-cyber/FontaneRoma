package it.roma.fontane.ui.viewmodel

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import it.roma.fontane.data.FountainRepository
import it.roma.fontane.model.Aqueduct
import it.roma.fontane.model.Fountain
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn

data class ExploreUiState(
    val fountains: List<Fountain> = emptyList(),
    val filteredFountains: List<Fountain> = emptyList(),
    val aqueducts: List<Aqueduct> = emptyList(),
    val rioni: List<String> = emptyList(),
    val searchQuery: String = "",
    val selectedAqueductId: String? = null,
    val selectedCategory: String? = null,
    val selectedRione: String? = null,
    val favoriteIds: Set<String> = emptySet()
)

class FountainsViewModel(application: Application) : AndroidViewModel(application) {

    private val repository = FountainRepository(application.applicationContext)

    private val allFountains: List<Fountain> = repository.loadFountains()
    private val allAqueducts: List<Aqueduct> = repository.loadAqueducts()
    private val allRioni: List<String> = allFountains
        .flatMap { it.rione.split("/") }
        .map { it.trim() }
        .distinct()
        .sorted()

    private val _searchQuery = MutableStateFlow("")
    private val _selectedAqueductId = MutableStateFlow<String?>(null)
    private val _selectedCategory = MutableStateFlow<String?>(null)
    private val _selectedRione = MutableStateFlow<String?>(null)
    private val _favoriteIds = MutableStateFlow(repository.getFavoriteIds())

    val uiState: StateFlow<ExploreUiState> = combine(
        _searchQuery,
        _selectedAqueductId,
        _selectedCategory,
        _selectedRione,
        _favoriteIds
    ) { query, aqueductId, category, rione, favorites ->
        val normalized = query.trim().lowercase()
        val filtered = allFountains.filter { fountain ->
            val matchesQuery = normalized.isEmpty() ||
                fountain.name.lowercase().contains(normalized) ||
                fountain.rione.lowercase().contains(normalized) ||
                fountain.architect.lowercase().contains(normalized) ||
                fountain.commissioner.lowercase().contains(normalized) ||
                fountain.aqueductName.lowercase().contains(normalized) ||
                fountain.address.lowercase().contains(normalized)
            val matchesAqueduct = aqueductId == null || fountain.aqueductId == aqueductId
            val matchesCategory = category == null || fountain.category == category
            val matchesRione = rione == null || fountain.rione.split("/").any { it.trim() == rione }

            matchesQuery && matchesAqueduct && matchesCategory && matchesRione
        }

        ExploreUiState(
            fountains = allFountains,
            filteredFountains = filtered,
            aqueducts = allAqueducts,
            rioni = allRioni,
            searchQuery = query,
            selectedAqueductId = aqueductId,
            selectedCategory = category,
            selectedRione = rione,
            favoriteIds = favorites
        )
    }.stateIn(
        scope = viewModelScope,
        started = SharingStarted.WhileSubscribed(5000),
        initialValue = ExploreUiState(
            fountains = allFountains,
            filteredFountains = allFountains,
            aqueducts = allAqueducts,
            rioni = allRioni,
            favoriteIds = _favoriteIds.value
        )
    )

    fun updateSearchQuery(query: String) {
        _searchQuery.value = query
    }

    fun selectAqueduct(aqueductId: String?) {
        _selectedAqueductId.value = if (_selectedAqueductId.value == aqueductId) null else aqueductId
    }

    fun selectCategory(category: String?) {
        _selectedCategory.value = if (_selectedCategory.value == category) null else category
    }

    fun selectRione(rione: String?) {
        _selectedRione.value = if (_selectedRione.value == rione) null else rione
    }

    fun clearFilters() {
        _searchQuery.value = ""
        _selectedAqueductId.value = null
        _selectedCategory.value = null
        _selectedRione.value = null
    }

    fun toggleFavorite(fountainId: String) {
        val current = _favoriteIds.value.toMutableSet()
        if (!current.add(fountainId)) {
            current.remove(fountainId)
        }
        _favoriteIds.value = current
        repository.saveFavoriteIds(current)
    }

    fun getFountainById(id: String): Fountain? = allFountains.find { it.id == id }

    fun getAqueductById(id: String): Aqueduct? = allAqueducts.find { it.id == id }

    fun getFountainsByAqueduct(aqueductId: String): List<Fountain> =
        allFountains.filter { it.aqueductId == aqueductId }
}
