// node tools/check.mjs [base]   Checks every file. With a git ref, also checks that changed songs have a new version.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { fileNames, readText, root } from "./files.mjs";
import { checkPattern, checkSong, checkVersion, licensedIds } from "./rules.mjs";

const base = process.argv[2];
const git = (...args) => execFileSync("git", args, { cwd: fileURLToPath(root), encoding: "utf8" });
let errorCount = 0;

function report(path, { errors, warnings }) {
  errorCount += errors.length;
  for (const e of errors) console.log(`ERROR   ${path}  ${e}`);
  for (const w of warnings) console.log(`warning ${path}  ${w}`);
}

function read(path) {
  try {
    if (!path.endsWith(".json")) throw new Error("only .json files belong here");
    return JSON.parse(readText(path));
  } catch (e) {
    report(path, { errors: [e.message], warnings: [] });
    return null;
  }
}

const patterns = new Map();
for (const fileName of fileNames("patterns")) {
  const path = `patterns/${fileName}`;
  const pattern = read(path);
  if (pattern === null) continue;
  report(path, checkPattern(pattern, { fileName }));
  patterns.set(pattern.id, pattern);
}

const licensed = licensedIds(readText("LICENSES.md"));
const published = new Set(base ? git("ls-tree", "-r", "--name-only", base, "songs/").split("\n").filter(Boolean) : []);
const songs = fileNames("songs");
for (const fileName of songs) {
  const path = `songs/${fileName}`;
  const song = read(path);
  if (song === null) continue;
  const result = checkSong(song, { fileName, patterns, licensed });
  if (published.has(path) && result.errors.length === 0) {
    result.errors.push(...checkVersion(JSON.parse(git("show", `${base}:${path}`)), song));
  }
  report(path, result);
}

console.log(`${songs.length} songs, ${patterns.size} patterns, ${errorCount} errors`);
process.exitCode = errorCount ? 1 : 0;
