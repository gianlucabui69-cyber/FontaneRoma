# Fontane di Roma

Guida alle fontane storiche e monumentali di Roma (sia famose che rionali), disponibile sia come **app Android nativa** (Kotlin + Jetpack Compose) sia come **applicazione web** compatibile con qualsiasi browser.

## Funzionalità
- **Esplora**: elenco completo delle 33 fontane storiche e rionali con foto reali (Wikimedia Commons), ricerca testuale e filtri per **Rione**, **Categoria** (*Monumentale* / *Rionale*) e **Acquedotto**.
- **Scheda Storica**: anno di costruzione, architetto/scultore, committente, cenni storici, ubicazione esatta e scheda dell'acquedotto che la alimenta (*Acqua Vergine*, *Acqua Felice*, *Acqua Paola*, *Acqua Pia Antica Marcia*).
- **Mappa Interattiva**: mappa OpenStreetMap con tutte le fontane e pulsante diretto **"Indicazioni in Google Maps"**.
- **Preferiti**: salvataggio locale delle fontane preferite.
- **Tema "Roma Classica"**: toni travertino, rosso porfido e blu acqua con supporto al **Tema Scuro**.

## Struttura del progetto
- `app/` — Progetto Android nativo (Kotlin, Jetpack Compose, Material 3, osmdroid, Coil).
- `app/src/main/assets/` — Dataset curati `fountains.json` e `aqueducts.json` condivisi da Android e Web.
- `web/` — Versione browser zero-build (HTML, CSS, ES Modules, Leaflet + OpenStreetMap).

## Pubblicazione online su GitHub Pages
1. Carica l'intero repository su GitHub (branch `main`).
2. Apri **Settings → Pages** nel repository.
3. Sotto **Build and deployment → Source**, seleziona **Deploy from a branch**.
4. Seleziona il branch **`main`** e la cartella **`/ (root)`**, poi clicca **Save**.
5. L'applicazione web sarà accessibile all'indirizzo `https://<tuo-username>.github.io/<nome-repository>/` (il file `index.html` nella root reindirizza automaticamente a `/web/`).

## Avvio locale su Windows (versione Web)
Fai doppio clic su `web/FontaneDiRoma.cmd` oppure esegui `web/server.ps1` e apri `http://127.0.0.1:8765/web/`.
