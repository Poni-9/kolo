# Kolo pesmi

Zavrtiš dve kolesi: eno izbere pesem, drugo tonaliteto. Aplikacija za vajo klavirja po posluhu.

Živa stran: https://poni-9.github.io/kolo/

## Kaj zna

- **Kolo**: potegneš kolo pesmi ali kolo durov in molov. Nič se ne ponovi, dokler ni bilo vse na vrsti. Vrti se tudi s pedalom ali tipkovnico (preslednica, PageDown, PageUp).
- **Pesem**: izvirna tonaliteta, več klavirskih izvedb, zanka in hitrost, akordi v vsaki tonaliteti, spremljava, osem korakov učenja, opombe in posnetki.
- **Sklopi**: Všečkane, Lahki bengerji, zbirke in tvoji izbori (kot playliste). Vsak gre lahko sam na kolo ali na postajo v Poslušaj.
- **Poslušaj**: neprekinjene klavirske izvedbe. Všeček da pesem na kolo, »Ni zame« uči izbor. Glasba igra naprej tudi drugje v aplikaciji, »V ozadju« pa vrsto pošlje na seznam v YouTube Music.
- **Dodaj**: naslovi, opis (»10 rock balad«), YouTube povezava ali glas.
- **Vaja**: Danes (vodena vaja 10, 20 ali 30 minut), 34 tehnik za levo roko, desno roko in barve akordov na klaviaturi in v notah, posluh, akordi na zahtevo z mikrofonom ali MIDI, posnetki z meritvami, napredek.

## Kako je narejeno

Statična stran brez strežnika. Vsi podatki so v brskalniku (`localStorage`, posnetki v IndexedDB).

Ureja se samo izvorna koda: `stran.html`, `app.css`, `js/` in `data/`. Datoteki `index.html` in `app/ostalo.js` naredi orodje.

| Datoteka | Naloga |
| --- | --- |
| `stran.html`, `app.css` | stran in slog; `stran.html` se odpre tudi sama, brez zlaganja |
| `js/app.js`, `js/ostalo.js` | zagon: najprej kolesi, nato vse ostalo |
| `js/store.js` | podatki, prenos iz stare različice, združevanje dveh naprav |
| `js/theory.js` | tonalitete, akordi, prestavljanje |
| `js/wheel.js`, `js/home.js` | fizika in risanje koles, prva stran |
| `js/gemini.js`, `js/brain.js` | izbira modela in omejitve, vprašanja za Gemini |
| `js/tube.js`, `js/finder.js`, `js/rank.js` | YouTube, iskanje in ocenjevanje izvedb |
| `js/radio.js`, `js/player.js` | Poslušaj in predvajalnik |
| `js/songpage.js`, `js/chords.js` | stran pesmi in akordi |
| `js/skills.js`, `js/today.js`, `js/ladder.js` | pot: stopnje, tehnike, koraki pesmi, naloga s kolesa, današnja vaja |
| `js/trainer.js`, `js/patterns.js`, `js/right.js`, `js/band.js`, `js/staff.js` | vadnica: vzorci, desna roka in barve akordov, spremljava, notni zapis |
| `js/hearing.js`, `js/drill.js`, `js/ear.js` | posluh, akordi na zahtevo, zaznava tonov in tonalitete |
| `js/recorder.js`, `js/measure.js`, `js/coach.js` | posnetki, meritve (tempo, ustavljanja, glasnost, tonaliteta), nasvet |
| `js/practice.js` | stran Vaja in napredek |
| `js/sets.js`, `js/list.js` | svoji izbori in seznam pesmi |
| `js/sync.js` | telefon in tablica prek Google Driva (vklop v `data/config.js`) |
| `data/songs.js`, `data/izvedbe.js`, `data/pianists.js`, `data/akordi.js` | začetna zbirka: naslovi s težavnostjo, posnetki, pianisti, akordi 57 pesmi |
| `orodja/zlozi.mjs` | priprava za objavo |

## Objava

1. Povečaj `VERSION` v `js/settings.js`.
2. `cd orodja && npm install && npm run zlozi`. Orodje vstavi kolesi v samo stran (zato se odpre z enim zahtevkom) in različico vpiše tudi v `sw.js`.
3. Potisni na `main` in `gh-pages`. GitHub Pages streže vejo `gh-pages`.

Naslov z `?preizkus` uporablja ločeno shrambo, zato lahko preizkušaš brez skrbi za svoje podatke.

## Ključi

Gemini ključ vpiše vsak sam v Nastavitvah. Ostane na napravi, ni v tej kodi, v izvozu in ne v usklajevanju. `CID` v `js/tube.js` je javna oznaka aplikacije za prijavo v Google in ni skrivnost.

## Zahvale

- Zvok klavirja: [Salamander Grand Piano](https://sfzinstruments.github.io/pianos/salamander), Alexander Holm, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Izbor tonov, skrajšan in pretvorjen v MP3.
- Pisava: [Archivo](https://github.com/Omnibus-Type/Archivo), SIL Open Font License (`font/OFL.txt`).
- Notni znaki: obrisi iz pisave [Bravura](https://github.com/steinbergmedia/bravura), Steinberg, SIL Open Font License (`font/OFL-Bravura.txt`).
- Melodije v vadnici so v javni lasti: Oda radosti, When the Saints Go Marching In, Amazing Grace.

## Kako zanesljive so meritve

Preverjeno na 120 umetnih posnetkih iz vzorcev klavirja s šumom in odmevom sobe: tempo pravi ali natanko polovičen oziroma dvojen pri vseh, tonaliteta pri 103, najdenih 74 od 100 ustavljanj in 2 lažni. Zgrešena so večinoma v zelo šumnih posnetkih. Na pravem telefonu to ni preverjeno.
