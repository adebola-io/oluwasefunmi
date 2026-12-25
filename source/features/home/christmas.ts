/** Months counted from 0, as Date does. */
const DECEMBER = 11;
const JANUARY = 0;
const FIRST_DAY = 23;

/**
 * Whether the tree is up: December 23 to January 1, both included, in the
 * visitor's own time zone. VITE_CHRISTMAS_PREVIEW=1 at build time forces it on,
 * to check the tree on any other day.
 */
export function isChristmasTime() {
  if (import.meta.env.VITE_CHRISTMAS_PREVIEW === "1") return true;
  const today = new Date();
  const day = today.getDate();
  const month = today.getMonth();
  return (
    (month === DECEMBER && day >= FIRST_DAY) || (month === JANUARY && day === 1)
  );
}
