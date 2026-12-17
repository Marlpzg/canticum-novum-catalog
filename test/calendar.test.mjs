import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { calendarYear, countries } from "../tools/calendar.mjs";
import { validate } from "../tools/schema.mjs";

const schema = JSON.parse(readFileSync(new URL("../schema/calendar.schema.json", import.meta.url), "utf8"));
const years = {};
for (const country of Object.keys(countries())) years[country] = await calendarYear(country, 2027);
const day = (date, country = "MX") => years[country].days.find((d) => d.date === date);

test("every country's year is valid", () => {
  for (const [country, year] of Object.entries(years)) {
    assert.deepEqual(validate(year, schema), [], country);
    assert.equal(year.days.length, 365);
  }
});

test("Easter 2027 and the days around it", () => {
  assert.equal(day("2027-03-28").celebrationId, "easter_sunday");
  assert.equal(day("2027-03-28").season, "easter");
  assert.equal(day("2027-03-28").alleluia, true);
  const thursday = day("2027-03-25");
  assert.equal(thursday.celebrationId, "thursday_of_the_lords_supper");
  assert.equal(thursday.names.es, "Jueves Santo: Misa vespertina de la Cena del Señor");
  assert.deepEqual([thursday.season, thursday.gloria, thursday.alleluia], ["triduum", true, false]);
  assert.deepEqual([day("2027-03-26").color, day("2027-03-26").gloria], ["red", false]);
  assert.equal(day("2027-03-27").color, "violet");
  assert.deepEqual([day("2027-02-10").season, day("2027-02-10").alleluia], ["lent", false]);
});

test("Gloria on Sundays except in Advent and Lent", () => {
  assert.equal(day("2027-05-30").gloria, true);
  assert.equal(day("2027-12-05").gloria, false);
  assert.equal(day("2027-03-14").gloria, false);
  assert.equal(day("2027-12-29").gloria, true);
});

test("a feast that can move to Sunday is on its own day and offered on the Sunday", () => {
  const cases = [
    ["2027-01-06", "2027-01-03", "epiphany_of_the_lord"],
    ["2027-05-06", "2027-05-09", "ascension_of_the_lord"],
    ["2027-05-27", "2027-05-30", "most_holy_body_and_blood_of_christ"],
  ];
  for (const [own, sunday, id] of cases) {
    assert.equal(day(own).celebrationId, id);
    assert.equal(day(sunday).alternatives[0].celebrationId, id);
    assert.equal(day(sunday).alternatives[0].rank, "solemnity");
  }
  assert.equal(day("2027-02-03").alternatives, undefined);
  // The weekday a feast leaves behind isn't offered: the feast stays on its own date.
  assert.equal(day("2027-01-06").alternatives, undefined);
});

test("cycles, colors and names", () => {
  const advent = day("2027-12-12");
  assert.deepEqual([advent.sundayCycle, advent.weekdayCycle, advent.color, advent.season], ["C", "II", "rose", "advent"]);
  assert.equal(day("2027-01-17").sundayCycle, "B");
  assert.equal(day("2027-12-25", "BR").names.pt, "Natal");
});
