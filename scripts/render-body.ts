/** Renders the body map's front and back to `.figures/body.png` to check the shapes by eye. */
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { BACK, FRONT, SILHOUETTE, BODY_VIEWBOX } from "../src/lib/body/shapes";

const seq = ["#b7d3f6", "#86b6ef", "#5598e7", "#256abf", "#104281"];
function side(shapes: typeof FRONT, dx: number) {
  const base = SILHOUETTE.map((d) => `<path d="${d}" fill="#e9e9ee" transform="translate(${dx},0)"/>`).join("");
  const ms = shapes.map((s, i) => `<path d="${s.d}" fill="${seq[i % 5]}" stroke="#ffffff" stroke-width="1.5" transform="translate(${dx},0)"/>`).join("");
  return base + ms;
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${BODY_VIEWBOX.w * 2 * 2}" height="${BODY_VIEWBOX.h * 2}" viewBox="0 0 ${BODY_VIEWBOX.w * 2} ${BODY_VIEWBOX.h}"><rect width="100%" height="100%" fill="#fff"/>${side(FRONT, 0)}${side(BACK, BODY_VIEWBOX.w)}</svg>`;
mkdirSync(".figures", { recursive: true });
sharp(Buffer.from(svg)).png().toFile(".figures/body.png").then(() => console.log("wrote .figures/body.png"));
