# Cómo aportar un canto

*(English below)*

¡Gracias por compartir! Hay dos maneras:

1. **Sin programar:** abre un *issue* con el formulario **"Nuevo canto"** y pega la letra con los acordes encima. Nosotros preparamos el archivo.
2. **Con un *pull request*:** agrega `songs/{id}.json` y su entrada en `LICENSES.md`, y ejecuta `npm run check`.

## Qué cantos podemos publicar

| `license.status` | Cuándo |
|---|---|
| `public_domain` | Los autores de la letra, la música **y la traducción** murieron hace más de 70 años, o son anónimos y el canto se publicó hace más de 70 años. Es el plazo de El Salvador (Ley de Propiedad Intelectual, art. 90) |
| `open` | El autor lo publicó con una licencia libre, o tú lo compusiste y quieres compartirlo así |
| `permission` | El dueño de los derechos dio permiso por escrito |

Que un canto se cante en todas las parroquias, o esté en un cancionero, **no** significa que sea libre. Si no estás seguro, pregunta en un *issue* con el título y los autores, **sin pegar la letra**.

El catálogo sigue la ley de El Salvador. En otros países el plazo puede ser mayor.

No publiques datos personales, como correos o teléfonos, en la evidencia de un permiso.

## Reglas del archivo

- Los acordes van en letras (`G`, `Em`, `D/F#`). `at` es la posición de la letra sobre la que suena el acorde, contando desde 0 en el texto de toda la sección (el salto de línea cuenta como una letra).
- Los datos del canto van en `header`: título, autores, tono, medida (`measure`) y velocidad (`tempo`).
- La música va en `bars`, uno por compás. `at` dice en qué letra empieza, y sus acordes se reparten el compás. Si no es por igual, `beats` dice en qué tiempo entra cada uno: `[1, 4]`. Un compás sin acordes sigue con el último. Si una sección va en otra medida que el canto, lleva su propio `measure`.
- Un estribillo que se repite se escribe una vez y se nombra varias veces en `arrangement`.
- Si corriges un canto publicado, suma 1 a `version`.

Lo que aportas (acordes, datos) se publica bajo la licencia CC BY 4.0 ([LICENSE.md](LICENSE.md)).

Una persona revisa cada canto antes de publicarlo: la licencia, la letra y que los acordes suenen bien.

---

# How to contribute a song

Thank you for sharing! There are two ways:

1. **No coding:** open an issue with the **"Nuevo canto / New song"** form and paste the lyrics with the chords above them. We prepare the file.
2. **With a pull request:** add `songs/{id}.json` and its entry in `LICENSES.md`, then run `npm run check`.

## Which songs we can publish

| `license.status` | When |
|---|---|
| `public_domain` | The authors of the lyrics, the music **and the translation** died over 70 years ago, or are anonymous and the song was published over 70 years ago. This is El Salvador's term (Intellectual Property Law, art. 90) |
| `open` | The author published it under an open license, or you wrote it and want to share it that way |
| `permission` | The rights holder gave written permission |

A song sung in every parish, or printed in a songbook, is **not** necessarily free. If you aren't sure, ask in an issue with the title and the authors, **without pasting the lyrics**.

The catalog follows the law of El Salvador. Other countries may have a longer term.

Don't post personal data, such as emails or phone numbers, as evidence of a permission.

## Rules for the file

- Chords are in letters (`G`, `Em`, `D/F#`). `at` is the position of the letter the chord sounds on, counting from 0 in the whole section's text (a line break counts as one letter).
- The song's details go in `header`: title, authors, key, `measure` and `tempo`.
- The music goes in `bars`, one for each measure. `at` says on which letter it starts, and its chords share it. When they don't share it evenly, `beats` says on which beat each one comes in: `[1, 4]`. A bar without chords goes on with the last one. A section in another measure than the song has its own `measure`.
- A chorus that comes back is written once and named several times in `arrangement`.
- If you correct a published song, add 1 to `version`.

What you contribute (chords, data) is published under CC BY 4.0 ([LICENSE.md](LICENSE.md)).

A person reviews every song before it is published: the license, the lyrics, and that the chords sound right.
