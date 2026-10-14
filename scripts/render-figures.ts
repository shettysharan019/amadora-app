/**
 * Renders every exercise figure at each keyframe of its rep into contact sheets, so a pose
 * change can be checked by eye: `npm run figures` → `.figures/sheet-*.png` (git-ignored).
 * Pass exercise ids to render only those: `npm run figures -- pushup squat`.
 */
import sharp, { type OverlayOptions } from "sharp";
import { mkdirSync } from "node:fs";
import { MOTIONS } from "../src/lib/figures/motions";
import { figureSvg } from "../src/lib/figures/draw";
import { cycleSeconds } from "../src/lib/figures/rig";

const CELL = 220;
const PER_SHEET = 12;
const FRAMES = 4;

async function cell(id: string, t: number) {
  const svg = figureSvg(MOTIONS[id], t, { size: CELL });
  const img = await sharp(Buffer.from(svg)).resize(CELL, Math.round(CELL * 0.75), { fit: "contain", background: "#ffffff" }).png().toBuffer();
  return img;
}

async function label(text: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CELL}" height="22"><rect width="100%" height="100%" fill="#f2f2f7"/><text x="6" y="16" font-family="Segoe UI, Arial" font-size="14" fill="#000">${text}</text></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function main() {
  const only = process.argv.slice(2);
  const ids = only.length ? only : Object.keys(MOTIONS);
  mkdirSync(".figures", { recursive: true });
  for (let s = 0; s * PER_SHEET < ids.length; s++) {
    const chunk = ids.slice(s * PER_SHEET, (s + 1) * PER_SHEET);
    const rowH = Math.round(CELL * 0.75) + 22;
    const composites: OverlayOptions[] = [];
    for (let r = 0; r < chunk.length; r++) {
      const id = chunk[r];
      const m = MOTIONS[id];
      const total = cycleSeconds(m);
      // Sample the start of each segment plus the very end, so every keyframe shows.
      const times: number[] = [];
      let acc = 0;
      for (const seg of m.cycle) {
        times.push(acc);
        acc += seg.s;
      }
      const picks = [...new Set(times.map((t) => +t.toFixed(3)))].slice(0, FRAMES);
      while (picks.length < FRAMES) picks.push(total * (picks.length / FRAMES) + total / (FRAMES * 2));
      for (let c = 0; c < FRAMES; c++) {
        composites.push({ input: await cell(id, picks[c] + 0.0001), left: c * CELL, top: r * rowH + 22 });
      }
      composites.push({ input: await label(`${id}${m.hold ? " (hold)" : ""}`), left: 0, top: r * rowH });
    }
    const out = `.figures/sheet-${s + 1}.png`;
    await sharp({ create: { width: CELL * FRAMES, height: chunk.length * rowH, channels: 3, background: "#ffffff" } })
      .composite(composites)
      .png()
      .toFile(out);
    console.log("wrote", out);
  }
}

main();
