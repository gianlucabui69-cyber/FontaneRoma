const DEFAULT_HASH = '#/explore';
const historyStack = [];
let isNavigatingBack = false;

export function parseRoute(hash) {
    const raw = typeof hash === 'string' ? hash.trim() : '';
    if (!raw || raw === '#' || raw === '#/') {
        return { name: 'explore', params: {} };
    }

    const cleaned = raw.startsWith('#') ? raw.slice(1) : raw;
    const normalized = cleaned.startsWith('/') ? cleaned : `/${cleaned}`;
    const segments = normalized.split('/').filter(Boolean);

    if (segments.length === 0 || segments[0] === 'explore') {
        return { name: 'explore', params: {} };
    }
    if (segments[0] === 'map') {
        return { name: 'map', params: {} };
    }
    if (segments[0] === 'favorites') {
        return { name: 'favorites', params: {} };
    }
    if (segments[0] === 'detail' && segments.length >= 2) {
        try {
            const id = decodeURIComponent(segments.slice(1).join('/'));
            if (id.trim().length > 0) {
                return { name: 'detail', params: { id } };
            }
        } catch {
            return { name: 'explore', params: {} };
        }
    }

    return { name: 'explore', params: {} };
}

export function routeToHash(route) {
    if (!route || route.name === 'explore') {
        return '#/explore';
    }
    if (route.name === 'map') {
        return '#/map';
    }
    if (route.name === 'favorites') {
        return '#/favorites';
    }
    if (route.name === 'detail' && route.params && route.params.id) {
        return `#/detail/${encodeURIComponent(route.params.id)}`;
    }
    return DEFAULT_HASH;
}

function recordHash(hash) {
    const canonical = routeToHash(parseRoute(hash));
    if (historyStack[historyStack.length - 1] !== canonical) {
        historyStack.push(canonical);
    }
}

export function initRouterHistory() {
    if (historyStack.length === 0) {
        recordHash(window.location.hash);
    }
}

export function navigateTo(hash) {
    const target = typeof hash === 'string' && hash.trim().length > 0
        ? (hash.startsWith('#') ? hash : `#${hash.startsWith('/') ? '' : '/'}${hash}`)
        : DEFAULT_HASH;

    if (window.location.hash !== target) {
        window.location.hash = target;
    } else {
        recordHash(target);
    }
}

export function goBack() {
    if (historyStack.length > 1) {
        historyStack.pop();
        const previousHash = historyStack[historyStack.length - 1] || DEFAULT_HASH;
        if (window.location.hash !== previousHash) {
            isNavigatingBack = true;
            window.location.hash = previousHash;
        }
        return;
    }

    if (window.location.hash !== DEFAULT_HASH) {
        isNavigatingBack = true;
        historyStack.length = 0;
        historyStack.push(DEFAULT_HASH);
        window.location.hash = DEFAULT_HASH;
    }
}

export function onRouteChange(cb) {
    initRouterHistory();

    const handler = () => {
        if (isNavigatingBack) {
            isNavigatingBack = false;
        } else {
            recordHash(window.location.hash);
        }
        cb(parseRoute(window.location.hash));
    };

    window.addEventListener('hashchange', handler);
    return () => {
        window.removeEventListener('hashchange', handler);
    };
}
