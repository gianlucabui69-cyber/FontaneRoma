import { iconHtml } from '../icons.js';
import { getGoogleMapsUrl } from '../data.js';
import { createFountainImage } from '../components/fountainCard.js';
import { openAqueductModal } from '../components/aqueductModal.js';

function createMetadataRow(iconName, label, value) {
    const row = document.createElement('div');
    row.className = 'detail-meta-row';

    const iconBadge = document.createElement('span');
    iconBadge.className = 'detail-meta-icon';
    iconBadge.innerHTML = iconHtml(iconName, { size: 18 });

    const textCol = document.createElement('div');
    textCol.className = 'detail-meta-text';

    const labelEl = document.createElement('span');
    labelEl.className = 'detail-meta-label';
    labelEl.textContent = label;

    const valueEl = document.createElement('span');
    valueEl.className = 'detail-meta-value';
    valueEl.textContent = value || '';

    textCol.append(labelEl, valueEl);
    row.append(iconBadge, textCol);
    return row;
}

export function renderDetailScreen(container, fountainId, state, actions) {
    let currentState = state;
    let currentActions = actions;
    let disposed = false;
    let miniMap = null;
    let rafId = null;
    let closeModalFn = null;

    const fountain = state.fountains.find((f) => f.id === fountainId);

    if (!fountain) {
        const notFound = document.createElement('section');
        notFound.className = 'app-state-panel';
        notFound.innerHTML = `
            <div class="app-state-icon">${iconHtml('water-drop', { size: 28 })}</div>
            <h1 class="app-state-title">Fontana non trovata</h1>
            <p class="app-state-message">La fontana richiesta non è presente nell'archivio storico.</p>
        `;
        const backHomeBtn = document.createElement('button');
        backHomeBtn.type = 'button';
        backHomeBtn.className = 'btn-primary';
        backHomeBtn.textContent = 'Torna a Esplora';
        backHomeBtn.addEventListener('click', () => {
            window.location.hash = '#/explore';
        });
        notFound.appendChild(backHomeBtn);
        container.appendChild(notFound);

        return {
            update(nextState, nextActions) {
                currentState = nextState;
                if (nextActions) currentActions = nextActions;
            },
            cleanup() {
                disposed = true;
                container.innerHTML = '';
            }
        };
    }

    const aqueduct = state.aqueducts.find((a) => a.id === fountain.aqueductId) || null;
    const relatedFountains = state.fountains.filter((f) => f.aqueductId === fountain.aqueductId);

    const article = document.createElement('article');
    article.className = 'detail-screen';

    // Hero Section (300px)
    const hero = document.createElement('div');
    hero.className = 'detail-hero';

    const heroImg = createFountainImage(fountain.imageUrl, fountain.name, {
        className: 'detail-hero-image',
        lazy: false
    });

    const scrim = document.createElement('div');
    scrim.className = 'detail-hero-scrim';
    scrim.setAttribute('aria-hidden', 'true');

    const topBar = document.createElement('div');
    topBar.className = 'detail-hero-topbar';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'detail-icon-btn';
    backBtn.setAttribute('aria-label', 'Indietro');
    backBtn.title = 'Indietro';
    backBtn.innerHTML = iconHtml('arrow-back', { size: 20 });
    backBtn.addEventListener('click', () => {
        currentActions.goBack();
    });

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = 'detail-icon-btn detail-fav-btn';
    favBtn.addEventListener('click', () => {
        currentActions.toggleFavorite(fountain.id);
    });

    topBar.append(backBtn, favBtn);

    const heroHeadline = document.createElement('div');
    heroHeadline.className = 'detail-hero-headline';

    const heroBadge = document.createElement('span');
    heroBadge.className = 'detail-hero-badge';
    heroBadge.textContent = `${fountain.category} · Rione ${fountain.rione}`;

    const heroTitle = document.createElement('h1');
    heroTitle.className = 'detail-hero-title';
    heroTitle.textContent = fountain.name || '';

    heroHeadline.append(heroBadge, heroTitle);
    hero.append(heroImg, scrim, topBar, heroHeadline);

    // Content Body
    const content = document.createElement('div');
    content.className = 'detail-content';

    // 1. Scheda Storica Card
    const historyCard = document.createElement('section');
    historyCard.className = 'detail-card';

    const historyHeading = document.createElement('h2');
    historyHeading.className = 'detail-card-title detail-card-title--primary';
    historyHeading.textContent = 'Scheda Storica';

    const metaList = document.createElement('div');
    metaList.className = 'detail-meta-list';

    metaList.append(
        createMetadataRow('calendar', 'Quando fu costruita', fountain.year),
        Object.assign(document.createElement('hr'), { className: 'detail-divider' }),
        createMetadataRow('brush', 'Da chi (Architetto / Scultore)', fountain.architect),
        Object.assign(document.createElement('hr'), { className: 'detail-divider' }),
        createMetadataRow('account-balance', 'Committente', fountain.commissioner),
        Object.assign(document.createElement('hr'), { className: 'detail-divider' })
    );

    const aqueductRow = document.createElement(aqueduct ? 'button' : 'div');
    if (aqueduct) {
        aqueductRow.type = 'button';
        aqueductRow.className = 'detail-aqueduct-row is-clickable';
        aqueductRow.addEventListener('click', () => {
            if (closeModalFn) {
                closeModalFn();
            }
            closeModalFn = openAqueductModal(
                aqueduct,
                relatedFountains,
                fountain.id,
                (targetId) => currentActions.openDetail(targetId)
            );
        });
    } else {
        aqueductRow.className = 'detail-aqueduct-row';
    }

    const aqIcon = document.createElement('span');
    aqIcon.className = 'detail-aqueduct-icon';
    aqIcon.innerHTML = iconHtml('water-drop', { size: 18 });

    const aqText = document.createElement('span');
    aqText.className = 'detail-aqueduct-text';

    const aqLabel = document.createElement('span');
    aqLabel.className = 'detail-meta-label';
    aqLabel.textContent = "Alimentata dall'acquedotto";

    const aqName = document.createElement('span');
    aqName.className = 'detail-aqueduct-name';
    aqName.textContent = fountain.aqueductName || '';

    aqText.append(aqLabel, aqName);

    if (aqueduct) {
        const aqHint = document.createElement('span');
        aqHint.className = 'detail-aqueduct-hint';
        aqHint.textContent = "Tocca per la storia dell'acquedotto";
        aqText.appendChild(aqHint);
    }

    aqueductRow.append(aqIcon, aqText);

    if (aqueduct) {
        const chevron = document.createElement('span');
        chevron.className = 'detail-aqueduct-chevron';
        chevron.innerHTML = iconHtml('chevron-right', { size: 20 });
        aqueductRow.appendChild(chevron);
    }

    metaList.appendChild(aqueductRow);
    historyCard.append(historyHeading, metaList);

    // 2. Cenni Storici Card
    const notesCard = document.createElement('section');
    notesCard.className = 'detail-card';

    const notesHeading = document.createElement('h2');
    notesHeading.className = 'detail-card-title';
    notesHeading.textContent = 'Cenni Storici';

    const notesText = document.createElement('p');
    notesText.className = 'detail-notes-text';
    notesText.textContent = fountain.historicalNotes || '';

    notesCard.append(notesHeading, notesText);

    // 3. Dove si trova Card
    const locationCard = document.createElement('section');
    locationCard.className = 'detail-card';

    const locationHeading = document.createElement('h2');
    locationHeading.className = 'detail-card-title';
    locationHeading.textContent = 'Dove si trova';

    const addressRow = document.createElement('div');
    addressRow.className = 'detail-address-row';
    addressRow.innerHTML = `<span class="detail-address-icon">${iconHtml('location', { size: 18 })}</span>`;
    const addressText = document.createElement('span');
    addressText.className = 'detail-address-text';
    addressText.textContent = `${fountain.address} (Rione ${fountain.rione})`;
    addressRow.appendChild(addressText);

    const coordsText = document.createElement('p');
    coordsText.className = 'detail-coords-text';
    coordsText.textContent = `Coordinate: ${fountain.latitude.toFixed(5)}, ${fountain.longitude.toFixed(5)}`;

    const miniMapEl = document.createElement('div');
    miniMapEl.className = 'detail-minimap';
    miniMapEl.setAttribute('aria-label', `Mappa della posizione di ${fountain.name}`);

    const mapsCta = document.createElement('a');
    mapsCta.className = 'btn-primary detail-maps-cta';
    mapsCta.href = getGoogleMapsUrl(fountain);
    mapsCta.target = '_blank';
    mapsCta.rel = 'noopener noreferrer';
    mapsCta.innerHTML = `${iconHtml('directions', { size: 20 })}<span>Indicazioni in Google Maps</span>`;

    locationCard.append(locationHeading, addressRow, coordsText, miniMapEl, mapsCta);

    content.append(historyCard, notesCard, locationCard);
    article.append(hero, content);
    container.appendChild(article);

    // Initialize Leaflet Mini-Map
    const L = window.L;
    if (L && typeof fountain.latitude === 'number' && typeof fountain.longitude === 'number') {
        const point = [fountain.latitude, fountain.longitude];
        miniMap = L.map(miniMapEl, {
            zoomSnap: 0.5,
            attributionControl: true
        }).setView(point, 16.5);

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap',
            maxZoom: 19
        }).addTo(miniMap);

        const markerIcon = L.divIcon({
            className: 'fountain-marker-wrapper is-selected',
            html: `<div class="fountain-marker-pin">${iconHtml('water-drop', { size: 15 })}</div>`,
            iconSize: [36, 42],
            iconAnchor: [18, 42]
        });

        L.marker(point, {
            icon: markerIcon,
            title: fountain.name,
            alt: fountain.name
        }).addTo(miniMap);

        rafId = requestAnimationFrame(() => {
            if (!disposed && miniMap) {
                miniMap.invalidateSize();
            }
        });
    }

    function syncFavoriteButton(favoriteIds) {
        const isFavorite = favoriteIds.has(fountain.id);
        favBtn.classList.toggle('is-favorite', isFavorite);
        favBtn.setAttribute('aria-pressed', String(isFavorite));
        favBtn.setAttribute(
            'aria-label',
            isFavorite ? 'Rimuovi dai preferiti' : 'Preferito'
        );
        favBtn.title = isFavorite ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti';
        favBtn.innerHTML = iconHtml(isFavorite ? 'favorite' : 'favorite-outline', { size: 20 });
    }

    syncFavoriteButton(state.favoriteIds);

    return {
        update(nextState, nextActions) {
            if (disposed) return;
            currentState = nextState;
            if (nextActions) {
                currentActions = nextActions;
            }
            syncFavoriteButton(nextState.favoriteIds);
        },
        cleanup() {
            disposed = true;
            if (rafId !== null) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
            if (closeModalFn) {
                closeModalFn();
                closeModalFn = null;
            }
            if (miniMap) {
                miniMap.remove();
                miniMap = null;
            }
            container.innerHTML = '';
        }
    };
}
