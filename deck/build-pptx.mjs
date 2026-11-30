// Builds deck/GallaVani-Pitch-Deck.pptx from deck.built.html (run build-deck.mjs first).
// Each slide is measured in headless Chrome and rebuilt with native, editable PowerPoint
// text boxes and shapes. Only the soft background glow, the orb and the SVG/photo art
// are placed as pictures.
// Usage: cd deck && npm i && node build-deck.mjs && node build-pptx.mjs
import { existsSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";
import PptxGenJS from "pptxgenjs";

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "deck.built.html");
if (!existsSync(src)) { console.error("deck.built.html missing: run node build-deck.mjs first"); process.exit(1); }

const browserPath = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/chromium",
].filter(Boolean).find((p) => existsSync(p));

const W = 1440, H = 810, IN = 13.333 / W; // px -> inches
const PT = IN * 72;                        // px -> points
const FONT = process.env.DECK_FONT || "Segoe UI";

const browser = await puppeteer.launch({ executablePath: browserPath, headless: true, args: ["--disable-gpu"] });
const page = await browser.newPage();
await page.setViewport({ width: W, height: H, deviceScaleFactor: 2 });
await page.goto(pathToFileURL(src).href, { waitUntil: "networkidle0" });
await page.evaluate(() => document.fonts.ready);
await page.addStyleTag({ content: `
  html.cap, html.cap body { background: transparent !important; }
  html.cap * { visibility: hidden !important; }
  html.cap .slide { background: transparent !important; }
  html.cap .slide::before, html.cap .slide::after { display: none !important; }
  html.cap [data-cap], html.cap [data-cap] * { visibility: visible !important; }
  html.cap [data-cap] * { color: transparent !important; }
  html.bg .slide * { visibility: hidden !important; }
  /* wide glows are drawn into the opaque background (Chrome tiles them on transparent captures) */
  html.bg .slide [data-glow] { visibility: visible !important; }
  html.cap [data-glow] { box-shadow: none !important; }
` });

// ---- measure every slide in the page ----
const slides = await page.evaluate(() => {
  const rgb = (s) => {
    const m = s && s.match(/rgba?\(([^)]+)\)/); if (!m) return null;
    const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    if (a === 0) return null;
    return { hex: [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join(""), a };
  };
  const out = [];
  let capId = 0;
  document.querySelectorAll("section.slide").forEach((slide) => {
    const sr = slide.getBoundingClientRect();
    const items = [];
    const R = (r) => ({ x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height });
    const isGraphic = (el, cs) => el.tagName === "svg" || el.tagName === "IMG" || cs.backgroundImage !== "none";
    const inlineLike = (el) => {
      const d = getComputedStyle(el).display;
      return el.tagName === "BR" || d === "inline" || d === "contents";
    };
    const plainBlock = (c) => {
      const cs = getComputedStyle(c);
      return cs.display === "block" && !rgb(cs.backgroundColor) && cs.backgroundImage === "none" &&
        !(parseFloat(cs.borderTopWidth) || parseFloat(cs.borderLeftWidth)) && c.tagName !== "svg" && c.tagName !== "IMG";
    };
    const walkInline = (e) => [...e.children].every((c) => inlineLike(c) && walkInline(c));
    const isTextBlock = (el) => {
      if (!el.textContent.trim()) return false;
      // inline-only content, or direct text mixed with plain (unstyled) block children
      if (walkInline(el)) return true;
      const hasDirectText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      return hasDirectText && [...el.children].every((c) => (inlineLike(c) || plainBlock(c)) && walkInline(c));
    };
    const runsOf = (el) => {
      const runs = [];
      const push = (text, cs) => {
        const tt = cs.textTransform;
        if (tt === "uppercase") text = text.toUpperCase();
        const w = parseInt(cs.fontWeight, 10);
        const c = rgb(cs.color) || { hex: "000000" };
        runs.push({ text, size: parseFloat(cs.fontSize), weight: w, italic: cs.fontStyle === "italic",
          color: c.hex, strike: cs.textDecorationLine.includes("line-through"),
          spacing: parseFloat(cs.letterSpacing) || 0 });
      };
      const walk = (n, parentCs) => {
        for (const c of n.childNodes) {
          if (c.nodeType === 3) {
            const t = c.textContent.replace(/\s+/g, " ");
            if (t) push(t, parentCs);
          } else if (c.nodeType === 1) {
            if (c.tagName === "BR") { runs.push({ br: true }); continue; }
            const cs = getComputedStyle(c);
            const blk = cs.display === "block";
            if (blk && runs.length && !runs.at(-1).br) runs.push({ br: true });
            if (c.tagName === "Q") push("\u201C", cs);
            walk(c, cs);
            if (c.tagName === "Q") push("\u201D", cs);
            if (blk) runs.push({ br: true });
          }
        }
      };
      walk(el, getComputedStyle(el));
      // trim leading/trailing whitespace across runs
      while (runs.length && !runs[0].br && !runs[0].text.trim()) runs.shift();
      if (runs[0] && !runs[0].br) runs[0].text = runs[0].text.replace(/^\s+/, "");
      while (runs.length && (runs.at(-1).br || !runs.at(-1).text.trim())) runs.pop();
      if (runs.at(-1) && !runs.at(-1).br) runs.at(-1).text = runs.at(-1).text.replace(/\s+$/, "");
      return runs;
    };
    const visit = (el) => {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") return;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      if (isGraphic(el, cs)) {
        const id = "c" + capId++;
        el.setAttribute("data-capid", id);
        const blurs = [...cs.boxShadow.matchAll(/(-?[\d.]+)px/g)].map((m) => Math.abs(parseFloat(m[1])));
        const glow = blurs.length && Math.max(...blurs) > 30;
        if (glow) el.setAttribute("data-glow", "");
        items.push({ kind: "img", id, alt: el.getAttribute("alt") || "", margin: glow ? 4 : 12 + (blurs.length ? Math.max(...blurs) * 1.4 : 0), ...R(r) });
        if (el.tagName === "svg" || el.tagName === "IMG") return; // no native text inside
      } else {
        const bg = rgb(cs.backgroundColor);
        const bw = ["Top", "Right", "Bottom", "Left"].map((s) => parseFloat(cs[`border${s}Width`]) || 0);
        const bc = ["Top", "Right", "Bottom", "Left"].map((s) => rgb(cs[`border${s}Color`]));
        const hasBorder = bw.some((w, i) => w > 0 && bc[i] && cs[`border${["Top", "Right", "Bottom", "Left"][i]}Style`] !== "none");
        if (bg || hasBorder) {
          const rad = parseFloat(cs.borderTopLeftRadius) || 0;
          const ellipse = cs.borderTopLeftRadius.endsWith("%") ? rad >= 50 : rad >= Math.min(r.width, r.height) / 2 && Math.abs(r.width - r.height) < 2;
          items.push({ kind: "box", ...R(r), bg, bw, bc: bc.map((c) => c && c.hex), ellipse, dashed: cs.borderTopStyle === "dashed",
            radius: Math.min(parseFloat(cs.borderTopLeftRadius) || 0, r.height / 2, r.width / 2),
            shadow: cs.boxShadow !== "none" });
        }
      }
      if (isTextBlock(el)) {
        const range = document.createRange(); range.selectNodeContents(el);
        const tr = range.getBoundingClientRect();
        const pl = parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
        const pr = parseFloat(cs.paddingRight) + parseFloat(cs.borderRightWidth);
        const cx = r.left + pl, cw = r.width - pl - pr;
        const gapL = tr.left - cx, gapR = cx + cw - tr.right;
        let align = cs.textAlign === "center" ? "center" : cs.textAlign === "right" || cs.textAlign === "end" ? "right" : "left";
        if (align === "left" && gapL > 3 && Math.abs(gapL - gapR) < 4) align = "center";
        else if (align === "left" && gapL > 3 && gapR < 3) align = "right";
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.25;
        const isLi = el.tagName === "LI";
        const box = { x: cx - sr.left, y: tr.top - sr.top, w: cw, h: Math.max(tr.height, lh) };
        if (isLi) { const indent = 24; box.x -= indent; box.w += indent; }
        const lines = Math.round(tr.height / lh);
        items.push({ kind: "text", ...box, runs: runsOf(el), align, lh, li: isLi, single: lines <= 1,
          nowrap: cs.whiteSpace === "nowrap" });
        return;
      }
      for (const c of el.children) visit(c);
    };
    for (const c of slide.children) visit(c);
    out.push({ items, top: sr.top + window.scrollY });
  });
  return out;
});

// ---- capture pictures: background glow per slide, plus each graphic ----
const shot = async (clip, type = "png") =>
  (await page.screenshot({ clip, type, omitBackground: type === "png", quality: type === "jpeg" ? 88 : undefined, captureBeyondViewport: true })).toString("base64");

const bgs = [];
await page.evaluate(() => document.documentElement.classList.add("bg"));
for (const s of slides) bgs.push(await shot({ x: 0, y: s.top, width: W, height: H }, "jpeg"));
await page.evaluate(() => document.documentElement.classList.remove("bg"));

await page.evaluate(() => document.documentElement.classList.add("cap"));
for (const s of slides) {
  for (const it of s.items.filter((i) => i.kind === "img")) {
    await page.evaluate((id) => {
      document.querySelectorAll("[data-cap]").forEach((e) => e.removeAttribute("data-cap"));
      document.querySelector(`[data-capid="${id}"]`).setAttribute("data-cap", "");
    }, it.id);
    // include a margin so glows and shadows are not clipped
    const m = it.margin;
    const clip = { x: Math.max(0, it.x - m), y: s.top + Math.max(0, it.y - m), width: 0, height: 0 };
    clip.width = Math.min(W, it.x + it.w + m) - clip.x;
    clip.height = Math.min(H, it.y + it.h + m) - (clip.y - s.top);
    it.clip = { x: clip.x, y: clip.y - s.top, w: clip.width, h: clip.height };
    it.data = await shot(clip, "png");
  }
}
await browser.close();

// ---- write the PPTX ----
const pres = new PptxGenJS();
pres.layout = "LAYOUT_WIDE";
pres.author = "Team Chanakya";
pres.title = "GallaVani: Pitch Deck";
pres.theme = { headFontFace: FONT, bodyFontFace: FONT };

const faceFor = (w) => (w >= 650 ? { face: FONT, bold: true } : w >= 550 ? { face: `${FONT} Semibold`, bold: false } : w <= 350 ? { face: `${FONT} Light`, bold: false } : { face: FONT, bold: false });
const X = (v) => +(v * IN).toFixed(3);

slides.forEach((s, si) => {
  const slide = pres.addSlide();
  slide.background = { data: "image/jpeg;base64," + bgs[si] };
  let n = 0;
  for (const it of s.items) {
    n++;
    if (it.kind === "img") {
      slide.addImage({ data: "image/png;base64," + it.data, x: X(it.clip.x), y: X(it.clip.y), w: X(it.clip.w), h: X(it.clip.h),
        altText: it.alt || "Illustration", objectName: `Art ${n}` });
    } else if (it.kind === "box") {
      const uniform = it.bw.every((w) => Math.abs(w - it.bw[0]) < 0.6) && it.bc.every((c) => c === it.bc[0]);
      const shape = it.ellipse ? pres.ShapeType.ellipse : it.radius > 1 ? pres.ShapeType.roundRect : pres.ShapeType.rect;
      const rr = !it.ellipse && it.radius > 1 ? Math.min(0.5, it.radius / Math.min(it.w, it.h)) : undefined;
      const fill = it.bg ? { color: it.bg.hex, transparency: Math.round((1 - it.bg.a) * 100) } : { type: "none" };
      const shadow = it.shadow ? { type: "outer", color: "131758", opacity: 0.08, blur: 10, offset: 3, angle: 90 } : undefined;
      if (uniform) {
        slide.addShape(shape, { x: X(it.x), y: X(it.y), w: X(it.w), h: X(it.h), fill, rectRadius: rr, shadow,
          line: it.bw[0] > 0 && it.bc[0] ? { color: it.bc[0], width: +(it.bw[0] * PT).toFixed(2), dashType: it.dashed ? "dash" : "solid" } : { type: "none" }, objectName: `Box ${n}` });
      } else {
        // thick coloured left edge (row cards): coloured shape underneath, inset card on top
        const lw = it.bw[3];
        slide.addShape(shape, { x: X(it.x), y: X(it.y), w: X(it.w), h: X(it.h), rectRadius: rr,
          fill: { color: it.bc[3] || "131758" }, line: { type: "none" }, shadow, objectName: `Card edge ${n}` });
        slide.addShape(shape, { x: X(it.x + lw), y: X(it.y), w: X(it.w - lw), h: X(it.h), rectRadius: rr, fill,
          line: it.bw[0] > 0 && it.bc[0] ? { color: it.bc[0], width: +(it.bw[0] * PT).toFixed(2) } : { type: "none" }, objectName: `Card ${n}` });
      }
    } else if (it.kind === "text") {
      const runs = it.runs.map((r, i) => {
        if (r.br) return { text: "", options: { breakLine: true } };
        const f = faceFor(r.weight);
        const o = { fontFace: f.face, bold: f.bold, italic: r.italic, fontSize: +(r.size * PT).toFixed(1), color: r.color };
        if (r.strike) o.strike = "sngStrike";
        if (r.spacing) o.charSpacing = +(r.spacing * PT).toFixed(1);
        void i;
        return { text: r.text, options: o };
      }).filter((r) => r.text !== "" || r.options.breakLine);
      if (!runs.length) continue;
      const grow = it.single ? it.w * 0.02 + 2 : 0; // single lines get slack; wrapped text keeps the HTML width
      const opts = { x: X(it.x), y: X(it.y), w: X(it.w + grow), h: X(it.h), margin: 0, align: it.align, valign: "top",
        lineSpacing: +(it.lh * PT).toFixed(1), isTextBox: true, fit: "none", objectName: `Text ${n}` };
      if (it.align === "center") opts.x = X(it.x - grow / 2);
      if (it.align === "right") opts.x = X(it.x - grow);
      if (it.li) { runs[0].options.bullet = { indent: +(24 * PT).toFixed(1) }; }
      if (it.single && it.nowrap) opts.wrap = false;
      slide.addText(runs, opts);
    }
  }
});

const out = resolve(here, "GallaVani-Pitch-Deck.pptx");
await pres.writeFile({ fileName: out });
console.log(`Wrote ${out} (${(statSync(out).size / 1024).toFixed(0)} KB, ${slides.length} slides)`);
