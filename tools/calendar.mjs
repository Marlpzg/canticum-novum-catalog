// Liturgical calendars from romcal, in the app's format (plan §11.1, D-027, D-038).
import { createRequire } from "node:module";
import { Romcal } from "romcal";
import { readText } from "./files.mjs";

const require = createRequire(import.meta.url);
const LANGUAGES = { es: "Es", en: "En", pt: "PtBr", fr: "Fr", it: "It" };
const MOVABLE = ["epiphanyOnSunday", "ascensionOnSunday", "corpusChristiOnSunday"];
// romcal lists Holy Thursday twice; musicians play at the evening Mass.
const PREFERRED = new Set(["thursday_of_the_lords_supper"]);

export const countries = () => JSON.parse(readText("calendar/countries.json"));
const extraNames = JSON.parse(readText("calendar/names.json"));

const COLORS = { GREEN: "green", PURPLE: "violet", WHITE: "white", GOLD: "white", RED: "red", ROSE: "rose", BLACK: "black" };
const SEASONS = { ADVENT: "advent", CHRISTMAS_TIME: "christmas", ORDINARY_TIME: "ordinary", LENT: "lent" };

export function season(day) {
  if (day.seasons.includes("EASTER_TIME")) return "easter";
  if (day.seasons.includes("PASCHAL_TRIDUUM")) return "triduum";
  return SEASONS[day.seasons[0]] ?? "ordinary";
}

// Holy Saturday has no color in romcal: there is no Mass until the Vigil.
export const color = (day) => COLORS[day.colors[0]] ?? "violet";

export function gloria(day) {
  if (["SOLEMNITY", "FEAST"].includes(day.rank)) return true;
  if (day.id === "thursday_of_the_lords_supper" || day.id.startsWith("christmas_octave")) return true;
  return day.rank === "SUNDAY" && !["ADVENT", "LENT"].includes(day.seasons[0]);
}

export function alleluia(day) {
  const s = season(day);
  return s !== "lent" && !(s === "triduum" && day.id !== "easter_sunday");
}

const cycle = (value, map) => (value ? map[value] : undefined);

function main(celebrations) {
  return celebrations.find((c) => PREFERRED.has(c.id)) ?? celebrations.find((c) => !c.isOptional) ?? celebrations[0];
}

async function generate(country, year, onSunday) {
  const bundles = require(`@romcal/calendar.${countries()[country]}`);
  const prefix = Object.keys(bundles)[0].split("_")[0];
  const byLanguage = {};
  for (const [language, suffix] of Object.entries(LANGUAGES)) {
    const options = { localizedCalendar: bundles[`${prefix}_${suffix}`], scope: "gregorian" };
    for (const key of MOVABLE) options[key] = onSunday;
    byLanguage[language] = await new Romcal(options).generateCalendar(year);
  }
  const days = new Map();
  for (const [date, celebrations] of Object.entries(byLanguage.en)) {
    const day = main(celebrations);
    const names = {};
    for (const language of Object.keys(LANGUAGES)) {
      const localized = byLanguage[language][date].find((c) => c.id === day.id);
      const name = extraNames[day.id]?.[language] ?? localized?.name;
      if (!name || name.includes("$(")) throw new Error(`${country} ${date}: no ${language} name for ${day.id}; add it to calendar/names.json`);
      names[language] = name;
    }
    days.set(date, { day, names });
  }
  return days;
}

/** One year for one country. A day keeps its celebration on its own date; where it could move to Sunday, it is offered there too. */
export async function calendarYear(country, year) {
  const own = await generate(country, year, false);
  const sunday = await generate(country, year, true);
  const days = [...own].map(([date, { day, names }]) => {
    const entry = {
      date,
      celebrationId: day.id,
      names,
      rank: day.rank.toLowerCase(),
      season: season(day),
      color: color(day),
      sundayCycle: cycle(day.cycles.sundayCycle, { YEAR_A: "A", YEAR_B: "B", YEAR_C: "C" }),
      weekdayCycle: cycle(day.cycles.weekdayCycle, { YEAR_1: "I", YEAR_2: "II" }),
      gloria: gloria(day),
      alleluia: alleluia(day),
      psalms: [],
    };
    const moved = sunday.get(date);
    if (moved.day.id !== day.id && moved.day.rank !== "WEEKDAY") {
      entry.alternatives = [
        { celebrationId: moved.day.id, names: moved.names, rank: moved.day.rank.toLowerCase(), color: color(moved.day), gloria: gloria(moved.day) },
      ];
    }
    return entry;
  });
  return { schema: 1, country, year, days };
}
