# Voxel Breach 1.4.0

[Zagraj w przeglądarce](https://voxel-breach-pi.vercel.app/) · [Kod na GitHubie](https://github.com/fokergaming-collab/Voxel-Breach) · [Projekt na Vercelu](https://vercel.com/cwe13/voxel-breach)

Voxel Breach to jednoosobowa strzelanka roguelike z widokiem z pierwszej osoby. Przejdź przez 100 proceduralnie generowanych aren, pokonaj 10 bossów i wejdź do ostatniego portalu. Gra wymaga przeglądarki z WebGL 2. Ustawienia, rekordy i lista odkrytych broni zostają w tej przeglądarce. Śmierć lub odświeżenie strony kończy bieżącą rozgrywkę.

## Jak grać

1. **Obejrzyj arenę.** Każda rozgrywka zaczyna się przelotem nad Złotym Bazarem. Kamera pokazuje też pierwszy poziom każdego kolejnego etapu. Przed walką z bossem zobaczysz jego imię, animację i wskazówkę, jak uniknąć ataku. Gdy pojawi się „Spacja Skip”, naciśnij spację, aby pominąć scenę. Na telefonie dotknij ekranu. Przy systemowym ograniczeniu ruchu zobaczysz krótszą zapowiedź ze stałej perspektywy. Walka i licznik czasu ruszają dopiero po zapowiedzi.
2. **Wyeliminuj wrogów.** Zaczynasz z pistoletem Sęp-12. Czerwone punkty na radarze wskazują zwykłych wrogów, fioletowy romb oznacza elitę, a złoto-czerwony oznacza bossa. Trafiaj w głowy i rdzenie. Złota liczba oznacza obrażenia krytyczne. Omijaj oznaczone pola, schodź z linii strzału i przeskakuj fale uderzeniowe.
3. **Odbierz ulepszenia po walce.** Za eliminacje zdobywasz EXP. Pierwszy awans wymaga 520 EXP, a każdy kolejny o 70 EXP więcej. Zielony plus przy gwieździe przypomina o czekającym ulepszeniu. Dopiero po pokonaniu ostatniego wroga wybierasz jedną z trzech kart za każdy zdobyty poziom postaci. Zwolnij przycisk strzału i kliknij kartę albo naciśnij 1, 2 lub 3. Cechy postaci mają limity. Celownik, lufa, chwyt i magazynek mają po trzy poziomy i zmieniają wygląd broni.
4. **Przejdź przez turkusowy portal.** Po walce z bossem możesz najpierw otworzyć złotą skrzynię. Na kolejnej arenie odzyskasz do 16 PZ i zaczniesz z pełnymi magazynkami. Nowy etap rozpoczynasz z pełnym zdrowiem.

Flaga pokazuje numer areny, czaszka liczbę pozostałych wrogów, a gwiazda przy pasku EXP poziom postaci. Na dole ekranu obok serca sprawdzisz zdrowie, a obok ikony broni liczbę pozostałych nabojów i pojemność magazynka.

## Sterowanie

| Klawisz lub przycisk | Działanie |
| --- | --- |
| WASD, Shift | Ruch i sprint |
| Spacja | Pominięcie zapowiedzi lub skok podczas gry, także na niskie osłony |
| C | Wślizg w kierunku ruchu lub do przodu. Domyślnie odnawia się po 3,25 s |
| Mysz, LPM, PPM | Obrót, strzał, celowanie |
| V | Cios nożem, który przerywa przeładowanie i może trafić do trzech wrogów przed tobą |
| R | Przeładowanie |
| 1–9, 0 | Wybór pierwszych dziesięciu broni w ekwipunku |
| Rolka myszy | Zmiana broni w całym ekwipunku |
| E | Otwarcie skrzyni, podniesienie broni lub przejście przez portal |
| Q | Zostawienie broni w otwartej skrzyni |
| 1–3 na ekranie ulepszeń | Wybór karty |
| Esc lub P | Pauza |

**Gra z myszą.** Przytrzymaj LPM, aby prowadzić ogień z broni automatycznej. W przypadku pozostałych modeli klikaj osobno dla każdego strzału. Po przeładowaniu naciśnij przycisk ponownie, żeby zacząć nową serię. W ustawieniach możesz osobno dostosować czułość myszy i czułość podczas celowania. Zakładka **Celownik** pokazuje podgląd celownika z biodra i świetlnego punktu w przybliżeniu.

**Gra na ekranie dotykowym.** Poruszaj się lewym drążkiem. Przesuwaj palcem po prawej części ekranu, aby rozglądać się i celować. Przytrzymaj przycisk strzału, aby kontynuować ogień. Dotknij ikony noża, aby wykonać zamach.

## Areny i przeciwnicy

Każdy z 10 etapów obejmuje 10 aren o wymiarach **66 × 72 m**. Cztery układy dróg, boczne przejścia pod bramami i losowo rozmieszczone osłony pozwalają okrążyć przeciwników. W zależności od etapu możesz schować się choćby za wozem z przyprawami, posągiem węża lub bębnem taiko.

W kampanii spotkasz **50 rodzajów zwykłych wrogów**. Każdy etap ma pięć własnych typów, w tym dwóch specjalistów. Na Złotym Bazarze specjaliści dołączają na arenach 4 i 7. Od drugiego etapu pierwszy pojawia się już na wejściu, a drugi na czwartej arenie etapu. Z czasem przeciwnicy poruszają się szybciej, częściej atakują i zadają większe obrażenia. Na piątej arenie każdego etapu czeka elita, a na dziesiątej boss z obstawą.

| Areny | Etap | Specjaliści | Elita | Boss |
| --- | --- | --- | --- | --- |
| 1–10 | Złoty Bazar | Bombardier, Skorpion wydm | Wezyr artylerii | Sułtan Mosiądzu |
| 11–20 | Dżungla Jadeitu | Taran z gąszczu, Trująca orchidea | Biały nosorożec | Jadeitowy Kieł |
| 21–30 | Krater Żaru | Strzelec lawowy, Bazaltowy krab | Oko kaldery | Hutnik Magmy |
| 31–40 | Zatoka Mgieł | Strażnik przypływu, Harpunnik | Kapitan przypływu | Admirał Głębin |
| 41–50 | Lodowa Przełęcz | Lodowy kieł, Burza gradowa | Książę szronu | Biały Szpon |
| 51–60 | Ogrody Sakury | Demon bramy, Latające ostrze | Mistrz płatków | Ronin Sakury |
| 61–70 | Neonowy Horyzont | Przekaźnik, Zakłócenie | Proxy-9 | Matryca-7 |
| 71–80 | Dolina Faraonów | Kapłan słońca, Złoty skarabeusz | Arcykapłan słońca | Oko Ra |
| 81–90 | Las Gigantów | Grzybnia, Purchawka | Matka grzybni | Król Zarodników |
| 91–100 | Cytadela Otchłani | Zwiastun, Gargulec | Herold otchłani | Władca Otchłani |

## Arsenał i skrzynie

W menu **Arsenał** obejrzysz 24 modele broni, również te, których jeszcze nie udało ci się zdobyć. Klikaj ikony lub używaj strzałek w lewo i w prawo. Porównaj obrażenia, szybkostrzelność i pojemność magazynka. Przyciski **Strzał**, **Przeładuj** i **Celuj** pozwalają odsłuchać dźwięki wybranej broni.

Wersja 1.4.0 dodaje 15 modeli. Kilka z nich wystrzeliwuje pociski w stałym układzie. Przycelowanie zmniejsza rozrzut.

| Rodzaj ognia | Nowe modele |
| --- | --- |
| Dwa pociski obok siebie | Osa, Orion |
| Trzy pociski w trójkącie | Hydra, Wir |
| Wachlarz | Brzytwa, Pryzmat |
| Pierścień z pociskiem pośrodku | Grom, Nova |
| Pojedynczy pocisk na strzał | Echo, Ryś, Żubr, Harpun, Żmija, Pulsar |
| Trzy iskry o losowym rozrzucie | Żagiew |

**Skrzynia pojawia się wyłącznie po oczyszczeniu areny bossa.** Zawiera broń co najmniej rzadką, której nie masz w bieżącym ekwipunku. W pierwszej kolejności wypadają modele, których jeszcze nie udało ci się zebrać w tej przeglądarce. Możesz zabrać broń, zostawić ją albo pominąć skrzynię i przejść od razu do portalu. W jednej rozgrywce zbierzesz maksymalnie 11 modeli razem z początkowym pistoletem. Lista odkrytych broni w statystykach obejmuje wszystkie rozgrywki w danej przeglądarce.

## Uruchomienie lokalne

Projekt korzysta z Node.js 24, Vite, Three.js oraz Web Audio. W katalogu projektu uruchom poniższe polecenia, a potem otwórz [grę na porcie 5187](http://127.0.0.1:5187/).

```sh
npm ci
npm run dev -- --port 5187 --strictPort
```

## Sprawdzenie zmian

Uruchom testy jednostkowe i zbuduj wersję produkcyjną.

```sh
npm test
npm run build
```

Testy Playwright wymagają Chrome i działającego serwera deweloperskiego. Domyślnie łączą się z portem 5187. Skrypty zapisują zrzuty w katalogu `test-results`.

```sh
node tests/browser.mjs
node tests/loop.mjs
node tests/loop.mjs --skip
node tests/upgrades.mjs
node tests/campaign.mjs
node tests/controls.mjs
node tests/touch.mjs
node tests/audio.mjs
node tests/arsenal.mjs
node tests/visuals.mjs
```

- `browser.mjs` i `touch.mjs` sprawdzają grę na komputerze i urządzeniu dotykowym. Przyjmują również adres działającego wdrożenia jako argument.
- `loop.mjs` sprawdza pierwszą walkę z bossem, awanse, skrzynię, śmierć i restart. Opcja `--skip` sprawdza pozostawienie broni w skrzyni.
- `upgrades.mjs` sprawdza awans podczas ciągłego ostrzału, wybór kilku kart po zakończeniu walki i dostęp do portalu.
- `campaign.mjs` przechodzi przez 100 aren i sprawdza nagrody, zapowiedzi, wejścia bossów oraz zakończenie. W swojej sesji testowej zwiększa obrażenia i przyspiesza symulację.
- `controls.mjs` sprawdza mysz, przeładowanie i celowanie. `visuals.mjs` sprawdza przeloty, pomijanie zapowiedzi, ograniczenie ruchu, ikony broni i układ interfejsu na różnych ekranach.
- `arsenal.mjs` tworzy zestawienia modeli, chwytu, celowania, modyfikacji i przeładowania. `audio.mjs` sprawdza dekodowanie i miks dźwięków, także przy niedostępnych próbkach.

## Pliki projektu

- `src/campaign.js`, `arena.js`, `arenaLayout.js`, `arenaDetails.js`, `districts.js`, `regions.js` — harmonogram walk, drogi, osłony, charakterystyczne modele i otoczenie aren.
- `src/flyover.js`, `bossIntro.js`, `transition.js`, `transition.css` — zapowiedzi etapów, prezentacje bossów i przejścia przez portal.
- `src/bestiary.js`, `enemies.js`, `enemyModels.js`, `enemyGear.js` — skład grup przeciwników, zachowanie, modele i animacje.
- `src/arsenal.js`, `weapons.js`, `ballistics.js` — parametry broni, rozrzut, modele, animacje broni i noża oraz efekty strzałów.
- `src/game.js`, `motion.js`, `progression.js`, `objects.js`, `reward.js` — walka, ruch, awanse, nagrody, portal i podgląd wyposażenia.
- `src/main.js`, `ui.js`, `settings.js`, `radar.js`, `sprites.js`, `hud.js`, `logo.js` i arkusze CSS — sterowanie i interfejs.
- `src/audio.js` — miks Web Audio i synteza awaryjna. W `public/audio/arsenal.wav` znajduje się 17 efektów broni i noża. Plik `public/audio/mechanics.wav` zawiera 84 efekty z połączenia próbek Sound i syntezy. Każdy z 24 modeli ma dźwięk wejścia w celownik, a każda z 15 nowych broni ma dodatkowo własny strzał i trzy fazy przeładowania. Plik `public/audio/chest.mp3` zawiera dźwięk siłownika skrzyni wygenerowany w ElevenLabs.
- `public/breach.webp` — tło menu wygenerowane w ImageGen.

## Publikacja

[Projekt Vercel `voxel-breach`](https://vercel.com/cwe13/voxel-breach) jest połączony z [repozytorium `fokergaming-collab/Voxel-Breach`](https://github.com/fokergaming-collab/Voxel-Breach). Gałęzią produkcyjną jest `main`. Po wysłaniu zmian sprawdź stan wdrożenia w Vercelu i numer wersji w stopce [menu gry](https://voxel-breach-pi.vercel.app/).
