# Canticum Novum catalog

Songs with lyrics and chords for Catholic Mass, used by the free app **Cántico Nuevo**.
Cantos con letra y acordes para la Misa, para la app gratuita **Cántico Nuevo**.

- **Add or correct a song / Agregar o corregir un canto:** [CONTRIBUTING.md](CONTRIBUTING.md) (español, English)
- **Why we may publish each song / Por qué podemos publicar cada canto:** [LICENSES.md](LICENSES.md)
- **License / Licencia:** [LICENSE.md](LICENSE.md). What we add, such as chords, is CC BY 4.0. / Lo que aportamos, como los acordes, es CC BY 4.0.

Every change to `main` is published on GitHub Pages, where the app downloads it.

## What is here

| Path | Content |
|---|---|
| `songs/{id}.json` | One song per file. The id is the language and the title, `es-noche-de-paz`, plus an author when two songs share a title: `es-santo-cesareo-gabarain` |
| `patterns/{id}.json` | Guitar and piano rhythm patterns |
| `calendar/` | The countries and the names romcal lacks. The calendars themselves are generated with [romcal](https://github.com/romcal/romcal) |
| `schema/` | The format of both, as JSON Schema |
| `review/` | The page that shows the songs of each pull request before they are merged: <https://marlpzg.github.io/canticum-novum-catalog/review/>. It is built in the app's repository, so don't change it here |
| `tools/`, `test/` | The checks every song must pass, and their tests |

## Commands

They need Node 20 or newer. Run `npm ci --ignore-scripts` once.

```
npm run check            # checks every file
npm run check -- main    # also checks that changed songs have a new version
npm test                 # tests the checks
npm run build            # writes dist/, what the app downloads, with the calendars for this year and the next 3
```
