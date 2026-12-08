package it.roma.fontane.ui.navigation

import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Explore
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.Map
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavDestination.Companion.hierarchy
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import it.roma.fontane.ui.screens.ExploreScreen
import it.roma.fontane.ui.screens.FavoritesScreen
import it.roma.fontane.ui.screens.FountainDetailScreen
import it.roma.fontane.ui.screens.MapScreen
import it.roma.fontane.ui.viewmodel.FountainsViewModel

private sealed class BottomNavItem(
    val route: String,
    val label: String,
    val icon: ImageVector
) {
    data object Explore : BottomNavItem("explore", "Esplora", Icons.Rounded.Explore)
    data object Map : BottomNavItem("map", "Mappa", Icons.Rounded.Map)
    data object Favorites : BottomNavItem("favorites", "Preferiti", Icons.Rounded.Favorite)
}

@Composable
fun AppNavigation(
    viewModel: FountainsViewModel = viewModel()
) {
    val navController = rememberNavController()
    val uiState by viewModel.uiState.collectAsState()
    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentDestination = navBackStackEntry?.destination

    val bottomItems = listOf(
        BottomNavItem.Explore,
        BottomNavItem.Map,
        BottomNavItem.Favorites
    )
    val showBottomBar = bottomItems.any { item ->
        currentDestination?.hierarchy?.any { it.route == item.route } == true
    }

    Scaffold(
        bottomBar = {
            if (showBottomBar) {
                NavigationBar(
                    containerColor = MaterialTheme.colorScheme.surface
                ) {
                    bottomItems.forEach { item ->
                        val selected = currentDestination?.hierarchy?.any { it.route == item.route } == true
                        NavigationBarItem(
                            selected = selected,
                            onClick = {
                                navController.navigate(item.route) {
                                    popUpTo(navController.graph.findStartDestination().id) {
                                        saveState = true
                                    }
                                    launchSingleTop = true
                                    restoreState = true
                                }
                            },
                            icon = {
                                Icon(item.icon, contentDescription = item.label)
                            },
                            label = {
                                Text(item.label)
                            },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = MaterialTheme.colorScheme.primary,
                                selectedTextColor = MaterialTheme.colorScheme.primary,
                                indicatorColor = MaterialTheme.colorScheme.primaryContainer
                            )
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        NavHost(
            navController = navController,
            startDestination = BottomNavItem.Explore.route,
            modifier = Modifier.padding(innerPadding)
        ) {
            composable(BottomNavItem.Explore.route) {
                ExploreScreen(
                    uiState = uiState,
                    onSearchQueryChange = viewModel::updateSearchQuery,
                    onSelectCategory = viewModel::selectCategory,
                    onSelectAqueduct = viewModel::selectAqueduct,
                    onSelectRione = viewModel::selectRione,
                    onClearFilters = viewModel::clearFilters,
                    onFountainClick = { id -> navController.navigate("detail/$id") },
                    onFavoriteClick = viewModel::toggleFavorite
                )
            }

            composable(BottomNavItem.Map.route) {
                MapScreen(
                    fountains = uiState.fountains,
                    aqueducts = uiState.aqueducts,
                    onFountainClick = { id -> navController.navigate("detail/$id") }
                )
            }

            composable(BottomNavItem.Favorites.route) {
                val favoriteFountains = uiState.fountains.filter {
                    uiState.favoriteIds.contains(it.id)
                }
                FavoritesScreen(
                    favoriteFountains = favoriteFountains,
                    onFountainClick = { id -> navController.navigate("detail/$id") },
                    onFavoriteClick = viewModel::toggleFavorite
                )
            }

            composable(
                route = "detail/{fountainId}",
                arguments = listOf(navArgument("fountainId") { type = NavType.StringType })
            ) { backStackEntry ->
                val fountainId = backStackEntry.arguments?.getString("fountainId") ?: return@composable
                val fountain = viewModel.getFountainById(fountainId) ?: return@composable
                val aqueduct = viewModel.getAqueductById(fountain.aqueductId)
                val relatedFountains = viewModel.getFountainsByAqueduct(fountain.aqueductId)

                FountainDetailScreen(
                    fountain = fountain,
                    aqueduct = aqueduct,
                    relatedFountains = relatedFountains,
                    isFavorite = uiState.favoriteIds.contains(fountain.id),
                    onBack = { navController.popBackStack() },
                    onFavoriteClick = { viewModel.toggleFavorite(fountain.id) },
                    onNavigateToFountain = { targetId ->
                        navController.navigate("detail/$targetId")
                    }
                )
            }
        }
    }
}
