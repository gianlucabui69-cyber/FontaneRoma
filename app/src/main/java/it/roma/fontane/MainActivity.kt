package it.roma.fontane

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import it.roma.fontane.ui.navigation.AppNavigation
import it.roma.fontane.ui.theme.FontaneDiRomaTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            FontaneDiRomaTheme {
                AppNavigation()
            }
        }
    }
}
