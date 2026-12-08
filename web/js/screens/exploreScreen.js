import { iconHtml } from '../icons.js';
import { createFountainCard } from '../components/fountainCard.js';

export function renderExploreScreen(container, state, actions) {
    let currentState = state;
    let currentActions = actions;
    let disposed = false;
    let lastRenderedIdsKey = null;
    const cardElementsById = new Map();

    const section = document.createElement('section');
    section.className = 'explore-screen';

    // Header
    const header = document.createElement('div');
    header.className = 'explore-header';

    const headerTitleCol = document.createElement('div');
    headerTitleCol.className = 'explore-header-titles';

    const title = document.createElement('h1');
    title.className = 'screen-title';
    title.textContent = 'Fontane di Roma';

    const counter = document.createElement('p');
    counter.className = 'screen-subtitle';

    headerTitleCol.append(title, counter);

    const headerControls = document.createElement('div');
    headerControls.className = 'explore-header-controls';

    const clearFiltersBtn = document.createElement('button');
    clearFiltersBtn.type = 'button';
    clearFiltersBtn.className = 'clear-filters-btn';
    clearFiltersBtn.textContent = 'Azzera';
    clearFiltersBtn.hidden = true;
    clearFiltersBtn.addEventListener('click', () => {
        currentActions.clearFilters();
    });

    const viewToggle = document.createElement('div');
    viewToggle.className = 'view-mode-toggle';
    viewToggle.setAttribute('role', 'group');
    viewToggle.setAttribute('aria-label', 'Modalità di visualizzazione');

    const listViewBtn = document.createElement('button');
    listViewBtn.type = 'button';
    listViewBtn.className = 'view-mode-btn';
    listViewBtn.dataset.view = 'list';
    listViewBtn.innerHTML = `${iconHtml('list', { size: 17 })}<span>Lista</span>`;
    listViewBtn.addEventListener('click', () => {
        currentActions.setViewMode('list');
    });

    const gridViewBtn = document.createElement('button');
    gridViewBtn.type = 'button';
    gridViewBtn.className = 'view-mode-btn';
    gridViewBtn.dataset.view = 'grid';
    gridViewBtn.innerHTML = `${iconHtml('grid', { size: 17 })}<span>Griglia</span>`;
    gridViewBtn.addEventListener('click', () => {
        currentActions.setViewMode('grid');
    });

    viewToggle.append(listViewBtn, gridViewBtn);
    headerControls.append(clearFiltersBtn, viewToggle);
    header.append(headerTitleCol, headerControls);

    // Search Bar
    const searchWrap = document.createElement('div');
    searchWrap.className = 'explore-search-wrap';

    const searchIcon = document.createElement('span');
    searchIcon.className = 'explore-search-icon';
    searchIcon.innerHTML = iconHtml('search', { size: 19 });

    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'explore-search-input';
    searchInput.placeholder = 'Cerca fontana, rione, autore, acquedotto...';
    searchInput.setAttribute('aria-label', 'Cerca fontana, rione, autore, acquedotto');
    searchInput.autocomplete = 'off';

    const searchClearBtn = document.createElement('button');
    searchClearBtn.type = 'button';
    searchClearBtn.className = 'explore-search-clear';
    searchClearBtn.setAttribute('aria-label', 'Cancella ricerca');
    searchClearBtn.title = 'Cancella ricerca';
    searchClearBtn.innerHTML = iconHtml('clear', { size: 18 });
    searchClearBtn.hidden = true;

    searchInput.addEventListener('input', () => {
        currentActions.setSearchQuery(searchInput.value);
    });

    searchClearBtn.addEventListener('click', () => {
        currentActions.setSearchQuery('');
        searchInput.focus();
    });

    searchWrap.append(searchIcon, searchInput, searchClearBtn);

    // Filter Bar
    const filterBar = document.createElement('div');
    filterBar.className = 'explore-filters';
    filterBar.setAttribute('role', 'region');
    filterBar.setAttribute('aria-label', 'Filtri fontane');

    const rioneWrap = document.createElement('div');
    rioneWrap.className = 'rione-select-wrap';

    const rioneIcon = document.createElement('span');
    rioneIcon.className = 'rione-select-icon';
    rioneIcon.innerHTML = iconHtml('filter', { size: 16 });

    const rioneLabel = document.createElement('label');
    rioneLabel.className = 'sr-only';
    rioneLabel.htmlFor = 'explore-rione-select';
    rioneLabel.textContent = 'Filtra per rione';

    const rioneSelect = document.createElement('select');
    rioneSelect.id = 'explore-rione-select';
    rioneSelect.className = 'rione-select';
    rioneSelect.setAttribute('aria-label', 'Filtra per rione');

    const allRioniOpt = document.createElement('option');
    allRioniOpt.value = '';
    allRioniOpt.textContent = 'Tutti i rioni';
    rioneSelect.appendChild(allRioniOpt);

    for (const rione of state.rioni || []) {
        const opt = document.createElement('option');
        opt.value = rione;
        opt.textContent = rione;
        rioneSelect.appendChild(opt);
    }

    rioneSelect.addEventListener('change', () => {
        const val = rioneSelect.value;
        if (!val) {
            currentActions.selectRione(null);
        } else if (val !== currentState.selectedRione) {
            currentActions.selectRione(val);
        }
    });

    rioneWrap.append(rioneIcon, rioneLabel, rioneSelect);
    filterBar.appendChild(rioneWrap);

    const categoryChips = new Map();
    for (const category of ['Monumentale', 'Rionale']) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'filter-chip';
        btn.dataset.category = category;
        btn.textContent = category;
        btn.setAttribute('aria-pressed', 'false');
        btn.addEventListener('click', () => {
            currentActions.selectCategory(category);
        });
        categoryChips.set(category, btn);
        filterBar.appendChild(btn);
    }

    const aqueductChips = new Map();
    for (const aqueduct of state.aqueducts || []) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'filter-chip filter-chip--aqueduct';
        btn.dataset.aqueductId = aqueduct.id;
        btn.setAttribute('aria-pressed', 'false');
        btn.innerHTML = `<span class="filter-chip-icon">${iconHtml('water-drop', { size: 15 })}</span>`;
        const label = document.createElement('span');
        label.textContent = aqueduct.name;
        btn.appendChild(label);
        btn.addEventListener('click', () => {
            currentActions.selectAqueduct(aqueduct.id);
        });
        aqueductChips.set(aqueduct.id, btn);
        filterBar.appendChild(btn);
    }

    // Cards Collection & Empty State
    const cardsContainer = document.createElement('div');
    cardsContainer.className = 'fountains-collection fountains-grid';

    const emptyState = document.createElement('div');
    emptyState.className = 'empty-state';
    emptyState.hidden = true;
    emptyState.innerHTML = `
        <div class="empty-state-icon">${iconHtml('water-drop', { size: 46 })}</div>
        <h2 class="empty-state-title">Nessuna fontana trovata</h2>
        <p class="empty-state-text">Prova a modificare la ricerca o i filtri attivi.</p>
    `;

    const emptyResetBtn = document.createElement('button');
    emptyResetBtn.type = 'button';
    emptyResetBtn.className = 'btn-primary empty-state-btn';
    emptyResetBtn.textContent = 'Mostra tutte le fontane';
    emptyResetBtn.addEventListener('click', () => {
        currentActions.clearFilters();
    });
    emptyState.appendChild(emptyResetBtn);

    section.append(header, searchWrap, filterBar, cardsContainer, emptyState);
    container.appendChild(section);

    function syncFavoriteButtons(favoriteIds) {
        for (const [id, card] of cardElementsById.entries()) {
            const favBtn = card.querySelector('.fountain-fav-btn');
            if (!favBtn) continue;
            const isFav = favoriteIds.has(id);
            const wasFav = favBtn.classList.contains('is-favorite');
            if (isFav !== wasFav) {
                favBtn.classList.toggle('is-favorite', isFav);
                favBtn.setAttribute('aria-pressed', String(isFav));
                const fountain = currentState.fountains.find((f) => f.id === id);
                const label = isFav ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti';
                favBtn.setAttribute('aria-label', fountain ? `${label}: ${fountain.name}` : label);
                favBtn.title = label;
                favBtn.innerHTML = iconHtml(isFav ? 'favorite' : 'favorite-outline', { size: 20 });
            }
        }
    }

    function update(nextState, nextActions) {
        if (disposed) return;
        currentState = nextState;
        if (nextActions) {
            currentActions = nextActions;
        }

        const totalCount = nextState.fountains.length;
        const filtered = nextState.filteredFountains;
        counter.textContent = `${filtered.length} di ${totalCount} fontane storiche e rionali`;

        const hasActiveFilters =
            nextState.searchQuery.length > 0 ||
            nextState.selectedAqueductId !== null ||
            nextState.selectedCategory !== null ||
            nextState.selectedRione !== null;

        clearFiltersBtn.hidden = !hasActiveFilters;

        if (searchInput.value !== nextState.searchQuery) {
            searchInput.value = nextState.searchQuery;
        }
        searchClearBtn.hidden = nextState.searchQuery.length === 0;

        const targetRione = nextState.selectedRione || '';
        if (rioneSelect.value !== targetRione) {
            rioneSelect.value = targetRione;
        }
        rioneWrap.classList.toggle('is-active', Boolean(nextState.selectedRione));

        for (const [category, btn] of categoryChips.entries()) {
            const isSelected = nextState.selectedCategory === category;
            btn.classList.toggle('is-active', isSelected);
            btn.setAttribute('aria-pressed', String(isSelected));
        }

        for (const [aqueductId, btn] of aqueductChips.entries()) {
            const isSelected = nextState.selectedAqueductId === aqueductId;
            btn.classList.toggle('is-active', isSelected);
            btn.setAttribute('aria-pressed', String(isSelected));
        }

        const isList = nextState.viewMode === 'list';
        listViewBtn.classList.toggle('is-active', isList);
        listViewBtn.setAttribute('aria-pressed', String(isList));
        gridViewBtn.classList.toggle('is-active', !isList);
        gridViewBtn.setAttribute('aria-pressed', String(!isList));

        cardsContainer.className = isList
            ? 'fountains-collection fountains-list'
            : 'fountains-collection fountains-grid';

        if (filtered.length === 0) {
            cardsContainer.hidden = true;
            emptyState.hidden = false;
            if (lastRenderedIdsKey !== '') {
                cardsContainer.innerHTML = '';
                cardElementsById.clear();
                lastRenderedIdsKey = '';
            }
            return;
        }

        cardsContainer.hidden = false;
        emptyState.hidden = true;

        const idsKey = filtered.map((f) => f.id).join('|');
        if (idsKey !== lastRenderedIdsKey) {
            const fragment = document.createDocumentFragment();
            cardElementsById.clear();

            for (const fountain of filtered) {
                const card = createFountainCard(fountain, {
                    isFavorite: nextState.favoriteIds.has(fountain.id),
                    onOpen: (id) => currentActions.openDetail(id),
                    onToggleFavorite: (id) => currentActions.toggleFavorite(id)
                });
                cardElementsById.set(fountain.id, card);
                fragment.appendChild(card);
            }

            cardsContainer.innerHTML = '';
            cardsContainer.appendChild(fragment);
            lastRenderedIdsKey = idsKey;
        } else {
            syncFavoriteButtons(nextState.favoriteIds);
        }
    }

    update(state, actions);

    return {
        update,
        cleanup() {
            disposed = true;
            cardElementsById.clear();
            container.innerHTML = '';
        }
    };
}
