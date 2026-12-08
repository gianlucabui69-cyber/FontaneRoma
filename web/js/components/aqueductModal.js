import { iconHtml } from '../icons.js';

function createMetaRow(iconName, label, value) {
    const row = document.createElement('div');
    row.className = 'aqueduct-meta-row';

    const iconWrap = document.createElement('span');
    iconWrap.className = 'aqueduct-meta-icon';
    iconWrap.innerHTML = iconHtml(iconName, { size: 17 });

    const textCol = document.createElement('div');
    textCol.className = 'aqueduct-meta-content';

    const labelEl = document.createElement('span');
    labelEl.className = 'aqueduct-meta-label';
    labelEl.textContent = label;

    const valueEl = document.createElement('span');
    valueEl.className = 'aqueduct-meta-value';
    valueEl.textContent = value || '';

    textCol.append(labelEl, valueEl);
    row.append(iconWrap, textCol);
    return row;
}

export function openAqueductModal(aqueduct, relatedFountains, currentFountainId, onSelectFountain) {
    if (!aqueduct) {
        return () => {};
    }

    const previousActiveElement = document.activeElement;
    let isClosed = false;

    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';

    const dialog = document.createElement('div');
    dialog.className = 'aqueduct-modal';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'aqueduct-modal-title');
    dialog.tabIndex = -1;

    // Header
    const header = document.createElement('div');
    header.className = 'aqueduct-modal-header';

    const titleGroup = document.createElement('div');
    titleGroup.className = 'aqueduct-modal-title-group';

    const emblem = document.createElement('div');
    emblem.className = 'aqueduct-modal-emblem';
    emblem.innerHTML = iconHtml('water-drop', { size: 22 });

    const headings = document.createElement('div');
    const title = document.createElement('h2');
    title.id = 'aqueduct-modal-title';
    title.className = 'aqueduct-modal-title';
    title.textContent = aqueduct.name || '';

    const latin = document.createElement('p');
    latin.className = 'aqueduct-modal-latin';
    latin.textContent = aqueduct.latinName || '';

    headings.append(title, latin);
    titleGroup.append(emblem, headings);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'modal-close-btn';
    closeBtn.setAttribute('aria-label', 'Chiudi scheda acquedotto');
    closeBtn.innerHTML = '<span aria-hidden="true">&times;</span>';

    header.append(titleGroup, closeBtn);

    // Body
    const body = document.createElement('div');
    body.className = 'aqueduct-modal-body';

    const metaList = document.createElement('div');
    metaList.className = 'aqueduct-meta-list';
    metaList.append(
        createMetaRow('calendar', 'Epoca romana', aqueduct.ancientEra),
        createMetaRow('account-balance', 'Ripristino papale', aqueduct.papalRestoration),
        createMetaRow('location', 'Sorgenti', aqueduct.source)
    );

    const desc = document.createElement('p');
    desc.className = 'aqueduct-modal-desc';
    desc.textContent = aqueduct.description || '';

    body.append(metaList, desc);

    // Related fountains
    const others = Array.isArray(relatedFountains)
        ? relatedFountains.filter((f) => f && f.id !== currentFountainId)
        : [];

    if (others.length > 0) {
        const divider = document.createElement('hr');
        divider.className = 'aqueduct-modal-divider';

        const relatedHeading = document.createElement('h3');
        relatedHeading.className = 'aqueduct-related-heading';
        relatedHeading.textContent = `Altre fontane alimentate (${others.length})`;

        const relatedList = document.createElement('div');
        relatedList.className = 'aqueduct-related-list';

        for (const fountain of others) {
            const itemBtn = document.createElement('button');
            itemBtn.type = 'button';
            itemBtn.className = 'aqueduct-related-item';

            const itemInfo = document.createElement('span');
            itemInfo.className = 'aqueduct-related-info';

            const itemName = document.createElement('span');
            itemName.className = 'aqueduct-related-name';
            itemName.textContent = fountain.name || '';

            const itemRione = document.createElement('span');
            itemRione.className = 'aqueduct-related-rione';
            itemRione.textContent = `Rione ${fountain.rione}`;

            itemInfo.append(itemName, itemRione);

            const itemAction = document.createElement('span');
            itemAction.className = 'aqueduct-related-action';
            itemAction.textContent = 'Apri →';

            itemBtn.append(itemInfo, itemAction);
            itemBtn.addEventListener('click', () => {
                close();
                if (typeof onSelectFountain === 'function') {
                    onSelectFountain(fountain.id);
                }
            });

            relatedList.appendChild(itemBtn);
        }

        body.append(divider, relatedHeading, relatedList);
    }

    dialog.append(header, body);
    backdrop.appendChild(dialog);

    const handleKeyDown = (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            close();
        }
    };

    const handleBackdropClick = (e) => {
        if (e.target === backdrop) {
            close();
        }
    };

    function close() {
        if (isClosed) {
            return;
        }
        isClosed = true;
        document.removeEventListener('keydown', handleKeyDown);
        backdrop.removeEventListener('click', handleBackdropClick);
        backdrop.remove();
        document.body.classList.remove('modal-open');

        if (previousActiveElement && typeof previousActiveElement.focus === 'function' && document.contains(previousActiveElement)) {
            previousActiveElement.focus();
        }
    }

    closeBtn.addEventListener('click', close);
    backdrop.addEventListener('click', handleBackdropClick);
    document.addEventListener('keydown', handleKeyDown);

    document.body.classList.add('modal-open');
    document.body.appendChild(backdrop);
    closeBtn.focus();

    return close;
}
