# Il mio lettore

Lettore di PDF, EPUB, Word, testi, pagine web salvate, fumetti CBZ e immagini. Si installa sul telefono e funziona anche senza connessione. I libri restano sul dispositivo: non passano da questo deposito.

**Indirizzo per installarlo:** https://antococco87-hub.github.io/lettore/

**Applicazione Android (compare in «Apri con»):** https://antococco87-hub.github.io/lettore/lettore.apk

## Contenuto

- `docs/`: la versione installabile, servita da GitHub Pages.
- `sorgenti/`: la pagina, il programma e le librerie. `node sorgenti/crea-versione-unica.mjs` rigenera i file in `sorgenti/telefono/` (da copiare in `docs/`) e il file unico per il computer.

- `sorgenti/android/`: l'applicazione Android; `costruisci.sh` la ricostruisce. La chiave di firma non è nel deposito.

## Librerie usate

PDF.js (Apache 2.0), pdf-lib (MIT), JSZip (MIT o GPLv3), mammoth.js (BSD a 2 clausole), marked (MIT), DOMPurify (MPL 2.0 o Apache 2.0).
