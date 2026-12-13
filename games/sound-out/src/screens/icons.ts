// Inline SVG for Practice's Topic tabs. The Tiles on the play screens are text in the site's letter font.

const tab = (text: string, size: number) =>
  `<svg viewBox="0 0 48 48" aria-hidden="true"><text x="24" y="33" text-anchor="middle" font-size="${size}" font-weight="800" fill="currentColor">${text}</text></svg>`;

/** Sounds: one Sound by itself. */
export const soundsBadge = tab('sh', 28);
/** Words: a Sound in a word. */
export const wordsBadge = tab('ship', 21);
