# Voxel Breach

[Zagraj na Vercelu](https://voxel-breach-pi.vercel.app/) · [Panel osobnego projektu](https://vercel.com/cwe13/voxel-breach)

Gra FPS roguelike dla jednego gracza. Działa w przeglądarce z WebGL 2. Ustawienia, rekordy i lista odkrytych broni są przechowywane lokalnie w przeglądarce. Odświeżenie strony kończy trwającą rozgrywkę.

## Jak grać

Przelot nad areną zapowiada pierwszy etap i każdy kolejny po przejściu przez portal bossa. Możesz go pominąć spacją lub dotknięciem ekranu. Jeśli w systemie włączysz ograniczenie ruchu, zobaczysz krótką zapowiedź ze stałej perspektywy. Walka i licznik czasu ruszają dopiero po zapowiedzi.

Flaga wskazuje numer areny, a czaszka liczbę pozostałych wrogów. Gwiazda przy pasku EXP pokazuje poziom postaci. Na dole znajdziesz zdrowie obok serca oraz ikonę broni z liczbą nabojów w magazynku i jego pojemnością.

Zaczynasz z pistoletem Sęp-12. Czerwone punkty na radarze wskazują wrogów, fioletowy wyróżnia elitę, a złoto-czerwony oznacza bossa. Trafiaj w głowy i rdzenie. Złota liczba oznacza obrażenia krytyczne. Wybiegnij z oznaczonych pól, zejdź z linii strzału lub szarży i przeskakuj fale uderzeniowe.

Po wyeliminowaniu wszystkich przeciwników podejdź do turkusowego portalu. Po walce z bossem możesz najpierw otworzyć złotą skrzynię. Przejście na kolejny poziom gry uzupełnia magazynki i przywraca do 16 PZ. Nowy etap zaczynasz z pełnym zdrowiem. Przejdź przez portal na poziomie 100, aby ukończyć grę.

| Sterowanie | Działanie |
| --- | --- |
| WASD, Shift | Ruch i sprint |
| Spacja | Skok, także na niskie osłony |
| C | Wślizg w kierunku ruchu lub do przodu, odnawia się po 3,25 s |
| Mysz, LPM, PPM | Obrót, strzał, celowanie |
| V | Cios nożem, który przerywa przeładowanie i może trafić do trzech wrogów przed tobą |
| R | Przeładowanie |
| Rolka albo 1–9 | Wybór broni |
| E | Otwarcie skrzyni, podniesienie broni, przejście przez portal |
| Q | Zostawienie broni w otwartej skrzyni |
| 1–3 podczas awansu | Wybór karty |
| Esc lub P | Pauza |

Na telefonie lewy drążek odpowiada za ruch. Przesuwaj palcem po prawej części ekranu, aby rozglądać się i celować. Przytrzymaj przycisk strzału, aby kontynuować ogień. Dotknij ikony noża, aby wykonać zamach.

W ustawieniach gry czułość myszy i czułość podczas celowania można zmieniać osobno. Zakładka Celownik zawiera podgląd celownika z biodra i świetlnego punktu w przybliżeniu. Po przeładowaniu naciśnij ponownie przycisk strzału, aby rozpocząć nową serię.

## Areny i rozwój postaci

**Poziom gry** to numer areny od 1 do 100. Każdy etap ma dziesięć proceduralnych map o wymiarach 50 × 56 m z różnymi układami osłon. W połowie etapu (5, 15, …, 95) pojawia się elita. Na ostatniej arenie każdego etapu czeka boss. Tylko tam po walce pojawia się skrzynia z bronią. Najpierw wypadają brakujące modele, potem warianty wyższej rzadkości. Możesz zostawić broń lub całkiem pominąć skrzynię.

| Etap | Poziomy gry | Mapa | Boss |
| --- | --- | --- | --- |
| 1 | 1–10 | Złoty Bazar | Sułtan Mosiądzu |
| 2 | 11–20 | Dżungla Jadeitu | Jadeitowy Kieł |
| 3 | 21–30 | Krater Żaru | Hutnik Magmy |
| 4 | 31–40 | Zatoka Mgieł | Admirał Głębin |
| 5 | 41–50 | Lodowa Przełęcz | Biały Szpon |
| 6 | 51–60 | Ogrody Sakury | Ronin Sakury |
| 7 | 61–70 | Neonowy Horyzont | Matryca-7 |
| 8 | 71–80 | Dolina Faraonów | Oko Ra |
| 9 | 81–90 | Las Gigantów | Król Zarodników |
| 10 | 91–100 | Cytadela Otchłani | Władca Otchłani |

**Poziom postaci** rośnie dzięki EXP za eliminacje. Pierwszy awans wymaga 520 EXP, a każdy kolejny o 70 EXP więcej. Po awansie wybierasz jedną z trzech kart. Cechy postaci mają limity, a każdy z czterech modułów broni ma trzy poziomy i zmienia wygląd broni. Śmierć kończy rozgrywkę. Kolejną zaczynasz na pierwszym poziomie gry z postacią na poziomie 1.

## Uruchomienie lokalne

Projekt korzysta z Node.js 24, Vite, Three.js oraz Web Audio. Uruchom w katalogu projektu.

```sh
npm ci
npm run dev -- --port 5187 --strictPort
```

[Adres lokalny](http://127.0.0.1:5187/)

## Sprawdzenie zmian

```sh
npm test
npm run build
```

Do testów przeglądarkowych potrzebujesz Chrome i działającego serwera deweloperskiego na porcie 5187. Skrypty zapisują zrzuty w katalogu test-results.

```sh
node tests/browser.mjs
node tests/loop.mjs
node tests/loop.mjs --skip
node tests/campaign.mjs
node tests/controls.mjs
node tests/touch.mjs
node tests/audio.mjs
node tests/visuals.mjs
```

Test pętli gry steruje pozycją kamery i przyspiesza symulację wyłącznie w swojej sesji Playwright. Sprawdza strzały, nóż, awanse, skrzynie, pierwszego bossa, śmierć i ponowny start. Test kampanii używa strzałów o zwiększonych obrażeniach, żeby przejść przez wszystkie 100 aren i sprawdzić nagrody, zapowiedzi etapów oraz zakończenie. Testy browser.mjs oraz touch.mjs przyjmują również adres działającego wdrożenia jako argument.

Test visuals.mjs sprawdza przeloty we wszystkich etapach, pomijanie zapowiedzi, ograniczenie ruchu, ikony broni i rozmieszczenie elementów HUD na różnych ekranach.

## Pliki

- `src/campaign.js`, `arena.js`, `arenaDetails.js`, `regions.js`, `flyover.js`, `transition.js`, `transition.css` — harmonogram walk, generowanie aren, przeloty kamery i przejścia między etapami.
- `src/enemies.js`, `enemyModels.js`, `weapons.js`, `ballistics.js` — modele i zachowanie wrogów, animacje broni i noża oraz efekty strzałów.
- `src/game.js`, `motion.js`, `progression.js`, `objects.js`, `reward.js` — walka, nagrody, portal i podgląd wyposażenia.
- `src/main.js`, `ui.js`, `settings.js`, `radar.js`, `sprites.js`, `clay.css`, `hud.js`, `logo.js`, `style.css`, `hud.css` — obsługa wejścia, ekranów i interfejsu.
- `src/audio.js` — miks Web Audio. Plik `public/audio/arsenal.wav` zawiera 17 efektów strzałów, mechanizmów broni i noża przygotowanych z próbek wygenerowanych w Sound. Gra korzysta też z syntezy awaryjnej. Przy otwieraniu skrzyni odtwarza próbkę siłownika wygenerowaną w ElevenLabs, zapisaną w `public/audio/chest.mp3`.
- `public/breach.webp` — tło menu wygenerowane wbudowanym ImageGen. Oryginał i tekst polecenia znajdują się lokalnie w `originals/cover.png` oraz `originals/menu-prompt.txt`.

Projekt Vercel o nazwie `voxel-breach` jest oddzielony od poprzedniej gry. Wdrożenie powstało bez połączenia z repozytorium Git. Zmiany lokalne wymagają kolejnego wdrożenia.
