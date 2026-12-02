# ARTICOLI_TOOL - logica articolo che invita a usare un tool

Riferimento vivo: `/strumenti/ripara-pdf/` + il suo articolo di blog collegato.
Vale per OGNI tool (vero o smoke test). Dove sta cosa: `docs/MAPPA.md`. Procedure base: `docs/RICETTE.md`.

## Logica in una riga
L'articolo risponde al problema ("come apro un .p7m", "come riparo un pdf") e nel primo blocco utile manda il lettore sul tool. L'articolo NON sostituisce il tool e non spiega la soluzione manuale: deve convenire cliccare.

## Struttura (sempre questo ordine)
1. **Titolo H1 con intento di ricerca**: "Come [verbo] [cosa] online gratis" o "[Problema]: cos'è e come risolverlo".
2. **Intro 2-3 righe**: ripete il problema con parole da query reale (`seo_strumenti.json` / Search Console), nessuna premessa lunga.
3. **"Cos'è" (H2, breve)**: solo se il problema ha bisogno di una spiegazione minima (es. cos'è un P7M). Se il problema è ovvio, salta questo blocco.
4. **"Come fare" (H2) -> link al tool entro le prime righe**: passi numerati, 3-4 massimo:
   1. Apri lo strumento `[Nome tool](/strumenti/slug/)`.
   2. Carica/incolla/trascina il file o il testo.
   3. Scarica o copia il risultato.
   - Riga fissa sotto i passi se il tool e' vero e lato-browser: "Tutto avviene nel browser: il file non viene caricato su nessun server e resta sul tuo dispositivo."
5. **1-2 blocchi H2 per i casi limite** (es. "Se il documento è firmato più volte", "Se il file è troppo grande"). Intercettano query lunghe/specifiche.
6. **FAQ (H2 "Domande frequenti" + 3 H2 domanda)**: stesso schema del post P7M. Rispondono a query tipo "posso farlo da telefono", "è sicuro", "serve installare qualcosa".

## Se il tool è SMOKE TEST (non vero)
- Non promettere che funziona già. Frase tipo: "Lo strumento è in arrivo e lo stiamo aprendo a gruppi" oppure lascialo implicito e lascia che sia il tool stesso a mostrare l'errore guidato (vedi sotto).
- Non scrivere mai "funziona" o "gratis e immediato" per uno smoke test: dillo in modo che regga anche se il tool non fa nulla.
- Il link va comunque messo: l'obiettivo dell'articolo e' portare clic e dati di interesse (Search Console), il tool stesso gestisce cosa succede dopo.

## Comportamento del tool quando non è ancora vero (collegato, non parte dell'articolo)
Quando l'utente fa clic su sfoglia/carica/incolla su un tool smoke test, il tool NON deve dare un risultato finto: deve mostrare "C'è un problema" con bottone "Contatta l'assistenza" verso `/contatti/?strumento=<id-tool>` (`/en/contact/` in EN). Così si intercetta l'interesse reale senza fingere una funzione che non c'è. Vedi `assets/js/freetool.js`.

## Dati prima di scrivere
- Guarda Search Console (query/clic/impressioni) prima di scegliere il prossimo articolo+tool: query con più impressioni/posizione migliore = priorità.
- Scrivi l'articolo per la query che già compare, non per quella che immagini tu.
- Un articolo per tool (no cannibalizzazione); se una query ha varianti EN, articolo gemello in `en/_posts/` con lo stesso tool di destinazione.

## Checklist veloce prima di pubblicare
- [ ] Il link al tool compare entro il primo H2 "Come fare", non in fondo.
- [ ] FAQ con almeno 2-3 domande reali (telefono, sicurezza, installazione).
- [ ] Se smoke test: nessuna promessa di funzionamento immediato.
- [ ] `ref` univoco, `permalink` coerente con `/blog/slug/` o `/en/blog/slug/` (slug-en diverso se serve).
- [ ] SEO/FAQ aggiunte anche nel json del tool se mancanti (`_data/...` o `automation/seo_strumenti.json`).
