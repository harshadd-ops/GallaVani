// Builds deck/GallaVani-Pitch-Deck.pdf from deck/deck.html with real, selectable text.
// Usage: node deck/build-deck.mjs   (metrics are read from deck/metrics.json if present)
import { readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const FALLBACK = "measured in repo eval/REPORT.md";

let metrics = {};
const mPath = join(here, "metrics.json");
if (existsSync(mPath)) {
  try { metrics = JSON.parse(readFileSync(mPath, "utf8")); } catch { console.warn("metrics.json unreadable, using fallback text"); }
}

const html = readFileSync(join(here, "deck.html"), "utf8").replace(/\{\{(EVAL_[A-Z0-9_]+)\}\}/g, (_, key) => {
  const v = metrics[key];
  return v === null || v === undefined || v === "" ? `<span style="font-size:15px;line-height:1.2;display:inline-block">${FALLBACK}</span>` : String(v);
});
const built = join(here, "deck.built.html");
writeFileSync(built, html);

const candidates = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
].filter(Boolean);
const browser = candidates.find((p) => existsSync(p));
if (!browser) { console.error("No Chrome/Edge found. Set CHROME_PATH."); process.exit(1); }

const out = resolve(here, "GallaVani-Pitch-Deck.pdf");
execFileSync(browser, [
  "--headless=new", "--disable-gpu", "--no-pdf-header-footer", "--run-all-compositor-stages-before-draw",
  "--virtual-time-budget=8000", `--print-to-pdf=${out}`, pathToFileURL(built).href,
], { stdio: "inherit" });

const size = statSync(out).size;
console.log(`Wrote ${out} (${(size / 1024).toFixed(0)} KB)`);
if (size > 10 * 1024 * 1024) { console.error("PDF exceeds 10 MB"); process.exit(1); }
