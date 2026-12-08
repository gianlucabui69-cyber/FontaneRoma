import { loadDataset, filterFountains } from './data.js';
import {
    loadFavorites,
    saveFavorites,
    loadTheme,
    saveTheme,
    loadViewMode,
    saveViewMode
} from './storage.js';
import { iconHtml } from './icons.js';
import {
    parseRoute,
    navigateTo,
    onRouteChange,
    goBack as routerGoBack,
    initRouterHistory
} from './router.js';

const mainEl = document.getElementById('app-main');
const themeToggleBtn = document.getElementById('theme-toggle');
const themeToggleIcon = document.getElementById('theme-toggle-icon');
const themeToggleLabel = document.getElementById('theme-toggle-label');

const appState = {
    fountains: [],
    filteredFountains: [],
    aqueducts: [],
    rioni: [],
    searchQuery: '',
    selectedAqueductId: null,
    selectedCategory: null,
    selectedRione: null,
    favoriteIds: new Set(),
    viewMode: loadViewMode(),
    theme: loadTheme()
};

let activeController = null;
let currentRoute = parseRoute(window.location.hash);
let renderToken = 0;
let dataReady = false;

function normalizeFilter(value) {
    if (typeof value !== 'string') {
        return null;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
}

function hydrateStaticIcons() {
    const slots = document.querySelectorAll('[data-icon]');
    for (const slot of slots) {
        const name = slot.getAttribute('data-icon');
        const size = Number(slot.getAttribute('data-icon-size')) || 20;
        if (name) {
            slot.innerHTML = iconHtml(name, { size });
        }
    }
}

function applyTheme(theme) {
    appState.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', appState.theme);

    const isDark = appState.theme === 'dark';
    if (themeToggleBtn) {
        themeToggleBtn.setAttribute('aria-pressed', String(isDark));
        themeToggleBtn.setAttribute(
            'aria-label',
            isDark ? 'Attiva tema chiaro' : 'Attiva tema scuro'
        );
    }
    if (themeToggleIcon) {
        themeToggleIcon.innerHTML = iconHtml(isDark ? 'sun' : 'moon', { size: 18 });
    }
    if (themeToggleLabel) {
        themeToggleLabel.textContent = isDark ? 'Tema chiaro' : 'Tema scuro';
    }
}

function updateNavHighlight(route) {
    const routeName = route.name;
    document.body.setAttribute('data-route', routeName);

    const navLinks = document.querySelectorAll('[data-nav]');
    for (const link of navLinks) {
        const target = link.getAttribute('data-nav');
        const isActive = target === routeName;
        link.classList.toggle('is-active', isActive);
        if (isActive) {
            link.setAttribute('aria-current', 'page');
        } else {
            link.removeAttribute('aria-current');
        }
    }
}

function recomputeFiltered() {
    appState.filteredFountains = filterFountains(appState.fountains, {
        searchQuery: appState.searchQuery,
        selectedAqueductId: appState.selectedAqueductId,
        selectedCategory: appState.selectedCategory,
        selectedRione: appState.selectedRione
    });
}

function notifyActiveScreen() {
    if (activeController && typeof activeController.update === 'function') {
        activeController.update(appState, actions);
    }
}

const actions = {
    setSearchQuery(query) {
        appState.searchQuery = typeof query === 'string' ? query : '';
        recomputeFiltered();
        notifyActiveScreen();
    },

    selectCategory(category) {
        const next = normalizeFilter(category);
        appState.selectedCategory =
            next === null ? null : appState.selectedCategory === next ? null : next;
        recomputeFiltered();
        notifyActiveScreen();
    },

    selectAqueduct(aqueductId) {
        const next = normalizeFilter(aqueductId);
        appState.selectedAqueductId =
            next === null ? null : appState.selectedAqueductId === next ? null : next;
        recomputeFiltered();
        notifyActiveScreen();
    },

    selectRione(rione) {
        const next = normalizeFilter(rione);
        if (next === null) {
            appState.selectedRione = null;
        } else {
            appState.selectedRione = appState.selectedRione === next ? null : next;
        }
        recomputeFiltered();
        notifyActiveScreen();
    },

    clearFilters() {
        appState.searchQuery = '';
        appState.selectedAqueductId = null;
        appState.selectedCategory = null;
        appState.selectedRione = null;
        recomputeFiltered();
        notifyActiveScreen();
    },

    toggleFavorite(fountainId) {
        if (typeof fountainId !== 'string' || !fountainId) {
            return;
        }
        const next = new Set(appState.favoriteIds);
        if (!next.delete(fountainId)) {
            next.add(fountainId);
        }
        appState.favoriteIds = next;
        saveFavorites(next);
        notifyActiveScreen();
    },

    setViewMode(mode) {
        if (mode !== 'grid' && mode !== 'list') {
            return;
        }
        appState.viewMode = mode;
        saveViewMode(mode);
        notifyActiveScreen();
    },

    toggleTheme() {
        const nextTheme = appState.theme === 'dark' ? 'light' : 'dark';
        applyTheme(nextTheme);
        saveTheme(nextTheme);
        notifyActiveScreen();
    },

    openDetail(id) {
        if (typeof id === 'string' && id.trim().length > 0) {
            navigateTo(`#/detail/${encodeURIComponent(id)}`);
        }
    },

    goBack() {
        routerGoBack();
    }
};

function renderLoadError({ isFileProtocol, message }) {
    if (!mainEl) {
        return;
    }
    mainEl.innerHTML = '';

    const panel = document.createElement('section');
    panel.className = 'app-state-panel is-error';
    panel.setAttribute('role', 'alert');

    const iconWrap = document.createElement('div');
    iconWrap.className = 'app-state-icon';
    iconWrap.innerHTML = iconHtml('info', { size: 26 });

    const title = document.createElement('h1');
    title.className = 'app-state-title';
    title.textContent = isFileProtocol
        ? 'Avvia il server locale per aprire Fontane di Roma'
        : 'Errore nel caricamento dei dati';

    const desc = document.createElement('p');
    desc.className = 'app-state-message';
    desc.textContent = isFileProtocol
        ? 'Il browser blocca il caricamento diretto dei file JSON tramite protocollo file://. Avvia l’applicazione con il launcher dedicato o tramite server HTTP locale dalla radice del repository.'
        : `Impossibile caricare i dataset delle fontane e degli acquedotti. Verifica che il server locale sia avviato dalla radice del repository. (${message})`;

    const cmd = document.createElement('code');
    cmd.className = 'app-state-code';
    cmd.textContent = 'web\\FontaneDiRoma.cmd';

    panel.append(iconWrap, title, desc, cmd);

    if (!isFileProtocol) {
        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.className = 'app-retry-btn';
        retryBtn.textContent = 'Riprova';
        retryBtn.addEventListener('click', () => {
            bootstrap();
        });
        panel.appendChild(retryBtn);
    }

    mainEl.appendChild(panel);
}

async function mountRoute(route) {
    currentRoute = route;
    updateNavHighlight(route);

    if (!dataReady || !mainEl) {
        return;
    }

    const token = ++renderToken;

    if (activeController && typeof activeController.cleanup === 'function') {
        try {
            activeController.cleanup();
        } catch (err) {
            console.error('Errore durante la pulizia della schermata:', err);
        }
        activeController = null;
    }

    mainEl.innerHTML = '';

    try {
        let controller = null;
        if (route.name === 'map') {
            const mod = await import('./screens/mapScreen.js');
            if (token !== renderToken) return;
            controller = mod.renderMapScreen(mainEl, appState, actions);
        } else if (route.name === 'favorites') {
            const mod = await import('./screens/favoritesScreen.js');
            if (token !== renderToken) return;
            controller = mod.renderFavoritesScreen(mainEl, appState, actions);
        } else if (route.name === 'detail') {
            const mod = await import('./screens/detailScreen.js');
            if (token !== renderToken) return;
            controller = mod.renderDetailScreen(mainEl, route.params.id, appState, actions);
        } else {
            const mod = await import('./screens/exploreScreen.js');
            if (token !== renderToken) return;
            controller = mod.renderExploreScreen(mainEl, appState, actions);
        }

        if (token !== renderToken) {
            controller?.cleanup?.();
            return;
        }
        activeController = controller ?? null;
    } catch (err) {
        if (token !== renderToken) return;
        console.error('Errore nel rendering della schermata:', err);
        renderLoadError({
            isFileProtocol: false,
            message: err instanceof Error ? err.message : String(err)
        });
    }
}

async function bootstrap() {
    hydrateStaticIcons();
    applyTheme(appState.theme);
    initRouterHistory();
    updateNavHighlight(currentRoute);

    if (window.location.protocol === 'file:') {
        renderLoadError({
            isFileProtocol: true,
            message: 'Protocollo file:// non supportato'
        });
        return;
    }

    try {
        const { fountains, aqueducts, rioni } = await loadDataset();
        appState.fountains = fountains;
        appState.aqueducts = aqueducts;
        appState.rioni = rioni;

        const validIds = new Set(fountains.map((f) => f.id));
        appState.favoriteIds = loadFavorites(validIds);
        recomputeFiltered();

        dataReady = true;
        await mountRoute(parseRoute(window.location.hash));
    } catch (err) {
        console.error('Errore di inizializzazione:', err);
        renderLoadError({
            isFileProtocol: false,
            message: err instanceof Error ? err.message : String(err)
        });
    }
}

if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
        actions.toggleTheme();
    });
}

onRouteChange((route) => {
    mountRoute(route);
});

bootstrap();
