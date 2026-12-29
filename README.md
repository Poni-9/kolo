# Kolo pesmi

Zavrtiš dve kolesi: eno izbere pesem, drugo tonaliteto. Vsaka pesem, vsak posnetek in vsaka tehnika ima svojo vadnico, ki te nauči, kako se zaigra.

Živa stran: https://poni-9.github.io/kolo/

## Kaj zna

- **Kolo**: potegneš kolo pesmi ali kolo durov in molov. Nič se ne ponovi, dokler ni bilo vse na vrsti. Vrti se tudi s pedalom ali tipkovnico (preslednica, PageDown, PageUp).
- **Vadnica**: pesem razdeli na kratke dele in jih vadi po vrsti: desna, leva, obe, v tempu. Toni padajo na tipke, s prsti in po želji z notami. Štirje načini: *Pokaži* (zaigra), *Na uho* (frazo slišiš in jo poiščeš sam, pove samo višje ali nižje), *Počakaj* (gre naprej, ko zaigraš prav), *Skupaj* (igra drugo roko). Posluša prek mikrofona, MIDI ali tipk na zaslonu. Izvedbe z YouTuba se učiš po frazah, na uho; Gemini lahko pove, kaj v katerem delu počneta roki. Deli, ki se ponovijo, štejejo samo enkrat.
- **Note izvedb**: gumb Note pri vsaki všečkani izvedbi vodi do not pianista (opis videa, MuseScore) in odpre datoteko MIDI ali MusicXML; zapis ostane, kakršen je, doda se akord nad vsakim taktom in PDF. Akord, ki je na vrsti, je med igranjem vedno na vrhu.
- **Note iz posnetka**: iz zvočne datoteke ali lastnega posnetka klavirja napiše note, ton za tonom, z rokama, takti, akordi in tonaliteto. Vse se izračuna na napravi. Zapis se da popraviti (takt, tonaliteta, roka, posamezen ton), shraniti kot PDF (A4, akord nad vsakim taktom), MusicXML ali MIDI, iz njega pa takoj nastane vadnica v treh stopnjah: melodija in bas, brez okraskov, točno po posnetku.
- **Pesem**: izvirna tonaliteta, več klavirskih izvedb, zanka in hitrost, akordi v vsaki tonaliteti, spremljava, osem korakov učenja, opombe in posnetki.
- **Sklopi**: Všečkane, Lahki bengerji, zbirke in tvoji izbori (kot playliste). Vsak gre lahko sam na kolo ali na postajo v Poslušaj.
- **Poslušaj**: neprekinjene klavirske izvedbe. Všeček da pesem na kolo, »Ni zame« uči izbor. Glasba igra naprej tudi drugje v aplikaciji, »V ozadju« pa vrsto pošlje na seznam v YouTube Music.
- **Dodaj**: naslovi, opis (»10 rock balad«), YouTube povezava ali glas.
- **Vaja**: Danes (vodena vaja 10, 20 ali 30 minut), 34 tehnik za levo roko, desno roko in barve akordov, posluh, akordi na zahtevo z mikrofonom ali MIDI, posnetki z meritvami, napredek.

## Kako je narejeno

Statična stran brez strežnika. Vsi podatki so v brskalniku (`localStorage`, posnetki in prepisane note v IndexedDB). Tudi prepis zvoka v note in poslušanje tečeta na napravi; zvok je ne zapusti.

Ureja se samo izvorna koda: `stran.html`, `app.css`, `js/` in `data/`. Datoteke `index.html`, `note.html` in mapo `app` naredi orodje.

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
| `js/learn.js`, `js/lesson.js` | stran Vadnica in predvajalnik, ki je isti povsod |
| `js/material.js`, `data/melodije.js` | gradivo: iz akordov, iz melodij v javni lasti, iz tehnik in iz prepisov naredi isti zapis; lažje stopnje, razrez na dele |
| `js/watch.js` | vadnica po izvedbi: posnetek z YouTuba v kratkih frazah, ki se ponavljajo |
| `js/fall.js`, `js/fingers.js` | padajoči toni s klaviaturo, prsti |
| `js/listen.js` | poslušanje igranja: MIDI, mikrofon, dotik |
| `js/scores.js`, `js/sheets.js` | prepisane note, povezave do not iz opisa posnetka |
| `js/trainer.js`, `js/patterns.js`, `js/right.js`, `js/band.js` | tehnike: vzorci leve roke, desna roka in barve akordov, spremljava |
| `note/stran.*`, `note/slog.css` | stran z notami (`note.html`); ločena je zato, ker prepis računa z več jedri |
| `note/delavec.js`, `note/amt.js`, `note/beats.js` | delavec: zvok v tone in dobe |
| `note/takt.js`, `note/mreza.js`, `note/dobnik.js`, `note/gru.js` | takti, roki in melodija z majhnimi mrežami |
| `note/score.js`, `note/akordi.js` | ritem, predznaki, glasova, MusicXML in MIDI; akordi iz tonov |
| `note/uvoz.js`, `note/pdf.js`, `js/papers.js` | uvoz MIDI in MusicXML; PDF brez knjižnic; gumb Note |
| `note/m1`, `note/ort`, `note/verovio` | uteži mrež in knjižnici, naložijo se šele ob prvi rabi |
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
- Prepis zvoka: [Transkun V2](https://github.com/Yujia-Yan/Transkun) in [Beat This!](https://github.com/CPJKU/beat_this). Poslušanje: [Basic Pitch](https://github.com/spotify/basic-pitch). Izris not: [Verovio](https://www.verovio.org). Licence in podrobnosti: `note/licence/BERI.md`. Zaradi zbirk, na katerih so se mreže učile, je aplikacija samo za **nekomercialno rabo**.
- Melodije, ki jih aplikacija pozna sama, so v javni lasti (seznam v `data/melodije.js` in `js/right.js`). Melodij avtorsko zaščitenih pesmi v njej ni: te poiščeš na uho ali jih prepiše iz tvojega posnetka.

## Kako zanesljivo je

Izmerjeno na računalniku, na posnetkih, za katere je natančno znano, kaj je zaigrano. »Čez mikrofon« pomeni isti posnetek, predvajan skozi simuliran majhen zvočnik, sobo in telefonski mikrofon. Na pravem telefonu to ni izmerjeno.

**Note iz posnetka** (17 izsekov, 8179 tonov, od pop balad do Liszta)

| | čist posnetek | čez mikrofon |
| --- | --- | --- |
| zaigrani toni, ki jih najde | 96 od 100 | 95 od 100 |
| zapisani toni, ki so bili res zaigrani | 99,9 od 100 | 99,7 od 100 |

Zgrešeni so skoraj samo zelo tihi toni. Roka je prava pri 96 od 100 tonov, predznaki pri 98 od 100 pop skladb, akord pri 94 od 100 dob (ob pravih taktih, zbirka POP909). Najmanj zanesljivi so takti: začetek takta je pravi pri približno 85 od 100 v pop skladbah s stalnim tempom, v svobodno igrani klasiki precej manj. Zato jih je mogoče premakniti, razpoloviti ali natapkati ob posnetku.

**Poslušanje v vadnici**, čez mikrofon, počasna vaja (100 udarcev): 94 jih prizna ob pravem času, 2 prezgodaj, 3 pozno, 1 zgreši. Napačne sosednje tipke ni sprejel nikoli, napačno oktavo pa približno v polovici primerov. MIDI je natančen.

**Meritve lastnih posnetkov** (120 umetnih posnetkov s šumom in odmevom): tempo pravi ali natanko polovičen oziroma dvojen pri vseh, tonaliteta pri 103, najdenih 74 od 100 ustavljanj in 2 lažni.
