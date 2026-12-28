const isPreview = import.meta.env.VITE_NEW_YEAR_PREVIEW === "1";
const HOUR = 3_600_000;

const readDate = (timeZone: string, now: Date) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const read = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  return { year: read("year"), month: read("month"), day: read("day") };
};

/**
 * Whether it is January 1 somewhere, by that place's own clock.
 * VITE_NEW_YEAR_PREVIEW=1 at build time forces it on, to see the fireworks on
 * any other day.
 */
export function isNewYearIn(timeZone: string, now = new Date()) {
  if (isPreview) return true;
  const { month, day } = readDate(timeZone, now);
  return month === 1 && day === 1;
}

/** The year the fireworks spell out. */
export function getNewYear(timeZone: string, now = new Date()) {
  const { year, month } = readDate(timeZone, now);
  return month === 1 ? year : year + 1;
}

/**
 * Whether it could turn January 1 anywhere while this page is open. The rest of
 * the year the cities are built without anything for the fireworks.
 */
export function isNewYearNear(now = new Date()) {
  if (isPreview) return true;
  const day = 24 * HOUR;
  return [-day, 0, day].some((shift) => {
    const { month, day: date } = readDate("UTC", new Date(+now + shift));
    return month === 1 && date === 1;
  });
}
