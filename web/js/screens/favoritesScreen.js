import { iconHtml } from '../icons.js';
import { createFountainCard } from '../components/fountainCard.js';

export function renderFavoritesScreen(container, state, actions) {
    let currentState = state;
    let currentActions = actions;
    let disposed = false;

    const section = document.createElement('section');
    section.className = 'favorites-screen';

    const header = document.createElement('div');
    header.className = 'favorites-header';

    const title = document.createElement('h1');
    title.className = 'screen-title';
    title.textContent = 'Fontane Preferite';

    const subtitle = document.createElement('p');
    subtitle.className = 'screen-subtitle';

    header.append(title, subtitle);

    const cardsContainer = document.createElement('div');
    cardsContainer.className = 'fountains-collection fountains-grid';

    const emptyState = document.createElement('div');
    emptyState.className = 'empty-state';
    emptyState.hidden = true;
    emptyState.innerHTML = `
        <div class="empty-state-icon empty-state-icon--primary">${iconHtml('favorite-outline', { size: 48 })}</div>
        <h2 class="empty-state-title">Nessuna fontana salvata</h2>
        <p class="empty-state-text">Tocca il cuore su una fontana per aggiungerla ai tuoi preferiti e creare il tuo percorso romano.</p>
    `;

    const exploreBtn = document.createElement('a');
    exploreBtn.className = 'btn-primary empty-state-btn';
    exploreBtn.href = '#/explore';
    exploreBtn.textContent = 'Esplora le fontane';
    emptyState.appendChild(exploreBtn);

    section.append(header, cardsContainer, emptyState);
    container.appendChild(section);

    function update(nextState, nextActions) {
        if (disposed) return;
        currentState = nextState;
        if (nextActions) {
            currentActions = nextActions;
        }

        const favoriteFountains = nextState.fountains.filter((f) =>
            nextState.favoriteIds.has(f.id)
        );

        subtitle.textContent = `${favoriteFountains.length} fontane salvate nel tuo itinerario`;

        const isList = nextState.viewMode === 'list';
        cardsContainer.className = isList
            ? 'fountains-collection fountains-list'
            : 'fountains-collection fountains-grid';

        if (favoriteFountains.length === 0) {
            cardsContainer.hidden = true;
            cardsContainer.innerHTML = '';
            emptyState.hidden = false;
            return;
        }

        emptyState.hidden = true;
        cardsContainer.hidden = false;

        const fragment = document.createDocumentFragment();
        for (const fountain of favoriteFountains) {
            const card = createFountainCard(fountain, {
                isFavorite: true,
                onOpen: (id) => currentActions.openDetail(id),
                onToggleFavorite: (id) => currentActions.toggleFavorite(id)
            });
            fragment.appendChild(card);
        }

        cardsContainer.innerHTML = '';
        cardsContainer.appendChild(fragment);
    }

    update(state, actions);

    return {
        update,
        cleanup() {
            disposed = true;
            container.innerHTML = '';
        }
    };
}
