const FOUNTAINS_URL = '../app/src/main/assets/fountains.json';
const AQUEDUCTS_URL = '../app/src/main/assets/aqueducts.json';

function normalizeFilterValue(value) {
    if (typeof value !== 'string') {
        return null;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
}

export async function loadDataset() {
    const [fountainsRes, aqueductsRes] = await Promise.all([
        fetch(FOUNTAINS_URL, { cache: 'no-cache' }),
        fetch(AQUEDUCTS_URL, { cache: 'no-cache' })
    ]);

    if (!fountainsRes.ok) {
        throw new Error(`Impossibile caricare fountains.json (HTTP ${fountainsRes.status})`);
    }
    if (!aqueductsRes.ok) {
        throw new Error(`Impossibile caricare aqueducts.json (HTTP ${aqueductsRes.status})`);
    }

    const [fountains, aqueducts] = await Promise.all([
        fountainsRes.json(),
        aqueductsRes.json()
    ]);

    if (!Array.isArray(fountains) || !Array.isArray(aqueducts)) {
        throw new Error('Formato dataset non valido: attesi array JSON.');
    }

    const rioniSet = new Set();
    for (const fountain of fountains) {
        if (fountain && typeof fountain.rione === 'string') {
            for (const part of fountain.rione.split('/')) {
                const trimmed = part.trim();
                if (trimmed.length > 0) {
                    rioniSet.add(trimmed);
                }
            }
        }
    }

    const rioni = Array.from(rioniSet).sort((a, b) => a.localeCompare(b, 'it'));

    return {
        fountains,
        aqueducts,
        rioni
    };
}

export function filterFountains(fountains, filters = {}) {
    if (!Array.isArray(fountains)) {
        return [];
    }

    const normalizedQuery =
        typeof filters.searchQuery === 'string'
            ? filters.searchQuery.trim().toLowerCase()
            : '';
    const aqueductId = normalizeFilterValue(filters.selectedAqueductId);
    const category = normalizeFilterValue(filters.selectedCategory);
    const rione = normalizeFilterValue(filters.selectedRione);

    return fountains.filter((fountain) => {
        if (!fountain) {
            return false;
        }

        const matchesQuery =
            normalizedQuery.length === 0 ||
            String(fountain.name ?? '').toLowerCase().includes(normalizedQuery) ||
            String(fountain.rione ?? '').toLowerCase().includes(normalizedQuery) ||
            String(fountain.architect ?? '').toLowerCase().includes(normalizedQuery) ||
            String(fountain.commissioner ?? '').toLowerCase().includes(normalizedQuery) ||
            String(fountain.aqueductName ?? '').toLowerCase().includes(normalizedQuery) ||
            String(fountain.address ?? '').toLowerCase().includes(normalizedQuery);

        const matchesAqueduct =
            aqueductId === null || fountain.aqueductId === aqueductId;

        const matchesCategory =
            category === null || fountain.category === category;

        const matchesRione =
            rione === null ||
            String(fountain.rione ?? '')
                .split('/')
                .some((part) => part.trim() === rione);

        return matchesQuery && matchesAqueduct && matchesCategory && matchesRione;
    });
}

export function getGoogleMapsUrl(fountain) {
    if (!fountain || typeof fountain.latitude !== 'number' || typeof fountain.longitude !== 'number') {
        return 'https://www.google.com/maps';
    }
    return `https://www.google.com/maps/search/?api=1&query=${fountain.latitude},${fountain.longitude}`;
}
