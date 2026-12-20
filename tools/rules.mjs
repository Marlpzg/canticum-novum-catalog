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

/** In 6/8 people count two beats. */
const beatsIn = (measure) => (measure === "6/8" ? 2 : Number(measure.split("/")[0]));

/** `patterns` maps a pattern id to its content; `licensed` comes from [licensedIds]. */
export function checkSong(song, { fileName, patterns, licensed }) {
  const errors = validate(song, songSchema);
  const warnings = [];
  if (errors.length) return { errors, warnings };
  const { header } = song;

  if (`${song.id}.json` !== fileName) errors.push(`id: the file must be named ${song.id}.json`);
  const expected = `${header.language}-${slug(header.title)}`;
  const withAuthor = header.authors.map((author) => `${expected}-${slug(author)}`);
  if (song.id !== expected && !withAuthor.includes(song.id)) {
    errors.push(`id: should be "${expected}", or that and an author when another song has the same title`);
  }
  if (!licensed.has(song.id)) errors.push(`license: LICENSES.md needs an entry "## ${song.id}" with the evidence`);
  if (header.license.status === "permission" && !header.license.evidence) errors.push('license: "permission" needs "evidence"');
  if (header.license.status !== "public_domain" && !header.license.holder) errors.push('license: "holder" is missing');

  const checkPatterns = (refs, where, what, measure) => {
    for (const [instrument, id] of Object.entries(refs ?? {})) {
      if (id === null) continue;
      const pattern = patterns.get(id);
      if (!pattern) errors.push(`${where}: there is no pattern "${id}"`);
      else if (pattern.instrument !== instrument) errors.push(`${where}: "${id}" is a pattern for ${pattern.instrument}`);
      else if (pattern.meter !== measure) errors.push(`${where}: "${id}" is in ${pattern.meter}, the ${what} in ${measure}`);
    }
  };
  const checkChord = (chord, where) => {
    const match = CHORD.exec(chord);
    if (!match) errors.push(`${where}: "${chord}" is not a chord (use letters: G, Em, D/F#)`);
    else if (!CHORD_TYPES.has(match[1])) warnings.push(`${where}: "${chord}" has a chord type the app has no diagram for`);
  };

  checkPatterns(header.rhythm, "header.rhythm", "song", header.measure);
  const ids = song.sections.map((s) => s.id);
  if (new Set(ids).size < ids.length) errors.push("sections: two sections have the same id");
  for (const id of song.arrangement) if (!ids.includes(id)) errors.push(`arrangement: there is no section "${id}"`);
  for (const id of ids) if (!song.arrangement.includes(id)) errors.push(`arrangement: section "${id}" is never played`);

  for (const section of song.sections) {
    const measure = section.measure ?? header.measure;
    const beatsPerBar = beatsIn(measure);
    checkPatterns(section.rhythm, section.id, "section", measure);
    const { text, bars } = section;
    const lines = text.split("\n");
    let free = 0;
    for (const { from, to } of section.repeats ?? []) {
      if (from > to || to >= lines.length) errors.push(`${section.id}: the repeat ${from}-${to} doesn't fit its lines`);
      if (from < free) errors.push(`${section.id}: repeats must be in order and not overlap`);
      free = to + 1;
    }
    if (text !== text.normalize("NFC")) errors.push(`${section.id}: the text must be in Unicode NFC`);
    lines.forEach((line, i) => {
      if (line !== line.trim()) errors.push(`${section.id}, line ${i + 1}: the text has spaces at its ends`);
    });
    const end = [...text].length;
    bars.forEach((bar, i) => {
      const where = `${section.id}, bar ${i + 1}`;
      const next = bars[i + 1]?.at ?? end;
      if (bar.at > end) errors.push(`${where}: is past the end of the text`);
      if (bar.at > next) errors.push(`${where}: bars must be in order`);
      let last = 0;
      for (const { at, c } of bar.chords) {
        checkChord(c, where);
        if (at < last) errors.push(`${where}: chords must be in order`);
        if (at > end) errors.push(`${where}: "${c}" is past the end of the text`);
        last = at;
      }
      const { beats } = bar;
      if (!beats) return;
      if (beats.length !== bar.chords.length) errors.push(`${where}: "beats" has ${beats.length} numbers for ${bar.chords.length} chords`);
      if (beats.some((beat, b) => beat <= beats[b - 1])) errors.push(`${where}: "beats" must go up`);
      if (beats.some((beat) => beat >= beatsPerBar + 1)) errors.push(`${where}: "beats" go from 1 to ${beatsPerBar}`);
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
