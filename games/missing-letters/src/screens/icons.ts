// Inline SVG for Practice's Topic tabs. The letters on the play screen are text in the site's letter font.

const tab = (text: string) =>
  `<svg viewBox="0 0 48 48" aria-hidden="true"><text x="24" y="33" text-anchor="middle" font-size="24" font-weight="800" fill="currentColor">${text}</text></svg>`;

/** ABC: capitals. */
export const upperBadge = tab('ABC');
/** abc: lowercase letters. */
export const lowerBadge = tab('abc');
