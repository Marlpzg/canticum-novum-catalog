import { existsSync, readdirSync, readFileSync } from "node:fs";

export const root = new URL("../", import.meta.url);
export function fileNames(folder) {
  const url = new URL(`${folder}/`, root);
  return existsSync(url) ? readdirSync(url).filter((f) => !f.startsWith(".")).sort() : [];
}
export const readText = (path) => readFileSync(new URL(path, root), "utf8");
