# Muzyka Voxel Breach

## Wydarzenia na arenach

Każda zapowiedź łączy osobny instrumentalny motyw z Sound (`theme-*.mp3`, stereo, 3,5 s) z efektem ElevenLabs Sound Effects v2 (`event-*.mp3`). Obie warstwy mają ten sam identyfikator wydarzenia w nazwie, np. [muzyka Krwawego księżyca](public/audio/theme-blood.mp3) i [efekt Krwawego księżyca](public/audio/event-blood.mp3). Muzykę reguluje suwak ścieżki dźwiękowej. Jeśli nagranie nie dotrze, gra próbuje odtworzyć fragment motywu świata. Pliki MP3 znajdują się w `public/audio/`.

| Wydarzenie | Plik | Identyfikator nagrania |
|---|---|---|
| Krwawy księżyc | event-blood.mp3 | grbUYpWe8fye6kygMCPA |
| Deszcz meteorów | event-meteors.mp3 | bVFbLuluLcd8pfgsZFt4 |
| Niska grawitacja | event-gravity.mp3 | GJbFd0tJV4wh1NNg7dCS |
| Złota gorączka | event-gold.mp3 | EMyJLq3o9tAU6mH1AEPK |
| Inwazja | event-invasion.mp3 | e2ourR6nExp22lbJITBX |
| Łowca | event-hunter.mp3 | r2IrgYC5CqFT3BE2nXDb |
| Awaria rzeczywistości | event-rift.mp3 | mkJG08i5xSsMjERqkKhA |
| Nieskończona amunicja | event-ammo.mp3 | NDQT8XAdiAogKZARWUPp |

## Menu główne

[Sygnał z Bazaru](public/audio/sygnal-z-bazaru.mp3) to instrumentalny motyw z Sound. Pętla trwa 96 sekund przy tempie 100 BPM. W miksie podniesiono poziom o 1,5 dB i wygaszono ostatnie 90 ms, żeby złagodzić przejście do pierwszego taktu. Gra pobiera utwór po wybraniu zapisu, jeśli muzyka jest włączona. Podczas gry i po ukryciu karty odtwarzanie zatrzymuje się. Po powrocie do menu utwór gra dalej od miejsca zatrzymania.

## Muzyka zapowiedzi

Przelot nad mapą trwa 5,95 s. Wejście bossa trwa 4,8 s, a jego imię pojawia się po 1,82 s. W trybie bez przelotów gra korzysta z krótszych fragmentów tych samych nagrań.

| Etap | Przelot | Wejście bossa |
| --- | --- | --- |
| 1 | [Złoty Bazar](public/audio/score-0.mp3) | [Sułtan Mosiądzu](public/audio/score-10.mp3) |
| 2 | [Dżungla Jadeitu](public/audio/score-1.mp3) | [Jadeitowy Kieł](public/audio/score-11.mp3) |
| 3 | [Krater Żaru](public/audio/score-2.mp3) | [Hutnik Magmy](public/audio/score-12.mp3) |
| 4 | [Zatoka Mgieł](public/audio/score-3.mp3) | [Admirał Głębin](public/audio/score-13.mp3) |
| 5 | [Lodowa Przełęcz](public/audio/score-4.mp3) | [Biały Szpon](public/audio/score-14.mp3) |
| 6 | [Ogrody Sakury](public/audio/score-5.mp3) | [Ronin Sakury](public/audio/score-15.mp3) |
| 7 | [Neonowy Horyzont](public/audio/score-6.mp3) | [Matryca-7](public/audio/score-16.mp3) |
| 8 | [Dolina Faraonów](public/audio/score-7.mp3) | [Oko Ra](public/audio/score-17.mp3) |
| 9 | [Las Gigantów](public/audio/score-8.mp3) | [Król Zarodników](public/audio/score-18.mp3) |
| 10 | [Cytadela Otchłani](public/audio/score-9.mp3) | [Władca Otchłani](public/audio/score-19.mp3) |

Oryginalny utwór Złotego Bazaru z Sound zachowuje montaż i głośność z wersji 2.2.0. Pozostałe utwory powstały w ElevenLabs Music v2. W Dolinie Faraonów słychać oud i darbukę. W motywie Oka Ra ten sam rytm zapowiada mocne uderzenie. Neonowy Horyzont i Matryca-7 dzielą elektroniczny puls, a Cytadela i Władca Otchłani mają wspólne niskie brzmienie perkusji.
