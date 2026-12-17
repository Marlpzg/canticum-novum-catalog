import { readdirSync, readFileSync } from "node:fs";

export const root = new URL("../", import.meta.url);
export const fileNames = (folder) => readdirSync(new URL(`${folder}/`, root)).filter((f) => !f.startsWith(".")).sort();
export const readText = (path) => readFileSync(new URL(path, root), "utf8");
