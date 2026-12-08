const FAVORITES_KEY = 'fontane_favorite_ids';
const THEME_KEY = 'fontane_theme_preference';
const VIEW_MODE_KEY = 'fontane_view_mode';

function safeGetItem(key) {
    try {
        return window.localStorage.getItem(key);
    } catch {
        return null;
    }
}

function safeSetItem(key, value) {
    try {
        window.localStorage.setItem(key, value);
    } catch {
        // Ignore storage quota or SecurityError in restricted browser contexts
    }
}

export function loadFavorites(validIds) {
    const raw = safeGetItem(FAVORITES_KEY);
    if (!raw) {
        return new Set();
    }
    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
            return new Set();
        }
        const result = new Set();
        for (const item of parsed) {
            if (typeof item === 'string' && (!validIds || validIds.has(item))) {
                result.add(item);
            }
        }
        return result;
    } catch {
        return new Set();
    }
}

export function saveFavorites(ids) {
    const array = ids instanceof Set ? Array.from(ids) : Array.isArray(ids) ? ids : [];
    const valid = array.filter((id) => typeof id === 'string');
    try {
        safeSetItem(FAVORITES_KEY, JSON.stringify(valid));
    } catch {
        // Ignore serialization failures
    }
}

export function loadTheme() {
    const saved = safeGetItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') {
        return saved;
    }
    try {
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            return 'dark';
        }
    } catch {
        // Ignore matchMedia errors
    }
    return 'light';
}

export function saveTheme(theme) {
    if (theme === 'light' || theme === 'dark') {
        safeSetItem(THEME_KEY, theme);
    }
}

export function loadViewMode() {
    const saved = safeGetItem(VIEW_MODE_KEY);
    if (saved === 'grid' || saved === 'list') {
        return saved;
    }
    try {
        return window.innerWidth < 768 ? 'list' : 'grid';
    } catch {
        return 'grid';
    }
}

export function saveViewMode(mode) {
    if (mode === 'grid' || mode === 'list') {
        safeSetItem(VIEW_MODE_KEY, mode);
    }
}
