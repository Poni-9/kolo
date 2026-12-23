# Kolo pesmi

Zavrtiš dve kolesi: eno izbere pesem, drugo tonaliteto. Aplikacija za vajo klavirja po posluhu.

Živa stran: https://poni-9.github.io/kolo/

## Kaj zna

- **Kolo**: potegneš kolo pesmi ali kolo durov in molov. Nič se ne ponovi, dokler ni bilo vse na vrsti. Vrti se tudi s pedalom ali tipkovnico (preslednica, PageDown, PageUp).
- **Pesem**: izvirna tonaliteta, več klavirskih izvedb, zanka in hitrost, akordi v vsaki tonaliteti, spremljava, opombe in posnetki.
- **Poslušaj**: neprekinjene klavirske izvedbe. Všeček da pesem na kolo, »Ni zame« uči izbor.
- **Dodaj**: naslovi, opis (»10 rock balad«), YouTube povezava ali glas.
- **Vaja**: vzorci za levo roko, posluh, zaznava tonalitete z mikrofonom, posnetki in napredek.

## Kako je narejeno

Statična stran brez gradnje in brez strežnika: navadni moduli JavaScript, ena datoteka CSS. Vsi podatki so v brskalniku (`localStorage`, posnetki v IndexedDB).

| Datoteka | Naloga |
| --- | --- |
| `js/store.js` | podatki, prenos iz stare različice, združevanje dveh naprav |
| `js/theory.js` | tonalitete, akordi, prestavljanje |
| `js/wheel.js`, `js/home.js` | fizika in risanje koles, prva stran |
| `js/gemini.js`, `js/brain.js` | izbira modela in omejitve, vprašanja za Gemini |
| `js/tube.js`, `js/finder.js`, `js/rank.js` | YouTube, iskanje in ocenjevanje izvedb |
| `js/radio.js`, `js/player.js` | Poslušaj in predvajalnik |
| `js/songpage.js`, `js/chords.js` | stran pesmi in akordi |
| `js/practice.js`, `js/patterns.js`, `js/band.js`, `js/hearing.js`, `js/ear.js`, `js/recorder.js` | Vaja |
| `js/sync.js` | telefon in tablica prek Google Driva (vklop v `data/config.js`) |
| `data/songs.js`, `data/pianists.js` | začetna zbirka |

## Objava

GitHub Pages streže vejo `gh-pages`. Ob vsaki spremembi povečaj `VERSION` v `js/settings.js` in `V` v `sw.js` na isto vrednost. Nov modul dodaj tudi na seznam `FILES` v `sw.js`.

Naslov z `?preizkus` uporablja ločeno shrambo, zato lahko preizkušaš brez skrbi za svoje podatke.

## Ključi

Gemini ključ vpiše vsak sam v Nastavitvah. Ostane na napravi, ni v tej kodi, v izvozu in ne v usklajevanju. `CID` v `js/tube.js` je javna oznaka aplikacije za prijavo v Google in ni skrivnost.

## Zahvale

- Zvok klavirja: [Salamander Grand Piano](https://sfzinstruments.github.io/pianos/salamander), Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Izbor tonov, skrajšan in pretvorjen v MP3.
- Pisava: [Archivo](https://github.com/Omnibus-Type/Archivo), SIL Open Font License (`font/OFL.txt`).
