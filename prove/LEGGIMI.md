# Prove automatiche del portale commerciale

Si lanciano **prima di ogni pubblicazione** (merge su main). Se una prova non passa, non si pubblica.

```
cd prove
npm install          # solo la prima volta
node esegui.js       # tutte le prove, circa 1 minuto
node esegui.js --solo=ordine,finestre
```

Serve Google Chrome (o Chromium) installato; il percorso si può indicare con `CHROME=...`.
Il portale gira in locale con un Supabase finto (`finto-supabase.js` + `dati.js`): nessuna richiesta arriva al database vero, nessuna mail parte.

## Cosa controllano

| Prova | Cosa verifica |
|---|---|
| avvio | il portale si apre sulla Home, con i riquadri, senza errori |
| navigazione | da ogni riquadro si torna alla Home pulita, sia col gesto indietro sia con ‹ Home |
| navigazione-rete-lenta | lo stesso con la rete lenta, tornando prima che la pagina abbia finito di caricare |
| finestre | il gesto indietro chiude foto e documenti come Chiudi, senza uscire dalla pagina |
| ordine | ordine completo: "Quando carichi?" obbligatorio, data di oggi, una sola mail, PDF e CSV Mexal allegati, quantità nella casella giusta del PDF, nome in stampa, bozza svuotata |
| foglio-posizioni | ogni prodotto di prova ha la casella Q.tà all'altezza del suo nome nel foglio di carico |
| foglio-immagini | img/modulo-1.webp e modulo-2.webp corrispondono alle pagine del foglio PDF (errore del 10/11/2026) |
| foglio-grafica | la grafica del foglio è uguale al riferimento approvato in `riferimenti/` (errore del 27-30/11/2026) |

## Quando cambia il foglio di carico

1. `foglio-grafica` non passa: è normale. Guardare `risultati/differenze-foglio-pagina-N.png` (in rosso cosa è cambiato) e `foglio-pagina-N-nuovo.png`, confrontandoli col foglio precedente.
2. Se le differenze sono solo quelle volute: `node esegui.js --aggiorna-riferimenti` e committare i nuovi `riferimenti/`.
3. Aggiornare in `dati.js` le posizioni dei prodotti di prova se sono cambiate (sono copiate dal database).

`risultati/` (screenshot, PDF dell'ordine di prova, differenze) non va su GitHub.
