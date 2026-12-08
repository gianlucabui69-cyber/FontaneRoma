import { iconHtml } from '../icons.js';

export function createFountainImage(imageUrl, alt, { className = '', lazy = true } = {}) {
    const wrap = document.createElement('div');
    wrap.className = className ? `fountain-image-wrap is-loading ${className}` : 'fountain-image-wrap is-loading';

    const img = document.createElement('img');
    img.className = 'fountain-image-el';
    img.alt = alt || '';
    img.referrerPolicy = 'no-referrer';
    img.setAttribute('referrerpolicy', 'no-referrer');
    if (lazy) {
        img.loading = 'lazy';
    }

    const fallback = document.createElement('div');
    fallback.className = 'fountain-image-fallback';
    fallback.setAttribute('aria-hidden', 'true');
    fallback.innerHTML = `
        <span class="fountain-image-fallback-icon">${iconHtml('water-drop', { size: 32 })}</span>
        <span class="fountain-image-fallback-text">Foto non disponibile</span>
    `;

    const markLoaded = () => {
        wrap.classList.remove('is-loading', 'is-error');
        wrap.classList.add('is-loaded');
    };

    const markError = () => {
        wrap.classList.remove('is-loading', 'is-loaded');
        wrap.classList.add('is-error');
        fallback.removeAttribute('aria-hidden');
    };

    img.addEventListener('load', markLoaded);
    img.addEventListener('error', markError);

    wrap.append(img, fallback);

    if (typeof imageUrl === 'string' && imageUrl.trim().length > 0) {
        img.src = imageUrl;
        if (img.complete && img.naturalWidth > 0) {
            markLoaded();
        }
    } else {
        markError();
    }

    return wrap;
}

export function createFountainCard(fountain, { isFavorite, onOpen, onToggleFavorite }) {
    const card = document.createElement('article');
    card.className = 'fountain-card';
    card.dataset.fountainId = fountain.id;
    card.tabIndex = 0;

    const media = document.createElement('div');
    media.className = 'fountain-card-media';

    const imageWrap = createFountainImage(fountain.imageUrl, fountain.name, {
        className: 'fountain-card-image',
        lazy: true
    });

    const categoryBadge = document.createElement('span');
    categoryBadge.className = 'fountain-category-badge';
    categoryBadge.textContent = fountain.category || '';

    const favBtn = document.createElement('button');
    favBtn.type = 'button';
    favBtn.className = isFavorite ? 'fountain-fav-btn is-favorite' : 'fountain-fav-btn';
    favBtn.setAttribute('aria-pressed', String(Boolean(isFavorite)));
    const favLabel = isFavorite ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti';
    favBtn.setAttribute('aria-label', `${favLabel}: ${fountain.name}`);
    favBtn.title = favLabel;
    favBtn.innerHTML = iconHtml(isFavorite ? 'favorite' : 'favorite-outline', { size: 20 });

    favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof onToggleFavorite === 'function') {
            onToggleFavorite(fountain.id);
        }
    });

    media.append(imageWrap, categoryBadge, favBtn);

    const body = document.createElement('div');
    body.className = 'fountain-card-body';

    const title = document.createElement('h2');
    title.className = 'fountain-card-title';
    title.textContent = fountain.name || '';

    const meta = document.createElement('div');
    meta.className = 'fountain-card-meta';
    meta.innerHTML = `<span class="fountain-card-meta-icon">${iconHtml('location', { size: 15 })}</span>`;
    const metaText = document.createElement('span');
    metaText.className = 'fountain-card-meta-text';
    metaText.textContent = `Rione ${fountain.rione} · ${fountain.year}`;
    meta.appendChild(metaText);

    const footer = document.createElement('div');
    footer.className = 'fountain-card-footer';

    const aqueductPill = document.createElement('span');
    aqueductPill.className = 'fountain-aqueduct-pill';
    aqueductPill.innerHTML = `<span class="fountain-aqueduct-pill-icon">${iconHtml('water-drop', { size: 14 })}</span>`;
    const aqueductLabel = document.createElement('span');
    aqueductLabel.textContent = fountain.aqueductName || '';
    aqueductPill.appendChild(aqueductLabel);

    const cta = document.createElement('span');
    cta.className = 'fountain-card-cta';
    cta.textContent = 'Scopri di più →';

    footer.append(aqueductPill, cta);
    body.append(title, meta, footer);
    card.append(media, body);

    card.addEventListener('click', () => {
        if (typeof onOpen === 'function') {
            onOpen(fountain.id);
        }
    });

    card.addEventListener('keydown', (e) => {
        if (e.target === card && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            if (typeof onOpen === 'function') {
                onOpen(fountain.id);
            }
        }
    });

    return card;
}
