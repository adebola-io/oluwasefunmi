const BIRTHDAY_DAY = 28;
/** June, counted from 0 as Date does. */
const BIRTHDAY_MONTH = 5;

/**
 * Whether today is Sefunmi's birthday, in the visitor's own time zone.
 * VITE_BIRTHDAY_PREVIEW=1 at build time forces it on, to check the
 * celebration on any other day.
 */
export function isBirthday() {
  if (import.meta.env.VITE_BIRTHDAY_PREVIEW === "1") return true;
  const today = new Date();
  return (
    today.getDate() === BIRTHDAY_DAY && today.getMonth() === BIRTHDAY_MONTH
  );
}
