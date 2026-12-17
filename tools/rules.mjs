// The rules a song or a pattern must pass to be in the catalog (plan §8, §9 of the app repository).
import { readFileSync } from "node:fs";
import { validate } from "./schema.mjs";

const readSchema = (name) => JSON.parse(readFileSync(new URL(`../schema/${name}.schema.json`, import.meta.url), "utf8"));
const songSchema = readSchema("song");
const patternSchema = readSchema("pattern");

const CHORD = /^[A-G][#b]?([^/\s]*)(\/[A-G][#b]?)?$/;
const CHORD_TYPES = new Set(
  ["", "m", "7", "maj7", "m7", "sus2", "sus4", "dim", "aug", "6", "m6", "9", "add9", "7sus4", "m7b5", "dim7", "m9", "maj9", "mMaj7", "5"],
);

export const slug = (title) =>
  title
    .toLowerCase()
    .replaceAll("æ", "ae")
    .replaceAll("œ", "oe")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Ids that have a "## id" heading in LICENSES.md with some text under it. */
export function licensedIds(markdown) {
  const ids = new Set();
  for (const part of markdown.split(/^## /m).slice(1)) {
    const [id, ...body] = part.split("\n");
    if (body.join("").trim()) ids.add(id.trim());
  }
  return ids;
}

/** `patterns` maps a pattern id to its content; `licensed` comes from [licensedIds]. */
export function checkSong(song, { fileName, patterns, licensed }) {
  const errors = validate(song, songSchema);
  const warnings = [];
  if (errors.length) return { errors, warnings };

  if (`${song.id}.json` !== fileName) errors.push(`id: the file must be named ${song.id}.json`);
  const expected = `${song.language}-${slug(song.title)}`;
  const withAuthor = song.authors.map((author) => `${expected}-${slug(author)}`);
  if (song.id !== expected && !withAuthor.includes(song.id)) {
    errors.push(`id: should be "${expected}", or that and an author when another song has the same title`);
  }
  if (!licensed.has(song.id)) errors.push(`license: LICENSES.md needs an entry "## ${song.id}" with the evidence`);
  if (song.license.status === "permission" && !song.license.evidence) errors.push('license: "permission" needs "evidence"');
  if (song.license.status !== "public_domain" && !song.license.holder) errors.push('license: "holder" is missing');

  const checkPatterns = (refs, where) => {
    for (const [instrument, id] of Object.entries(refs ?? {})) {
      if (id === null) continue;
      const pattern = patterns.get(id);
      if (!pattern) errors.push(`${where}: there is no pattern "${id}"`);
      else if (pattern.instrument !== instrument) errors.push(`${where}: "${id}" is a pattern for ${pattern.instrument}`);
      else if (pattern.meter !== song.music.meter) errors.push(`${where}: "${id}" is in ${pattern.meter}, the song in ${song.music.meter}`);
    }
  };
  const checkChord = (chord, where) => {
    const match = CHORD.exec(chord);
    if (!match) errors.push(`${where}: "${chord}" is not a chord (use letters: G, Em, D/F#)`);
    else if (!CHORD_TYPES.has(match[1])) warnings.push(`${where}: "${chord}" has a chord type the app has no diagram for`);
  };

  checkPatterns(song.music.defaultPattern, "music.defaultPattern");
  const ids = song.sections.map((s) => s.id);
  if (new Set(ids).size < ids.length) errors.push("sections: two sections have the same id");
  for (const id of song.arrangement) if (!ids.includes(id)) errors.push(`arrangement: there is no section "${id}"`);
  for (const id of ids) if (!song.arrangement.includes(id)) errors.push(`arrangement: section "${id}" is never played`);

  for (const section of song.sections) {
    checkPatterns(section.pattern, section.id);
    let free = 0;
    for (const { from, to } of section.repeats ?? []) {
      if (from > to || to >= section.lines.length) errors.push(`${section.id}: the repeat ${from}-${to} doesn't fit its lines`);
      if (from < free) errors.push(`${section.id}: repeats must be in order and not overlap`);
      free = to + 1;
    }
    section.lines.forEach((line, i) => {
      const where = `${section.id}, line ${i + 1}`;
      if (line.text !== line.text.normalize("NFC")) errors.push(`${where}: the text must be in Unicode NFC`);
      if (line.text !== line.text.trim()) errors.push(`${where}: the text has spaces at its ends`);
      if (!line.text && !line.chords?.length) errors.push(`${where}: the line is empty`);
      let last = 0;
      for (const { at, c } of line.chords ?? []) {
        checkChord(c, where);
        // Without lyrics, chords only need to be in order.
        if (line.text && at > [...line.text].length) errors.push(`${where}: "${c}" is past the end of the text`);
        if (at < last) errors.push(`${where}: chords must be in order`);
        last = at;
      }
      for (const { c } of line.timeline ?? []) checkChord(c, where);
      if (line.words) {
        const count = line.text.split(/\s+/).filter(Boolean).length;
        if (line.words.length !== count) errors.push(`${where}: "words" has ${line.words.length} numbers for ${count} words`);
        if (line.words.some((beat, w) => beat < line.words[w - 1])) errors.push(`${where}: "words" must not go back`);
      }
    });
  }
  return { errors, warnings };
}

export function checkPattern(pattern, { fileName }) {
  const errors = validate(pattern, patternSchema);
  if (errors.length) return { errors, warnings: [] };
  const { id, instrument, meter, grid, steps } = pattern;
  if (`${id}.json` !== fileName) errors.push(`id: the file must be named ${id}.json`);
  if (!id.startsWith(`${instrument[0]}-${meter.replace("/", "")}-`) || !id.endsWith(`-${grid}`)) {
    errors.push("id: should be {g|p}-{meter}-{name}-{grid}");
  }
  if ((typeof steps === "string") !== (instrument === "guitar")) errors.push(`steps: wrong kind for ${instrument}`);
  const [beats, unit] = meter.split("/").map(Number);
  const size = (beats * grid) / unit;
  if (steps.length !== size) errors.push(`steps: one bar of ${meter} needs ${size} steps, not ${steps.length}`);
  if (pattern.accents?.some((a) => a >= size)) errors.push("accents: past the end of the bar");
  return { errors, warnings: [] };
}

/** A published song that changes needs a higher version, or phones keep the old one. */
export function checkVersion(before, after) {
  const { version: old, ...oldRest } = before;
  const { version, ...rest } = after;
  if (version < old) return [`version: went back from ${old} to ${version}`];
  if (version === old && JSON.stringify(oldRest) !== JSON.stringify(rest)) return [`version: the song changed, so it must be ${old + 1}`];
  return [];
}
