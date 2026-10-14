/**
 * Renders every icon from the brand logo (src/lib/brand/logo-paths.ts, traced from the brand mark):
 * the black tile with a white-and-blue mark, as the brand board leads with. Run `npm run icons`
 * after changing the logo; outputs are committed: public/logo.svg, public/icons/*, src/app/icon.svg,
 * src/app/apple-icon.png.
 */
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import { LOGO_BLUE, LOGO_INK, LOGO_VIEWBOX } from "../src/lib/brand/logo-paths";

const INK_ON_DARK = "#ffffff";
const BLUE = "#0066ff";
const TILE = "#0b0b0f";

/** The mark, centred in a 100×100 box at `scale` of its width. */
function mark(scale: number, ink = INK_ON_DARK, blue = BLUE) {
  const k = (100 * scale) / LOGO_VIEWBOX.w;
  const tx = 50 - (LOGO_VIEWBOX.x + LOGO_VIEWBOX.w / 2) * k;
  const ty = 50 - (LOGO_VIEWBOX.y + LOGO_VIEWBOX.h / 2) * k;
  return `<g transform="translate(${tx.toFixed(3)} ${ty.toFixed(3)}) scale(${k.toFixed(5)})"><path d="${LOGO_INK}" fill="${ink}" fill-rule="evenodd"/><path d="${LOGO_BLUE}" fill="${blue}" fill-rule="evenodd"/></g>`;
}

const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;
/** Full-bleed tile (iOS and Android round the corners themselves). */
const square = (scale: number) => svg(`<rect width="100" height="100" fill="${TILE}"/>${mark(scale)}`);
/** Rounded tile, for the browser tab and the in-repo logo file. */
const rounded = svg(`<rect width="100" height="100" rx="22" fill="${TILE}"/>${mark(0.7)}`);

async function png(source: string, size: number, out: string) {
  await sharp(Buffer.from(source), { density: 600 }).resize(size, size).png().toFile(out);
  console.log("wrote", out);
}

async function main() {
  mkdirSync("public/icons", { recursive: true });
  writeFileSync("public/logo.svg", rounded);
  writeFileSync("src/app/icon.svg", rounded);
  await png(square(0.66), 192, "public/icons/icon-192.png");
  await png(square(0.66), 512, "public/icons/icon-512.png");
  // Maskable: the mark inside the central 80% safe zone.
  await png(square(0.52), 512, "public/icons/maskable-512.png");
  await png(square(0.62), 180, "src/app/apple-icon.png");
  // Android's status-bar badge: a white silhouette on transparency.
  await png(svg(mark(0.9, "#ffffff", "#ffffff")), 96, "public/icons/badge-96.png");
}

main();
