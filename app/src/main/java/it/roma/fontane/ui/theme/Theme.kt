package it.roma.fontane.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable

private val LightColorScheme = lightColorScheme(
    primary = PorphyryRed,
    onPrimary = TravertineCard,
    primaryContainer = ColorContainerLight,
    onPrimaryContainer = PorphyryRed,
    secondary = AquaBlue,
    onSecondary = TravertineCard,
    secondaryContainer = AquaBlueLight,
    onSecondaryContainer = AquaBlue,
    tertiary = BronzeGold,
    background = TravertineCream,
    onBackground = CharcoalInk,
    surface = TravertineCard,
    onSurface = CharcoalInk,
    surfaceVariant = TravertineSurface,
    onSurfaceVariant = WarmSlate,
    outline = OutlineStone
)

private val ColorContainerLight = androidx.compose.ui.graphics.Color(0xFFF6E3E3)
private val ColorContainerDark = androidx.compose.ui.graphics.Color(0xFF4A1E1E)
private val AquaContainerDark = androidx.compose.ui.graphics.Color(0xFF173D4C)

private val DarkColorScheme = darkColorScheme(
    primary = PorphyryRedDark,
    onPrimary = NightMarble,
    primaryContainer = ColorContainerDark,
    onPrimaryContainer = PorphyryRedDark,
    secondary = AquaBlueDark,
    onSecondary = NightMarble,
    secondaryContainer = AquaContainerDark,
    onSecondaryContainer = AquaBlueDark,
    tertiary = BronzeGold,
    background = NightMarble,
    onBackground = NightInk,
    surface = NightCard,
    onSurface = NightInk,
    surfaceVariant = NightSurface,
    onSurfaceVariant = NightMuted,
    outline = NightOutline
)

@Composable
fun FontaneDiRomaTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme

    MaterialTheme(
        colorScheme = colorScheme,
        typography = RomaTypography,
        content = content
    )
}
