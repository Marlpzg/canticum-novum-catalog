import assert from "node:assert/strict";
import { test } from "node:test";
import { checkPattern, checkSong, checkVersion, licensedIds, slug } from "../tools/rules.mjs";
import { validate } from "../tools/schema.mjs";

const folk = { id: "g-44-folk-8", instrument: "guitar", meter: "4/4", grid: 8, steps: "D-DU-UDU", accents: [0, 4] };
const context = {
  fileName: "la-ubi-caritas.json",
  patterns: new Map([[folk.id, folk], ["p-34-x-8", { instrument: "piano", meter: "3/4" }]]),
  licensed: new Set(["la-ubi-caritas"]),
};

/** A good song, after `change` has edited it. */
function song(change = () => {}) {
  const s = {
    schema: 1, id: "la-ubi-caritas", version: 1, title: "Ubi caritas", authors: [], language: "la",
    license: { status: "public_domain" }, liturgy: { parts: ["communion"] },
    music: { key: "G", meter: "4/4", defaultPattern: { guitar: "g-44-folk-8" } },
    sections: [{ id: "chorus", type: "chorus", lines: [{ text: "Ubi caritas", chords: [{ at: 0, c: "G" }, { at: 11, c: "D/F#" }] }] }],
    arrangement: ["chorus", "chorus"],
  };
  change(s);
  return s;
}

const errorsFor = (change, ctx = {}) => checkSong(song(change), { ...context, ...ctx }).errors;

test("a good song passes", () => assert.deepEqual(checkSong(song(), context), { errors: [], warnings: [] }));

const line = (s) => s.sections[0].lines[0];
const bad = {
  "a private song": [(s) => (s.license.status = "private"), /license.status/],
  "a permission without evidence": [(s) => (s.license = { status: "permission", holder: "X" }), /evidence/],
  "an open license without a holder": [(s) => (s.license.status = "open"), /holder/],
  "an unknown field": [(s) => (s.titel = "x"), /titel/],
  "a missing field": [(s) => delete s.music, /"music" is missing/],
  "an id that isn't the title": [(s) => (s.title = "Adeste"), /la-adeste/],
  "an unknown Mass part": [(s) => (s.liturgy.parts = ["salida"]), /salida/],
  "an unknown pattern": [(s) => (s.music.defaultPattern.guitar = "g-44-no-8"), /no pattern/],
  "a piano pattern for guitar": [(s) => (s.music.defaultPattern.guitar = "p-34-x-8"), /for piano/],
  "a pattern in another meter": [(s) => (s.music.defaultPattern = { piano: "p-34-x-8" }), /in 3\/4/],
  "a chord in solfège": [(s) => (line(s).chords[0].c = "SOL"), /"SOL" is not a chord/],
  "a chord past the text": [(s) => (line(s).chords[1].at = 12), /past the end/],
  "chords out of order": [(s) => line(s).chords.reverse(), /in order/],
  "text that isn't NFC": [(s) => (line(s).text = "Canción".normalize("NFD")), /NFC/],
  "an empty line": [(s) => (s.sections[0].lines[0] = { text: "" }), /line is empty/],
  "a wrong number of words": [(s) => (line(s).words = [0]), /1 numbers for 2 words/],
  "words that go back": [(s) => (line(s).words = [2, 1]), /go back/],
  "a section that doesn't exist": [(s) => s.arrangement.push("v1"), /no section "v1"/],
  "a section that is never played": [(s) => s.sections.push({ ...s.sections[0], id: "v1" }), /never played/],
  "two sections with one id": [(s) => s.sections.push(s.sections[0]), /same id/],
  "a repeat past the lines": [(s) => (s.sections[0].repeats = [{ from: 0, to: 1 }]), /doesn't fit/],
  "repeats that overlap": [(s) => (s.sections[0].repeats = [{ from: 0, to: 0 }, { from: 0, to: 0 }]), /overlap/],
};
for (const [name, [change, message]] of Object.entries(bad)) {
  test(`rejects ${name}`, () => assert.match(errorsFor(change).join("\n"), message));
}

test("an id may end with an author", () => {
  const ok = (s) => Object.assign(s, { id: "la-ubi-caritas-maurice-durufle", authors: ["Maurice Duruflé"] });
  assert.deepEqual(errorsFor(ok, { fileName: "la-ubi-caritas-maurice-durufle.json", licensed: new Set(["la-ubi-caritas-maurice-durufle"]) }), []);
  assert.match(errorsFor((s) => (s.id = "la-ubi-caritas-x"), { fileName: "la-ubi-caritas-x.json" }).join(), /an author/);
});
test("rejects a song without a license entry", () => assert.match(errorsFor(undefined, { licensed: new Set() }).join(), /LICENSES/));
test("rejects a wrong file name", () => assert.match(errorsFor(undefined, { fileName: "x.json" }).join(), /must be named/));
test("a missing pattern choice is fine", () => {
  assert.deepEqual(errorsFor((s) => (s.music.defaultPattern = { guitar: "g-44-folk-8", piano: null })), []);
});
test("chords without lyrics only need an order", () => {
  assert.deepEqual(errorsFor((s) => (s.sections[0].lines[0] = { text: "", chords: [{ at: 0, c: "G" }, { at: 5, c: "C" }] })), []);
});
test("letters outside the basic plane count as one", () => {
  const change = (s) => (s.sections[0].lines[0] = { text: "𝄞a", chords: [{ at: 3, c: "G" }] });
  assert.match(errorsFor(change).join(), /past the end/);
});
test("an unusual chord type is only a warning", () => {
  const { errors, warnings } = checkSong(song((s) => (line(s).chords[0].c = "G13")), context);
  assert.deepEqual([errors.length, warnings.length], [0, 1]);
});

test("ids from titles", () => {
  assert.equal(slug("Reunidos en el nombre del Señor"), "reunidos-en-el-nombre-del-senor");
  assert.equal(slug("¡Aleluya! (Ps 117)"), "aleluya-ps-117");
  assert.equal(slug("Lætáre"), "laetare");
});
test("a license heading needs text under it", () => {
  assert.deepEqual([...licensedIds("# Licenses\n\n## a\n\nPublic domain\n\n## b\n\n## c\nx\n")], ["a", "c"]);
});

test("patterns", () => {
  const check = (change) => checkPattern({ ...folk, ...change }, { fileName: `${change.id ?? folk.id}.json` }).errors.join();
  assert.equal(check({}), "");
  assert.equal(check({ id: "g-68-x-8", meter: "6/8", steps: "D--D--" }), "");
  assert.equal(check({ id: "p-34-x-8", instrument: "piano", meter: "3/4", steps: ["B", "-", "C", "-", "C", "-"] }), "");
  assert.match(check({ steps: "D-D" }), /needs 8 steps/);
  assert.match(check({ steps: "D-D^-UDU" }), /must match/);
  assert.match(check({ steps: ["B", "-", "C", "-", "B", "-", "C", "-"] }), /wrong kind/);
  assert.match(check({ accents: [8] }), /past the end/);
  assert.match(check({ meter: "3/4", steps: "D-D-D-" }), /id: should be/);
});

test("a changed song needs a new version", () => {
  assert.deepEqual(checkVersion(song(), song()), []);
  assert.match(checkVersion(song(), song((s) => (s.music.key = "A")))[0], /must be 2/);
  assert.deepEqual(checkVersion(song(), song((s) => Object.assign(s, { version: 2, authors: ["X"] }))), []);
  assert.match(checkVersion(song((s) => (s.version = 3)), song())[0], /went back/);
});

test("the schema reader refuses rules it doesn't know", () => {
  assert.throws(() => validate(1, { multipleOf: 2 }), /multipleOf/);
});
