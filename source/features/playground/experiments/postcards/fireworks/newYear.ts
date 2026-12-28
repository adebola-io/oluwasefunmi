const isPreview = import.meta.env.VITE_NEW_YEAR_PREVIEW === "1";
const DAY = 24 * 3_600_000;
/** The last day of January that still has fireworks. */
const LAST_DAY = 3;

/**
 * Whether a place is seeing in the new year: December 31 to January 3, all of
 * both, by that place's own clock. VITE_NEW_YEAR_PREVIEW=1 at build time forces
 * it on, to see the fireworks on any other day.
 */
export function isNewYearIn(timeZone: string, now = new Date()) {
  if (isPreview) return true;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const read = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  const month = read("month");
  const day = read("day");
  return (month === 12 && day === 31) || (month === 1 && day <= LAST_DAY);
}

/**
 * Whether it could be that time anywhere while this page is open. The rest of
 * the year the cities are built without anything for the fireworks.
 */
export function isNewYearNear(now = new Date()) {
  return [-DAY, 0, DAY].some((shift) =>
    isNewYearIn("UTC", new Date(+now + shift))
  );
}
