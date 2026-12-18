import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const icons = {
  logos: ["python","r-lang","mysql-icon","looker-icon","figma"],
  devicon: ["powerbi","spss","stata-wordmark","canva"],
  "vscode-icons": ["file-type-excel","file-type-word","file-type-powerpoint"],
};
await mkdir("public/logos", { recursive: true });
for (const [collection, names] of Object.entries(icons)) {
  const set = require(`@iconify-json/${collection}/icons.json`);
  for (const name of names) {
    const icon = set.icons[name];
    const box = [0,0,icon.width ?? set.width ?? 16,icon.height ?? set.height ?? 16].join(" ");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${box}">${icon.body}</svg>`;
    await writeFile(`public/logos/${name}.svg`, svg);
  }
}
