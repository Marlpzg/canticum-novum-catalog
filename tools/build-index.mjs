// Writes dist/: the files the app downloads, plus index.json, which tells it what changed, the page that reviews songs and the privacy policy.
// Run the checks first. Calendars cover this year and the next 3 (plan §11.1).
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { calendarYear, countries } from "./calendar.mjs";
import { fileNames, readText, root } from "./files.mjs";

const dist = new URL("dist/", root);

const sha256 = (text) => createHash("sha256").update(text).digest("hex");

function entries(folder, describe) {
  return fileNames(folder).map((name) => {
    const text = readText(`${folder}/${name}`);
    return describe(JSON.parse(text), sha256(text));
  });
}

function firstLine(song) {
  const lines = song.arrangement.flatMap((id) => song.sections.find((s) => s.id === id).text.split("\n"));
  return lines.find((line) => line) ?? "";
}

const index = {
  generated: new Date().toISOString().slice(0, 10),
  songs: entries("songs", (song, sha256) => ({
    id: song.id,
    version: song.version,
    sha256,
    title: song.header.title,
    firstLine: firstLine(song),
    language: song.header.language,
    parts: song.header.liturgy.parts ?? [],
    seasons: song.header.liturgy.seasons ?? [],
  })),
  patterns: entries("patterns", ({ id }, sha256) => ({ id, sha256 })),
  calendars: [],
};

const firstYear = new Date().getUTCFullYear();
const calendars = [];
for (const country of Object.keys(countries())) {
  for (let year = firstYear; year <= firstYear + 3; year++) {
    const text = JSON.stringify(await calendarYear(country, year));
    calendars.push({ path: `calendar/${country}/${year}.json`, text });
    index.calendars.push({ country, year, sha256: sha256(text) });
  }
}

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist);
for (const path of ["songs", "patterns", "review", "privacy", "LICENSES.md", "LICENSE.md", "LICENSE-CC-BY-4.0.txt"]) cpSync(new URL(path, root), new URL(path, dist), { recursive: true });
for (const { path, text } of calendars) {
  mkdirSync(new URL(path.replace(/[^/]+$/, ""), dist), { recursive: true });
  writeFileSync(new URL(path, dist), text);
}
writeFileSync(new URL("index.json", dist), JSON.stringify(index));
console.log(`dist/index.json: ${index.songs.length} songs, ${index.patterns.length} patterns, ${calendars.length} calendars`);
