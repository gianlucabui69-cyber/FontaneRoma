import { iconHtml } from '../icons.js';
import { getGoogleMapsUrl } from '../data.js';
import { createFountainImage } from '../components/fountainCard.js';

const ROME_CENTER = [41.8967, 12.4800];
const INITIAL_ZOOM = 14.5;

export function renderMapScreen(container, state, actions) {
    let currentState = state;
    let currentActions = actions;
    let selectedAqueductId = null;
    let selectedFountain = null;
    let disposed = false;
    let rafId = null;

    const section = document.createElement('section');
    section.className = 'map-screen';

    const mapCanvas = document.createElement('div');
    mapCanvas.className = 'map-canvas';
    mapCanvas.setAttribute('aria-label', 'Mappa interattiva delle fontane di Roma');

    // Floating Top Aqueduct Filter Bar
    const filterBar = document.createElement('div');
    filterBar.className = 'map-filter-bar';
    filterBar.setAttribute('role', 'region');
    filterBar.setAttribute('aria-label', 'Filtra fontane per acquedotto');

    const filterScroll = document.createElement('div');
    filterScroll.className = 'map-filter-scroll';

    const chipButtons = new Map();

    const allChip = document.createElement('button');
    allChip.type = 'button';
    allChip.className = 'filter-chip is-active';
    allChip.dataset.aqueductId = '';
    allChip.textContent = `Tutte (${state.fountains.length})`;
    allChip.setAttribute('aria-pressed', 'true');
    allChip.addEventListener('click', () => {
        selectedAqueductId = null;
        syncChips();
        renderMarkers();
    });
    chipButtons.set('', allChip);
    filterScroll.appendChild(allChip);

    for (const aqueduct of state.aqueducts || []) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'filter-chip filter-chip--aqueduct';
        chip.dataset.aqueductId = aqueduct.id;
        chip.setAttribute('aria-pressed', 'false');
        chip.innerHTML = `<span class="filter-chip-icon">${iconHtml('water-drop', { size: 15 })}</span>`;
        const text = document.createElement('span');
        text.textContent = aqueduct.name;
        chip.appendChild(text);

        chip.addEventListener('click', () => {
            selectedAqueductId = selectedAqueductId === aqueduct.id ? null : aqueduct.id;
            if (
                selectedFountain &&
                selectedAqueductId !== null &&
                selectedFountain.aqueductId !== selectedAqueductId
            ) {
                selectedFountain = null;
                renderPreviewCard();
            }
            syncChips();
            renderMarkers();
        });

        chipButtons.set(aqueduct.id, chip);
        filterScroll.appendChild(chip);
    }

    filterBar.appendChild(filterScroll);

    // Floating Bottom Preview Card
    const previewCard = document.createElement('aside');
    previewCard.className = 'map-preview-card';
    previewCard.hidden = true;
    previewCard.setAttribute('aria-live', 'polite');

    section.append(mapCanvas, filterBar, previewCard);
    container.appendChild(section);

    // Initialize Leaflet Map
    const L = window.L;
    let map = null;
    let markersLayer = null;
    const markersById = new Map();

    if (L) {
        map = L.map(mapCanvas, {
            zoomSnap: 0.5,
            zoomControl: true
        }).setView(ROME_CENTER, INITIAL_ZOOM);

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
            maxZoom: 19
        }).addTo(map);

        markersLayer = L.layerGroup().addTo(map);

        rafId = requestAnimationFrame(() => {
            if (!disposed && map) {
                map.invalidateSize();
            }
        });
    }

    const handleResize = () => {
        if (!disposed && map) {
            map.invalidateSize();
        }
    };
    window.addEventListener('resize', handleResize);

    function createMarkerIcon(isSelected) {
        return L.divIcon({
            className: isSelected ? 'fountain-marker-wrapper is-selected' : 'fountain-marker-wrapper',
            html: `<div class="fountain-marker-pin">${iconHtml('water-drop', { size: 15 })}</div>`,
            iconSize: isSelected ? [40, 46] : [34, 40],
            iconAnchor: isSelected ? [20, 46] : [17, 40]
        });
    }

    function syncChips() {
        allChip.textContent = `Tutte (${currentState.fountains.length})`;
        for (const [id, chip] of chipButtons.entries()) {
            const isSelected = id === '' ? selectedAqueductId === null : selectedAqueductId === id;
            chip.classList.toggle('is-active', isSelected);
            chip.setAttribute('aria-pressed', String(isSelected));
        }
    }

    function syncMarkerIcons() {
        if (!L) return;
        for (const [id, marker] of markersById.entries()) {
            const isSelected = Boolean(selectedFountain && selectedFountain.id === id);
            marker.setIcon(createMarkerIcon(isSelected));
            marker.setZIndexOffset(isSelected ? 500 : 0);
        }
    }

    function renderPreviewCard() {
        if (!selectedFountain) {
            previewCard.hidden = true;
            previewCard.innerHTML = '';
            return;
        }

        const fountain = selectedFountain;
        previewCard.hidden = false;
        previewCard.innerHTML = '';

        const topRow = document.createElement('div');
        topRow.className = 'map-preview-top';

        const thumb = createFountainImage(fountain.imageUrl, fountain.name, {
            className: 'map-preview-thumb',
            lazy: false
        });

        const info = document.createElement('div');
        info.className = 'map-preview-info';

        const name = document.createElement('h2');
        name.className = 'map-preview-title';
        name.textContent = fountain.name || '';

        const locationRow = document.createElement('div');
        locationRow.className = 'map-preview-location';
        locationRow.innerHTML = `<span class="map-preview-location-icon">${iconHtml('location', { size: 14 })}</span>`;
        const locationText = document.createElement('span');
        locationText.textContent = `Rione ${fountain.rione}`;
        locationRow.appendChild(locationText);

        const aqueductName = document.createElement('p');
        aqueductName.className = 'map-preview-aqueduct';
        aqueductName.textContent = fountain.aqueductName || '';

        info.append(name, locationRow, aqueductName);

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'map-preview-close';
        closeBtn.setAttribute('aria-label', 'Chiudi anteprima');
        closeBtn.title = 'Chiudi anteprima';
        closeBtn.innerHTML = iconHtml('close', { size: 18 });
        closeBtn.addEventListener('click', () => {
            selectedFountain = null;
            renderPreviewCard();
            syncMarkerIcons();
        });

        topRow.append(thumb, info, closeBtn);

        const actionsRow = document.createElement('div');
        actionsRow.className = 'map-preview-actions';

        const mapsLink = document.createElement('a');
        mapsLink.className = 'btn-outline map-preview-btn';
        mapsLink.href = getGoogleMapsUrl(fountain);
        mapsLink.target = '_blank';
        mapsLink.rel = 'noopener noreferrer';
        mapsLink.innerHTML = `${iconHtml('directions', { size: 18 })}<span>Indicazioni in Google Maps</span>`;

        const detailBtn = document.createElement('button');
        detailBtn.type = 'button';
        detailBtn.className = 'btn-primary map-preview-btn';
        detailBtn.innerHTML = `${iconHtml('info', { size: 18 })}<span>Scheda</span>`;
        detailBtn.addEventListener('click', () => {
            currentActions.openDetail(fountain.id);
        });

        actionsRow.append(mapsLink, detailBtn);
        previewCard.append(topRow, actionsRow);
    }

    function renderMarkers() {
        if (!L || !map || !markersLayer) return;

        markersLayer.clearLayers();
        markersById.clear();

        const visibleFountains =
            selectedAqueductId === null
                ? currentState.fountains
                : currentState.fountains.filter((f) => f.aqueductId === selectedAqueductId);

        for (const fountain of visibleFountains) {
            if (typeof fountain.latitude !== 'number' || typeof fountain.longitude !== 'number') {
                continue;
            }
            const isSelected = Boolean(selectedFountain && selectedFountain.id === fountain.id);
            const marker = L.marker([fountain.latitude, fountain.longitude], {
                icon: createMarkerIcon(isSelected),
                title: fountain.name,
                alt: fountain.name,
                zIndexOffset: isSelected ? 500 : 0
            });

            marker.on('click', () => {
                selectedFountain = fountain;
                map.panTo([fountain.latitude, fountain.longitude], { animate: true });
                syncMarkerIcons();
                renderPreviewCard();
            });

            marker.addTo(markersLayer);
            markersById.set(fountain.id, marker);
        }
    }

    syncChips();
    renderMarkers();

    return {
        update(nextState, nextActions) {
            if (disposed) return;
            const fountainsChanged = nextState.fountains !== currentState.fountains;
            currentState = nextState;
            if (nextActions) {
                currentActions = nextActions;
            }
            if (fountainsChanged) {
                syncChips();
                renderMarkers();
            }
        },
        cleanup() {
            disposed = true;
            if (rafId !== null) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
            window.removeEventListener('resize', handleResize);
            markersById.clear();
            if (map) {
                map.remove();
                map = null;
            }
            markersLayer = null;
            container.innerHTML = '';
        }
    };
}
