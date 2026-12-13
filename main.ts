// EMBERBLADE entrypoint — the grader runs `node main.ts` (Node 22).
// It assembles the browser game into ONE self-contained index.html
// (CSS and JS inlined, no external assets) inside $MAKEFUN_OUTPUT_DIR
// (or ./out when the variable is unset), so the game can be opened
// and played exactly as shipped in this repository.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const read = (name: string): string => readFileSync(join(here, name), "utf8");

const html = read("index.html");
const css = read("style.css");
const engine = read("engine.js");
const game = read("game.js");

const assembled = html
  .replace('<link rel="stylesheet" href="style.css">', "<style>\n" + css + "\n</style>")
  .replace('<script src="engine.js"></script>', "<script>\n" + engine + "\n</script>")
  .replace('<script src="game.js"></script>', "<script>\n" + game + "\n</script>");

if (assembled.includes('src="engine.js"') || assembled.includes('href="style.css"')) {
  throw new Error("assembly failed: an external asset reference survived inlining");
}
if (!assembled.includes("EMBERBLADE") || !assembled.includes("kindleReady") || assembled.length < 50000) {
  throw new Error("assembly failed: the inlined game looks incomplete");
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR || join(here, "out");
mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, "index.html");
writeFileSync(outFile, assembled);

console.log("EMBERBLADE — Slay the Ashen Dragon (roguelike deckbuilder)");
console.log("Wrote self-contained playable game to " + outFile + " (" + assembled.length + " bytes)");
console.log("Open it in a browser: first screen is combat — click glowing cards, block the red intent,");
console.log("build 🔥 Kindle to 6/6 for a double-damage blast, draft cards, choose paths, slay the dragon on floor 12.");
