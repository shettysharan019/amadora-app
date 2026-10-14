import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * The type scale (`text-headline`, `text-body`…) is a font size, not a colour. Without this,
 * tailwind-merge treats `text-headline` as a colour and silently drops `text-white` next to it.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["display", "large-title", "title-1", "title-2", "title-3", "headline", "body", "callout", "subhead", "footnote", "caption"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
